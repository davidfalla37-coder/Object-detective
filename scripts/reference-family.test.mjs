import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const h=fs.readFileSync('app/src/main/assets/index-2.html','utf8');
const begin=h.indexOf('function refWords('),end=h.indexOf('async function loadVisualReference(',begin);
const r=vm.runInNewContext(h.slice(begin,end)+'\n({refFamilySpec,refFamilyCandidate,refCandidate,refDualSenseFamily,refKnownCatalogue})',{URL});
const page=(title,license='CC BY-SA 4.0')=>({title:'File:'+title+'.jpg',imageinfo:[{url:'https://upload.wikimedia.org/example.jpg',extmetadata:{Artist:{value:'Creator'},LicenseShortName:{value:license}}}]});
const sony={brand:'Sony',object:'Sony DualSense CFI-ZCT2W wireless controller for PlayStation 5',model_number:'CFI-ZCT2W'};
const vax={brand:'Vax',object:'Vax SpotWash Home Pet-Design portable carpet and upholstery spot cleaner',model_number:'CDSW-MPXA'};
test('family query keeps a public product name rather than internal model code',()=>{assert.equal(r.refFamilySpec(sony).query,'Sony DualSense controller');assert.equal(r.refFamilySpec(vax).query,'Vax SpotWash cleaner');});
test('family comparison must be labelled and licensed, not an accessory or another family',()=>{const hit=r.refFamilyCandidate(sony,page('Sony DualSense controller'));assert.ok(hit?.familyOnly);assert.ok(hit.score<=8);for(const p of [page('Sony DualSense Edge controller'),page('Sony DualSense controller charging dock'),page('Sony DualShock controller'),page('Sony DualSense controller','All rights reserved')])assert.equal(r.refFamilyCandidate(sony,p),null);});
test('Vax and Vitrex family comparisons require relevant identity in title',()=>{assert.ok(r.refFamilyCandidate(vax,page('Vax SpotWash cleaner'))?.familyOnly);assert.equal(r.refFamilyCandidate(vax,page('Vax SpotWash cleaner hose')),null);const t={brand:'Vitrex',object:'Vitrex Xtreme 8 mm square-notch tile adhesive trowel',model:'Xtreme'};assert.ok(r.refFamilyCandidate(t,page('Vitrex Xtreme 8mm trowel'))?.familyOnly);assert.equal(r.refFamilyCandidate(t,page('Vitrex Xtreme 10mm trowel')),null);});
test('unknown or generic model names cannot enable family relaxation',()=>{assert.equal(r.refFamilySpec({brand:'Example',object:'Example electric drill',model:'Professional'}),null);assert.equal(r.refFamilySpec({brand:'Example',object:'Example drill',model:'AB-123'}),null);});
test('same photo engine on both tiers maintains source check and family label',()=>{assert.match(h,/refCandidate\(target,p\)\|\|refFamilyCandidate\(target,p\)/);assert.match(h,/Product-family comparison \(not exact\)/);assert.match(h,/response.status===429/);assert.match(h,/originals\?\.query\?\.pages/);});

test('Renault marketplace uses a verified trim-specific page, not an ordinary Megane page',()=>{const i=h.indexOf('function buildVehicleSearchTerms('),j=h.indexOf('function isWatchStrap(',i);const fn=vm.runInNewContext(h.slice(i,j)+'\n buildVehicleSearchTerms',{usefulText:v=>String(v||'')});const d=fn({brand:'Renault',model:'Mégane III R.S. (facelift)',object:'Renault Mégane R.S. three-door performance hatchback'});assert.equal(d.catalogueUrl,'https://www.autotrader.co.uk/cars/used/renault/coupe/megane/renaultsport');assert.equal(d.autoTraderUrl,d.catalogueUrl);assert.equal(d.cazooUrl,'https://www.cazoo.co.uk/cars/renault/megane/renaultsport/');assert.equal(fn({brand:'Ford',model:'Focus'}).model,'Focus');assert.match(h,/autoTrader.href=vehicleQuery.autoTraderUrl/);});

 // Device test 14 Dec: five views; GA-2000; matching yellow/black catalogue reference.
 // 15.3s total, 13.8s service; secondhand price unverified.
test('preserve GA-2000 comparison without confusing other models or straps',()=>{
 const watch={brand:'Casio',object:'Casio G-Shock GA-2000 analogue-digital wristwatch',model_number:'GA-2000'};
 const hit=r.refKnownCatalogue(watch);
 assert.ok(hit);assert.ok(hit.title.includes('yellow/black'));assert.ok(hit.credit.includes('CC BY-SA 4.0'));assert.ok(hit.sourceUrl.startsWith('https://commons.wikimedia.org/wiki/File:'));
 for(const data of [{...watch,model_number:'GA-2100'},{...watch,model_number:'GA-2000-2A'},{...watch,reported_model_code:'GA-2100'},{...watch,object:'Casio G-Shock GA-2000 replacement strap'}])assert.equal(r.refKnownCatalogue(data),null);
});
test('provider acknowledgement does not claim all curated photos came from Openverse',()=>assert.ok(h.includes('Search may use <a href="https://openverse.org/"')));
