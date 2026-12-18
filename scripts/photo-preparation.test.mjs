import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const h=fs.readFileSync('app/src/main/assets/index-2.html','utf8');
const code=(start,end)=>h.slice(h.indexOf(start),h.indexOf(end,h.indexOf(start)));
test('photo preparation bounds memory and preserves both OCR views for every photo',async()=>{
 let live=0,peak=0;
 class Photo{
  constructor(id){this.id=id;this.width=2400;this.height=1800;peak=Math.max(peak,++live)}
  removeAttribute(){live--}
 }
 const ctx={HTMLImageElement:Photo,loadImage:async id=>new Photo(id),DOMException,
 document:{createElement:()=>({getContext(){return {drawImage:image=>{this.id=image.id}}},toDataURL(){return String(this.id)}})}};
 const prepare=vm.runInNewContext(code('async function preparePhotoEvidence','async function buildOcrDetailCrops')+';preparePhotoEvidence',ctx);
 const files=Array.from({length:h.includes('const PRO_PHOTO_LIMIT=15')?15:5},(_,i)=>i);
 const {images,ocrInputs}=await prepare(files,1200,{aborted:false});
 assert.deepEqual(Array.from(images),files.map(String));
 assert.deepEqual(Array.from(ocrInputs,x=>[x.photoIndex,x.image]),files.flatMap(id=>[[id,String(id)],[id,String(id)]]));
 assert.equal(peak,2);assert.equal(live,0);
 await assert.rejects(prepare(files,1200,{aborted:true}),{name:'AbortError'});
});
test('offline starter battery example is labelled and skips network searches',async()=>{
 const js=code('function refPrimaryObject(','function refVehicleSearchBrand(').replace('/*OD_PACKAGED_REFERENCE_PHOTOS*/{}','{starterBattery:"data:image/jpeg;base64,AA==",renaultBattery:"data:image/jpeg;base64,AQ=="}');
 const search=vm.runInNewContext(js+'\n'+code('async function searchReferenceCatalogue(','let referenceRetryContext')+';searchReferenceCatalogue',{navigator:{onLine:false},refKnownCatalogue:()=>null});
 const result=await search({object:'Renault stop-start car battery'},'battery');
 assert.equal(result.categoryOnly,true);assert.equal(result.alternatives.length,1);
 assert.match(result.imageDataUrl,/AQ==$/);
});