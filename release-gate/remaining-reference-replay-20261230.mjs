// Browser UI replay: six captured AI identities, synthetic photo fixtures and
// mocked public image responses. No request is allowed to leave the browser.
import fs from 'node:fs';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const replay=JSON.parse(fs.readFileSync('release-gate/remaining-reference-replay-20261230.json','utf8'));
const editions=[['Android Free','app/src/main/assets/index-2.html',5],['Android Pro','editions/pro/app/src/main/assets/index-2.html',15],['iPhone web','editions/ios/index.html',5]];
const fallback=[['01','Brake_caliper_honda_jazz.jpg'],['02','Allen_Bradley_PLC.jpeg'],['05','England_half_penny_1936_'],['06','Leaf_of_Japanese_maple_tree.jpg']];
const dupData={object:'Nikon AF50F14G camera lens',brand:'Nikon',model:'AF50F14G',model_number:'AF50F14G',confidence:.99,exact_match_status:'likely',engine_revision:'identity-v3',exact_match_confidence:.74,category:'Camera lens',identifying_clues:'Test only'};
const dupMedia=(title,key)=>({title:'File:'+title+'.jpg',imageinfo:[{url:'https://upload.wikimedia.org/od-test/'+key+'.jpg',thumburl:'https://thumb.wikimedia.org/od-test/'+key+'.jpg',mime:'image/jpeg',extmetadata:{Artist:{value:'QA synthetic fixture'},LicenseShortName:{value:'CC BY-SA 4.0'}}}]});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const results=[];
const save=()=>fs.writeFileSync('remaining-reference-ui-results.json',JSON.stringify(results,null,2));
try{
 for(const [edition,file,limit] of editions)for(const scenario of [...fallback.map(([id,key])=>({id,key,mode:'fallback'})),{id:'duplicate-next',mode:'duplicate-next'},{id:'duplicate-only',mode:'duplicate-only'},{id:'cors-fallback',mode:'cors-fallback'}]){
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const page=await ctx.newPage();const record={edition,scenario:scenario.id,pass:false};
  const diagnostics=[];page.on('console',m=>{if(m.type()==='error')diagnostics.push(m.text().slice(0,250))});page.on('requestfailed',r=>{diagnostics.push(r.url()+' '+r.failure()?.errorText)});
  try{
   const html=fs.readFileSync(file,'utf8');
   await ctx.addInitScript(()=>localStorage.setItem('object-detective-guide-complete-v1','yes'));
   // Draw distinct synthetic scenes with identical geometry across re-encodes.
   // For 15 photos, the candidate copy is of the LAST original, not the first.
   let fixtures,duplicate,different,posted=0,body=null,requests=[];
   const mock= scenario.mode==='fallback'?replay.find(x=>x.id===scenario.id).engine:dupData;
   await page.route('**/*',async route=>{
    const req=route.request(),url=req.url(),u=new URL(url);
    if(u.hostname==='od-replay.local')return route.fulfill({contentType:'text/html',body:html});
    const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'*'};
    if(u.hostname.endsWith('.supabase.co')){
      if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
      try{body=JSON.parse(req.postData()||'{}')}catch{}
      if(req.method()==='POST'&&body?.mode==='multi-angle-accuracy'&&posted===0){posted++;return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(mock)})}
      return route.abort();
    }
    if(u.hostname==='commons.wikimedia.org'){
      const a=dupMedia('Nikon AF50F14G camera lens A','copy');
      const b=dupMedia('Nikon AF50F14G camera lens B','different');
      const pages=scenario.mode==='fallback'?{}:scenario.mode==='duplicate-only'?{1:a}:scenario.mode==='cors-fallback'?{2:b}:{1:a,2:b};
      return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify({query:{pages}})});
    }
    if(u.hostname==='api.openverse.org'||u.hostname==='www.wikidata.org')return route.fulfill({status:200,headers,contentType:'application/json',body:'{"results":[],"entities":{}}'});
    if(['thumb.wikimedia.org','upload.wikimedia.org'].includes(u.hostname)){
      requests.push({url,origin:req.headers().origin||''});
      const isCopy=u.pathname.includes('/copy.jpg');
      if(scenario.mode==='cors-fallback'&&req.headers().origin) return route.abort('failed');
      return route.fulfill({status:200,headers,contentType:'image/jpeg',body:isCopy?duplicate:different});
    }
    return route.abort();
   });
   await page.goto('https://od-replay.local/',{waitUntil:'domcontentloaded',timeout:20000});
   await page.waitForFunction(()=>typeof window.odShowScreen==='function',null,{timeout:10000});
   const count=scenario.mode==='duplicate-next'?limit:scenario.mode==='fallback'&&scenario.id==='02'?2:1;
   const generated=await page.evaluate(async count=>{
     const make=(seed,scale,quality)=>{
       const c=document.createElement('canvas');c.width=Math.round(640*scale);c.height=Math.round(480*scale);const x=c.getContext('2d');x.scale(scale,scale);
       x.fillStyle='rgb('+((seed*11)%200)+','+((seed*29)%200)+','+((seed*43)%200)+')';x.fillRect(0,0,640,480);
       for(let j=0;j<20;j++){x.fillStyle='rgb('+((seed*31+j*71)%255)+','+((seed*17+j*37)%255)+','+((seed*57+j*43)%255)+')';x.fillRect((j*97+seed*31)%600,(j*79+seed*17)%440,40+(j*13)%150,40+(j*19)%120);}
       x.fillStyle='#fff';x.font='bold 54px sans-serif';x.fillText('QA photo '+seed,35,400);
       return c.toDataURL('image/jpeg',quality).split(',')[1];
     };
     const inputs=Array.from({length:count},(_,i)=>make(i+1,1,.93));
     const im=new Image();im.src='data:image/jpeg;base64,'+inputs.at(-1);await im.decode();
     const resized=document.createElement('canvas');resized.width=480;resized.height=360;const rc=resized.getContext('2d');rc.imageSmoothingQuality='high';rc.drawImage(im,0,0,480,360);
     return {inputs,duplicate:resized.toDataURL('image/jpeg',.88).split(',')[1],different:make(77,1,.9)};
   },count);
   fixtures=generated.inputs.map((b,i)=>({name:'test-'+(i+1)+'.jpg',mimeType:'image/jpeg',buffer:Buffer.from(b,'base64')}));
   duplicate=Buffer.from(generated.duplicate,'base64');different=Buffer.from(generated.different,'base64');
   await page.locator('#od-bottom-nav button[data-page="identify"]').click({timeout:10000});
   await page.locator('#gallery-file').setInputFiles(fixtures);
   await page.waitForFunction(({count,limit})=>document.getElementById('photo-count').textContent.includes(count+' of '+limit),{count,limit},{timeout:30000});
   await page.locator('#identify').click({timeout:10000});
   await page.waitForFunction(()=>!document.getElementById('result').classList.contains('hidden')||!document.getElementById('error').classList.contains('hidden'),null,{timeout:30000});
   assert.equal(await page.locator('#result').evaluate(e=>e.classList.contains('hidden')),false,await page.locator('#error').textContent());
   assert.equal(posted,1);assert.equal(body.photoCount,count);assert.equal(body.images.length,count>5?Math.ceil(count/3):count);
   record.photoCount=count;record.transmittedImageCount=body.images.length;record.object=await page.locator('#object').textContent();record.note='';
   if(scenario.mode==='duplicate-only'){
    await page.waitForFunction(()=>/copy of your original photograph was skipped/i.test(document.getElementById('visual-reference-note').textContent)||document.getElementById('visual-reference-image').style.display==='block',null,{timeout:15000});assert.match(await page.locator('#visual-reference-note').textContent(),/copy of your original photograph was skipped/i);
    assert.equal(await page.locator('#visual-reference-image').evaluate(e=>e.style.display==='none'),true);
   }else{
    await page.waitForFunction(()=>{const img=document.getElementById('visual-reference-image');return img.naturalWidth>0&&img.style.display==='block';},null,{timeout:20000});
    const src=await page.locator('#visual-reference-image').getAttribute('src');
    record.reference=src.startsWith('blob:')?'CORS-readable local copy':src;record.source=await page.locator('#visual-reference-source').getAttribute('href');record.requests=requests;
    if(scenario.mode==='fallback'){
      assert.ok(decodeURIComponent(record.source).includes(scenario.key),record.source);
      assert.match(await page.locator('#visual-reference-note').textContent(),/Same object type only.*not a model match/i);
    }else{
      assert.ok(record.source.includes('lens_B.jpg'),record.source);
      if(scenario.mode==='duplicate-next')assert.ok(requests.some(r=>r.url.includes('/copy.jpg')),'copy candidate was never tried');
      if(scenario.mode==='cors-fallback'){assert.ok(requests.some(r=>r.origin),'CORS attempt');assert.ok(requests.some(r=>!r.origin),'ordinary image fallback');}
    }
    // A visible reference should remain zoomable and be cleared on new investigations.
    await page.locator('#visual-reference-image').click({timeout:8000});
    await page.waitForFunction(()=>document.getElementById('od-photo-zoom').open,null,{timeout:4000});
    await page.locator('#od-zoom-in').click();assert.notEqual(await page.locator('#od-zoom-reset').textContent(),'100%');
    await page.locator('#od-zoom-close').click();
   }
   record.note=await page.locator('#visual-reference-note').textContent();record.requests=requests;
   await page.locator('.od-new-investigation').click();
   await page.waitForFunction(()=>document.getElementById('result').classList.contains('hidden')&&document.getElementById('identify').disabled,null,{timeout:7000});
   record.pass=true;
  }catch(e){record.error=String(e.message).slice(0,550);record.diagnostics=diagnostics.slice(-10);record.detail=await page.evaluate(()=>({reference:document.getElementById('visual-reference-image')?.src?.slice(0,150),note:document.getElementById('visual-reference-note')?.textContent,signatures:selectedFiles.map(f=>!!odReferenceSignatures.get(f)),candidateSignature:!!odReferenceImageSignature(document.getElementById('visual-reference-image')),distances:selectedFiles.map(f=>{const a=odReferenceSignatures.get(f),b=odReferenceImageSignature(document.getElementById('visual-reference-image'));if(!a||!b)return null;let sum=0,large=0;for(let i=0;i<a.rgb.length;i++){const d=Math.abs(a.rgb[i]-b.rgb[i]);sum+=d;if(d>15)large++}return {mean:sum/a.rgb.length,large:large/a.rgb.length,a:a.aspect,b:b.aspect,texture:[a.texture,b.texture]};})})).catch(()=>null);}
  results.push(record);console.log('REPLAY_UI '+JSON.stringify(record));save();await ctx.close();
 }
}finally{await browser.close();save()}
console.log('REPLAY_SUMMARY '+JSON.stringify({tests:results.length,pass:results.filter(x=>x.pass).length,fail:results.filter(x=>!x.pass).length,actualAIRequests:0}));
if(results.some(r=>!r.pass))process.exitCode=1;
