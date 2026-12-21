import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const h=fs.readFileSync('app/src/main/assets/index-2.html','utf8');
const begin=h.indexOf('function refWords('),end=h.indexOf('async function loadVisualReference(',begin);
const catalogueGuard=h.slice(h.indexOf('function odCatalogueCandidate('),h.indexOf('function odShowCatalogueCandidate('));
const r=vm.runInNewContext(catalogueGuard+'\n'+h.slice(begin,end)+'\n({refFamilySpec,refFamilyCandidate,refCandidate,refDualSenseFamily})',{URL});
const page=(title,license='CC BY-SA 4.0')=>({title:'File:'+title+'.jpg',imageinfo:[{url:'https://upload.wikimedia.org/example.jpg',extmetadata:{Artist:{value:'Creator'},LicenseShortName:{value:license}}}]});
const sony={brand:'Sony',object:'Sony DualSense CFI-ZCT2W wireless controller for PlayStation 5',model_number:'CFI-ZCT2W'};
const vax={brand:'Vax',object:'Vax SpotWash Home Pet-Design portable carpet and upholstery spot cleaner',model_number:'CDSW-MPXA'};
test('family query keeps a public product name rather than internal model code',()=>{assert.equal(r.refFamilySpec(sony).query,'Sony DualSense controller');assert.equal(r.refFamilySpec(vax).query,'Vax SpotWash cleaner');});
test('family comparison must be labelled and licensed, not an accessory or another family',()=>{const hit=r.refFamilyCandidate(sony,page('Sony DualSense controller'));assert.ok(hit?.familyOnly);assert.ok(hit.score<=8);for(const p of [page('Sony DualSense Edge controller'),page('Sony DualSense controller charging dock'),page('Sony DualShock controller'),page('Sony DualSense controller','All rights reserved')])assert.equal(r.refFamilyCandidate(sony,p),null);});
test('Vax and Vitrex family comparisons require relevant identity in title',()=>{assert.ok(r.refFamilyCandidate(vax,page('Vax SpotWash cleaner'))?.familyOnly);assert.equal(r.refFamilyCandidate(vax,page('Vax SpotWash cleaner hose')),null);const t={brand:'Vitrex',object:'Vitrex Xtreme 8 mm square-notch tile adhesive trowel',model:'Xtreme'};assert.ok(r.refFamilyCandidate(t,page('Vitrex Xtreme 8mm trowel'))?.familyOnly);assert.equal(r.refFamilyCandidate(t,page('Vitrex Xtreme 10mm trowel')),null);});
test('unknown or generic model names cannot enable family relaxation',()=>{assert.equal(r.refFamilySpec({brand:'Example',object:'Example electric drill',model:'Professional'}),null);assert.equal(r.refFamilySpec({brand:'Example',object:'Example drill',model:'AB-123'}),null);});
test('same photo engine on both tiers maintains source check and family label',()=>{assert.match(h,/refCandidate\(target,p\)\|\|refFamilyCandidate\(target,p\)/);assert.match(h,/Product-family comparison \(not exact\)/);assert.match(h,/response.status===429/);assert.match(h,/originals\?\.query\?\.pages/);});

const guardStart=h.indexOf('function proPreserveIdentityLead('),guardEnd=h.indexOf('function render(',guardStart);
const guard=vm.runInNewContext(h.slice(guardStart,guardEnd)+'\nproPreserveIdentityLead');
const failedCar={object:'Car',category:'Automobile',brand:'Unknown',model:'Unknown',exact_match_status:'not_confirmed',warning:'The identification checks disagreed about the manufacturer.',identifying_clues:'Renault diamond logo on front and rear, RS badge on rear, car shape and styling typical of Renault Megane RS line.',value_estimate:'£5,000 - £7,000'};
test('real Pro regression: generic car retains explicit badge-based family lead without a confirmed identity or price',()=>{const d=guard(failedCar);assert.match(d.object,/possible Renault Mégane Renault Sport/);assert.equal(d.brand,'Unknown');assert.equal(d.exact_match_status,'not_confirmed');assert.equal(d.value_estimate,'Unknown (GBP)');assert.equal(failedCar.object,'Car');});
test('no unsupported family lead for another object or missing badges',()=>{for(const d of [{...failedCar,category:'Toy'},{...failedCar,is_vehicle_part:true},{...failedCar,identifying_clues:'Looks similar to Renault Megane RS'},{...failedCar,identifying_clues:'No Renault logo. RS badge. Renault Megane RS.'}])assert.equal(guard(d).pro_family_lead,undefined);});
test('confirmed results and ordinary unconfirmed models unaffected',()=>{for(const d of [{...failedCar,user_confirmed_result:true},{...failedCar,exact_match_status:'exact'},{...failedCar,warning:'',exact_match_evidence:'Model number not readable'}])assert.equal(guard(d),d);});
test('duplicate empty reference placeholder is removed',()=>{assert.match(h,/nth-child\(2\)::after\{content:none!important;display:none!important\}/);assert.match(h,/od-reference-empty\.hidden\{display:none!important\}/);});

