import fs from 'node:fs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const cases=JSON.parse(fs.readFileSync('release-gate/fresh-tools-20261231.json'));
const browser=await chromium.launch({channel:'chrome'});
let failures=0;
try {
for(const c of cases)for(const item of cases){
 const jpg=fs.readFileSync('release-gate/fresh-component-inputs/'+item.id+'.jpg');
 const answer=JSON.parse(fs.readFileSync('release-gate/fresh-component-inputs/'+item.id+'.json'));
 const timings=[];
 let baseline;
 for(const folder of (process.env.COMPARE_BASELINE==='yes'?['before/','']:[''])){
 const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true});
 page.setDefaultTimeout(3500);
 try{
 const html=fs.readFileSync(folder+c.path,'utf8');
 await page.route('**/*',route=>route.request().url()==='https://test.invalid/'?route.fulfill({contentType:'text/html',body:html}):route.abort());
 await page.addInitScript(()=>localStorage.setItem('object-detective-guide-complete-v1','yes'));
 await page.goto('https://test.invalid/');
 await page.locator('#od-bottom-nav button[data-page="identify"]').click();
 await page.locator('#gallery-file').setInputFiles({name:'photo.jpg',mimeType:'image/jpeg',buffer:jpg});
 await page.waitForFunction(()=>selectedFiles.length===1&&!identify.disabled);
 const prep=await page.evaluate(async()=>{
   const outputs=[];
   for(const native of [false,true]){
    window.AndroidOcr=native?{extractText(){}}:undefined;
    const times=[];
    let result;
    for(let i=0;i<4;i++){
     const start=performance.now();
     result=await preparePhotoEvidence(selectedFiles,1800,new AbortController().signal);
     if(i)times.push(performance.now()-start);
    }
    const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x))))).join('-');
    outputs.push({ms:Math.round(times.sort((a,b)=>a-b)[1]),upload:await hash(result.images),labels:await hash(result.ocrInputs),count:result.ocrInputs.length});
   }
   delete window.AndroidOcr;
   return outputs;
 });
 if(folder)baseline=prep;
 else{
  assert.equal(prep[0].upload,prep[1].upload);assert.equal(prep[1].count,2);assert.equal(prep[0].count,0);
  if(baseline)for(const i of [0,1])assert.equal(prep[i].upload,baseline[i].upload,'changed upload');
  if(baseline)assert.equal(prep[1].labels,baseline[1].labels,'changed OCR');
 }
 await page.evaluate(d=>{window.fetch=()=>new Promise(()=>{});window.startRef=performance.now();render(d,false)},answer);
 await page.waitForFunction(()=>['visual-user-photo','visual-reference-image'].every(id=>{const im=document.getElementById(id);return im.naturalWidth>0&&im.offsetWidth>0}),null,{timeout:1800});
 const pair=await page.evaluate(()=>{
  const [a,b]=['visual-user-photo','visual-reference-image'].map(id=>document.getElementById(id));
  const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();
  return {ms:Math.round(performance.now()-startRef),adjacent:a.src!==b.src&&x.right<=y.left&&Math.min(x.bottom,y.bottom)>Math.max(x.top,y.top),note:document.getElementById('visual-reference-note').textContent.slice(0,145)};
 });
 timings.push([prep[0].ms,prep[1].ms,pair.ms]);
 assert.ok(pair.adjacent);
 if(!folder)assert.ok(pair.ms<300,'local photo took '+pair.ms+'ms');
 if(!folder){
  assert.match(pair.note,/Same object type only/);
  assert.match(pair.note,new RegExp(({drill20:'DCD985L2',meter87:'Fluke 17B',bike105:'Shimano Deore'})[item.id]));
  for(const id of ['visual-user-photo','visual-reference-image']){
   await page.locator('#'+id).click();
   await page.waitForFunction(id=>document.querySelector('#od-zoom-photo').naturalWidth>0&&document.querySelector('#od-zoom-photo').src===document.getElementById(id).src,id);
   await page.locator('#od-zoom-in').click();
   assert.ok(parseInt(await page.locator('#od-zoom-reset').textContent())>100);
   await page.locator('#od-zoom-close').click();
  }
  await page.locator('.od-new-investigation').first().click();
  assert.equal(await page.locator('#visual-reference-image').isVisible(),false);
  console.log('PAIR',c.edition,item.id,JSON.stringify(timings),pair.note);
 }
 }catch(e){console.log('ISSUE',folder,c.edition,item.id,String(e).slice(0,200),await page.locator('#visual-reference-note').textContent().catch(()=>''));if(!folder)failures++}
 finally{await page.close()}
 }
}
}finally{await browser.close()}
assert.equal(failures,0);