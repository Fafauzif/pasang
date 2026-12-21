import * as THREE from '../lib/three.module.js';

export function createControls({canvas,camera,state,act,blocked,getWorld,getMap,onPick,onWalk,stopFlight}) {
  const pressed=new Set(), fingers=new Map();
  let joystickId=null;
  const rotation=new THREE.Euler(0,0,0,'YXZ'), direction=new THREE.Vector3();
  const joy={x:0,y:0};
  const walkKeys=['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowDown','ArrowUp'];
  function clear() {
    pressed.clear();
    joy.x=0; joy.y=0;
    fingers.clear();joystickId=null;
    if (stick) stick.style.transform='';
  }
  const editable = target=>target?.closest('input,select,textarea,[contenteditable=true]');
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||editable(e.target)||blocked())return;
    if(e.code==='KeyR'&&!e.repeat){
      e.preventDefault();act('archive');return;
    }
    if(!state.started||state.webgl===false)return;
    if(e.code==='Escape'&&!e.repeat){act('escape');return;}
    if(document.querySelector('#chapters:not([hidden])')||document.body.classList.contains('tools-open'))return;
    if(state.aerial&&['Equal','Minus'].includes(e.code)){
      e.preventDefault();act('zoom',e.code==='Equal'?.83:1.2);return;
    }
    if(!state.aerial&&state.mode==='guided'&&e.code==='Space'){
      // Let Space activate a focused control. Inside reading prose the route shortcut still works.
      if(e.target.closest?.('button,a,summary')&&!e.target.closest('#guide-next,#guide-prev,#inspect'))return;
      e.preventDefault();if(!e.repeat)act('advance');return;
    }
    if(walkKeys.includes(e.code)){e.preventDefault();if(!pressed.has(e.code))stopFlight();pressed.add(e.code);return;}
    if(e.repeat)return;
    const commands={KeyM:['aerial',!state.aerial],KeyE:['inspect']};
    if(state.mode==='explorer'||state.aerial)commands.KeyL=['lens',state.lens==='data'?'memory':'data'];
    if(state.mode==='explorer'){
      ['Digit1','Digit2','Digit3'].forEach((code,i)=>{commands[code]=['era',i];});
    }
    if(commands[e.code]){e.preventDefault();act(...commands[e.code]);}
  });
  document.addEventListener('keyup',e=>{
    pressed.delete(e.code);
    // Space already acted on keydown; stop it from also clicking a focused guide button on release.
    if(e.code==='Space'&&state.started&&!state.aerial&&state.mode==='guided'&&e.target.closest?.('#guide-next,#guide-prev,#inspect'))e.preventDefault();
  });
  window.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) clear();});
  const joystick=document.getElementById('joystick'), stick=document.getElementById('stick');
  function shiftStick(e) {
    const r=joystick.getBoundingClientRect(), x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
    const reach=r.width*0.36, divisor=Math.max(reach,Math.hypot(x,y));
    joy.x=x/divisor;joy.y=-y/divisor;
    if(stick) stick.style.transform='translate('+joy.x*reach+'px,'+(-joy.y*reach)+'px)';
  }
  joystick?.addEventListener('pointerdown',e=>{joystickId=e.pointerId;joystick.setPointerCapture(e.pointerId);shiftStick(e);});
  joystick?.addEventListener('pointermove',e=>{if(e.pointerId===joystickId)shiftStick(e);});
  for(const event of ['pointerup','pointercancel','lostpointercapture']) joystick?.addEventListener(event,()=>{joystickId=null;joy.x=joy.y=0;if(stick)stick.style.transform='';});
  canvas.addEventListener('pointerdown',e=>{
    if(!state.started || state.webgl===false || blocked() || e.button>1) return;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,travel:0});
  });
  canvas.addEventListener('pointermove',e=>{
    const p=fingers.get(e.pointerId);
    if(!p || blocked())return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.travel+=Math.abs(dx)+Math.abs(dy);
    const map=getMap();
    if(state.aerial && map) {
      stopFlight();
      const other=[...fingers.entries()].find(([id])=>id!==e.pointerId)?.[1];
      if(other) {
        const before=Math.hypot(p.x-other.x,p.y-other.y);
        const after=Math.hypot(e.clientX-other.x,e.clientY-other.y);
        if(before>8 && after>8)map.zoom(before/after);
        map.pan(dx*0.5,dy*0.5);
        p.travel=other.travel=20;
      } else if(e.shiftKey || e.buttons===4) map.pan(dx,dy);
      else map.orbit(dx,dy);
      map.apply(camera);
    } else {
      stopFlight();
      rotation.setFromQuaternion(camera.quaternion);
      rotation.y -= dx*0.0016;
      rotation.x=THREE.MathUtils.clamp(rotation.x-dy*0.0013,-1.28,1.28);
      rotation.z=0;
      camera.quaternion.setFromEuler(rotation);
    }
    p.x=e.clientX;p.y=e.clientY;
  });
  canvas.addEventListener('pointerup',e=>{
    const p=fingers.get(e.pointerId);
    if (p && p.travel<6 && !blocked()) onPick(e.clientX,e.clientY);
    fingers.delete(e.pointerId);
  });
  canvas.addEventListener('pointercancel',e=>fingers.delete(e.pointerId));
  canvas.addEventListener('wheel',e=>{
    if (state.aerial && !blocked()) {e.preventDefault();act('zoom',Math.exp(THREE.MathUtils.clamp(e.deltaY*0.0012,-0.55,0.55)));}
  },{passive:false});
  function update(dt) {
    if(!state.started || blocked()) {if(pressed.size)pressed.clear();return;}
    const key=(a,b)=>Number(pressed.has(a)||pressed.has(b));
    const x=joy.x+key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),y=joy.y+key('KeyW','ArrowUp')-key('KeyS','ArrowDown');
    if (!x&&!y) return;
    stopFlight();
    if(state.aerial){const map=getMap();map.pan(-x*dt*220,y*dt*220);map.apply(camera);return;}
    const world=getWorld();
    if (!world) return;
    camera.getWorldDirection(direction);
    const theta=Math.atan2(direction.x,-direction.z);
    const step=dt*12/Math.max(1,Math.hypot(x,y));
    const dx=(Math.cos(theta)*x+Math.sin(theta)*y)*step;
    const dz=(Math.sin(theta)*x-Math.cos(theta)*y)*step;
    // Small swept increments keep narrow props solid even when frames arrive late.
    const slices=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.22));
    for(let i=0;i<slices;i++){
      camera.position.x+=dx/slices;
      camera.position.z+=dz/slices;
      world.constrain(camera.position);
    }
    onWalk(world.getZone(camera.position));
  }
  return {update, clear};
}
