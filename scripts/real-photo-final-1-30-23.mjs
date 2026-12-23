import fs from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const api='https://gboyflbwcobhzbvpdtat.supabase.co/functions/v1/investigate-object-free-preview';
const cases=[
 ['Free','free','renaultBattery.jpg',/battery|accumulator/i,null],
 ['Pro','pro','meganeRear.jpg',/car|renault|m.gane|automobile|hatchback|vehicle/i,/m.gane/i],
 ['iPhone web','ios','gShockGA2000.jpg',/watch|g.shock/i,/ga[- ]?2000/i],
];
let posts=0;const outcomes=[];
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try {
 for (const [edition,folder,file,expected,model] of cases){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await context.addInitScript(()=>localStorage.setItem('object-detective-guide-complete-v1','yes'));
  const page=await context.newPage();
  let status=null,called=0;
  page.on('response',r=>{if(r.url()===api&&r.request().method()==='POST')status=r.status()});
  const sourcePath=folder==='ios'?'ios/index.html':folder+'/app/src/main/assets/index-2.html';
  let html=fs.readFileSync(sourcePath,'utf8');
  await page.route('**/*',async route=>{
   const request=route.request(),u=new URL(request.url()),method=request.method();
   if(u.hostname==='od-test.local'&&u.pathname==='/')return route.fulfill({contentType:'text/html',body:html});
   if(u.hostname==='od-test.local'&&/^\/od-reference-assets\/(?:starterBattery|renaultBattery|meganeFront|meganeRear|dualSense|gShockGA2000)\.(?:jpg|png)$/.test(u.pathname))return route.fulfill({contentType:u.pathname.endsWith('.png')?'image/png':'image/jpeg',body:fs.readFileSync('ios'+u.pathname)});
   if(request.url()===api){
    if(method==='OPTIONS')return route.continue();
    if(method==='POST'&&called===0&&posts<3){
     let body;try{body=JSON.parse(request.postData()||'{}')}catch{}
     if(Array.isArray(body?.images)&&body.images.length>0){called++;posts++;return route.continue();}
    }
    return route.abort();
   }
   if(u.protocol==='https:'&&method==='GET'&&['commons.wikimedia.org','upload.wikimedia.org','thumb.wikimedia.org','www.wikidata.org','api.openverse.org'].includes(u.hostname))return route.continue();
   return route.abort();
  });
  let result={edition,file,expected:expected.source};
  try{
   await page.goto('https://od-test.local/',{waitUntil:'domcontentloaded',timeout:20000});
   await page.waitForFunction(()=>typeof window.odShowScreen==='function',null,{timeout:12000});
   await page.locator('#od-bottom-nav button[data-page="identify"]').click({timeout:10000});
   const buffer=fs.readFileSync('free/.od-reference-cache/'+file);
   await page.locator('#gallery-file').setInputFiles([{name:'fixture'+(file.endsWith('.png')?'.png':'.jpg'),mimeType:file.endsWith('.png')?'image/png':'image/jpeg',buffer}]);
   await page.waitForFunction(n=>document.getElementById('photo-count').textContent.includes('1 of '+n),folder==='pro'?15:5,{timeout:20000});
   const start=Date.now();
   await page.locator('#identify').click({timeout:10000});
   await page.waitForFunction(()=>!document.getElementById('result').classList.contains('hidden')||!document.getElementById('error').classList.contains('hidden'),null,{timeout:90000});
   const elapsed=Date.now()-start;
   if(await page.locator('#result').evaluate(e=>e.classList.contains('hidden')))throw new Error((await page.locator('#error').textContent()).slice(0,200));
   const object=(await page.locator('#object').textContent()).trim();
   const exact=(await page.locator('#exact-match').textContent()).trim();
   const confidence=(await page.locator('#confidence').textContent()).trim();
   const timing=(await page.locator('#od-investigation-timing').textContent().catch(()=>''))||'';
   await page.waitForFunction(()=>{const img=document.getElementById('visual-reference-image'),note=document.getElementById('visual-reference-note').textContent;return (img.naturalWidth>0&&img.style.display!=='none'&&img.getBoundingClientRect().width>0)||/No matching reference photograph found|A matching reference photograph could not be displayed/i.test(note)},null,{timeout:40000}).catch(()=>{});
   const reference=await page.locator('#visual-reference-image').evaluate(e=>({loaded:e.naturalWidth>0&&e.style.display!=='none',shown:e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0}));
   const referenceNote=(await page.locator('#visual-reference-note').textContent()).trim();
   result={...result,object,exact,confidence,timing,elapsed,reference,referenceNote,httpStatus:status,actualRequests:called,categoryOK:expected.test(object),modelNamed:model?model.test(object+' '+exact):null};
   result.pass=!!(result.categoryOK&&reference.loaded&&reference.shown&&called===1&&status===200);
  }catch(e){result={...result,error:String(e.message).split('\n')[0].slice(0,300),httpStatus:status,actualRequests:called,pass:false}}
  outcomes.push(result);console.log('REAL_RESULT '+JSON.stringify(result));
  await context.close();
 }
}finally{await browser.close();}
console.log('REAL_SUMMARY '+JSON.stringify({posts,passed:outcomes.filter(x=>x.pass).length,total:outcomes.length,outcomes}));
fs.writeFileSync('real-photo-results.json',JSON.stringify({posts,outcomes},null,2));
if(outcomes.some(x=>!x.pass)||posts!==3)process.exitCode=1;
