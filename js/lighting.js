import * as T from '../lib/three.module.js';

// A local light frustum keeps the shadow map on the occupied stretch of quay.
// Refresh on a camera-cell, era or quality change. Birds and water use their own motion.
export function createHarbourLight(renderer,root) {
  const light=root.children.find(node=>node.isDirectionalLight);
  if(!light)return ()=>{};
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  root.add(light.target);
  light.shadow.mapSize.set(1536,1536);
  Object.assign(light.shadow.camera,{left:-46,right:46,bottom:-46,top:46,near:1,far:190});
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.normalBias=.035;light.shadow.bias=-.00020;
  root.traverse(node=>{
    if(node.isMesh && node.material?.isMeshLambertMaterial){
      node.castShadow=true;node.receiveShadow=true;
    }
  });
  const offset=new T.Vector3(-45,59,28),dir=new T.Vector3();
  let previous='';
  return function update(camera,state,visibleEra) {
    const enabled=state.quality!=='low'&&!state.aerial&&state.lens==='memory';
    camera.getWorldDirection(dir);
    const x=Math.round((camera.position.x+dir.x*18)/8)*8,z=Math.round((camera.position.z+dir.z*18)/8)*8;
    const key=[enabled,x,z,Math.round(visibleEra*10)].join('/');
    if(key===previous)return;
    previous=key;light.castShadow=enabled;
    light.target.position.set(x,0,z);
    light.position.copy(light.target.position).add(offset);
    light.target.updateMatrixWorld();
    renderer.shadowMap.needsUpdate=enabled;
  };
}
