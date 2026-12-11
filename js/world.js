import {createWorkshop,paintSign} from './heroAssets.js';
import {guidedStops,addThresholds,createWalkPath,pickSceneExhibit} from './walkPath.js';
import {detailWorkshop} from './scenicDetail.js';
import {makeWater,makeSky,makeWet,createLanternMaterial} from './waterShader.js';

// Restore the workshop's per-neighbourhood draw batches after assigning exhibit IDs.
// All workshop solids and ink strokes here are already baked into the same local
// coordinate system. Labels, lights, moving layers and other materials stay separate.
function batchExhibits(workshop,exhibits,mergeGeometries){
  const owners=new Set([...exhibits.values()].map(({owner})=>owner.split(' / ')[0]));
  for(const name of owners){
    const owner=workshop.groups[name],solid=[],ink=[];
    owner.traverse(mesh=>{
      if(mesh.isMesh&&mesh.material.name==='Harbour print · three light bands')solid.push(mesh);
      else if(mesh.isLineSegments&&mesh.geometry.type==='EdgesGeometry')ink.push(mesh);
    });
    for(const parts of [solid,ink]){
      if(parts.length<2)continue;
      const combined=mergeGeometries(parts.map(p=>p.geometry)),first=parts[0];
      if(!combined)continue;
      if(parts===solid){
        let end=0;
        first.userData.evidenceSpans=parts.map(part=>{
          end+=part.geometry.index.count/3;
          let scope=part;
          while(scope!==owner&&!scope.userData.evidenceId)scope=scope.parent;
          return {end,record:scope.userData.evidenceId??null};
        });
      }
      combined.computeBoundingSphere();
      // The workshop tracks these lightweight handles for lens changes. Share the
      // new buffer on detached handles so superseded CPU and GPU buffers can retire.
      for(const p of parts){p.geometry.dispose();p.geometry=combined;if(p!==first)p.removeFromParent();}
      owner.add(first);
    }
  }
}

