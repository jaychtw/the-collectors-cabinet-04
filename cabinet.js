'use strict';
const icons={
 focus:'M6 5h1v1H6zM12 5h1v1h-1zM18 5h1v1h-1zM6 11h1v1H6zM12 11h1v1h-1zM18 11h1v1h-1zM6 17h1v1H6zM12 17h1v1h-1zM18 17h1v1h-1z',
 sound:'M11 4 5 9H2v6h3l6 5z M15 8q4 4 0 8 M18 4q8 8 0 16',mute:'M11 4 5 9H2v6h3l6 5z M16 9l6 6m0-6-6 6',
 up:'M12 4v16M5 11l7-7 7 7',down:'M12 20V4M5 13l7 7 7-7',flip:'M3 18h18M4 15l4-12 13 4-3 8z',call:'M6 3H3c-2 9 9 20 18 18v-5l-5-2-2 2a17 17 0 0 1-6-6l2-2-2-5z M14 3q7 0 7 7 M14 7q3 0 3 3',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',rear:'M6 6h10l-3-3m3 3-3 3 M18 18H8l3 3m-3-3 3-3 M4 9q-4 4 0 7 M20 15q4-4 0-7',
 reset:'M4 10a8.4 8.4 0 1 1 1 7M4 4v6h6',power:'M12 2v10 M6 5a9 9 0 1 0 12 0',drag:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
 antenna:'M12 10v12M10 8a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7 3q-5 5 0 10M17 3q5 5 0 10'
};
const svg=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
function button(id,ic,label,iconOnly=false){
 const el=$('#'+id);el.innerHTML=svg(ic)+(iconOnly?'':label);el.setAttribute('aria-label',label);el.title=label
}
let keyFocus=false,dirty=true,f=1,a=0,rx=0,ry=0,rz=0,zoom=1,px=0,py=0,last=0,activePress,releaseTimer;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function controls(){
 if(!current)return;
 let s=current.s,open=s.open;
 document.body.classList.toggle('notes',current.id==='9000'&&s.open);
 $('#brand').textContent=tr('The Collector’s Cabinet','收藏家的珍藏櫃');
 $('#edition').textContent=tr('Mobile phones   /   1996–1999','行動電話   /   1996–1999');
 $('#language').textContent=tr('繁中','EN');document.documentElement.lang=tr('en','zh-Hant');
 button('sound',muted?'mute':'sound',tr(muted?'Enable sound':'Mute sound',muted?'開啟音效':'靜音'),true);
 $('#help').title=tr('How to use','操作說明');$('#help').setAttribute('aria-label',$('#help').title);
 $('#serial').textContent=tr('No. 0','藏品 0')+(selected+1)+' / 05';
 const [id,make,model,year,detail,en,tw]=sets[selected];
 $('#year').textContent=year;$('#maker').textContent=make;$('#model').textContent=model;
 $('#detail').textContent=tr(detail,['StarTAC MG2-4D11','弧形滑蓋','彈簧翻蓋','鍍鉻滑蓋','個人通訊器'][selected]);
 $('#story').textContent=tr(en,tw);
 const slide=id==='8110'||id==='8810';
 let action=slide?tr(open?'Slide closed':'Slide open',open?'闔上滑蓋':'滑開下蓋'):tr(open?'Close flip':'Flip open',open?'合上翻蓋':'打開翻蓋');
 if(id==='9000')action=tr(open?'Close case':'Open case',open?'合上機身':'打開機身');
 if(s.mode==='ring'&&!open&&id!=='9000')action=tr('Open to answer','開蓋接聽');
 button('open',slide?open?'up':'down':'flip',action);
 button('incoming','call',s.mode==='ring'?tr('Answer','接聽'):['dial','talk'].includes(s.mode)?tr('End call','掛斷'):tr('Receive call','模擬來電'));
 $('#incoming').disabled=!s.on||s.mode==='boot';
 $('#aerial').hidden=id!=='StarTAC';
 button('aerial','antenna',tr(s.aerial?'Retract antenna':'Extend antenna',s.aerial?'收起天線':'拉出天線'));
 button('power','power',tr(s.on?'Power off':'Power on',s.on?'關機':'開機'));
 button('focus','focus',tr('Keypad view','按鍵特寫'),true);
 $('#focus').setAttribute('aria-pressed',String(keyFocus));
 button('plus','plus',tr('Zoom in','放大'),true);button('minus','minus',tr('Zoom out','縮小'),true);button('rear','rear',tr('Turn over','翻面'),true);button('reset','reset',tr('Reset view','重設視角'),true);
 $('#hint').innerHTML=svg('drag')+(current.id==='9000'&&s.open?(s.desk?tr('Type to open Notes　·　Tap the screen to write','開始打字進入記事本　·　點選螢幕輸入'):tr('Type a note　·　Press the key beside Save','輸入文字　·　按 Save 右側按鍵儲存')):tr('Drag to rotate　·　Scroll to zoom　·　Tap keys','拖曳旋轉　·　滾輪縮放　·　點按按鍵'));
 $('nav').setAttribute('aria-label',tr('Mobile phones','行動電話'));
}
function home(){
 keyFocus=false;$('#focus').setAttribute('aria-pressed','false');
 rx=(current.id==='9000'&&current.s.open) ? .215 : .115;
 ry=current.id==='9000'&&current.s.open?0:current.id==='StarTAC' ? .24:-.32;rz=current.id==='9000'&&current.s.open?0:-.126;
 px=py=0;zoom=1;dirty=true
}
function resize(){
 size(canvas.clientWidth,canvas.clientHeight,Math.min(window.devicePixelRatio*1.15,2));dirty=true
}
function choose(i){
 if(!models[sets[i][0]])return;
 releaseKey();msg('');if(current){if(current.s.mode!=='idle')hang(current);pivot.remove(current.root)}
 selected=i;current=models[sets[i][0]];pivot.add(current.root);f=+current.s.open;a=+current.s.aerial;current.s.glow=Date.now()+11000;
 document.querySelectorAll('nav button').forEach((b,n)=>b.setAttribute('aria-current',String(n===i)));
 display(current);controls();home()
}
function pump(t){
 requestAnimationFrame(pump);
 if(!current)return;
 let dt=Math.min((t-last)/1000,.064);last=t;
 const s=current.s,goal=+s.open;
 if(dirty||a!==+s.aerial||f!==goal){
   let delta=dt*(current.id==='T28'&&goal?4.6:current.id==='9000'?1.6:2.85);
   f=reduce?goal:f<goal?Math.min(f+delta,goal):Math.max(f-delta,goal);
   a=reduce?+s.aerial:a<+s.aerial?Math.min(a+delta,+s.aerial):Math.max(a-delta,+s.aerial);
   frame(current,f*f*(3-2*f),a,rx,ry,rz,zoom,px,py);dirty=false;
 }
}
function zoomBy(k){zoom=Math.min(3.8,Math.max(.55,zoom*k));dirty=true}
function releaseKey(){
 clearTimeout(releaseTimer);if(activePress){activePress.position.fromArray(activePress.userData.a);dirty=true}activePress=null
}
function depress(o){
 releaseKey();if(!o)return;
 activePress=o;o.translateZ(-.43);dirty=true
}
function push(k,held=false){
 if(!k||!current)return;
 wakeAudio();clickTone(k);depress(current.keys[k]||(k==='erase'?current.keys.clear:null));releaseTimer=setTimeout(releaseKey,120);
 press(k,held);if((k==='flip'||k==='release')&&(current.id==='9000'||keyFocus))home()
}
function hit(e){
 let r=canvas.getBoundingClientRect();
 ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera);
 let o=ray.intersectObject(current.root,true)[0]?.object;
 while(o){
   let d=o.userData;
   if(d.key)return d.key;
   if(d.panel&&d.panel[2])return 'edit';
   if(d.motion&&d.motion[0]==='swing')return null;
   if(d.motion)return d.motion[0]==='antenna'?'antenna':'flip';
   o=o.parent
 }
}
let ptr=new Map(),gesture=null;
function points(){
 const [u,v]=[...ptr.values()];return v?[(u.x+v.x)/2,(u.y+v.y)/2,Math.hypot(u.x-v.x,u.y-v.y)]:[u.x,u.y,0]
}
canvas.addEventListener('pointerdown',e=>{
 if(!current)return;e.preventDefault();wakeAudio();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
 ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});let [x,y,d]=points();
 let k=ptr.size===1?hit(e):null;
 gesture={x,y,d,k,t:performance.now(),rx,ry,rz,zoom,px,py,pan:e.shiftKey||e.button===2,drag:ptr.size>1};
 depress(current.keys[k]);if(k)canvas.style.cursor='pointer'
});
canvas.addEventListener('pointermove',e=>{
 if(!current||!gesture||!ptr.has(e.pointerId))return;
 ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});
 let [x,y,d]=points(),g=gesture,dx=x-g.x,dy=y-g.y;
 if(!g.drag&&Math.hypot(dx,dy)<7)return;
 g.drag=true;releaseKey();
 if(g.pan||g.d){
    if(g.d){zoom=g.zoom;zoomBy(d/g.d)}
    px=g.px+dx/canvas.clientHeight;py=g.py-dy/canvas.clientHeight
 }else if(g.k==='flip'&&['8110','8810'].includes(current.id)&&Math.abs(dy)>Math.abs(dx)){
    if(!g.slid&&Math.abs(dy)>19&&((dy>0)!==current.s.open)){flip(current);g.slid=true}
 }else if(!g.slid){ry=g.ry+dx*.012;rx=g.rx+dy*.012;rz=0}
 dirty=true
});
function endPointer(e){
 if(!ptr.has(e.pointerId))return;
 let g=gesture;ptr.delete(e.pointerId);releaseKey();gesture=null;canvas.style.cursor='';
 if(g&&!g.drag&&!g.pan&&e.type==='pointerup')push(g.k,performance.now()-g.t>=620)
}
for(let ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,endPointer);
canvas.oncontextmenu=e=>e.preventDefault();
canvas.addEventListener('wheel',e=>{e.preventDefault();zoomBy(Math.exp(-e.deltaY*.0014))},{passive:false});
window.addEventListener('keydown',e=>{
 if(!current||e.metaKey||e.altKey||e.ctrlKey||$('dialog[open]'))return;
 if(e.target.tagName==='BUTTON'&&['Enter',' '].includes(e.key))return;
 let n=current.id==='9000'&&current.s.open,k=e.key;
 if(n){
   if(k.length>1&&!['Backspace','Enter','Escape'].includes(k))return;
   e.preventDefault();wakeAudio();clickTone(k);depress(current.keys['type'+(k===' '?'Space':k.toUpperCase())]);releaseTimer=setTimeout(releaseKey,120);press(k);if(k==='Escape')home();return
 }
 let act=/^[0-9#*]$/.test(k)?k:({Enter:'send',Escape:'end',Backspace:'erase',Delete:'erase',' ':'flip',ArrowUp:'up',ArrowDown:'down'})[k];
 if(act){e.preventDefault();push(act,k==='Delete')}
});
document.addEventListener('pointerdown',wakeAudio);
$('#power').onclick=()=>push('power');$('#aerial').onclick=()=>push('antenna');
$('#open').onclick=()=>{push('flip');canvas.focus({preventScroll:true})};
$('#incoming').onclick=()=>{wakeAudio();incoming();home();canvas.focus({preventScroll:true})};
$('#focus').onclick=()=>{
 if(keyFocus){home();return}
 if(current.id==='9000'?current.s.open:!current.s.open)flip(current);
 keyFocus=true;rx=ry=rz=px=py=0;zoom=1;dirty=true;controls();canvas.focus({preventScroll:true})
};
$('#plus').onclick=()=>zoomBy(1.25);$('#minus').onclick=()=>zoomBy(.8);
$('#rear').onclick=()=>{ry+=PI;dirty=true};$('#reset').onclick=home;
$('#sound').onclick=()=>{muted=!muted;if(!muted){wakeAudio();tone(770)}controls()};
$('#language').onclick=()=>{zh=!zh;controls()};
$('#help').onclick=()=>{
 $('h2').textContent=tr('Handling guide','操作說明');
 $('#manual').textContent=tr(sets[selected][5],sets[selected][6])+'\n\n'+tr(
 'Use the nine-dot button for a close-up of the keypad. Drag to turn the phone. Pinch or scroll to zoom. Shift-drag or move two fingers together to pan. Use the circular arrow to reset.\n\nTap a key or type digits. Enter calls, Esc ends, Backspace erases and Delete clears. Space moves the cover. Hold C to clear the number.\n\nReceive call closes the phone first. Open it to answer, or use Answer. The 9000 keeps its call active when opened. Tap the Notes screen to type with your own keyboard. Save keeps the text on this device.\n\nThis is an offline simulation. No calls are placed.',
 '點選九宮格按鈕切換按鍵特寫。拖曳旋轉，雙指縮放或使用滾輪。按住 Shift 拖曳或雙指平移。按圓箭頭重設視角。\n\n按機身按鍵或用鍵盤打字。Enter 撥號，Esc 掛斷，Backspace 刪除一碼，Delete 或長按 C 清空。空白鍵開關機蓋。\n\n模擬來電時手機會先合上。開蓋或按「接聽」即可接通。9000 開蓋後仍會保持通話。點選記事本螢幕可用自己的鍵盤輸入，按 Save 儲存到此裝置。\n\n所有通話皆為離線模擬。');
 $('dialog').showModal()
};
function editNote(){
 const modal=$('#editor');
 $('#editTitle').textContent=tr('Notes','記事本');
 $('#editor [value=save]').textContent=tr('Save','儲存');
 $('#editor [value=cancel]').textContent=tr('Cancel','取消');
 $('#editor textarea').value=current.s.note;
 modal.returnValue='';modal.showModal();
}
$('#editor').onclose=()=>{
 if($('#editor').returnValue!=='save')return;
 current.s.desk=false;current.s.note=$('#editor textarea').value;note(current,'fnSave');display(current)
};
async function start(){
 for(let [i,[id,brand,model]] of sets.entries()){
    let b=document.createElement('button');b.innerHTML='<img alt=""><span><small>'+brand+'</small><b>'+model+'</b></span>';b.onclick=()=>choose(i);$('nav').appendChild(b)
 }
 const all=await Promise.all(sets.map(([k])=>unpack(k)));
 size(180,238,1);
 all.forEach((m,i)=>{
   initState(m,i);pivot.add(m.root);
   frame(m,m.id==='9000'?0:1,0,.14,-.39,-.15,1.03);
   document.querySelectorAll('nav img')[i].src=canvas.toDataURL();pivot.remove(m.root)
 });
 $('#wait').hidden=true;choose(1);resize();new ResizeObserver(resize).observe($('#plinth'));requestAnimationFrame(pump);setInterval(tick,140)
}
start().catch(e=>{console.error(e);$('#wait').textContent='Please use a current WebGL browser.'});
