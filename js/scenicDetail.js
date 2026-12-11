// Authored construction details for the compressed route. All dimensions have
// scenic support only. GIS footprint and DEM observations live in the aerial twin.
export function detailWorkshop(W, random, choose, registerObstacle) {
  const {face,pole,beam,box,line,curve}=W;
  const stones=['#b8ac93','#c5b497','#bfae95','#baa78c','#c1af93','#c4b397'];
  const yards=['#999b8d','#b5ad96','#979e95','#9ba99e','#aea994'];
  const rust=['#a1755f','#8f7b65','#9b7661','#8b8170'];
  const planks=['#987348','#b38d5c','#a47f53'];
  function paving(z0,length) {
    // Two concrete banks frame a real open channel. The channel floor and
    // grates use different heights, so water below the lip remains visible.
    const mid=z0-length/2,d=length+.006;
    box(-118.59,0,mid,231.38,2.26,d,'#bba68c');
    box(.97,0,mid,6.92,2.26,d,'#ac9c83');
    box(-2.696,.859,mid,.411,.22,d,'#666c5d');
    for(const x of [-2.94,-2.45])box(x,1.09,mid,.10,.13,d,'#b2a086');
    const colours=['#b6a48a','#b3a189','#b9a78d','#b5a28a','#b8a78c'];
    for(let section=0;section<length;section+=5){
      const zz=z0-section-.035,end=zz-4.92,split=.45+.17*Math.sin(zz);
      for(const [a,b] of [[-2.44,split-.018],[split+.018,3.95]]){
        face([[a,1.137,end],[a,1.137,zz],[b,1.137,zz-.062],[b,1.137,end+.014]],choose(colours));
      }
      // Roman-bond brick on the service edge and a short cobbled crossing.
      if(section%20===0){
        for(let row=0;row<3;row++){
          const w=.72,off=(row%2)*w*.5;
          for(let x=-2.46+off;x<3.91;x+=w){
            const right=Math.min(x+w-.023,3.93);
            if(right>x+.07)face([[x,1.146,zz-row*.32],[right,1.146,zz-row*.32],[right-.02,1.146,zz-row*.32-.3],[x+.014,1.146,zz-row*.32-.3]],choose(stones));
          }
        }
      }
      const x=-2.698;
      for(let i=0;i<6;i++)box(x,1.132,zz-.1-i*.135,.48,.045,.075,'#74796c');
      for(let row=0;row<2;row++)for(let n=0;n<5;n++){
        const xx=-3.0-row*.49,zt=zz-n*.99-row*.25;
        face([[xx,1.139,zt],[xx-.46,1.139,zt],[xx-.46,1.139,zt-.95],[xx,1.139,zt-.95]],choose(stones));
      }
    }
  }
  function serviceDrop(z,offset) {
    const x=-7.8-offset;
    for(let i=0;i<3;i++)curve([-3.75+i*.084,7.12,z],[x,4.63,z+3.7+i*.065],.66+i*.055,'#5a5046');
    beam([x,4.63,z+3.75],[x,3.24,z+3.75],.045,'#80785f',5);
    box(x,3.65,z+3.73,.27,.52,.16,'#96958b');
  }
  function wheel(x,y,z,r) {
    for(let j=0;j<12;j++){
      const a=j/12*Math.PI*2,b=(j+1)/12*Math.PI*2;
      const p=[x,y+r*Math.cos(a),z+r*Math.sin(a)],q=[x,y+r*Math.cos(b),z+r*Math.sin(b)];
      beam(p,q,.055,'#524e43',6);if(j%2===0)line([x,y,z],p,'#776b54');
    }
  }
  function handcart(x,z) {
    registerObstacle(x,z,1.1,1.7);
    const y=1.155;
    wheel(x-.56,y+.39,z,.39);wheel(x+.56,y+.39,z,.39);
    beam([x-.63,y+.39,z],[x+.63,y+.39,z],.067,'#685c48',6);
    for(let i=0;i<4;i++)box(x-.36+i*.24,y+.55,z,.218,.13,1.52,choose(planks));
    for(let side of [-1,1]){
      beam([x+side*.46,y+.55,z-.76],[x+side*.46,y+.55,z+.78],.062,'#78684e');
      beam([x+side*.43,y+.55,z-.2],[x+side*.43,y+.92,z+1.57],.058,'#9b794f');
      beam([x+side*.47,y+.61,z-.7],[x+side*.47,y+1.04,z-.7],.055,'#8b7454');
    }
    box(x,y+.82,z-.71,1.02,.33,.09,'#a78458');
  }
  function mooring(x,z,x2,z2) {
    for(const [xx,zz] of [[x,z],[x2,z2]]){
      box(xx,1.37,zz,.62,.12,.57,'#776c59');
      pole(xx,1.4,zz,.20,.49,'#65594b',9);pole(xx,1.83,zz,.27,.13,'#806c54',9);
    }
    curve([x,1.82,z],[x2,1.82,z2],.36,'#c2a06e');
    curve([x+.06,1.84,z],[x2+.05,1.84,z2],.43,'#a98a61');
  }
  function homeThreshold(x,z,k) {
    const canopy=['#a56d4d','#548174','#b99b64','#758e93'][k%4];
    if(k%3!==1){
      const y=3.52;
      for(let j=0;j<5;j++){const a=x-2.15+j*.82;
        face([[a,y,z+.25],[a+.83,y,z+.25],[a+.83,y-.55,z+2.09],[a,y-.55,z+2.09]],j%2?canopy:'#d0bd95');}
      for(const s of [-1,1])pole(x+s*1.98,.98,z+1.98,.054,2.03,'#88765a');
    }
    const stairX=x+2.04;
    for(let i=0;i<4;i++)box(stairX,.99+i*.16,z+.42-i*.31,1.34,.32+i*.26,.36,'#978471');
    const z1=z-1.43,z2=z-4.1;
    for(const zz of [z1,z2])pole(x+2.4,.99,zz,.046,2.37,'#97784d');
    line([x+2.4,3.32,z1],[x+2.4,3.20,z2],'#5f5b49');
    for(let j=0;j<4;j++){
      const zz=z1-.18-j*.62,drop=.57+(j%3)*.17;
      face([[x+2.39,3.29,zz],[x+2.4,3.27,zz-.44],[x+2.53,3.25-drop,zz-.45],[x+2.57,3.27-drop,zz+.04]],['#b57460','#bbc4a7','#c8ad71','#6d8d84'][(j+k)%4]);
    }
    for(let j=0;j<2;j++){
      const xx=x+2.37+j*.44,zz=z+1.0;
      box(xx,1.46,zz,.33,.46,.25,j?'#aaa06e':'#829278');box(xx,1.7,zz,.25,.075,.21,'#776b4e');
      for(let a=0;a<4;a++){const th=a*1.56+j;face([[xx,1.7,zz],[xx+.23*Math.cos(th),2.03,zz+.2*Math.sin(th)],[xx+.07*Math.cos(th+1),1.86,zz+.08*Math.sin(th+1)]],'#849166');}
    }
  }
  function scrub(x,z,size=1) {
    const P=(u,y,v)=>[x+u*size,y*size,z+v*size];
    const bank=[];for(let j=0;j<10;j++){const a=j*Math.PI/5;bank.push(P(Math.cos(a)*(2.2+random()*.4),.16,Math.sin(a)*1.8));}
    face(bank,'#848773');
    for(let k=0;k<4;k++){
      const u=(random()-.5)*2.7,v=(random()-.5)*1.7,h=1.28+random()*.77;
      beam(P(u,.03,v),P(u+.13,h,v+.07),.081*size,'#746d55');
      for(let a=0;a<5;a++){
        const angle=a*1.26+k,dx=Math.cos(angle),dz=Math.sin(angle);
        const elbow=P(u+dx*.39,.47,v+dz*.39);beam(P(u,.78,v),elbow,.048*size,'#827357',5);
        beam(elbow,P(u+dx*.65,.03,v+dz*.63),.037*size,'#827357',5);
        const branch=P(u+dx*.62,h+.28,v+dz*.59);beam(P(u+.1,h-.31,v),branch,.04*size,'#777353',5);
        for(let j=0;j<4;j++){
          const a2=angle+j*1.57,xx=u+dx*.62,zz=v+dz*.59,c=choose(['#7f8d67','#8d9971','#647e64','#97a27b']);
          face([P(xx,h+.28,zz),P(xx+.34*Math.cos(a2+.48),h+.45,zz+.30*Math.sin(a2+.48)),P(xx+.63*Math.cos(a2),h+.47,zz+.55*Math.sin(a2)),P(xx+.30*Math.cos(a2-.58),h+.35,zz+.35*Math.sin(a2-.58))],c);
        }
      }
    }
    for(let j=0;j<11;j++)pole(x+(random()-.5)*3.4*size,.04,z+(random()-.5)*2.7*size,.032*size,(.2+random()*.24)*size,'#79765c',5);
  }
  function skyline(selectLayer) {
    const sector=z=>selectLayer('horizon'+Math.max(0,Math.min(4,Math.floor((48-z)/100))));
    // The silhouettes have their own berths. They sit on plinths with a quay
    // edge and pile ends rather than appearing as boxes on open water.
    function warehouse(x,z,w,d,h) {
      const front=z+d/2,edge=x-w/2,clad=choose(yards),roof=choose(rust),y=.73;
      box(x,.18,z,w+8,.98,d+5,'#868b7e');box(x,y+h/2,z,w,h,d,clad);
      for(const sign of [-1,1]){
        face([[edge,y+h,z+sign*d/2],[x+w/2,y+h,z+sign*d/2],[x,y+h+2.1,z+sign*d/2]],clad);
        face([[x+sign*(w*.5+.35),y+h-.17,front+.46],[x,y+h+2.2,front+.46],[x,y+h+2.2,z-d/2-.46],[x+sign*(w*.5+.35),y+h-.17,z-d/2-.46]],roof);
      }
      box(x,y+h*.57,front+.03,w*.83,.8,.1,'#758478');for(let j=-1;j<=1;j++)box(x+j*w*.26,y+1.3,front+.1,2.1,2.65,.12,'#738076');
      for(let j=0;j<5;j++){const az=z-d/2+2+j*d/5;box(edge-.2,y+h*.42,az,.24,h*.70,.33,'#a3a694');}
      const vent=z-d*.18;box(x,y+h+2.25,vent,w*.18,.75,d*.48,'#8e9889');box(x,y+h+2.70,vent,w*.23,.21,d*.52,roof);
    }
    function tanks(x,z,r) {
      box(x,.18,z,17,.96,17,'#8c9384');
      for(let k=0;k<3;k++){
        const xx=x+(k-1)*r*2.19,zz=z-(k%2)*r*.9,h=6.2+(k%2)*1.95;
        pole(xx,.71,zz,r,h,'#a6a994',14);pole(xx,h+.7,zz,r*1.04,.22,'#899383',14);
        for(let b=1;b<3;b++)pole(xx,.72+h*b/3,zz,r*1.014,.12,'#8f9888',14);
        const ring=[];for(let j=0;j<14;j++)ring.push([xx+r*Math.cos(j*Math.PI/7),h+.91,zz+r*Math.sin(j*Math.PI/7)]);
        for(let j=0;j<14;j++)face([ring[j],ring[(j+1)%14],[xx,h+1.66,zz]],'#94a08b');
        if(k===1){beam([xx-r,.9,zz],[xx-r,h+1.18,zz],.06,'#7f8979');beam([xx-r,.9,zz+.5],[xx-r,h+1.18,zz+.5],.06,'#7f8979');
          for(let q=0;q<12;q++)line([xx-r,.95+q*.6,zz],[xx-r,.95+q*.6,zz+.5],'#707b6d');}
      }
    }
    function crane(x,z,h,tilt) {
      const col=choose(['#8c9381','#9f937e','#8d9c90']);
      for(let a of [-1,1])for(let b of [-1,1]){beam([x+a*2.25,.55,z+b*3.2],[x+a*1.45,h,z+b*1.49],.34,col,6);box(x+a*2.25,.8,z+b*3.2,1.31,.81,1.53,'#818879');}
      for(let b of [-1,1]){beam([x-2,2,z+b*2.9],[x+1.55,h*.84,z+b*1.8],.16,col);beam([x+2,2,z+b*2.9],[x-1.55,h*.84,z+b*1.8],.16,col);}
      box(x,h,z,4.4,1.92,4.15,col);box(x+1.9,h+1.16,z,2.4,2.03,2.95,'#9aa493');
      box(x+1.04,h+1.59,z+1.5,1.61,.8,.08,'#6f8176');
      const A=[x,h+1.0,z],B=[x-8,h+8.3,z+tilt],C=[x-16,h+7.8,z+2*tilt];
      beam(A,B,.22,col);beam(B,C,.19,col);beam([x+1.8,h+4.45,z],B,.16,col);
      for(let i=0;i<4;i++){const t=i/4,end=(i+1)/4;
        const P=(u,v,q)=>u.map((a,k)=>a+(v[k]-a)*q);const p=P(A,B,t),q=P(A,B,end),p2=[p[0],p[1]+1.28,p[2]],q2=[q[0],q[1]+1.28,q[2]];
        beam(p2,q2,.095,col);beam(p,q2,.067,col);}
      line(C,[C[0],h-2.3,C[2]],'#758679');box(C[0],h-2.4,C[2],.65,.42,.55,'#808a7b');
    }
    for(let j=0;j<2;j++)for(let i=0;i<16;i++){
      const x=j?95+random()*22:-82-random()*43,z=42-i*32+random()*11;
      sector(z);
      if((i+j)%4===1)tanks(x,z,2.25+random()*.89);
      else warehouse(x,z,9+random()*7,12+random()*8,3.2+random()*3.5);
    }
    for(const [x,z,h,t] of [[87,-36,11.8,-1],[90,-56,14.1,-2],[106,-135,13.5,3],[77,-210,10.9,-3],[92,-276,15.3,-1],[91,-292,13.6,-1],[86,-349,11.7,4],[76,-410,14.2,2]]){
      sector(z);box(x,.08,z,7.5,.99,11.3,'#8f9384');crane(x,z,h,t);
    }
  }
  return {paving,serviceDrop,handcart,mooring,homeThreshold,scrub,skyline};
}
