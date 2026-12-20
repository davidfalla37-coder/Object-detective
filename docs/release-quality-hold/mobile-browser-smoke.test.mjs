// Source-only real-browser smoke tests; no APK, backend calls or deployment.
// Requires Playwright + Chromium (OD_CHROMIUM override). All requests intercepted.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const executable=process.env.OD_CHROMIUM||(fs.existsSync(chromium.executablePath())?chromium.executablePath():'/usr/lib/chromium/chromium');
let available=true;try{fs.accessSync(executable,fs.constants.X_OK)}catch{available=false}
const tiers=[['Free','OD_FREE',5],['Pro','OD_PRO',15],['iPhone web','OD_IOS',5]];
const fixture={engine_revision:'identity-v3',object:'Test cordless drill',category:'Power tool',purpose:'Drilling',brand:'Test Maker',manufacturer:'Test Maker',model:'Unknown',model_number:'Unknown',part_number:'Unknown',variant:'Unknown',exact_match_status:'not_confirmed',exact_match_confidence:0,confidence:.92,condition:'Used',condition_grade:'used',value_estimate:'£15–£30',value_reasoning:'Test fixture',explanation:'Mocked result for UI testing',compatibility:'Not verified',next_photo:'Show the label',is_vehicle_part:false,warning:'Mocked only',condition_evidence:'Used',case_file_summary:'Test fixture',identifying_clues:'Mocked',buyer_seller_check:'Verify',completeness_check:'Unknown',confidence_booster:'Label',age_era_estimate:'Unknown'};
for(const [tier,key,limit] of tiers)test(tier+' real mobile-size browser: capture, result, history, correction, barcode, clear and photo deletion',{timeout:60000,skip:available?false:'A Chromium browser executable is not installed; real-browser run pending.'},async()=>{
 const source=fs.readFileSync(process.env[key],'utf8');
 const browser=await chromium.launch({executablePath:executable,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 await context.addInitScript(()=>{localStorage.setItem('object-detective-guide-complete-v1','yes')});
 const page=await context.newPage();const errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.hostname==='od-test.local'&&url.pathname==='/')return route.fulfill({contentType:'text/html',body:source});
   if(url.pathname.includes('investigate-object')){requests.push('identity');return route.fulfill({json:fixture,headers:{'access-control-allow-origin':'*'}})}
   if(url.pathname.includes('lookup-barcode-preview')){
     const body=route.request().postDataJSON();requests.push('barcode-'+(body.mode||'main'));
     return route.fulfill({json:body.mode==='extras'?{code:body.code,price:null,image:null}:{found:true,code:body.code,product:{name:'19 Crimes Red Wine',brand:'19 Crimes',type:'Wine'},source:'Test fixture',sourceUrl:'https://example.test/test'},headers:{'access-control-allow-origin':'*'}});
   }
   // Do not permit live catalogue, analytics, AI or any other external requests.
   return route.fulfill({status:200,json:url.hostname==='api.openverse.org'?{results:[]}:{query:{pages:{}}},headers:{'access-control-allow-origin':'*'}});
 });
 await page.goto('https://od-test.local/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof window.odShowScreen==='function');
 await page.locator('#od-bottom-nav button[data-page="identify"]').click();
 const photo=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=600;canvas.height=600;const c=canvas.getContext('2d');
  for(let y=0;y<20;y++)for(let x=0;x<20;x++){c.fillStyle=(x+y)%2?'#b0a08a':'#584538';c.fillRect(x*30,y*30,30,30);}
  return canvas.toDataURL('image/png').split(',')[1];
 });
 await page.locator('#gallery-file').setInputFiles([{name:'bad.jpg',mimeType:'image/jpeg',buffer:Buffer.from('unreadable')},{name:'good.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')}]);
 await page.waitForFunction(n=>document.getElementById('photo-count').textContent.includes('1 of '+n),limit);
 assert.match(await page.locator('#error').textContent(),/could not be opened/);
 await page.locator('#identify').click();
 await page.waitForFunction(()=>document.getElementById('object').textContent.includes('Test cordless drill'));
 await page.waitForFunction(()=>!document.getElementById('result').classList.contains('hidden'));
 assert.equal(requests.filter(x=>x==='identity').length,1);
 assert.match(await page.locator('#confidence').textContent(),/92%/);
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('object-detective-history-v1')||'[]').length===1);
 await page.locator('.od-new-investigation').click();
 await page.waitForFunction(n=>document.getElementById('photo-count').textContent.includes('0 of '+n),limit);
 assert.ok(await page.locator('#result').evaluate(e=>e.classList.contains('hidden')));
 await page.locator('#od-bottom-nav button[data-page="history"]').click();
 await page.locator('.history-item').first().click();
 await page.waitForFunction(()=>!document.getElementById('result').classList.contains('hidden')&&document.getElementById('object').textContent.includes('Test cordless drill'));
 assert.match(await page.locator('#photo-count').textContent(),new RegExp('1 of '+limit));
 const feedback=page.locator('#feedback-no');
 // Expand actual enclosing result sections via their accessible disclosure control.
 for(const id of await feedback.evaluate(e=>{const ids=[];for(let p=e.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS'&&!p.open&&p.id)ids.unshift(p.id);return ids;})){
   await page.locator('[id="'+id+'"] > summary').click();
 }
 if(!await feedback.isVisible()){await page.evaluate(()=>{for(let p=document.getElementById('feedback-no').parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;});}
 await feedback.click();
 await page.locator('#correct-object').fill('Corrected game controller');
 await page.locator('#apply-correction').click();
 await page.waitForFunction(()=>document.getElementById('object').textContent.includes('Corrected game controller'));
 assert.equal(await page.locator('#confidence').textContent(),'Unknown');
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('object-detective-history-v1')||'[]').length),1);
 await page.locator('#od-bottom-nav button[data-page="tools"]').click();
 await page.locator('#manual-code').fill('9311220004343');
 await page.locator('#manual-code-submit').click();
 await page.waitForFunction(()=>document.getElementById('scanner-product-details').textContent.includes('19 Crimes Red Wine'));
 assert.ok(requests.includes('barcode-main'));
 await page.locator('#od-bottom-nav button[data-page="history"]').click();
 await page.locator('#clear-history').click();
 await page.waitForFunction(()=>document.getElementById('od-history-status').textContent.includes('photographs cleared'));
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('object-detective-history-v1')||'[]').length),0);
 const count=await page.evaluate(()=>new Promise((resolve,reject)=>{
   const r=indexedDB.open('object-detective-history-photos-v1',1);
   r.onsuccess=()=>{const db=r.result,q=db.transaction('photos','readonly').objectStore('photos').count();q.onsuccess=()=>{db.close();resolve(q.result)};q.onerror=()=>reject(q.error)};
   r.onerror=()=>reject(r.error);
 }));
 assert.equal(count,0);
 assert.deepEqual(errors,[]);
 await context.close();
 }finally{await browser.close()}
});
