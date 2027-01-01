import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
for(const path of ["app/src/main/assets/index-2.html","editions/pro/app/src/main/assets/index-2.html","editions/ios/index.html","editions/ios/app/src/main/assets/index.html","editions/ios/app/src/main/assets/index-2.html"]){
 const html=fs.readFileSync(path,'utf8');
 const fn=name=>{const start=html.indexOf('function '+name+'(');assert.ok(start>=0);return html.slice(start,html.indexOf('\n}',start)+2)};
 const {candidate,conflict}=vm.runInNewContext(['odCatalogueCandidate','refPrimaryModelConflict','odVerifiedCatalogueModel'].map(fn).join('\n')+'\n({candidate:odVerifiedCatalogueModel,conflict:refPrimaryModelConflict})',{URL});
 const source='https://www.dewalt.co.uk/',name='DeWalt DCD796P2 drill';
 const drill={model_number:'DCD796P2',brand:'DeWalt',confidence:.95,catalogue_match:{level:'candidate',name,source,brand:'DeWalt',modelVerification:{model:name,source,code:'DCD796P2',status:'exact-catalogue-model',authority:'manufacturer-catalogue'}}};
 test(path+' rejects contradictory verified catalogue codes',()=>{
   assert.ok(candidate(drill));
   assert.ok(candidate({...drill,model_number:'DCD-796P2'}));
   assert.equal(candidate({...drill,model_number:'DCD796D2'}),null);
   assert.equal(candidate({...drill,model_number:'DCD795P2'}),null);
 });
 test(path+' avoids wrong variant photographs while preserving family examples',()=>{
   assert.equal(conflict(drill,'File:DeWalt DCD796D2 drill.jpg'),true);
   assert.equal(conflict(drill,'File:DeWalt DCD796P2 and DCD796D2.jpg'),true);
   assert.equal(conflict(drill,'File:DeWalt DCD796P2 drill 2024.jpg'),false);
   assert.equal(conflict(drill,'File:DeWalt DCD796 drill.jpg'),false);
   assert.equal(conflict({model_number:'SM-R630'},'Samsung SMR630 earbuds'),false);
 });
}
for(const root of ['app','editions/pro/app']){
 test(root+' checks ownership before offers and keeps restore separate',()=>{
   const src=fs.readFileSync(root+'/src/main/java/com/objectdetective/app/PlayCheckout.kt','utf8');
   assert.ok(src.includes('else if (restoreOnly) restoreExisting() else checkPurchases(showOffersIfEmpty = true)'));
   assert.ok(src.includes('restoreExisting() = checkPurchases(showOffersIfEmpty = false)'));
   assert.match(src,/showOffersIfEmpty && purchases.none \{ productId in it.products \}.*\s+queryPlans\(\)/);
 });
}
