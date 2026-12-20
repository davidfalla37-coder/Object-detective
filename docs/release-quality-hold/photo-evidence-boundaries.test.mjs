import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {pathToFileURL} from 'node:url';
import {originalPhotoEvidence as original} from './original-photo-evidence.mjs';
const row=(photoIndex,text)=>({photoIndex,text});
test('direct original OCR is bound to the actual submitted photo count',()=>{
 const valid=[row(0,'Sony'),row(1,'CFI-ZCT2W')];
 assert.deepEqual(original(valid,2,2),valid);
 assert.deepEqual(original(valid,undefined,2),valid);
 for(const invalid of [
  [row(2,'Sony CFI-ZCT2W')],[row(-1,'Sony CFI-ZCT2W')],[row('0','Sony CFI-ZCT2W')],
  [{text:'Sony CFI-ZCT2W'}], [row(0,'Sony'),row(1,123)]
 ])assert.deepEqual(original(invalid,2,2),[]);
 assert.deepEqual(original(valid,3,2),[]);
 assert.deepEqual(original(valid,16,2),[]);
});
test('structured groups cannot reassign a label to a different sheet or duplicate a photo',()=>{
 const rows=[{photoIndex:0,originalPhotos:[row(0,'Sony'),row(1,'CFI-ZCT2W')]},{photoIndex:1,originalPhotos:[row(3,'Made in China')]}];
 assert.deepEqual(original(rows,6,2),[row(0,'Sony'),row(1,'CFI-ZCT2W'),row(3,'Made in China')]);
 for(const first of [
  {photoIndex:0,originalPhotos:[row(3,'wrong sheet')]},
  {photoIndex:0,originalPhotos:[row(0,'Sony'),row(0,'CFI-ZCT2W')]},
  {photoIndex:0,text:'Photo 1: Sony'}
 ])assert.deepEqual(original([first,rows[1]],6,2),[]);
});
test('captured text containing a numbered photo phrase stays inside its own structured photo',()=>{
 const a=row(0,'Sony product documentation\nPhoto 2: Printed illustration');
 const rows=[{photoIndex:0,originalPhotos:[a,row(1,'CFI-ZCT2W')],text:'legacy text'},{photoIndex:1,originalPhotos:[]}];
 assert.deepEqual(original(rows,6,2),[a,row(1,'CFI-ZCT2W')]);
});
test('legacy grouped and ungrouped clients retain their valid evidence',()=>{
 assert.deepEqual(original([{photoIndex:0,text:'Photo 1: Sony\nPhoto 2: CFI-ZCT2W'},{photoIndex:1,text:'Photo 4: Made in China'}],6,2),[row(0,'Sony'),row(1,'CFI-ZCT2W'),row(3,'Made in China')]);
 const many=Array.from({length:15},(_,i)=>row(i,'Mark '+i));
 assert.deepEqual(original(many,15,15),many);
});
test('Pro producer keeps all 15 original OCR rows with structured boundaries',()=>{
 const h=fs.readFileSync(process.env.OD_PRO,'utf8');
 const a=h.indexOf('function proGroupEvidence('),b=h.indexOf('\n}',a)+2;
 const group=vm.runInNewContext(h.slice(a,b)+'\nproGroupEvidence');
 const originals=Array.from({length:15},(_,i)=>row(i,String(i).padEnd(1799,'x')));
 const groups=group(originals,15);assert.equal(groups.length,5);
 assert.equal(groups[0].originalPhotos.length,3);
 assert.deepEqual(original(groups,15,5),originals);
});
test('identity engine cannot establish an exact maker/model from different originals',async()=>{
 const {strictOcrIdentity}=await import(pathToFileURL(process.env.OD_IDENTITY_ENGINE).href);
 const {formatExtractedEvidence}=await import(pathToFileURL(process.env.OD_IDENTITY_OCR).href);
 const p={brand:'Sony',object:'Sony DualSense controller',model_number:'CFI-ZCT2W',exact_match_evidence:'The controller model is CFI-ZCT2W'};
 const grouped=[{photoIndex:0,originalPhotos:[row(0,'Sony'),row(1,'CFI-ZCT2W')]},{photoIndex:1,originalPhotos:[]}];
 assert.equal(strictOcrIdentity(p,null,formatExtractedEvidence(original(grouped,6,2))),null);
 grouped[0].originalPhotos=[row(0,'Sony CFI-ZCT2W')];
 assert.deepEqual(strictOcrIdentity(p,null,formatExtractedEvidence(original(grouped,6,2))),{brand:'Sony',code:'CFI-ZCT2W'});
});