// An authored transect. Its coordinates and floor heights are scenic, not surveyed.
export async function createWorld({THREE:T,scene,models={},onProgress}) {
  const root=new T.Group();root.name='Interpretive waterfront corridor';scene.add(root);
  const blueprint=new T.MeshBasicMaterial({color:'#193844',side:T.DoubleSide,transparent:true,opacity:.92,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
  const W=createWorkshop(T,root,blueprint),{box,line,beam,face,pole,curve}=W;
  const wood=['#8a6152','#a67b5d','#bd956e','#ba8660','#ac7f65'], roofs=['#a75f49','#7e9690','#bb816a','#96a59b','#858e85'];
  let seed=14280;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const pick=(a)=>a[Math.floor(rnd()*a.length)];
  // Keep each actionable object's rendered triangles in its owner's animated
  // or era-dependent layer. No synthetic pick volumes substitute for an exhibit.
  const exhibits=new Map();
  function recordLayer(id,draw){
    if(!id){draw();return;}
    const owner=active,key=owner+' / '+id;
    if(!exhibits.has(key))exhibits.set(key,{owner,id});
    layer(key);draw();layer(owner);
  }
  function exhibit(name,x,y,z,size=1,yaw=0,record){
    recordLayer(record,()=>W.model(models,name,x,y,z,size,yaw));
  }
  const signs=new Map(), obstacles=[];
  const detail=detailWorkshop(W,rnd,pick,obstacle);
  function obstacle(x,z,w,d){
    if(x-w*.5>4.3||x+w*.5< -3.5)return;
    obstacles.push({x,z,rx:w*.5+.21,rz:d*.5+.21});
  }
  function sign(name,sub,x,y,z,w,h,base='#203e40',fg='#f6d7a3',yaw=0,record) {
    const key=[name,sub,base,fg].join('|');if(!signs.has(key))signs.set(key,paintSign(T,name,sub,base,fg));
    const board=new T.Mesh(new T.PlaneGeometry(w,h),signs.get(key));board.position.set(x,y,z);board.rotation.y=yaw;if(record)board.userData.evidenceId=record;W.groups[active].add(board);
  }
  let active;function layer(name){active=name;W.layer(name);}
  const view=(position,target)=>({position,target});
  const views=[guidedStops[0],guidedStops[1],guidedStops[2],guidedStops[4]];
  const introView=view([12.2,5.85,17.0],[7.0,4.63,-13.2]);
  const introViewMobile=view([11.05,4.5,34.5],[14.95,1.2,-12.1]);
  const anchors=[
    ['C01',3.2,3.7,-8],['C02',-4.4,4.5,-41],['C03',1.74,2.43,-3.1],
    ['C04',7.1,3.2,-137],['C05',-5.2,4.1,-145],['C06',-4.3,4.1,-271],
    ['C07',-8.5,6,-287],['C08',-8.1,11,-300],['C09',-7.1,6,-319],['C10',-4.8,4,-334],
    ['C11',7.3,4.5,-276],['C12',-5.3,4.1,-354],['C13',-5.3,3.4,-361],
    ['C14',-5.55,4.12,-161.5],['C15',23,5.8,-157]
  ].map(([id,x,y,z])=>({id,position:[x,y,z]}));
  anchors.push({id:'N-11',position:[2.3,3.03,-128.6],minEra:.82},{id:'N-12',position:[3.3,3.0,-8],minEra:.82},
    {id:'S-01',position:[7.3,5.65,-148.4],minEra:.82},
    {id:'F-03',position:[6.2,4.31,-421],minEra:1.55});
  const sea=makeWater(T);const surface=new T.Mesh(new T.PlaneGeometry(1300,1600),sea.material);
  surface.rotation.x=-Math.PI/2;surface.position.set(140,.02,-218);root.add(surface);
  const wetMaterial=makeWet(T,sea.uniforms);
  const sky=makeSky(T);sky.mesh.position.z=-180;root.add(sky.mesh);
  const hemi=new T.HemisphereLight(0xffe8c1,0x9b7770,1.7);
  const keyLight=new T.DirectionalLight(0xffe3b0,2.05);keyLight.position.set(-40,60,35);root.add(hemi,keyLight);
  // Embankment, pilings and boarded deck.
  function deck(x,z,width,depth,top=1.25) {
    box(x,top-.19,z,width,.36,depth,'#604d44');
    const count=Math.ceil(depth/.64),sw=depth/count;
    for(let i=0;i<count;i++) {
      const zz=z-depth/2+(i+.5)*sw;box(x,top-.028,zz,width,.07,sw-.018,pick(wood));
      if(i%4===0){line([x-width*.42,top+.012,zz-.10],[x+width*.13,top+.012,zz-.07],'#916e55');}
    }
    for(let dz=-depth/2+1;dz<depth/2;dz+=4.3) for(const a of [-1,1]) {
      pole(x+a*(width/2-.16),-.75,z+dz,.15,top+1.06,'#635345');pole(x+a*(width/2-.16),top+.25,z+dz,.17,.12,'#c1a487');
    }
  }
  function landing(z,len=6) {
    box(4.5+len/2,1,z,len,.38,2.6,'#85634c');
    for(let d=0;d<len;d+=.47)box(4.6+d,1.22,z,.45,.11,2.65,pick(wood));
    for(let d=0;d<=len;d+=3)for(let j of [-1,1])pole(4.55+d,-.65,z+1.02*j,.11,2.1,'#604c42');
  }
  // All sailing vessels use authored GLBs; tide transforms are independent of the quay.
  const floatingLayers=new Set();
  function boat(name,x,z,size,yaw,waterline,record){
    const land=active,waterLayer=land+'Vessels';floatingLayers.add(waterLayer);layer(waterLayer);
    exhibit(name,x,-waterline*size,z,size,yaw,record);layer(land);
  }
  function schooner(x,z,s,yaw){boat('sekunar_pinisi',x,z,s,yaw,.54,'C11');}
  function awning(x,z,w,d,y,palette=['#bc644d','#f0d6a5']) {
    const strips=7;for(let j=0;j<strips;j++){
      const l=x-w/2+j*w/strips,r=l+w/strips,c=palette[j%2];
      face([[l,y,z],[r,y,z],[r,y-.65,z+d],[l,y-.65,z+d]],c);
      face([[l,y-.65,z+d],[r,y-.65,z+d],[r,y-.96,z+d],[l,y-.96,z+d]],c);
    }
    for(let a of [-1,1])pole(x+a*(w/2-.1),1,z+d-.1,.065,y-1.65,'#685443');
  }
  function shed(x,z,w,d,h,roofColor,wallColor) {
    const floor=1.12,top=floor+h;
    box(x,floor+h/2,z,w,h,d,wallColor);
    for(let side of [-1,1]){
      const edge=x+side*(w/2+.55),ridge=x;
      face([[edge,top-.13,z+d/2+.5],[ridge,top+1.46,z+d/2+.5],[ridge,top+1.46,z-d/2-.5],[edge,top-.13,z-d/2-.5]],roofColor);
      for(let k=-d/2-.3;k<=d/2+.4;k+=.52)line([edge,top-.12,z+k],[ridge,top+1.47,z+k],'#817267');
    }
    for(let s of [-1,1])face([[x-w/2,top-.13,z+s*d/2],[x+w/2,top-.13,z+s*d/2],[x,top+1.46,z+s*d/2]],wallColor);
    const front=z+d/2+.02;
    box(x-.7,2.4,front,1.3,2.55,.07,'#48534e');
    for(let s of [-1,1]){box(x+1.5*s,3.1,front+.05,.98,1.24,.08,'#516666');box(x+1.5*s,3.12,front+.11,.065,1.25,.05,'#bca98a');}
    for(let k=-d*.35;k<d*.44;k+=2.2){box(x+w/2+.02,2.9,z+k,.09,1.45,1.22,'#536762');
      box(x+w/2+.08,2.88,z+k,.07,.07,1.26,'#a39279');}
    for(let k=-w/2+.28;k<w/2;k+=.6)line([x+k,1.2,front],[x+k,top-.1,front],'#9d8773');
    // Salvaged weights pin zinc sheets in place.
    for(let i=0;i<3;i++){const t=.25+rnd()*.45;box(x+w/2*t,top+1.46-1.59*t+.08,z+(rnd()-.5)*d,.43,.16,.36,'#786e60',0,rnd(),0);}
  }
  function basket(x,y,z,c='#d1974b') {
    if(y<1.6)obstacle(x,z,.82,.59);
    recordLayer('tris',()=>{box(x,y+.19,z,.78,.37,.55,c);box(x,y+.38,z,.82,.065,.59,c);
    box(x,y+.414,z,.64,.02,.43,'#74674c');for(let i=-2;i<=2;i++)box(x+.12*i,y+.2,z+.28,.057,.16,.015,'#756e54');});
  }
  function rack(x,z) {
    obstacle(x,z,2.74,1.6);
    for(let a of [-1,1])for(let b of [-1,1])pole(x+a*1.35,1.2,z+b*.75,.06,1.1,'#906f4c');
    for(let i=-7;i<=7;i++)beam([x+i*.19,2.25,z-.83],[x+i*.19,2.25,z+.83],.034,'#b28b5a',5);
    for(let i=0;i<12;i++){const xx=x+(rnd()-.5)*2.3,zz=z+(rnd()-.5)*1.2;
      face([[xx-.035,2.295,zz-.2],[xx+.09,2.3,zz+.025],[xx,2.297,zz+.19],[xx-.085,2.3,zz+.05]],'#d7c4a6');}
  }
  function person(x,z,y,shirt,facing=1) {
    obstacle(x,z,.46,.36);
    box(x,y+.87,z,.39,.56,.25,shirt,0,facing,0);
    pole(x,y+1.16,z,.142,.25,'#8e6751',7);
    pole(x,y+1.38,z,.18,.075,'#735947');pole(x,y+1.445,z,.12,.085,'#846c50');
    for(let a of [-1,1]){beam([x+a*.11,y+.6,z],[x+a*.15,y+.04,z+a*.09],.08,'#4f5c57');
      beam([x+a*.19,y+1.08,z],[x+a*.24,y+.76,z+.13],.055,'#946c53');}
  }
  function crate(x,y,z,w=1.05,h=.7,d=.76){
    if(y<1.6)obstacle(x,z,w,d);
    box(x,y+h*.5,z,w,h,d,'#966d4b');
    for(let j of [-1,1]){for(let i of [-1,1])box(x+i*(w/2-.045),y+h/2,z+j*(d/2+.012),.115,h,.05,'#c59a68');
      for(let k=0;k<3;k++)box(x,y+.11+k*h*.32,z+j*(d/2+.018),w,.115,.035,'#b58c61');}
    box(x,y+h+.02,z,w-.09,.05,d-.08,'#c6a477');
  }
  function coil(x,y,z,r){
    for(let j=0;j<3;j++){let prev;
      for(let i=0;i<=16;i++){const a=i/16*Math.PI*2,p=[x+Math.cos(a)*(r-.06*j),y+.03*j,z+Math.sin(a)*(r-.05*j)*.77];
        if(prev)beam(prev,p,.037,'#ccac76',5);prev=p;}}
  }
  function contact(x,z,w,d,y=1.151){
    face([[x-w*.59,y,z-d*.39],[x-w*.30,y,z-d*.58],[x+w*.55,y,z-d*.38],[x+w*.62,y,z+d*.3],[x+w*.26,y,z+d*.49],[x-w*.44,y,z+d*.42]],'#998170');
  }
  function utility(z,prev) {
    exhibit('pln_utility_pole',-3.75,1.15,z,.91);
    if(!models.pln_utility_pole){pole(-3.75,1.15,z,.15,8.15,'#807e72');box(-3.75,9,z,2.6,.13,.15,'#65584a');}
    if(prev!==null)for(let i of [-1,0,1])curve([-3.75+i*.86,9.28,prev],[-3.75+i*.86,9.28,z],1.16+Math.abs(i)*.21,'#473e3a');
  }
  // Continuous land is cut into sections so the camera can cull distant detail.
  for(let q=0;q<5;q++) {
    layer('shore'+q);const zz=30-q*100;
    detail.paving(zz,100);
    // Broken strips of wear lead the visitor through the corridor.
    for(let i=0;i<70;i++){
      const xx=-3.5+rnd()*7,cz=zz-rnd()*99.8,sx=.12+rnd()*.72,sz=.04+rnd()*.11;
      face([[xx,1.145,cz],[xx+sx,1.145,cz+.02],[xx+sx*.69,1.145,cz+sz],[xx+.05,1.145,cz+sz]],pick(['#b59a80','#cbae8e','#a98d78']));
    }
    for(let d=0;d<99;d+=9.2){const z=zz-d;
      box(3.95,.83,z-.2,.78,.77,8.8,'#ac8c75');pole(4.06,.98,z,.17,.75,'#665b4e');}
    for(let i=0;i<7;i++){const z=zz-7-i*14.3;utility(z,i===0&&q===0?null:z+14.3);if(i%2===0)detail.serviceDrop(z,i%3);}
    for(let i=0;i<10;i++){
      const z=zz-i*10-4,x=-18-rnd()*13;
      shed(x,z,5+rnd()*3.2,5+rnd()*4,2.8+rnd()*2.4,pick(roofs),pick(['#b99a77','#ccac85','#b27e68','#89958a']));
    }
  }
  layer('port');
  deck(5.8,-16.5,2.6,55);landing(-8,6.9);landing(-21,9);landing(-39,6);
  schooner(15.9,-11.5,1.22,1.20);
  schooner(34,-43,1.22,.69,1);schooner(54,-38,.90,.18);
  schooner(23,-73,1.14,-.84);schooner(67,-94,.98,.57,1);
  boat('perahu_wooden',9.6,.1,.85,-.32,.39,'perahu');boat('perahu_wooden',10.2,-29,1.06,.08,.39,'perahu');
  for(let k=0;k<9;k++){
    const z=4-k*10.5,xx=-7.65-rnd()*1.2;const w=5.5+rnd()*1.5, d=6+rnd()*2;
    shed(xx,z,w,d,2.8+rnd()*1.4,pick(roofs),pick(['#d2ae86','#c3876b','#90a59a','#c99778']));
    if(k%2===0)awning(xx,z+d/2+.03,w,1.5,3.9,k%4?['#487575','#d9cead']:undefined);
    exhibit('tpi_market_stall',-4.9,1.13,z-3,.73,.42,'C03');
  }
  sign('MUARA BARU','PELABUHAN PERIKANAN',-7.65,4.65,8.1,5.8,1.42,'#315655','#f0dcb7',0,'C01');
  sign('PELELANGAN IKAN','T P I   /   MUARA BARU',-6.9,4.35,-12.05,5.9,1.45,'#e7c995','#814b3c',0,'C03');
  for(let i=0;i<30;i++){const z=2-rnd()*48,x=(i%2?5:-3.5)+(rnd()-.5)*1.5;basket(x,1.31,z,pick(['#be8448','#9a604b','#758c73']));}
  detail.handcart(1.70,-2.7);basket(1.7,1.78,-3.1,'#acab69');
  detail.handcart(-1.96,-31.1);basket(-1.96,1.78,-31.2);
  for(const z of [-2,-24,-45])detail.mooring(6.9,z,6.9,z-3.5);
  detail.scrub(13,-66,1.12);detail.scrub(12.1,-70,.65);
  rack(-4.1,-22);person(5.4,-10,1.3,'#9e6557');person(-3.2,-16,1.14,'#5c8078',.3);
  // The edge of the auction floor is a working threshold, with wet ropes,
  // slatted ice boxes, a handcart, and baskets stacked where the timber meets the street.
  for(let [x,z,h] of [[2.59,2.2,2],[3.28,1.4,1],[2.98,.65,1],[2.94,-11,2],[-2.79,-5.1,1],[-3.0,-4.4,2]]){
    contact(x,z,1.46,1.15);for(let j=0;j<h;j++)crate(x,1.17+j*.62,z,1.01,.60,.76);
  }
  for(let [x,z] of [[1.99,-.3],[3.05,-2],[2.21,-9.1],[-2.9,.6]]){
    contact(x,z,1.2,.83);basket(x,1.16,z,'#bc714c');basket(x,1.57,z,'#be9261');
  }
  for(let i=0;i<4;i++)coil(4.72+i*.73,1.31,3.18-i*.55,.32);
  awning(-3.75,-2.7,3.6,2.33,4.16,['#c16b49','#e7c79d']);
  sign('ES BATU','IKAN SEGAR',-3.85,3.53,-.27,2.65,.72,'#e1bd85','#70443a');
  for(let i=0;i<5;i++)crate(-3.1+i*.35,1.14,-1.17-i*.35,.85,.6,.55);
  person(2.37,-4.7,1.14,'#66827b',1.5);person(-2.15,-2.93,1.14,'#b47b4e',-.7);
  curve([2.2,4.81,-7.2],[-3.74,7.8,-5.5],.24,'#594c42');
  pole(2.23,1.15,-7.2,.08,3.68,'#97794e',7);
  for(let i=0;i<7;i++){const f=(i+.5)/7,x=2.2-5.94*f,y=4.81+2.99*f-.96*f*(1-f),z=-7.2+1.7*f;
    face([[x-.24,y+.11,z+.075],[x+.25,y-.12,z-.075],[x+.01,y-.88,z+.09]],i%2?'#e2cba6':'#b9674a');}
  // Present port facilities belong to the later eras.
  layer('presentPort');recordLayer('C02',()=>shed(-14,-46,14,18,6,'#94a29d','#b7b7a4'));
  sign('PASAR IKAN MODERN','MUARA BARU',-9,6.8,-36.86,8,1.4,undefined,undefined,0,'C02');
  layer('wallStreet');
  for(let k=0;k<10;k++){
    const z=-103-k*12,xx=-8-(k%3)*.94;
    exhibit(k%3===1||k%3===2?'kampung_house_alt':'kampung_stilt_house',xx,.06,z,.88+.09*(k%3),[-.16,.34,-.28,.12][k%4],'rumah panggung');
    if(k%3!==1)detail.homeThreshold(xx+.5,z+2.35,k);
    if(k%3===0)rack(-3.98,z+4);
  }
  deck(5.25,-133,2.45,25);landing(-134,5);
  boat('perahu_wooden',10.4,-132,1.23,1.14,.39,'rob');schooner(32,-154,.89,-.57);
  for(let i=0;i<6;i++){const z=-125.9-i*1.2;crate(4.99,1.28,z,.79,.55,.64);if(i%3===0)basket(5.08,1.9,z);}
  for(let k=0;k<3;k++)coil(6.25+k*.65,1.25,-133.65,.34);
  person(4.79,-133.8,1.29,'#b37a55');
  // Gap in the footbridge; broken boards remain on both sides.
  recordLayer('C04',()=>{for(let i=0;i<16;i++)if(i<8||i>11)
    box(5.3+i*.65,1.48,-141+(i===7?.21:0),.61,.17,1.75,pick(wood),0,i===7?.27:0,0);
  beam([5,1.33,-141.65],[10.3,1.24,-141.65],.11,'#6d5a4a');});
  detail.mooring(6.12,-128.7,6.12,-131.7);
  detail.handcart(-2.18,-133.2);detail.scrub(9,-168,1.05);detail.scrub(10,-172,1.35);
  exhibit('langgar_pavilion',23,.65,-157,1.02,.2,'C15');
  sign('KAMPUNG POJOK','AKSES PERAHU',-6.65,4.1,-116,4.4,1.12,'#b7664e','#ffdfae',0,'C04');
  layer('enclosure');
  box(8.55,.50,-155,9.5,1.21,10.1,'#849287');
  exhibit('pluit_pump_station',8.27,1.11,-155,1.06,-.09,'S-01');
  sign('POMPA PLUIT','R E M B E S A N',8.12,4.57,-150.77,4.65,.89,'#4f6b64','#e5dcba',-.09,'S-01');
  for(let i=0;i<18;i++){
    const z=-98-i*8;exhibit('ncicd_seawall_segment',15.25,-.07,z,1,-Math.PI/2,'C04');
    if(!models.ncicd_seawall_segment)box(15.25,2.52,z,1.23,5.5,7.94,'#949a8c');
  }
  sign('TANGGUL LAUT','KAMPUNG POJOK',14.38,2.77,-140.3,4.35,1.03,'#828f84','#d8d8bd',-Math.PI/2,'C04');
  // An authored puddle, separated from the gauge recording event point evidence.
  function wetPatch(x,z,sx,sz,turn,y=1.153){
    const shape=new T.Shape();
    const lip=[[-1.5,-3.3],[-1.1,-2.2],[-1.35,-.8],[-.91,.3],[-1.52,2.1],[-.93,2.7],[-.22,2.5],[.19,3.98],[.83,4.64],[.93,3.5],[1.43,1.1],[1.67,.53],[1.12,-1.57],[.68,-2.91],[1.02,-4.2],[.29,-4.58],[-.34,-3.8]];
    lip.forEach(([a,b],i)=>i?shape.lineTo(a,b):shape.moveTo(a,b));shape.closePath();
    const wet=new T.Mesh(new T.ShapeGeometry(shape),wetMaterial);wet.rotation.set(-Math.PI/2,0,turn);wet.scale.set(sx,sz,1);wet.position.set(x,y,z);W.groups.enclosure.add(wet);
  }
  wetPatch(2.14,-127,.76,.83,.17);wetPatch(-1.37,-122,.28,.41,-.52);
  wetPatch(2.66,-151,.81,1.15,.06);wetPatch(3.35,-145.85,.32,.48,-.09);
  wetPatch(.83,-9.1,.64,.81,-.33);wetPatch(1.71,-12,.21,.28,.05);
  for(let [xx,zz] of [[3.3,-8],[2.3,-128.6]]) {
    pole(xx,1.12,zz,.08,1.72,'#e8dbc1',6);for(let k=0;k<5;k++)box(xx,1.25+k*.29,zz+.085,.16,.09,.025,'#a45548');
  }
  sign('40 cm','PINTU MASUK NIZAM ZACHMAN\nBPBD   18·01·2026',3.3,2.22,-7.83,1.75,.61,'#535f56','#f5e6c8',0,'N-12');
  sign('30 cm','JL. MUARA BARU · PLUIT SEA VIEW\nBPBD   18·01·2026',2.3,2.22,-128.44,1.95,.66,'#535f56','#f5e6c8',0,'N-11');
  layer('intactBridge');
  for(let i=8;i<=11;i++)box(5.3+i*.65,1.48,-141,.61,.17,1.75,pick(wood));
  layer('archive');
  // Warehouse bays, recessed shutters, tiled gables and the lookout form a different street rhythm.
  function warehouse(x,z,w,d,h) {
    shed(x,z,w,d,h,'#a5634e','#d4c1a1');const f=z+d/2+.10;
    for(let k=-2;k<=2;k++){
      const xx=x+k*(w/5.5);box(xx,2.45,f,1.25,2.4,.14,'#59746c');
      for(let l=0;l<5;l++)box(xx,1.7+l*.32,f+.085,1.18,.046,.03,'#728b79');
      box(xx,1.24+h-.6,f,1.15,.86,.13,'#635e50');
    }
    for(let i=-d/2+1;i<d/2;i+=2.6){box(x+w/2+.1,2.62,z+i,.18,2.64,1.25,'#677f70');box(x+w/2+.2,3.98,z+i,.2,.22,1.64,'#ddc8a4');}
  }
  // Six open bays and a clerestory make the auction hall readable from the lane.
  recordLayer('C06',()=>{
  const hx=-9.55,hz=-272,hex=(r,y,i)=>[hx+r*Math.cos(i*Math.PI/3),y,hz+r*Math.sin(i*Math.PI/3)];
  pole(hx,1.13,hz,7.04,.38,'#bda07f',6);
  for(let i=0;i<6;i++){
    const p=hex(6.6,1.5,i),q=hex(6.6,1.5,i+1);beam(p,hex(6.6,5.7,i),.20,'#aa9278',8);
    beam(hex(6.6,5.5,i),hex(6.6,5.5,i+1),.25,'#8f7561',6);
    const middle=p.map((v,k)=>(v+q[k])*.5);beam(middle,[middle[0],5.5,middle[2]],.12,'#ad9273');
    face([hex(7.4,5.65,i),hex(7.4,5.65,i+1),hex(2.8,7.3,i+1),hex(2.8,7.3,i)],i%2?'#bb8061':'#ad735a');
    face([hex(2.6,7.15,i),hex(2.6,7.15,i+1),hex(2.6,8.18,i+1),hex(2.6,8.18,i)],'#839183');
    face([hex(3.2,8.17,i),hex(3.2,8.17,i+1),[hx,9.28,hz]],'#9e624d');
    for(let k=1;k<8;k++){const t=k/8,m=(r,y)=>{const a=hex(r,y,i),b=hex(r,y,i+1);return a.map((v,j)=>v+(b[j]-v)*t);};line(m(7.42,5.67),m(2.8,7.32),'#795e50');}
  }
  for(let i=0;i<6;i++){const xx=hx+(i%3)*2-2,zz=hz+Math.floor(i/3)*2.2-1;
    box(xx,2.22,zz,1.77,.16,.91,'#bb976d');for(let a of [-1,1])pole(xx+a*.62,1.50,zz,.08,.70,'#886b53');
    basket(xx+.38,2.3,zz);basket(xx-.42,2.3,zz);}
  });
  recordLayer('C07',()=>warehouse(-13.1,-290,14,16,6.8));
  sign('PASAR HEKSAGON','PASAR IKAN   /   LUAR BATANG',-9.1,5.16,-266.01,6.0,1.18,'#6e473d','#f5d5a8',0,'C06');
  recordLayer('C08',()=>{const tx=-5.65,tz=-296;
  box(tx,6.53,tz,3.5,10.9,3.4,'#d7c4a4');box(tx,10,tz,5,.48,4.8,'#9a7964');
  box(tx,11.3,tz,4.15,2.4,3.96,'#d7c6aa');box(tx,12.59,tz,4.9,.36,4.7,'#695d50');
  {box(tx,11.4,tz+2.01,1.45,1.02,.08,'#6e8279');box(tx+2.11,11.4,tz,.08,1.02,1.45,'#6e8279');}
  for(let a of [-1,1])for(let b of [-1,1])face([[tx+a*2.6,12.71,tz+b*2.6],[tx-a*2.6,12.71,tz+b*2.6],[tx,14.6,tz]],'#a36851');
  });
  // The small authored langgar has its own stop. A separate wayfinding
  // marker links to the protected mosque's inventory record (C09).
  recordLayer('C09',()=>{
    const x=-8.5,z=-322;
    for(const side of [-1,1]){
      box(x+side*2.1,2.59,z,.62,2.9,.85,'#c4b69a');box(x+side*2.1,4.12,z,.83,.21,1.0,'#7e9682');
      box(x+side*2.1,1.38,z,.83,.48,1.0,'#978d77');
      pole(x+side*2.1,4.23,z,.28,.32,'#92a58a',8);
    }
    box(x,3.85,z,4.45,.67,.35,'#657e6d');
  });
  sign('LUAR BATANG','MASJID JAMI KERAMAT',-8.5,3.85,-321.79,3.94,.67,'#657e6d','#f5dfaf',0,'C09');
  exhibit('langgar_pavilion',-6.85,1.15,-305.8,.91,.16,'langgar');
  sign('LANGGAR','RUANG IBADAH KECIL',-5.75,3.55,-303.1,2.16,.54,'#536c5f','#f4dcaa',.16,'langgar');
  for(let i=0;i<7;i++){const z=-329-i*7.5;shed(-8.6,z,6,5,3.1,pick(roofs),'#c4a483');}
  deck(5.7,-282,2.3,49);landing(-273,7);schooner(18,-276,1.22,-.62,1);schooner(32,-317,1.03,.34);
  awning(-4.3,-275,4.28,2.17,4.06,['#ad7154','#e6caa2']);
  sign('GUDANG BAHARI','PESISIR PENJARINGAN',-6.0,5.9,-282.0,3.9,.9,'#68776a','#f0d8ad',0,'C07');
  for(let i=0;i<8;i++)basket(-2.5+(i%3)*.64,1.15,-276-Math.floor(i/3)*.8);
  person(-1.9,-274.1,1.14,'#69887f');
  person(6.2,-279,1.3,'#b96d56');rack(2.1,-288);
  for(let i=0;i<17;i++){const a=[5.2,3.3,-275+i*.25],b=[6.95,1.42,-275+i*.25];
    curve(a,b,.25,'#777864');if(i<14)line([6.2,2.03,-275+i*.25],[6.93,1.45,-274.26+i*.25],'#6c7564');}
  detail.handcart(-2.32,-266.6);basket(-2.32,1.78,-266.8,'#9a9160');
  detail.mooring(6.67,-267,6.67,-272);detail.scrub(36,-306,1.50);
  layer('overlook');
  // A single pitch defines timber, balusters, handrail joints and the visitor floor.
  const rampStart=-379,rampEnd=-426.5,platformTop=4.65;
  const rampY=z=>1.14+(platformTop-1.14)*T.MathUtils.clamp((rampStart-z)/(rampStart-rampEnd),0,1);
  const pitch=Math.atan((platformTop-1.14)/(rampStart-rampEnd));
  const plankCount=83,step=(rampStart-rampEnd)/plankCount;
  for(let i=0;i<plankCount;i++){
    const z=rampStart-(i+.5)*step;
    box(1.55,rampY(z)-.095,z,5.08,.19,step-.014,pick(wood),pitch);
  }
  deck(1.55,-432,7.3,11,platformTop);
  const railNodes=Array.from({length:13},(_,i)=>({z:rampStart+(rampEnd-rampStart)*i/12,r:2.44}));
  railNodes.push({z:-429,r:3.48},{z:-433,r:3.48},{z:-437.25,r:3.48});
  for(const side of [-1,1]){
    let last=null;
    for(let i=0;i<railNodes.length;i++){
      const {z,r}=railNodes[i],x=1.55+side*r,y=rampY(z);
      pole(x,y-.15,z,.10,1.19,'#866c55',7);
      if(i%2===0)pole(x,-.50,z,.12,y+.55,'#675c4d',7);
      const top=[x,y+.98,z];
      if(last){beam(last,top,.084,'#b08c65',8);
        beam([last[0],last[1]-.49,last[2]],[x,y+.49,z],.048,'#a28260',6);}
      last=top;
    }
  }
  beam([1.55-3.48,platformTop+.98,-437.25],[1.55+3.48,platformTop+.98,-437.25],.084,'#b08c65',8);
  schooner(18,-397,1.06,-1.20);
  detail.scrub(15,-389,1.70);detail.scrub(12,-385,1.30);detail.scrub(10,-380,1.19);
  layer('buoys');
  for(let i=0;i<16;i++){const z=-4-i*26.1;exhibit('archival_buoy',7.5+(i%3)*2.7,.36,z,.81,0,'F-03');}
  exhibit('archival_buoy',6.2,.04,-421,1.18,.29,'F-03');
  exhibit('archival_buoy',12.8,.17,-413.7,.95,.92,'F-03');
  // Outer port skyline. Distinct silhouettes are kept light by depth fog.
  detail.skyline(layer);
  // Elevation planes indicate relative levels in the drawing; only the GIS twin
  // carries the DEM-sampled elevation associated with each building.
  layer('datum');
  for(let i of [0,1,2]) {
    const y=.09+i;for(let z=20;z>-451;z-=5){line([-6,y,z],[25,y,z],i===0?'#c57572':i===1?'#d8b075':'#7ecbc1');}
    for(let x=-5;x<26;x+=5)line([x,y,20],[x,y,-451],'#64aea9');
  }
  addThresholds(W,layer);
  W.finish();
  for(const [key,{owner,id}] of exhibits){
    const exhibitGroup=W.groups[key];exhibitGroup.userData.evidenceId=id;
    W.groups[owner].add(exhibitGroup);
  }
  // Geometry-only control fixtures can run without loading the GLB module chain.
  if(Object.keys(models).length){
    const {mergeGeometries}=await import('../lib/addons/utils/BufferGeometryUtils.js');
    batchExhibits(W,exhibits,mergeGeometries);
  }
  const walkPath=createWalkPath(T,root,getFloor);
  const glowMat=createLanternMaterial(T);
  for(let i=0;i<16;i++){const glow=new T.Sprite(glowMat);glow.position.set(7.5+(i%3)*2.7,2.16,-4-i*26.1);glow.scale.setScalar(2.8);W.groups.buoys.add(glow);}
  for(const [x,y,z,k] of [[6.2,2.64,-421,4.0],[12.8,2.28,-413.7,3.2]]){
    const halo=new T.Sprite(glowMat);halo.position.set(x,y,z);halo.scale.setScalar(k);W.groups.buoys.add(halo);}
  const lamps=new T.Group();root.add(lamps);
  for(const [x,y,z] of [[-5.25,3.25,-1.0],[-7.25,3.8,-18.3],[22,3.8,-155.5],[-9,4.3,-319.3],[-5.3,3.55,-304.2]]){
    const halo=new T.Sprite(glowMat);halo.position.set(x,y,z);halo.scale.setScalar(.75);lamps.add(halo);}
  const birds=new T.BufferGeometry(),birdCount=27,verts=new Float32Array(birdCount*12);
  birds.setAttribute('position',new T.BufferAttribute(verts,3));const flock=new T.LineSegments(birds,new T.LineBasicMaterial({color:'#564f50'}));
  flock.frustumCulled=false;root.add(flock);
  const fog=new T.FogExp2('#d8b99b',.0085);scene.fog=fog;
  let curEra=0,targetEra=0,isData=false,quality='balanced',motion=true;
  const tint=(a,b,c,e)=>new T.Color(a).lerp(new T.Color(b),Math.min(1,e)).lerp(new T.Color(c),Math.max(0,e-1));
  function setState(s) {
    walkPath.setJourney(s);
    const e=typeof s.era==='number'?Math.max(0,Math.min(2,s.era)):curEra;
    if(s.lens!==undefined){isData=s.lens==='data';W.dataMode(isData);}
    targetEra=e;quality=s.quality||quality;
    if(s.reduced!==undefined)motion=!s.reduced;
    else if(s.reducedMotion!==undefined)motion=!s.reducedMotion;
    applyEra(motion?curEra:e);
  }
  function applyEra(e){
    curEra=e;W.setEra(e);
    W.groups.intactBridge.visible=e<.5;
    sea.uniforms.era.value=e;sea.uniforms.blue.value=+isData;sky.uniforms.era.value=e;sky.uniforms.blue.value=+isData;
    const enc=W.groups.enclosure;enc.scale.y=Math.min(1,e);enc.visible=e>.01;
    W.groups.presentPort.scale.y=Math.min(1,e);W.groups.presentPort.visible=e>.06;
    const tide=Math.max(0,e-1);surface.position.y=.018+Math.min(1,e)*.09+tide*1.17;
    for(const name of floatingLayers)W.groups[name].position.y=surface.position.y;
    W.groups.buoys.visible=tide>.15;W.groups.buoys.position.y=surface.position.y-.34;
    lamps.visible=!isData;
    W.groups.datum.visible=isData;flock.visible=!isData;
    keyLight.color.copy(tint('#ffe6c2','#e5eee5','#a6afdc',e));keyLight.intensity=1.55-.56*Math.min(1,e)-tide*.24;
    hemi.color.copy(tint('#fff0d8','#dce9e7','#b8b8da',e));hemi.groundColor.copy(tint('#9c8071','#85938e','#575776',e));
    hemi.intensity=1.63-.11*Math.min(1,e)-tide*.24;
    fog.color.copy(isData?new T.Color('#334f58'):tint('#eac8a4','#bdc8c2','#80768e',e));
    fog.density=isData?.006:.0052+Math.min(1,e)*.0015;
    if(!scene.fog)scene.fog=fog;
  }
  function update(t,dt) {
    if(!root.visible)return;
    if(curEra!==targetEra){
      const step=dt*3.5;
      applyEra(!motion||Math.abs(targetEra-curEra)<=step?targetEra:curEra+Math.sign(targetEra-curEra)*step);
    }
    if(motion)sea.uniforms.time.value=t;
    const time=motion?t:0;
    for(let i=0;i<birdCount;i++) {
      const pack=i%3,k=Math.floor(i/3),p=time*.105+i*1.73;
      const cx=18+10*Math.sin(p)+k*1.65,cy=11+Math.sin(k*3.3)*2+1.5*Math.cos(p*.69),cz=-8-pack*130-k*3+6*Math.cos(p);
      const lift=.23+.14*Math.sin(p*12);verts.set([cx-.45,cy+lift,cz-.07,cx,cy,cz,cx,cy,cz,cx+.51,cy+lift*.77,cz-.13],i*12);
    }
    birds.attributes.position.needsUpdate=true;walkPath.update(time,surface.position.y);
  }
  const extents={port:[-100,12],presentPort:[-56,-35],wallStreet:[-225,-96],enclosure:[-242,3],
    intactBridge:[-143,-139],archive:[-379,-245],overlook:[-440,-378]};
  for(let q=0;q<5;q++){
    extents['shore'+q]=[30-(q+1)*100,30-q*100];extents['horizon'+q]=[48-(q+1)*100-16,48-q*100+16];
  }
  for(const name of floatingLayers)extents[name]=extents[name.replace('Vessels','')];
  const cullingUnits=Object.entries(extents).map(([key,[zmin,zmax]])=>{
    const wrapper=new T.Group(),original=W.groups[key];wrapper.name='Scenic culling '+key;root.add(wrapper);wrapper.add(original);
    return {wrapper,zmin,zmax,horizon:key.startsWith('horizon')};
  });
  function setFocus(pos) {
    const range=quality==='low'?112:quality==='high'?265:177;
    for(const {wrapper,zmin,zmax,horizon} of cullingUnits){
      const visibility=horizon?range+80:range;wrapper.visible=pos.z>zmin-visibility&&pos.z<zmax+visibility;
    }
    sky.mesh.position.copy(pos);walkPath.setFocus(pos,quality);
  }
  function getFloor(x,z) { return rampY(z); }
  function constrain(pos) {
    pos.z=T.MathUtils.clamp(pos.z,-436,22);pos.x=T.MathUtils.clamp(pos.x,pos.z< -379?-.68:-3.1,pos.z< -379?3.65:3.85);
    // Expanded boxes approximate a visitor's shoulder width. Resolve the
    // shallowest penetration, so diagonal motion glides along crates and racks.
    for(const o of obstacles){
      const dx=pos.x-o.x,dz=pos.z-o.z,px=o.rx-Math.abs(dx),pz=o.rz-Math.abs(dz);
      if(px<=0||pz<=0)continue;
      if(px<pz)pos.x=o.x+(dx<0?-o.rx:o.rx);
      else pos.z=o.z+(dz<0?-o.rz:o.rz);
    }
    pos.x=T.MathUtils.clamp(pos.x,pos.z< -379?-.68:-3.1,pos.z< -379?3.65:3.85);
    pos.y=getFloor(pos.x,pos.z)+1.68;return pos;
  }
  function getZone(pos) {return pos.z> -99?0:pos.z> -132?1:pos.z> -378?2:3;}
  setState({era:0,lens:'memory'});onProgress?.(1);
  return {root,views,introView,introViewMobile,anchors,guidedStops,setJourney:walkPath.setJourney,pickExhibit:(ray,maxDistance)=>pickSceneExhibit(root,ray,maxDistance),get visibleEra(){return curEra;},setState,update,constrain,getZone,getFloor,setFocus,fog};
}
