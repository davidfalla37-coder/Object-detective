import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const paths=['app/src/main/assets/index-2.html','editions/pro/app/src/main/assets/index-2.html','editions/ios/index.html'];
const fixtures='release-gate/fresh-component-inputs/';
const data=JSON.parse(fs.readFileSync(fixtures+'drill20.json','utf8'));
const photos=['bike105','drill20'].map(id=>({name:id+'.jpg',mimeType:'image/jpeg',buffer:fs.readFileSync(fixtures+id+'.jpg')}));
const duplicate='data:image/jpeg;base64,'+photos[1].buffer.toString('base64');
const independent='data:image/jpeg;base64,'+fs.readFileSync(fixtures+'meter87.jpg').toString('base64');
const before=process.env.OD_EXPECT_DUPLICATE==='1';
const browser=await chromium.launch({channel:'chrome'});
// All requests are intercepted. These images test only duplicate rejection,
// not whether the injected catalogue candidates depict a matching model.
try {
  for(const path of paths){
    const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true});
    page.setDefaultTimeout(8000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const html=fs.readFileSync((before?'before/':'')+path,'utf8');
    await page.route('**/*',r=>r.request().url()==='https://test.invalid/'?r.fulfill({contentType:'text/html',body:html}):r.abort());
    await page.addInitScript(()=>localStorage.setItem('object-detective-guide-complete-v1','yes'));
    const mock=async (copy)=>page.evaluate(({copy,independent})=>{
      const make=(imageDataUrl,title)=>({imageDataUrl,title,sourceUrl:'https://commons.wikimedia.org/wiki/File:'+title+'.jpg',credit:'Regression fixture',categoryOnly:true,score:-1});
      searchReferenceCatalogue=async()=>({...make(copy,'AdditionalOriginal'),alternatives:[make(independent,'SeparateFixture')]});
      window.identificationRequests=0;
      odAiFetch=async()=>{window.identificationRequests++;throw Error('Unexpected service request')};
    },{copy,independent});
    const check=async label=>{
      await page.waitForFunction(()=>['visual-user-photo','visual-reference-image'].every(id=>{const im=document.getElementById(id);return im.naturalWidth>0&&im.offsetWidth>0}));
      await page.waitForFunction(()=>/AdditionalOriginal|SeparateFixture/.test(document.getElementById('visual-reference-note').textContent));
      const state=await page.evaluate(()=>({
        note:document.getElementById('visual-reference-note').textContent,
        source:document.getElementById('visual-reference-image').src,
        calls:window.identificationRequests,
        photos:selectedFiles.length,
        signatures:selectedFiles.filter(f=>odReferenceSignatures.has(f)).length
      }));
      assert.match(state.note,before?/AdditionalOriginal/:/SeparateFixture/);
      assert.equal(state.calls,0);
      assert.equal(state.photos,2);
      if(!before){
        assert.equal(state.source,independent);
        assert.equal(state.signatures,2);
        for(const id of ['visual-user-photo','visual-reference-image']){
          await page.locator('#'+id).click();
          await page.waitForFunction(id=>document.getElementById('od-zoom-photo').naturalWidth>0&&document.getElementById('od-zoom-photo').src===document.getElementById(id).src,id);
          await page.locator('#od-zoom-in').click();
          assert.ok(parseInt(await page.locator('#od-zoom-reset').textContent())>100);
          await page.locator('#od-zoom-close').click();
        }
      }
      console.log(before?'REPRODUCED':'PASS',path,label,state.signatures,state.note.slice(0,145));
    };
    try{
      await page.goto('https://test.invalid/');
      await page.locator('#od-bottom-nav button[data-page="identify"]').click();
      await page.locator('#gallery-file').setInputFiles(photos);
      await page.waitForFunction(()=>selectedFiles.length===2&&!identify.disabled);
      await mock(duplicate);
      await page.evaluate(async d=>{
        const key=await fingerprintFiles(selectedFiles);
        if(!key)throw Error('Missing photo fingerprint');
        localStorage.setItem(CONFIRMED_RESULTS_KEY,JSON.stringify({[key]:{...d,photo_set_key:key}}));
      },data);
      await page.locator('#identify').click();
      await check('confirmed photo-set cache');
      // Persist real, compressed original angles, then reload the page.
      const savedId=await page.evaluate(async d=>{await saveInvestigation({...d});return readHistory()[0].id},data);
      await page.reload();
      const restoredCopy=await page.evaluate(async id=>{
        const saved=await readHistoryPhotos(id);
        if(saved.length!==2)throw Error('Missing original angles in History');
        return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(saved[1].blob)});
      },savedId);
      await mock(restoredCopy);
      await page.locator('#od-bottom-nav button[data-page="history"]').click();
      await page.locator('.history-item').first().click();
      await check('saved History after reload');
      assert.equal(await page.evaluate(()=>readHistory().length),1);
      if(!before){
        // Simulate the unconfirmed Nikon result. Only the label is under test.
        await page.evaluate(async imageDataUrl=>{
          searchReferenceCatalogue=async()=>({imageDataUrl,title:'Nikon-D200-and-Lens.jpg',sourceUrl:'https://commons.wikimedia.org/wiki/File:Nikon-D200-and-Lens.jpg',credit:'Fixture'});
          await loadVisualReference({object:'Nikon DSLR',brand:'Nikon',model:'Unknown',exact_match_status:'not_confirmed'},document.getElementById('result'));
        },independent);
        await page.waitForFunction(()=>document.querySelector('#visual-reference-note').textContent.includes('Your model is unconfirmed. Nikon-D200'));
        assert.equal(await page.locator('#visual-reference-image').isVisible(),true);
        console.log('Unconfirmed model label PASS',path);
      }
      await page.locator('.od-new-investigation').first().click();
      assert.equal(await page.locator('#visual-reference-image').isVisible(),false);
      assert.equal(await page.evaluate(()=>selectedFiles.length),0);
      assert.deepEqual(errors,[]);
    }finally{await page.close()}
  }
}finally{await browser.close()}
