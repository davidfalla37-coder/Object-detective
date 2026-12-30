import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const paths=['app/src/main/assets/index-2.html','editions/pro/app/src/main/assets/index-2.html','editions/ios/index.html','editions/ios/app/src/main/assets/index-2.html','editions/ios/app/src/main/assets/index.html'];
const cases=JSON.parse(fs.readFileSync('release-gate/remaining-reference-replay-20261230.json','utf8'));
const media=(title,extra={})=>({title:'File:'+title+'.jpg',imageinfo:[{url:'https://upload.wikimedia.org/example.jpg',mime:'image/jpeg',extmetadata:{Artist:{value:'QA'},LicenseShortName:{value:'CC BY-SA 4.0'}},...extra}]});
const good=[
 ['01','automotive brake caliper','Honda automotive brake caliper'],
 ['02','programmable logic controller','Allen Bradley programmable logic controller'],
 ['03','single-board computer','Raspberry Pi single-board computer'],
 ['04','camera lens','Nikon camera lens'],
 ['05','British pre-decimal halfpenny','British halfpenny 1966'],
 ['06','maple leaf','Japanese maple leaf']
];
const bad=[
 ['01','bicycle brake caliper'],['01','Honda brake caliper repair kit'],['01','Ford brake caliper schematic'],['01','Honda brake caliper wheel'],['01','motorcycle brake caliper'],
 ['02','programmable logic controller programming cable'],['02','programmable logic controller control panel'],['02','programmable logic controller manual'],
 ['03','single-board computer carrier board'],['03','single-board computer case'],['03','single-board computer processor chip'],
 ['04','camera lens cap'],['04','camera lens hood'],['04','camera lens filter'],
 ['05','British halfpenny 1981'],['05','British halfpenny replica 1967'],['05','British halfpenny token 1967'],
 ['06','maple leaf flag'],['06','maple leaf coin'],['06','maple leaf ornament'],
];
const byId=id=>cases.find(c=>c.id===id).engine;
for(const path of paths){
 const h=fs.readFileSync(path,'utf8'),end=h.indexOf('async function searchReferenceCatalogue(');
 const guard=h.indexOf('function odCatalogueCandidate(')>end?h.slice(h.indexOf('function odCatalogueCandidate('),h.indexOf('function odShowCatalogueCandidate(')):'';
 const f=vm.runInNewContext(guard+'\n'+h.slice(h.indexOf('function refWords('),end)+'\n({refTypeExampleSpec,refTypeExampleCandidate,refCategoryExamples})',{URL});
 for(const [id,type,title] of good)test(path+' accepts appropriate example '+type,()=>{
   const d=byId(id);assert.equal(f.refTypeExampleSpec(d)?.query,type);
   const hit=f.refTypeExampleCandidate(d,media(title));assert.ok(hit);assert.equal(hit.categoryOnly,true);assert.ok(hit.score<0);
 });
 for(const [id,title] of bad)test(path+' rejects unrelated example '+title,()=>assert.equal(f.refTypeExampleCandidate(byId(id),media(title)),null));
 for(const [id,object] of [['01','Honda brake caliper piston'],['02','programmable logic controller programming cable'],['03','single-board computer carrier board'],['04','camera lens cap'],['05','British halfpenny token 1967'],['06','maple leaf coin']])test(path+' no fallback for '+object,()=>assert.equal(f.refTypeExampleSpec({...byId(id),object}),null));
 for(const id of ['01','02','05','06'])test(path+' reviewed category-only local fallback '+id,()=>{
  const rows=f.refCategoryExamples(byId(id));assert.equal(rows.length,1);assert.equal(rows[0].categoryOnly,true);assert.ok(rows[0].sourceUrl.startsWith('https://commons.wikimedia.org/wiki/File:'));assert.ok(rows[0].credit);assert.ok(rows[0].licenseUrl);assert.ok(rows[0].score<0);
 });
 for(const data of [{...byId('01'),identity_model_disputed:true},{...byId('02'),identity_evidence_blocked:true},{...byId('06'),confidence:.55}])test(path+' blocks unsafe uncertain fallback '+data.object,()=>{assert.equal(f.refTypeExampleSpec(data),null);assert.equal(f.refCategoryExamples(data).length,0)});
 const helper=vm.runInNewContext(h.slice(h.indexOf('const odReferenceSignatures='),h.indexOf('async function preparePhotoEvidence('))+'\n({odReferenceNearCopy})');
 const samples=Uint8Array.from({length:1728},(_,i)=>i%255);
 const a={aspect:1.33,rgb:samples,texture:65};
 for(const [name,b,expected] of [
  ['identical',a,true],['minor recompression',{...a,rgb:Uint8Array.from(samples,x=>Math.min(255,x+2))},true],
  ['resampled edge variation',{...a,rgb:Uint8Array.from(samples,(x,i)=>Math.min(255,x+(i<138?22:2)))},true],
  ['different printed detail',{...a,rgb:Uint8Array.from(samples,(x,i)=>i<220?(x<128?x+90:x-90):x)},false],
  ['different texture',{...a,texture:90},false],
  ['different scene',{...a,rgb:Uint8Array.from(samples,x=>255-x)},false],['different aspect',{...a,aspect:1.6},false],
  ['uniform image',{...a,texture:2},false],['unreadable',null,false],
 ])test(path+' near-copy '+name,()=>assert.equal(helper.odReferenceNearCopy(a,b),expected));
}
test('all iPhone wrapper files remain synchronized',()=>{const a=fs.readFileSync(paths[2],'utf8');for(const p of paths.slice(3))assert.equal(fs.readFileSync(p,'utf8'),a);});
