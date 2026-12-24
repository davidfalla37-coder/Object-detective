import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const h=fs.readFileSync('app/src/main/assets/index-2.html','utf8');
const between=(a,b)=>h.slice(h.indexOf(a),h.indexOf(b,h.indexOf(a)));
const cat='';
const core=between('function refWords(','let referenceRetryContext').replace('/*OD_PACKAGED_REFERENCE_PHOTOS*/{}','{meganeRear:"data:image/jpeg;base64,AA==",meganeFront:"data:image/jpeg;base64,AQ==",dualSense:"data:image/png;base64,Ag==",gShockGA2000:"data:image/jpeg;base64,Aw==",starterBattery:"data:image/jpeg;base64,BA=="}');
const fixture={brand:'Renault',object:'Renault Mégane R.S. three-door performance hatchback',category:'Passenger car / hot hatch',model:'Mégane R.S.',exact_match_status:'likely',exact_match_confidence:74};
const ctx={URL,odCatalogueCandidate:()=>null,odVerifiedCatalogueModel:()=>null,odReferenceLead:()=>'',navigator:{onLine:true},fetch:()=>{throw Error('must not fetch for an already reviewed family image')}};
const f=vm.runInNewContext(cat+'\n'+core+'\n({refVehicleFamily,refVehicleFamilyMatch,refCandidate,refCategoryExamples,searchReferenceCatalogue})',ctx);
const page=(title,license='CC BY-SA 4.0')=>({title:'File:'+title+'.jpg',imageinfo:[{url:'https://upload.wikimedia.org/example.jpg',extmetadata:{Artist:{value:'Creator'},LicenseShortName:{value:license}}}]});
test('actual Pro result without generation still produces labelled reference, never changes identity',async()=>{
 const d=Object.freeze({...fixture}); const result=await f.searchReferenceCatalogue(d,d.object);
 assert.equal(result.familyOnly,true);assert.match(result.title,/rear view/);assert.match(result.title,/not verified/);
 assert.match(result.imageDataUrl,/AA==$/); assert.equal(result.alternatives.length,1);
 assert.match(result.alternatives[0].title,/front view/);assert.equal(d.exact_match_confidence,74);
});
test('generation and whole vehicle boundaries are not relaxed into parts, toys, other makes or variants',()=>{
 for(const d of [{...fixture,object:'Renault Megane RS brake disc',is_vehicle_part:true},{...fixture,object:'Renault Megane RS model car',category:'Toy'},{...fixture,object:'Renault Megane RS battery'},{...fixture,object:'Renault Megane IV RS 300'},{...fixture,object:'Renault Megane II RS 225'},{brand:'Ford',object:'Ford Focus RS hatchback'}]){
 assert.equal(f.refVehicleFamily(d),null,d.object);
 assert.equal(f.refCategoryExamples(d).length,0,d.object);
 }
 assert.equal(f.refCandidate(fixture,page('Renault Megane III RS dashboard')),null);
 assert.equal(f.refCandidate(fixture,page('Renault Megane III')),null);
 assert.equal(f.refCandidate(fixture,page('Renault Megane III RS','All rights reserved')),null);
 const pic=f.refCandidate(fixture,page('Renault Megane III RS'));assert.ok(pic?.familyOnly);
});
test('previously reviewed battery, console controller and watch photos remain available without API requests',async()=>{
 for(const [d,suffix] of [[{object:'Car starter battery'},'BA=='],[{object:'Sony DualSense controller',brand:'Sony',model:'DualSense',exact_match_status:'likely'},'Ag=='],[{object:'Casio G-Shock wristwatch',brand:'Casio',model_number:'GA-2000'},'Aw==']]){
 const result=await f.searchReferenceCatalogue(d,d.object);assert.ok(result.imageDataUrl.endsWith(suffix),d.object);
 }
});
