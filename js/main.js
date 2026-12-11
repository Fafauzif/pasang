import * as THREE from '../lib/three.module.js';
import {GLTFLoader} from '../lib/addons/loaders/GLTFLoader.js';
import {createHarbourOpening} from './harbourOpening.js';
import {createSpatialEvidence} from './spatialEvidence.js';
import {createWorld} from './world.js';
import {createAerialTwin} from './aerialTwin.js';
import {createInkPass} from './inkShader.js';
import {createControls} from './controls.js';
import {createHarbourLight} from './lighting.js';
import {createSoundscape} from './audio.js';
import {createArchive} from './archive.js';
import {createUI} from './ui.js';
import {createInspection,pinLabel} from './inspection.js';
import {createMapGuide} from './mapGuide.js';
import {chapterEras,coreWords,firstStop,newJourney,recordTerm,routeProgress,visitStop,stopRead} from './journey.js';

const canvas=document.querySelector('#world');
const state={
  started:false,mode:'guided',zone:0,era:0,lens:'memory',aerial:false,lang:'id',journey:newJourney(),mapFocus:null,
  quality:matchMedia('(max-width:650px)').matches?'low':'balanced',
  muted:true,volume:.52,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,webgl:true
};
const modelNames=['sekunar_pinisi','perahu_wooden','kampung_stilt_house','kampung_house_alt','ncicd_seawall_segment','pln_utility_pole','tpi_market_stall','langgar_pavilion','pluit_pump_station','archival_buoy'];
const scene=new THREE.Scene(), mapScene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(55,1,.18,2700);
const sound=createSoundscape();
let inspection,mapGuide,opening,spatialEvidence,updateLight, world, map, renderer,ink,archive,controls,ui,flight=null,returnView,geo;
let ledger=[], loadedModels=0, frameCount=0, elapsed=0, pendingArchive=null, failure=null, userMuted=false;
let active=true, lastTime=0,dirty=true;
const intervals=[],submission=[];
const tmp=new THREE.Vector3(), up=new THREE.Vector3(0,1,0);
const spatialStyles=document.createElement("link");spatialStyles.rel="stylesheet";spatialStyles.href="./css/pins.css";document.head.append(spatialStyles);
const anchorLayer=document.createElement('div');
anchorLayer.id='spatial-anchors';document.body.append(anchorLayer);
let anchorButtons=[],lastLabel='';
let normalEra=-1,normalLens='';
function markDirty(){dirty=true;}
function renderUI(){
  ui.render(state);updateDistance();spatialEvidence?.setState(state);mapGuide?.update(state);
  inspection?.update(state);world?.setJourney?.({...state.journey,zone:state.zone,lang:state.lang,started:state.started,aerial:state.aerial,reduced:state.reduced});
  markDirty();
}
function blocked(){return !!document.querySelector('dialog[open]');}

