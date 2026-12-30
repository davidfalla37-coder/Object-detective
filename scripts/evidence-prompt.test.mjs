import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
for(const path of ["app/src/main/assets/index-2.html","editions/pro/app/src/main/assets/index-2.html","editions/ios/app/src/main/assets/index-2.html","editions/ios/index.html","editions/ios/app/src/main/assets/index.html"]){
 const src=readFileSync(path,'utf8');
 const ctx=vm.createContext({});
 const extract=name=>{const i=src.indexOf('function '+name+'(');assert.ok(i>=0);return src.slice(i,src.indexOf('\n}',i)+2)};
 for(const name of ['refPrimaryObject','refStarterBattery','odEvidencePrompt','odShowEvidencePrompt','odScore','confidenceLabel','odVerifiedCatalogueModel'])vm.runInContext(extract(name),ctx);
 test(path+' script parsing and integration',()=>{
   for(const [,body] of src.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi))new vm.Script(body);
   assert.ok(src.includes('odShowEvidencePrompt(data,printedConfirmed'));
   assert.ok(!src.includes('play.google.com/store/account/subscriptions'));
 });
 for(const [object,term] of Object.entries({'CV joint':'toothed','turbocharger':'assembly','SKF thrust bearing':'rim','relay':'voltage','car battery':'CCA','lithium phone battery':'voltage','remote with battery cover':'battery cover','watch':'case back','Galaxy Buds':'lid','remote control':'cover','Moka Express':'base','Penny Black':'authenticity'})){
   test(path+' '+object,()=>{
     assert.ok(ctx.odEvidencePrompt({object},false).includes(term));
     assert.equal(ctx.odEvidencePrompt({object},true),'');
   });
 }
 test(path+' conflict overrides catalogue and stale result',()=>{
   let note;
   ctx.document={createElement:()=>({setAttribute(){}}),getElementById:id=>id==='exact-match'?{closest:()=>({after:n=>note=n})}:note};
   const disputed={identity_model_disputed:true,exact_match_status:'exact',object:'battery'};
   assert.equal(ctx.odVerifiedCatalogueModel(disputed),null);
   ctx.odShowEvidencePrompt(disputed,true);
   assert.match(note.textContent,/Model unconfirmed/);
   ctx.odShowEvidencePrompt({object:'watch'},true);
   assert.ok(note.hidden);assert.equal(note.textContent,'');
   ctx.odShowEvidencePrompt({object:'vase',next_photo:'Show base'},false);
   assert.equal(note.hidden,false);assert.match(note.textContent,/Show base/);
 });
 test(path+' confidence boundaries',()=>{
   for(const value of [null,' ',false,[],undefined,-1,105])assert.equal(ctx.confidenceLabel(value),'Unknown');
   for(const [input,out] of [[0,'0%'],[0.87,'87%'],['91','91%']])assert.equal(ctx.confidenceLabel(input),out);
 });
}
