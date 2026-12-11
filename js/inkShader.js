// A two-target print pass. The normal plate includes depth, so each Sobel
// tap follows both the silhouette and the angle between adjacent surfaces.
import * as T from '../lib/three.module.js';

export function createInkPass(renderer) {
  const plate = new T.WebGLRenderTarget(1, 1, {type:T.UnsignedByteType, minFilter:T.LinearFilter, magFilter:T.LinearFilter});
  const normals = new T.WebGLRenderTarget(1, 1, {minFilter:T.NearestFilter, magFilter:T.NearestFilter});
  const mask=new T.WebGLRenderTarget(1,1,{depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  plate.samples=Math.min(2,renderer.capabilities.maxSamples);
  normals.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
  const normalMaterial = new T.MeshNormalMaterial({side:T.DoubleSide, blending:T.NoBlending});
  const normalLayer=30,preparedScenes=new WeakSet();
  // Lines, labels and the sky already carry their own graphic treatment.
  // Restrict the normal prepass to physical surfaces to preserve distant haze.
  function prepareNormalLayer(scene){
    if(preparedScenes.has(scene))return;
    scene.traverse(object=>{
      if(object.isMesh&&!object.isSprite&&!object.userData.skipInk&&object.material?.depthWrite!==false)
        object.layers.enable(normalLayer);
    });
    preparedScenes.add(scene);
  }
  const sceneQuad = new T.Scene();
  const quadCamera = new T.Camera();
  const size = new T.Vector2();
  // Pass linear scene color through the output transform exactly once.
  const effect = new T.ShaderMaterial({
    depthWrite:false, depthTest:false,
    uniforms:{
      uNormals:{value:normals.texture},
      uDepth:{value:normals.depthTexture}, uPixel:{value:new T.Vector2()},
      uNear:{value:0.1},uFar:{value:1600}
    },
    vertexShader:`varying vec2 p;
      void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`uniform sampler2D uNormals,uDepth;
      uniform vec2 uPixel; uniform float uNear,uFar;
      varying vec2 p;
      vec4 samplePlate(vec2 st){
        float z=texture2D(uDepth,st).x;
        float viewZ=uNear*uFar/(uFar-z*(uFar-uNear));
        return vec4(texture2D(uNormals,st).xyz,log(max(viewZ,uNear)));
      }
      void main(){
        vec2 a=vec2(uPixel.x,0.),b=vec2(0.,uPixel.y);
        vec4 tl=samplePlate(p-a+b),tc=samplePlate(p+b),tr=samplePlate(p+a+b);
        vec4 ml=samplePlate(p-a),mr=samplePlate(p+a);
        vec4 bl=samplePlate(p-a-b),bc=samplePlate(p-b),br=samplePlate(p+a-b);
        vec4 gx=tr+2.*mr+br-tl-2.*ml-bl;
        vec4 gy=tl+2.*tc+tr-bl-2.*bc-br;
        float edgeDepth=smoothstep(.095,.68,length(vec2(gx.w,gy.w)));
        float edgeNormal=smoothstep(.82,2.5,sqrt(dot(gx.xyz,gx.xyz)+dot(gy.xyz,gy.xyz)));
        float dCenter=texture2D(uDepth,p).x;
        float viewCenter=uNear*uFar/(uFar-dCenter*(uFar-uNear));
        float nearest=min(min(min(ml.w,mr.w),min(tc.w,bc.w)),log(max(uNear,viewCenter)));
        float nearInk=1.-smoothstep(116.,168.,exp(nearest));
        float edge=max(edgeDepth*.60,edgeNormal*.38)*nearInk;
        gl_FragColor=vec4(vec3(edge),1.);
      }`
  });
  const composite=new T.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{uColor:{value:plate.texture},uMask:{value:mask.texture},uInk:{value:new T.Color(0x182731)}},
    vertexShader:effect.vertexShader,
    fragmentShader:`varying vec2 p;uniform sampler2D uMask,uColor;uniform vec3 uInk;
      void main(){
        vec3 color=texture2D(uColor,p).rgb;
        gl_FragColor=vec4(mix(color,min(uInk,color*.52),texture2D(uMask,p).r),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2,2),composite);
  quad.frustumCulled=false;
  sceneQuad.add(quad);
  let w=0,h=0,normalW=0,normalH=0,valid=false,previousScene=null;
  const oldView=new T.Matrix4(),oldProjection=new T.Matrix4();
  function resize(quality='balanced'){
    renderer.getDrawingBufferSize(size);
    const factor=quality.toLowerCase()==='high' ? 1 : .72;
    const nw=Math.max(1,Math.round(size.x*factor)), nh=Math.max(1,Math.round(size.y*factor));
    if(w!==size.x||h!==size.y){ w=size.x;h=size.y; plate.setSize(w,h);mask.setSize(w,h);valid=false; }
    if(nw!==normalW||nh!==normalH){
      valid=false;normalW=nw;normalH=nh;normals.setSize(nw,nh);effect.uniforms.uPixel.value.set(.86/nw,.86/nh);
    }
  }
  function render(scene,camera,quality='balanced',forceRefresh=false){
    if(quality.toLowerCase()==='low'){renderer.render(scene,camera);return;}
    resize(quality);
    prepareNormalLayer(scene);
    const oldTarget=renderer.getRenderTarget();
    renderer.setRenderTarget(plate);
    renderer.clear();
    renderer.render(scene,camera);
    if(forceRefresh||!valid||previousScene!==scene||!oldView.equals(camera.matrixWorld)||!oldProjection.equals(camera.projectionMatrix)){
      const previous=scene.overrideMaterial,oldBackground=scene.background;
      const shadows=renderer.shadowMap.autoUpdate,cameraMask=camera.layers.mask;
      renderer.shadowMap.autoUpdate=false;camera.layers.set(normalLayer);
      scene.overrideMaterial=normalMaterial;scene.background=null;
      renderer.setRenderTarget(normals);renderer.clear();renderer.render(scene,camera);
      camera.layers.mask=cameraMask;scene.overrideMaterial=previous;scene.background=oldBackground;
      renderer.shadowMap.autoUpdate=shadows;
      effect.uniforms.uNear.value=camera.near;effect.uniforms.uFar.value=camera.far;
      quad.material=effect;
      renderer.setRenderTarget(mask);renderer.render(sceneQuad,quadCamera);
      previousScene=scene;oldView.copy(camera.matrixWorld);oldProjection.copy(camera.projectionMatrix);valid=true;
    }
    quad.material=composite;
    renderer.setRenderTarget(oldTarget);renderer.render(sceneQuad,quadCamera);
  }
  return {render,resize,invalidate(){valid=false;},dispose(){
    normals.depthTexture.dispose();normals.dispose();plate.dispose();normalMaterial.dispose();quad.geometry.dispose();effect.dispose();composite.dispose();mask.dispose();
  }};
}
