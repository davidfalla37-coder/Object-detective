import test from 'node:test';import assert from 'node:assert/strict';
import {PRODUCTS} from '../supabase/functions/_shared/product-catalogue-data.mjs';
import {lookupCatalogue,withCatalogue,withCatalogueFromStore,withIndexedCatalogue,catalogueCodeHashes} from '../supabase/functions/_shared/product-catalogue.mjs';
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

test('Wikidata source leads require same-photo maker and distinctive printed model code, not AI guesses',async()=>{
 const row={id:'wd-q135904307',brand:'Logitech',name:'Logitech M185',type:'computer mouse',codes:['M-R0038'],aliases:[],source:'https://www.wikidata.org/wiki/Q135904307',checked:'2026-12-15',imageRights:'link-only',sourcePolicy:'external-ocr-only',sourceLicense:'CC0-1.0'};
 const obj={brand:'Logitech',object:'Logitech wireless computer mouse',model:'Unknown',model_number:'Unknown',exact_match_status:'not_confirmed'};
 const opts={url:'https://preview.example.invalid',key:'test-key',fetcher:async()=>({ok:true,json:async()=>[{record:row}]})};
 assert.equal((await withCatalogueFromStore(obj,[ocr('Logitech M-R0038')],opts)).catalogue_match.id,row.id);
 assert.equal((await withCatalogueFromStore({...obj,model_number:'M-R0038',exact_match_status:'likely'},[],opts)).catalogue_match,null);
 assert.equal((await withCatalogueFromStore(obj,[ocr('Logitech'),ocr('M-R0038',1)],opts)).catalogue_match,null);
 assert.equal((await withCatalogueFromStore({...obj,object:'Logitech computer mouse pad'},[ocr('Logitech M-R0038')],opts)).catalogue_match,null);
 assert.equal((await withCatalogueFromStore({...obj,brand:'Other'},[ocr('Logitech M-R0038')],opts)).catalogue_match,null);
 assert.equal((await withCatalogueFromStore(obj,[ocr('Logitech M-R0038')],{...opts,fetcher:async()=>({ok:true,json:async()=>[{record:{...row,sourcePolicy:undefined}}]})})).catalogue_match,null);
});

test('expanded source categories keep watches, cameras, lenses, and accessories distinct',()=>{
 const mk=(id,brand,name,type,codes)=>({id,brand,name,type,codes,aliases:[],source:'https://www.wikidata.org/wiki/Q'+id.split('-')[1],checked:'2026-12-15',imageRights:'link-only',sourcePolicy:'external-ocr-only',sourceLicense:'CC0-1.0'});
 const products=[mk('wd-1','Casio','Casio fx-991EX','calculator',['fx-991EX']),mk('wd-2','Casio','Casio CA-53W','wristwatch',['CA-53W']),mk('wd-3','Sony','Sony FE 28-60mm','camera lens',['SEL2860']),mk('wd-4','HP','HP LaserJet 1012','printer',['BOISB-0207-00'])];
 const check=(brand,object,text)=>lookupCatalogue({brand,object,model:'Unknown',model_number:'Unknown',exact_match_status:'not_confirmed'},[ocr(text)],products);
 assert.equal(check('Casio','Scientific calculator','Casio fx-991EX')?.id,'wd-1');
 assert.equal(check('Casio','Calculator watch','Casio CA-53W')?.id,'wd-2');
 assert.equal(check('Casio','Calculator watch','Casio fx-991EX'),null);
 assert.equal(check('Sony','Camera lens','Sony SEL2860')?.id,'wd-3');
 assert.equal(check('Sony','Digital camera','Sony SEL2860'),null);
 assert.equal(check('HP','Laser printer','HP BOISB-0207-00')?.id,'wd-4');
 assert.equal(check('HP','Printer cartridge','HP BOISB-0207-00'),null);
});

test('power-tool catalogue distinguishes tools and accessories without guessing',()=>{
 const mk=(id,name,type,code)=>({id,brand:'DeWalt',name,type,codes:[code],aliases:[],source:'https://www.wikidata.org/wiki/Q23775542',checked:'2026-12-15',imageRights:'link-only',sourcePolicy:'external-ocr-only',sourceLicense:'CC0-1.0',codeOrigin:'model label'});
 const rows=[mk('wd-drill','DeWalt D25103','drill','D25103'),mk('wd-jig','DeWalt DW318','jigsaw','DW318')];
 const check=(object,mark)=>lookupCatalogue({brand:'DeWalt',object,model:'Unknown',model_number:'Unknown',exact_match_status:'not_confirmed'},[ocr('DeWalt '+mark)],rows);
 assert.equal(check('Hammer drill','D25103')?.id,'wd-drill');
 assert.equal(check('Jigsaw','DW318')?.id,'wd-jig');
 assert.equal(check('Circular saw','DW318'),null);
 assert.equal(check('Jigsaw blade','DW318'),null);
 assert.equal(check('Drill bits','D25103'),null);
 assert.equal(check('Hammer drill','D25103X'),null);
 assert.match(check('Hammer drill','D25103').basis,/model label/);
});

