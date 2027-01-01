import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const paths=['app/src/main/assets/index-2.html','editions/pro/app/src/main/assets/index-2.html','editions/ios/index.html'];
const fixtures='release-gate/fresh-component-inputs/';
const data=JSON.parse(fs.readFileSync(fixtures+'drill20.json','utf8'));
const photos=['bike105','drill20'].map(id=>({name:id+'.jpg',mimeType:'image/jpeg',buffer:fs.readFileSync(fixtures+id+'.jpg')}));
const browser=await chromium.launch({channel:'chrome'});
try{
 for(const path of paths){
   const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true});
   page.setDefaultTimeout(6000);
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url()==='https://test.invalid/'?r.fulfill({contentType:'text/html',body:fs.readFileSync(path,'utf8')}):r.abort());
   await page.addInitScript(()=>localStorage.setItem('object-detective-guide-complete-v1','yes'));
   await page.goto('https://test.invalid/');
   await page.locator('#od-bottom-nav button[data-page="identify"]').click();
   await page.locator('#gallery-file').setInputFiles(photos);
   await page.waitForFunction(()=>selectedFiles.length===2&&!identify.disabled);
   const saved=await page.evaluate(async d=>{
     await saveInvestigation({...d,object:'Saved watch',owner_condition:'used'});
     return readHistory()[0].id;
   },data);
   await page.reload();
   await page.evaluate(async ({saved,d})=>{
     window.posts=[];
     odAiFetch=async(url,init)=>{
       posts.push(JSON.parse(init.body).photoCount);
       return {ok:true,json:async()=>({...d,engine_revision:'identity-v3',object:'Fresh check'})};
     };
     searchReferenceCatalogue=async()=>({});
     await openSavedInvestigation(readHistory().find(x=>x.id===saved));
     const key=await fingerprintFiles(selectedFiles);
     if(!key)throw Error('No key');
     localStorage.setItem(CONFIRMED_RESULTS_KEY,JSON.stringify({[key]:{...d,engine_revision:'identity-v3',photo_set_key:key}}));
   },{saved,d:data});
   const run=page.locator('#od-investigate-again');
   await run.click();
   await page.waitForFunction(()=>posts.length===1&&!activeInvestigation);
   assert.deepEqual(await page.evaluate(()=>[...posts,currentFeedbackData.owner_condition,Object.keys(readConfirmedResults()).length]),[2,'used',1]);
   await page.evaluate(async id=>{
     await deleteHistoryPhotos(id);
     await openSavedInvestigation(readHistory().find(x=>x.id===id));
   },saved);
   await page.locator('#od-history-retry').click();
   assert.deepEqual(await page.evaluate(()=>[posts.length,selectedFiles.length]),[1,0]);
   await page.getByRole('button',{name:'Investigate using saved preview'}).click();
   await page.waitForFunction(()=>posts.length===2&&!activeInvestigation);
   assert.deepEqual(await page.evaluate(id=>[...posts,selectedFiles[0].name,readHistory().find(x=>x.id===id).data.object],saved),[2,1,'saved-preview.jpg','Saved watch']);
   await page.evaluate(async id=>{
     writeHistory(readHistory().map(x=>x.id===id?{...x,thumbnail:''}:x));
     await openSavedInvestigation(readHistory().find(x=>x.id===id));
   },saved);
   await run.click();
   assert.equal(await page.locator('#od-retry-options button').count(),2);
   assert.equal(await page.evaluate(()=>posts.length),2);
   await page.locator('.od-new-investigation').first().click();
   assert.equal(await page.locator('#od-history-retry').isVisible(),false);
   assert.equal(await page.evaluate(()=>selectedFiles.length),0);
   assert.deepEqual(errors,[]);
   console.log('RETRY PASS',path,'two saved angles, cache bypass, thumbnail consent, empty history photo, clean reset');
   await page.close();
 }
}finally{await browser.close()}
