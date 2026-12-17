/* Thung lũng Catemy. Cảnh WebGL được tạo tại chỗ, không tải tài nguyên ngoài. */
// Adapted from the Catemy login design (Ma-nguon/valley.js): same scene, but mounted on a
// given canvas, using the three npm package, scoped to the login root, and fully disposable.
/* eslint-disable */
export function mountValley(T, canvas, pause, root) {
'use strict';
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const cleanups=[];
const listen=(target,type,fn,opts)=>{target.addEventListener(type,fn,opts);cleanups.push(()=>target.removeEventListener(type,fn,opts))};
let R=null, disposed=false;
let raf, broken=false;
function fallback(err){
  broken=true;cancelAnimationFrame(raf);root.classList.remove('has-depth');
  if(err) console.warn('Catemy • SVG',err);
}
listen(canvas,'webglcontextlost',()=>fallback());
try {
R=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'});
R.debug.onShaderError=(gl,p,vs,fs)=>{throw Error(gl.getShaderInfoLog(vs)+' '+gl.getShaderInfoLog(fs))};
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
R.shadowMap.autoUpdate=false;R.shadowMap.needsUpdate=true;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(47,2,.18,190),V=T.Vector3,C=T.Color;
const sine=Math.sin,cos=Math.cos,PI=Math.PI,clamp=(a,x,b)=>Math.min(b,Math.max(a,x));
let seed=82419;
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const pick=a=>a[Math.floor(rnd()*a.length)];
const clock={value:0}, reflected={value:0}, sunlight={value:1};
// Hướng gió đi qua từng tán. Mây ở mỗi độ cao có vận tốc riêng.
const cloudTracks=[], canopyData=[];
function animateWeather(t){
  clock.value=t;
  let cover=0;
  for(const [x,speed,alt,r] of cloudTracks){
    const at=((x+speed*t+106)%212)-106;
    const dx=(at+17.8)/(6.9*r+1.8);
    const dy=(alt-17.3)/(2.4*r+1.4);
    cover=Math.max(cover,Math.exp(-1.28*(dx*dx+dy*dy)));
  }
  sunlight.value=(.87+.083*sine(.87*t+.47)+.048*sine(1.84*t+1.1))*(1-.72*cover);
  sun.intensity=3.1+.61*sunlight.value;
}
const sunDir=new V(-.234,.225,-1).normalize();
const hemi=new T.HemisphereLight(0xdfffff,0xe9c097,1.78);
scene.add(hemi);
const sun=new T.DirectionalLight(0xffe5ac,3.65);
sun.target.position.set(-2,0,-16);
sun.position.copy(sun.target.position).addScaledVector(new V(-.54,1,-.6),44);
sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-27,right:27,bottom:-26,top:26,near:.8,far:106});
sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.022;sun.shadow.bias=-.00016;sun.shadow.radius=2.1;
scene.add(sun.target,sun);
const fill=new T.DirectionalLight(0xfff2ed,.64);fill.position.set(2,5,7);scene.add(fill);
const sky=new T.Mesh(new T.SphereGeometry(156,32,16),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{uTime:clock,uSun:{value:sunDir},uLight:sunlight},
  vertexShader:'varying vec3 vRay;void main(){vRay=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:
  'varying vec3 vRay; uniform float uTime;uniform vec3 uSun; uniform float uLight;\n'+
  `float hash(vec2 p){return fract(sin(dot(p,vec2(41.23,79.73)))*12564.231);}
  float noise(vec2 p){vec2 f=fract(p);p=floor(p);f=f*f*(3.-2.*f);return mix(mix(hash(p),hash(p+vec2(1,0)),f.x),mix(hash(p+vec2(0,1)),hash(p+1.),f.x),f.y);}
  void main(){
    vec3 ray=normalize(vRay);
    float h=max(ray.y,0.);
    float d=length(ray-uSun);
    vec3 col=mix(vec3(.82,.937,.955),vec3(.128,.625,.974),1.-exp(-h*8.));
    col=mix(col,vec3(.014,.29,.96),smoothstep(.08,.49,h));
    vec2 p=ray.xz/(.12+h)*3.6+vec2(-.046*uTime,.002*uTime);
    float m=.55*noise(p)+.27*noise(p*2.8)+.14*noise(p*5.5);
    col=mix(col,vec3(1.,.983,.936),smoothstep(.52,.84,m)*.68);
    col+=vec3(1.,.77,.33)*(.36+.76*uLight)*(.22*exp(-5.0*d)+1.06*exp(-24.*d));
    col=mix(col,vec3(1.,.99,.81)*1.45,1.-smoothstep(.031,.034,d));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`
}));
sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky);
const theta=.29,cs=cos(theta),sn=sine(theta);
function local(x,z){return [x*cs+z*sn,-x*sn+z*cs]}
function world(x,d){return [cs*x-sn*d,x*sn+cs*d]}
const buckets={woods:[],earth:[],plants:[],distant:[],flowers:[],clouds:[],lamps:[],falls:[]};
function block(k,x,y,z,w,h,l,color,tint=1,rx=0,rz=0,ry=0){
  buckets[k].push([x,y,z,w,h,l,color,tint,rx,rz,ry]);
}
function box(k,x,y,d,w,h,l,col,v=1,rx=0,rz=0,ry=0) {
  const [u,z]=world(x,d);block(k,u,y,z,w,h,l,col,v,rx,rz,ry)
}
const greens=[0xa3cf49,0x91c642,0x83c445,0x94c74d,0x8ec647];
const bark=[0x84553b,0x8a5031,0x704431,0x996343];
const stones=[0x829891,0x8b9897,0x9bada4,0x96aaa8];
const soil=[0xa66e48,0x946040,0xb07f55,0x945941];
const blossom=[0xff9fb0,0xffc4c8,0xff9cb4,0xffbbcd,0xffd8cd];
const leaves=[0x82bb34,0x8dc843,0x6baa32,0x9fc942,0x9bcf46];
const forest=[0x44875d,0x61a447,0x398552,0x6ca944,0x408e51];
const fir=[0x369679,0x388a6b,0x2e826b,0x589a65,0x68ad69];
const ice=[0xf6fcff,0xcfe6ef,0xe2eff2];
const wave=d=>-3.1+.86*Math.exp(-.065*(d-10)**2)+.58*sine((d-11)*.52)-.148*(d-11)-.008*(d-10)*(d-10)+.015*Math.max(d-15,0)**2;
const riverWidth=d=>2.12+.44*cos(d*.45)+.24*sine(d*1.13);
const riverY=.65,step=.59;
function ground(x,d){
  const river=Math.abs(x-wave(d))-riverWidth(d);
  let h=1.16+.178*sine(x*.78+d*.45)+.12*sine(x*1.76-d*.31)+.048*Math.max(0,d-14);
  h+=Math.min(1.85,Math.max(0,Math.abs(x)-8)*.26)*(.64+.28*cos(d*.54));
  h+=1.2*Math.exp(-((x+10)**2+(d-17)**2)*.062);
  if(d>25)h+=Math.min(5.4,(d-25)*.22)*(.62+.47*sine(x*.38));
  if(river<0&&d<24)return -.3;
  if(river<1.4&&d<24)h=.99+Math.max(0,river)*.255;
  return Math.max(.96,Math.floor(h/.32)*.32)
}
// Bậc cỏ, đất và bờ suối
const blooms=[0xffe227,0xff7491,0xff9a46,0xfff8ed,0xfff3dd,0xff7763,0xe0a2f1];
function flower(x,y,z,k) {
  const c=pick(blooms),h=k*(.27+.2*rnd());
  block('plants',x,y+h/2,z,.04*k,h,.04*k,0x5b9b27);
  block('plants',x-.05*k,y+.36*h,z,.16*k,.05*k,.08*k,0x8fce42,1,0,.5);
  block('flowers',x,y+h,z,.096*k,.094*k,.105*k,0xffb81f,1.25);
  const a=.091*k;
  for(const [i,j] of [[1,0],[0,1],[-1,0],[0,-1]])
    block('flowers',x+i*a,y+h+j*a,z+.025*k,.096*k,.098*k,.084*k,c,1.1);
}
for(let gx=-70;gx<52;gx++)for(let gz=5;gz<79;gz++){
 const x=gx*step,z=gz*step,[u,d]=local(x,z);
 if(d<4||d>37||Math.abs(u)>1.28*d+3)continue;
 const y=ground(u,d), bank=Math.abs(u-wave(d))-riverWidth(d);
 if(y<0)continue;
 let sand=bank<.46&&d<24;
 const c=sand?0xf7ce88:pick(greens);
 const v=.93+.081*sine(x*.97+z*.6)+.054*sine(x*2.36+z*.59)+rnd()*.1;
 block('earth',x,y-.102,z,step+.001,.204,step+.001,c,v);
 if(sand||d>26||[-1,1].some(i=>ground(u+i*step,d)<y-.17||ground(u,d+i*step)<y-.17))
    block('earth',x,y-1.146,z,step-.001,1.89,step-.001,sand?0xe9b373:pick(soil),.9);
 if(d>22||Math.abs(u/d)<.135)continue;
 if(sand){
   if(rnd()<.15)block('earth',x,y+.06,z,.26,.14,.27,pick(stones));
   continue;
 }
 let count=1+Math.floor(rnd()*4);
 for(let n=0;n<count;n++){
    const dx=x+step*(rnd()-.5),dz=z+step*(rnd()-.5);
    let height=(.055+.22*rnd())*(1+.3*sine(z));
    block('plants',dx,y+.45*height,dz,.036+.028*rnd(),height,.038,pick([0xc2db48,0x75aa24,0x96c939,0xb6d939,0x67ad2f]),.84+rnd()*.3,0,(rnd()-.5)*.67);
 }
 if(rnd()<(d<11?.18:.079))flower(x,y,z,.56+rnd()*.74);
}
function tree(x,d,k,palette,pine=false){
 const start=buckets.woods.length;
 const [u,z]=world(x,d),base=Math.max(.78,ground(x,d)-.12),top=base+(pine?4.5:4.05)*k;
 const w=k*(pine?.43:.7);
 block('woods',u,base+(top-base)*.5,z,w,top-base,w,pick(bark));
 if(!pine)for(let i=0;i<7;i++){
   let side=i%2?1:-1;
   block('woods',u+(rnd()-.5)*w*.9,base+rnd()*(top-base),z-w/2,.082*k,.73*k,.024,pick(bark),.85);
   if(i>3)continue;
   block('woods',u+side*.71*k,top-(1.18-i*.245)*k,z+i*.12,1.5*k,.31*k,.34*k,pick(bark));
   block('woods',u+side*1.35*k,top-(.73-i*.245)*k,z+i*.12,.31*k,1.1*k,.34*k,pick(bark))
 }
 const size=(pine?.62:.58)*k;
 for(let j=0;j<(pine?8:6);j++){
    const r=pine?[2.1,2.75,1.51,2.1,1.55,1.16,.85,.4][j]:[2.7,3.8,4.16,3.6,2.68,1.43][j];
    for(let a=-4;a<5;a++)for(let b=-4;b<5;b++){
      if(Math.hypot(a,b)>r+.85*(rnd()-.39)||rnd()<(pine?.09:.11))continue;
      const h=top+(j-(pine?3:2))*size;
      const col=pick(palette);
      block('woods',u+a*size,h,z+b*size,size*.999,size*.999,size*.999,col,.74+j*.068+rnd()*.15);
      if(!pine&&d<20&&rnd()<.44){
        const t=.225*size;
        for(let n=0;n<3;n++)block('woods',u+(a+rnd()-.5)*size,h+(rnd()-.58)*size,z+(b-.492)*size,t,t,t,pick(palette),.87+.3*rnd());
      }
    }
 }
 // Các cành của một cây có chung gốc, chỉ phần ngọn và lá rung theo gió.
 for(let n=start;n<buckets.woods.length;n++){
   const leaf=buckets.woods[n][1]>=top-2.01*size && buckets.woods[n][4]<size*1.1;
   canopyData.push(x,base,k,leaf?1:0);
 }
}
for(let i=0;i<56;i++){
 const d=19+21*rnd(),x=(rnd()-.5)*2.15*d;
 if((Math.abs(x-wave(d))<3.3||Math.abs(x/d+.27)<.085)&&d<32)continue;
 tree(x,d,.37+.68*rnd(),pick([fir,forest,forest]),true);
}
tree(-10.66,13.3,1.11,blossom);
tree(-11.8,16,.84,leaves);
tree(10.83,13.3,1.15,leaves);
tree(15,19,.87,blossom);
tree(-7.9,22,.77,leaves);
tree(-8.4,16,.72,forest,true);
// Dãy núi xa
for(let z=37;z<111;z+=3.8)for(let x=-121;x<121;x+=2.4){
 if(Math.abs(x)>1.48*z)continue;
 const h=(3.5+Math.abs(5*sine(x*.17+z*.06)+3.2*cos(.29*x-z*.15))+rnd()*2)*(z/63)
  +Math.max(0,1-Math.abs(x/z+.6)*4.4)*z*.119;
 const H=Math.round(h/1.2)*1.2;
 box('distant',x,H*.5,z,3.3,H,5.8,pick([0x5889a2,0x4a9392,0x6298aa,0x638c9f]));
 if(H/z>.183)box('distant',x,H-.32,z,3.32,1.1+rnd()*2,5.82,pick(ice));
}
// Thác nhỏ nhiều bậc
for(let i=-7;i<=7;i++)for(let n=0;n<4;n++) {
  const width=.7,x=-5.37+width*i,d=23+n*.7+Math.abs(i)*.11;
  const h=4.9+Math.floor(.7*sine(i*1.8)+.4*n)*.49+((Math.abs(i)>2)?rnd()*1.1:0);
  box('earth',x,h*.5,d,.976,h,.97,pick(stones));
  box('earth',x,h,d,.995,.29,.982,pick(leaves));
}
for(let i=0;i<12;i++) {
 const x=-6.21+i*.158,h=4.91+.065*sine(i*3),z=22.21-.11*cos(i*.5);
 box('falls',x,(h+.67)*.5,z,.236,h-.51,.27,pick([0x63d6ff,0x7ef1fc,0xbdfbff,0x69c8f2]));
 box('falls',x,h,z+.39,.238,.235,1.06,0xbafcff);
 box('falls',x,.77,z-.17,.33,.27+rnd()*.3,.67,0xe1ffff);
}
// Những khối mây trắng và hồng ở xa
const cloudData=[];
for (const [u,v,r,speed] of [[-.91,.24,1,.63],[-.61,.15,.57,.54],[-.41,.213,.67,.81],[-.08,.259,.78,.58],[.28,.19,.74,.68],[.71,.26,.73,.84],[.94,.16,.94,.57],[-1.28,.202,.8,.76],[-1.03,.11,.58,.48],[1.28,.115,.62,.51]]){
  const z=75;
  cloudTracks.push([u*z,speed,v*z+1.7*r,r]);
  for(let i=0;i<16;i++){
    const k=(rnd()-.5),h=1.3+3.2*(1-Math.abs(k)*2)*rnd();
    box('clouds',u*z+k*17*r,5+v*z+h*.5*r,z+rnd()*5,2.8*r+rnd()*4,h*r,2+rnd()*3,pick([0xfffbfa,0xffede0,0xfffaf9]),1.18);
    cloudData.push(u*z,speed,v*z,r);
  }
}

