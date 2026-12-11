"""Generate PASANG's authored low-poly port objects, their colour proofs and GLBs.
Run from any directory: blender -b -t 4 -P /path/to/pasang/blender/build_heroes.py
Pass -- --only NAME to rebuild one object, or -- --skip-render for geometry only.
Coordinates in this source are Blender metres (Z up, front at -Y).
The glTF exporter rotates to Y up, front +Z. All objects rest on their origin plane.
"""
import argparse
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "assets/models"
PROOFS = ROOT.parent / "verification/models"
TAU = math.tau
PALETTE = {
    'ink':'243337','black':'192525','dark':'354044','tar':'4B4946','wood':'9C6045',
    'mahogany':'774433','wood2':'B78557','reed':'D8BC86','sand':'D4AE85',
    'paper':'EADCC2','ivory':'F5E6C6','salt':'D3D0B7','steel':'73908C',
    'zinc':'9EABA5','zinclight':'C0C4B4','sea':'4F8982','sea2':'70A099',
    'teal':'386B69','tealdark':'285357','blue':'526B78','blue2':'798C93',
    'rust':'9F5140','coral':'CB6749','red':'A84033','sun':'EDB76B',
    'light':'F9CE80','ochre':'B18A50','concrete':'B8B8A8','slab':'8B938B',
    'damp':'667D76','algae':'526B60','green':'5C7762','signal':'ECB24B',
    'crate':'CF824A','fish':'CDD9CE','glass':'455D63','shutter':'66827F',
    'lav':'817579','offwhite':'D8CBAB'
}

def linear(s):
    n = int(s, 16)/255
    return n / 12.92 if n < 0.04045 else ((n+0.055)/1.055)**2.4

def color(k):
    s = PALETTE[k]
    return tuple(linear(s[i:i+2]) for i in (0,2,4)) + (1,)

