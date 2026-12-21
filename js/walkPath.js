// Exhibition metres are local to the walk. No mark on this path is a survey coordinate.
const startZ=21,endZ=-429;
export const guidedStops=[
  {zone:0,record:'tris',position:[.37,3.03,5.05],target:[1.75,2.04,-3.04],marker:[.60,2.2]},
  {zone:1,record:'rob',position:[2.32,2.83,-119.1],target:[12.25,3.10,-132.9],marker:[1.23,-121.7]},
  {zone:2,record:'rumah panggung',position:[.8,3.08,-142.15],target:[-5.7,3.53,-160.5],marker:[.38,-151.0]},
  {zone:2,record:'langgar',position:[.8,3.03,-299.0],target:[-6.62,3.91,-305.55],marker:[.44,-299.1]},
  {zone:3,record:'F-03',position:[1.85,6.65,-431.95],target:[12.8,2.84,-413.7],marker:[1.34,-429.0]}
].map((stop,index)=>Object.freeze({...stop,index,id:stop.record,chapter:stop.zone+1}));

// Four transverse thresholds are materially distinct. The lengths printed on them
// are distances inside the exhibition, separate from the footprint map and the DEM.
const thresholds=[
  {z:21,d:0,id:'Pelabuhan Muara Baru',en:'Muara Baru harbour',colour:'#7f6349'},
  {z:-99,d:120,id:'Kampung Pojok',en:'Kampung Pojok',colour:'#657c73'},
  {z:-132,d:153,id:'Warisan & kampung',en:'Heritage & kampung',colour:'#986c53'},
  {z:-378,d:399,id:'Anjungan 2045',en:'2045 overlook',colour:'#706b7e'},
  {z:-429,d:450,id:'Ujung jalur',en:'End of walk',colour:'#706b7e'}
];

export function addThresholds(W,selectLayer) {
  for(const [i,g] of thresholds.entries()){
    selectLayer(['shore0','wallStreet','wallStreet','overlook','overlook'][i]);
    if(i===4)continue;
    const y=i===3?1.155:1.152;
    for(let a=0;a<10;a++){
      const x=-2.35+a*.56;
      W.box(x,y+.009,g.z,.53,.028,.48,g.colour);
      W.face([[x-.205,y+.027,g.z-.075],[x+.205,y+.027,g.z-.075],[x+.205,y+.027,g.z+.025],[x-.205,y+.027,g.z+.025]],'#cab991');
    }
    if(i===1){
      // Timber portal jambs mark the curated transition. The water lies beyond
      // the open side of this frame until the later-era wall occludes the view.
      for(const x of [-2.92,3.85]){
        W.box(x,2.97,g.z,.23,3.70,.33,'#856e51');
        W.box(x,1.60,g.z,.28,.89,.39,'#778170');
      }
      W.box(.465,4.81,g.z,7.17,.19,.32,'#9a805e');
      W.beam([-2.83,3.93,g.z],[-1.98,4.78,g.z],.072,'#8e785a');
      W.beam([3.82,3.93,g.z],[2.97,4.78,g.z],.072,'#8e785a');
    }
  }
}

function pathX(z){
  const controls=[[21,.62],[5,.57],[-23,.17],[-55,.8],[-99,.60],[-122,1.24],[-151,.38],[-187,-.15],[-234,.68],[-273,.39],[-299,.44],[-330,.26],[-378,.68],[-405,1.30],[-429,1.34]];
  for(let i=1;i<controls.length;i++){
    const [z1,x1]=controls[i-1],[z2,x2]=controls[i];
    if(z>=z2){const f=Math.max(0,Math.min(1,(z1-z)/(z1-z2)));return x1+(x2-x1)*f*f*(3-2*f);}
  }
  return 1.34;
}

function label(T,w,h) {
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.round(1024*h/w);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  const mat=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide});
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat);mesh.userData.skipInk=true;
  return {mesh,texture,ctx:canvas.getContext('2d'),w:canvas.width,h:canvas.height};
}