test('car model badge leads cannot identify parts, toys, trim, VIN or unrelated products',()=>{
 const mk=(id,name,code)=>({id,brand:'Honda',name,type:'car model',codes:[code],aliases:[],source:'https://www.wikidata.org/wiki/Q123',checked:'2026-12-15',imageRights:'link-only',sourcePolicy:'external-ocr-only',sourceLicense:'CC0-1.0',codeOrigin:'vehicle model label'});
 const rows=[mk('wd-honda-legend','Honda Legend','Legend'),mk('wd-honda-vigor','Honda Vigor','Vigor')];
 const car={brand:'Honda',object:'Honda passenger car',category:'Vehicle',model:'Unknown',model_number:'Unknown',exact_match_status:'not_confirmed'};
 const check=(obj,evidence)=>lookupCatalogue({...car,...obj},evidence,rows);
 const result=withCatalogue(car,[ocr('Honda Legend')],rows);
 assert.equal(result.catalogue_match.id,'wd-honda-legend');assert.equal(result.exact_match_status,'not_confirmed');assert.match(result.catalogue_match.basis,/not year, trim, VIN or part fitment/);
 assert.equal(check({is_vehicle_part:true},[ocr('Honda Legend')]),null);
 assert.equal(check({object:'Honda Legend car badge'},[ocr('Honda Legend')]),null);
 assert.equal(check({object:'Honda Legend model car'},[ocr('Honda Legend')]),null);
 assert.equal(check({object:'Honda power tool',category:'Tools'},[ocr('Honda Legend')]),null);
 assert.equal(check({},[ocr('Honda Legend Vigor')]),null);
 assert.equal(check({},[ocr('Honda'),ocr('Legend',1)]),null);
 assert.equal(check({model:'Vigor'},[ocr('Honda Legend')]),null);
 assert.equal(check({},[ocr('Honda Legendary')]),null);
});

test('mobile phones and televisions remain distinct from controls and replacement parts',()=>{
 const mk=(id,brand,type,code)=>({id,brand,name:brand+' '+code,type,codes:[code],aliases:[],source:'https://www.wikidata.org/wiki/Q123',checked:'2026-12-15',imageRights:'link-only',sourcePolicy:'external-ocr-only',sourceLicense:'CC0-1.0'});
 const rows=[mk('wd-phone','Nokia','mobile phone','RM-123'),mk('wd-tv','Sony','television','KDL-40X')];
 const check=(brand,object,mark)=>lookupCatalogue({brand,object,model:'Unknown',model_number:'Unknown',exact_match_status:'not_confirmed'},[ocr(brand+' '+mark)],rows);
 assert.equal(check('Nokia','Feature phone','RM-123')?.id,'wd-phone');
 assert.equal(check('Nokia','Mobile phone case','RM-123'),null);
 assert.equal(check('Sony','Television','KDL-40X')?.id,'wd-tv');
 assert.equal(check('Sony','TV remote control','KDL-40X'),null);
 assert.equal(check('Sony','TV replacement screen','KDL-40X'),null);
});

