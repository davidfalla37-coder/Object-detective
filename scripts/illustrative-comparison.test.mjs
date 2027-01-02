import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const cases=[
 ['Goldcity keyed padlock with three keys','padlock'],
 ['Drafting compass','drawing compass'],
 ['Metal kitchen box grater with slicing slots','box grater'],
 ['Meopta roof-prism binoculars','binoculars'],
 ['Transverse ceramic ocarina marked AC (Alto C)','ocarina'],
 ['Faceted metal plumb bob with suspension cord','plumb bob'],
 ['Two-handled wooden rolling pin','rolling pin'],
 ['Ribbed metal sewing thimble','thimble'],
 ['Glass French press coffee maker (cafetiere) with a polished metal frame','french press'],
 ['Two-handled enamelware kitchen colander with raised ring foot','colander'],
 ['Hinged wire egg slicer','egg slicer'],['Vernier marine sextant','sextant'],
 ['Model N902-T Simplex Trig slide rule','slide rule'],
 ['William Whiteley 332 fabric pinking shears','pinking shears'],
 ['Wooden pyramid wind-up pendulum metronome with removable front cover','metronome'],
 ['Wooden box mbira-style thumb piano','mbira'],
 ['Three wine corkscrews: black twist-pull with stand and probable foil cutter, wooden screw-pull','corkscrew'],
 ['Freestanding screw-press nutcracker','nutcracker'],
 ['Decorative framed hourglass (sandglass)','hourglass'],
 ['Pair of adjustable woodworking spokeshaves','spokeshave'],
 ['Handheld wire potato masher','potato masher'],
 ['Flat mechanical abacus with captive sliding counters','abacus']
];
for(const path of ['app/src/main/assets/index-2.html','editions/pro/app/src/main/assets/index-2.html','editions/ios/index.html']){
 const h=fs.readFileSync(path,'utf8');
 const guard=h.indexOf('function odCatalogueCandidate(')>h.indexOf('let referenceRetryContext')?h.slice(h.indexOf('function odCatalogueCandidate('),h.indexOf('function odShowCatalogueCandidate(')):'';
 const f=vm.runInNewContext(guard+h.slice(h.indexOf('function refWords('),h.indexOf('let referenceRetryContext'))+'\n({refCategoryExamples,searchReferenceCatalogue})',{URL,navigator:{onLine:false}});
 const input={confidence:.98,brand:'Unknown',model:'Unknown',exact_match_status:'not_confirmed'};
 for(const [object,type] of cases)test(path+' local '+type,async()=>{
   const data={...input,object};
   const hit=await f.searchReferenceCatalogue(data,object,true);
   assert.equal(hit.categoryOnly,true);
   assert.equal(hit.title.toLowerCase(),type+' example only');
   assert.match(hit.sourceUrl,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
   assert.match(hit.credit,/CC BY|Public domain/);
   assert.equal(Buffer.from(hit.imageDataUrl.split(',')[1],'base64').toString('ascii',8,12),'WEBP');
   for(const override of [{confidence:.6},{identity_model_disputed:true},{identity_evidence_blocked:true},{object:'Replacement part for '+object}])
     assert.equal(f.refCategoryExamples({...data,...override}).length,0);
 });
 test(path+' restrict the comparison to the illustrated tool',()=>{
   const object='Circle cutter with a separate drafting compass';
   const hit=f.refCategoryExamples({...input,object})[0];
   assert.equal(hit.categoryOnly,true);
   assert.match(hit.title,/Drawing compass only/);
   for(const candidate of [{object,confidence:.5},{object,identity_evidence_blocked:true},{object:'Case compatible with a separate drafting compass'},{object:'Padlock key'},{object:'Tripod adapter for binoculars'},{object:'Replacement box grater handle'}])
     assert.equal(f.refCategoryExamples({...input,...candidate}).length,0);
 });
 test(path+' reject ambiguous and accessory photos',()=>{
   for(const object of ['wire rope thimble','rolling pin stand','French press gasket','ocarina sheet music','nutcracker soldier','hourglass pendant','metronome app','sextant case','pinking shears and egg slicer','spokeshave blade'])
     assert.equal(f.refCategoryExamples({...input,object}).length,0);
 });
}

for(const path of ['app/src/main/assets/index-2.html','editions/pro/app/src/main/assets/index-2.html','editions/ios/index.html']){
 test(path+' reuse only the selected single file at the original resolution',async()=>{
   const html=fs.readFileSync(path,'utf8');
   const calls=[],window={};
   const code=html.slice(html.indexOf('const readyPhotos='),html.indexOf('async function encodePhotoEvidence('));
   const api=vm.runInNewContext(code+'\n({warmPhotoEvidence,preparePhotoEvidence})',{
     window,AbortController,DOMException,
     encodePhotoEvidence:async(files,side)=>{
       calls.push([files.length,side]);
       return {images:files.map(f=>f.id),ocrInputs:[{text:'label'}]};
     }
   });
   const one={id:'first'},two={id:'second'},ctl=new AbortController();
   api.warmPhotoEvidence(one);
   api.warmPhotoEvidence(one);
   const run=(files,side=1800)=>api.preparePhotoEvidence(files,side,ctl.signal);
   const first=await run([one]);
   first.images[0]='modified';
   first.ocrInputs[0].text='changed';
   const fresh=await run([one]);
   assert.equal(fresh.images[0],'first');
   assert.equal(fresh.ocrInputs[0].text,'label');
   assert.equal((await run([two])).images[0],'second');
   await run([one,two]);await run([one],1200);
   window.AndroidOcr={extractText(){}};
   await run([one]);
   assert.deepEqual(calls,[[1,1800],[1,1800],[2,1800],[1,1200],[1,1800]]);
   delete window.AndroidOcr;
   ctl.abort();
   await assert.rejects(run([one]),{name:'AbortError'});
 });
}