test('Renault marketplace uses a verified trim-specific page, not an ordinary Megane page',()=>{const i=h.indexOf('function buildVehicleSearchTerms('),j=h.indexOf('function isWatchStrap(',i);const fn=vm.runInNewContext(h.slice(i,j)+'\n buildVehicleSearchTerms',{usefulText:v=>String(v||'')});const d=fn({brand:'Renault',model:'Mégane III R.S. (facelift)',object:'Renault Mégane R.S. three-door performance hatchback'});assert.equal(d.catalogueUrl,'https://www.autotrader.co.uk/cars/used/renault/coupe/megane/renaultsport');assert.equal(d.autoTraderUrl,d.catalogueUrl);assert.equal(d.cazooUrl,'https://www.cazoo.co.uk/cars/renault/megane/renaultsport/');assert.equal(fn({brand:'Ford',model:'Focus'}).model,'Focus');assert.match(h,/autoTrader.href=vehicleQuery.autoTraderUrl/);});

/* Protect the visible comparison states, not merely the presence of a message in source. */
function referenceUiHarness(lookup){
 const nodes=new Map();
 function makeNode(){
   const classes=new Set();const attrs=new Map();
   return {style:{},textContent:'',children:[],parentNode:null,src:'',href:'',
     classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)},
     getAttribute(k){return this[k]||attrs.get(k)||null;},setAttribute(k,v){attrs.set(k,v);},
     removeAttribute(k){attrs.delete(k);this[k]='';},
     replaceChildren(){this.children=[];this.textContent='';},
     append(...items){this.children.push(...items);},appendChild(item){this.children.push(item);item.parentNode=this;},
     querySelector(){return this.feedbackActions||(this.feedbackActions=makeNode());}};
 }
 const get=id=>{if(!nodes.has(id))nodes.set(id,makeNode());return nodes.get(id);};
 const document={getElementById:get,createElement:makeNode};
 const timers=new Map();let nextTimer=0;
 const ctx={document,URL,visualReferenceRequestId:0,investigationGeneration:0,
   manualComparisonUrl:'',visualUserPhotoUrl:'',selectedFiles:[],preview:{hasAttribute:()=>false},
   result:{querySelector:()=>null,insertBefore(){}},searchReferenceCatalogue:lookup,
   odHistoryReference:()=>({saved:'data:image/png;base64,original'}),refManufacturerPage:()=>null,
   refVehicleFamily:()=>null,refExactQuery:()=>'',refDesignSpec:()=>null,odReferenceLead:()=>'',odLikelyFamilyQuery:()=>'',refCompactQuery:()=>'',refPublicHttps:()=>false,
   refMediaUrl:url=>typeof url==='string'&&url.startsWith('https://upload.wikimedia.org/')?url:'',
   setTimeout(fn){const id=++nextTimer;timers.set(id,fn);return id;},clearTimeout(id){timers.delete(id);}};
 const a=h.indexOf('let referenceRetryContext='),b=h.indexOf('let manualComparisonUrl=',a);
 const c=h.indexOf('function odReferenceUnavailable('),d=h.indexOf('\n}',c)+2;
 assert.ok(a>=0&&b>a&&c>=0&&d>c);
 const e=h.indexOf('function refImageSource('),f=h.indexOf('async function searchReferenceCatalogue(',e);
 const api=vm.runInNewContext(h.slice(h.indexOf('function odJoinSearchTerms('),h.indexOf('function refExactQuery('))+'\n'+h.slice(e,f)+'\n'+h.slice(a,b)+'\n'+h.slice(c,d)+'\n({loadVisualReference})',ctx);
 return {ctx,get,load:data=>api.loadVisualReference(data,makeNode())};
}
const testProduct=Object.freeze({object:'Example Drill ABC-123',model_number:'ABC-123'});
const imageUrl='https://upload.wikimedia.org/example.jpg';
test('no reference match clearly explains the missing photo and preserves the original',async()=>{
 const ui=referenceUiHarness(async()=>({}));
 await ui.load(testProduct);
 assert.equal(ui.get('od-reference-empty').classList.contains('hidden'),false);
 assert.match(ui.get('od-reference-empty').textContent,/No matching photo/i);
 assert.match(ui.get('visual-reference-note').textContent,/No matching reference photograph found for this product/i);
 assert.equal(ui.get('visual-reference-image').style.display,'none');
 assert.equal(ui.get('visual-user-photo').src,'data:image/png;base64,original');
});
test('family, category and design images must explicitly say no exact matching photo',async()=>{
 for(const flag of ['familyOnly','categoryOnly','designOnly']){
  const ui=referenceUiHarness(async()=>({imageUrl,title:'Comparison',[flag]:true}));
  await ui.load(testProduct);ui.get('visual-reference-image').onload();
  assert.match(ui.get('visual-reference-note').textContent,/No exact matching reference photograph found for this product/i);
  assert.equal(ui.get('od-reference-empty').classList.contains('hidden'),true);
 }
});
test('a reviewed exact image does not display a false no-match warning',async()=>{
 const ui=referenceUiHarness(async()=>({imageUrl,title:'Exact model',storedCatalogue:true}));
 await ui.load(testProduct);ui.get('visual-reference-image').onload();
 assert.doesNotMatch(ui.get('visual-reference-note').textContent,/No (exact )?matching/i);
 assert.equal(ui.get('visual-reference-image').style.display,'block');
 assert.equal(ui.get('visual-user-photo').src,'data:image/png;base64,original');
});
test('download failure and provider outage are shown as unavailable, not a proven no-match',async()=>{
 const broken=referenceUiHarness(async()=>({imageUrl,title:'Example'}));
 await broken.load(testProduct);broken.get('visual-reference-image').onerror();
 assert.match(broken.get('od-reference-empty').textContent,/Reference photo unavailable/i);
 assert.match(broken.get('visual-reference-note').textContent,/could not be displayed.*Try again/i);
 assert.equal(broken.get('visual-reference-image').style.display,'none');
 const outage=referenceUiHarness(async()=>{throw Error('Network failure');});
 await outage.load(testProduct);
 assert.match(outage.get('od-reference-empty').textContent,/Reference photo unavailable/i);
});
test('a late lookup cannot replace the current product reference or its no-match message',async()=>{
 let complete;const first=new Promise(resolve=>{complete=resolve;});let count=0;
 const ui=referenceUiHarness(()=>++count===1?first:Promise.resolve({}));
 const pending=ui.load(testProduct);ui.ctx.investigationGeneration++;
 await ui.load({object:'Fresh product'});
 complete({imageUrl,title:'Old product'});await pending;
 assert.match(ui.get('visual-reference-note').textContent,/No matching reference photograph found/i);
 assert.equal(ui.get('visual-reference-image').src,'');
});