test('indexed lookup sends only hashed code candidates and preserves evidence gates',async()=>{
 const row={id:'wd-q28864618',brand:'Samsung',name:'Samsung Galaxy S8',type:'smartphone',codes:['SM-G950F'],aliases:[],source:'https://www.wikidata.org/wiki/Q28864618',checked:'2026-12-15',imageRights:'link-only',sourcePolicy:'external-ocr-only',sourceLicense:'CC0-1.0'};
 const obj={brand:'Samsung',object:'Samsung smartphone',model:'Unknown',model_number:'Unknown',exact_match_status:'not_confirmed'};
 const expected=await catalogueCodeHashes([ocr('SM-G950F')]);
 assert.ok(expected.length>=1);assert.ok(expected.every(x=>/^[a-f0-9]{64}$/.test(x)));
 const opts={url:'https://preview.example.invalid',key:'test-key',fetcher:async(url,opts)=>{
  assert.equal(url.pathname,'/rest/v1/rpc/od_preview_catalogue_find_v2');assert.equal(opts.method,'POST');
  const body=JSON.parse(opts.body);assert.equal(body.p_brand,'samsung');assert.ok(body.p_hashes.every(x=>/^[a-f0-9]{64}$/.test(x)));
  assert.ok(!opts.body.includes('SM-G950F'));return {ok:true,json:async()=>[{record:row}]};
 }};
 const a=await withIndexedCatalogue(obj,[ocr('Samsung SM-G950F')],opts);
 assert.equal(a.catalogue_match.id,row.id);assert.equal(a.catalogue_store,'indexed_database');assert.equal(a.exact_match_status,'not_confirmed');
 assert.equal((await withIndexedCatalogue(obj,[ocr('Samsung'),ocr('SM-G950F',1)],opts)).catalogue_match,null);
 assert.equal((await withIndexedCatalogue({...obj,object:'Samsung smartphone case'},[ocr('Samsung SM-G950F')],opts)).catalogue_match,null);
 assert.equal((await withIndexedCatalogue({...obj,model_number:'SM-G950F',exact_match_status:'likely'},[],opts)).catalogue_match,null);
 const fallback=await withIndexedCatalogue(buds,[ocr('Samsung SM-R630')],{...opts,fetcher:async()=>({ok:false})});assert.equal(fallback.catalogue_match.id,'samsung-buds3-pro');
 const dense=Array.from({length:100},(_,i)=>'part'+i+'x').join(' ');
 assert.equal(await catalogueCodeHashes(Array.from({length:15},(_,i)=>ocr(dense.replaceAll('part','p'+i+'part'),i))),null);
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

test('new household catalogue categories require independent maker and printed model evidence',async()=>{
 const examples=[['kettle','TWK7201GB','electric kettle'],['toaster','TAT7203GB','toaster'],['microwave','BFL523MB0B','microwave oven'],['vacuum cleaner','BCS932BGB','cordless vacuum cleaner'],['air fryer','MAF671B0GB','air fryer'],['fridge freezer','KGN34NWEAG','fridge-freezer'],['tumble dryer','WTH85226GB','tumble dryer'],['oven','HBG7341B1B','built-in oven'],['induction hob','PUE611BB5B','induction hob'],['hand mixer','MFQ2420BGB','hand mixer'],['blender','MSM6M622GB','hand blender'],['coffee machine','TIG20119','coffee machine'],['coffee grinder','MKM6003NGB','coffee grinder'],['electric shaver','S5585/30','electric shaver'],['hair dryer','BHD837/03','hair dryer'],['steam iron','DST8050/26','steam iron']];
 for(const [type,code,object] of examples){
  const brand=/^(?:electric shaver|hair dryer|steam iron)$/.test(type)?'Philips':'Bosch';
  const row={id:'test-'+code.toLowerCase().replace(/[^a-z0-9]+/g,'-'),brand,name:code+' '+type,type,codes:[code],aliases:[],source:brand==='Bosch'?'https://www.bosch-home.co.uk/en/category/small-appliances':'https://www.philips.co.uk/',checked:'2026-12-16',imageRights:'link-only',sourcePolicy:'external-ocr-only'};
  const data={brand,object,model:'Unknown',model_number:'Unknown',exact_match_status:'not_confirmed'};
  assert.equal(lookupCatalogue(data,[ocr(brand+' '+code)],[row])?.id,row.id,type);
  assert.equal(lookupCatalogue(data,[],[row]),null,type);
  assert.equal(lookupCatalogue(data,[ocr(brand),ocr(code,1)],[row]),null,type);
  assert.equal(lookupCatalogue({...data,object:'replacement '+object+' part'},[ocr(brand+' '+code)],[row]),null,type);
  assert.equal(lookupCatalogue({...data,object:'computer mouse'},[ocr(brand+' '+code)],[row]),null,type);
  const found=await withIndexedCatalogue(data,[ocr(brand+' '+code)],{url:'https://preview.example.invalid',key:'test',fetcher:async()=>({ok:true,json:async()=>[{record:row}]})});
  assert.equal(found.catalogue_match?.id,row.id,type);
  assert.equal(found.exact_match_status,'not_confirmed');
 }
});


test('EPA source evidence is restricted to approved dataset, category and same-photo printed model',async()=>{
 const row={id:'epa-qbg3-d468-2341264',brand:'Dell',name:'Dell UP3218Kt monitor',type:'monitor',codes:['UP3218Kt'],aliases:[],source:'https://data.energystar.gov/d/qbg3-d468',checked:'2026-12-16',imageRights:'link-only',sourcePolicy:'external-ocr-only',sourceLicense:'EPA open data',codeOrigin:'model number'};
 const obj={brand:'Dell',object:'Dell computer monitor',model:'Unknown',model_number:'Unknown',exact_match_status:'not_confirmed'};
 const opts={url:'https://test.supabase.co',key:'test',fetcher:async()=>({ok:true,json:async()=>[{record:row}]})};
 const found=await withIndexedCatalogue(obj,[ocr('Dell UP3218Kt')],opts);
 assert.equal(found.catalogue_match?.id,row.id);assert.equal(found.exact_match_status,'not_confirmed');assert.match(found.catalogue_match.basis,/ENERGY STAR/);
 assert.equal((await withIndexedCatalogue({...obj,model_number:'UP3218Kt',exact_match_status:'likely'},[],opts)).catalogue_match,null);
 assert.equal((await withIndexedCatalogue(obj,[ocr('Dell'),ocr('UP3218Kt',1)],opts)).catalogue_match,null);
 for(const bad of [{...row,source:'https://data.energystar.gov/d/pd96-rr3d'},{...row,source:row.source+'?x=1'},{...row,sourcePolicy:undefined},{...row,codes:['UP3218*']}]){
  assert.equal((await withIndexedCatalogue(obj,[ocr('Dell UP3218Kt')],{...opts,fetcher:async()=>({ok:true,json:async()=>[{record:bad}]})})).catalogue_match,null);
 }
});


test('additional EPA appliance categories require matching source, brand, category and printed code',async()=>{
 const datasets={'fridge freezer':'p5st-her9','dishwasher':'q8py-6w3f','freezer':'8t9c-g3tn','air conditioner':'5xn2-dv4h','air purifier':'gaa3-swy6','dehumidifier':'mgiu-hu4z','ceiling fan':'2te3-nmxp','ventilating fan':'8dv7-nngq','uninterruptible power supply':'ifxy-2uty'};
 for(const [type,ds] of Object.entries(datasets)){
  const row={id:'epa-'+ds+'-1234567',brand:'Example',name:'Example TX123 '+type,type,codes:['TX123'],aliases:[],source:'https://data.energystar.gov/d/'+ds,checked:'2026-12-16',imageRights:'link-only',sourcePolicy:'external-ocr-only',sourceLicense:'EPA open data',codeOrigin:'model number'};
  const obj={brand:'Example',object:'Example '+type,model:'Unknown',model_number:'Unknown',exact_match_status:'not_confirmed'};
  const opts={url:'https://test.supabase.co',key:'test',fetcher:async()=>({ok:true,json:async()=>[{record:row}]})};
  assert.equal((await withIndexedCatalogue(obj,[ocr('Example TX123')],opts)).catalogue_match?.id,row.id,type);
  assert.equal((await withIndexedCatalogue(obj,[ocr('Example'),ocr('TX123',1)],opts)).catalogue_match,null,type);
  assert.equal((await withIndexedCatalogue({...obj,object:'Example replacement '+type+' part'},[ocr('Example TX123')],opts)).catalogue_match,null,type);
  assert.equal((await withIndexedCatalogue({...obj,object:'Example toaster'},[ocr('Example TX123')],opts)).catalogue_match,null,type);
 }
});

test('reviewed photo metadata requires same-photo printed model, approved original and matching filename',async()=>{
 const {catalogueReference}=await import('../supabase/functions/_shared/product-catalogue.mjs');
 const row={brand:'Nikon',codes:['D5000'],referenceImage:{source:'https://commons.wikimedia.org/wiki/File:Nikon_D5000_body_(front).jpg',url:'https://upload.wikimedia.org/wikipedia/commons/9/95/Nikon_D5000_body_(front).jpg',credit:'Alessandro Pace',licence:'CC-BY-SA-4.0',licenceEvidence:'https://creativecommons.org/licenses/by-sa/4.0/',checked:'2026-12-17',match:'exact-model'}};
 assert.ok(catalogueReference(row,true));
 assert.equal(catalogueReference(row,false),null);
 for(const patch of [{licence:'all-rights-reserved'},{url:'https://evil.example/image.jpg'},{source:'https://commons.wikimedia.org/wiki/File:Nikon_D5100.jpg'},{match:'family'}])assert.equal(catalogueReference({...row,referenceImage:{...row.referenceImage,...patch}},true),null);
 const product={...row,id:'wd-q1030263',name:'Nikon D5000',type:'digital camera',source:'https://www.wikidata.org/wiki/Q1030263',checked:'2026-12-17',aliases:[],imageRights:'link-only',sourcePolicy:'external-ocr-only',sourceLicense:'CC0-1.0'};
 const d={brand:'Nikon',object:'Nikon digital camera',model:'Unknown',exact_match_status:'not_confirmed'};
 const result=withCatalogue(d,[ocr('Nikon D5000')],[product]);
 assert.ok(result.catalogue_match.referenceImage);
 assert.equal(result.exact_match_status,'not_confirmed');
 assert.equal(withCatalogue(d,[ocr('Nikon'),ocr('D5000',1)],[product]).catalogue_match,null);
});

test('catalogue technical feedback comes from printed model evidence, not visual guess',async()=>{
 const {catalogueTechnical}=await import('../supabase/functions/_shared/product-catalogue.mjs');
 const row={id:'wd-q1040045',brand:'Nikon',name:'Nikon D7000',type:'digital camera',codes:['D7000'],aliases:[],source:'https://www.wikidata.org/wiki/Q1040045',checked:'2026-12-17',imageRights:'link-only',sourcePolicy:'external-ocr-only',sourceLicense:'CC0-1.0',specifications:{Sensor:'DX CMOS','Effective pixels':16.2},specificationSource:'https://imaging.nikon.com/imaging/information/products_history/2010/'};
 const obj={brand:'Nikon',object:'Nikon digital camera',model:'Unknown',model_number:'Unknown',exact_match_status:'not_confirmed'};
 const match=withCatalogue(obj,[ocr('Nikon D7000')],[row]);
 assert.equal(match.catalogue_match.technical.fields.find(f=>f.label==='Sensor').value,'DX CMOS');
 assert.equal(match.exact_match_status,'not_confirmed');
 assert.equal(catalogueTechnical(row,false),null);
 assert.equal(catalogueTechnical({...row,specificationSource:'https://untrusted.example/spec'},true),null);
 assert.equal(withCatalogue(obj,[ocr('Nikon'),ocr('D7000',1)],[row]).catalogue_match,null);
});

test('verified manufacturer model evidence is separate from AI uncertainty, rejects conflicting and partial codes',()=>{
 const v=(d,e,rows=PRODUCTS)=>withCatalogue(d,e,rows).catalogue_match?.modelVerification;
 const match=v(buds,[ocr('Samsung SM-R630')]);
 assert.equal(match.status,'exact-catalogue-model');
 assert.equal(match.code,'SM-R630');
 assert.match(match.model,/Buds3 Pro/);
 assert.equal(withCatalogue(buds,[ocr('Samsung SM-R630')]).exact_match_status,'not_confirmed');
 for(const e of [[ocr('Samsung'),ocr('SM-R630',1)],[ocr('Samsung SM-R630 SM-R530')],[ocr('Samsung SM-R6300')],[]])assert.equal(v(buds,e),undefined);
 for(const patch of [{model:'Galaxy Buds2 Pro'},{reported_model_code:'SM-R530'},{warning:'Model mismatch'},{part_number:'EP-OR630'}])assert.equal(v({...buds,...patch},[ocr('Samsung SM-R630')]),undefined);
 const unrelated={...PRODUCTS.find(r=>r.id==='sony-dualsense-1'),id:'duplicate-other',name:'Conflicting controller'};
 assert.equal(v(buds,[ocr('Samsung SM-R630')],[...PRODUCTS,unrelated]).code,'SM-R630');
 const duplicate={...PRODUCTS.find(r=>r.id==='samsung-buds3-pro'),id:'duplicate-buds',name:'Conflicting earbuds'};
 assert.equal(v(buds,[ocr('Samsung SM-R630')],[...PRODUCTS,duplicate]),undefined);
});
test('official technical model and community source are labelled distinctly',()=>{
 const d={brand:'Dell',object:'Dell computer monitor',model:'Unknown',model_number:'Unknown',exact_match_status:'not_confirmed'};
 const row={id:'epa-qbg3-d468-2341264',brand:'Dell',name:'Dell UP3218Kt monitor',type:'monitor',codes:['UP3218Kt'],aliases:[],source:'https://data.energystar.gov/d/qbg3-d468',checked:'2026-12-16',imageRights:'link-only',sourcePolicy:'external-ocr-only',sourceLicense:'EPA open data',codeOrigin:'model number'};
 assert.equal(withCatalogue(d,[ocr('Dell UP3218Kt')],[row]).catalogue_match.modelVerification.authority,'official-model-number');
 const wd={...row,id:'wd-q123',source:'https://www.wikidata.org/wiki/Q123',sourceLicense:'CC0-1.0',codeOrigin:'model label'};
 assert.equal(withCatalogue(d,[ocr('Dell UP3218Kt')],[wd]).catalogue_match.modelVerification.status,'printed-code-source-match');
 assert.equal(withCatalogue(d,[ocr('Dell UP3218Kt')],[{...row,source:'https://example.com/'}]).catalogue_match.modelVerification,undefined);
});

// Reuse the reviewed model-boundary and 61 reference fixture regression tests.
{
const buds={brand:'Samsung',object:'wireless earbuds'};
const label=text=>[{photoIndex:0,text}];
test('printed model punctuation preserves number labels without accepting negations',()=>{
 for(const text of ['Samsung Model No. SM-R630','Samsung Model No: SM-R630','Samsung SM‑R630','Samsung SM-R630.','Samsung SMR630','Samsung SM R630'])
  assert.equal(lookupCatalogue(buds,label(text))?.modelVerification?.code,'SM-R630',text);
 for(const text of ['no Samsung SM-R630','Samsung no model SM-R630','Samsung replacement SM-R630','Samsung Model No. unclear SM-R630'])
  assert.equal(lookupCatalogue(buds,label(text)),null,text);
});
test('longer part numbers cannot certify a shorter model in either lookup path',async()=>{
 for(const code of ['SM-R630/XYZ','SM-R630-EU','SM-R630.1','SM-R630_A','ABC-SM-R630','SM-R630--XY','SM-R630–2','SM-R6300']){
  const input=label('Samsung '+code);
  assert.equal(lookupCatalogue(buds,input),null,code);
  const indexed=await withIndexedCatalogue(buds,input,{url:'https://example.invalid',key:'mock',fetcher:async()=>Response.json([])});
  assert.equal(indexed.catalogue_match,null,code);
 }
});

test('reviewed reference photos require an exact printed code on the same label',async()=>{
 const records=[{"id":"epa-t2v6-g4nf-2345216","name":"BIXOLON SRP-S300 printer","type":"printer","brand":"BIXOLON","codes":["SRP-S300"],"source":"https://data.energystar.gov/d/t2v6-g4nf","aliases":[],"checked":"2026-12-16","codeOrigin":"model number","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"EPA open data"},{"id":"epa-t2v6-g4nf-2350269","name":"Zebra GK420d printer","type":"printer","brand":"Zebra","codes":["GK420d"],"source":"https://data.energystar.gov/d/t2v6-g4nf","aliases":[],"checked":"2026-12-16","codeOrigin":"model number","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"EPA open data"},{"id":"wd-q107695044","name":"Alienware M11x","type":"laptop","brand":"Alienware","codes":["M11x"],"source":"https://www.wikidata.org/wiki/Q107695044","aliases":[],"checked":"2026-12-16","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q111968488","name":"Microsoft SideWinder 3D Pro","type":"game controller","brand":"Microsoft","codes":["SideWinder 3D Pro"],"source":"https://www.wikidata.org/wiki/Q111968488","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q116046113","name":"Casio HL-820A","type":"calculator","brand":"Casio","codes":["HL-820A"],"source":"https://www.wikidata.org/wiki/Q116046113","aliases":[],"checked":"2026-12-16","codeOrigin":null,"imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q119808370","name":"Logitech F710","type":"game controller","brand":"Logitech","codes":["F710"],"source":"https://www.wikidata.org/wiki/Q119808370","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q120735591","name":"Logitech F310","type":"game controller","brand":"Logitech","codes":["F310"],"source":"https://www.wikidata.org/wiki/Q120735591","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q134596861","name":"Nintendo Switch 2 Pro Controller","type":"game controller","brand":"Nintendo","codes":["Switch 2 Pro Controller"],"source":"https://www.wikidata.org/wiki/Q134596861","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q135910127","name":"Logitech MX Keys","type":"computer keyboard","brand":"Logitech","codes":["Y-R0073"],"source":"https://www.wikidata.org/wiki/Q135910127","aliases":[],"checked":"2026-12-15","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q139476990","name":"Casio fx-140","type":"calculator","brand":"Casio","codes":["fx-140"],"source":"https://www.wikidata.org/wiki/Q139476990","aliases":[],"checked":"2026-12-15","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q1646644","name":"Olivetti Echos 44 Color","type":"laptop","brand":"Olivetti","codes":["Echos 44 Color"],"source":"https://www.wikidata.org/wiki/Q1646644","aliases":[],"checked":"2026-12-16","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q21065099","name":"ASUS Chromebook C201","type":"laptop","brand":"ASUS","codes":["Chromebook C201"],"source":"https://www.wikidata.org/wiki/Q21065099","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775152","name":"Ryobi BE321VS","type":"belt sander","brand":"Ryobi","codes":["BE321VS"],"source":"https://www.wikidata.org/wiki/Q23775152","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775155","name":"DeWalt DW433K","type":"belt sander","brand":"DeWALT","codes":["DW433K"],"source":"https://www.wikidata.org/wiki/Q23775155","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775158","name":"Ridgid R2720","type":"belt sander","brand":"Ridgid","codes":["R2720"],"source":"https://www.wikidata.org/wiki/Q23775158","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775165","name":"Hitachi SB-75","type":"belt sander","brand":"Hitachi","codes":["SB-75"],"source":"https://www.wikidata.org/wiki/Q23775165","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775177","name":"Makita 5277NB","type":"circular saw","brand":"Makita","codes":["5277NB"],"source":"https://www.wikidata.org/wiki/Q23775177","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775179","name":"Makita 5057KB","type":"circular saw","brand":"Makita","codes":["5057KB"],"source":"https://www.wikidata.org/wiki/Q23775179","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775187","name":"Hitachi C7SB2","type":"circular saw","brand":"Hitachi","codes":["C7SB2"],"source":"https://www.wikidata.org/wiki/Q23775187","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775196","name":"Skil SHD77","type":"circular saw","brand":"Skil","codes":["SHD77"],"source":"https://www.wikidata.org/wiki/Q23775196","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775201","name":"DeWalt DW364","type":"circular saw","brand":"DeWALT","codes":["DW364"],"source":"https://www.wikidata.org/wiki/Q23775201","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775203","name":"Ridgid R3200","type":"circular saw","brand":"Ridgid","codes":["R3200"],"source":"https://www.wikidata.org/wiki/Q23775203","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775205","name":"DeWalt DW378G","type":"circular saw","brand":"DeWALT","codes":["DW378G"],"source":"https://www.wikidata.org/wiki/Q23775205","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775207","name":"DeWalt DW384","type":"circular saw","brand":"DeWALT","codes":["DW384"],"source":"https://www.wikidata.org/wiki/Q23775207","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775212","name":"DeWalt DW369","type":"circular saw","brand":"DeWALT","codes":["DW369"],"source":"https://www.wikidata.org/wiki/Q23775212","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775225","name":"Makita 4200NH","type":"circular saw","brand":"Makita","codes":["4200NH"],"source":"https://www.wikidata.org/wiki/Q23775225","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775233","name":"Ryobi CSB121","type":"circular saw","brand":"Ryobi","codes":["CSB121"],"source":"https://www.wikidata.org/wiki/Q23775233","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775240","name":"DeWalt DW368","type":"circular saw","brand":"DeWALT","codes":["DW368"],"source":"https://www.wikidata.org/wiki/Q23775240","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775242","name":"Makita 5007FK","type":"circular saw","brand":"Makita","codes":["5007FK"],"source":"https://www.wikidata.org/wiki/Q23775242","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775252","name":"Makita 5008NB","type":"circular saw","brand":"Makita","codes":["5008NB"],"source":"https://www.wikidata.org/wiki/Q23775252","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775469","name":"Makita JR3030T","type":"reciprocating saw","brand":"Makita","codes":["JR3030T"],"source":"https://www.wikidata.org/wiki/Q23775469","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775474","name":"Ridgid R3000","type":"reciprocating saw","brand":"Ridgid","codes":["R3000"],"source":"https://www.wikidata.org/wiki/Q23775474","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775475","name":"DeWalt DW308M","type":"reciprocating saw","brand":"DeWALT","codes":["DW308M"],"source":"https://www.wikidata.org/wiki/Q23775475","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775476","name":"Hitachi CR13V","type":"reciprocating saw","brand":"Hitachi","codes":["CR13V"],"source":"https://www.wikidata.org/wiki/Q23775476","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775481","name":"DeWalt DW304P","type":"reciprocating saw","brand":"DeWALT","codes":["DW304P"],"source":"https://www.wikidata.org/wiki/Q23775481","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775483","name":"DeWalt DW310","type":"reciprocating saw","brand":"DeWALT","codes":["DW310"],"source":"https://www.wikidata.org/wiki/Q23775483","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775490","name":"DeWalt DW309K","type":"reciprocating saw","brand":"DeWALT","codes":["DW309K"],"source":"https://www.wikidata.org/wiki/Q23775490","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775518","name":"DeWalt DW318","type":"jigsaw","brand":"DeWALT","codes":["DW318"],"source":"https://www.wikidata.org/wiki/Q23775518","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775528","name":"Hitachi FDV16VB2","type":"drill","brand":"Hitachi","codes":["FDV16VB2"],"source":"https://www.wikidata.org/wiki/Q23775528","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775536","name":"Makita HP1501","type":"drill","brand":"Makita","codes":["HP1501"],"source":"https://www.wikidata.org/wiki/Q23775536","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775542","name":"DeWalt D25103","type":"drill","brand":"DeWALT","codes":["D25103"],"source":"https://www.wikidata.org/wiki/Q23775542","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775548","name":"DeWalt DW400","type":"grinder","brand":"DeWALT","codes":["DW400"],"source":"https://www.wikidata.org/wiki/Q23775548","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775552","name":"DeWalt D28115","type":"grinder","brand":"DeWALT","codes":["D28115"],"source":"https://www.wikidata.org/wiki/Q23775552","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775553","name":"Hitachi G12SE2","type":"grinder","brand":"Hitachi","codes":["G12SE2"],"source":"https://www.wikidata.org/wiki/Q23775553","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775556","name":"Makita 9527NB","type":"grinder","brand":"Makita","codes":["9527NB"],"source":"https://www.wikidata.org/wiki/Q23775556","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775557","name":"DeWalt DW818","type":"grinder","brand":"DeWALT","codes":["DW818"],"source":"https://www.wikidata.org/wiki/Q23775557","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775559","name":"Hitachi G18MR","type":"grinder","brand":"Hitachi","codes":["G18MR"],"source":"https://www.wikidata.org/wiki/Q23775559","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775564","name":"DeWalt DW402","type":"grinder","brand":"DeWALT","codes":["DW402"],"source":"https://www.wikidata.org/wiki/Q23775564","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775567","name":"Hitachi G12SR2","type":"grinder","brand":"Hitachi","codes":["G12SR2"],"source":"https://www.wikidata.org/wiki/Q23775567","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775568","name":"Ridgid R1000","type":"grinder","brand":"Ridgid","codes":["R1000"],"source":"https://www.wikidata.org/wiki/Q23775568","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775569","name":"Ryobi AG451","type":"grinder","brand":"Ryobi","codes":["AG451"],"source":"https://www.wikidata.org/wiki/Q23775569","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q23775571","name":"Ryobi AG401","type":"grinder","brand":"Ryobi","codes":["AG401"],"source":"https://www.wikidata.org/wiki/Q23775571","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q24834988","name":"Casio fx-570MS","type":"calculator","brand":"Casio","codes":["fx-570MS"],"source":"https://www.wikidata.org/wiki/Q24834988","aliases":[],"checked":"2026-12-15","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q2941128","name":"Casio FX-850P","type":"calculator","brand":"Casio","codes":["FX-850P"],"source":"https://www.wikidata.org/wiki/Q2941128","aliases":[],"checked":"2026-12-15","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q30896835","name":"Casio CA-53W","type":"wristwatch","brand":"Casio","codes":["CA-53W"],"source":"https://www.wikidata.org/wiki/Q30896835","aliases":[],"checked":"2026-12-15","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q30942559","name":"Casio fx-5800P","type":"calculator","brand":"Casio","codes":["fx-5800P"],"source":"https://www.wikidata.org/wiki/Q30942559","aliases":[],"checked":"2026-12-15","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q48827880","name":"Casio fx-991EX","type":"calculator","brand":"Casio","codes":["fx-991EX"],"source":"https://www.wikidata.org/wiki/Q48827880","aliases":[],"checked":"2026-12-15","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q50809396","name":"Casio MG-770","type":"calculator","brand":"Casio","codes":["MG-770"],"source":"https://www.wikidata.org/wiki/Q50809396","aliases":[],"checked":"2026-12-16","codeOrigin":null,"imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q51167422","name":"Casio MG-777","type":"calculator","brand":"Casio","codes":["MG-777"],"source":"https://www.wikidata.org/wiki/Q51167422","aliases":[],"checked":"2026-12-16","codeOrigin":null,"imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q51742355","name":"Ricoh MP C306","type":"printer","brand":"Ricoh","codes":["MP C306"],"source":"https://www.wikidata.org/wiki/Q51742355","aliases":[],"checked":"2026-12-16","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"},{"id":"wd-q61781702","name":"Logitech Extreme 3D Pro","type":"game controller","brand":"Logitech","codes":["Extreme 3D Pro"],"source":"https://www.wikidata.org/wiki/Q61781702","aliases":[],"checked":"2026-12-15","codeOrigin":"model label","imageRights":"link-only","sourcePolicy":"external-ocr-only","sourceLicense":"CC0-1.0"}];
 for(const r of records){
  const code=r.codes[0],item={brand:r.brand,object:r.type,confidence:72};
  const printed=label(r.brand+' '+code);
  const options={url:'https://example.invalid',key:'mock',fetcher:async()=>Response.json([{record:r}])};
  const result=await withIndexedCatalogue(item,printed,options);
  const photo=result.catalogue_match?.referenceImage;
  assert.equal(photo?.match,'exact-model',r.id);
  assert.ok(photo.credit && photo.licenceEvidence);
  assert.equal(result.confidence,72);
  for(const evidence of [[],[...label(r.brand),{photoIndex:1,text:code}],label(r.brand+' '+code+'-XYZ')])
    assert.ok(!lookupCatalogue(item,evidence,[r])?.referenceImage,r.id);
  assert.ok(!lookupCatalogue({...item,part_number:'DIFFERENT123'},printed,[r])?.referenceImage);
 }
});

}
