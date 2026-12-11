// Draw repeated scenic geometry into spatial batches, preserving the Blender palette.
export function createWorkshop(T, container, blueprintMat) {
  const solids = new Map(), lines = new Map(), inkMeshes = [], facets = [];
  let section = 'port';
  const v = new T.Vector3(), n = new T.Vector3(), nm = new T.Matrix3(), color = new T.Color();
  const boxGeometry = new T.BoxGeometry(1,1,1);
  const cylinderGeometries = new Map();
  const cylinder = (sides) => {
    if(!cylinderGeometries.has(sides)) cylinderGeometries.set(sides,new T.CylinderGeometry(1,1,1,sides));
    return cylinderGeometries.get(sides);
  };
  const groups = {};
  function layer(name) {
    section = name;
    if (!groups[name]) { const g = new T.Group(); g.name=name; container.add(g); groups[name]=g; }
    return groups[name];
  }
  layer(section);
  function batch() {
    if (!solids.has(section)) solids.set(section,{p:[],n:[],c:[],idx:[]});
    return solids.get(section);
  }
  function transform(x,y,z,sx,sy,sz,rx=0,ry=0,rz=0) {
    return new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(sx,sy,sz));
  }
  function put(geo,mat,colorValue) {
    const a=batch(), pos=geo.attributes.position, norm=geo.attributes.normal, vertex=geo.attributes.color;
    const first=a.p.length/3, idx=geo.index;
    color.set(colorValue); nm.getNormalMatrix(mat);
    for (let i=0;i<pos.count;i++) {
      v.fromBufferAttribute(pos,i).applyMatrix4(mat); a.p.push(v.x,v.y,v.z);
      n.fromBufferAttribute(norm,i).applyMatrix3(nm).normalize(); a.n.push(n.x,n.y,n.z);
      if (vertex) a.c.push(vertex.getX(i)*color.r,vertex.getY(i)*color.g,vertex.getZ(i)*color.b);
      else a.c.push(color.r,color.g,color.b);
    }
    if (idx) for(let i=0;i<idx.count;i++) a.idx.push(first+idx.getX(i));
    else for(let i=0;i<pos.count;i++) a.idx.push(first+i);
  }
  function line(a,b,c='#463c38') {
    if(!lines.has(section)) lines.set(section,{p:[],c:[]});
    const l=lines.get(section); l.p.push(...a,...b); color.set(c);l.c.push(color.r,color.g,color.b,color.r,color.g,color.b);
  }
  function curve(a,b,sag,c) {
    let last=a;for(let i=1;i<=16;i++) {const f=i/16;
      const p=a.map((j,k)=>j+(b[k]-j)*f-(k===1?4*sag*f*(1-f):0));line(last,p,c);last=p;}
  }
  function box(x,y,z,w,h,d,c,rx=0,ry=0,rz=0) {put(boxGeometry,transform(x,y,z,w,h,d,rx,ry,rz),c);}
  function beam(a,b,r,c,sides=5,r2=r) {
    const start=new T.Vector3(...a), end=new T.Vector3(...b),delta=end.clone().sub(start);
    const mat=new T.Matrix4().compose(start.addScaledVector(delta,.5),
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.clone().normalize()),new T.Vector3(r,delta.length(),r2));
    put(cylinder(sides),mat,c);
  }
  function pole(x,y,z,r,h,c,sides=8) {put(cylinder(sides),transform(x,y+h/2,z,r,h,r),c);}
  function face(points,c) {
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
    const ids=[];for(let i=1;i<points.length-1;i++) ids.push(0,i,i+1);
    g.setIndex(ids);g.computeVertexNormals();put(g,new T.Matrix4(),c);g.dispose();
  }
  function model(models,name,x,y,z,s=1,yaw=0) {
    const obj=models[name]||models[name+'.glb']; if(!obj)return;
    const base=obj.scene||obj;base.updateMatrixWorld(true);
    const m=transform(x,y,z,s,s,s,0,yaw,0);
    base.traverse(child=>{if(child.isMesh)put(child.geometry,m.clone().multiply(child.matrixWorld),child.material?.color||'#ffffff');});
  }
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  // Keep the renderer’s directional shadow maps and hemispherical sky fill.
  // Only the diffuse response changes: flat faces print in three light bands.
  const eraInk={value:new T.Vector3(1.12,.80,.65)};
  const shadowTints=[
    new T.Vector3(1.12,.80,.65),new T.Vector3(.70,.94,.94),new T.Vector3(.59,.66,1.07)
  ];
  function setEra(value){
    const e=T.MathUtils.clamp(value,0,2);
    if(e<=1)eraInk.value.lerpVectors(shadowTints[0],shadowTints[1],e);
    else eraInk.value.lerpVectors(shadowTints[1],shadowTints[2],e-1);
  }
  material.name='Harbour print · three light bands';
  material.onBeforeCompile=shader=>{
    shader.uniforms.harbourInk=eraInk;
    const chunk=T.ShaderChunk.lights_lambert_pars_fragment
      .replace('vec3 irradiance = dotNL * directLight.color;',
        'float band=.035+.50*step(.19,dotNL)+.49*step(.64,dotNL); vec3 irradiance=band*directLight.color;')
      .replace('reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
        'reflectedLight.indirectDiffuse += irradiance*harbourInk*BRDF_Lambert(material.diffuseColor);');
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_lambert_pars_fragment>',
      'uniform vec3 harbourInk;\n'+chunk);
  };
  material.customProgramCacheKey=()=> 'pasang-harbour-print-3';
  function finish() {
    for (const [key,a] of solids) {
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a.p,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(a.n,3));g.setAttribute('color',new T.Float32BufferAttribute(a.c,3));g.setIndex(a.idx);g.computeBoundingSphere();
      const mesh=new T.Mesh(g,material);groups[key].add(mesh);facets.push(mesh);
      // Sharp silhouettes are extracted once. Avoid per-frame normal detection on low quality.
      const e=new T.EdgesGeometry(g,42);
      const outline=new T.LineSegments(e,new T.LineBasicMaterial({color:'#443c3a',transparent:true,opacity:.34,depthWrite:false}));
      groups[key].add(outline);inkMeshes.push(outline);
    }
    for(const [key,a] of lines) {
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a.p,3));
      g.setAttribute('color',new T.Float32BufferAttribute(a.c,3));const l=new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true}));groups[key].add(l);
    }
    solids.clear();lines.clear();
  }
  function dataMode(on) {
    for(const m of facets)m.material=on?blueprintMat:material;
    for(const o of inkMeshes){o.material.color.set(on?'#77d4cc':'#443c3a');o.material.opacity=on?.78:.34;}
  }
  return {layer,groups,box,beam,pole,face,line,curve,model,finish,dataMode,setEra};
}

export function paintSign(T,title,subtitle,base,fg) {
  const c=document.createElement('canvas');c.width=1024;c.height=256;
  const ctx=c.getContext('2d');ctx.fillStyle=base;ctx.fillRect(0,0,c.width,c.height);
  ctx.strokeStyle=fg;ctx.lineWidth=4;ctx.strokeRect(10,10,1004,236);
  ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 94px Georgia, serif';ctx.fillText(title,512,105,940);
  const rows=subtitle.split('\n');
  if(rows.length>1){
    ctx.font='bold 35px sans-serif';ctx.fillText(rows[0],512,166,948);
    ctx.font='bold 25px monospace';ctx.fillText(rows[1],512,214,940);
  }else{ctx.font='bold 28px monospace';ctx.fillText(subtitle.split('').join(' '),512,191,940);}
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return new T.MeshBasicMaterial({map:tex,side:T.DoubleSide});
}
