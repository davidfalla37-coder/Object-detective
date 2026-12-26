import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
const {chromium}=createRequire(import.meta.url)('playwright');
const thumbnails=process.env.OD_QA_THUMBNAILS==='1';
const dir=thumbnails?new URL('./qa-thumbnails/',import.meta.url):process.env.OD_QA_ASSET_DIR||'.od-expanded-reference-cache';
const manifest=thumbnails?JSON.parse(fs.readFileSync(new URL('manifest.json',dir),'utf8')):null;
const readAsset=key=>fs.readFileSync(thumbnails?new URL(key+'.jpg',dir):dir+'/'+key+'.jpg');
const checkAsset=(key,bytes,originalHash)=>{
 if(thumbnails){
  assert.equal(manifest[key].sha1,originalHash);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest[key].thumbnail_sha256);
 }else assert.equal(sha(bytes),originalHash);
};
const sha=buf=>createHash('sha1').update(buf).digest('hex');
const fresh=JSON.parse(fs.readFileSync(new URL('./fresh-real-20261226.json',import.meta.url),'utf8'));
const data=key=>fresh.find(x=>x.key===key).data;
const fixtures=[
 {key:'dock',source:'https://commons.wikimedia.org/wiki/File:Dell_E-Port_II_PR03X-2200.jpg',url:'https://upload.wikimedia.org/wikipedia/commons/a/a0/Dell_E-Port_II_PR03X-2200.jpg',hash:'95c873113f1ac1067e71cf4aa3e5e5855a766dbb',inputHash:'0c8ef39ea9ae24e73603e19d25cb40ff70c8ebae',data:{object:'Dell D/Dock PD01X laptop docking and expansion station',brand:'Dell',model:'D/Dock',model_number:'PD01X',confidence:.99,exact_match_status:'likely'},credit:/Raimond Spekking/},
 {key:'ups',source:'https://commons.wikimedia.org/wiki/File:APC_BR700G-TW_20140114.jpg',url:'https://upload.wikimedia.org/wikipedia/commons/1/11/APC_BR700G-TW_20140114.jpg',hash:'06bdeb7753e5126ed9786c2bf0cabe19e8b6c458',inputHash:'c311089243032ea84196eff3d611540c1d692d7a',data:{object:'APC Back-UPS XS 1000 (BX1000) tower uninterruptible power supply',brand:'APC',model:'Back-UPS XS 1000',model_number:'BX1000',confidence:.99,exact_match_status:'likely'},credit:/MiNe/},
 {key:'phone',source:'https://commons.wikimedia.org/wiki/File:Nokia_3120_mobile_phone.jpg',url:'https://upload.wikimedia.org/wikipedia/commons/6/68/Nokia_3120_mobile_phone.jpg',hash:'530d851bf8cfdf841c6697967e83332a9c362966',inputHash:'7a6b43af942a0f8f435b6f6c61546d852ca1e1b3',data:{object:'Nokia 3310 candybar mobile phone (likely original model)',brand:'Nokia (likely)',model:'3310 (likely)',model_number:'Unknown',confidence:.99,exact_match_status:'likely'},credit:/Piecesofuk/,media:{title:'File:Nokia 3120 mobile phone.jpg',artist:'Piecesofuk',licence:'CC BY-SA 4.0',description:'Nokia 3120 mobile phone'}},
 {key:'harmonica',source:'https://commons.wikimedia.org/wiki/File:Harmonica.jpg',url:'https://upload.wikimedia.org/wikipedia/commons/a/ad/Harmonica.jpg',hash:'8ad6e53dcfc582087cf9efec59c472edb93df544',inputHash:'d40ab161d25f154faf27c64fcaaa92635dc9e402',data:{object:'Hohner Marine Band 10-hole diatonic harmonica in a hinged presentation box',brand:'Hohner',model:'Marine Band Classic (likely)',model_number:'Unknown',confidence:.99,exact_match_status:'likely'},credit:/Darafsh/,media:{title:'File:Harmonica.jpg',artist:'Darafsh',licence:'CC BY-SA 3.0',description:'Diatonic ten-hole harmonica'}}
, 
 {key:'meter',source:'https://commons.wikimedia.org/wiki/File:Fluke_17B.jpg',url:'https://upload.wikimedia.org/wikipedia/commons/b/b4/Fluke_17B.jpg',hash:'fc7c3b2d242c6b26787a24922fcbeb6cd0143e7b',inputHash:'94fc7a6b73d7cd33d9df0f09db2f75736d7c7e37',data:data('meter'),credit:/jonno85uk/},
 {key:'derailleur',source:'https://commons.wikimedia.org/wiki/File:Shimano_Deore_Rear_Derailleur.JPG',url:'https://upload.wikimedia.org/wikipedia/commons/9/99/Shimano_Deore_Rear_Derailleur.JPG',hash:'85c8f289439c041900103d17d9c7b62ebf8c253e',inputHash:'f0d1f9060b2bd10fa86642d8fe010c80d3bcf516',data:data('derailleur'),credit:/Armchair/},
 {key:'sewing',blocked:true,inputHash:'92450ca5504af6103274bb2bcb2994e6e95017eb',data:data('sewing')}
];
const profiles=[['Free','app/src/main/assets/index-2.html',5],['Pro','editions/pro/app/src/main/assets/index-2.html',15],['iPhone web','editions/ios/index.html',5]];
const browser=await chromium.launch({executablePath:process.env.OD_CHROMIUM||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
let passed=0,blockedPassed=0;
try {
 for(const [edition,path,limit] of profiles)for(const f of fixtures.filter(f=>!thumbnails||['meter','derailleur','sewing'].includes(f.key))){
  const source=fs.readFileSync(path,'utf8'),original=f.blocked?null:readAsset(f.key),input=readAsset(f.key+'-input');
  checkAsset(f.key+'-input',input,f.inputHash);if(!f.blocked){checkAsset(f.key,original,f.hash);assert.notEqual(sha(input),sha(original),'Reference must not reuse input photograph');}
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await ctx.addInitScript(()=>localStorage.setItem('object-detective-guide-complete-v1','yes'));
  const page=await ctx.newPage();let unexpectedPost=0,referenceNetworkRequests=0;
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.hostname==='od-reference-test.local'&&u.pathname==='/')return route.fulfill({contentType:'text/html',body:source});
   if(route.request().method()==='POST'){unexpectedPost++;return route.abort();}
   if(['upload.wikimedia.org','thumb.wikimedia.org','commons.wikimedia.org','api.openverse.org','www.wikidata.org'].includes(u.hostname))referenceNetworkRequests++;
   if(!f.blocked&&(u.hostname==='upload.wikimedia.org'||u.hostname==='thumb.wikimedia.org')&&(u.href===f.url||u.pathname.endsWith('330px-Dell_E-Port_II_PR03X-2200.jpg')&&f.key==='dock'))return route.fulfill({contentType:'image/jpeg',body:original});
   if(u.hostname==='commons.wikimedia.org'){
    const query=u.searchParams.get('gsrsearch'),pages=f.media&&query===(f.key==='phone'?'mobile phone':'harmonica')?{1:{title:f.media.title,imageinfo:[{url:f.url,mime:'image/jpeg',extmetadata:{Artist:{value:f.media.artist},LicenseShortName:{value:f.media.licence},ImageDescription:{value:f.media.description}}}]}}:{};
    return route.fulfill({json:{query:{pages}},headers:{'access-control-allow-origin':'*'}});
   }
   if(u.hostname==='api.openverse.org'||u.hostname==='www.wikidata.org')return route.fulfill({json:{query:{pages:{}},results:[],entities:{}},headers:{'access-control-allow-origin':'*'}});
   return route.abort();
  });
  try{
   await page.goto('https://od-reference-test.local/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>typeof window.odShowScreen==='function');
   await page.locator('#od-bottom-nav button[data-page="identify"]').click();
   await page.locator('#gallery-file').setInputFiles([{name:'input.jpg',mimeType:'image/jpeg',buffer:input}]);
   await page.waitForFunction(n=>document.getElementById('photo-count').textContent.includes('1 of '+n),limit,{timeout:20000});
   const before=referenceNetworkRequests;
   await page.evaluate(async d=>{document.getElementById('result').classList.remove('hidden');await loadVisualReference(d)},f.data);
   if(f.blocked){
    assert.equal(await page.locator('#visual-reference-image').evaluate(e=>e.style.display),'none');
    assert.match(await page.locator('#visual-reference-note').textContent(),/Confirm one item/);
    assert.equal(referenceNetworkRequests,before);assert.equal(unexpectedPost,0);
    console.log('DISPUTED_REFERENCE_PASS',edition,f.key);blockedPassed++;continue;
   }

   await page.waitForFunction(()=>{const n=document.getElementById('visual-reference-image');return n.naturalWidth>0&&n.style.display!=='none'&&n.getBoundingClientRect().width>0},null,{timeout:25000});
   const note=await page.locator('#visual-reference-note').textContent();
   assert.match(note,/Same object type only — not a model match/);assert.match(note,/Different product; not evidence of model/);
   const href=decodeURIComponent(await page.locator('#visual-reference-source').getAttribute('href'));assert.equal(href.replace(/ /g,'_'),f.source);
   assert.match(await page.locator('#visual-reference-credit').textContent(),f.credit);
   assert.match(await page.locator('#od-reference-license').getAttribute('href'),/^https:\/\/creativecommons.org\/licenses\//);
   assert.ok(await page.locator('#visual-user-photo').evaluate(e=>e.naturalWidth>0));
   await page.locator('#visual-reference-image').click();await page.waitForFunction(()=>document.getElementById('od-zoom-photo').naturalWidth>0);
   await page.locator('#od-zoom-in').click();assert.notEqual(await page.locator('#od-zoom-reset').textContent(),'100%');
   await page.locator('#od-zoom-close').click();assert.equal(await page.locator('#od-photo-zoom').isVisible(),false);
   // A disputed result must clear the photo rather than reuse one from the preceding result.
   await page.evaluate(d=>loadVisualReference({...d,identity_model_disputed:true}),f.data);
   assert.equal(await page.locator('#visual-reference-image').evaluate(e=>e.style.display),'none');
   assert.match(await page.locator('#visual-reference-note').textContent(),/Confirm one item/);
   assert.equal(unexpectedPost,0);
   console.log('EXPANDED_REFERENCE_PASS',edition,f.key,note);passed++;
  }finally{await ctx.close()}
 }
}finally{await browser.close()}
const expected=thumbnails?6:18;assert.equal(passed,expected);assert.equal(blockedPassed,3);console.log('EXPANDED_REFERENCE_SUMMARY',passed+'/'+expected+' decoded independent '+(thumbnails?'licensed thumbnail':'original photo')+' reference and zoom checks; '+blockedPassed+'/3 disputed actual results correctly withheld; no live AI calls');
