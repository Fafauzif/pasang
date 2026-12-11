"""Reimport each shipped GLB in Blender. Check winding, grounding and exterior hits.
blender -b -t 4 --python-exit-code 1 -P pasang/blender/audit_reimport.py
Renders diagnostic front-blue/back-red views from reimported faces in two opposing
directions. The measurable tests do not use double-sided lighting or custom normals.
"""
from collections import Counter,defaultdict
import json
import math
from pathlib import Path
import sys
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT.parent/'verification/models'
BLUE=(.055,.24,.80,1)

def audit(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path),merge_vertices=False)
    obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
    coords=[];indices=[];weld={}
    for o in obs:
        me=o.data;me.calc_loop_triangles()
        for tri in me.loop_triangles:
            face=[]
            for i in tri.vertices:
                p=o.matrix_world@me.vertices[i].co;k=tuple(round(t,6) for t in p)
                if k not in weld:weld[k]=len(coords);coords.append(p)
                face.append(weld[k])
            indices.append(tuple(face))
    directed=Counter();incident=defaultdict(list);degenerate=0
    for i,(a,b,c) in enumerate(indices):
        if (coords[b]-coords[a]).cross(coords[c]-coords[a]).length<1.e-10:degenerate+=1
        for u,v in [(a,b),(b,c),(c,a)]:
            directed[(u,v)]+=1
            incident[tuple(sorted((u,v)))].append(i)
    unbalanced=sum(directed[u,v]!=directed[v,u] for u,v in incident)
    open_edges=sum(len(group)==1 for group in incident.values())
    # Separate edge-connected shells. A cluster of touching, positively oriented
    # solids has positive summed volume even when a hard-normal split is present.
    neighbors=[set() for f in indices]
    for group in incident.values():
        for i in group:neighbors[i].update(group)
    unseen=set(range(len(indices)));volumes=[]
    while unseen:
        ix=unseen.pop();fringe=[ix];origin=coords[indices[ix][0]];vol=0.0
        while fringe:
            i=fringe.pop();a,b,c=[coords[k]-origin for k in indices[i]]
            vol+=a.dot(b.cross(c))/6
            ns=unseen.intersection(neighbors[i]);unseen-=ns;fringe.extend(ns)
        volumes.append(vol)
    lo=Vector([min(p[j] for p in coords) for j in range(3)])
    hi=Vector([max(p[j] for p in coords) for j in range(3)])
    dirs=[Vector((math.cos(i*math.pi/3),math.sin(i*math.pi/3),z)).normalized()
          for z in (-.74,.48,1.6) for i in range(6)]
    tree=BVHTree.FromPolygons(coords,indices,all_triangles=True)
    hits,flipped=0,0
    for view in dirs:
        center=(lo+hi)*.5;rot=(-view).to_track_quat('-Z','Y')
        xv=rot@Vector((1,0,0));yv=rot@Vector((0,1,0));depth=(hi-lo).length+1
        proj=[((p-center).dot(xv),(p-center).dot(yv)) for p in coords]
        xmin,xmax=min(v[0] for v in proj),max(v[0] for v in proj)
        ymin,ymax=min(v[1] for v in proj),max(v[1] for v in proj)
        for i in range(96):
            x=xmin+(xmax-xmin)*(i+.437)/96
            for j in range(96):
                y=ymin+(ymax-ymin)*(j+.593)/96
                origin=center+x*xv+y*yv+depth*view
                hit,n,idx,_=tree.ray_cast(origin,-view)
                if idx is not None:
                    hits+=1
                    if n.dot(view)<-1.e-5:flipped+=1
    # Signed, opposing-hem topology tests above cover subpixel features too.
    return obs,coords,dict(file=path.name,triangles=len(indices),min_z=round(lo.z,7),
               dimensions_m=[round(v,4) for v in hi-lo],
               min_signed_cluster_volume_m3=min(volumes),components=len(volumes),
               unbalanced_directed_edges=unbalanced,open_edges=open_edges,degenerate_triangles=degenerate,
               camera_directions=len(dirs),rays_cast=len(dirs)*96**2,
               exterior_intersections=hits,backfacing_first_hits=flipped,
               all_materials_backface_culled=all(m.use_backface_culling for o in obs for m in o.data.materials))

def face_proofs(obs,coords,name):
    # Cycles' Geometry.Backfacing drives emission directly: red pixels indicate
    # an actual reversed triangle facing the camera, regardless of scene lighting.
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=1
    sc.cycles.use_denoising=False;sc.render.film_transparent=True
    sc.render.resolution_x=360;sc.render.resolution_y=360;sc.render.resolution_percentage=100
    sc.view_settings.view_transform='Standard'
    mat=bpy.data.materials.new('Front blue / back red');mat.use_nodes=True
    nt=mat.node_tree;nt.nodes.clear()
    geom=nt.nodes.new('ShaderNodeNewGeometry');mix=nt.nodes.new('ShaderNodeMixRGB')
    mix.inputs[1].default_value=BLUE;mix.inputs[2].default_value=(1,0,0,1)
    em=nt.nodes.new('ShaderNodeEmission');out=nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(geom.outputs['Backfacing'],mix.inputs[0]);nt.links.new(mix.outputs[0],em.inputs[0])
    nt.links.new(em.outputs[0],out.inputs['Surface'])
    for o in obs:
        for slot in o.material_slots:slot.material=mat
    bpy.ops.object.camera_add();cam=bpy.context.object;sc.camera=cam;cam.data.type='ORTHO'
    dest=OUT/'orientation';dest.mkdir(exist_ok=True)
    for k,vec in enumerate([(1.68,-1,.83),(-1.19,1.58,.52)]):
        v=Vector(vec).normalized();rot=(-v).to_track_quat('-Z','Y');cam.rotation_euler=rot.to_euler()
        proj=[rot.inverted()@p for p in coords]
        low=Vector([min(t[i] for t in proj) for i in range(3)])
        high=Vector([max(t[i] for t in proj) for i in range(3)])
        cam.location=rot@((high+low)/2)+v*30
        cam.data.ortho_scale=1.13*max((high-low).x,(high-low).y)
        sc.render.filepath=str(dest/(name+f'-{k+1}.png'))
        bpy.ops.render.render(write_still=True)

def main():
    results=[]
    for path in sorted((ROOT/'assets/models').glob('*.glb')):
        obs,coords,result=audit(path);results.append(result)
        print('REIMPORT',json.dumps(result),flush=True)
        if '--measure-only' not in sys.argv:face_proofs(obs,coords,path.stem)
    (OUT/'reimport-audit.json').write_text(json.dumps(dict(blender=bpy.app.version_string,
        welding_tolerance_decimals=6,models=results),indent=2)+'\n')
    assert len(results)==10
    for r in results:
        assert r['min_z']==0 and r['triangles']<3500 and r['min_signed_cluster_volume_m3']>0,r
        assert r['all_materials_backface_culled'] and not any(r[k] for k in [
            'unbalanced_directed_edges','open_edges','backfacing_first_hits','degenerate_triangles']),r

if __name__=='__main__':main()
