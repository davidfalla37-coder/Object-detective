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
if(!available&&process.env.OD_REQUIRE_BROWSER==='1')throw new Error('Required test browser is unavailable');
const tiers=[['Free','OD_FREE',5],['Pro','OD_PRO',15],['iPhone web','OD_IOS',5]];
const fixture={engine_revision:'identity-v3',object:'Test cordless drill',category:'Power tool',purpose:'Drilling',brand:'Test Maker',manufacturer:'Test Maker',model:'Unknown',model_number:'Unknown',part_number:'Unknown',variant:'Unknown',exact_match_status:'not_confirmed',exact_match_confidence:0,confidence:.92,condition:'Used',condition_grade:'used',value_estimate:'£15–£30',value_reasoning:'Test fixture',explanation:'Mocked result for UI testing',compatibility:'Not verified',next_photo:'Show the label',is_vehicle_part:false,warning:'Mocked only',condition_evidence:'Visible scratches and scuffs',case_file_summary:'Test fixture',identifying_clues:'Mocked',buyer_seller_check:'Verify',completeness_check:'Unknown',confidence_booster:'Label',age_era_estimate:'Unknown'};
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
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'*'}});
   if(url.hostname==='od-test.local'&&url.pathname==='/')return route.fulfill({contentType:'text/html',body:source});
   if(url.pathname.includes('investigate-object')){const body=route.request().postDataJSON();assert.ok(body.images.length>=1);assert.ok(Array.isArray(body.extractedEvidence));assert.ok(!('detailImages' in body),'Unused OCR image crops must never be uploaded');requests.push('identity');return route.fulfill({json:fixture,headers:{'access-control-allow-origin':'*'}})}
   if(url.pathname.includes('lookup-barcode-preview')){
     const body=route.request().postDataJSON();requests.push('barcode-'+(body.mode||'main'));
     let product;
     if(body.mode==='extras')product={code:body.code,price:null,image:null};
     else if(body.code==='5391513952746')product={found:true,code:body.code,product:{name:'Dioralyte Blackcurrant',brand:'Dioralyte',type:'Oral electrolyte powder',quantity:'6 sachets'},source:'Savers (reviewed exact barcode)',sourceUrl:'https://www.savers.co.uk/test',corroboratingSources:[{name:'Dermacia Pharmacy',url:'https://www.dermaciapharmacy.co.uk/test'}],disclaimer:'Product identification only. Check the packaging and patient leaflet.'};
     else if(body.code==='4006381333931')product={found:false,code:body.code,message:'No verified product match was returned. Try photographing the packaging and barcode.'};
     else product={found:true,code:body.code,product:{name:'19 Crimes Red Wine',brand:'19 Crimes',type:'Wine'},source:'Test fixture',sourceUrl:'https://example.test/test'};
     return route.fulfill({json:product,headers:{'access-control-allow-origin':'*'}});
   }
   if(url.hostname==='upload.wikimedia.org')return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a3ioAAAAASUVORK5CYII=','base64')});
   if(url.hostname==='commons.wikimedia.org')return route.fulfill({json:{query:{pages:{1:{title:'File:Test Maker cordless drill.png',imageinfo:[{url:'https://upload.wikimedia.org/od-test.png',thumburl:'https://upload.wikimedia.org/od-test.png',extmetadata:{Artist:{value:'Synthetic browser test'},LicenseShortName:{value:'CC BY 4.0'}}}]}}}},headers:{'access-control-allow-origin':'*'}});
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
 assert.match(await page.locator('#condition_badge').textContent(),/Visible signs of wear/);
 for(const width of [320,360,390,430]){
   await page.setViewportSize({width,height:844});
   const geometry=await page.locator('#condition_badge').evaluate(e=>{const b=e.getBoundingClientRect(),row=e.closest('.row').getBoundingClientRect();return{left:b.left,right:b.right,rowLeft:row.left,rowRight:row.right,viewport:innerWidth}});
   assert.ok(geometry.left>=geometry.rowLeft-1&&geometry.right<=geometry.rowRight+1&&geometry.right<=geometry.viewport+1,JSON.stringify({width,geometry}));
 }
 await page.setViewportSize({width:390,height:844});
 await page.waitForFunction(()=>{const e=document.getElementById('visual-reference-image');return e.style.display!=='none'&&e.naturalWidth>0});
 assert.ok(await page.locator('#visual-user-photo').isVisible());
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
 await page.locator('#manual-code').fill('5391513952746');
 await page.locator('#manual-code-submit').click();
 await page.waitForFunction(()=>document.getElementById('scanner-product-details').textContent.includes('Dioralyte Blackcurrant'));
 const details=page.locator('#scanner-product-details');
 assert.match(await details.textContent(),/6 sachets/);
 assert.match(await details.textContent(),/Product identification only/);
 assert.match(await details.textContent(),/Also verified at: Dermacia Pharmacy/);
 assert.equal(await page.locator('#scanner-photo-fallback').isVisible(),false);
 await page.locator('#manual-code').fill('4006381333931');
 await page.locator('#manual-code-submit').click();
 await page.waitForFunction(()=>document.getElementById('scanner-product-details').textContent.includes('No verified product match'));
 assert.equal(await page.locator('#scanner-photo-fallback').isVisible(),true);
 assert.ok(await page.evaluate(()=>document.getElementById('scanner-photo-fallback').getBoundingClientRect().top<document.getElementById('scanner-product-details').getBoundingClientRect().top));
 assert.match(await details.getByText('Search this exact barcode online (unverified results)').getAttribute('href'),/4006381333931/);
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
