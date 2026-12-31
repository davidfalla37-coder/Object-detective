import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'});
const drill={object:'DeWalt DCD776 18V XR cordless combi drill with slide-on battery',brand:'DeWalt',model_number:'DCD776',confidence:99,exact_match_confidence:99,exact_match_status:'exact',exact_match_evidence:'Exact match'};
const examples=['Cordless hammer drill','Automotive brake caliper','Programmable logic controller','Maple leaf','British pre-decimal halfpenny 1936','Laptop docking station','Uninterruptible power supply','Digital multimeter','Bicycle rear derailleur',drill.object];
try{
for(const path of ['app/src/main/assets/index-2.html','editions/pro/app/src/main/assets/index-2.html','editions/ios/index.html']){
 const page=await browser.newPage({viewport:{width:360,height:780},offline:true});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(path).href);
 await page.locator('#guide-skip').click({timeout:4000});
 await page.evaluate(()=>{
  const c=document.createElement('canvas');c.width=200;c.height=300;
  const ctx=c.getContext('2d');ctx.fillStyle='orange';ctx.fillRect(0,0,200,160);
  const file=new File([Uint8Array.from(atob(c.toDataURL().split(',')[1]),s=>s.charCodeAt(0))],'fixture.png',{type:'image/png'});
  selectedFiles=Array(5).fill(file);
 });
 const photo=page.locator('#visual-reference-image');
 for(const [index,object] of examples.entries()){
  await page.evaluate(d=>render(d,false),index===9?drill:{object,confidence:97,is_vehicle_part:index===1});
  await page.waitForFunction(i=>{
    const im=document.querySelector('#visual-reference-image'),u=document.querySelector('#visual-user-photo');
    return im.src===odLocalExamples[i]&&im.naturalWidth>100&&u.naturalWidth>0&&im.offsetWidth>0&&u.offsetWidth>0;
  },index,{timeout:3500}).catch(async e=>{throw Error(path+' '+object+' '+await page.locator('#visual-reference-note').textContent()+' '+errors+' '+e)});
  assert.match(await page.locator('#visual-reference-note').textContent(),/Same object type only/);
  assert.ok(await page.locator('#od-reference-license').getAttribute('href'));
 }
 assert.match(await page.locator('#visual-reference-note').textContent(),/DCD985L2/);
 assert.match(await page.locator('#visual-manufacturer-source').getAttribute('href'),/dcd776/);
 assert.match(await page.locator('#exact-match').textContent(),/not confirmed/i);
 assert.doesNotMatch(await page.locator('#exact-match-evidence').textContent(),/exact match/i);
 assert.match(await page.locator('#od-evidence-prompt').textContent(),/drill body/);
 for(const id of ['visual-user-photo','visual-reference-image']){
   await page.locator('#'+id).click({timeout:3000});
   await page.locator('#od-zoom-in').click({timeout:3000});
   await page.locator('#od-zoom-close').click({timeout:3000});
 }
 await page.evaluate(d=>render({...d,printed_model_confirmed:true},false),drill);
 assert.match(await page.locator('#exact-match').textContent(),/Printed model code confirmed/);
 assert.equal(await page.locator('#od-evidence-prompt').isVisible(),false);
 await page.evaluate(d=>render({...d,identity_model_disputed:true},false),drill);
 assert.equal(await photo.isVisible(),false);
 assert.equal(await page.locator('#visual-manufacturer-source').isVisible(),false);
 await page.evaluate(()=>{
  for(const object of ['cordless drill battery','cordless drill bit','cordless drill charger','battery pack for cordless combi drill','cordless drill chuck','toy cordless drill','cordless drill attachment']){
   if(refCategoryExamples({object,confidence:98}).length)throw Error(object);
  }
  if(refCategoryExamples({object:'cordless combi drill',confidence:56}).length)throw Error('weak match');
 });
 await page.context().setOffline(false);
 await page.evaluate(d=>{window.fetch=()=>new Promise(()=>{});render(d,false)},drill);
 await photo.waitFor({state:'visible',timeoutMs:1600});
 await page.locator('.od-new-investigation').first().click({timeout:3500});
 assert.equal(await photo.isVisible(),false);
 assert.deepEqual(errors,[]);
 console.log('PASS',path,'10 offline pictures, evidence, accessories, zoom, stalled search, reset');
 await page.close();
}
}finally{await browser.close()}
