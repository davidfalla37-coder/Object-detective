import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const h=fs.readFileSync('app/src/main/assets/index-2.html','utf8');
for(const m of h.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi))if(m[1].trim())new vm.Script(m[1]);
const a=h.indexOf('function odResultSummary('),b=h.indexOf('function render(data,saveResult=true)',a);
const ca=h.indexOf('function odCatalogueCandidate('),cb=h.indexOf('function refManufacturerPage(',ca);
assert.ok(ca>=0&&cb>ca);
const f=vm.runInNewContext(h.slice(ca,cb)+'\n'+h.slice(a,b)+'\n({odResultSummary,odCompactValue,odLikelyFamilyQuery,odHistoryReference})',{URL});
test('compact display retains original identification and estimate text',()=>{
 const s=f.odResultSummary({object:'Oral-B rechargeable oscillating electric toothbrush with detachable round brush head'});
 assert.equal(s.text,'Oral-B electric toothbrush');assert.match(s.full,/detachable/);
 assert.equal(f.odResultSummary({object:'Amazon Fire TV remote (likely 2nd generation)'}).text,'Amazon Fire TV remote (likely 2nd generation)');
 const v=f.odCompactValue('£5–£12 (GBP), approximate UK private-sale value as shown');assert.equal(v.text,'£5–£12');assert.match(v.full,/approximate/);
 assert.equal(f.odCompactValue('Unknown (GBP)').text,'Unknown (GBP)');
});
test('likely model search does not manufacture a model from uncertainty',()=>{
 assert.equal(f.odLikelyFamilyQuery({brand:'Amazon',model:'Alexa Voice Remote (2nd generation, likely)',exact_match_status:'likely'}),'Amazon Alexa Voice Remote (2nd generation)');
 assert.equal(f.odLikelyFamilyQuery({brand:'Amazon',model:'Alexa Voice Remote',exact_match_status:'not_confirmed'}),'');
});
test('history must use its own photo or no photo, never a different investigation',()=>{
 const other={name:'other.jpg'},saved='data:image/jpeg;base64,AAAA';
 assert.equal(f.odHistoryReference({history_item_id:'123',history_thumbnail:saved},[other],'blob:other').saved,saved);
 assert.equal(f.odHistoryReference({history_item_id:'123'},[other],'blob:other').saved,'');
 assert.equal(f.odHistoryReference({},[other],'').file,other);
});
test('shared result and reference safeguards are connected to the actual UI',()=>{
 assert.match(h,/odApplyCompactResult\(display\);/);
 assert.match(h,/odHistoryReference\(data,selectedFiles,/);
 assert.match(h,/odLikelyFamilyQuery\(target\)/);
 assert.match(h,/function refVariantCompatible\(/);
 assert.match(h,/refDesignCandidate\(target,p\)/);
});

test('new catalogue maker references are validated without trusting arbitrary URLs',()=>{
 const candidate={level:'candidate',brand:'Hiflofiltro',name:'HF116 motorcycle oil filter',type:'motorcycle oil filter',source:'https://www.hiflofiltro.com/catalogue/filter/hf116'};
 assert.match(f.odLikelyFamilyQuery({catalogue_match:candidate}),/HF116/);
 assert.equal(f.odLikelyFamilyQuery({catalogue_match:{...candidate,source:'https://www.hiflofiltro.com.evil.example/hf116'}}),'');
});

test('battery summary retains stop-start designation and full description',()=>{
 const s=f.odResultSummary({object:'Renault Hi-Life stop-start battery installed in its under-bonnet tray'});
 assert.equal(s.text,'Renault Hi-Life stop-start battery');assert.match(s.full,/under-bonnet tray/);
});
