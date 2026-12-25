import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {stripTypeScriptTypes} from 'node:module';
import {legacyReferenceCandidate as productionReferenceCandidate} from '../supabase/functions/investigate-object/legacy-reference-photo.mjs';
import {legacyReferenceCandidate as proReferenceCandidate} from '../supabase/functions/investigate-object-preview/legacy-reference-photo.mjs';
const files=['app/src/main/assets/index-2.html','editions/pro/app/src/main/assets/index-2.html','editions/ios/app/src/main/assets/index-2.html','editions/ios/app/src/main/assets/index.html','editions/ios/index.html'];
const media=(title,desc='',extra={})=>({title:'File:'+title+'.jpg',imageinfo:[{url:'https://upload.wikimedia.org/original.jpg',thumburl:'https://upload.wikimedia.org/thumb.jpg',mime:'image/jpeg',extmetadata:{Artist:{value:'Creator'},LicenseShortName:{value:'CC BY-SA 4.0'},ImageDescription:{value:desc}},...extra}]});
for(const file of files){
 const h=fs.readFileSync(file,'utf8');
 const end=h.indexOf('async function searchReferenceCatalogue(');
 const catalogueGuard=h.indexOf('function odCatalogueCandidate(')>end?h.slice(h.indexOf('function odCatalogueCandidate('),h.indexOf('function odShowCatalogueCandidate(')):'';
 const r=vm.runInNewContext(catalogueGuard+'\n'+h.slice(h.indexOf('function refWords('),end)+'\n({refCandidate,refVariantCompatible,refFamilySpec,refFamilyCandidate})',{URL});
 const scale={brand:'Omron',object:'Omron BF-212 body composition scale',model:'BF-212',model_number:'BF-212',confidence:.99,exact_match_status:'likely'};
 test(file+' — a different model in the title cannot be rescued by a matching description',()=>{
  for(const name of ['Omron BF214 body composition scale','Omron BF 2120 body composition scale','Omron BF-214 and BF-212 body composition scales']){
   const p=media(name,'Compare with Omron BF-212 body composition scale');
   assert.equal(r.refVariantCompatible(scale,p.title),false);
   assert.equal(r.refCandidate(scale,p),null);
   assert.equal(r.refFamilyCandidate(scale,p),null);
  }
  assert.ok(r.refCandidate(scale,media('Omron BF 212 body composition scale')));
  assert.ok(r.refCandidate({...scale,model:'BF212',model_number:'BF212'},media('Omron BF-212 body composition scale')));
  assert.ok(r.refCandidate(scale,media('Omron body composition scale','Omron BF-212 digital scale')));
 });
 test(file+' — compact, hyphen and space spellings retain an honest Omron family reference',()=>{
  for(const code of ['BF212','BF-212','BF 212','HBF-212-EW']){
   const d={...scale,object:'Omron '+code+' body composition scale',model:code,model_number:code};
   assert.equal(r.refFamilySpec(d)?.query,'Omron BF212 scale');
   assert.ok(r.refFamilyCandidate(d,media('Omron BF-212 body composition scale'))?.familyOnly);
  }
 });
 test(file+' — unrelated digits and another brand do not cause false model-code conflicts',()=>{
  const d={brand:'Sony',object:'Sony camera ILCE-6000',model_number:'ILCE-6000'};
  assert.equal(r.refVariantCompatible(d,'File:Sony ILCE-6000 camera 2021.jpg'),true);
  assert.equal(r.refVariantCompatible(d,'File:Sony ILCE-6100 camera.jpg'),false);
  const buds={brand:'Samsung',object:'Samsung Galaxy Buds3 Pro wireless earbuds',model_number:'SM-R630'};
  assert.equal(r.refVariantCompatible(buds,'File:Samsung SMR630 earbuds.jpg'),true);
  assert.equal(r.refVariantCompatible(buds,'File:Samsung SM-R530 earbuds.jpg'),false);
 });
}
for(const slug of ['investigate-object-preview','investigate-object']){
 const path='supabase/functions/'+slug+'/index.ts';
 const h=fs.readFileSync(path,'utf8');
 const src=h.slice(h.indexOf('async function fetchReferencePhoto('),h.indexOf('Deno.serve(',h.indexOf('async function fetchReferencePhoto(')));
 let pages=[],calls=0;
 const fn=vm.runInNewContext(stripTypeScriptTypes(src)+'\nfetchReferencePhoto',{URL,URLSearchParams,AbortSignal,console,legacyReferenceCandidate:slug==='investigate-object'?productionReferenceCandidate:proReferenceCandidate,fetch:async()=>{calls++;return Response.json({query:{pages:Object.fromEntries(pages.map((p,i)=>[i,p]))}})}});
 test(slug+' — skip wrong partial model and broken metadata, return subsequent legitimate image',async()=>{
  pages=[media('Omron BF2120 scale'),media('Omron BF-212 scale','',{thumburl:'invalid',url:'invalid'}),media('Omron BF-212 scale')];calls=0;
  const r=await fn('Omron BF212 scale');
  assert.match(r.title,/Omron BF-212 scale\.jpg/);assert.match(r.imageUrl,/upload.wikimedia.org/);assert.equal(calls,1);
 });
 test(slug+' — reject incorrect model, restricted licence, non-photographic formats and foreign URLs',async()=>{
  pages=[media('Omron BF2120 scale'),media('Omron BF-212 scale','',{url:'https://evil.example/a.jpg',thumburl:'https://evil.example/a.jpg'}),media('Omron BF-212 manual','',{mime:'application/pdf'}),media('Omron BF-212 scale','',{extmetadata:{Artist:{value:'Creator'},LicenseShortName:{value:'All rights reserved'}}})];calls=0;
  assert.equal(Object.keys(await fn('Omron BF212 scale')).length,0);assert.equal(calls,1);
 });
}