test('invalid reference candidates do not consume the last usable alternative',async()=>{
 const valid='https://upload.wikimedia.org/second.jpg';
 const ui=referenceUiHarness(async()=>({imageUrl,title:'First',alternatives:[
   {imageDataUrl:'data:image/svg+xml;base64,AAAA',imageUrl:'https://untrusted.invalid/file.jpg'},
   {imageDataUrl:'not an image',imageUrl:valid,title:'Valid alternative'}
 ]}));
 await ui.load(testProduct);
 ui.get('visual-reference-image').onerror();
 assert.equal(ui.get('visual-reference-image').src,valid);
 ui.get('visual-reference-image').onload();
 assert.match(ui.get('visual-reference-note').textContent,/Valid alternative/);
 assert.equal(ui.get('visual-reference-image').style.display,'block');
});
test('unusable first candidate falls through rather than falsely reporting no match',async()=>{
 const ui=referenceUiHarness(async()=>({imageDataUrl:'javascript:bad',alternatives:[{imageUrl,title:'Valid second'}]}));
 await ui.load(testProduct);
 ui.get('visual-reference-image').onload();
 assert.match(ui.get('visual-reference-note').textContent,/Valid second/);
});
test('partial reference-source failure without a candidate is not a confirmed no-match',async()=>{
 const ui=referenceUiHarness(async()=>({incomplete:true}));
 await ui.load(testProduct);
 assert.match(ui.get('od-reference-empty').textContent,/Reference photo unavailable/i);
});
test('stored catalogue path is present in both tiers, validates live licence metadata, and surfaces provider errors',()=>{
 assert.match(h,/async function refStoredCataloguePhoto\(data\)/);
 assert.match(h,/requests\.push\(refStoredCataloguePhoto\(target\)\)/);
 assert.match(h,/refClean\(i\.extmetadata\?\.LicenseShortName\?\.value\)===expected/);
 assert.match(h,/response\.status===429[^\n]+throw Error\('Openverse rate limited'\)/);
 assert.match(h,/response\.payload\?\.error\)throw Error\('Reference catalogue unavailable'\)/);
 assert.match(h,/settled\.some\(x=>x\.status==='rejected'\)/);
});
