// The first WebGL frame shares the exhibition's sea and sky. The actual
// harbour models join this view as their local GLB files finish decoding.
import * as T from '../lib/three.module.js';
import {makeSky,makeWater} from './waterShader.js';

export function createHarbourOpening(renderer,canvas) {
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(55,1,.18,2200);
  const sky=makeSky(T), water=makeWater(T), plane=new T.PlaneGeometry(1250,1300);
  const sea=new T.Mesh(plane,water.material);
  sea.rotation.x=-Math.PI/2;
  scene.add(sky.mesh,sea,new T.HemisphereLight(0xffedcf,0x967663,1.7));
  const sun=new T.DirectionalLight(0xffdfaf,1.8);
  sun.position.set(-35,45,20);scene.add(sun);
  const cube=new T.BoxGeometry(), timber=new T.MeshLambertMaterial({color:'#b38361'}),post=new T.MeshLambertMaterial({color:'#6e6251'});
  function wharf(x,y,z,w,h,d,mat) {
    const mesh=new T.Mesh(cube,mat);
    mesh.scale.set(w,h,d);mesh.position.set(x,y,z);scene.add(mesh);
  }
  wharf(-27,-.05,-80,62,2.2,240,timber);
  wharf(5.5,1,-12,2.8,.36,48,timber);
  for(let z=8;z>=-35;z-=4.5)wharf(6.7,.3,z,.22,2.1,.22,post);
  // This quay and the following vessels use the walk's scenic scale.
  const locations={
    sekunar_pinisi:[16,-.15,-12,1.12,1.2],
    perahu_wooden:[10,-.14,1,.85,-.32],
    tpi_market_stall:[-4.9,1.13,1,.8,.35],
    kampung_stilt_house:[-8,.1,-8,.85,0],
    pln_utility_pole:[-3.75,1.13,2,.88,0]
  };
  let closed=false;
  return {
    add(name,asset){
      const loc=locations[name];
      if(closed||!loc)return;
      const obj=asset.clone(true);obj.position.set(...loc.slice(0,3));obj.scale.setScalar(loc[3]);obj.rotation.y=loc[4];scene.add(obj);
    },
    draw(time){
      if(closed)return;
      const aspect=Math.max(.1,canvas.clientWidth/Math.max(1,canvas.clientHeight));
      camera.aspect=aspect;camera.updateProjectionMatrix();
      camera.position.set(aspect<1?17:16,6.4,aspect<1?29:18);
      camera.lookAt(aspect<1?13:8,4.5,-14.3);sky.mesh.position.copy(camera.position);
      water.uniforms.time.value=time;renderer.render(scene,camera);
    },
    close(){
      closed=true;
      // Downloaded model data is shared with the detailed corridor.
      scene.clear();cube.dispose();timber.dispose();post.dispose();plane.dispose();
      water.material.dispose();sky.mesh.geometry.dispose();sky.mesh.material.dispose();
    }
  };
}
