import test from 'node:test';import assert from 'node:assert/strict';
import {PRODUCTS} from '../supabase/functions/_shared/product-catalogue-data.mjs';
import {lookupCatalogue,withCatalogue,withCatalogueFromStore} from '../supabase/functions/_shared/product-catalogue.mjs';
const buds={brand:'Samsung',object:'Samsung wireless earbuds with charging case',model:'Unknown',model_number:'Unknown',exact_match_status:'not_confirmed'};
const ocr=(text,photoIndex=0)=>({text,photoIndex});
test('catalogue records have unique IDs, sources and rights metadata',()=>{assert.equal(new Set(PRODUCTS.map(x=>x.id)).size,PRODUCTS.length);for(const r of PRODUCTS){assert.match(r.source,/^https:\/\//);assert.equal(r.imageRights,'link-only');assert.ok(r.checked);}});
test('same-photo printed code distinguishes near-identical products without increasing AI confidence',()=>{const a=withCatalogue(buds,[ocr('Samsung SM-R630')]);assert.equal(a.catalogue_match.id,'samsung-buds3-pro');assert.equal(a.exact_match_status,'not_confirmed');assert.equal(a.model,'Unknown');assert.equal(lookupCatalogue(buds,[ocr('Samsung SM-R530')]).id,'samsung-buds3');});
test('different photos, conflicting codes, wrong brand, accessory and partial codes do not match',()=>{for(const evidence of [[ocr('Samsung'),ocr('SM-R630',1)],[ocr('Samsung SM-R630 SM-R530')],[ocr('Samsung SM-R6300')]])assert.equal(lookupCatalogue(buds,evidence),null);assert.equal(lookupCatalogue({...buds,brand:'SoundPEATS'},[ocr('Samsung SM-R630')]),null);assert.equal(lookupCatalogue({...buds,object:'Samsung charging case for earbuds'},[ocr('Samsung SM-R630')]),null);});
test('reported code is a candidate only and conflicting OCR cannot support it',()=>{const remote={brand:'Amazon',object:'Fire TV remote control',model_number:'L5B83H',exact_match_status:'likely'};assert.equal(lookupCatalogue(remote).id,'amazon-remote-2');assert.equal(lookupCatalogue(remote,[ocr('Amazon L5B83G')]),null);});
test('design evidence is required for Oral-B family; Junior and unknown brand are rejected',()=>{const b={brand:'Oral-B',object:'Oral-B electric toothbrush',model:'Unknown',model_number:'Unknown',identifying_clues:'black handle, 360 degree pressure sensor'};assert.equal(lookupCatalogue(b).id,'oralb-pro3');assert.equal(lookupCatalogue({...b,identifying_clues:'black handle'}),null);assert.equal(lookupCatalogue({...b,object:'Oral-B Junior electric toothbrush'}),null);assert.equal(lookupCatalogue({...b,brand:'Unknown'}),null);});
test('unbranded tap cannot be labelled as a known brand by shape alone',()=>{assert.equal(lookupCatalogue({brand:'Unknown',object:'waterfall bath mixer tap'}),null);});

test('expanded catalogue distinguishes generations and drill models',()=>{
 assert.equal(lookupCatalogue(buds,[ocr('Samsung SM-R510')]).id,'samsung-buds2-pro');
 assert.equal(lookupCatalogue(buds,[ocr('Samsung SM-R400')]).id,'samsung-buds-fe');
 assert.equal(lookupCatalogue({...buds,model_number:'SM-R999'},[ocr('Samsung SM-R630')]),null);
 assert.equal(lookupCatalogue({brand:'Bosch',object:'Bosch cordless drill',model:'EasyDrill 18V-40',exact_match_status:'likely'}).id,'bosch-easydrill-18v40');
});
test('database records can be updated independently; failures fall back to seed',async()=>{
 const row={...PRODUCTS.find(x=>x.id==='samsung-buds3-pro'),name:'Galaxy Buds3 Pro (catalogue edition)'};
 const options={url:'https://preview.example.invalid',key:'test-key',fetcher:async(url)=>{assert.equal(url.searchParams.get('brand_key'),'eq.samsung');return {ok:true,json:async()=>[{record:row}]};}};
 const a=await withCatalogueFromStore(buds,[ocr('Samsung SM-R630')],options);assert.equal(a.catalogue_store,'database');assert.equal(a.catalogue_match.name,row.name);
 const b=await withCatalogueFromStore(buds,[ocr('Samsung SM-R630')],{...options,fetcher:async()=>({ok:false})});assert.equal(b.catalogue_match.id,'samsung-buds3-pro');
});

const filterRow={id:'mann-filter-wk69',brand:'MANN-FILTER',name:'WK 69 vehicle fuel filter',type:'vehicle fuel filter',codes:['WK 69'],aliases:['WK 69'],source:'https://www.mann-filter.com/uk-en/catalogue/',checked:'2026-12-15',imageRights:'link-only'};
const sensorRow={id:'omron-e2e2-x2y1',brand:'Omron',name:'E2E2-X2Y1 2M',type:'inductive proximity sensor',codes:['E2E2-X2Y1 2M'],aliases:[],source:'https://www.ia.omron.com/products/family/451/lineup.html',checked:'2026-12-15',imageRights:'link-only'};
test('automotive codes require same-photo brand and code; never assert fitment',async()=>{
 const result={brand:'MANN-FILTER',object:'vehicle fuel filter',model:'Unknown',model_number:'Unknown',exact_match_status:'not_confirmed'};
 const opts={url:'https://preview.example.invalid',key:'test',fetcher:async url=>{assert.equal(url.searchParams.get('brand_key'),'eq.mann-filter');return {ok:true,json:async()=>[{record:filterRow}]};}};
 const matched=await withCatalogueFromStore(result,[ocr('MANN-FILTER WK 69')],opts);
 assert.equal(matched.catalogue_store,'database');assert.equal(matched.catalogue_match.id,filterRow.id);assert.equal(matched.catalogue_match.level,'candidate');assert.equal(matched.exact_match_status,'not_confirmed');
 assert.equal(lookupCatalogue({...result,model_number:'WK 69',exact_match_status:'likely'},[],[filterRow]),null);
 assert.equal(lookupCatalogue(result,[ocr('MANN-FILTER'),ocr('WK 69',1)],[filterRow]),null);
 assert.equal(lookupCatalogue(result,[ocr('MANN-FILTER WK 690')],[filterRow]),null);
 assert.equal(lookupCatalogue({...result,object:'vehicle air filter'},[ocr('MANN-FILTER WK 69')],[filterRow]),null);
});
test('industrial sensor evidence and CC0-only external data',()=>{
 const result={brand:'Omron',object:'inductive proximity sensor',model:'Unknown',model_number:'Unknown'};
 assert.equal(lookupCatalogue(result,[ocr('Omron E2E2-X2Y1 2M')],[sensorRow]).id,sensorRow.id);
 const ext={...PRODUCTS.find(x=>x.id==='samsung-buds3-pro'),source:'https://www.wikidata.org/wiki/Q123',sourcePolicy:'external-ocr-only',sourceLicense:'CC0-1.0'};
 assert.equal(lookupCatalogue({...buds,model_number:'SM-R630',exact_match_status:'likely'},[],[ext]),null);
});


// Synthetic fixtures are not catalogue records and confer no reuse permission.
const engineeringRow={id:"engineering-synthetic-1234567",brand:"Festo",type:"pneumatic cylinder",name:"Synthetic fixture",codes:["1234567"],source:"https://www.festo.com/test-fixture",aliases:[],checked:"2026-12-16",imageRights:"link-only",sourcePolicy:"external-ocr-only",codeOrigin:"manufacturer part number",reviewStatus:"approved",matchScope:"exact part number",sourceLicense:"written commercial permission",permissionRef:"SYNTHETIC TEST ONLY"};
const engineeringResult={brand:"Festo",object:"pneumatic cylinder",model_number:"Unknown",exact_match_status:"not_confirmed"};
test("engineering article match is a candidate, not a confirmed identity",()=>{
 const r=withCatalogue(engineeringResult,[ocr("Festo Article No: 1234567")],[engineeringRow]);
 assert.equal(r.catalogue_match.id,engineeringRow.id);assert.equal(r.catalogue_match.level,"candidate");assert.equal(r.exact_match_status,"not_confirmed");
});
test("engineering numbers require explicit same-photo label, correct brand and category",()=>{
 for(const evidence of [[ocr("Festo 1234567")],[ocr("Festo"),ocr("Article No: 1234567",1)],[ocr("Festo Article No: 12345678")],[ocr("Festo Article No: 1234567-1")],[ocr("Festo Article No: 1234567/1")],[ocr("Festo not Article No: 1234567")],[ocr("Festo Article No: 1234567"),ocr("Article No: 1234568",1)],[]])
 assert.equal(lookupCatalogue(engineeringResult,evidence,[engineeringRow]),null);
 for(const change of [{brand:"SMC"},{object:"industrial timing belt"},{object:"replacement pneumatic cylinder"},{model_number:"1234568"}])
 assert.equal(lookupCatalogue({...engineeringResult,...change},[ocr("Festo Article No: 1234567")],[engineeringRow]),null);
});
test("unapproved engineering, missing licence, family-only codes and foreign source domains never match",()=>{
 for(const change of [{reviewStatus:"pending"},{sourceLicense:""},{permissionRef:""},{matchScope:"family only"},{source:"https://other.invalid/test"},{codeOrigin:"supplier stock number"}])
 assert.equal(lookupCatalogue(engineeringResult,[ocr("Festo Article No: 1234567")],[{...engineeringRow,...change}]),null);
});
