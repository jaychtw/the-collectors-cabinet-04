// Run with Playwright and Chromium from the project root.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const shell=process.env.USE_SPARTICUZ?require('@sparticuz/chromium'):null;
 const browser=await chromium.launch(shell?{executablePath:await shell.executablePath(),args:shell.args.filter(x=>!['--single-process','--in-process-gpu'].includes(x))}:{});
 try{
 const page=await browser.newPage({viewport:{width:1200,height:790},hasTouch:true,reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto(pathToFileURL(path.resolve(process.argv[2]||'index.html')).href);
 await page.waitForFunction(()=>document.querySelector('#wait').hidden);
 const pause=()=>page.waitForFunction(()=>!dirty&&f===+current.s.open&&a===+current.s.aerial);
 const state=()=>page.evaluate(()=>current.s);
 async function tap(k){
    await pause();
    const result=await page.evaluate(k=>{
     const obj=current.keys[k],v=obj.localToWorld(new THREE.Vector3(0,0,.55)).project(camera),r=canvas.getBoundingClientRect(),x=r.x+r.width*(1+v.x)/2,y=r.y+r.height*(1-v.y)/2;
     return {x,y,id:hit({clientX:x,clientY:y}),top:document.elementFromPoint(x,y)?.tagName}
    },k);
    assert.equal(result.id,k,JSON.stringify(result)+k);assert.equal(result.top,'CANVAS');await page.touchscreen.tap(result.x,result.y)
 }
 for(const i of [1,0,2,3,4]){
   await page.locator('nav button').nth(i).click();await pause();
   let id=await page.evaluate(()=>current.id);console.log('Testing',id);
   if(id==='StarTAC'||id==='8110'){
     for(const closed of [true,false]){
       await page.click('#open');await pause();
       const report=await page.evaluate(closed=>{
         const r=canvas.getBoundingClientRect();
         const keys=Object.keys(current.keys).filter(k=>!k.startsWith('vol')&&!(current.id==='8110'&&k==='power'));
         const missed=keys.filter(k=>{
           const v=current.keys[k].localToWorld(new THREE.Vector3(0,0,.55)).project(camera);
           const target=hit({clientX:r.x+r.width*(1+v.x)/2,clientY:r.y+r.height*(1-v.y)/2});
           return target!==(closed?'flip':k);
         });
         return {count:keys.length,missed};
       },closed);
       assert.deepEqual(report,{count:id==='StarTAC'?19:20,missed:[]},id+(closed?' closed':' open'));
     }
   }
   let checks=await page.evaluate(()=>Array.from('123456789*0#',k=>{
     const obj=current.keys[k],v=obj.localToWorld(new THREE.Vector3(0,0,.55)).project(camera),r=canvas.getBoundingClientRect();
     return hit({clientX:r.x+r.width*(1+v.x)/2,clientY:r.y+r.height*(1-v.y)/2})
   }).join(''));assert.equal(checks,'123456789*0#');
   await tap('8');await tap('1');assert.equal((await state()).digits,'81');
   await tap('clear');assert.equal((await state()).digits,'8');
   await page.keyboard.type('110');assert.equal((await state()).digits,'8110');
   if(i===0){
     await tap('store');await page.keyboard.press('Delete');assert.equal((await state()).digits,'');
     await tap('recall');assert.equal((await state()).digits,'8110');
   }
   await tap('send');assert.equal((await state()).mode,'dial');
   if(i===1){await page.waitForFunction(()=>current.s.mode==='talk');await tap('end')}
   else await page.keyboard.press('Escape');
   assert.equal((await state()).mode,'idle');
   await page.click('#incoming');await pause();assert.equal((await state()).mode,'ring');
   await page.click(i===4?'#incoming':'#open');
   if(i===1){assert.equal((await state()).mode,'ring');await page.waitForFunction(()=>current.s.mode==='talk')}
   assert.equal((await state()).mode,'talk');
   await page.click('#open');await pause();
   if(i===4){
    assert.equal((await state()).mode,'talk');await page.click('#incoming');
    assert.equal((await state()).desk,true);await tap('typeJ');assert.equal((await state()).desk,false);await tap('typeC');await page.keyboard.type(' 1996');assert.equal((await state()).note,'jc 1996');
    await tap('fnSave');assert.equal(await page.evaluate(()=>localStorage.getItem('cabinet.iv.note')),'jc 1996');
    await tap('fnEsc');await pause();
   }else{assert.equal((await state()).mode,'idle');await page.click('#open')}
   if(i===0){await page.click('#aerial');await pause();assert.equal((await state()).aerial,true)}
   await page.click('#power');assert.equal((await state()).on,false);
   await page.click('#power');await page.waitForFunction(()=>current.s.mode==='idle');
 }
 await page.click('#language');assert.equal(await page.locator('html').getAttribute('lang'),'zh-Hant');
 await page.setViewportSize({width:390,height:844});await page.locator('nav button').nth(1).click();await pause();
 await page.click('#focus');await tap('0');await tap('#');assert.equal((await state()).digits,'0#');
 await page.locator('nav button').nth(4).click();await page.click('#open');await pause();await tap('typeA');await tap('typeP');
 const screenPoint=await page.evaluate(()=>{
  const v=current.panels.find(p=>p.inside).plane.localToWorld(new THREE.Vector3()).project(camera);
  const r=canvas.getBoundingClientRect();return [r.x+r.width*(1+v.x)/2,r.y+r.height*(1-v.y)/2]
 });
 await page.touchscreen.tap(...screenPoint);await page.fill('#editor textarea','Taipei 1996');await page.click('#editor [value=save]');
 await page.waitForFunction(()=>current.s.note==='Taipei 1996',null,{timeout:2500});
 await page.click('#help');await page.click('#dismiss');await page.click('#sound');assert.equal(await page.evaluate(()=>muted),true);
 assert.deepEqual(errors,[]);console.log('Passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
