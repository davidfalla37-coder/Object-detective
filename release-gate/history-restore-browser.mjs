import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const manifest=JSON.parse(fs.readFileSync(new URL('./qa-thumbnails/manifest.json',import.meta.url),'utf8'));
const recorded=JSON.parse(fs.readFileSync(new URL('./fresh-real-20261226.json',import.meta.url),'utf8'));
function photo(key,id){
 const bytes=fs.readFileSync(new URL('./qa-thumbnails/'+key+'-input.jpg',import.meta.url));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest[key+'-input'].thumbnail_sha256);
 // Previously recorded identity, deliberately disputed in this *test* so
 // the history screen requires no network reference lookup or live AI call.
 const data={...recorded.find(x=>x.key===key).data,identity_model_disputed:true};
 return {id,date:'2026-12-26T20:00:00Z',thumbnail:'data:image/jpeg;base64,'+bytes.toString('base64'),data,photo_count:1};
}
const profiles=[['Free','app/src/main/assets/index-2.html',5],['Pro','editions/pro/app/src/main/assets/index-2.html',15],['iPhone web','editions/ios/index.html',5]];
const rows=[photo('meter',1001),photo('derailleur',1002),photo('sewing',1003)];
const browser=await chromium.launch({executablePath:process.env.OD_CHROMIUM||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
let passed=0;
try{
 for(let i=0;i<profiles.length;i++){
  const [edition,path,limit]=profiles[i],normal=rows[i],stalled=rows[(i+1)%rows.length],source=fs.readFileSync(path,'utf8');
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try{
   await ctx.addInitScript(()=>localStorage.setItem('object-detective-guide-complete-v1','yes'));
   const page=await ctx.newPage();let posts=0;
   await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.hostname==='od-history-test.local'&&url.pathname==='/')return route.fulfill({contentType:'text/html',body:source});
    if(route.request().method()==='POST')posts++;
    return route.abort();
   });
   await page.goto('https://od-history-test.local/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>typeof window.odShowScreen==='function');
   // Seed the actual same-origin storage format, then reload the application.
   await page.evaluate(async entries=>{
    if(!writeHistory(entries))throw Error('Could not seed fixture History');
    const db=await openHistoryPhotosDb();
    await new Promise((resolve,reject)=>{
     const tx=db.transaction('photos','readwrite'),store=tx.objectStore('photos');
     for(const entry of entries){
      const raw=atob(entry.thumbnail.split(',')[1]);
      const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
      store.put({id:entry.id,photos:[{blob:new Blob([bytes],{type:'image/jpeg'}),name:'fixture-'+entry.id+'.jpg',type:'image/jpeg'}]});
     }
     tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
    });
   },[normal,stalled]);
   await page.reload({waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>typeof window.odShowScreen==='function');
   const history=()=>page.locator('#od-bottom-nav button[data-page="history"]').click();
   const open=async row=>{
    await history();
    await page.locator('.history-item').filter({hasText:row.data.object}).click();
    await page.waitForFunction(id=>currentFeedbackData?.history_item_id===id&&!document.getElementById('result').classList.contains('hidden'),row.id,{timeout:10000});
   };
   await open(normal);
   assert.match(await page.locator('#photo-count').textContent(),new RegExp('1 of '+limit));
   assert.equal(await page.evaluate(()=>selectedFiles.length),1);
   assert.equal(await page.evaluate(()=>restoredHistorySelection.id),normal.id);
   await page.waitForFunction(()=>document.getElementById('preview').naturalWidth>0&&document.getElementById('visual-user-photo').naturalWidth>0);
   assert.equal(await page.locator('#identify').isEnabled(),true);
   assert.equal(await page.evaluate(()=>readHistory().length),2);
   await page.locator('#clear').click();
   assert.equal(await page.evaluate(()=>selectedFiles.length),0);
   assert.equal(await page.evaluate(()=>readHistory().length),2);
   console.log('HISTORY_BROWSER_PASS',edition,'restored saved result and decoded original, clear retains History');passed++;

   // Reproduce a never-settling save of an otherwise valid row. Real page
   // timer must open the saved result/thumbnail without selecting old photos.
   await page.evaluate(id=>pendingHistoryPhotos.set(id,new Promise(resolve=>{window.odQaReleaseHistory=resolve})),stalled.id);
   await open(stalled);
   assert.equal(await page.evaluate(()=>selectedFiles.length),0);
   assert.equal(await page.locator('#identify').isEnabled(),false);
   assert.match(await page.locator('#photo-tip').textContent(),/Reopen.*try again/);
   await page.waitForFunction(()=>document.getElementById('preview').naturalWidth>0&&document.getElementById('visual-user-photo').naturalWidth>0);
   assert.match(await page.locator('#visual-user-photo').getAttribute('alt'),/thumbnail/i);
   await page.evaluate(()=>window.odQaReleaseHistory());
   await page.waitForTimeout(100);
   assert.equal(await page.evaluate(()=>selectedFiles.length),0);
   assert.equal(await page.evaluate(()=>currentFeedbackData.history_item_id),stalled.id);
   assert.equal(await page.evaluate(()=>readHistory().length),2);
   assert.equal(posts,0);
   console.log('HISTORY_BROWSER_PASS',edition,'stalled photos fall back to saved result/thumbnail; no late restore or AI request');passed++;
  }finally{await ctx.close()}
 }
}finally{await browser.close()}
assert.equal(passed,6);
console.log('HISTORY_BROWSER_SUMMARY 6/6 actual browser storage and fallback checks, no AI calls.');
