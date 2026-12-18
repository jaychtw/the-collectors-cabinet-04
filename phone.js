'use strict';
const sets=[
 ['StarTAC','Motorola','StarTAC','1996','StarTAC MG2-4D11','A short flick opens the clamshell. Pull up the antenna, dial a number and press SND to call.','翻開上蓋，拉出天線。輸入號碼後按 SND 撥號。'],
 ['8110','Nokia','8110','1996','Curved slider','The curve brings the microphone closer to your mouth. Tap the keys to dial, or slide the cover open to answer a call.','滑蓋沿著機身弧線移動，讓麥克風更靠近嘴邊。按鍵撥號，或在來電時滑開接聽。'],
 ['T28','Ericsson','T28s','1999','Active flip','Press the release on the left edge. The spring opens the flip, leaving the tiny YES and NO keys within reach.','按下左側按鈕，彈簧會將翻蓋彈開，露出小巧的 YES 和 NO 按鍵。'],
 ['8810','Nokia','8810','1998','Chrome slider','A hidden antenna leaves a clean chrome silhouette. Slide the cover to uncover the number keys, then press the green handset.','內藏式天線保留了鍍鉻機身的俐落輪廓。滑開下蓋，輸入號碼後按綠色電話鍵。'],
 ['9000','Nokia','9000','1996','Communicator','Turn a pocket telephone into a writing desk. Open the case and type a note on the QWERTY keyboard.','翻開機身，口袋裡的電話就成了寫字桌。用 QWERTY 鍵盤記下想法。']
];
let zh=false,selected=1,current=null,muted=false,audioContext,toastTimer;
const tr=(a,b)=>zh?b:a;
function msg(s,ms=1500){clearTimeout(toastTimer);$('#toast').textContent=s;if(s)toastTimer=setTimeout(()=>$('#toast').textContent='',ms)}
function wakeAudio(){
 if(muted)return;
 try{audioContext??=new AudioContext();if(audioContext.state==='suspended')audioContext.resume()}catch{}
}
function tone(freq,dur=.08,level=.042,delay=0,type='sine'){
 if(!audioContext||muted||document.hidden)return;
 const a=audioContext,o=a.createOscillator(),g=a.createGain(),t=a.currentTime+delay;
 o.type=type;o.frequency.value=freq;o.connect(g);g.connect(a.destination);
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(level*(current?current.s.vol/3:1),t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 o.start(t);o.stop(t+dur+.01)
}
function clickTone(k){
 const i='123456789*0#'.indexOf(k);
 if(i>=0&&k.length===1){tone([697,770,852,941][Math.floor(i/3)],.17);tone([1209,1336,1477][i%3],.17)}
 tone(270+selected*45,.038,.04,0,'triangle');tone(135,.03,.02,.057)
}
function chime(){
 let pattern=[[880,880,1108,880],[1318,988,1108,831,988],[988,1480,988,1480],[1175,1568,1397,1175],[880,1175,1319,1760]][selected];
 pattern.forEach((v,j)=>tone(v,.15,.035,j*.14,'square'))
}
function timerText(n){return [Math.floor(n/60),n%60].map(x=>String(x).padStart(2,'0')).join(':')}
const glyphs={
 '0':'3e5149453e','1':'00427f4000','2':'4261514946','3':'2141454b31','4':'1814127f10','5':'2745454539','6':'3c4a494930','7':'0171090503','8':'3649494936','9':'064949291e',
 A:'7e1111117e',B:'7f49494936',C:'3e41414122',D:'7f4141221c',E:'7f49494941',F:'7f09090901',G:'3e4149497a',H:'7f0808087f',I:'00417f4100',J:'2040413f01',K:'7f08142241',L:'7f40404040',M:'7f020c027f',N:'7f0408107f',O:'3e4141413e',P:'7f09090906',Q:'3e4151215e',R:'7f09192946',S:'4649494931',T:'01017f0101',U:'3f4040403f',V:'1f2040201f',W:'3f4038403f',X:'6314081463',Y:'0708700807',Z:'6151494543',
 '*':'14083e0814','#':'147f147f14',':':'0036360000','.':'0060600000','-':'0808080808','+':'08083e0808','/':'2010080402','!':'00005f0000'
};
function typeLCD(c,str,x,y,scale=1,center=true){
 str=String(str).toUpperCase();x=Math.round(x-(center?(str.length*6-1)*scale/2:0));
 for(let ch of str){let g=glyphs[ch]||'';for(let i=0;i<5;i++){let bits=parseInt(g.slice(i*2,i*2+2),16);for(let j=0;j<7;j++)if(bits>>j&1)c.fillRect(x+i*scale,y+j*scale,scale,scale)}
 x+=6*scale}
}
function status(m){
 let s=m.s;
 if(!s.on)return ['','',''];
 if(s.mode==='boot')return [sets[m.index][1],'',''];
 if(s.mode==='ring')return ['INCOMING','JC STUDIO',m.id==='StarTAC'?'SND     END':'YES     NO'];
 if(s.mode==='talk')return [s.caller.slice(-10),timerText(Math.floor((Date.now()-s.time)/1000)),'CALL    END'];
 if(s.mode==='dial')return ['CALLING',s.digits.slice(-13),'        END'];
 if(s.menu)return ['MENU',['MISSED '+s.missed,'VOLUME '+s.vol,'JC STUDIO'][s.menu-1],'NEXT   BACK'];
 if(s.digits)return [s.digits.length>14?s.digits.slice(0,-14):'',s.digits.slice(-14),m.id=='StarTAC'?'SND     CLR':m.id==='T28'?'YES       C':'CALL  CLEAR'];
 if(s.missed)return ['MISSED CALL',String(s.missed),'       BACK'];
 if(m.id==='T28')return ['ERICSSON','T28s',''];
 if(m.id==='8810')return [new Date().toTimeString().slice(0,5),'NOKIA','MENU  NAMES'];
 return [m.id==='StarTAC'?'CELLULAR':'GSM',new Date().toTimeString().slice(0,5),m.id==='T28'?'YES      NO':m.id==='StarTAC'?'FCN     RCL':'MENU  MEMORY']
}
// A 320 x 100 drawing grid doubled to fit the inner LCD. Original line
// icons, with a direct transition into the existing notebook simulation.
function desktop(c,s){
 c.save();c.scale(2,2);
 const ink='#24371e',paper='#b4c39c';
 c.strokeStyle=ink;c.fillStyle=ink;c.lineWidth=1.3;
 const box=(x,y,w,h)=>c.strokeRect(x,y,w,h);
 const line=(...p)=>{c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.stroke()};
 const txt=(str,x,y)=>{c.font='bold 8px monospace';c.fillText(str,x,y)};
 c.fillRect(3,3,254,11);c.fillStyle=paper;txt('NOKIA  9000  /  COMMUNICATOR',8,11);txt(new Date().toTimeString().slice(0,5),225,11);c.fillStyle=ink;
 let icons=[
 ()=>{box(3,11,15,9);line(1,8,1,4,6,2,15,2,20,4,20,8,16,8,15,5,6,5,5,8,1,8);box(9,13,4,4)},
 ()=>{box(1,4,19,14);line(1,4,10,12,20,4);line(1,18,8,10);line(20,18,13,10)},
 ()=>{box(2,2,17,17);line(5,6,16,6);line(5,11,16,11);line(5,15,13,15)},
 ()=>{box(1,7,20,9);box(5,2,12,5);box(5,12,12,8);line(8,15,14,15)},
 ()=>{box(2,6,18,13);box(6,3,8,3);line(2,11,20,11);box(9,10,3,3)},
 ()=>{box(3,1,14,19);box(6,5,4,4);line(6,12,14,12);line(6,15,12,15)},
 ()=>{line(2,3,2,20,17,20,17,14);line(2,3,12,3);line(6,16,7,12,17,2,20,5,10,15,6,16);line(15,4,18,7)},
 ()=>{box(1,4,19,16);line(1,8,20,8);line(5,2,5,6);line(16,2,16,6);txt(String(new Date().getDate()),6,17)},
 ()=>{box(2,3,17,16);line(6,6,6,16);line(10,6,10,16);line(15,6,15,16);line(4,13,8,13);line(8,9,12,9);line(13,11,17,11)},
 ()=>{line(4,7,5,4,8,2,14,2,17,5,17,8,11,13,11,15);box(10,18,2,2)}
 ];
 ['Phone','Mail','SMS','Fax','Files','Contacts','Notes','Calendar','System','Help'].forEach((label,i)=>{
 c.save();c.translate(4+i%5*51,17+Math.floor(i/5)*40);
 if(i===6)box(0,0,47,37);
 c.translate(13,3);icons[i]();txt(label,10-label.length*2.4,30);c.restore()
 });
 ['Notes','New','Help','Close'].forEach((name,i)=>{box(264,3+24*i,53,20);txt(name,275,16+i*24)});
 c.restore()
}
function display(m){
 let s=m.s,lines=status(m),on=s.on,bright=Date.now()<s.glow||s.mode==='ring';
 for(let {c,t,inside} of m.panels){
  let w=c.canvas.width,h=c.canvas.height;c.fillStyle=on&&bright?['#adc293','#b1bc7d','#a7be89','#c5d58a','#abb792'][m.index]:'#919982';c.fillRect(0,0,w,h);
  c.fillStyle='#1a2b1e';
  if(inside&&on&&s.desk){desktop(c,s)}else if(inside&&on){
    c.font='bold 20px monospace';c.fillRect(0,0,530,27);c.fillStyle='#c1d39f';c.fillText(' NOTES     /     Personal',5,20);
    c.fillStyle='#1a2b1e';c.font='20px monospace';
    let all=(s.note+'_').split('\n').flatMap(l=>l.match(/.{1,42}/g)||['']);
    all.slice(-7).forEach((v,i)=>c.fillText(v,8,50+23*i));
    ['Save','New','Delete','Close'].forEach((v,i)=>{c.strokeStyle='#243522';c.strokeRect(535,5+49*i,101,41);c.fillText(v,545,32+49*i)})
  }else if(on){
    if(s.mode!=='boot'){
      for(let i=0;i<4;i++)c.fillRect(2+2*i,8-i*2,1,2+i*2);
      c.fillRect(w-12,3,9,6);c.fillRect(w-3,5,1,2);
    }
    typeLCD(c,lines[0],w/2,3);
    c.save();
    const tall=h>36&&lines[1].length>7&&s.mode==='idle'&&s.digits&&!s.menu;
    if(tall)c.scale(1,2);
    typeLCD(c,lines[1],w/2,tall?9:h==36?13:18,lines[1].length<=7?(h===36?1:2):1);
    c.restore();
    typeLCD(c,lines[2],w/2,h-10)
  }
  t.needsUpdate=true
 }
 if(m===current){canvas.setAttribute('aria-label',sets[selected][1]+' '+sets[selected][2]+' · '+(on?(m.id==='9000'&&s.open?(s.desk?'Communicator · Notes':s.note):lines.join(' ')):'Off'));dirty=true}
}
function initState(m,i){
 m.index=i;m.s={on:true,mode:'idle',digits:'',missed:0,menu:0,vol:3,open:i!==4,aerial:false,desk:i===4,glow:Date.now()+18000,note:''};
 if(i===4)try{m.s.note=localStorage.getItem('cabinet.iv.note')||''}catch{}
 display(m)
}
function hang(m,miss=false){
 let s=m.s;if(miss)s.missed++;
 Object.assign(s,{mode:'idle',digits:'',menu:0,answer:0,time:0});display(m)
}
function connect(m){
 let s=m.s;Object.assign(s,{mode:'talk',time:Date.now(),answer:0,caller:s.digits.slice(-15)||'JC STUDIO'});tone(580,.12);display(m)
}
function call(m){
 let s=m.s;
 if(s.mode==='ring'){if(!s.open&&m.id!=='9000')flip(m);connect(m)}
 else if(s.digits&&s.mode==='idle'){s.mode='dial';s.time=Date.now();tone(425,.9,.05);s.menu=0}
 else if(!s.digits&&s.mode==='idle'){s.digits='0900000000';s.menu=0}
}
function power(m){
 let s=m.s;hang(m);s.on=!s.on;s.glow=Date.now()+12000;
 if(s.on){s.mode='boot';s.time=Date.now();[494,659,880].forEach((v,i)=>tone(v,.28,.05,i*.12))}else tone(260,.36);
 display(m);controls()
}
function flip(m){
 let s=m.s;if(keyFocus)home();s.open=!s.open;if(m.id==='9000'&&s.open)s.desk=true;s.glow=Date.now()+10000;
 if(m.id!=='9000'){
  if(!s.open){s.menu=0;if(['dial','talk','ring'].includes(s.mode))hang(m)}
  else if(s.mode==='ring'){if(m.id==='8110')s.answer=Date.now()+1000;else connect(m)}
 }
 tone(180,.086,.09,0,'triangle');tone(360,.046,.045,.21,'triangle');display(m);controls()
}
function incoming(){
 let m=current,s=m.s;if(!s.on||s.mode==='boot')return;
 if(s.mode==='ring'){if(!s.open&&m.id!=='9000')flip(m);connect(m)}
 else if(s.mode!=='idle'){hang(m)}
 else{
   if(s.open)flip(m);
   Object.assign(s,{mode:'ring',time:Date.now(),digits:'',menu:0,ringAt:0,answer:0});
   msg(tr('Incoming call · JC Studio','來電 · JC Studio'))
 }
 display(m);controls()
}
function note(m,k){
 let s=m.s,k2=k.replace(/^type/,'');
 if(k==='typeHelp'||(s.desk&&k==='fnDel')){$('#help').click();return}
 if(s.desk&&(k==='fnSave'||k==='typeNotes'||k2==='Enter'||k2==='↵')){s.desk=false;controls();return}
 if(k==='typeNotes'){s.desk=false;controls();return}
 if(k2==='Escape'||k2==='Esc'||k==='fnEsc'){flip(m);return}
 if(['typeTel','typeFax','typeSMS','typeInternet','typeContacts','typeCalendar','typeSystem'].includes(k)){
    s.desk=true;controls();msg(tr('Notes is available in this exhibit','此展示提供記事本功能'));return
 }
 if(s.desk){s.desk=false;controls()}
 if(k==='fnSave'){try{localStorage.setItem('cabinet.iv.note',s.note);msg(tr('Saved on this device','已儲存在此裝置'))}catch{msg(tr('Storage unavailable','無法儲存'))}}
 else if(k==='fnNew'){s.note=''}
 else if(k==='fnDel'||k2==='Del'||k2==='Backspace')s.note=s.note.slice(0,-1);
 else if(k==='fnEsc'||k2==='Esc'||k2==='Escape')flip(m);
 else if(k2==='Shift'||k2==='Caps')s.caps=!s.caps;
 else if(k2==='Space')s.note+=' ';
 else if(k2==='↵'||k2==='Enter')s.note+='\n';
 else if(k2.length===1&&!['←','↓','↑','→'].includes(k2))s.note+=s.caps?k2.toUpperCase():k.startsWith('type')?k2.toLowerCase():k2;
 else msg(tr('Notes · type on the keys below','記事本 · 使用下方鍵盤輸入'));
 s.note=s.note.slice(0,1200)
}
function press(k,held=false){
 let m=current,s=m.s;
 if(k==='edit'&&s.on){editNote();return}
 if(k==='power'||(k==='end'&&held&&m.id==='T28')){power(m);return}
 if(k==='release'||k==='flip'){flip(m);return}
 if(k==='antenna'){s.aerial=!s.aerial;controls();tone(330,.06);dirty=true;return}
 if(!s.on||s.mode==='boot')return;
 s.glow=Date.now()+10000;
 if(m.id==='9000'&&s.open){note(m,k);if(!s.open)home();display(m);return}
 if(k.startsWith('vol')){
   s.vol=Math.max(0,Math.min(5,s.vol+(k==='vol+'?1:-1)));msg(tr('Volume ','音量 ')+s.vol)
 }else if(k==='end'||k==='quick'||(k==='clear'&&s.mode!=='idle')){hang(m);s.missed=0}
 else if(k==='send'||(k==='menu'&&s.digits&&m.id!=='StarTAC'))call(m);
 else if(k==='store'&&s.mode==='idle'){if(s.digits){s.stored=s.digits;msg(tr('Number stored','已記下號碼'))}else msg(tr('Enter a number first','請先輸入號碼'))}
 else if(k==='recall'&&s.mode==='idle'){s.menu=0;s.digits=s.stored||'';if(!s.digits)msg(tr('Memory empty','尚未儲存號碼'))}
 else if(k==='clear'||k==='erase'){
    if(s.menu)s.menu=0;else if(s.digits)s.digits=held?'':s.digits.slice(0,-1);else if(s.missed)s.missed=0;else if(k==='clear'&&['8110','8810','9000'].includes(m.id))s.menu=3
 }else if(k==='menu'||k==='down'||k==='up'||k==='abc'||k==='MR'||k==='M+'){
    if(s.mode==='idle')s.menu=k==='up'?(s.menu+1)%3+1:s.menu%3+1
 }else if(/^[0-9*#]$/.test(k)&&s.mode==='idle'){
    if(!s.open&&m.id!=='9000')flip(m);
    s.menu=0;s.missed=0;if(s.digits.length<20)s.digits+=k;
 }
 display(m);controls()
}
function tick(){
 if(!current)return;
 let m=current,s=m.s,now=Date.now(),dt=now-s.time;
 if(s.mode==='ring'){
   if(s.answer&&now>=s.answer)connect(m);
   else if(dt>18000){hang(m,true);if(!s.open&&m.id==='StarTAC')msg(tr('Missed call','未接來電'))}
   else if(s.ringAt<now){if(s.vol)chime();s.ringAt=now+2000}
 }else if(s.mode==='dial'&&dt>2300)connect(m);
 else if(s.mode==='boot'&&dt>1100)s.mode='idle';
 let tag=[s.mode,now<s.glow,s.mode==='talk'?Math.floor(dt/1000):Math.floor(now/60000)].join(':');
 if(s.tag!==tag){s.tag=tag;display(m);controls()}
}
