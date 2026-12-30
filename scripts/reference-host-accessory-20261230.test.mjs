// Separate regression test for the two discovered failure classes across every
// wrapper, Openverse and both legacy compatibility routes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {legacyReferenceCandidate as legacyLive} from '../supabase/functions/investigate-object/legacy-reference-photo.mjs';
import {legacyReferenceCandidate as legacyPro} from '../supabase/functions/investigate-object-preview/legacy-reference-photo.mjs';
const paths=['app/src/main/assets/index-2.html','editions/pro/app/src/main/assets/index-2.html','editions/ios/index.html','editions/ios/app/src/main/assets/index-2.html','editions/ios/app/src/main/assets/index.html'];
const page=title=>({title:'File:'+title+'.jpg',imageinfo:[{url:'https://upload.wikimedia.org/test.jpg',mime:'image/jpeg',extmetadata:{Artist:{value:'Test author'},LicenseShortName:{value:'CC BY-SA 4.0'}}}]});
const ov=title=>({id:'00000000-0000-0000-0000-000000000001',title,creator:'Test author',category:'photograph',mature:false,license:'by-sa',license_version:'4.0',license_url:'https://creativecommons.org/licenses/by-sa/4.0/',thumbnail:'https://api.openverse.org/v1/images/00000000-0000-0000-0000-000000000001/thumb/',foreign_landing_url:'https://commons.wikimedia.org/wiki/File:Test.jpg'});
const device=(brand,object,code)=>({brand,object,model:code,model_number:code,confidence:.99,exact_match_status:'likely'});
const lens=device('Nikon','Nikon AF50F14G camera lens','AF50F14G');
const printer=device('Epson','Epson ET-2850 inkjet printer','ET-2850');
const lensCap=device('Nikon','Nikon AF50F14G camera lens cap','AF50F14G');
const cartridge=device('Epson','Epson ET-2850 printer ink cartridge','ET-2850');
const cases=[
 [lens,'Nikon AF50F14G camera lens cap',false],
 [lens,'Nikon AF50F14G rear lens cap',false],
 [lens,'Nikon_AF50F14G_lens_hood',false],
 [lens,'Nikon AF50F14G lens filter',false],
 [printer,'Epson ET-2850 printer ink cartridge',false],
 [printer,'Epson ET-2850 ink cartridge for printer',false],
 [printer,'Epson ET-2850 ink bottle',false],
 [printer,'Epson ET-2850 printer printhead',false],
 [lens,'Nikon AF50F14G camera lens',true],
 [printer,'Epson ET-2850 inkjet printer',true],
 [lensCap,'Nikon AF50F14G camera lens cap',true],
 [cartridge,'Epson ET-2850 printer ink cartridge',true],
 [lens,'Nikon AF50F14G camera lens with lens cap',true],
 [printer,'Epson ET-2850 inkjet printer with ink cartridge',true],
];
for(const path of paths){
 const h=fs.readFileSync(path,'utf8'),end=h.indexOf('async function searchReferenceCatalogue(');
 const guard=h.indexOf('function odCatalogueCandidate(')>end?h.slice(h.indexOf('function odCatalogueCandidate('),h.indexOf('function odShowCatalogueCandidate(')):'';
 const f=vm.runInNewContext(guard+'\n'+h.slice(h.indexOf('function refWords('),end)+'\n({refCandidate,refVariantCompatible,refOpenverseCandidate,refFamilyCandidate,refDesignCandidate,refNamedProductCandidate,refTypeExampleCandidate})',{URL});
 for(const [data,title,valid] of cases)test(path+' — '+(valid?'allow ':'reject ')+title+' for '+data.object,()=>{
   assert.equal(f.refVariantCompatible(data,title),valid);
   assert.equal(!!f.refCandidate(data,page(title)),valid);
   if(!valid){
    for(const selector of ['refFamilyCandidate','refDesignCandidate','refNamedProductCandidate','refTypeExampleCandidate'])assert.equal(!!f[selector](data,page(title)),false,selector);
   }
   assert.equal(!!f.refOpenverseCandidate(data,ov(title)),valid);
 });
}
for(const [name,f] of [['legacy-live',legacyLive],['legacy-Pro',legacyPro]])for(const [data,title,valid] of cases)test(name+' — '+(valid?'allow ':'reject ')+title+' for '+data.object,()=>{
 assert.equal(!!f(data.object,page(title)),valid);
});
test('iPhone wrapper sources remain byte-identical',()=>{
 const s=fs.readFileSync(paths[2],'utf8');
 for(const p of paths.slice(3))assert.equal(fs.readFileSync(p,'utf8'),s);
});