class Mesh:
    def __init__(self):
        self.verts, self.faces, self.paints = [], [], []
    def poly(self, pts, faces, paint):
        start=len(self.verts)
        self.verts.extend([tuple(p) for p in pts])
        for f in faces:
            self.faces.append(tuple(start+i for i in f))
            self.paints.append(paint)
    def shell(self, pts, faces, paints):
        """Emit an orientable closed shell; resolve component winding once.
        Adjacent faces traverse their shared edge in opposite directions.
        Signed volume selects the outward orientation, including concave hulls.
        """
        from collections import defaultdict
        if isinstance(paints,str):
            paints=[paints]*len(faces)
        faces=[list(f) for f in faces]
        adjacency=defaultdict(list)
        for i,f in enumerate(faces):
            for a,b in zip(f,f[1:]+f[:1]):
                adjacency[tuple(sorted((a,b)))].append((i,a<b))
        assert all(len(incident)==2 for incident in adjacency.values()), 'Open construction shell'
        visited={0:False};queue=[0]
        while queue:
            i=queue.pop()
            f=faces[i]
            for a,b in zip(f,f[1:]+f[:1]):
                for j,direction in adjacency[tuple(sorted((a,b)))]:
                    if j==i: continue
                    flip=visited[i] ^ ((a<b)==direction)
                    if j not in visited:visited[j]=flip;queue.append(j)
                    else:assert flip==visited[j], 'Non-orientable construction shell'
        assert len(visited)==len(faces)
        faces=[f[::-1] if visited[i] else f for i,f in enumerate(faces)]
        v=[Vector(p) for p in pts];origin=v[0]
        volume=sum((v[f[0]]-origin).dot((v[f[j]]-origin).cross(v[f[j+1]]-origin))
                   for f in faces for j in range(1,len(f)-1))
        assert abs(volume)>1.e-9,'Zero-volume construction shell'
        if volume<0:faces=[f[::-1] for f in faces]
        self.poly(pts,faces,paints[0])
        self.paints[-len(faces):]=paints

    def laminate(self,pts,facets,paints,offset):
        """Two skins around a shared set of panel vertices with a sealed perimeter."""
        # Freeze each panel diagonal before creating its two skins. Blender may
        # pick opposite diagonals on opposing nonplanar quads, which can push
        # the windward surface through a thin leeward skin after export.
        triangles=[];pigments=[]
        for f,col in zip(facets,paints):
            if len(f)==4:
                triangles.extend([[f[0],f[1],f[2]],[f[0],f[2],f[3]]])
                pigments.extend([col,col])
            else:triangles.append(f);pigments.append(col)
        facets,paints=triangles,pigments
        n=len(pts);off=Vector(offset)*.5
        verts=[Vector(p)+sgn*off for sgn in (-1,1) for p in pts]
        indices=[list(f) for f in facets]+[[i+n for i in f] for f in facets]
        colors=list(paints)*2
        boundary={}
        for f in facets:
            for a,b in zip(f,list(f[1:])+[f[0]]):
                k=tuple(sorted((a,b)))
                if k in boundary:del boundary[k]
                else:boundary[k]=(a,b)
        for a,b in boundary.values():
            indices.append([a,b,b+n,a+n]);colors.append(paints[0])
        self.shell(verts,indices,colors)

    def quad(self, pts, p,thickness=.016):
        normal=(Vector(pts[1])-Vector(pts[0])).cross(Vector(pts[2])-Vector(pts[0])).normalized()
        self.laminate(pts,[list(range(len(pts)))],[p],normal*thickness)
    def box(self,x,y,z,w,d,h,p):
        a,b,c=w/2,d/2,h/2
        self.poly([(x+i*a,y+j*b,z+k*c) for k in (-1,1) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]],
                  [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],p)
    def rod(self,a,b,r,p,n=8,r2=None,phase=0):
        a,b=Vector(a),Vector(b)
        axis=(b-a).normalized()
        u=axis.cross(Vector((0,0,1)))
        if u.length<0.001: u=axis.cross(Vector((0,1,0)))
        u.normalize()
        v=axis.cross(u)
        pts=[center+rad*(math.cos(TAU*i/n+phase)*u+math.sin(TAU*i/n+phase)*v)
             for center,rad in [(a,r),(b,r if r2 is None else r2)] for i in range(n)]
        self.poly(pts,[tuple(reversed(range(n))),tuple(range(n,2*n))]+
                  [(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],p)
    def ring(self,x,y,z,r,t,p,axis='z',n=12,m=4):
        pts=[]
        for i in range(n):
            for j in range(m):
                R=r+t*math.cos(TAU*j/m)
                a,b,c=R*math.cos(TAU*i/n),R*math.sin(TAU*i/n),t*math.sin(TAU*j/m)
                pts.append((x+a,y+b,z+c) if axis=='z' else (x+a,y+c,z-b))
        self.poly(pts,[(i*m+j,((i+1)%n)*m+j,((i+1)%n)*m+(j+1)%m,i*m+(j+1)%m) for i in range(n) for j in range(m)],p)
    def boxbeam(self,a,b,width,p):
        self.rod(a,b,width*0.7071,p,4,phase=math.pi/4)

def perahu(m):
    # Hard chines and stripes follow the changing beam of a double-ended hull.
    sect=[(-4.18,.08,1.30),(-3.55,.59,.80),(-2.3,1.04,.38),(-.8,1.28,.19),(.9,1.27,.18),(2.5,1.02,.34),(3.56,.55,.68),(4.12,.11,1.03)]
    # At the bow, interpolate intermediate stations to keep the faceted
    # inside lining clear of the outside skin through the steep sheer.
    stations=sect
    sect=[]
    for a,b in zip(stations,stations[1:]):
        for step in range(4):
            t=step/4
            sect.append(tuple(x+(y-x)*t for x,y in zip(a,b)))
    sect.append(stations[-1])
    # One watertight U-section sweep. Its bilge and inside floor are integral
    # parts of the hull rather than independent front/back panel decals.
    bands=[(.16,-.13),(.73,.12),(.99,.59),(1.02,.675),(1.03,.84),(.92,.86),(.57,.28)]
    cross=bands+[(-u,v) for u,v in reversed(bands)]
    n=len(cross);pts=[];faces=[];paint=[]
    surfaces=['mahogany','tealdark','ivory','coral','sand','wood','wood2',
              'wood','sand','coral','ivory','tealdark','mahogany','mahogany']
    for j,(y,w,h) in enumerate(sect):
        pts += [(w*u,y,h*.72+v) for u,v in cross]
        if j:
            for i in range(n):
                a=(j-1)*n+i;b=(j-1)*n+(i+1)%n
                faces.append([a,b,b+n,a+n]);paint.append(surfaces[i])
    faces += [list(range(n)),list(range(len(pts)-n,len(pts)))]
    m.shell(pts,faces,paint+['wood','wood'])
    for side in (-1,1):
        m.rod((side*.05,-4.16,1.60),(side*.1,-4.35,2.05),.064,'coral',5,r2=.03)
    for y,w,h in stations[1:-1]:
        m.box(0,y,h*.72+.46,w*1.63,.26,.10,'wood2')
    m.rod((0,.50,.36),(0,.50,4.52),.076,'wood2',8,r2=.045)
    m.rod((0,2.2,1.60),(0,-1.42,4.15),.053,'reed',7)
    # Three-sided lateen with two painted seams and a slight wind belly.
    a=(.0,-1.34,4.05); b=(.0,2.05,1.65); c=(.0,-.62,1.65); mid=(.32,.04,2.37)
    m.laminate([a,b,c,mid],[(0,1,3),(1,2,3),(2,0,3)],['paper','ivory','sand'],(.025,0,0))
    for end in [(-1.13,.1,1.01),(1.13,.1,1.01),(0,3.46,1.17),(0,-3.53,1.23)]:
        m.rod(end,(0,.50,4.38),.015,'ink',4)
    for x in (-.69,.69): m.rod((x,1.6,.89),(x,3.4,1.1),.048,'reed',5)
    for y in (-1.65,1.10): m.ring(1.22,y,.85,.19,.067,'tar','y',10)
    m.box(.18,2.55,1.08,.45,.52,.43,'teal')
    m.box(.18,2.55,1.34,.55,.6,.09,'rust')
    m.rod((0,3.5,1.33),(.16,4.02,2.37),.036,'wood2',6)
    m.quad([(.16,4.01,2.34),(.16,3.49,2.23),(.16,3.97,2.05)],'red',.025)

def roof(m,x,y,z,w,d,rise,cols,ribs=0):
    """Gabled roof, ridge along X. Draw equal-width sheets and raised seams."""
    points=[];faces=[];paint=[]
    for i in range(len(cols)+1):
        xx=x-w/2+i*w/len(cols)
        points.extend([(xx,y-d/2,z),(xx,y,z+rise),(xx,y+d/2,z)])
        if i:
            j=(i-1)*3
            for a,b,col in [(0,1,cols[i-1]),(1,2,cols[i-1]),(2,0,'wood')]:
                faces.append([j+a,j+b,j+b+3,j+a+3]);paint.append(col)
    m.shell(points,faces+[[0,1,2],list(range(len(points)-3,len(points)))],paint+['wood2','wood2'])
    for j in (-1,1):
        m.box(x,y+j*d/2,z-.045,w,.09,.12,'mahogany')
        for i in range(ribs):
            xx=x-w/2+(i+.5)*w/ribs
            m.rod((xx,y+j*d/2,z+.014),(xx,y,z+rise+.014),.018,'zinc',4)
    m.rod((x-w/2-.04,y,z+rise),(x+w/2+.04,y,z+rise),.077,'zinc',6)

def window(m,x,y,z,w,h):
    m.box(x,y,z,w+.14,.09,h+.14,'paper')
    m.box(x,y-.055,z,w,.055,h,'glass')
    m.box(x,y-.10,z,.07,.05,h,'zinc')
    m.box(x,y-.10,z-.02,w,.043,.045,'zinc')
    m.box(x,y-.14,z-h/2,w+.3,.22,.085,'wood2')

def stilt(m):
    for x in (-2.37,0,2.37):
        for y in (-1.95,0,1.88):
            m.rod((x,y,.0),(x,y,1.48),.13,'mahogany',6,r2=.15)
    for x in (-2.35,2.35):
        m.boxbeam((x,-1.9,.12),(x,-.06,1.38),.12,'wood2')
        m.boxbeam((x,1.87,.12),(x,-.06,1.38),.12,'wood')
    m.box(0,0,1.49,5.6,4.75,.22,'wood')
    m.box(0,.37,2.83,4.99,3.48,2.55,'teal')
    for n in range(15):
        x=-2.31+n*.33
        m.box(x,-1.39,2.77,.309,.052,2.48,['sea','sea2','shutter','sea'][n%4])
    for i in range(11):
        y=-1.24+.316*i
        for s in (-1,1):
            m.box(s*2.50,y,2.76,.043,.29,2.40,['sea','shutter','sea2'][i%3])
    for xx in (-2.44,-.55,2.44):
        m.box(xx,-1.48,2.80,.085,.09,2.56,'offwhite')
    m.box(-.63,-1.48,2.52,1.02,.11,1.89,'wood2')
    m.box(-.63,-1.57,2.52,.82,.09,1.72,'mahogany')
    m.box(-.38,-1.65,2.55,.073,.08,.09,'sun')
    for x in (-1.72,1.13):
        window(m,x,-1.48,2.97,.88,.88)
        for a in (-.61,.61): m.box(x+a,-1.51,2.98,.21,.11,.98,'coral')
    roof(m,0,.17,3.99,5.78,4.4,1.42,['blue','zinc','rust','blue2','zinc','blue','steel'],24)
    for x in (-2.54,2.54): m.box(x,-2.22,2.72,.12,.13,2.38,'wood2')
    m.quad([(-2.84,-2.50,3.76),(2.84,-2.50,3.76),(2.84,-1.22,4.10),(-2.84,-1.22,4.10)],'rust')
    for x,w in [(-1.92,1.25),(1.39,2.3)]:
        m.box(x,-2.19,2.28,w,.10,.11,'reed')
        for n in range(int(w/.32)): m.box(x-w/2+.16+n*.32,-2.19,1.97,.06,.07,.61,'wood2')
    for n in range(5): m.box(-.62,-2.14-n*.17,1.28-.247*n,.98,.28,.095,'wood2')
    for x in (-1.02,-.22): m.boxbeam((x,-3.0,.04),(x,-2.01,1.45),.11,'mahogany')
    # Two old tyres weight the zinc roof.
    for x,y in [(-1.75,-.04),(1.85,.16)]: m.ring(x,y,5.38,.22,.075,'tar',n=10)

def stilt_alt(m):
    # Flood thresholds, washing and the reuse of containers are interpretive
    # details of this model. No claim is made about a particular household.
    for x in (-2.38,-.12,2.34):
        for y in (-1.86,1.72):
            m.rod((x,y,0),(x,y,.47),.157,'damp',7,r2=.15)
            m.rod((x,y,.47),(x,y,1.76),.15,'wood',7,r2=.12)
    for y in (-1.84,1.73):
        m.boxbeam((-2.32,y,.29),(-.15,y,1.68),.12,'wood2')
        m.boxbeam((2.25,y,.29),(-.15,y,1.68),.12,'wood2')
    # Tide-worn edges are bevelled on the exposed deck fascia.
    rings=[(2.78,2.27,1.67),(2.84,2.325,1.73),(2.84,2.325,1.89)]
    verts=[(u*w,v*d,h) for w,d,h in rings for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    facets=[[0,1,2,3],[8,9,10,11]]+[[r+k,r+(k+1)%4,r+4+(k+1)%4,r+4+k]
            for r in (0,4) for k in range(4)]
    m.shell(verts,facets,['wood','wood2']+['mahogany']*4+['wood']*4)
    m.box(0,.43,3.0,4.89,3.15,2.26,'ochre')
    for k in range(8):
        z=1.99+k*.287
        m.box(0,-1.18,z,4.85,.11,.278,['reed','sand','wood2','sand'][k%4])
    m.box(.82,-1.27,2.78,.96,.15,1.84,'tealdark')
    m.box(1.10,-1.36,2.79,.075,.07,.10,'sun')
    window(m,-.94,-1.31,3.07,1.45,.92)
    roof(m,0,.46,4.1,5.78,3.97,1.12,['rust','coral','blue2','zinc','rust'],17)
    # A shorter side canopy leaves half of the foredeck open for washing.
    m.quad([(-.12,-2.54,3.59),(2.72,-2.54,3.59),(2.72,-1.06,4.12),(-.12,-1.06,4.12)],'sea',.055)
    for x in (-.03,2.59):
        m.box(x,-2.29,2.73,.105,.11,1.76,'wood2')
    # Raised stair and separately cast concrete landing.
    for i in range(7):
        m.box(.82,-2.23-.18*i,1.66-.244*i,1.06,.26,.11,'wood2')
    for x in (.32,1.32):
        m.boxbeam((x,-3.40,.04),(x,-2.02,1.86),.11,'wood')
    m.box(.82,-3.59,.07,1.37,.45,.14,'slab')
    for x in (-2.52,-.22):
        m.rod((x,-2.05,1.83),(x,-2.05,3.63),.042,'reed',6)
    m.rod((-2.52,-2.05,3.48),(-.22,-2.05,3.48),.023,'wood',5)
    for xx,zz,shade in [(-2.19,2.85,'ivory'),(-1.48,2.68,'coral'),(-.78,2.95,'blue')]:
        m.quad([(xx-.23,-2.05,3.5),(xx+.23,-2.05,3.5),
                (xx+.21,-2.14,zz+.05),(xx-.22,-2.11,zz)],shade,.020)
    for x in (-2.30,1.85,2.40):
        m.box(x,-1.71,2.07,.34,.25,.41,'sea' if x>2 else 'ochre')
        m.ring(x,-1.71,2.24,.075,.026,'wood','y',8)
        for j in (-1,0,1):
            m.rod((x,-1.71,2.25),(x+.14*j,-1.71+.052*j,2.46+.07*(j==0)),.047,'green',4,r2=.012)

def wall(m):
    # A single cast body includes pigments, cap, angular keyed end joints,
    # recessed weep niches and tide bands. No surface-parallel stain overlays.
    xs=[-4,-3.82,-3.10,-2.83,-2.59,-1.85,-.85,-.15,.12,1.0,1.75,2.62,2.88,3.53,3.82,4]
    tide=[.96,.94,1.04,.93,.90,1.14,1.07,1.21,1.13,.98,1.12,1.04,.99,1.1,1.04,.96]
    key=[-1,-.26,0,.26,1]
    pts=[];ids={};faces=[];paint=[]
    def vert(p):
        k=tuple(round(c,7) for c in p)
        if k not in ids:ids[k]=len(pts);pts.append(k)
        return ids[k]
    def face(coords,col):
        faces.append([vert(p) for p in coords]);paint.append(col)
    def levels(i):
        return [(0,.92),(.29,.77),(.67,.62),(tide[i],.59),(1.42,.57),
                (1.66,.56),(2.74,.515),(3.74,.48),(3.89,.47),(3.94,.60),(4.20,.60)]
    def xyz(i,j,u):
        h,r=levels(i)[j]
        # Both module ends follow the same local profile: one accepts the
        # next segment's projecting tongue when centres are exactly 8 m apart.
        end_offset=(.12 if abs(u)<.01 else 0) if i in (0,len(xs)-1) else 0
        return (xs[i]+end_offset,r*u,h)
    for i in range(len(xs)-1):
        for side in (-1,1):
            for j,col in enumerate(['algae','damp','damp','concrete','concrete','concrete','concrete','slab','salt','salt']):
                corners=[xyz(i,j,side),xyz(i+1,j,side),xyz(i+1,j+1,side),xyz(i,j+1,side)]
                if j==4 and i in (3,7,11):
                    recess=[(x,y-side*.18,z) for x,y,z in corners]
                    for e in range(4):
                        f=(e+1)%4
                        face([corners[e],corners[f],recess[f],recess[e]],'slab')
                    face(recess,'dark')
                else:face(corners,col)
        for k in range(len(key)-1):
            for j,col in [(0,'damp'),(10,'salt')]:
                face([xyz(i,j,key[k]),xyz(i+1,j,key[k]),xyz(i+1,j,key[k+1]),xyz(i,j,key[k+1])],col)
    for i in (0,len(xs)-1):
        for j in range(10):
            for k in range(len(key)-1):
                face([xyz(i,j,key[k]),xyz(i,j,key[k+1]),xyz(i,j+1,key[k+1]),xyz(i,j+1,key[k])],'slab')
    m.shell(pts,faces,paint)
    for x in (-3.16,3.18):
        m.ring(x,0,4.235,.125,.038,'tar','y',10)
    for i in range(6):
        z=2.00+i*.186
        m.box(-3.42,-.555,z,.17 if i%2 else .26,.060,.046,'ivory')

def pole(m):
    m.rod((0,0,.0),(0,0,8.82),.25,'concrete',9,r2=.129)
    m.rod((0,0,.0),(0,0,.98),.257,'damp',9,r2=.248)
    for z in (1.15,1.44): m.rod((0,0,z),(0,0,z+.15),.249,'paper' if z<1.3 else 'red',9,r2=.246)
    for z in (6.84,7.15,8.05): m.rod((0,0,z),(0,0,z+.078),.171,'tar',8)
    m.box(0,0,8.36,2.76,.16,.17,'dark')
    for s in (-1,1):
        m.boxbeam((0,0,7.40),(s*1.18,0,8.35),.061,'steel')
    for x in (-1.14,0,1.14):
        m.rod((x,0,8.42),(x,0,9.02),.055,'ink',7)
        for i in range(4): m.rod((x,0,8.48+i*.11),(x,0,8.56+i*.11),.15,'tealdark',8,r2=.085)
    # Service cutout, small fuse box and elbow.
    m.box(.31,0,5.95,.4,.4,.69,'blue2')
    m.box(.31,-.224,5.95,.34,.05,.58,'slab')
    m.rod((.25,0,6.24),(.25,0,7.15),.034,'black',6)
    m.rod((0,-.21,1.38),(0,-.16,5.91),.026,'tar',6)
    m.box(0,-.235,2.49,.26,.06,.37,'signal')
    m.quad([(-.08,-.273,2.49),(.03,-.273,2.63),(.008,-.273,2.52),(.08,-.273,2.52),(-.037,-.273,2.34),(-.01,-.273,2.49)],'ink')

def stall(m):
    for x in (-1.78,1.78):
        for y in (-1.15,1.15): m.box(x,y,1.30,.12,.13,2.60,'wood')
    m.box(0,1.04,1.32,3.64,.12,1.88,'sea')
    for i in range(6): m.box(-1.65+i*.66,1.04,1.38,.042,.145,1.94,'wood2')
    for y in (-.89,.78): m.box(0,y,1.02,3.88,.17,.17,'mahogany')
    m.box(0,-.29,1.11,3.95,1.95,.13,'wood2')
    for i in range(14):
        m.box(-1.80+i*.277,-1.23,.67,.26,.095,.83,['teal','sea','tealdark'][i%3])
    roof(m,0,0,2.67,4.32,3.1,.72,['rust','zinc','blue2','rust','coral','steel'],16)
    # Repeated fascia panels and a scalloped, faded canvas valance.
    for i in range(11):
        xx=-1.97+i*.395;p='ivory' if i%3 else 'rust'
        m.quad([(xx-.197,-1.56,2.71),(xx+.197,-1.56,2.71),(xx+.197,-1.56,2.49),(xx,-1.57,2.42),(xx-.197,-1.56,2.49)],p)
    # Tris tub silhouettes have open centres, raised rims and ventilation slots.
    for i in range(4):
        x=-1.45+i*.94;y=-.64; p=['rust','blue','crate','teal'][i]
        m.box(x,y,1.24,.78,.60,.10,p)
        for s in (-1,1):
            m.box(x+s*.385,y,1.37,.064,.64,.30,p)
            for z in (1.27,1.43,1.54): m.box(x,y+s*.3,z,.81,.059,.058,p)
            # The outer vertical ribs sit proud of the horizontal slats.
            for k in (-.31,-.10,.10,.31):m.box(x+k,y+s*.348,1.40,.051,.049,.26,p)
        for j in range(3):
            yy=y-.16+j*.15
            m.rod((x-.22,yy,1.49),(x+.16,yy,1.49),.055,'fish',5,r2=.013)
            m.quad([(x+.15,yy,1.49),(x+.25,yy-.062,1.49),(x+.25,yy+.062,1.49)],'steel')
    m.box(.98,.67,1.78,1.15,.14,.71,'paper')
    m.box(.98,.585,1.78,.97,.04,.51,'tealdark')
    # Painted fish insignia, without invented commercial signage.
    m.quad([(.64,.554,1.78),(.89,.554,1.92),(1.21,.554,1.80),(.89,.554,1.65)],'paper')
    m.quad([(1.14,.55,1.80),(1.35,.55,1.91),(1.35,.55,1.66)],'paper')

def pyramid(m,x,y,z,bottom,top,rise,p):
    b=bottom/2;t=top/2
    pts=[(x+i*w,y+j*w,z+h) for w,h in [(b,0),(t,rise)] for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    m.poly(pts,[(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,4+(i+1)%4,4+i) for i in range(4)],p)

def langgar(m):
    m.box(0,0,.17,5.51,5.10,.34,'slab')
    m.box(0,0,.42,5.40,5.0,.16,'sand')
    for x in (-2.34,0,2.34):
        for y in (-2.06,2.06):
            if x==0 and y<0:continue
            m.box(x,y,1.63,.19,.19,2.27,'paper')
            m.box(x,y,.67,.32,.32,.34,'teal')
            m.box(x,y,2.6,.31,.31,.24,'wood2')
    m.box(0,.51,1.58,4.49,2.85,2.16,'sea')
    m.box(0,-.95,1.46,1.12,.12,1.92,'tealdark')
    for x in (-1.46,1.46): window(m,x,-.94,1.64,.88,.92)
    for x in (-1.65,1.65):
        m.box(x,-2.09,.98,1.44,.10,.11,'wood2')
        for i in range(6):m.box(x-.6+i*.235,-2.09,.76,.06,.08,.40,'paper')
    for z,b,t,h,p in [(2.65,6.0,3.43,1.12,'tealdark'),(3.77,3.39,3.39,.33,'wood2'),(4.10,4.34,1.88,1.07,'sea'),(5.17,1.85,1.85,.24,'paper'),(5.41,2.54,.20,.96,'tealdark')]:
        pyramid(m,0,0,z,b,t,h,p)
        if b>t:
            for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]:
                m.rod((i*b/2,j*b/2,z+.014),(i*t/2,j*t/2,z+h+.014),.046,'ochre',6)
    m.rod((0,0,6.35),(0,0,6.76),.08,'sun',7,r2=.013)
    for x in (-1.65,1.65):
        m.rod((x,-2.18,2.03),(x,-2.18,2.70),.026,'wood',5)
        m.rod((x,-2.18,1.74),(x,-2.18,2.05),.14,'light',6)
        for z in (1.74,2.04): m.rod((x,-2.18,z),(x,-2.18,z+.042),.16,'mahogany',6)
    for n in range(3):m.box(0,-2.49-n*.23,.37-.13*n,1.51,.29,.17,'salt')

def pump(m):
    m.box(-.8,.35,.26,8.2,6.3,.52,'slab')
    m.box(-.8,.40,2.66,7.92,5.85,4.25,'paper')
    for x in (-4.62,-2.64,-.67,1.31,3.07):
        m.box(x,-2.57,2.64,.19,.2,4.28,'concrete')
    m.box(-.79,-2.65,.84,7.92,.16,.65,'sea')
    for i in range(3):
        x=-3.65+i*2.03
        window(m,x,-2.57,3.45,1.46,.92)
        m.box(x,-2.57,1.79,1.38,.12,1.21,'glass')
        for j in range(5):m.box(x,-2.66,1.30+.238*j,1.34,.16,.085,'shutter')
    roof(m,-.81,.40,4.78,8.43,6.34,1.05,['rust','blue2','blue','steel','blue2','rust','blue'],24)
    # External discharge manifold, flanges and lowered pipe elbows.
    for y in (-1.60,.46,2.45):
        m.rod((3.05,y,2.09),(4.27,y,2.09),.34,'teal',10)
        m.rod((3.36,y,2.09),(3.49,y,2.09),.45,'shutter',10)
        m.rod((4.19,y,2.09),(4.68,y,1.63),.34,'sea',10)
        m.rod((4.59,y,1.72),(4.59,y,.04),.34,'teal',10)
        m.rod((4.59,y,.80),(4.59,y,.95),.43,'shutter',10)
    # Roof ventilator has open slatted faces and a raised zinc cap.
    m.box(-1.61,.38,5.94,3.23,1.31,.89,'glass')
    for i in range(10):
        m.box(-3.0+i*.308,-.29,5.99,.088,.11,.68,'slab')
    roof(m,-1.61,.38,6.44,3.61,1.72,.33,['blue2','steel','blue2'],8)
    for x in (-4.43,-4.01):m.rod((x,-2.85,.47),(x,-2.85,4.97),.036,'tar',6)
    for n in range(11):m.rod((-4.43,-2.85,.89+n*.37),(-4.01,-2.85,.89+n*.37),.031,'steel',5)

def buoy(m):
    for a,b,r,s,p in [(0,.15,.26,.35,'tealdark'),(.15,.40,.35,.55,'teal'),(.40,.65,.55,.52,'coral'),(.65,.79,.52,.43,'ivory'),(.79,.86,.43,.27,'coral'),(.86,1.10,.24,.14,'mahogany')]:
        m.rod((0,0,a),(0,0,b),r,p,12,r2=s)
    for x in (-.18,.18):
        for y in (-.18,.18):
            m.rod((x*1.6,y*1.6,.81),(x,y,1.70),.036,'sun',5)
    m.rod((0,0,1.02),(0,0,1.70),.046,'tar',7)
    m.rod((0,0,1.67),(0,0,1.76),.32,'tealdark',8)
    m.rod((0,0,1.76),(0,0,2.04),.222,'light',8)
    for i in range(4):
        x=.227*math.cos(TAU*i/4);y=.227*math.sin(TAU*i/4)
        m.rod((x,y,1.74),(x,y,2.07),.024,'wood',5)
    m.rod((0,0,2.06),(0,0,2.24),.32,'teal',8,r2=.07)
    m.ring(0,0,2.31,.10,.028,'signal','y',8)

def sekunar(m):
    """Two-masted interpretive working sekunar, bow at local -Y."""
    stations=[(-7.32,.065,2.63),(-6.64,.63,2.20),(-5.18,1.37,1.87),
              (-3.26,1.83,1.72),(-.78,2.04,1.66),(1.64,2.02,1.72),
              (3.89,1.82,1.92),(5.75,1.34,2.14),(6.84,.84,2.36),(7.09,.65,2.46)]
    # Cross-sections run under the keel and around both wales, then across
    # individual, longitudinal deck strakes. No parallel deck stain facets.
    cross=[(-1,1),(-.995,.91),(-.98,.86),(-.96,.71),(-.91,.67),(-.77,.34),
           (-.20,.045),(0,.0),(.20,.045),(.77,.34),(.91,.67),(.96,.71),
           (.98,.86),(.995,.91),(1,1)]+[(i/6,1) for i in (5,4,3,2,1,0,-1,-2,-3,-4,-5)]
    base=['wood','ivory','coral','ochre','teal','tealdark','mahogany','mahogany',
          'tealdark','teal','ochre','coral','ivory','wood']
    woods=['wood2','sand','wood2','wood2','reed','wood2','wood2','sand','wood2','reed','wood2','wood2']
    n=len(cross);pts=[];faces=[];colors=[]
    for j,(y,w,top) in enumerate(stations):
        keel=.11*(abs(y)/7.32)**2
        pts += [(w*u,y,keel+(top-keel)*v) for u,v in cross]
        if j:
            for i in range(n):
                a=(j-1)*n+i;b=(j-1)*n+(i+1)%n
                faces.append([a,b,b+n,a+n]);colors.append((base+woods)[i])
    faces.extend([list(range(n)),list(range(len(pts)-n,len(pts)))])
    m.shell(pts,faces,colors+['mahogany','wood'])
    for sign in (-1,1):
        for j in range(len(stations)-1):
            y,w,h=stations[j];yy,ww,hh=stations[j+1]
            m.rod((sign*w,y,h+.03),(sign*ww,yy,hh+.03),.055,'sand',5)
    # A compact pilothouse and raised coaming leave a forward working deck.
    m.box(0,4.37,2.21,2.31,2.8,.32,'wood')
    m.box(0,4.41,2.92,2.16,2.42,1.18,'wood2')
    m.box(0,4.39,3.57,2.55,2.79,.17,'rust')
    m.box(0,4.39,3.69,2.28,2.48,.08,'sand')
    for x in (-.60,0,.6):m.box(x,3.184,3.05,.47,.065,.50,'glass')
    for side in (-1,1):
        for y in (3.75,4.37,4.99): m.box(side*1.098,y,3.05,.060,.47,.5,'tealdark')
    m.box(0,1.04,1.89,1.26,1.63,.30,'wood')
    for i in range(5):m.box(-.49+i*.25,1.04,2.06,.21,1.59,.07,'wood2')
    # Tapered spars support distinct gaff sails. Seams are
    # vertex pigments within the canvas. Both faces share its 25 mm hem.
    def cloth(corners,shades,belly):
        a,b,c,d=map(Vector,corners)
        pts=[];facets=[];paints=[]
        nx,ny=5,3
        for j in range(ny+1):
            v=j/ny
            for i in range(nx+1):
                u=i/nx
                p=a.lerp(b,u).lerp(d.lerp(c,u),v)
                p.x+=belly*math.sin(math.pi*u)*math.sin(math.pi*v)
                pts.append(p)
                if i and j:
                    k=j*(nx+1)+i
                    facets.append([k-nx-2,k-nx-1,k,k-1]);paints.append(shades[(i-1)%len(shades)])
        m.laminate(pts,facets,paints,(.025,0,0))
    def triangular(a,b,c,shade,belly):
        center=(Vector(a)+Vector(b)+Vector(c))/3;center.x+=belly
        m.laminate([a,b,c,center],[(0,1,3),(1,2,3),(2,0,3)],
                   [shade,'paper' if shade!='rust' else 'coral',shade],(.025,0,0))
    for j,(y,top,gaff,reach) in enumerate([(-3.02,12.02,9.23,2.04),(2.42,10.72,8.02,6.76)]):
        m.rod((0,y,1.61),(0,y+.52,top),.133,'mahogany',7,r2=.065)
        m.rod((.10,y+.36,gaff),(.23,reach-.40,gaff+.83),.068,'wood2',6,r2=.047)
        m.rod((.12,y,2.65),(.16,reach,3.56),.076,'wood2',6,r2=.049)
        cloth([(.12,y+.13,2.79),(.16,reach-.11,3.69),(.23,reach-.52,gaff+.68),
               (.1,y+.42,gaff-.13)],['ivory','paper','offwhite','paper','sand'] if j==0
               else ['sand','offwhite','paper','offwhite','reed'],.60 if j==0 else .44)
        triangular((.05,y+.56,top-.26),(.15,reach-.56,gaff+.95),(.09,y+.40,gaff+.14),'paper',.18)
        for side in (-1,1):
            for k in (-.49,.55):
                x=side*(1.72 if j==0 else 1.85);yy=y+k
                m.ring(x,yy,1.82 if j==0 else 1.91,.090,.023,'tar','y',6)
                m.rod((x,yy,1.83 if j==0 else 1.93),(0,y+.48,top-.39),.022,'tar',4)
        m.rod((0,y+.50,top-.18),(.13,reach-.18,3.65),.015,'tar',4)
    m.rod((0,-5.76,1.93),(0,-9.87,3.25),.112,'wood2',7,r2=.056)
    m.rod((0,-9.84,3.26),(0,-2.54,11.91),.019,'tar',4)
    for a,b,c in [((.035,-9.62,3.44),(.045,-3.44,11.00),(.12,-6.12,4.23)),
                  ((.04,-6.20,2.73),(.05,-2.71,10.97),(.16,-3.65,3.65))]:
        triangular(a,b,c,'ivory',.28)
    m.quad([(.0,-2.52,12.04),(.0,-1.68,11.89),(.0,-2.51,11.69)],'rust',.025)
    # Stern rails and three lashed black fenders are functional hull details.
    for side in (-1,1):
        for y in (3.38,4.60,5.74):
            width=1.85-(y-3.38)*.18;z=1.93+(y-3.38)*.10
            m.rod((side*width,y,z),(side*width,y,z+.63),.039,'wood',5)
        m.rod((side*1.85,3.38,2.55),(side*1.42,5.74,2.79),.05,'reed',5)
        for y,w in [(-4.67,1.46),(.12,2.0),(3.11,1.85)]:
            m.ring(side*w,y,1.35,.18,.057,'tar','y',8)
            m.rod((side*w,y,1.50),(side*w*.97,y+.08,1.79),.025,'reed',4)


MODELS = {'sekunar_pinisi':sekunar,'kampung_house_alt':stilt_alt,'perahu_wooden':perahu,'kampung_stilt_house':stilt,'ncicd_seawall_segment':wall,
          'pln_utility_pole':pole,'tpi_market_stall':stall,'langgar_pavilion':langgar,
          'pluit_pump_station':pump,'archival_buoy':buoy}

def construct(name):
    g=Mesh();MODELS[name](g)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(g.verts,[],g.faces);mesh.update()
    # Align the lowest vertex exactly with the placement plane.
    bottom=min(v.co.z for v in mesh.vertices)
    for v in mesh.vertices: v.co.z-=bottom
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    paints=mesh.color_attributes.new(name='Ink pigment',type='BYTE_COLOR',domain='CORNER')
    mesh.color_attributes.active_color=paints
    for i,poly in enumerate(mesh.polygons):
        p=g.paints[i]
        for k in poly.loop_indices: paints.data[k].color=color(p)
    mat=bpy.data.materials.new('Flat pigments')
    mat.use_nodes=True
    mat.use_backface_culling=True
    bsdf=mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value=(1,1,1,1)
    bsdf.inputs['Roughness'].default_value=.96
    vc=mat.node_tree.nodes.new('ShaderNodeVertexColor');vc.layer_name='Ink pigment'
    mat.node_tree.links.new(vc.outputs['Color'],bsdf.inputs['Base Color'])
    mesh.materials.append(mat)
    if 'light' in g.paints:
        lamp=bpy.data.materials.new('Lantern enamel')
        lamp.use_nodes=True
        lamp.use_backface_culling=True
        bs=lamp.node_tree.nodes.get('Principled BSDF')
        bs.inputs['Base Color'].default_value=(1,1,1,1)
        bs.inputs['Emission Color'].default_value=color('light')
        bs.inputs['Emission Strength'].default_value=.45
        vc=lamp.node_tree.nodes.new('ShaderNodeVertexColor');vc.layer_name='Ink pigment'
        lamp.node_tree.links.new(vc.outputs['Color'],bs.inputs['Base Color'])
        mesh.materials.append(lamp)
        for i,p in enumerate(g.paints):
            if p=='light': mesh.polygons[i].material_index=1
    mesh.calc_loop_triangles()
    tris=len(mesh.loop_triangles)
    assert tris<(3401 if name=='sekunar_pinisi' else 3500),(name,tris)
    print('PASANG HERO',name,tris,tuple(round(i,2) for i in obj.dimensions),flush=True)
    return obj

def proof_render(obj,name):
    scene=bpy.context.scene
    scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.use_denoising=False
    scene.render.resolution_x=480;scene.render.resolution_y=480;scene.render.resolution_percentage=100
    scene.view_settings.view_transform='Standard'
    scene.view_settings.look='None'
    scene.world.use_nodes=True
    bg=scene.world.node_tree.nodes['Background'];bg.inputs[0].default_value=(.90,.88,.81,1);bg.inputs[1].default_value=.64
    verts=[v.co.copy() for v in obj.data.vertices]
    bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.025))
    floor=bpy.context.object
    mat=bpy.data.materials.new('Proof paper');mat.diffuse_color=(.76,.76,.70,1);floor.data.materials.append(mat)
    bpy.ops.object.light_add(type='AREA',location=(-8,-12,18))
    key=bpy.context.object;key.data.energy=3700;key.data.shape='DISK';key.data.size=8
    key.rotation_euler=(-key.location).to_track_quat('-Z','Y').to_euler()
    angles={'perahu_wooden':(1.65,-1.00,1.14),'langgar_pavilion':(.83,-1.8,.54),'sekunar_pinisi':(1.70,-.95,.72)}
    view=Vector(angles.get(name,(1.02,-1.68,.88))).normalized()
    bpy.ops.object.camera_add();cam=bpy.context.object;cam.data.type='ORTHO';scene.camera=cam
    rot=(-view).to_track_quat('-Z','Y');cam.rotation_euler=rot.to_euler()
    vv=[rot.inverted()@v for v in verts]
    mi=Vector([min(a[i] for a in vv) for i in range(3)])
    ma=Vector([max(a[i] for a in vv) for i in range(3)])
    cam.location=rot@((ma+mi)*.5)+view*22
    cam.data.ortho_scale=max((ma-mi).x,(ma-mi).y)*1.18
    scene.render.filepath=str(PROOFS/(name+'.png'))
    bpy.ops.render.render(write_still=True)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--only',choices=MODELS)
    parser.add_argument('--skip-render',action='store_true')
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    OUTPUT.mkdir(parents=True,exist_ok=True);PROOFS.mkdir(parents=True,exist_ok=True)
    for name in ([args.only] if args.only else MODELS):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.scene.world=bpy.data.worlds.new('Studio')
        obj=construct(name)
        if not args.skip_render:proof_render(obj,name)
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True);bpy.context.view_layer.objects.active=obj
        bpy.ops.export_scene.gltf(filepath=str(OUTPUT/(name+'.glb')),export_format='GLB',
                                  use_selection=True,export_yup=True,export_animations=False,
                                  export_texcoords=False,export_vertex_color='MATERIAL')
if __name__=='__main__':main()