// Những vạt hoa, rêu và cây nhỏ sát bờ suối
for(let i=0;i<125;i++){
  const x=-5.37+(rnd()-.5)*10,d=21.64+rnd()*.92;
  if(Math.abs(x+5.27)<1.26)continue;
  const y=1.3+rnd()*3.41;
  const k=.26+rnd()*.46;
  box('earth',x,y,d,k,k,k,pick(y>3.84||rnd()<.28?forest:stones));
}
for(let i=0;i<116;i++){
  const x=-6.3+rnd()*1.96,d=20.3+rnd()*1.59;
  const h=.04+rnd()*.16;
  box('falls',x,.7+rnd()*.18,d,h,h,h,0xc8f8ff);
}
for (let i=0;i<260;i++){
  const a=i<144?-1:1, d=7+rnd()*4.9,u=(.51+.52*rnd())*d*a;
  const [x,z]=world(u,d);
  const y=ground(u,d);
  if(y<.8)continue;
  if(i%3===0)flower(x,y,z,.65+rnd()*.6);
  else block('plants',x,y+.05,z,.08,.18+rnd()*.24,.06,pick(greens),.86,0,rnd()-.5);
}
const meshes={};
function build(k,items){
 if(!items.length)return;
 const mat=new T.MeshLambertMaterial();
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),mat,items.length),o=new T.Object3D();
 for(let i=0;i<items.length;i++){
    const [x,y,z,w,h,l,c,b,rx,rz,ry]=items[i],[u,d]=local(x,z);
    o.position.set(u,y,-d);o.scale.set(w,h,l);o.rotation.set(rx,theta+ry,rz);
    o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new C(c).multiplyScalar(b));
 }
 const isTree=k==='woods',isCloud=k==='clouds';
 if(isTree||isCloud){
   mesh.geometry.setAttribute('weather',new T.InstancedBufferAttribute(new Float32Array(isTree?canopyData:cloudData),4));
   if(isCloud)mesh.frustumCulled=false;
 }
 mat.onBeforeCompile=sh=>{
    sh.uniforms.uTime=clock;sh.uniforms.flip=reflected;sh.uniforms.uLight=sunlight;
    const decl='varying vec3 posW; varying vec3 corner;uniform float uTime;uniform float flip;uniform float uLight;\n';
    sh.vertexShader=(isTree||isCloud?'attribute vec4 weather;\n':'')+decl+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      corner=position;
      vec3 cp=instanceMatrix[3].xyz;
      ${k==='plants'||k==='flowers'?'transformed.x+=(.5+position.y)*sin(uTime*1.6+cp.x*.39+cp.z*.7)*.08;':''}
      ${isTree||isCloud?`
      vec3 rest=(instanceMatrix*vec4(position,1.)).xyz;
      ${isTree?`
        float height=clamp((rest.y-weather.y)/(5.14*weather.z),0.,1.28);
        float phase=uTime*1.38-weather.x*.38+rest.z*.17;
        float gust=.74*sin(phase)+.26*sin(phase*1.63+.7)+.21*sin(phase*.48);
        float bend=height*height*weather.z;
        float flutter=weather.w*(.024*sin(3.75*uTime+cp.x*2.4+cp.y*2.)+.014*sin(uTime*2.09+cp.z*3.));
        vec3 offset=vec3(.224*gust*bend+flutter, -.027*gust*gust*bend+flutter*.68,.058*bend*sin(phase+.8));
      `:`
        float center=mod(weather.x+weather.y*uTime+106.,212.)-106.;
        vec3 offset=vec3(center-weather.x,.19*sin(.225*uTime+weather.x*.12),0.);
      `}
      mat3 basis=mat3(instanceMatrix);
      transformed+=vec3(dot(offset,basis[0]),dot(offset,basis[1]),dot(offset,basis[2]))/
        vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
      `:''}
      posW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    `);
    sh.fragmentShader=decl+sh.fragmentShader.replace('#include <opaque_fragment>',`
      if(flip>.5 && posW.y<.64)discard;
      float z=max(-posW.z,0.);
      float groundAO=mix(.66,1.02,smoothstep(-.5,.34,corner.y));
      vec3 worldN=inverseTransformDirection(normal,viewMatrix);
      float mask=sin(posW.x*1.1+posW.z*.14)*cos(posW.z*1.43-posW.x*.51)*.5+.5;
      float glare=max(dot(normalize(vec3(-.234,.225,-1.)),normalize(posW-cameraPosition)),0.);
      float hazy=1.-exp(-.016*max(0.,z-12.)-.00011*z*z);
      vec3 tint=mix(vec3(.34,.761,.988),vec3(1.,.847,.52),pow(glare,22.));
      ${k==='clouds'? 'outgoingLight=mix(vec3(.68,.85,1.),vec3(1.13,1.04,.98),.6+.35*worldN.y+.26*corner.y);hazy=.16;':
      k==='falls'?'float f=sin(floor(posW.x*13.)*34.1);float w=sin(4.*posW.y+uTime*6.+f*10.);outgoingLight=diffuseColor.rgb*(.95+.14*w+.1*f)+.054+.37*smoothstep(.95,1.,w)+.55*(1.-smoothstep(.64,1.52,posW.y));':
      'outgoingLight*=groundAO*(.90+.14*mask);outgoingLight+=max(worldN.y,0.)*vec3(.024,.018,.004);'}
      float rose=step(.56,diffuseColor.r)*step(diffuseColor.g*.98,diffuseColor.r*.74);
      vec2 texel=floor(vec2(posW.x+posW.z*.625,posW.y+posW.z*.19)*12.);
      float grain=fract(sin(dot(texel,vec2(32.164,45.17)))*4531.);
      outgoingLight*=1.+(grain-.5)*${isTree||isCloud?'.018':'.075'};
      ${isTree?`
        float windShade=.54*sin(posW.x*3.8+posW.y*2.+uTime*1.23+posW.z*1.8)+.46*sin(posW.y*6.3-uTime*.92+posW.x*.91);
        float dapples=smoothstep(.3,.96,windShade);
        outgoingLight+=vec3(1.,.82,.36)*uLight*(.042+.225*dapples)*smoothstep(2.6,6.4,posW.y);
      `:''}
      outgoingLight+=rose*vec3(.183,.056,.078);
      outgoingLight=mix(outgoingLight,tint,hazy);
      vec3 rayDir=normalize(posW-cameraPosition);
      vec2 rel=rayDir.xy/max(-rayDir.z,.2)-vec2(-.234,.225);
      float a=atan(rel.x,-rel.y)+.055*sin(uTime*.58)+.019*sin(uTime*1.04);
      float shafts=pow(.5+.5*sin(12.*a+.5*sin(32.*a)),3.)+.65*pow(.5+.5*sin(29.*a),5.);
      float mist=exp(-3.9*length(rel))*smoothstep(6.,17.,z);
      outgoingLight+=vec3(1.,.76,.4)*uLight*.4*shafts*mist;
      outgoingLight*=mix(vec3(.86,.98,1.04),vec3(1.04,1.02,1.),smoothstep(.05,.4,outgoingLight.g));
      outgoingLight+=vec3(1.,.72,.32)*uLight*(.052*pow(glare,29.)+.232*pow(glare,86.));
      #include <opaque_fragment>
    `);
 };
 mat.customProgramCacheKey=()=>k;
 mesh.receiveShadow=(k!=='distant'&&k!=='clouds');mesh.castShadow=(k==='earth'||k==='bank'||isTree);
 meshes[k]=mesh;scene.add(mesh)
}
for(const k in buckets)build(k,buckets[k]);
// Sương nước và cánh hoa rơi
const petals=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),62);
const flakes=[];
for(let i=0;i<petals.count;i++){
 const mist=i<32;
 flakes.push({mist,x:mist?-5.36+1.84*rnd():-12+6.4*rnd(),z:mist?-21.3+rnd():-8.3-rnd()*6.2,t:rnd(),r:.045+.044*rnd()});
 petals.setColorAt(i,new C(mist?0xe3ffff:pick(blossom)));
}
petals.frustumCulled=false;scene.add(petals);
const piece=new T.Object3D();
function drift(){
 for(let i=0;i<flakes.length;i++){
   const q=flakes[i],a=(q.t+tm*(q.mist?.91:.13))%1;
   const b=q.mist?q.r*(1.-.6*a):q.r;
   if(q.mist)piece.position.set(q.x+.32*a*cos(i*4.),.74+1.97*a*(1.-a),q.z+1.2*a);
   else piece.position.set(q.x+a*2.36+.25*sine(a*15.),7.5-6.06*a,q.z+.42*cos(a*14.));
   piece.scale.set(b,b*.53,b*.76);piece.rotation.set(tm+i,.8*tm+i*8.,tm*2.+i);
   piece.updateMatrix();petals.setMatrixAt(i,piece.matrix);
 }
 petals.instanceMatrix.needsUpdate=true;
}
const reflection=new T.WebGLRenderTarget(768,430),mirror=cam.clone();
const water=new T.Mesh(new T.PlaneGeometry(96,72),new T.ShaderMaterial({
  uniforms:{tReflect:{value:reflection.texture},uTime:clock,uLight:sunlight,matMirror:{value:new T.Matrix4()}},
  vertexShader:`varying vec3 wp; varying vec4 proj;uniform mat4 matMirror;
    void main(){wp=(modelMatrix*vec4(position,1.)).xyz;proj=matMirror*vec4(wp,1.);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
  fragmentShader:`uniform sampler2D tReflect; uniform float uTime;uniform float uLight;
    varying vec3 wp;varying vec4 proj;
    float wave(vec2 p,float t){
       return sin(10.*p.y+t*1.6+1.2*sin(3.*p.x-t*.7))+
       .66*sin(13.*p.y+7.*p.x-t*1.6)+.52*sin(22.*p.y-8.*p.x+1.7*t)+
       .38*sin(35.*p.y+11.*p.x-2.4*t);
    }
    void main(){
      vec2 p=wp.xz;
      float t=uTime;
      float z=wave(p,t);
      vec3 n=normalize(vec3(.075*(wave(p+vec2(.05,0),t)-z),1.,.105*(wave(p+vec2(0,.05),t)-z)));
      vec3 eye=normalize(cameraPosition-wp);
      float fres=.16+.48*pow(1.-dot(n,eye),3.);
      vec2 uv=.5+.5*proj.xy/proj.w;
      vec3 reflectionColor=texture2D(tReflect,clamp(uv+n.xz*.043,.001,.999)).rgb;
      float depth=2.3-abs(wp.x+2.52+.148*(-wp.z-11.)+.008*pow(abs(-wp.z-10.),2.));
      vec3 pool=mix(vec3(.059,.656,.61),vec3(.001,.271,.485),smoothstep(-.6,1.8,depth+.05*z));
      float spec=max(0.,dot(reflect(-eye,n),normalize(vec3(-.28,.36,-1.))));
      vec3 c=mix(pool,reflectionColor*vec3(.74,.933,1.),fres)+vec3(1.,.87,.59)*uLight*(.65*pow(spec,344.)+.064*pow(spec,34.));
      c+=smoothstep(2.37,2.62,z)*vec3(.45,.53,.63);
      c=mix(c,vec3(.68,.827,.94),smoothstep(19.,48.,-wp.z));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
}));
water.rotation.x=-PI/2;water.position.set(0,riverY,-24);scene.add(water);
const motes=new T.BufferGeometry(),v=[],c=[];
for(let i=0;i<184;i++){
  const depth=5+rnd()*20;
  v.push((rnd()-.5)*depth*2,1+rnd()*7,-depth);
  c.push(1.,.75+.23*rnd(),.25+.65*rnd());
}
motes.setAttribute('position',new T.Float32BufferAttribute(v,3));
motes.setAttribute('color',new T.Float32BufferAttribute(c,3));
const dust=new T.Points(motes,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{uTime:clock},
  vertexShader:`attribute vec3 color; varying vec3 tint; uniform float uTime;
  void main(){vec3 p=position;p.xy+=.27*vec2(sin(p.z+uTime*.56),sin(p.x+uTime*.43));tint=color*(.54+.47*sin(p.y*9.+uTime*1.5));gl_PointSize=clamp(98./(-p.z),4.,16.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader:`varying vec3 tint;
  void main(){float f=1.-smoothstep(0.,.49,length(gl_PointCoord-.5));gl_FragColor=vec4(tint,f*f*.94);}`
}));
scene.add(dust);
let W=0,H=0,last=0,tm=0,mx=0,my=0,px=0,py=0,frames=0,scale=1,slow=0,dirty=true;
// Chiếu tọa độ bàn chân xuống các tầng cỏ, cùng góc nhìn với máy quay.
function fitBanks(){
  const camera=cam.clone(),small=camera.aspect<1.1;
  camera.position.set(small?-1.95:0,5.1,.04);
  camera.lookAt(small?new V(-5.7,1.96,-20):new V(0,3.36,-20));
  camera.updateMatrixWorld();
  const frame=canvas.getBoundingClientRect();
  const points=[];
  for(const [id,fx,fy,Y,rx,rz] of [
     ['sunny',.585,.982,1.85,.60,.51],['honey',.598,.975,2.16,.52,.5],
     ['mist',.55,.982,2.15,.71,.59],['coal',.55,.97,2.37,.64,.46],
     ['nap',.48,.895,1.96,.77,.6]]){
    const b=document.getElementById('pet-'+id).getBoundingClientRect();
    if(!b.width)continue;
    const xx=2*(b.left-frame.left+b.width*fx)/frame.width-1,
          yy=1-2*(b.top-frame.top+b.height*fy)/frame.height;
    const ray=new V(xx,yy,.5).unproject(camera).sub(camera.position).normalize();
    const center=camera.position.clone().addScaledVector(ray,(Y-camera.position.y)/ray.y);
    const visibleWidth=2*center.distanceTo(camera.position)*Math.tan(.5*camera.fov*PI/180)*b.width/frame.height;
    points.push({x:center.x,z:-center.z,y:Y,rx:Math.max(.73,visibleWidth*rx*(small?.96:.78)),rz:Math.max(.78,visibleWidth*rz*(small?.89:.64))});
  }
  const tiles=new Map(),cell=.46;
  for(const a of points){
    const [x,z]=world(a.x,a.z),ix=Math.round(x/cell),iz=Math.round(z/cell);
    const range=Math.ceil(Math.max(a.rx,a.rz)/cell)+4;
    for(let u=ix-range;u<=ix+range;u++)for(let v=iz-range;v<=iz+range;v++){
      const [cx,cz]=local(u*cell,v*cell);
      const r=Math.hypot((cx-a.x)/(a.rx*(cx<a.x?1.25:.96)),(cz-a.z)/a.rz);
      const m=r+.046*sine(u*45+v*19);
      const border=1+(small?.71:.52)/a.rx;
      if(m>border)continue;
      const y=a.y-(m>1?Math.ceil((m-1)*a.rx/.41)*.305:0);
      if(y<.9)continue;
      const key=u+':'+v,prev=tiles.get(key);
      if(!prev||prev.y<y)tiles.set(key,{u,v,y,r:m});
    }
  }
  if(meshes.bank){
    const old=meshes.bank;scene.remove(old);old.geometry.dispose();old.material.dispose();old.dispose();
  }
  const prevSeed=seed;seed=47319;
  buckets.bank=[];
  for(const {u,v,y,r} of tiles.values()){
     const x=u*cell,z=v*cell;
     const edge=r>.81;
     const light=.96+.042*sine(x*3)+rnd()*.062;
     block('bank',x,(y-.17)*.5,z,cell+.001,y-.17,cell+.001,pick([0xb47746,0x956239,0xad7243,0xb78553]),.92);
     block('bank',x,y-.095,z,cell+.003,.19,cell+.003,edge?pick(greens):pick([0xa3cd49,0x9dcc43,0xa6d249,0x9acd46]),light);
     if(edge&&rnd()<.66){
        for(let i=0;i<3;i++)block('bank',x+rnd()*.33-.15,y+.052,z+rnd()*.3-.15,.048,.12+rnd()*.11,.046,pick(greens),1.1,0,rnd()-.5);
        if(rnd()<.12){
          block('bank',x,y+.12,z,.044,.25,.046,0x589728);
          block('bank',x,y+.27,z,.152,.14,.146,pick([0xffffff,0xffde46,0xff8c72]));
        }
     }else if(!edge&&rnd()<.62){
       block('bank',x+.071,y+.004,z-.068,.125,.009,.072,0xc2da54,.94);
     }
  }
  seed=prevSeed;build('bank',buckets.bank);R.shadowMap.needsUpdate=true;
}


function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 W=w;H=h;cam.aspect=W/H;cam.fov=T.MathUtils.radToDeg(2*Math.atan(.434*clamp(.92,1.87/cam.aspect,1.12)));
 cam.updateProjectionMatrix();fitBanks();
 R.setPixelRatio(Math.min(window.devicePixelRatio||1,1.35,Math.sqrt(1850000/(W*H)))*scale);
 R.setSize(W,H,false);
 reflection.setSize(Math.round(clamp(416,W*.53,980)),Math.round(clamp(246,H*.53,570)));
 dirty=true;
}
// Khi máy bận, giữ lại màu và độ sâu của các khối tĩnh. Nước, thác và cánh hoa vẫn chuyển động.
let economical=false,stillPass=null,baseLayer=null;
const staticLayers=()=>[meshes.earth,meshes.distant,meshes.flowers,meshes.plants,meshes.bank].filter(Boolean);
const movingLayers=[water,dust,petals,meshes.falls,meshes.woods,meshes.clouds,sky];
function updateStill(){
 if(!stillPass){
    stillPass=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),samples:2});
    baseLayer=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
       uniforms:{uTime:clock,uLight:sunlight,base:{value:stillPass.texture},depthMap:{value:stillPass.depthTexture}},
       vertexShader:'varying vec2 tc; void main(){tc=uv; gl_Position=vec4(position.xy,0.,1.);}',
       fragmentShader:`varying vec2 tc; uniform sampler2D base; uniform sampler2D depthMap;
         uniform float uLight;uniform float uTime;
         void main(){
            float z=texture2D(depthMap,tc).x;
            gl_FragDepth=z;
            vec3 rgb=texture2D(base,tc).rgb;
            float fleck=.5+.26*sin(tc.x*63.+tc.y*32.+uTime*.9)+.24*sin(tc.y*51.-tc.x*17.+uTime*.66);
            rgb*=.907+.098*uLight;
            rgb+=vec3(.092,.072,.021)*uLight*smoothstep(.58,.95,fleck)*(1.-smoothstep(.985,.996,z));
            gl_FragColor=vec4(rgb,1.);
            #include <colorspace_fragment>
         }`
    }));
    baseLayer.frustumCulled=false;baseLayer.renderOrder=-50;scene.add(baseLayer);
 }
 stillPass.setSize(canvas.width,canvas.height);
 baseLayer.visible=false;
 for(const m of movingLayers)m.visible=false;
 R.setRenderTarget(stillPass);R.render(scene,cam);R.setRenderTarget(null);
 for(const m of staticLayers())m.visible=false;
 for(const m of movingLayers)m.visible=true;
 baseLayer.visible=true;
}


