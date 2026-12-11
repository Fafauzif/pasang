const vertex=`varying vec3 wp;void main(){vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export function makeWater(T) {
  const uniforms={time:{value:0},era:{value:0},blue:{value:0}};
  const fragment=`varying vec3 wp;
  uniform float time,era,blue;
  float hash(vec2 p){return fract(sin(dot(p,vec2(41.7,137.1)))*43758.5453);}
  vec3 grade(vec3 a,vec3 b,vec3 c){return mix(mix(a,b,clamp(era,0.,1.)),c,clamp(era-1.,0.,1.));}
  float reflectedBoat(vec2 center,float scale,float yaw,vec3 ray,float chop){
    vec2 axis=vec2(sin(yaw),cos(yaw)),side=vec2(cos(yaw),-sin(yaw));
    float rx=dot(ray.xz,side);
    if(abs(rx)<.002)return 0.;
    float t=-dot(wp.xz-center,side)/rx;
    if(t<0.||t>43.)return 0.;
    float z=dot(wp.xz+ray.xz*t-center,axis)/scale+chop*.68;
    // Boats track the water plane; restore their model-space keel offset.
    float y=ray.y*t/scale+.54+chop*.44;
    float hull=step(abs(z),7.4)*step(y,1.75)*step(-.35,y);
    float fore=step(-1.93,z)*step(z,2.89)*step(3.37-.18*z,y)*step(y,9.60+.53*z);
    float aft=step(-6.60,z)*step(z,-2.51)*step(2.24-.20*z,y)*step(y,11.18+.41*z);
    float jib=step(3.,z)*step(z,9.62)*step(3.44,y)*step(y,14.8-1.18*z);
    float sails=max(fore,max(aft,jib));
    return max(hull*.79,sails*.56);
  }
  void main(){
    vec2 p=wp.xz;float d=distance(cameraPosition,wp);
    vec3 base=grade(vec3(.28,.55,.54),vec3(.32,.52,.51),vec3(.19,.27,.46));
    vec3 pale=grade(vec3(.91,.78,.58),vec3(.69,.79,.74),vec3(.66,.62,.81));
    // Rows of broken, irregular pen strokes follow a slow cross-shore swell.
    float lane=floor(p.y*1.3);float phase=hash(vec2(lane,2.));
    float und=sin(p.x*.31+p.y*.19+time*.53)*.13+sin(p.x*.69-time*.25+lane)*.07;
    float row=fract(p.y*1.3+und);
    float light=sin(p.x*.59+sin(p.x*1.8)*.13+phase*24.+time*.4);
    float aa=max(fwidth(row),.009);
    float streak=(1.-smoothstep(.045,.045+aa,abs(row-.56)))*smoothstep(.24,.82,light);
    float dusk=clamp(era-1.,0.,1.);float reflection=max(0.,sin(p.x*.105+p.y*.035+phase*1.7));
    float soft=sin(p.x*.12+sin(p.y*.18)+time*.13)*.028+sin(p.y*.42+phase)*.012;
    vec3 ray=normalize(wp-cameraPosition);ray.y=abs(ray.y);
    float chop=sin(p.y*6.+p.x*.7+time*.8)+.55*sin(p.x*2.2-p.y*4.5-time*.75);
    float refl=0.;
    if(p.y > -85.) {
      refl=max(reflectedBoat(vec2(15.9,-11.5),1.22,1.20,ray,chop),reflectedBoat(vec2(34.,-43.),1.22,.69,ray,chop));
    }else if(p.y< -245.&&p.y> -325.)refl=reflectedBoat(vec2(18.,-276.),1.22,-.62,ray,chop);
    else if(p.y< -360.)refl=reflectedBoat(vec2(18.,-397.),1.06,-1.20,ray,chop);
    vec3 rgb=mix(base+soft,grade(vec3(.30,.38,.32),vec3(.30,.39,.37),vec3(.14,.18,.29)),refl*(.72+.23*sin(p.y*4.6+chop)));rgb=mix(rgb,pale,streak*(.36+.45*reflection)*clamp(1.2-d/420.,.12,1.));
    float coast=abs(p.x-4.7);float scallop=sin(p.y*1.7+time*.55)*.09+sin(p.y*.41)*.2;
    float foam=1.-smoothstep(.025,.095,abs(coast-.4-scallop));rgb=mix(rgb,pale,foam*.9);
    rgb=mix(rgb,grade(vec3(.77,.74,.63),vec3(.68,.75,.72),vec3(.39,.40,.56)),smoothstep(85.,610.,d)*.85);
    vec2 grd=abs(fract(p*.2+.5)-.5)/max(fwidth(p*.2),vec2(.001));
    vec3 draft=mix(vec3(.065,.155,.20),vec3(.23,.50,.51),(1.-smoothstep(.0,1.1,min(grd.x,grd.y)))*.72);
    rgb=mix(rgb,draft,blue);gl_FragColor=vec4(mix(pow((rgb+.055)/1.055,vec3(2.4)),rgb/12.92,vec3(lessThanEqual(rgb,vec3(.04045)))),1.);
    #include <colorspace_fragment>
  }`;
  const material=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide});
  return {material,uniforms};
}
export function makeSky(T) {
  const uniforms={era:{value:0},blue:{value:0}};
  const mat=new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,fog:false,vertexShader:`
    varying vec3 dir;void main(){dir=position;vec4 q=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);gl_Position=q.xyww;}`,
  fragmentShader:`varying vec3 dir;uniform float era,blue;
    vec3 grade(vec3 a,vec3 b,vec3 c){return mix(mix(a,b,clamp(era,0.,1.)),c,clamp(era-1.,0.,1.));}
    float h(vec2 p){return fract(sin(dot(p,vec2(12.7,172.3)))*42371.852);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    void main(){vec3 d=normalize(dir);float y=max(0.,d.y);
      vec3 hor=grade(vec3(.99,.75,.57),vec3(.82,.84,.79),vec3(.60,.40,.47));
      vec3 top=grade(vec3(.61,.72,.76),vec3(.48,.65,.67),vec3(.12,.17,.38));
      vec3 rgb=mix(hor,top,min(.98,pow(y,.65)*1.28));
      vec2 plane=d.xz/max(.065,y+.055);vec2 uv=plane*vec2(.49,1.45);
      float field=noise(uv)*.56+noise(uv*2.03)*.28+noise(uv*4.04)*.16;
      float cloud=smoothstep(.55,.57,field)*smoothstep(.015,.11,y)*(1.-smoothstep(.46,.87,y));
      vec3 cloudColor=grade(vec3(.96,.86,.72),vec3(.85,.87,.82),vec3(.45,.37,.50));
      rgb=mix(rgb,cloudColor,cloud*.63);
      vec3 sun=normalize(vec3(.32,.20,-.93));float ds=distance(d,sun);
      vec3 solar=grade(vec3(1.,.93,.72),vec3(.95,.94,.82),vec3(.97,.77,.73));
      rgb=mix(rgb,solar,max(0.,1.-ds*4.)*.14);rgb=mix(rgb,solar,1.-smoothstep(.058,.059,ds));
      rgb=mix(rgb,mix(vec3(.20,.34,.38),vec3(.055,.10,.16),min(1.,y*1.6)),blue);
      gl_FragColor=vec4(mix(pow((rgb+.055)/1.055,vec3(2.4)),rgb/12.92,vec3(lessThanEqual(rgb,vec3(.04045)))),1.);
      #include <colorspace_fragment>
    }`});
  const mesh=new T.Mesh(new T.SphereGeometry(940,40,24),mat);mesh.frustumCulled=false;mesh.renderOrder=-10;return {mesh,uniforms};
}

// A shallow film on paving reflects a broad sky band broken by stretcher-like
// ripples. It shares the era and reduced-motion clock with the harbour surface.
export function makeWet(T,uniforms){
  return new T.ShaderMaterial({
    name:'Quay seepage · reflected sky',uniforms,vertexShader:vertex,
    fragmentShader:`varying vec3 wp;uniform float time,era,blue;
      vec3 grade(vec3 a,vec3 b,vec3 c){return mix(mix(a,b,min(era,1.)),c,max(era-1.,0.));}
      void main(){
        vec2 p=wp.xz;
        vec3 eye=normalize(cameraPosition-wp);
        float ripple=sin(p.y*6.3+p.x*.91+time*.37);
        vec3 n=normalize(vec3(.036*sin(p.y*3.7-p.x*1.22),1.,.052*ripple));
        vec3 reflected=reflect(-eye,n);
        float grazing=pow(1.-max(0.,dot(n,eye)),2.2);
        vec3 stone=grade(vec3(.47,.38,.31),vec3(.36,.39,.36),vec3(.23,.24,.32));
        vec3 sky=grade(vec3(.92,.73,.55),vec3(.68,.77,.73),vec3(.56,.50,.62));
        float horizon=.5+.5*sin(reflected.x*5.5+reflected.z*3.9+p.y*.19);
        float glaze=(.14+.66*grazing)*(.46+.54*smoothstep(.29,.71,horizon));
        float ridges=.5+.5*sin(p.y*10.4+wp.x*1.4+ripple*.52+time*.32);
        float spark=smoothstep(.91,.99,ridges)*smoothstep(.54,.89,horizon)*(.2+.56*grazing);
        vec3 rgb=mix(stone,sky,glaze);
        rgb=mix(rgb,sky*1.07,spark);
        rgb=mix(rgb,mix(vec3(.12,.21,.25),vec3(.26,.48,.51),glaze),blue);
        gl_FragColor=vec4(mix(pow((rgb+.055)/1.055,vec3(2.4)),rgb/12.92,vec3(lessThanEqual(rgb,vec3(.04045)))),1.);
        #include <colorspace_fragment>
      }`,
    side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2
  });
}

// Printed lamp: a small warm flame, two broken rings and a field of
// increasingly small printed dots. Alpha compositing keeps the rings distinct.
export function createLanternMaterial(T){
  const c=document.createElement('canvas');c.width=c.height=256;
  const g=c.getContext('2d');g.translate(128,128);g.scale(.77,.77);
  function disc(x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();}
  function arc(r,start,end,color,width){
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.arc(0,0,r,start,end);g.stroke();
  }
  for(let row=-7;row<=7;row++)for(let col=-7;col<=7;col++){
    const x=(col+(row%2)*.5)*15,y=row*13.5,r=Math.hypot(x,y);
    if(r<38||r>109)continue;
    const radius=.9+2.6*(1-(r-38)/71);
    disc(x,y,radius,r>80?'rgba(227,155,84,.58)':'rgba(255,191,104,.84)');
  }
  arc(39,-2.88,2.1,'#e6a15c',3);
  arc(39,2.34,2.94,'#e6a15c',3);
  arc(28,-.53,5.34,'#f6c36e',4.5);
  disc(0,0,17,'#d18a48');disc(0,0,11.5,'#ffdf85');
  g.fillStyle='#fff0c5';g.beginPath();g.moveTo(0,-17);g.lineTo(3,-3);
  g.lineTo(13,0);g.lineTo(3,3);g.lineTo(0,14);g.lineTo(-3,3);g.lineTo(-12,0);g.lineTo(-3,-3);g.closePath();g.fill();
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
  return new T.SpriteMaterial({name:'Archive lantern · printed rings',map:texture,transparent:true,depthWrite:false,blending:T.NormalBlending});
}
