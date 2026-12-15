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
