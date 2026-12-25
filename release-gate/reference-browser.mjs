import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const base='https://od-reference-test.local/';
const fixtures=[
 {file:'bodyScale.jpg',data:{object:'Omron digital body-composition bathroom scale — likely BF212',brand:'Omron',model:'BF212',model_number:'BF212',exact_match_status:'likely',confidence:.99},label:/Same object type only/,source:/Koerperfettwaage_1/},
 {file:'gShockGA2000.jpg',data:{object:'Casio G-Shock analog-digital wristwatch',brand:'Casio',model:'G-Shock GA-2000 series (likely)',model_number:'Unknown',confidence:.99,exact_match_status:'likely'},label:/Product-family comparison \(not exact\)/,source:/G-Shock_GA-2000_Carbon_Core_Guard/},
 {file:'dualSense.png',data:{object:'Sony PlayStation DualSense wireless game controller for PS5',brand:'Sony',confidence:.99,model:'DualSense',model_number:'CFI-ZCT1W',exact_match_status:'likely'},label:/Product-family comparison \(not exact\)/,source:/Playstation_DualSense_Controller/},
 {file:'starterBattery.jpg',data:{object:'Rombat lead-acid vehicle starter battery',brand:'Rombat',confidence:.99,exact_match_status:'not_confirmed'},label:/Same object type only/,source:/Photo-CarBattery-top/},
 {file:'gShockGA2000.jpg',data:{object:'Casio G-Shock GA-2000 analogue-digital wristwatch',brand:'Casio',confidence:.99,model_number:'GA-2000',exact_match_status:'likely'},label:/Catalogue comparison/,source:/G-Shock_GA-2000_Carbon_Core_Guard/}
];
const profiles=[['Free','free/app/src/main/assets/index-2.html',5],['Pro','pro/app/src/main/assets/index-2.html',15],['iPhone wrapper','ios/app/src/main/assets/index-2.html',5],['iPhone web','ios/index.html',5],['Google Play AAB source','play/app/src/main/assets/index-2.html',5]];
const browser=await chromium.launch({executablePath:process.env.OD_CHROMIUM||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
let passed=0;
try{
for(const [label,filename,limit] of profiles){
 const html=fs.readFileSync(filename,'utf8');
 for(const {file,data,label:expected,source} of fixtures){
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,offline:false});
  await ctx.addInitScript(()=>localStorage.setItem('object-detective-guide-complete-v1','yes'));
  const page=await ctx.newPage();
  let unexpectedPost=0;
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin===new URL(base).origin&&u.pathname==='/')return route.fulfill({contentType:'text/html',body:html});
   if(u.origin===new URL(base).origin&&/^\/od-reference-assets\/(?:starterBattery|renaultBattery|meganeFront|meganeRear|dualSense|gShockGA2000|bodyScale)\.(?:jpg|png)$/.test(u.pathname))return route.fulfill({contentType:u.pathname.endsWith('.png')?'image/png':'image/jpeg',body:fs.readFileSync('ios'+u.pathname)});
   if(route.request().method()==='POST'){unexpectedPost++;return route.abort();}
   if(u.hostname==='commons.wikimedia.org'||u.hostname==='www.wikidata.org'||u.hostname==='api.openverse.org')return route.fulfill({json:{query:{pages:{}},results:[],entities:{}},headers:{'access-control-allow-origin':'*'}});
   return route.abort();
  });
  try{
   await page.goto(base,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>typeof window.odShowScreen==='function');
   await page.locator('#od-bottom-nav button[data-page="identify"]').click();
   await page.locator('#gallery-file').setInputFiles([{name:file,mimeType:file.endsWith('.png')?'image/png':'image/jpeg',buffer:fs.readFileSync('free/.od-reference-cache/'+file)}]);
   await page.waitForFunction(n=>document.getElementById('photo-count').textContent.includes('1 of '+n),limit,{timeout:20000});
   await page.evaluate(async d=>{document.getElementById('result').classList.remove('hidden');await loadVisualReference(d)},data);
   await page.waitForFunction(()=>{const n=document.getElementById('visual-reference-image');return n.naturalWidth>0&&n.style.display!=='none'&&n.getBoundingClientRect().width>0},null,{timeout:25000});
   const note=(await page.locator('#visual-reference-note').textContent()).trim();
   const href=await page.locator('#visual-reference-source').getAttribute('href');
   assert.match(note,expected);
   assert.match(href,source);
   assert.equal(unexpectedPost,0);
   assert.ok(await page.locator('#visual-user-photo').evaluate(e=>e.naturalWidth>0));
   assert.ok((await page.locator('#visual-reference-credit').textContent()).trim().length>10);
   if(file==='bodyScale.jpg'){
    assert.match(note,/different make and model/i);
    assert.equal(await page.locator('#visual-manufacturer-source').getAttribute('href'),'https://www.omron-healthcare.co.uk/products/bf212');
    assert.match(await page.locator('#visual-reference-credit').textContent(),/Netpilots.*CC BY 3.0 CH/);
    // Real decoded licensed photo is zoomable; mock identity response is not
    // an end-to-end test of the live AI or a photograph of the exact model.
    await page.locator('#visual-reference-image').click();
    await page.waitForFunction(()=>document.getElementById('od-zoom-photo').naturalWidth>0);
    assert.ok(await page.locator('#od-photo-zoom').isVisible());
    await page.locator('#od-zoom-in').click();
    assert.notEqual(await page.locator('#od-zoom-reset').textContent(),'100%');
    await page.locator('#od-zoom-close').click();
    assert.equal(await page.locator('#od-photo-zoom').isVisible(),false);
   }

   console.log('PACKAGED_PHOTO_PASS',label,file,note);
   passed++;
  }finally{await ctx.close()}
 }
}
}finally{await browser.close();}
assert.equal(passed,25);
console.log('PACKAGED_PHOTO_SUMMARY',passed+'/25 actual decoded reviewed photographs, zero model requests');