function openFullRecord(id='index'){
  if(state.started&&state.webgl&&inspection&&archive){
    inspection.library(typeof id==='object'?'OSM-'+id.id:id);
  }else if(archive){
    if(typeof id==='object')archive.openLandmark(id);else archive.open(id);
  }else pendingArchive=id;
  controls?.clear();markDirty();
}
function openRecord(id){
  if(typeof id==='string'&&!state.journey.seen.includes(id)){state.journey.seen.push(id);renderUI();}
  sound.play('page');
  if(!state.webgl||!inspection){openFullRecord(id);return;}
  inspection.open(id);markDirty();
}
function setEra(value){
  if(!Number.isFinite(value))return;
  state.era=THREE.MathUtils.clamp(value,0,2);
  sound.era(state.era);world?.setState(state);map?.setEra(state.era);
}
function enterChapter(zone){
  const j=state.journey;
  state.zone=zone;
  if(!j.visitedChapters.includes(zone))j.visitedChapters.push(zone);
  if(state.mode==='guided')setEra(chapterEras[zone]);
}
// Short on-screen coaching that never blocks input.
let toastTimer=0;
function toast(text,ms=5000){
  const el=document.getElementById('arrival-banner');if(!el)return;
  el.textContent=text;el.hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.hidden=true;},ms);
}
function hideToast(){const el=document.getElementById('arrival-banner');if(el)el.hidden=true;clearTimeout(toastTimer);}
const L=(id,en)=>state.lang==='en'?en:id;
const coarse=matchMedia('(pointer:coarse)');
function controlsHint(){
  toast(coarse.matches?L('Jalan: stik kiri. Menoleh: geser layar. Baca kartu: ketuk Baca.','Walk: left stick. Look: drag the screen. Read a card: tap Read.')
    :L('Jalan: WASD atau panah. Menoleh: seret mouse. Baca kartu: E. Lanjut: Spasi.','Walk: WASD or arrows. Look: drag the mouse. Read a card: E. Next stop: Space.'),11000);
}
function arrivalToast(stop){
  if(state.mode!=='guided'||stopRead(state.journey,stop))return;
  toast(L('Kamu sampai di titik '+(stop+1)+'. Tekan E untuk membaca.','You made it to stop '+(stop+1)+'. Press E to read.'),6000);
}
let lastDistance='';
const headingVec=new THREE.Vector3();
function updateDistance(){
  const el=document.getElementById('guided-distance');
  if(!el||!world||!state.started)return;
  let text='';
  if(state.mode==='guided'&&!state.aerial){
    const j=state.journey,read=stopRead(j);
    if(!(read&&j.stop===4)){
      const idx=read?Math.min(4,j.stop+1):j.stop,[sx,,sz]=world.guidedStops[idx].position;
      const d=Math.round(Math.hypot(camera.position.x-sx,camera.position.z-sz));
      camera.getWorldDirection(headingVec);
      const tx=sx-camera.position.x,tz=sz-camera.position.z;
      const turn=Math.atan2(headingVec.x*tz-headingVec.z*tx,headingVec.x*tx+headingVec.z*tz);
      const way=Math.abs(turn)<.5?L('tepat di depan ▲','straight ahead ▲'):Math.abs(turn)>2.4?L('ada di belakangmu ↺','behind you ↺'):turn>0?L('ada di kanan ▶','to your right ▶'):L('◀ ada di kiri','◀ to your left');
      if(!read&&d<8)text=L('Kamu sudah di titik ini. Tekan E.','You are at the stop. Press E.');
      else if(!read)text=L(d+' m lagi ke titik '+(idx+1)+', '+way,d+' m to stop '+(idx+1)+', '+way);
      else text=L('Berikutnya titik '+(idx+1)+', '+d+' m, '+way+'. Atau tekan Spasi.','Next is stop '+(idx+1)+', '+d+' m away, '+way+'. Or press Space.');
    }
  }
  if(text!==lastDistance){lastDistance=text;el.textContent=text;el.hidden=!text;}
}
function updateRoutePosition(){
  updateDistance();
  const j=state.journey,z=camera.position.z;
  j.progress=routeProgress(z);
  const guide=document.getElementById('hud');
  guide?.style.setProperty('--walk-progress',String(j.progress));
  const available=j.stop===1&&state.zone===1;
  if(available!==j.comparisonAvailable){j.comparisonAvailable=available;renderUI();}
}
function naturalWalk(zone){
  markDirty();
  const j=state.journey;
  const changed=zone!==state.zone;
  if(changed)enterChapter(zone);
  const homes=world.guidedStops;
  const halfway=(homes[2].position[2]+homes[3].position[2])/2;
  const stop=zone===2&&camera.position.z<halfway?3:firstStop[zone];
  const stopChanged=j.stop!==stop;
  j.stop=stop;
  const [sx,,sz]=world.guidedStops[stop].position;
  const arrived=!j.visitedStops.includes(stop)&&Math.hypot(camera.position.x-sx,camera.position.z-sz)<8;
  if(arrived)visitStop(j,stop);
  if(arrived)arrivalToast(stop);
  if(changed||stopChanged||arrived){
    renderUI();
  }
  updateRoutePosition();
}
function setStreetCamera(){
  state.aerial=false;state.mapFocus=null;
  camera.near=.18;camera.far=2700;camera.updateProjectionMatrix();
}
function travelTo(index,{initial=false,term=null}={}){
  if(!world||!world.guidedStops[index])return;
  const dest=world.guidedStops[index],wasMap=state.aerial;
  if(wasMap)setStreetCamera();
  controls?.clear();
  state.started=true;
  archive?.close();inspection?.close();
  enterChapter(dest.zone);
  state.journey.stop=index;
  state.journey.comparisonAvailable=index===1;
  const arrive=()=>{
    visitStop(state.journey,index);updateRoutePosition();arrivalToast(index);
    // A reader or notebook opened during travel keeps its place.
    if(term&&!inspection?.isOpen())openRecord(term);
    renderUI();
  };
  fly(dest,initial||state.reduced||wasMap?0:1.15,arrive,'street');
  renderUI();
}
function interruptMotion(){
  const wasWalking=flight?.kind==='street';
  flight=null;
  if(wasWalking)naturalWalk(world.getZone(camera.position));
  markDirty();
}
function changeMap(next){
  if(!state.webgl||!state.started||!world||!map||next===state.aerial)return;
  controls.clear();
  ui.closeMenus();
  if(next){
    if(flight?.kind==='street')interruptMotion();
    returnView={position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),lens:state.lens};
    state.aerial=true;state.mapFocus=null;inspection?.close();
    camera.near=12;camera.far=22000;camera.updateProjectionMatrix();
    map.reset();map.setLens(state.lens);
    const view=map.frame(camera),center=new THREE.Vector3(...view.target),end=new THREE.Vector3(...view.position);
    camera.position.copy(center).lerp(end,.72);camera.lookAt(center);
    fly(view,state.reduced?0:.55,null,'map');
  }else{
    setStreetCamera();inspection?.close();
    // Map gestures cannot interrupt camera restoration or strand a visitor above the walkway.
    if(returnView){state.lens=returnView.lens;world.setState(state);}
    fly(returnView||world.guidedStops[state.journey.stop],0);
  }
}
function act(action,value){
  switch(action){
    case 'start':
      if(!state.webgl){openFullRecord();break;}
      if(!state.started&&world)ui.brief();
      break;
    case 'begin':
    case 'explore':
      if(!state.webgl){openFullRecord();break;}
      if(!state.started&&world){
        ui.endBrief();
        state.mode=action==='explore'?'explorer':'guided';
        if(!userMuted){state.muted=false;sound.levels(false,state.volume);}
        sound.play('glide');
        travelTo(0,{initial:true});
        canvas.focus({preventScroll:true});
        if(state.mode==='explorer')ui.revealTools();
        hideToast();controlsHint();
      }
      break;
    case 'mode':
      if(!state.started||state.aerial)break;
      sound.play('tap');
      interruptMotion();
      inspection?.close();
      state.mode=state.mode==='guided'?'explorer':'guided';
      if(state.mode==='guided'){
        state.lens='memory';
        travelTo(state.journey.stop);
      }
      lastLabel='';
      break;
    case 'lang':
      sound.play('tap');
      state.lang=value==='en'?'en':'id';document.documentElement.lang=state.lang;
      archive?.setLanguage(state.lang);inspection?.setLanguage(state.lang);map?.setLanguage(state.lang);
      world?.setState(state);localizePins();lastLabel='';break;
    case 'zone': {
      const index=Number(value);
      if(!Number.isInteger(index)||index<0||index>3)return;
      if(!state.webgl||!world){openFullRecord('Z0'+(index+1));break;}
      sound.play('glide');
      travelTo(firstStop[index]);break;
    }
    case 'advance':{
      if(!state.started||state.aerial)break;
      const j=state.journey;
      if(!stopRead(j)){act('inspect');return;}
      act(j.stop===4?'synthesis':'next');return;
    }
    case 'next':
    case 'prev':{
      if(!state.started||state.aerial)return;
      if(action==='next'&&state.journey.stop===4){sound.play('page');inspection?.synthesis(state);break;}
      const idx=THREE.MathUtils.clamp(state.journey.stop+(action==='next'?1:-1),0,4);
      if(idx!==state.journey.stop){sound.play('glide');travelTo(idx);}break;
    }
    case 'notebook':
      sound.play('page');
      inspection?.notebook(state);
      break;
    case 'synthesis':sound.play('page');inspection?.synthesis(state);break;
    case 'jumpTerm':{
      const index=coreWords.indexOf(value);
      if(index!==-1){sound.play('glide');travelTo(index,{term:value});}break;
    }
    case 'replay':
      sound.play('glide');
      flight=null;inspection?.close();state.mode='guided';
      state.journey=newJourney();state.lens='memory';world?.setState(state);map?.setLens('memory');
      travelTo(0,{initial:true});break;
    case 'compare':
      if(state.zone===1&&!state.aerial){sound.play('glide');setEra(state.era<.5?1:0);}
      break;
    case 'era':sound.play('tap');setEra(Number(value));break;
    case 'lens':
      sound.play('tap');
      state.lens=value==='data'?'data':'memory';world?.setState(state);map?.setLens(state.lens);
      if(state.aerial&&!flight)map?.apply(camera);break;
    case 'aerial':sound.play('glide');changeMap(value==null?!state.aerial:!!value);break;
    case 'mapFocus':
      if(state.aerial){
        state.mapFocus=value;inspection?.close();
        const view=map.flyToCallout(value,camera);
        if(view)fly(view,state.reduced?0:.78,null,'map');
      }
      break;
    case 'zoom':
      if(map&&state.aerial){flight=null;map.zoom(Number(value));map.apply(camera);}
      break;
    case 'archive':
      if(archive?.isOpen())archive.close();else if(!blocked())openFullRecord('index');
      break;
    case 'gis':openFullRecord('gis');break;
    case 'inspect':
      if(state.aerial){openFullRecord('gis');break;}
      {const id=state.mode==='guided'?world?.guidedStops[state.journey.stop]?.record:closestRecord();if(id)openRecord(id);}
      break;
    case 'escape':
      if(!blocked()&&inspection?.isOpen())inspection.close();
      break;
    case 'quality':
      if(!['low','balanced','high'].includes(value))return;
      state.quality=value;world?.setState(state);map?.setQuality(value);resize();break;
    case 'reduced':
      state.reduced=!!value;world?.setState(state);
      if(flight&&state.reduced){const end=flight;flight=null;camera.position.copy(end.to);camera.quaternion.copy(end.qTo);end.onArrive?.();}
      break;
    case 'muted':state.muted=!!value;userMuted=state.muted;sound.levels(state.muted,state.volume);break;
    case 'volume':
      state.volume=Math.min(1,Math.max(0,Number(value)));sound.levels(state.muted,state.volume);break;
    default:return;
  }
  renderUI();
}
function fly(view,duration,onArrive=null,kind=null) {
  if(!view)return;
  const to=new THREE.Vector3(...view.position);
  const qTo=view.quaternion?new THREE.Quaternion(...view.quaternion):
    new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(to,new THREE.Vector3(...view.target),up));
  if(!duration){camera.position.copy(to);camera.quaternion.copy(qTo);flight=null;onArrive?.();}
  else{
    const from=camera.position.clone();
    flight={from,to,qFrom:camera.quaternion.clone(),qTo,when:performance.now(),duration,onArrive,kind};
    if(kind==='street'){
      flight.fromHeight=from.y-world.getFloor(from.x,from.z);
      flight.toHeight=to.y-world.getFloor(to.x,to.z);
      const ahead=new THREE.Vector3(.55,from.y,to.z);
      flight.heading=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(from,ahead,up));
    }
  }
  markDirty();
}
function resize(){
  for(const pin of anchorButtons)pin.size=null;
  if(!renderer)return;
  const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight);
  const dpr=Math.min(window.devicePixelRatio||1,2);
  const scale=state.quality==='low'?Math.min(dpr,canvas.clientWidth<650?.76:.86):state.quality==='balanced'?Math.min(dpr,1.2):dpr;
  renderer.setPixelRatio(scale);renderer.setSize(width,height,false);
  camera.aspect=width/height;camera.updateProjectionMatrix();
  if(state.aerial&&map){flight=null;map.apply(camera);}
  dirty=true;
}
function closestRecord(){
  if(!world)return null;
  const stop=world.guidedStops[state.journey.stop];
  if(stop&&stop.zone===state.zone&&tmp.fromArray(stop.position).distanceTo(camera.position)<10)
    return stop.record;
  let shortest=36,nearest=null;
  for(const a of world.anchors||[]){
    if(a.minEra!=null && state.era<a.minEra)continue;
    const distance=tmp.fromArray(a.position).distanceTo(camera.position);
    if(distance<shortest){shortest=distance;nearest=a.id;}
  }
  return nearest;
}
// Guided mode leaves a single unlabelled sight mark beside the subject.
// The primary action supplies its readable name. Explorer exposes the archive pins.
document.addEventListener('atlas-layout',()=>{
  if(state.aerial&&map){map.frame(camera);markDirty();}
});
const focalRecords=['C03','C04','C14','G08','F-03'];
const focusMark=document.createElement('span');
focusMark.className='focal-mark';focusMark.hidden=true;
focusMark.setAttribute('aria-hidden','true');anchorLayer.append(focusMark);
focusMark.addEventListener('click',()=>act('inspect'));
function localizePins(){
  for(const pin of anchorButtons){
    const {button,anchor,name}=pin,label=pinLabel(anchor.id==='G08'?'langgar':anchor.id,state.lang);
    name.textContent=label;pin.size=null;
    const instruction=(state.lang==='id'?'Baca ':'Read ')+label;
    button.setAttribute('aria-label',instruction);button.title=instruction;
  }
}
function createPins(){
  const anchors=[...world.anchors,{id:'G08',position:[-4.35,3.05,-304]}];
  for(const anchor of anchors){
    const button=document.createElement('button');
    button.className='world-pin';button.type='button';button.dataset.record=anchor.id;
    const name=document.createElement('span');name.className='pin-name';
    const leader=document.createElement('span');leader.className='pin-leader';leader.setAttribute('aria-hidden','true');
    button.append(name,leader);
    button.addEventListener('click',()=>openRecord(anchor.id==='G08'?'langgar':anchor.id));
    anchorLayer.append(button);anchorButtons.push({button,anchor,name,leader,size:null});
  }
  localizePins();
  document.fonts.ready.then(()=>{for(const pin of anchorButtons)pin.size=null;markDirty();});
}
function occupiedHUD(){
  return Array.from(document.querySelectorAll('[data-hud-obstacle]'),node=>node.getBoundingClientRect())
    .filter(box=>box.width&&box.height);
}
function positionPins(avoid){
  const show=state.started&&!state.aerial&&!blocked()&&!flight;
  anchorLayer.hidden=!show||document.body.classList.contains('field-reading');
  if(!show)return;
  const guided=state.mode==='guided';
  const code=closestRecord();
  // Presentation can change even when the nearest archival object stays the same.
  const contextKey=state.mode+'|'+code;
  if(contextKey!==lastLabel){ui.context(code,code?pinLabel(code,state.lang):'');lastLabel=contextKey;}
  focusMark.hidden=true;
  if(anchorLayer.hidden)return;
  const rect=canvas.getBoundingClientRect(),occupied=[...avoid],mobile=rect.width<=650;
  let shown=0;
  for(const pin of anchorButtons){
    const {button,anchor,leader}=pin;
    button.hidden=true;
    if(guided&&anchor.id!==focalRecords[state.journey.stop])continue;
    const p=tmp.fromArray(anchor.position),distance=p.distanceTo(camera.position);p.project(camera);
    if(distance>42||p.z<=-1||p.z>=1||Math.abs(p.x)>1||Math.abs(p.y)>1||
        (anchor.minEra!=null&&state.era<anchor.minEra)||shown>=(mobile?1:3))continue;
    const x=rect.left+(p.x+1)*.5*rect.width,y=rect.top+(1-p.y)*.5*rect.height;
    if(!guided&&!pin.size){
      button.hidden=false;pin.size={width:button.offsetWidth,height:button.offsetHeight};button.hidden=true;
    }
    const {width,height}=guided?{width:14,height:14}:pin.size;
    const gap=guided?30:26;
    const candidates=[[x+gap,y-gap-height],[x-gap-width,y-gap-height],[x+gap,y+gap],[x-gap-width,y+gap]];
    const chosen=candidates.find(([left,top])=>left>rect.left+5&&left+width<rect.right-5&&
      top>rect.top+5&&top+height<rect.bottom-5&&
      !occupied.some(r=>left<r.right+4&&left+width>r.left-4&&top<r.bottom+4&&top+height>r.top-4));
    if(!chosen)continue;
    const [left,top]=chosen,mark=guided?focusMark:button;
    shown++;occupied.push({left,top,right:left+width,bottom:top+height});
    mark.hidden=false;mark.style.transform='translate('+Math.round(left)+'px,'+Math.round(top)+'px)';
    if(guided){focusMark.dataset.focal=anchor.id;continue;}
    const startX=THREE.MathUtils.clamp(x-left,2,width-2),startY=top>y?1:height-1;
    const dx=x-left-startX,dy=y-top-startY;
    button.classList.add('offset-pin');leader.style.left=startX+'px';leader.style.top=startY+'px';
    leader.style.width=Math.hypot(dx,dy)+'px';leader.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';
  }
}
function coverView(){
  return (canvas.clientWidth<650&&world.introViewMobile)||world.introView||world.views[0];
}
function coverPose(time){
  const view=coverView();
  const sway=state.reduced?0:Math.sin(time*.12);
  const lift=state.reduced?0:Math.sin(time*.18)*.075;
  camera.position.fromArray(view.position);camera.position.x+=sway*.47;camera.position.y+=lift;
  tmp.fromArray(view.target);tmp.x+=sway*.20;camera.lookAt(tmp);
}
const sceneryRay=new THREE.Raycaster();
function pickScene(x,y){
  const r=canvas.getBoundingClientRect();
  const point=new THREE.Vector2((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2);
  if(state.aerial){
    const record=map.pick(point,camera);if(record)openRecord(record);
  }else if(world){
    sceneryRay.setFromCamera(point,camera);
    const id=world.pickExhibit(sceneryRay,48);if(id)openRecord(id);
  }
}
function sample(list,value){list.push(value);if(list.length>100)list.shift();}
function frame(now){
  requestAnimationFrame(frame);
  if(!active||document.hidden||!renderer)return;
  if(opening){opening.draw(state.reduced?0:now*.001);return;}
  if(!world)return;
  const delta=lastTime?now-lastTime:16;lastTime=now;
  const dt=Math.min(delta/1000,.125);
  if(!state.reduced && !blocked()) elapsed+=dt;
  controls.update(dt);
  if(state.started&&!flight)updateDistance();
  if(!state.started&&!blocked())coverPose(elapsed);
  if(flight&&!blocked()){
    // Modal reading pauses a glide; returning resumes the remaining distance.
    if(flight.pausedAt){flight.when+=now-flight.pausedAt;flight.pausedAt=0;}
    const t=Math.min(1,(now-flight.when)/(1000*flight.duration));
    const s=t*t*(3-2*t);
    camera.position.lerpVectors(flight.from,flight.to,s);
    camera.quaternion.slerpQuaternions(flight.qFrom,flight.qTo,s);
    if(flight.kind==='street'){
      // The long glide follows the clear middle of the quay and the ramp floor.
      const through=Math.sin(Math.PI*s);
      camera.position.x=THREE.MathUtils.lerp(camera.position.x,.55,through);
      camera.position.y=world.getFloor(camera.position.x,camera.position.z)+THREE.MathUtils.lerp(flight.fromHeight,flight.toHeight,s);
      camera.quaternion.slerp(flight.heading,through);
      updateRoutePosition();
    }
    if(t>=1){const arrival=flight.onArrive;flight=null;arrival?.();}
    dirty=true;
  }
  if(!dirty && (blocked() || state.aerial || state.reduced))return;
  if(!state.aerial){world.setFocus?.(camera.position);world.update(elapsed,state.reduced?0:dt);}
  const avoid=state.started&&!state.aerial?[...occupiedHUD(),...(inspection?.bounds()||[])]:[];
  camera.updateMatrixWorld();
  spatialEvidence?.update(camera,canvas,state,{blocked:!!blocked()||!!flight,avoid});
  const begin=performance.now();
  const visibleEra=world.visibleEra??state.era;
  if(normalEra!==visibleEra || normalLens!==state.lens){ink.invalidate?.();normalEra=visibleEra;normalLens=state.lens;}
  updateLight?.(camera,state,visibleEra);
  renderer.info.reset();
  if(state.aerial)renderer.render(mapScene,camera);
  else ink.render(scene,camera,state.quality);
  positionPins([...avoid,...(spatialEvidence?.bounds()||[])]);
  frameCount++;sample(intervals,delta);sample(submission,performance.now()-begin);dirty=false;
}
function diagnostics(){
  return {routeLabels:state.aerial?map?.routeLabels:[],loadedModels,frameCount,webgl:!!renderer&&!failure,error:failure,
    quality:state.quality,buffer:renderer?{width:canvas.width,height:canvas.height}:null,
    draws:renderer?.info.render.calls,triangles:renderer?.info.render.triangles,
    camera:camera.position.toArray(),orientation:camera.quaternion.toArray(),
    intervals:[...intervals],cpuSubmissionMs:[...submission],gis:geo?.counts,
    anchors:world?.anchors?.filter(a=>/^C[0-9]{2}$/.test(a.id)).length,spatialRecords:world?.anchors?.length,ledger:ledger.length,aerialBatches:map?.root.children.filter(x=>x.userData.layer==='footprints').length,
    archiveOpen:archive?.isOpen(),inspectionOpen:inspection?.isOpen()||false,inspectionRecord:inspection?.current(),visibleEra:world?.visibleEra,inTransit:!!flight};
}
ui=createUI({state,act});
mapGuide=createMapGuide({act,onInspect:openRecord});
controls=createControls({canvas,camera,state,act,blocked,getWorld:()=>world,getMap:()=>map,onPick:pickScene,
  onWalk:naturalWalk,stopFlight:interruptMotion});
function modalChanged(){
  controls.clear();
  if(blocked()&&flight&&!flight.pausedAt)flight.pausedAt=performance.now();
  markDirty();
}
document.addEventListener('pasang:overlay',modalChanged);
const runtime=window.pasang={state,act,diagnostics,ready:false};
window.addEventListener('resize',resize);
new ResizeObserver(resize).observe(canvas);
async function json(name){
  const r=await fetch('./data/'+name+'.json');
  if(!r.ok)throw new Error(name+' '+r.status);
  return r.json();
}
function fallback(reason){
  active=false;failure=String(reason);flight=null;controls?.clear();ui.closeMenus();ui.endBrief();
  inspection?.close();document.querySelector('#settings-panel[open]')?.close();
  state.started=false;state.webgl=false;state.aerial=false;anchorLayer.hidden=true;
  spatialEvidence?.setState(state);
  renderUI();ui.ready();runtime.ready=true;
}
async function boot(){
  renderUI();ui.progress(.04,'');
  const archiveReady=createArchive({lang:state.lang,onChange:modalChanged,
    onLanguage:lang=>{if(lang!==state.lang)act('lang',lang);},onZone:index=>act('zone',index)});
  const inspectionReady=createInspection({
    getArchive:()=>archive,onFullRecord:openFullRecord,onJumpTerm:term=>act('jumpTerm',term),onMap:()=>act('aerial',true),
    onArchive:key=>openFullRecord(key||'index'),onReplay:()=>act('replay'),onClose:markDirty,
    onDiscover:term=>{if(recordTerm(state.journey,term))renderUI();}
  }).then(result=>{inspection=result;inspection.setLanguage(state.lang);});
  const attachArchive=archiveReady.then(result=>{
    archive=result;archive.setLanguage(state.lang);
    if(pendingArchive){archive.open(pendingArchive);pendingArchive=null;}
  });
  const options={antialias:true,alpha:false,powerPreference:'high-performance'};
  let context;
  try{context=canvas.getContext('webgl2',options);}catch{}
  if(!context){await Promise.all([attachArchive,inspectionReady]);fallback('WebGL 2 unavailable');return;}
  renderer=new THREE.WebGLRenderer({canvas,context,...options});
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.info.autoReset=false;
  resize();
  opening=createHarbourOpening(renderer,canvas);
  opening.draw(0);requestAnimationFrame(frame);
  ink=createInkPass(renderer);
  const loader=new GLTFLoader(), models={};
  await Promise.all([attachArchive,inspectionReady,
    Promise.all(modelNames.map(async name=>{models[name]=(await loader.loadAsync('./assets/models/'+name+'.glb')).scene;
        opening.add(name,models[name]);loadedModels++;ui.progress(.1+.65*loadedModels/modelNames.length,'');})),
    json('muara_baru_aerial_twin').then(v=>{geo=v;}),
    json('grounded_cultural_ledger').then(v=>{ledger=v;})
  ]);
  ui.progress(.82,'');
  world=await createWorld({THREE,scene,models,onProgress:()=>{}});
  if(!world.root.parent)scene.add(world.root);
  spatialEvidence=createSpatialEvidence({THREE,root:world.root,openRecord});
  updateLight=createHarbourLight(renderer,world.root);world.setState(state);createPins();
  map=createAerialTwin(geo);mapScene.add(map.root);
  mapScene.background=new THREE.Color('#142e36');
  mapScene.fog=new THREE.FogExp2('#142e36',.000080);
  mapScene.add(new THREE.HemisphereLight(0xfff2d6,0x95a8af,2));
  const sun=new THREE.DirectionalLight(0xffe6cf,2);sun.position.set(-800,1600,450);mapScene.add(sun);
  map.setLanguage(state.lang);map.setQuality(state.quality);map.setLens(state.lens);map.setEra?.(state.era);
  opening.close();opening=null;resize();fly(state.started?world.views[state.zone]:coverView(),0);
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();fallback('WebGL context lost');});
  ui.progress(1,'');ui.ready();runtime.ready=true;
  renderUI();
}
boot().catch(error=>{console.error('PASANG startup',error);fallback(error.message);});
