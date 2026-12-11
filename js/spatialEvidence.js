import {spatialReadings} from './storyData.js';

const colours = {ink:'#173332',cream:'#f2e6c4',mint:'#9dd3bd',brass:'#e4a764',metal:'#45665e'};
const mm = (value,lang) => new Intl.NumberFormat(lang==='en'?'en-US':'id-ID').format(value);
const intersects = (a,b,pad=4) => a.left<b.right+pad && a.right>b.left-pad && a.top<b.bottom+pad && a.bottom>b.top-pad;
const linkStyle = new URL('../css/spatialEvidence.css',import.meta.url).href;

// These measuring instruments are exhibits. Bar lengths compare two GPS rates,
// using one shared graphic scale. Their plinth heights have no geodetic meaning.
export function createSpatialEvidence({THREE:T,root,openRecord}){
  if(!document.querySelector('link[data-evidence-style]')){
    const link=document.createElement('link');link.rel='stylesheet';link.href=linkStyle;
    link.dataset.evidenceStyle='';document.head.append(link);
  }
  const solids=new T.Group();solids.name='Interpretive instruments • N-03 N-04 F-03';
  root.add(solids);
  const boardFaces=[],materials=new Map(),unit=new T.BoxGeometry(1,1,1);
  function material(colour){
    if(!materials.has(colour))materials.set(colour,new T.MeshBasicMaterial({color:colour}));
    return materials.get(colour);
  }
  function box(parent,x,y,z,w,h,d,colour){
    const mesh=new T.Mesh(unit,material(colour));mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
    parent.add(mesh);return mesh;
  }
  function board(parent,x,y,z,w,h,angle,kind){
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.round(1024*h/w);
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=4;texture.minFilter=T.LinearMipmapLinearFilter;
    const mat=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide});
    const plane=new T.Mesh(new T.PlaneGeometry(w,h),mat);
    plane.position.set(x,y,z);plane.rotation.y=angle;plane.userData.skipInk=true;parent.add(plane);
    boardFaces.push({canvas,texture,kind});
  }
  function printBoards(lang){
    const isID=lang==='id';
    for(const {canvas,texture,kind} of boardFaces){
      const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
      ctx.fillStyle=colours.ink;ctx.fillRect(0,0,w,h);
      ctx.strokeStyle=colours.cream;ctx.lineWidth=6;ctx.strokeRect(8,8,w-16,h-16);
      const text=(s,x,y,size,col=colours.cream,weight='bold')=>{
        ctx.fillStyle=col;ctx.font=weight+' '+size+'px sans-serif';ctx.fillText(s,x,y,w-x-26);
      };
      if(kind==='rates'){
        text(isID?'GERAK TANAH  /  GPS 2023':'LAND MOTION  /  2023 GPS',35,h*.19,46);
        ctx.fillStyle=colours.metal;ctx.fillRect(35,h*.245,w-70,3);
        text('≈10',32,h*.64,112,colours.brass);text('≈4',w*.54,h*.64,112,colours.mint);
        text('MUARA BARU',36,h*.79,36);text(isID?'RERATA JAKARTA':'JAKARTA MEAN',w*.55,h*.79,36);
        text((isID?'cm/tahun':'cm/year')+'   ·   DINAS SDA',36,h*.92,29,colours.cream,'normal');
      }else{
        text(isID?'SKENARIO 2045':'2045 SCENARIO',34,h*.2,47,colours.mint);
        text(isID?'+1,17 m':'+1.17 m',32,h*.60,127);
        text(isID?'DI ATAS MSL 2021':'ABOVE 2021 MSL',35,h*.775,48);
        text('SUNDA KELAPA',35,h*.924,34,colours.mint);
      }
      texture.needsUpdate=true;
    }
  }
  function instrument(x,z){
    const g=new T.Group();g.userData.evidenceId='N-03';g.name=z>-60?'N-12 · comparison standards':'N-11 · comparison standards';g.position.set(x,1.26,z);g.rotation.y=-.23;solids.add(g);
    // A sloped display stand sits behind two ten-division measuring staffs.
    box(g,0,.085,0,2.34,.17,.92,colours.metal);
    box(g,0,.20,0,2.18,.07,.81,colours.cream);
    for(const [dx,rate,colour] of [[-.68,10,colours.brass],[.67,4,colours.mint]]){
      const firstPart=g.children.length;
      const measureH=.234*rate;
      box(g,dx,.22+measureH/2,.04,.23,measureH,.23,colours.ink);
      box(g,dx,.22+measureH/2,.174,.16,measureH,.043,colour);
      box(g,dx,.22+measureH,.05,.34,.064,.35,colour);
      for(let i=0;i<=rate;i++){
        const span=i%2?.065:.12;box(g,dx+.06-span/2,.25+i*.229,.203,span,.023,.025,colours.ink);
      }
      for(const part of g.children.slice(firstPart))part.userData.evidenceId=rate===10?'N-03':'N-04';
    }
    box(g,-.89,.94,-.4,.09,1.52,.09,colours.metal);box(g,.89,.94,-.4,.09,1.52,.09,colours.metal);
    // Sign sits to the left of the staffs so their ratio remains visible even
    // when facing the station from a shallow angle.
    box(g,-1.4,1.05,-.31,.085,1.79,.085,colours.metal);
    box(g,-1.4,2.0,-.28,1.54,.77,.11,colours.ink);
    board(g,-1.4,2.0,-.211,1.52,.75,0,'rates');
  }
  instrument(5.25,-11.75);instrument(4.64,-124.65);

  const ribbon=new T.Group();ribbon.name='F-03 schematic wall datum';ribbon.userData.evidenceId='F-03';solids.add(ribbon);
  // Local zero and annotated +1.17 m are a comparison ruler. The gauge datum
  // cannot be transferred onto a Muara Baru wall without a vertical tie.
  const wallX=13.98,nearZ=-131.5,farZ=-151.5,midZ=(nearZ+farZ)/2;
  const y0=.10,datum=y0+1.17;
  const strip=new T.Mesh(new T.PlaneGeometry(nearZ-farZ,.37),new T.MeshBasicMaterial({
    color:colours.mint,side:T.DoubleSide,transparent:true,opacity:.54,depthWrite:false
  }));
  strip.position.set(wallX,datum+.185,midZ);strip.rotation.y=-Math.PI/2;
  strip.userData.skipInk=true;ribbon.add(strip);
  box(ribbon,wallX-.014,datum,midZ,.034,.048,nearZ-farZ,colours.cream);
  box(ribbon,wallX-.04,y0,midZ,.035,.035,nearZ-farZ,colours.mint);
  for(let z=farZ;z<=nearZ;z+=2){
    box(ribbon,wallX-.06,datum+.1,z,.055,.20,.045,colours.cream);
  }
  for(const z of [nearZ,farZ])box(ribbon,wallX-.05,y0+.585,z,.07,1.17,.065,colours.mint);
  box(ribbon,wallX-.09,2.04,-139.3,.08,1.28,3.21,colours.ink);
  board(ribbon,wallX-.15,2.04,-139.3,3.18,1.25,-Math.PI/2,'scenario');

  // Colour is an instance attribute, so all graduations, rods and feet at
  // each station share a draw. Separate batches keep each site frustum-cullable.
  const hardware=new T.MeshBasicMaterial({color:0xffffff});
  for(const station of solids.children){
    const parts=station.children.filter(item=>item.geometry===unit);
    if(!parts.length)continue;
    const batch=new T.InstancedMesh(unit,hardware,parts.length);
    batch.name=station.name+' · calibration marks and support';
    batch.userData.evidenceIdsByInstance=parts.map(part=>part.userData.evidenceId||station.userData.evidenceId);
    for(const [i,part] of parts.entries()){
      part.updateMatrix();batch.setMatrixAt(i,part.matrix);
      batch.setColorAt(i,part.material.color);station.remove(part);
    }
    batch.computeBoundingSphere();station.add(batch);
  }
  for(const m of materials.values())m.dispose();

  const overlay=document.createElement('div');overlay.id='spatial-evidence';overlay.hidden=true;
  const panel=document.createElement('section');panel.className='translation-plaque';panel.dataset.spatialPlaque='';
  const leader=document.createElement('span');leader.className='translation-leader';leader.ariaHidden='true';
  overlay.append(leader,panel);document.body.append(overlay);
  let current=null,panelSize=null,lastRecord='',lastLanguage='',lang='id',snapshot=null,instrumentBounds=null;
  const temp=new T.Vector3(),screen=new T.Vector3();
  const measurementPoints=[
    {key:'rates-port',position:[4.8,3.75,-11.75],reach:28,type:'rates'},
    {key:'rates-pojok',position:[4.29,3.76,-124.65],reach:27,type:'rates'},
    {key:'wall-datum',position:[wallX-.18,2.56,-139.3],reach:22,type:'datum'},
    {key:'pump',position:[7.1,5.8,-152],reach:20,type:'pump'}
  ];
  const memoryPoints=[...spatialReadings,measurementPoints.at(-1)];
  const physicalBounds=new Map();
  for(let i=0;i<2;i++){
    const extent=new T.Box3().setFromObject(solids.children[i]),verts=[];
    for(const x of [extent.min.x,extent.max.x])for(const y of [extent.min.y,extent.max.y])for(const z of [extent.min.z,extent.max.z]){
      verts.push(new T.Vector3(x,y,z));
    }
    physicalBounds.set(measurementPoints[i].key,verts);
  }
  function protectedInstrument(key,rect,camera){
    const corners=physicalBounds.get(key);if(!corners)return null;
    const r={left:Infinity,top:Infinity,right:-Infinity,bottom:-Infinity};
    for(const v of corners){
      screen.copy(v).project(camera);if(screen.z<0||screen.z>1)return null;
      const x=rect.left+(1+screen.x)*rect.width*.5,y=rect.top+(1-screen.y)*rect.height*.5;
      r.left=Math.min(r.left,x);r.right=Math.max(r.right,x);r.top=Math.min(r.top,y);r.bottom=Math.max(r.bottom,y);
    }
    return r;
  }
  function setState(state){
    if(!state)return;
    const nextLang=state.lang==='en'?'en':'id';
    if(nextLang!==lastLanguage){lang=nextLang;lastLanguage=lang;printBoards(lang);lastRecord='';panelSize=null}
    solids.visible=state.started&&!state.aerial&&state.lens==='data';
    ribbon.visible=Number(state.era)>=.78;
    if(!state.started||state.aerial){hide()}
  }
  function hide(){overlay.hidden=true;current=null;snapshot=null}
  function el(tag,text,cls=''){const v=document.createElement(tag);v.textContent=text;if(cls)v.className=cls;return v}
  function link(code,label){
    const b=el('button',label,'plaque-record');b.type='button';b.dataset.record=code;
    b.addEventListener('click',()=>openRecord(code));return b;
  }
  function renderPlaque(record){
    const id=lang==='id';
    const title=el('strong','','translation-title'),body=el('span','','translation-note'),actions=el('span','','translation-actions');
    panel.lang=lang;panel.dataset.kind=record.type||'word';panel.dataset.spatialKey=record.key;
    if(!record.type){
      const trigger=link(record.key,'');trigger.className='translation-word';
      trigger.append(el('span',record.term),el('span',' ↔ ','translation-pair'),el('span',record.english));
      trigger.setAttribute('aria-label',record.term+' · '+record.english+' · '+(id?'Buka glosarium':'Read glossary'));
      title.append(trigger);
      body.textContent=record.note[id?0:1];
      actions.hidden=true;
    }else if(record.type==='rates'){
      title.append(el('span',id?'Penurunan tanah · GPS 2023':'Subsidence · 2023 GPS','rates-heading-long'),
        el('span','GPS 2023 · Dinas SDA','rates-heading-short'));
      body.textContent=id?'Stasiun dengan laju tertinggi di Muara Baru dan rerata jaringan Jakarta.':'Highest reported Muara Baru station and Jakarta network mean.';
      for(const [code,place,rate] of [['N-03','Muara Baru',10],['N-04',id?'Rerata Jakarta':'Jakarta mean',4]]){
        const action=link(code,'');action.append(el('span',place,'rate-place'),document.createTextNode(' ≈'+rate+' '+(id?'cm/th':'cm/yr')+' ↗'));
        actions.append(action);
      }
    }else if(record.type==='datum'){
      title.textContent=(id?'Skenario':'Scenario')+' 2045  ·  +'+mm(1.17,lang)+' m';
      body.textContent=id?'Skema muka air pasang relatif ke MSL 2021 di Sunda Kelapa. Kedalaman jalan belum diketahui.':'Schematic tide level above 2021 MSL at Sunda Kelapa. Street depths remain unknown.';
      actions.append(link('F-03',id?'Skenario +117 cm ↗':'+117 cm scenario ↗'));
    }else{
      title.textContent=id?'Rembesan Muara Baru':'Seepage at Muara Baru';
      body.textContent=id?'Laporan 6 Agustus 2026. Letak rembesan dekat rumah pompa dalam adegan ini rekaan.':'Reported 6 August 2026. Seepage beside this pump is an authored placement.';
      actions.append(link('S-01',id?'Laporan rembesan ↗':'Seepage report ↗'));
    }
    panel.replaceChildren(title,body,actions);panel.setAttribute('aria-label',title.textContent);
  }
  function update(camera,canvas,state,{blocked=false,avoid=[]}={}){
    setState(state);
    if(!state.started||state.aerial||blocked||state.mode==='guided'||document.body.classList.contains('field-reading')){hide();return}
    const rect=canvas.getBoundingClientRect(),space={left:rect.left+8,right:rect.right-8,top:rect.top+8,bottom:rect.bottom-8};
    const points=state.lens==='data'?measurementPoints:memoryPoints;
    const candidates=[];
    for(const q of points){
      if(q.type==='datum'&&Number(state.era)<.78||q.type==='pump'&&Number(state.era)<.78)continue;
      temp.fromArray(q.position);const distance=camera.position.distanceTo(temp);if(distance<1.15||distance>q.reach)continue;
      screen.copy(temp).project(camera);
      if(screen.z<0||screen.z>=1||Math.abs(screen.x)>.93||screen.y>.61||screen.y<-.65)continue;
      candidates.push({q,x:rect.left+(screen.x+1)*rect.width*.5,y:rect.top+(1-screen.y)*rect.height*.5,
        score:distance/q.reach+Math.abs(screen.x)*.35-(current===q.key ? .095 : 0)});
    }
    candidates.sort((a,b)=>a.score-b.score);
    if(!candidates.length){hide();return}
    overlay.hidden=false;
    for(const {q,x,y} of candidates){
      if(lastRecord!==q.key){renderPlaque(q);lastRecord=q.key;panelSize=null}
      if(!panelSize||panelSize.viewport!==rect.width){
        const bounds=panel.getBoundingClientRect();panelSize={w:bounds.width,h:bounds.height,viewport:rect.width};
      }
      const {w,h}=panelSize;
      // On a narrow display, leave the central line of sight open while
      // keeping the label vertically adjacent to its object.
      const nearSide=x<rect.left+rect.width/2?space.left:space.right-w;
      const farSide=nearSide===space.left?space.right-w:space.left;
      const choices=rect.width<=650?[
        [nearSide,y-h-14],[nearSide,y+14],[farSide,y-h-14],[farSide,y+14]
      ]:[[x+14,y-h-15],[x-w-14,y-h-15],[x+14,y+16],[x-w-14,y+16],[x-w/2,y-h-18],[x-w/2,y+18]];
      for(let [left,top] of choices){
        left=Math.max(space.left,Math.min(space.right-w,left));
        if(top<space.top||top+h>space.bottom)continue;
        const bounds={left,top,right:left+w,bottom:top+h,width:w,height:h};
        if(avoid.some(other=>intersects(bounds,other)))continue;
        // Keep a patch of clear scene around the subject.
        if(x>left-4&&x<left+w+4&&y>top-4&&y<top+h+4)continue;
        panel.style.transform='translate('+Math.round(left)+'px,'+Math.round(top)+'px)';
        const endX=Math.max(left,Math.min(left+w,x)),endY=Math.max(top,Math.min(top+h,y));
        leader.style.width=Math.hypot(endX-x,endY-y)+'px';
        leader.style.transform='translate('+x+'px,'+y+'px) rotate('+Math.atan2(endY-y,endX-x)+'rad)';
        snapshot=bounds;current=q.key;instrumentBounds=protectedInstrument(q.key,rect,camera);return;
      }
    }
    hide();
  }
  const bounds=()=>overlay.hidden||!snapshot?[]:instrumentBounds?[snapshot,instrumentBounds]:[snapshot];
  printBoards(lang);solids.visible=false;
  return {setState,update,bounds,group:solids};
}
