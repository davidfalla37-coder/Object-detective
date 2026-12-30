import {readFileSync} from 'node:fs';
const captured=JSON.parse(readFileSync('release-gate/fresh-components-combined-results-20261230.json','utf8')).outcomes;
const expectedHints=['toothed ring','assembly number','bearing rim','coil voltage','corners','base'];
assert.equal(captured.length,expectedHints.length);
import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome'});
let failures=0;
try{
for(const path of ["app/src/main/assets/index-2.html","editions/pro/app/src/main/assets/index-2.html","editions/ios/index.html"]){
 for(const width of [360,390]){
 const page=await browser.newPage({viewport:{width,height:780},offline:true});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
 await page.goto(pathToFileURL(path).href);
 await page.waitForFunction(()=>typeof render==='function',{},{timeout:4000});
 await page.locator('#guide-skip').click({timeout:4000});
 for(const [data,expected,score] of [
 [{object:'Turbocharger',confidence:null},'assembly number','Unknown'],
 [{object:'SKF thrust bearing',confidence:.96},'bearing rim','96%'],
 [{object:'Battery',confidence:99,identity_model_disputed:true,printed_model_confirmed:true,exact_match_status:'exact',is_vehicle_part:true,model_number:'DISPUTED123',exact_match_evidence:'Wrong model DISPUTED123'},'Model unconfirmed','99%'],
 [{object:'Watch',confidence:0,printed_model_confirmed:true},'','0%'],
 [{object:'Remote control',confidence:87},'battery cover','87%']
 ]){
 await page.evaluate(d=>render(d,false),data);
 const note=page.locator('#od-evidence-prompt');
 assert.equal(await note.count(),1);
 assert.equal(await note.isVisible(),!!expected);
 assert.ok((await note.textContent()).includes(expected));
 assert.equal(await page.locator('#confidence').textContent(),score);
 if(data.identity_model_disputed)assert.match(await page.locator('#exact-match').textContent(),/not confirmed/i);
 if(data.identity_model_disputed){
   assert.equal(await page.locator('#shops a[href],#vehicle-shops a[href],#sold-comparison[href],#reference-search[href]').count(),0);
   assert.equal(await page.evaluate(d=>buildShopSearchTerms(d),data),'');
   assert.ok(!(await page.locator('#exact-match-evidence').textContent()).includes('DISPUTED123'));
 }
 if(data.object==='Remote control')assert.ok((await page.locator('#shop-ebay').getAttribute('href'))?.toLowerCase().includes('remote'));
 if(expected){
 const rect=await note.boundingBox();
 assert.ok(rect.x>=-1 && rect.x+rect.width<=width+1,JSON.stringify(rect));
 }
 console.log('PASS',path,width,data.object);
 }
 for(const [i,item] of captured.entries()){
   await page.evaluate(data=>render(data,false),item.engine);
   const note=page.locator('#od-evidence-prompt');
   assert.ok(await note.isVisible());
   assert.ok((await note.innerText()).includes(expectedHints[i]),item.id+' '+await note.innerText());
   assert.doesNotMatch(await page.locator('#exact-match').innerText(),/reports an exact|exact catalogue/i);
   console.log('REPLAY',path,width,item.id);
 }
 await page.locator('.od-new-investigation').first().click({timeout:4000});
 assert.equal(await page.locator('#result').isVisible(),false);
 assert.deepEqual(errors,[]);
 console.log('PASS',path,width,'reset');
 }catch(e){failures++;console.error('FAILED',path,width,e.stack,errors)}
 finally{await page.close()}
 }
}
}finally{await browser.close()}
assert.equal(failures,0);
