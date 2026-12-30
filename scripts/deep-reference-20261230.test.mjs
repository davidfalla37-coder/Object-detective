// Deliberately adversarial photo-provider metadata. No internet or AI calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const paths=['app/src/main/assets/index-2.html','editions/pro/app/src/main/assets/index-2.html','editions/ios/index.html'];
const page=(title,description='',extra={})=>({title:'File:'+title+'.jpg',imageinfo:[{url:'https://upload.wikimedia.org/test.jpg',thumburl:'https://upload.wikimedia.org/thumb.jpg',mime:'image/jpeg',extmetadata:{Artist:{value:'Test author'},LicenseShortName:{value:'CC BY-SA 4.0'},ImageDescription:{value:description}},...extra}]});
const device=(brand,object,model_number)=>({brand,object,model_number,model:model_number,confidence:.99,exact_match_status:'likely'});
const cases=[
 ['Industrial sensor alternate model in title',device('SICK','SICK industrial photoelectric sensor WTB4-3P2161','WTB4-3P2161'),page('SICK WTB4-3P3161 sensor','SICK WTB4-3P2161 photoelectric sensor')],
 ['Electronics different model in title',device('Dell','Dell U2720Q computer monitor','U2720Q'),page('Dell U2721Q monitor','Dell U2720Q monitor compatible replacement')],
 ['Camera lens adjacent aperture variant',device('Nikon','Nikon AF-S Nikkor 50mm f/1.4G camera lens','AF-S 50mm f/1.4G'),page('Nikon AF-S Nikkor 50mm f1.8G lens','Nikon AF-S Nikkor 50mm f/1.4G comparison')],
 ['Camera lens cap rather than actual lens',device('Nikon','Nikon Nikkor AF50F14G camera lens','AF50F14G'),page('Nikon AF50F14G camera lens cap','Nikon AF50F14G camera lens')],
 ['Electronic printer cartridge instead of printer',device('Epson','Epson ET-2850 inkjet printer','ET-2850'),page('Epson ET-2850 printer ink cartridge','Epson ET-2850 printer')],
 ['Industrial controller manual instead of physical controller',device('Siemens','Siemens PLC 6ED1052-1MD08-0BA1','6ED1052-1MD08-0BA1'),page('Siemens 6ED1052-1MD08-0BA1 PLC manual','Siemens PLC 6ED1052-1MD08-0BA1')],
 ['Automotive incompatible part',device('Bosch','Bosch water pump WP12345','WP12345'),page('Bosch WP12346 water pump','Bosch WP12345 water pump compatible')],
 ['Wrong licence',device('Epson','Epson ET-2850 inkjet printer','ET-2850'),page('Epson ET-2850 printer','',{extmetadata:{Artist:{value:'Test'},LicenseShortName:{value:'All rights reserved'}}})],
 ['Non-photo MIME',device('Dell','Dell U2720Q computer monitor','U2720Q'),page('Dell U2720Q computer monitor','',{mime:'application/pdf'})],
 ['Invalid image host',device('Dell','Dell U2720Q computer monitor','U2720Q'),page('Dell U2720Q computer monitor','',{url:'https://invalid.example/image.jpg',thumburl:'https://invalid.example/thumb.jpg'})],
];
for(const path of paths){
 const h=fs.readFileSync(path,'utf8'),end=h.indexOf('async function searchReferenceCatalogue(');
 const guard=h.indexOf('function odCatalogueCandidate(')>end?h.slice(h.indexOf('function odCatalogueCandidate('),h.indexOf('function odShowCatalogueCandidate(')):'';
 const f=vm.runInNewContext(guard+'\n'+h.slice(h.indexOf('function refWords('),end)+'\n({refCandidate,refVariantCompatible,refFamilyCandidate,refDesignCandidate,refNamedProductCandidate,refTypeExampleCandidate})',{URL});
 for(const [name,data,p] of cases)test(path+' — '+name,()=>{
   const matched=['refCandidate','refFamilyCandidate','refDesignCandidate','refNamedProductCandidate','refTypeExampleCandidate'].map(key=>({key,hit:f[key](data,p)})).filter(x=>x.hit);
   console.log('DEEP_REFERENCE '+JSON.stringify({path,name,pass:!matched.length,matched:matched.map(x=>({selector:x.key,title:x.hit.title,score:x.hit.score}))}));
   assert.equal(matched.length,0,JSON.stringify(matched));
 });
 // Positive controls prevent a blanket reject-everything strategy.
 for(const d of [device('Dell','Dell U2720Q computer monitor','U2720Q'),device('Epson','Epson ET-2850 inkjet printer','ET-2850')])test(path+' — valid model control '+d.model_number,()=>{
   const match=f.refCandidate(d,page(d.object));
   console.log('DEEP_REFERENCE '+JSON.stringify({path,name:'positive '+d.model_number,pass:!!match}));
   assert.ok(match);
 });
}
