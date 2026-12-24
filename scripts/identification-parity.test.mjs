import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { originalPhotoEvidence } from '../supabase/functions/investigate-object-free-preview/original-photo-evidence.mjs';
const slugs=['investigate-object-free-preview','investigate-object-preview','investigate-object'];
const engines=slugs.map(slug=>fs.readFileSync('supabase/functions/'+slug+'/index.ts','utf8'));
function mainAnalysis(s){
 const begin=s.indexOf('    const openAIResponse = await fetch(',s.indexOf('    const grouped ='));
 const end=s.indexOf('    const normalized = normalizeResult(parsed);',begin);
 assert.ok(begin>=0 && end>begin);
 return s.slice(begin,end).split('\n').filter(l=>!l.includes('The first supplied image sheets contain numbered panels')).join('\n');
}
test('the active identification prompt, model, structured result and response parser stay identical',()=>{
 for(const engine of engines){
   assert.equal(mainAnalysis(engine),mainAnalysis(engines[0]));
   assert.match(engine,/strictOcrIdentity\(normalized, null, ocrEvidence\)/);
   assert.match(engine,/guardDirectResult\(normalized, confirmedOcr, originals\)/);
   assert.match(engine,/enforceExactModelEvidence\(result, normalized, parsed, originals\)/);
   assert.match(engine,/withPreviewCatalogue\(withAutomotiveReference\(modelChecked, modelEvidenceRows\), modelEvidenceRows\)/);
 }
});
test('the literal model-evidence guard stays byte-identical on every route',()=>{
 const helpers=slugs.map(slug=>fs.readFileSync('supabase/functions/'+slug+'/exact-model-evidence.mjs','utf8').trim());
 for(const helper of helpers)assert.equal(helper,helpers[0]);
});
test('Free and live keep five originals; Pro permits fifteen and maintains reference route',()=>{
 for(const i of [0,2])assert.match(engines[i],/rawImages\.length > 5/);
 assert.match(engines[1],/rawImages\.length > 15/);
 for(const i of [1,2])assert.match(engines[i],/body\.mode === "reference-search"/);
 for(const engine of engines)assert.match(engine,/body\.mode === "chat"/);
});
test('fifteen raw photo OCR rows stay distinct; three-panel sheets preserve original boundaries',()=>{
 const raw=Array.from({length:15},(_,i)=>({photoIndex:i,text:'Mark '+i}));
 assert.deepEqual(originalPhotoEvidence(raw,15,15),raw);
 const sheets=Array.from({length:5},(_,i)=>({photoIndex:i,text:[1,2,3].map(j=>'Photo '+(i*3+j)+': Mark '+(i*3+j-1)).join('\n')}));
 assert.deepEqual(originalPhotoEvidence(sheets,15,5),raw);
 assert.deepEqual(originalPhotoEvidence(sheets,16,5),[]);
 const mixed=structuredClone(sheets);mixed[0].text='Photo 5: stray mark';assert.deepEqual(originalPhotoEvidence(mixed,15,5),[]);
});