export function createWalkPath(T,root,floor){
  const group=new T.Group();group.name='450 m interpretive walk';group.visible=false;root.add(group);
  const p=[],c=[];
  // A narrow two-colour inlay has a continuous dark edge and a broken
  // turquoise centre. Small arrowheads make direction visible at ground level.
  const ink=new T.Color('#656c58'),mint=new T.Color('#81b3a0'),brass=new T.Color('#e4bd75');
  const vertex=(x,z,dy,col)=>{p.push(x,floor(x,z)+dy,z);c.push(col.r,col.g,col.b);};
  function ribbon(z1,z2,width,dy,col){
    const x1=pathX(z1),x2=pathX(z2);
    for(const [x,z] of [[x1-width,z1],[x1+width,z1],[x2+width,z2],[x1-width,z1],[x2+width,z2],[x2-width,z2]])vertex(x,z,dy,col);
  }
  for(let z=startZ;z>endZ;z-=2){
    const end=Math.max(endZ,z-2);
    ribbon(z,end,.089,.041,ink);
    ribbon(z-.08,Math.max(end,z-1.68),.044,.045,mint);
    if((startZ-z)%10===0){
      const x=pathX(z-.8);
      for(const [u,v] of [[-.22,.1],[0,-.30],[.22,.1]])vertex(x+u,z-.8+v,.051,brass);
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
  const tide={value:0};
  const pathMaterial=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  pathMaterial.onBeforeCompile=s=>{
    s.uniforms.walkTide=tide;
    s.vertexShader='uniform float walkTide;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.y=max(position.y,walkTide+0.015+(position.y-1.14)*.12);');
  };
  const strip=new T.Mesh(geo,pathMaterial);strip.name='Painted walking line';strip.userData.skipInk=true;group.add(strip);
  const plates=thresholds.map((g,i)=>{
    const overhead=i===1,x=overhead?.465:i===4?-1.23:-2.19,y=floor(x,g.z);
    const printed=label(T,overhead?4.85:2.45,overhead?1.05:.73);
    // An opaque board must mask the normal silhouettes of timbers behind its lettering.
    printed.mesh.userData.skipInk=false;
    printed.mesh.position.set(x,overhead?4.70:y+1.30,g.z+(overhead?.208:-.48));
    printed.mesh.rotation.y=overhead?0:.17;group.add(printed.mesh);
    let support=null;
    if(!overhead){
      support=new T.Mesh(new T.BoxGeometry(.10,1.33,.11),new T.MeshLambertMaterial({color:'#806e55'}));
      support.position.set(x,y+.64,g.z-.59);group.add(support);
    }
    return {...printed,g,support,overhead};
  });
  let lang=null,visible=false,current=0,visited=new Set(),reduced=false,show=true;
  // A tall soft light marks the stop to walk to, so it stays visible from far down the pier.
  const beam=new T.Mesh(new T.CylinderGeometry(.22,.22,36,14,1,true),new T.MeshBasicMaterial({color:'#fff3d6',transparent:true,opacity:.26,depthWrite:false,fog:false,side:T.DoubleSide}));
  beam.userData.skipInk=true;beam.userData.skipPicking=true;beam.visible=false;group.add(beam);
  const termKeys=['tris','rob','rumah panggung','langgar'];let readStops=new Set();
  function aimBeam(){
    if(readStops.has(current)&&current===4){beam.visible=false;return;}
    const idx=readStops.has(current)?Math.min(4,current+1):current,[x,z]=guidedStops[idx].marker;
    beam.position.set(x,floor(x,z)+18,z);beam.visible=true;
  }
  function makeStopBubble(T,num){
    const cv=document.createElement('canvas');cv.width=192;cv.height=192;
    const ctx=cv.getContext('2d');
    ctx.clearRect(0,0,192,192);
    // Frosted navy pill with crisp white ring
    ctx.fillStyle='rgba(15,34,61,0.92)';
    ctx.beginPath();ctx.arc(96,74,50,0,Math.PI*2);ctx.fill();
    ctx.lineWidth=6;ctx.strokeStyle='#F8FBFF';ctx.stroke();
    // Number
    ctx.fillStyle='#FFFFFF';ctx.font='700 54px "Plus Jakarta Sans",system-ui,sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(num),96,77);
    // Downward gold chevron pointer
    ctx.fillStyle='#F6CE88';
    ctx.beginPath();ctx.moveTo(74,132);ctx.lineTo(118,132);ctx.lineTo(96,164);ctx.closePath();ctx.fill();
    const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
    const sprite=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthTest:true,depthWrite:false}));
    sprite.scale.set(0.86,0.86,1);
    sprite.userData.skipInk=true;sprite.userData.skipPicking=true;
    return sprite;
  }
  const stations=guidedStops.map((stop,i)=>{
    const [x,z]=stop.marker,holder=new T.Group();holder.position.set(x,floor(x,z)+.063,z);group.add(holder);
    const disk=(inner,outer,colour)=>{
      const geom=inner===0?new T.CircleGeometry(outer,36):new T.RingGeometry(inner,outer,44);
      const o=new T.Mesh(geom,new T.MeshBasicMaterial({color:colour,side:T.DoubleSide,depthWrite:false,transparent:true}));
      o.rotation.x=-Math.PI/2;o.userData.skipInk=true;holder.add(o);return o;
    };
    const base=disk(0,.56,'#0F223D');base.position.y=.003;
    const rim=disk(.46,.54,'#F8FBFF');rim.position.y=.008;
    const pulse=disk(.62,.69,'#F6CE88');pulse.position.y=.011;
    const letter=label(T,.60,.60);letter.mesh.material.transparent=true;letter.mesh.material.depthWrite=false;letter.mesh.rotation.x=-Math.PI/2;letter.mesh.position.y=.014;holder.add(letter.mesh);
    letter.ctx.clearRect(0,0,letter.w,letter.h);letter.ctx.fillStyle='#FFFFFF';letter.ctx.font='700 660px "Plus Jakarta Sans",system-ui,sans-serif';letter.ctx.textAlign='center';letter.ctx.textBaseline='middle';letter.ctx.fillText(String(i+1),512,565);letter.texture.needsUpdate=true;
    const bubble=makeStopBubble(T,i+1);bubble.position.y=1.55;holder.add(bubble);
    return {holder,rim,pulse,base,bubble,visited:false};
  });
  function print(l){
    if(lang===l)return;lang=l;
    for(const {ctx,texture,w,h,g,overhead} of plates){
      ctx.fillStyle='#304b43';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#c7ab78';ctx.lineWidth=7;ctx.strokeRect(12,12,w-24,h-24);
      ctx.fillStyle='#f7e5ba';ctx.font='bold '+(overhead?68:60)+'px Georgia,serif';
      ctx.fillText(l==='en'?g.en:g.id,38,h*(overhead?.47:.41),overhead?w*.59:w-76);
      ctx.fillStyle='#e9bf81';ctx.font='bold '+(overhead?60:43)+'px monospace';
      ctx.fillText(g.d+' m'+(overhead?'':' / 450 m'),overhead?w*.69:39,h*(overhead?.47:.67),overhead?w*.27:w-78);
      ctx.fillStyle='#dfdfc3';ctx.font='bold '+(overhead?32:26)+'px sans-serif';
      ctx.fillText(l==='en'?'EXHIBITION DISTANCE · SCHEMATIC':'JARAK PAMERAN · SKEMATIS',39,h*.85,w-78);
      texture.needsUpdate=true;
    }
  }
  function setJourney(s={}){
    if(s.visitedStops!==undefined)visited=new Set(s.visitedStops);
    if(s.discovered!==undefined){readStops=new Set();termKeys.forEach((k,i)=>{if(s.discovered.includes(k))readStops.add(i);});if((s.seen||[]).includes('F-03'))readStops.add(4);}
    if(Number.isInteger(s.stop))current=s.stop;
    if(s.started!==undefined)visible=s.started;
    if(s.aerial!==undefined)show=!s.aerial;
    if(s.reduced!==undefined)reduced=s.reduced;
    if(s.lang!==undefined||!lang)print(s.lang==='en'?'en':'id');
    group.visible=visible&&show;
    aimBeam();
    stations.forEach((v,i)=>{
      v.visited=visited.has(i);v.rim.material.color.set(v.visited?'#94A3B8':i===current?'#F6CE88':'#F8FBFF');
      v.base.material.color.set(v.visited?'#334155':'#0F223D');
      v.pulse.visible=!v.visited;
      v.bubble.visible=!v.visited;
    });
  }
  function update(t,water) {
    tide.value=water;
    beam.material.opacity=reduced?.22:.18+.08*Math.sin(t*2.6);
    if(!group.visible)return;
    stations.forEach((v,i)=>{
      const [x,z]=guidedStops[i].marker;v.holder.position.y=Math.max(floor(x,z)+.063,water+.066);
      if(!v.visited){
        const f=reduced?.45:(Math.sin(t*2.3-i*.34)+1)*.5;
        v.pulse.scale.setScalar(1.03+.26*f);v.pulse.material.opacity=.82-.34*f;
        v.bubble.position.y=reduced?1.55:1.52+.18*Math.sin(t*2.6-i*.5);
      }
    });
  }
  // Printed type and horizontal ring details lose projection size faster than
  // the continuous trail. Keep the latter visible at all three quality levels.
  const visibility={low:[27,22],balanced:[40,38],high:[52,54]};
  function setFocus(pos,quality='balanced'){
    const [boardReach,ringReach]=visibility[quality]||visibility.balanced;
    for(const p of plates){
      const near=p.mesh.position.distanceToSquared(pos)<=boardReach*boardReach;
      p.mesh.visible=near;if(p.support)p.support.visible=near;
    }
    for(const s of stations)s.holder.visible=s.holder.position.distanceToSquared(pos)<=ringReach*ringReach;
  }
  setJourney();return {group,setJourney,setFocus,update};
}