function draw(){
 animateWeather(tm);
 if(economical&&!dirty){
   drift();
   R.render(scene,cam);frames++;return;
 }
 if(economical){
    if(baseLayer)baseLayer.visible=false;
    for(const m of staticLayers())m.visible=true;
 }
 drift();
 const x=px*.17+.052*sine(tm*.29),y=5.1+.017*sine(tm*.42)+py*.032;
 cam.position.set(x,y,.052*cos(tm*.29));
 const target=new V(-.2*x,3.36-.16*py,-20);if(cam.aspect<1.1){
   cam.position.x-=1.95;target.x-=5.7; target.y-=1.4;
 }
 cam.lookAt(target);cam.updateMatrixWorld();

 sky.position.copy(cam.position);
 if(dirty||frames%4===0){
   mirror.copy(cam);
   mirror.position.y=riverY*2-cam.position.y;target.y=riverY*2-target.y;
   mirror.lookAt(target);mirror.updateMatrixWorld();
   water.material.uniforms.matMirror.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
   sky.position.copy(mirror.position);
   water.visible=false;dust.visible=false;reflected.value=1;
   R.setRenderTarget(reflection);R.render(scene,mirror);R.setRenderTarget(null);
   water.visible=true;dust.visible=true;reflected.value=0;
   sky.position.copy(cam.position);
 }
 if(economical)updateStill();
 R.render(scene,cam);frames++;dirty=false;
}
function tick(now){
 if(broken)return;
 const diff=now-last;
 const still=pause.checked||reduced.matches;
 if(dirty||(!still&&diff>30)){
  if(last>0&&!still){
    tm+=Math.min(.18,diff*.001);
    if(diff>66&&frames>3)slow++;else slow=Math.max(0,slow-1);
    if(slow>9&&!economical&&R.capabilities.isWebGL2){economical=true;slow=0;dirty=true}else if(slow>18&&scale>.72){scale*=.84;slow=0;resize()}
  }
  last=now;px+=(mx-px)*.075;py+=(my-py)*.075;
  try{draw()}catch(e){fallback(e);return}
 }
 if(!still&&!document.hidden)raf=requestAnimationFrame(tick);
}
function start(){cancelAnimationFrame(raf);last=0;dirty=true;raf=requestAnimationFrame(tick)}
const observer=new ResizeObserver(()=>{if(!disposed){resize();start()}});observer.observe(canvas);cleanups.push(()=>observer.disconnect());
listen(window,'pointermove',e=>{mx=e.clientX/innerWidth*2-1;my=e.clientY/innerHeight*2-1},{passive:true});
listen(pause,'change',start);listen(reduced,'change',start);
listen(document,'visibilitychange',()=>{if(document.hidden)cancelAnimationFrame(raf);else start()});
resize();draw();root.classList.add('has-depth');start();
}catch(err){fallback(err)}
return ()=>{
  disposed=true;broken=true;cancelAnimationFrame(raf);
  for(const off of cleanups)off();
  root.classList.remove('has-depth');
  if(R){R.dispose();R.forceContextLoss();}
};
}
