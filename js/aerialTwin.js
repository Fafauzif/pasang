// All geographic marks come from the supplied harbour extract. Its compact
// rows encode oriented footprint proxies, not cadastral polygon outlines.
import * as T from '../lib/three.module.js';
import {mapStories,elevationColours} from './mapStories.js';

const extent = {left:-940,right:1590,top:-1175,bottom:2060};
const riskColors=elevationColours.data,memoryColors=elevationColours.memory;
const tau = Math.PI*2;
const clamp = T.MathUtils.clamp;
const riskIndex = e => e<=0 ? 0 : e<=1 ? 1 : e<=2 ? 2 : 3;

function lineSegments(positions,color){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  return new T.LineSegments(g,new T.LineBasicMaterial({color}));
}

// Liang-Barsky clips crossing source ways at the edge of the survey sheet.
function clipSegment([x,z],[endX,endZ]){
  const dx=endX-x,dz=endZ-z;
  let t0=0,t1=1;
  for(const [p,q] of [[-dx,x-extent.left],[dx,extent.right-x],[-dz,z-extent.top],[dz,extent.bottom-z]]){
    if(p===0){if(q<0)return null;continue;}
    const r=q/p;
    if(p<0)t0=Math.max(t0,r); else t1=Math.min(t1,r);
    if(t0>t1)return null;
  }
  return [[x+t0*dx,z+t0*dz],[x+t1*dx,z+t1*dz]];
}
function stripLayer(records,widthFor,color,y){
  const verts=[];
  for(const record of records){
    const width=widthFor(record);
    for(let i=1;i<record.pts.length;i++){
      const segment=clipSegment(record.pts[i-1],record.pts[i]);
      if(!segment)continue;
      const [[x,z],[x2,z2]]=segment,dx=x2-x,dz=z2-z;
      const len=Math.hypot(dx,dz);
      if(!len)continue;
      const sx=-dz/len*width/2,sz=dx/len*width/2;
      verts.push(x+sx,y,z+sz,x-sx,y,z-sz,x2+sx,y,z2+sz,x-sx,y,z-sz,x2-sx,y,z2-sz,x2+sx,y,z2+sz);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  return new T.Mesh(g,new T.MeshBasicMaterial({color,side:T.DoubleSide}));
}
function ribbonStroke(points,width,color,opacity){
  const positions=[],indices=[];
  for(let i=0;i<points.length;i++){
    const [x,z]=points[i],prev=points[Math.max(0,i-1)],next=points[Math.min(i+1,points.length-1)];
    const normal=(a,b)=>{
      const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)||1;
      return [-dz/length,dx/length];
    };
    const first=normal(prev,points[i]),second=normal(points[i],next);
    const nx=first[0]+second[0],nz=first[1]+second[1],sum=Math.hypot(nx,nz)||1;
    const join=i===points.length-1?first:second;
    const length=width*.5/Math.max(.45,(nx*join[0]+nz*join[1])/sum);
    const dx=nx/sum*length,dz=nz/sum*length;
    positions.push(x+dx,10,z+dz,x-dx,10,z-dz);
    if(i){const n=i*2;indices.push(n-2,n-1,n,n-1,n+1,n);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);
  const mat=new T.MeshBasicMaterial({color,opacity,side:T.DoubleSide,transparent:true,depthTest:false,depthWrite:false});
  return new T.Mesh(g,mat);
}
function cropPolygon(points){
  for(const [axis,limit,sign] of [[0,extent.left,1],[0,extent.right,-1],[1,extent.top,1],[1,extent.bottom,-1]]){
    const output=[];
    for(let i=0;i<points.length;i++){
      const a=points[(i+points.length-1)%points.length],b=points[i];
      const inA=(a[axis]-limit)*sign>=0,inB=(b[axis]-limit)*sign>=0;
      if(inA!==inB){
        const t=(limit-a[axis])/(b[axis]-a[axis]);
        output.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
      }
      if(inB)output.push(b);
    }
    points=output;
  }
  return points;
}
function surface(contour,color,y){
  const shape=new T.Shape(contour.map(([x,z])=>new T.Vector2(x,-z)));
  const object=new T.Mesh(new T.ShapeGeometry(shape),new T.MeshBasicMaterial({color,side:T.DoubleSide}));
  object.rotation.x=-Math.PI/2;object.position.y=y;return object;
}
function chartLabel(text,{color='#f9e8bf',bg='#193b43',width=380,height=60,border=true}={}){
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d');
  ctx.font='600 23px monospace';
  canvas.width=Math.ceil(ctx.measureText(text).width+30);canvas.height=40;
  ctx.fillStyle=bg;ctx.fillRect(0,0,canvas.width,40);
  if(border){ctx.fillStyle='#c6a56a';ctx.fillRect(0,0,3,40);}
  ctx.font='600 23px monospace';ctx.fillStyle=color;
  ctx.textBaseline='middle';ctx.fillText(text,15,21);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  const obj=new T.Sprite(new T.SpriteMaterial({map:tex,depthWrite:false,depthTest:false,fog:false}));
  const scale=Math.min(width/canvas.width,height/canvas.height);
  obj.scale.set(canvas.width*scale,canvas.height*scale,1);obj.renderOrder=8;
  return obj;
}
function buildingMaterial(){
  return new T.ShaderMaterial({
    uniforms:{uDetail:{value:1},uExposure:{value:0},uSlate:{value:new T.Color(riskColors[3])},uTeal:{value:new T.Color(riskColors[2])}},
    vertexShader:`varying vec2 st;varying vec3 tint;varying float light;varying float viewDepth;
      uniform vec3 uSlate,uTeal;varying float roofExposure;
      void main(){
        st=uv;tint=instanceColor;
        float lowClass=step(.015,length(instanceColor-uSlate));
        float intermediateClass=1.-step(.015,length(instanceColor-uTeal));
        roofExposure=step(.9,normal.y)*lowClass*mix(1.,.48,intermediateClass);
        vec3 n=normalize(mat3(instanceMatrix)*normal);
        light=.67+.33*max(0.,dot(n,normalize(vec3(-.49,1.,.27))));
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.); viewDepth=-mv.z;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`varying vec2 st;varying vec3 tint;varying float light;varying float viewDepth;
      uniform float uDetail,uExposure;varying float roofExposure;
      void main(){
        vec2 d=min(st,1.-st)/max(fwidth(st),vec2(.0001));
        float edge=(1.-smoothstep(.12,1.,min(d.x,d.y)))*uDetail;
        vec3 col=tint*light*(1.-edge*.43);
        float rim=1.-smoothstep(.08,1.48,min(d.x,d.y));
        col+=tint*(.06+.58*rim)*roofExposure*uExposure;
        col=mix(col,vec3(.020,.048,.054),smoothstep(3200.,11000.,viewDepth)*.7);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  });
}

export function createAerialTwin(data,canvas=document.querySelector('#world')||document.querySelector('canvas')){
  const viewportHeight=()=>canvas?.clientHeight||window.innerHeight||800;
  const root=new T.Group();root.name='Survey sheet: OSM / Copernicus DEM';
  const {left,right,top,bottom}=extent;
  const cx=(right+left)/2,cz=(bottom+top)/2;
  const mapPaint=[];
  function paint(mesh,memory,data){
    mapPaint.push({mesh,memory,data});
    mesh.material.color.set(memory);
    return mesh;
  }
  const atlasBase=new T.Mesh(new T.BoxGeometry(right-left,22,bottom-top),new T.MeshBasicMaterial({color:'#26616a'}));
  atlasBase.position.set(cx,-17,cz);root.add(paint(atlasBase,'#698e88','#214853'));
  const coast=data.waters.find(w=>w.kind==='coastline');
  if(coast){
    // The source chain runs east to west. Close it on its landward (south) side.
    const pts=coast.pts;
    const perimeter=[...pts,[pts.at(-1)[0],bottom+2400],[pts[0][0],bottom+2400]];
    root.add(paint(surface(cropPolygon(perimeter),'#475e55',-5),'#af976e','#334a44'));
    // Western edge of the source chain lies inside our sheet; identify
    // western land via the boundary continuation south of that endpoint.
    if(pts.at(-1)[0]>left && pts.at(-1)[1]<top){
      root.add(paint(surface([[left,top],[pts.at(-1)[0],top],[pts.at(-1)[0],bottom],[left,bottom]],'#475e55',-5),'#af976e','#334a44'));
    }
  }
  for(const water of data.waters.filter(w=>w.kind==='dock')){
    const poly=cropPolygon(water.pts);
    if(poly.length>=3)root.add(paint(surface(poly,'#256470',-3.8),'#668780','#174756'));
  }
  // An authored exhibit ribbon is traced for 450 source-coordinate metres
  // along the OSM coastline, starting at the vertex nearest the named PPS
  // Nizam Zachman KKP office. It neither locates the TPI gate nor reconstructs
  // a street itinerary. The archive chapters span a wider geographic area.
  const landmarkById=new Map(data.named_buildings.map(b=>[b.id,b]));
  const portOffice=landmarkById.get(525515389),walkRibbon=[],ribbonLength=450;
  const ribbonGroup=new T.Group();ribbonGroup.name='Authored 450 m exhibition ribbon';root.add(ribbonGroup);
  if(coast&&portOffice){
    let start=0,best=Infinity;
    coast.pts.forEach(([x,z],i)=>{
      const d=Math.hypot(x-portOffice.cx,z-portOffice.cz);
      if(d<best){best=d;start=i;}
    });
    walkRibbon.push([...coast.pts[start]]);
    let remaining=ribbonLength;
    for(let j=start+1;j<coast.pts.length&&remaining>.0001;j++){
      const [x,z]=walkRibbon.at(-1),[xx,zz]=coast.pts[j];
      const length=Math.hypot(xx-x,zz-z);if(!length)continue;
      const f=Math.min(1,remaining/length);
      walkRibbon.push([x+(xx-x)*f,z+(zz-z)*f]);remaining-=length*f;
    }
    for(const [w,col,opacity] of [[32,'#402f22',.86],[18,'#a84821',1],[8,'#fff0b1',1]]){
      const stroke=ribbonStroke(walkRibbon,w,col,opacity);
      stroke.renderOrder=4+(32-w)/32;ribbonGroup.add(stroke);
    }
    for(const [x,z] of [walkRibbon[0],walkRibbon.at(-1)]){
      const dot=new T.Mesh(new T.RingGeometry(10,20,32),
        new T.MeshBasicMaterial({color:'#ffe6a5',side:T.DoubleSide,depthTest:false,depthWrite:false,transparent:true}));
      dot.rotation.x=-Math.PI/2;dot.position.set(x,12,z);dot.renderOrder=6;ribbonGroup.add(dot);
    }
  }
  ribbonGroup.userData={schematic:true,source:'OSM coastline',originLandmark:525515389,points:walkRibbon};
  const grid=[],ruler=[];
  for(let x=Math.ceil(left/100)*100;x<=right;x+=100){
    ruler.push(x,-2,top,x,-2,top+(x%500===0?27:12),x,-2,bottom,x,-2,bottom-(x%500===0?27:12));
    if(x%250===0)grid.push(x,-3.5,top,x,-3.5,bottom);
  }
  for(let z=Math.ceil(top/100)*100;z<=bottom;z+=100){
    ruler.push(left,-2,z,left+(z%500===0?27:12),-2,z,right,-2,z,right-(z%500===0?27:12),-2,z);
    if(z%250===0)grid.push(left,-3.5,z,right,-3.5,z);
  }
  root.add(lineSegments(grid,'#557c78'),lineSegments(ruler,'#c2c6a2'));
  root.add(lineSegments([left,-2,top,right,-2,top,right,-2,top,right,-2,bottom,right,-2,bottom,left,-2,bottom,left,-2,bottom,left,-2,top],'#9daf9d'));
  root.add(stripLayer(data.roads,r=>({primary:10,secondary:8,tertiary:6,residential:3.5,service:2.8}[r.hw]||2.1),'#9caa94',-2));
  root.add(stripLayer(data.waters,w=>({coastline:5.5,river:9,stream:4,breakwater:7,pier:3}[w.kind]||3),'#75bfc0',-.7));
  // Two spatial buckets allow native frustum rejection at closer scales.
  const buckets=[[],[]];data.buildings.forEach((b,i)=>buckets[Number(b[1]>cz)].push([b,i]));
  const material=buildingMaterial(),geometry=new T.BoxGeometry(1,1,1),transform=new T.Object3D();
  const roofGeometry=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2).translate(0,.5,0);
  const batches=buckets.map((rows,index)=>{
    const m=new T.InstancedMesh(geometry,material,rows.length);
    m.name='Footprint proxies '+(index?'south':'north');m.userData.layer='footprints';
    rows.forEach(([[x,z,w,d,h,e,r],i],j)=>{
      transform.position.set(x,h/2,z);transform.rotation.y=-r;transform.scale.set(w,h,d);
      transform.updateMatrix();m.setMatrixAt(j,transform.matrix);
      m.setColorAt(j,new T.Color(memoryColors[riskIndex(e)]));
    });
    m.computeBoundingBox();m.computeBoundingSphere();m.frustumCulled=true;
    root.add(m);return m;
  });
  const focusLabels={
    525515389:{id:'port',label:'KKP · PPS NIZAM ZACHMAN'},
    210111756:{id:'port',label:'PERUM PENDARATAN IKAN'},
    366423090:{id:'seawall',label:'RUMAH POMPA WADUK PLUIT TIMUR'},
    210917133:{id:'heritage',label:'PASAR IKAN'},
    211354060:{id:'heritage',label:'KSOP · SUNDA KELAPA'}
  };
  let selected=null;
  const favored=new Set(['Masjid Waladuna','Pasar Muara Baru','Masjid Keramat Luar Batang','Waduk Pluit Tengah']);
  const nameKey=(x,z)=>x+','+z;
  const heights=new Map(data.buildings.filter(b=>b[7]).map(b=>[nameKey(b[0],b[1]),b[4]]));
  const pins=data.named_buildings.map(source=>{
    const b=source.id===1444315259?{...source,name:'Masjid Waladuna'}:source;
    const hero=favored.has(b.name)||!!focusLabels[b.id];
    return {b,hero,p:new T.Vector3(b.cx,(heights.get(nameKey(b.cx,b.cz))||5)+(hero?95:23),b.cz)};
  });
  const stems=[];const pinGeo=new T.OctahedronGeometry(1,0);
  const nodes=new T.InstancedMesh(pinGeo,new T.MeshBasicMaterial({color:'#f6ba6d'}),pins.length);
  const labels=[];
  pins.forEach(({b,hero,p},i)=>{
    stems.push(b.cx,1,b.cz,p.x,p.y,p.z);
    transform.position.copy(p);transform.rotation.set(0,0,0);transform.scale.setScalar(hero?11:5.2);
    transform.updateMatrix();nodes.setMatrixAt(i,transform.matrix);
    if(hero){
      const spec=focusLabels[b.id];
      const tag=chartLabel(spec?.label||b.name,{width:345,height:35});
      if(spec)tag.userData.forFocus=spec.id;
      tag.position.copy(p);tag.position.y+=12;
      tag.material.sizeAttenuation=false;
      tag.center.set(b.name==='Waduk Pluit Tengah'?1:0,0);
      tag.userData.aspect=tag.scale.x/tag.scale.y;tag.userData.align=tag.center.x;tag.userData.record=b;
      root.add(tag);labels.push(tag);
    }
  });
  nodes.computeBoundingSphere();root.add(nodes,lineSegments(stems,'#c8a76a'));
  const north=chartLabel('N',{width:75,height:44});
  north.position.set(right-100,24,top+66);root.add(north);
  root.add(lineSegments([right-100,1,top+90,right-100,1,top+248,
    right-100,1,top+90,right-123,1,top+145,right-100,1,top+90,right-77,1,top+145],'#f3e2af'));
  const barX=left+90,barZ=bottom-55;
  root.add(lineSegments([barX,2,barZ,barX+500,2,barZ,barX,2,barZ-20,barX,2,barZ+8,barX+500,2,barZ-20,barX+500,2,barZ+8],'#ebdcac'));
  const scaleLabel=chartLabel('500 m',{width:120,height:30});
  scaleLabel.position.set(barX+250,20,barZ);root.add(scaleLabel);
  for(const mark of [north,scaleLabel]){
    mark.material.sizeAttenuation=false;
    mark.userData.aspect=mark.scale.x/mark.scale.y;
  }
  // Endpoints belong to the authored exhibition ribbon, not surveyed events.
  const walkTags=[];
  for(const [lang,captions] of [['id',['Mulai','Akhir']],['en',['Start','Finish']]]){
    captions.forEach((caption,index)=>{
      const tag=chartLabel(caption,{color:'#fff6de',bg:'#714021',border:false});
      const point=(index?walkRibbon.at(-1):walkRibbon[0])||[0,0];
      tag.position.set(point[0],28,point[1]);
      tag.material.sizeAttenuation=false;
      tag.userData={aspect:tag.scale.x/tag.scale.y,align:index,walk:true,lang,endpoint:index};
      tag.center.set(index,0);
      root.add(tag);walkTags.push(tag);
    });
  }
  labels.unshift(...walkTags);
  let language='id',lastCamera=null;
  const previewCamera=new T.PerspectiveCamera();
  const projection=new T.Vector3();
  let lens='memory',quality='balanced',azimuth=0,elevation=0,radiusFactor=1,era=0;
  let center=new T.Vector3(cx,0,cz);
  function frame(camera){
    lastCamera=camera;
    const tangent=Math.tan((camera.fov||55)*Math.PI/360);
    const aspect=camera.aspect||1.5;
    const yaw=azimuth+(aspect>.78?-1.26:-.09),pitch=clamp(elevation+(aspect>.78?.99:1.14),.32,1.48);
    const dir=new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    const side=new T.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
    const up=new T.Vector3().crossVectors(dir,side).normalize();
    // Fit opposite edges together. Framing the geometric centre alone leaves
    // the near corner much larger than the far corner in an oblique view.
    const fitX=tangent*aspect*(aspect>.8?.83:.89),fitY=tangent*(aspect>.8?.82:.68);
    let east=-Infinity,west=-Infinity,high=-Infinity,low=-Infinity;
    for(const x of [left,right])for(const z of [top,bottom]){
      const pt=new T.Vector3(x-cx,0,z-cz);
      const forward=pt.dot(dir),u=pt.dot(side)/fitX,v=pt.dot(up)/fitY;
      east=Math.max(east,forward+u);west=Math.max(west,forward-u);
      high=Math.max(high,forward+v);low=Math.max(low,forward-v);
    }
    const nominal=Math.max((east+west)*.5,(high+low)*.5);
    const offset=T.MathUtils.smoothstep(radiusFactor,.36,1);
    const focus=center.clone().addScaledVector(side,(east-west)*fitX*.5*offset)
      .addScaledVector(up,(high-low)*fitY*.5*offset);
    const range=nominal*radiusFactor;
    // Leave the desktop reading rail beside the survey sheet and fly targets.
    // In portrait the compact atlas header occupies space above the map.
    const wide=aspect>1.12&&(canvas?.clientWidth||window.innerWidth)>780;
    if(wide)focus.addScaledVector(side,-range*tangent*aspect*.18);
    else if(aspect<.85)focus.addScaledVector(up,range*tangent*(lens==='memory'?.34:.41));
    const useRoofLod=range>(quality==='low'?3400:7200);
    for(const batch of batches)batch.geometry=useRoofLod?roofGeometry:geometry;
    material.uniforms.uDetail.value=quality==='low'?0:1-T.MathUtils.smoothstep(range,4200,7700);
    const pos=focus.clone().addScaledVector(dir,range);
    previewCamera.copy(camera,false);previewCamera.position.copy(pos);previewCamera.lookAt(focus);previewCamera.updateMatrixWorld();
    const vh=viewportHeight(),vw=vh*aspect;
    for(const mark of [north,scaleLabel]){
      const scale=22*2*tangent/vh;mark.scale.set(scale*mark.userData.aspect,scale,1);
    }
    // Put each endpoint caption on the outside of the route as the map turns.
    const endpoints=walkTags.slice(0,2).map(tag=>tag.position.clone().project(previewCamera));
    walkTags.forEach(tag=>{
      const i=tag.userData.endpoint;
      tag.userData.align=endpoints[i].x<=endpoints[1-i].x?1:0;
      tag.center.y=i;
    });
    const accepted=Array.from(document.querySelectorAll(
      '.in-map [data-hud-obstacle], .in-map #field-drawer:not([hidden]), .in-map #map-guide .atlas-controls'
    ),element=>element.getBoundingClientRect()).filter(r=>r.width&&r.height)
      .map(r=>({x:r.left,y:r.top,w:r.width,h:r.height}));
    for(const label of labels){
      if((label.userData.forFocus&&label.userData.forFocus!==selected)||(label.userData.walk && (lens!=='memory'||label.userData.lang!==language||!walkRibbon.length))){label.visible=false;continue;}
      const h=aspect>.75?23:22,w=h*label.userData.aspect;
      const scale=h*2*tangent/vh;label.scale.set(scale*label.userData.aspect,scale,1);
      projection.copy(label.position).project(previewCamera);
      const anchorX=(projection.x+1)*vw/2,anchorY=(1-projection.y)*vh/2;
      label.visible=false;
      for(const align of [label.userData.align,1-label.userData.align]){
        const x=anchorX-align*w,y=anchorY-(1-label.center.y)*h;
        if(x<3||x+w>vw-3||y<0||y+h>vh)continue;
        if(accepted.some(r=>r.x<x+w+3&&r.x+r.w>x-3&&r.y<y+h+2&&r.y+r.h>y-2))continue;
        label.center.x=align;label.visible=true;
        const rect={x,y,w,h};label.userData.bounds=rect;accepted.push(rect);break;
      }
    }
    return {position:pos.toArray(),target:focus.toArray()};
  }
  function setLens(next){
    if(next===lens)return;lens=next;setEra(era);
    ribbonGroup.visible=lens==='memory';
    for(const entry of mapPaint)entry.mesh.material.color.set(entry[lens]);
    buckets.forEach((rows,k)=>{
      rows.forEach(([[,,,,,e],i],j)=>batches[k].setColorAt(j,new T.Color(lens==='data'?riskColors[riskIndex(e)]:memoryColors[riskIndex(e)])));
      batches[k].instanceColor.needsUpdate=true;
    });
    if(lastCamera)frame(lastCamera);
  }
  function setEra(value){
    if(!Number.isFinite(value))return;
    era=clamp(value,0,2);
    // Emphasis indexes measured DEM classes. The tide-gauge MSL datum is
    // deliberately absent from this shader and never becomes a parcel depth.
    material.uniforms.uExposure.value=lens==='data'?.15+.85*Math.max(0,era-1):0;
  }
  function pick(ndc,camera){
    const proj=new T.Vector3(),aspect=camera.aspect||1;
    const vh=viewportHeight();
    const px=(ndc.x+1)*vh*aspect/2,py=(1-ndc.y)*vh/2;
    for(const label of labels){
      const r=label.userData.bounds;
      if(!label.userData.walk&&label.visible&&r&&px>=r.x&&px<=r.x+r.w&&py>=r.y&&py<=r.y+r.h)return label.userData.record;
    }
    let best=null,dMin=Infinity;
    for(const {p,b} of pins){
      proj.copy(p).project(camera);
      if(proj.z>1||proj.z< -1)continue;
      const d=Math.hypot((proj.x-ndc.x)*aspect,proj.y-ndc.y);
      if(d<.038&&d<dMin){best=b;dMin=d;}
    }
    return best;
  }
  return {
    root,counts:data.counts,frame,pick,setLens,setEra,
    get routeLabels(){
      return walkTags.filter(tag=>tag.visible&&tag.userData.bounds).map(tag=>({
        endpoint:tag.userData.endpoint,lang:tag.userData.lang,...tag.userData.bounds
      }));
    },
    apply(camera){const f=frame(camera);camera.position.fromArray(f.position);camera.lookAt(...f.target);camera.updateMatrixWorld();},
    orbit(dx,dy){azimuth=(azimuth-dx*.006)%tau;elevation=clamp(elevation+dy*.004,-.82,.49);},
    zoom(factor){if(Number.isFinite(factor)&&factor>0)radiusFactor=clamp(radiusFactor*factor,.08,2.1);},
    pan(dx,dy){const s=radiusFactor*2.4;
      const yaw=azimuth+((canvas?.clientWidth||window.innerWidth)/viewportHeight()>.78?-1.26:-.09);
      center.x=clamp(center.x-s*(dx*Math.cos(yaw)+dy*Math.sin(yaw)),left,right);
      center.z=clamp(center.z+s*(dx*Math.sin(yaw)-dy*Math.cos(yaw)),top,bottom);
    },
    setQuality(value){quality=value.toLowerCase();},
    setLanguage(lang){language=lang==='en'?'en':'id';if(lastCamera)frame(lastCamera);},
    flyToCallout(id,camera){
      const story=mapStories.find(item=>item.id===id);selected=story?.id||null;
      azimuth=0;elevation=0;
      if(!story){radiusFactor=1;center.set(cx,0,cz);return frame(camera);}
      const sites=story.landmarks.map(key=>landmarkById.get(key)).filter(Boolean);
      if(sites.length){
        center.set(sites.reduce((n,b)=>n+b.cx,0)/sites.length,0,sites.reduce((n,b)=>n+b.cz,0)/sites.length);
        radiusFactor=story.zoom;
      }
      return frame(camera);
    },
    reset(){selected=null;azimuth=0;elevation=0;radiusFactor=1;center.set(cx,0,cz);}
  };
}
