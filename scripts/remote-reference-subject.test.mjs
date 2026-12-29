import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const files=['app/src/main/assets/index-2.html','editions/pro/app/src/main/assets/index-2.html','editions/ios/index.html','editions/ios/app/src/main/assets/index-2.html','editions/ios/app/src/main/assets/index.html'];
// Recreate the failing 29 Dec result with synthetic provider metadata, not
// an actual source-file title or a new network/model request.
const suspectCaption='Windows computer, blue light filter on, Wikipedia homepage, with XB1 controller as a remote input device Bluetooth-connected to the PC using Controller Companion.';
const page=(title,desc='',categories='')=>({title:'File:'+title+'.jpg',imageinfo:[{
 url:'https://upload.wikimedia.org/example.jpg',mime:'image/jpeg',extmetadata:{
 Artist:{value:'Example creator'},LicenseShortName:{value:'CC BY-SA 4.0'},
 ImageDescription:{value:desc},Categories:{value:categories}
 }}]});
const unknown={brand:'TCL',object:'TCL smart TV voice remote control',model:'Unknown',confidence:.99,exact_match_status:'unknown'};
const known={...unknown,model:'RC833A',model_number:'RC833A',part_number:'FMB1',exact_match_status:'likely'};
const openverse=(title)=>({id:'00000000-0000-0000-0000-000000000001',title,creator:'Example creator',category:'photograph',mature:false,license:'by-sa',license_version:'4.0',license_url:'https://creativecommons.org/licenses/by-sa/4.0/',thumbnail:'https://api.openverse.org/v1/images/00000000-0000-0000-0000-000000000001/thumb/',foreign_landing_url:'https://commons.wikimedia.org/wiki/File:Example.jpg'});
for(const file of files){
 const h=fs.readFileSync(file,'utf8');
 const end=h.indexOf('async function searchReferenceCatalogue(');
 const guard=h.indexOf('function odCatalogueCandidate(')>end?h.slice(h.indexOf('function odCatalogueCandidate('),h.indexOf('function odShowCatalogueCandidate(')):'';
 const f=vm.runInNewContext(guard+'\n'+h.slice(h.indexOf('function refWords('),end)+'\n({refCandidate,refVariantCompatible,refDesignCandidate,refFamilyCandidate,refNamedProductCandidate,refOpenverseCandidate})',{URL});
 test(file+' rejects TV/computer/controller scenes and caption-only remote matches',()=>{
   const unrelated=[
     page('TCL smart TV as Windows computer display',suspectCaption,'TCL smart TVs|Voice remote controls'),
     page('TCL smart TV with remote control','TCL smart TV voice remote control included'),
     page('TCL TV and remote control','Smart TV with voice remote control'),
     page('TCL smart TV screen showing a voice remote control app'),
     page('TCL smart TV remote input device','TCL smart TV remote control'),
     page('TCL smart TV remote control via Xbox controller','TCL smart TV voice remote control'),
     page('TCL smart TV remote control software','TCL smart TV voice remote control'),
     page('TCL TV remote control holder'),
     page('TCL TV remote control battery cover'),
     page('TCL TV remote control on smartphone')
   ];
   for(const p of unrelated){
     assert.equal(f.refVariantCompatible(unknown,p.title),false,p.title);
     for(const fn of [f.refCandidate,f.refDesignCandidate,f.refFamilyCandidate,f.refNamedProductCandidate])assert.equal(fn(unknown,p),null,p.title);
     assert.equal(f.refOpenverseCandidate(unknown,openverse(p.title.replace(/^File:|\.jpg$/g,''))),null,p.title);
   }
 });
 test(file+' permits actual remote subject, only as a design lead when model unknown',()=>{
   for(const p of [page('TCL smart TV voice remote control'),page('TCL TV remote control, front and back'),page('TCL TV remote handset')]){
     assert.equal(f.refVariantCompatible(unknown,p.title),true,p.title);
     assert.equal(f.refCandidate(unknown,p)?.designOnly,true,p.title);
   }
   const hit=f.refOpenverseCandidate(unknown,openverse('TCL smart TV voice remote control'));
   assert.equal(hit?.designOnly,true);
   assert.equal(f.refCandidate(unknown,page('Universal TV remote control','TCL smart TV voice remote control')),null);
 });
 test(file+' requires full model evidence in the title, not a matching caption or suffix',()=>{
   for(const p of [
     page('TCL RC833B FMB1 TV remote control','TCL RC833A FMB1 smart TV voice remote control'),
     page('TCL TV remote control','TCL RC833A FMB1 smart TV voice remote control'),
     page('TCL RC833A FMB5 TV remote control','TCL RC833A FMB1 smart TV voice remote control'),
     page('TCL RC833A FMB1 smart TV with remote control','TCL RC833A FMB1 smart TV voice remote control')
   ])assert.equal(f.refCandidate(known,p),null,p.title);
   assert.ok(f.refCandidate(known,page('TCL RC833A FMB1 TV remote control')));
   assert.equal(f.refCandidate(known,page('TCL RC833A TV remote control'))?.familyOnly,true);
 });
 test(file+' preserves unrelated types and a genuine exact-code remote photograph',()=>{
   const drill={brand:'Bosch',object:'Bosch cordless drill',model_number:'GSR18V',confidence:.99};
   assert.ok(f.refCandidate(drill,page('Bosch GSR18V cordless drill')));
   const remote={...unknown,model_number:'RC833A',model:'RC833A'};
   assert.ok(f.refCandidate(remote,page('TCL RC833A remote control')));
 });
}

for(const file of files.slice(0,3)){
 const h=fs.readFileSync(file,'utf8');
 const start=h.indexOf('function refWords('),end=h.indexOf('let referenceRetryContext=',start);
 const guard=h.indexOf('function odCatalogueCandidate(')>end?h.slice(h.indexOf('function odCatalogueCandidate('),h.indexOf('function odShowCatalogueCandidate(')):'';
 const bad=page('TCL smart TV used as Windows computer display',suspectCaption,'TCL smart TV|Voice remote controls');
 const good=page('TCL smart TV voice remote control');
 function search(pages,openverseResults=[]){
   const calls=[];
   const ctx={URL,URLSearchParams,AbortController,setTimeout,clearTimeout,
     navigator:{onLine:true},odReferenceLead:()=>'',odLikelyFamilyQuery:()=>'',fetch:async url=>{
       const u=new URL(url);calls.push(u.hostname);
       return Response.json(u.hostname==='api.openverse.org'?{results:openverseResults}:{query:{pages:Object.fromEntries(pages.map((p,i)=>[i,p]))}});
     }};
   const fn=vm.runInNewContext(guard+'\n'+h.slice(start,end)+'\nsearchReferenceCatalogue',ctx);
   return {run:()=>fn(unknown,unknown.object,true),calls};
 }
 test(file+' search pipeline cannot return a TV/controller scene as primary or alternative',async()=>{
   const none=search([bad],[openverse('TCL smart TV remote control via XB1 controller')]);
   const miss=await none.run();
   assert.ok(none.calls.includes('commons.wikimedia.org'));
   assert.ok(none.calls.includes('api.openverse.org'));
   assert.equal(miss.imageUrl,undefined);
   assert.equal(miss.sourceLead,'');
   assert.equal(miss.incomplete,false);
   const mixed=search([bad,good]);
   const hit=await mixed.run();
   assert.equal(hit.designOnly,true);
   assert.match(hit.title,/voice remote control/);
   assert.ok(hit.alternatives.every(p=>!/computer|controller scene/i.test(p.title)));
 });
}
