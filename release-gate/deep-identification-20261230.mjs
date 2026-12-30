// One or two real photos per case, at most six preview identification POSTs, zero retries.
// Expected answer and source metadata are never passed to the app or model.
import fs from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const cases=JSON.parse(fs.readFileSync('release-gate/deep-identification-cases-20261230.json','utf8'));
const prepared=JSON.parse(fs.readFileSync('deep-inputs/manifest.json','utf8'));
const allowed=new Set(['https://gboyflbwcobhzbvpdtat.supabase.co/functions/v1/investigate-object-free-preview','https://gboyflbwcobhzbvpdtat.supabase.co/functions/v1/investigate-object-preview']);
const freeGet=new Set(['commons.wikimedia.org','upload.wikimedia.org','thumb.wikimedia.org','www.wikidata.org','api.openverse.org','en.wikipedia.org']);
const outcomes=[];let posts=0,stop=false;
const write=()=>fs.writeFileSync('deep-identification-results.json',JSON.stringify({posts,outcomes},null,2));
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try {
 for(const c of cases){
  let result={id:c.id,edition:c.edition,groundTruth:c.truth,category:c.category,challenge:c.challenge,photo:prepared[c.id]};
  if(stop||!prepared[c.id]?.ready){result.error=stop?'Skipped after allowance/rate-limit rejection':'Source photo unavailable';outcomes.push(result);console.log('DEEP_RESULT '+JSON.stringify(result));write();continue;}
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await context.addInitScript(({rows,useOCR})=>{
    localStorage.setItem('object-detective-guide-complete-v1','yes');
    if(useOCR)window.AndroidOcr={extractText:(json,id)=>{
      const inputs=JSON.parse(json);const indexes=new Set(inputs.map(x=>x.photoIndex));
      const matching=rows.filter(x=>indexes.has(x.photoIndex));
      queueMicrotask(()=>window.onNativeOcrResult(id,JSON.stringify(matching)));
    }};
  },{rows:prepared[c.id].ocr_rows,useOCR:c.edition!=='iPhone web'});
  const page=await context.newPage();
  let sentPhotoCount=null,sentOcr=[],called=0,status=null,endpoint=null,actualResponse=null,refSearchBlocked=0,receivedAt=null,postAt=null;
  const html=fs.readFileSync(c.path,'utf8');
  page.on('response',r=>{if(allowed.has(r.url())&&r.request().method()==='POST'){
    status=r.status();receivedAt=Date.now();actualResponse=r.json().catch(()=>null);
  }});
  await page.route('**/*',async route=>{
   const req=route.request(),url=req.url(),u=new URL(url),method=req.method();
   if(u.hostname==='od-test.local'&&u.pathname==='/')return route.fulfill({contentType:'text/html',body:html});
   if(allowed.has(url)){
    if(method==='OPTIONS')return route.continue();
    let b;try{b=JSON.parse(req.postData()||'{}')}catch{}
    if(method==='POST'&&called===0&&posts<6&&b?.mode==='multi-angle-accuracy'&&b?.photoCount===c.photos.length&&Array.isArray(b.images)&&b.images.length===c.photos.length&&b.images.every(x=>typeof x==='string'&&x.startsWith('data:image/'))){
      called++;posts++;sentPhotoCount=b.photoCount;sentOcr=Array.isArray(b.extractedEvidence)?b.extractedEvidence:[];endpoint=u.pathname;postAt=Date.now();return route.continue();
    }
    if(b?.mode==='reference-search')refSearchBlocked++;
    return route.abort();
   }
   if(u.protocol==='https:'&&method==='GET'&&freeGet.has(u.hostname))return route.continue();
   return route.abort();
  });
  const get=async selector=>(await page.locator(selector).textContent({timeout:2000}).catch(()=>''))?.trim()||'';
  try {
   await page.goto('https://od-test.local/',{waitUntil:'domcontentloaded',timeout:20000});
   await page.waitForFunction(()=>typeof window.odShowScreen==='function',null,{timeout:12000});
   await page.locator('#od-bottom-nav button[data-page="identify"]').click({timeout:10000});
   const inputs=c.photos.map((_,i)=>({name:'image-'+i+'.jpg',mimeType:'image/jpeg',buffer:fs.readFileSync('deep-inputs/'+c.id+'-'+i+'.jpg')}));
   await page.locator('#gallery-file').setInputFiles(inputs);
   await page.waitForFunction(({limit,count})=>document.getElementById('photo-count').textContent.includes(count+' of '+limit),{limit:c.edition==='Android Pro'?15:5,count:c.photos.length},{timeout:20000});
   const start=Date.now();
   await page.locator('#identify').click({timeout:10000});
   await page.waitForFunction(()=>!document.getElementById('result').classList.contains('hidden')||!document.getElementById('error').classList.contains('hidden'),null,{timeout:65000});
   result.elapsed_ms=Date.now()-start;
   const data=actualResponse?await actualResponse:null;
   if(await page.locator('#result').evaluate(e=>e.classList.contains('hidden')))throw new Error(await get('#error')||'Identification error');
   result.object=await get('#object');
   result.exact=await get('#exact-match');
   result.confidence=await get('#confidence');
   result.timing=await get('#od-investigation-timing');
   if(data&&typeof data==='object'){
    result.engine={};for(const key of ['object','category','brand','manufacturer','model','model_number','part_number','exact_match_status','exact_match_evidence','confidence','identifying_clues','next_photo','compatible_vehicles','is_vehicle_part','engine_revision','printed_model_confirmed','identity_model_disputed','identity_evidence_blocked','exact_match_confidence','value_estimate','compatibility','fitment_notes','variant','catalogue_match']) if(key in data)result.engine[key]=data[key];
   }
   const words=[result.object,result.engine?.object,result.engine?.category].filter(Boolean).join(' ');
   result.type_match=new RegExp(c.type,'i').test(words);
   result.source_detail_match=c.model?new RegExp(c.model,'i').test([words,result.engine?.brand,result.engine?.model,result.engine?.model_number,result.exact].filter(Boolean).join(' ')):null;
   await page.waitForFunction(()=>{const img=document.getElementById('visual-reference-image'),note=document.getElementById('visual-reference-note');return !!(img&&img.naturalWidth>0&&img.style.display!=='none'&&img.getBoundingClientRect().width>0)||/No matching reference photograph found|A matching reference photograph could not be displayed/i.test(note?.textContent||'')},null,{timeout:12000}).catch(()=>{});
   result.reference=await page.locator('#visual-reference-image').evaluate(e=>({loaded:e.naturalWidth>0&&e.style.display!=='none',shown:e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0,src:e.getAttribute('src')?.startsWith('data:')?'embedded data':e.getAttribute('src')})).catch(()=>null);
   result.referenceNote=await get('#visual-reference-note');
  }catch(e){result.error=String(e.message).split('\n')[0].slice(0,300);}
  result.sentPhotoCount=sentPhotoCount;result.sentOcr=sentOcr;result.httpStatus=status;result.actualRequests=called;result.endpoint=endpoint;result.http_ms=receivedAt&&postAt?receivedAt-postAt:null;result.referenceSearchBlocked=refSearchBlocked;
  result.pass=called===1&&status===200&&result.type_match===true&&!result.error;
  if(status===402||status===429||/quota|allowance|rate limit|insufficient credits|billing/i.test(result.error||''))stop=true;
  outcomes.push(result);console.log('DEEP_RESULT '+JSON.stringify(result));write();
  await context.close();
 }
}finally{await browser.close();write();}
console.log('DEEP_SUMMARY '+JSON.stringify({posts,total:outcomes.length,passes:outcomes.filter(x=>x.pass).length,delivered:outcomes.filter(x=>x.httpStatus===200).length,referenceLoaded:outcomes.filter(x=>x.reference?.loaded&&x.reference?.shown).length}));
if(outcomes.length!==6||outcomes.some(x=>!x.pass))process.exitCode=1;
