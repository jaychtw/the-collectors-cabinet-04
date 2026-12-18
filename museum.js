'use strict';
const $=s=>document.querySelector(s), T=THREE, PI=Math.PI;
const canvas=$('#view'), renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
renderer.outputEncoding=T.sRGBEncoding;
const studio=new T.Scene(),camera=new T.PerspectiveCamera(26,1,8,3000);
const world=new T.Group(),pivot=new T.Group();
studio.add(world);world.add(pivot);
function light(x,y,z,col,p){let l=new T.DirectionalLight(col,p);l.position.set(x,y,z);studio.add(l)}
light(-3,5,3,0xfff0da,2.15);light(4,2,1,0xe0ecff,.98);light(2,3,-4,0xffd4a6,3.4);light(-3,-2,-2,0xe8eeff,1.2);
studio.add(new T.HemisphereLight(0xfff8ef,0xdfd6ca,.52));
function surface(w,h){
  let c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')
}
// Continuous studio with tall strip lights, black flags and an illuminated floor
function room(){
 const c=surface(1024,512),g=c.createLinearGradient(0,0,0,512);
 for(const [k,v] of [[0,'#dbdbd7'],[.25,'#737478'],[.47,'#212125'],[.53,'#121215'],[.55,'#856e56'],[.63,'#44392d'],[1,'#161514']])g.addColorStop(k,v);
 c.fillStyle=g;c.fillRect(0,0,1024,512);
 for(let [x,y,w,h,col] of [[80,90,48,270,'#fff7ea'],[143,90,10,243,'#fff7ea'],[330,104,130,173,'#fdf6eb'],[509,96,89,271,'#09090a'],[610,91,43,277,'#ebf2ff'],[686,80,12,195,'#fff'],[744,125,115,180,'#131316'],[727,94,34,181,'#dedad2'],[766,109,6,201,'#fefaf0'],[824,99,31,171,'#cccfd1'],[900,88,68,151,'#fff']]){
 c.fillStyle=col;c.fillRect(x,y,w,h)}
 let t=new T.CanvasTexture(c.canvas);t.mapping=T.EquirectangularReflectionMapping;t.encoding=T.sRGBEncoding;
 let pm=new T.PMREMGenerator(renderer),rt=pm.fromEquirectangular(t);pm.dispose();t.dispose();return rt.texture
}
studio.environment=room();
const mats={};
for(let [name,[r,g,b,roughness,metalness]] of Object.entries(palette)){
 let m=mats[name]=new T.MeshStandardMaterial({color:new T.Color(r,g,b),roughness,metalness,envMapIntensity:metalness>.5?1.51:.45});
 if(['carbon','vulcan','ebony','silicone','navy','slate','pewter','graphite','steel'].includes(name)){
 let map=new Uint8Array(128*128);for(let i=0;i<map.length;i++)map[i]=Math.random()*22+233;
 let t=new T.DataTexture(map,128,128,T.LuminanceFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.needsUpdate=true;m.map=t}
}
function decal(obj,ctx,w,h,pixel=false){
 let t=new T.CanvasTexture(ctx.canvas);t.encoding=T.sRGBEncoding;t.anisotropy=4;
 if(pixel)t.magFilter=T.NearestFilter;
 let mat=new T.MeshBasicMaterial({map:t,transparent:!pixel,depthWrite:pixel});
 let a=new T.Mesh(new T.PlaneGeometry(w,h),mat);obj.add(a);return t
}
function legend(obj,label,w,h,color,style){
 let c=surface(256,96);c.fillStyle='#'+color;c.strokeStyle='#'+color;
 if(['◀','▶','▲','▼'].includes(label)){
   c.translate(128,48);c.rotate(['▶','▼','◀','▲'].indexOf(label)*PI/2);
   let a=label==='▲'||label==='▼'?74:41;let b=label==='▲'||label==='▼'?40:68;c.beginPath();c.moveTo(b,0);c.lineTo(-b,-a);c.lineTo(-b,a);c.closePath();c.fill()
 }else if(label==='Ⓜ'){
   c.translate(128,48);c.scale(2.35,1);c.beginPath();c.arc(0,0,43,0,Math.PI*2);c.lineWidth=4;c.stroke();c.beginPath();c.moveTo(-32,23);c.lineTo(-15,-28);c.lineTo(0,4);c.lineTo(15,-28);c.lineTo(32,23);c.quadraticCurveTo(17,-5,0,21);c.quadraticCurveTo(-17,-5,-32,23);c.fill()
 }else if(label=='call'||label=='hang'){
   c.translate(128,48);c.rotate(label=='call'?-.4:.02);c.lineWidth=14;c.lineCap='round';
   c.beginPath();c.moveTo(-75,17);c.bezierCurveTo(-73,-36,73,-36,75,17);c.stroke();
   for(let i of [-1,1])c.fillRect(i*66-20,1,40,27)
 }else{
   c.font=(style=='brand'?'1000 ':'bold ')+'82px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';
   let metrics=c.measureText(label),ratio=w/h;
   c.translate(128,51);c.scale(Math.min(238/metrics.width,ratio**-1*3.36)*(style=='brand'?1.33:1),1.29);c.fillText(label,0,0);
   if(style=='brand'){c.lineWidth=3;c.strokeText(label,0,0)}
 }
 decal(obj,c,w,h)
}
function bytes(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
const models={},ray=new T.Raycaster();
async function unpack(id){
 let stream=new Blob([bytes(DATA[id])]).stream().pipeThrough(new DecompressionStream('gzip'));
 const tree=await new Response(stream).json(),nodes=[],m={panels:[],moving:[],keys:{},id};
 for(let d of tree){
  let o;
  if(d.m){
    const g=new T.BufferGeometry(),v=Float32Array.from(new Int16Array(bytes(d.v).buffer),n=>n/100);
    g.setAttribute('position',new T.BufferAttribute(v,3));g.setAttribute('normal',new T.BufferAttribute(new Int8Array(bytes(d.n).buffer),3,true));
    g.setIndex(new T.BufferAttribute(new Uint16Array(bytes(d.i).buffer),1));
    if(mats[d.m].map){let uv=[];for(let i=0;i<v.length;i+=3)uv.push((v[i]+.4*v[i+2])/12,(v[i+1]+v[i+2])/12);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))}
    o=new T.Mesh(g,mats[d.m])
  }else o=new T.Group();
  o.position.fromArray(d.a);o.rotation.set(...d.a.slice(3));o.userData=d;
  if(d.key)m.keys[d.key]=o;
  if(d.motion)m.moving.push(o);
  if(d.legend)legend(o,...d.legend);
  if(d.panel){let [w,h,inside]=d.panel,c=inside?surface(640,200):surface(id=='8810'?84:96,id=='T28'?36:id==='8810'?61:54);m.panels.push({c,t:decal(o,c,w,h,true),inside,plane:o.children[0]})}
  if(d.p>=0)nodes[d.p].add(o);
  nodes.push(o)
 }
 m.root=nodes[0];models[id]=m;return m
}
function pose(m,f,a){
 for(let o of m.moving){
  let [mode,b,c]=o.userData.motion;
  if(mode=='arc')o.rotation.x=-f*c/b;
  if(mode=='swing')o.rotation.z=f*b;
  if(mode=='slide')o.position.y=-f*b;
  if(mode=='hinge')o.rotation.x=f*b;
  if(mode=='antenna')o.position.y=a*b
 }
}
function frame(m,f,a,rx,ry,rz,z=1,px=0,py=0){
 pose(m,f,a);
 if(m.id==='9000'){
   // Turn the keyboard deck over as the communicator unfolds.
   pivot.rotation.set(PI*(1-f),0,-PI/2*(1-f));
 }else pivot.rotation.set(0,0,0);
 world.rotation.set(rx,ry,rz,'ZXY');world.position.set(0,0,0);pivot.position.set(0,0,0);
 world.updateMatrixWorld(true);let bounds=new T.Box3().setFromObject(m.root),v=bounds.getCenter(new T.Vector3());
 world.position.copy(v).multiplyScalar(-1);
 // Keep framing independent of viewing direction.
 let [h,w]=({'8110':[161+32*f,62],'T28':[125+48*f,65],'StarTAC':[115+42*f+7*a+40*a*(1-f),71],'8810':[110+36*f,53],'9000':[220-48*f+52*Math.sin(PI*f),86+((camera.aspect<1?181:234)-86)*f+48*Math.sin(PI*f)]})[m.id];
 let span=Math.max(h,w/camera.aspect)*1.19/z;
 if(keyFocus && m===current){
    let faces=new T.Box3().setFromObject(m.keys['*']);
    faces.expandByObject(m.keys['#']);faces.expandByObject(m.panels.find(panel=>!panel.inside).plane);
    const ext=faces.getSize(new T.Vector3());world.position.copy(faces.getCenter(v)).multiplyScalar(-1);
    span=Math.max(ext.y,ext.x/camera.aspect*1.29)*1.24/z
 }
 camera.position.set(0,0,span/(2*Math.tan(13*PI/180)));
 world.position.x+=span*px;world.position.y+=span*py;
 renderer.render(studio,camera)
}
function size(w,h,dpr=1){renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
