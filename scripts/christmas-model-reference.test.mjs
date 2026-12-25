import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const profiles=[
 ['Free','app/src/main/assets/index-2.html','free/app/src/main/assets/index-2.html'],
 ['Pro','editions/pro/app/src/main/assets/index-2.html','pro/app/src/main/assets/index-2.html'],
 ['iPhone wrapper','editions/ios/app/src/main/assets/index-2.html','ios/app/src/main/assets/index-2.html'],
 ['iPhone web','editions/ios/index.html','ios/index.html']
];
const replies=JSON.parse(fs.readFileSync('release-gate/real-photo-accuracy-20261225-results.json','utf8'));
const sha='d633cafe2a02b630419553a7dca2d54a81c9e552';
const emptyFetch=async()=>({ok:true,status:200,json:async()=>({query:{pages:{}},results:[],entities:{}})});
function selector(html){
 const start=html.indexOf('function refWords('),end=html.indexOf('let referenceRetryContext',start);
 assert.ok(start>=0&&end>start);
 const guardStart=html.indexOf('function odCatalogueCandidate(');
 const guard=guardStart>end?html.slice(guardStart,html.indexOf('function odShowCatalogueCandidate(',guardStart)):'';
 return vm.runInNewContext(guard+'\n'+html.slice(start,end)+'\n({refCategoryExamples,refManufacturerPage,refExactQuery,refCandidate,refTypeExampleCandidate,refKnownCatalogue,refDualSenseFamily,refImageSource,searchReferenceCatalogue})',{URL,URLSearchParams,AbortController,setTimeout,clearTimeout,fetch:emptyFetch,navigator:{onLine:true},odReferenceLead:()=>'',odLikelyFamilyQuery:()=>''});
}
for(const [name,source,packaged] of profiles){
 test(name+' real AI response replay: all three Omron results retain precise search, official link, honest type-only fallback',async()=>{
  const api=selector(fs.readFileSync(source,'utf8'));
  for(const id of ['free-omron','pro-omron','ios-omron']){
   const d=replies[id];
   assert.match(api.refExactQuery(d),/Omron BF-212/i);
   assert.equal(api.refManufacturerPage(d)?.url,'https://www.omron-healthcare.co.uk/products/bf212');
   const type=api.refCategoryExamples(d)[0];assert.equal(type.categoryOnly,true);assert.match(type.title,/different make and model/i);assert.match(type.credit,/Netpilots.*CC BY 3.0 CH/);
   assert.equal(api.refManufacturerPage({...d,object:'Omron BF-214 body composition scale',model:'BF-214',model_number:'BF-214'}),null);
   const resolved=await api.searchReferenceCatalogue(d,d.object);
   assert.equal(resolved.categoryOnly,true);assert.equal(resolved.sourceUrl,type.sourceUrl);
   for(const bad of [{...d,confidence:.5},{...d,identity_evidence_blocked:true},{...d,identity_model_disputed:true},{...d,object:'Omron replacement scale part'}])assert.equal(api.refCategoryExamples(bad).length,0);
  }
  assert.ok(api.refDualSenseFamily(replies['pro-service-controller'])?.familyOnly);
  assert.ok(api.refKnownCatalogue(replies['production-watch'])?.familyOnly);
 });
 test(name+' original verified photo remains decodable from candidate package',{skip:!fs.existsSync(packaged)},()=>{
  const html=fs.readFileSync(packaged,'utf8'),api=selector(html);
  const d=replies['free-omron'],candidate=api.refCategoryExamples(d)[0],uri=api.refImageSource(candidate);
  assert.ok(uri);
  const bytes=uri.startsWith('data:')?Buffer.from(uri.split(',')[1],'base64'):fs.readFileSync('ios/'+uri);
  assert.equal(bytes.length,888362);assert.equal(createHash('sha1').update(bytes).digest('hex'),sha);
 });
}