// Return an intersected, visible exhibit only if the first rendered solid along
// the ray carries that record. This respects walls, model holes, and era culling.
export function pickSceneExhibit(root,raycaster,maxDistance) {
  if(!root.visible||maxDistance<=0)return null;
  let best=null,bestDistance=Math.min(raycaster.far,maxDistance??Infinity);
  const previousFar=raycaster.far;
  root.updateWorldMatrix(true,true);
  const hits=[];
  try{
    root.traverseVisible(object=>{
      if(!object.isMesh||object.isSprite||object.userData.skipPicking)return;
      let parent=object;
      while(parent!==root&&!parent.userData.evidenceId)parent=parent.parent;
      const record=parent.userData.evidenceId;
      // Visible exhibit faces that opt out of the ink pre-pass can still be
      // clicked. Decorative translucent surfaces do not mask a real exhibit.
      if(!record&&(object.userData.skipInk||object.material?.depthWrite===false))return;
      raycaster.far=bestDistance;hits.length=0;object.raycast(raycaster,hits);
      for(const hit of hits){
        if(hit.distance>bestDistance)continue;
        bestDistance=hit.distance;
        const spans=object.userData.evidenceSpans;
        best=spans?spans.find(span=>hit.faceIndex<span.end)?.record??null:
          object.userData.evidenceIdsByInstance?.[hit.instanceId]??record??null;
      }
    });
  }finally{raycaster.far=previousFar;}
  return best;
}
