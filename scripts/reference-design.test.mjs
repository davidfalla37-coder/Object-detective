import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const h=fs.readFileSync('app/src/main/assets/index-2.html','utf8');
const catalogueGuard=h.slice(h.indexOf('function odCatalogueCandidate('),h.indexOf('function odShowCatalogueCandidate('));
const r=vm.runInNewContext(catalogueGuard+'\n'+h.slice(h.indexOf('function refWords('),h.indexOf('async function searchReferenceCatalogue('))+'\n({refDesignSpec,refDesignCandidate,refCompactQuery,refPrimaryObject,refIds,refExactQuery,refCandidate,refManufacturerPage,refCatalogueQid,refCatalogueFileTitles,refVehiclePartQuery,odUpgradeCatalogue,odUpgradeType,odFitmentCheck})',{URL});
const page=(title,licence='CC BY-SA 4.0')=>({title:'File:'+title+'.jpg',imageinfo:[{url:'https://upload.wikimedia.org/example.jpg',extmetadata:{Artist:{value:'Creator'},LicenseShortName:{value:licence}}}]});
const brush={brand:'Oral-B',object:'Oral-B rechargeable oscillating-rotating electric toothbrush with detachable round brush head',model:'Unknown'};
const tap={brand:'Unknown',object:'Deck-mounted twin-lever waterfall bath mixer tap',model:'Unknown'};
test('short searches and separately labelled design-only results',()=>{
  assert.equal(r.refDesignSpec(brush).query,'Oral-B electric toothbrush');
  assert.equal(r.refDesignSpec(tap).query,'waterfall bath mixer tap');
  assert.equal(r.refDesignCandidate(brush,page('Oral-B electric toothbrush'))?.designOnly,true);
  assert.equal(r.refDesignCandidate(tap,page('Waterfall bath mixer tap'))?.designOnly,true);
});
test('reject other brands, accessories, wrong tap types, and unlicensed sources',()=>{
  for(const p of [page('Philips electric toothbrush'),page('Oral-B electric toothbrush replacement brush head'),page('Oral-B electric toothbrush','All rights reserved')])assert.equal(r.refDesignCandidate(brush,p),null);
  for(const p of [page('Waterfall basin mixer tap'),page('Bath mixer tap'),page('Waterfall bath mixer tap cartridge')])assert.equal(r.refDesignCandidate(tap,p),null);
  assert.equal(r.refDesignCandidate({...brush,model_number:'AB-1234'},page('Oral-B electric toothbrush')),null);
  assert.equal(r.refDesignSpec({...brush,model:'Pro 3'}),null);
});
test('works for other branded categories without changing identification',()=>{
 const d={brand:'Bosch',object:'Bosch cordless electric drill driver'};
 assert.equal(r.refDesignCandidate(d,page('Bosch cordless electric drill driver'))?.designOnly,true);
 assert.equal(r.refDesignCandidate(d,page('Bosch cordless electric drill driver replacement parts')),null);
});
test('candidate stays below family and uses original licence verification',()=>{
 assert.match(h,/refFamilyCandidate\(target,p\).*refDesignCandidate\(target,p\)/);
 assert.match(h,/refFamilyCandidate\(target,page\)\|\|refDesignCandidate\(target,page\)/);
 assert.match(h,/Similar design comparison \(not exact\)/);
});

test('device retest: reject Junior and explicitly conflicting colours even when brand and object agree',()=>{
  assert.equal(r.refDesignCandidate(brush,page('Oral-B Junior Electric Toothbrush - 38247053665')),null);
  assert.equal(r.refDesignCandidate({...brush,variant:'Black handle'},page('Oral-B purple electric toothbrush')),null);
  assert.equal(r.refDesignCandidate({...brush,identifying_clues:'Black handle, yellow and white bristles'},page('Oral-B pink electric toothbrush')),null);
  assert.equal(r.refDesignCandidate({...brush,variant:'Black handle'},page('Oral-B black electric toothbrush'))?.designOnly,true);
  assert.equal(r.refDesignCandidate({...brush,object:'Oral-B Junior electric toothbrush'},page('Oral-B Junior electric toothbrush'))?.designOnly,true);
});
test('all catalogue paths apply the original target variant guard',()=>{
 assert.match(h,/filter\(p=>refVariantCompatible\(target,p\.title\)\)/);
 assert.match(h,/filter\(page=>refVariantCompatible\(target,page\.title\)\)/);
 assert.match(h,/if\(!refVariantCompatible\(data,item\.title\)\)return null/);
});

test('primary-item search ignores attached equipment but rejects accessories and other brands',()=>{
  const d={brand:'Bosch',object:'Bosch cordless drill driver with an attached auxiliary handle',model:'Unknown'};
  assert.equal(r.refDesignSpec(d).query,'Bosch cordless drill driver');
  assert.equal(r.refCompactQuery(d),'Bosch cordless drill driver');
  assert.ok(r.refDesignCandidate(d,page('Bosch cordless drill driver'))?.designOnly);
  assert.equal(r.refDesignCandidate(d,page('Makita cordless drill driver')),null);
  assert.equal(r.refDesignCandidate(d,page('Bosch cordless drill driver replacement parts')),null);
  assert.equal(r.refDesignCandidate({...d,model_number:'AB-1234'},page('Bosch cordless drill driver')),null);
});
test('reference queries preserve model codes and mobile-compatible timeouts',()=>{
  assert.match(h,/const queries=refQueryPlan\(target,query\)/);
  assert.match(h,/vehicle\?\.query,precise,ids\[0\]/);
  assert.match(h,/new AbortController\(\)/);
  assert.match(h,/finally\{clearTimeout\(timer\);\}/);
});

test('16 Dec TCL RC833A device report: tentative code stays in exact photo search without upgrading confidence',()=>{
 const d={brand:'TCL',object:'TCL RC833A smart TV voice remote control',model:'RC833A (not independently confirmed)',identifying_clues:'TCL Channel key, voice assistant',exact_match_status:'likely'};
 assert.equal(r.refIds(d)[0],'RC833A');
 assert.equal(r.refExactQuery(d),'TCL RC833A');
 assert.equal(r.refCandidate(d,page('TCL RC833A remote control'))?.title,'TCL RC833A remote control.jpg');
 assert.equal(r.refCandidate(d,page('TCL RC833 remote control')),null);
 assert.equal(r.refCandidate(d,page('TCL RC833A remote control','All rights reserved')),null);
 assert.equal(r.refCandidate(d,page('TCL RC833A Roku remote control')),null);
 assert.equal(r.refManufacturerPage(d)?.url,'https://fixpart.co.uk/product/tcl-g0401000263-remote-control-television');
 assert.notEqual(r.refManufacturerPage({...d,model:'RC833A FMB5'})?.url,'https://fixpart.co.uk/product/tcl-g0401000263-remote-control-television');
 assert.equal(d.exact_match_status,'likely');
 assert.match(h,/const publicQuery=refExactQuery\(target\)/);
 assert.match(h,/encodeURIComponent\(refExactQuery\(data\)/);
});

test('catalogue image candidates use only grounded Wikidata entity IDs and non-deprecated raster files',()=>{
 const d={catalogue_match:{level:'candidate',name:'Nikon D5000',brand:'Nikon',source:'https://www.wikidata.org/wiki/Q1030263'}};
 assert.equal(r.refCatalogueQid(d),'Q1030263');
 assert.equal(r.refCatalogueQid({catalogue_match:{...d.catalogue_match,source:'https://example.com/wiki/Q1030263'}}),'');
 const c=(value,rank='normal')=>({rank,mainsnak:{datavalue:{value}}});
 assert.equal(JSON.stringify(r.refCatalogueFileTitles({claims:{P18:[c('Nikon_D5000.jpg','preferred'),c('Other.jpg'),c('Bad.jpg','deprecated')]}})),JSON.stringify(['File:Nikon D5000.jpg']));
 assert.match(h,/refSearchCatalogueEntity\(target,catalogueQid\)/);
 assert.match(h,/No photo available for this item\./);
 assert.match(h,/empty\.textContent='Searching…'/);
});

test('AIRTEC device report: automotive search drops Unknown and links official filter range without claiming fitment',()=>{
 const d={brand:'AIRTEC',manufacturer:'AIRTEC',part_number:'Unknown',object:'AIRTEC clamp-on foam engine air intake filter',vehicle_type:'Unknown'};
 assert.equal(r.refVehiclePartQuery(d),'AIRTEC foam air filter');
 assert.equal(r.refVehiclePartQuery({...d,part_number:'CC-501-70'}),'AIRTEC CC-501-70 foam air filter');
 assert.equal(r.refManufacturerPage(d)?.url,'https://www.airtecmotorsport.com/product/airtec-motorsport-replacement-air-filter-foam-filters/');
 assert.notEqual(r.refManufacturerPage({...d,object:'AIRTEC foam air filter sock'})?.url,r.refManufacturerPage(d)?.url);
 assert.match(h,/encodeURIComponent\(refVehiclePartQuery\(data\)\)/);
});

test('upgrade catalogue separates filter and kit prices and does not assert fitment',()=>{
 const d={is_vehicle_part:true,brand:'AIRTEC',manufacturer:'AIRTEC',object:'AIRTEC clamp-on foam engine air intake filter',part_number:'Unknown'};
 const rows=r.odUpgradeCatalogue(d);
 assert.equal(rows.length,1);
 assert.equal(rows[0].price,50.99);
 assert.equal(r.odUpgradeCatalogue({...d,object:'AIRTEC induction kit',part_number:'ATIKREN5'})[0].price,255.20);
 assert.equal(rows[0].scope,'replacement component');
 assert.equal(r.odUpgradeCatalogue({...d,object:'AIRTEC foam air filter sock'}).length,0);
 assert.equal(r.odUpgradeCatalogue({...d,part_number:'OTHER-1234'}).length,0);
 assert.equal(r.odUpgradeCatalogue({...d,is_vehicle_part:false}).length,0);
 assert.equal(r.odUpgradeCatalogue({...d,object:'AIRTEC induction kit',part_number:'ATIKREN5'})[0].code,'ATIKREN5');
 assert.equal(r.odUpgradeCatalogue({...d,object:'AIRTEC foam air filter',part_number:'ATIKREN5'}).length,0);
 assert.equal(r.odUpgradeCatalogue({...d,brand:'Ramair',manufacturer:'Ramair',object:'induction kit',part_number:'JSK-314-BK'})[0].code,'JSK-314-BK');
 assert.equal(r.odUpgradeCatalogue({...d,brand:'Forge Motorsport',manufacturer:'Forge Motorsport',object:'recirculation valve',part_number:'FMDVRMR'})[0].price,null);
 assert.match(h,/odRenderUpgradeCatalogue\(data\);/);
 assert.match(h,/Previous AI resale estimate hidden/);
});

test('multi-make fitment leads distinguish variant, generation, year and steering without claiming confirmed fit',()=>{
 const get=(brand,code,object='induction kit')=>r.odUpgradeCatalogue({is_vehicle_part:true,brand,manufacturer:brand,part_number:code,object})[0];
 const ford=get('AIRTEC','ATIKFO7');
 assert.equal(ford.price,376.50);
 assert.equal(r.odFitmentCheck(ford,{make:'Ford',model:'Fiesta',variant:'ST180',generation:'Mk7'}).status,'listed_lead');
 assert.equal(r.odFitmentCheck(ford,{make:'Ford',model:'Fiesta',variant:'ST180'}).status,'incomplete');
 assert.equal(r.odFitmentCheck(ford,{make:'Ford',model:'Fiesta',variant:'1.0 EcoBoost',generation:'Mk7'}).status,'not_listed');
 assert.equal(r.odFitmentCheck(ford,{make:'Renault',model:'Megane'}).status,'not_listed');
 const suzuki=get('Forge Motorsport','FMINDK29');
 const v={make:'Suzuki',model:'Swift',variant:'Sport 1.4 Turbo',generation:'ZC33S'};
 assert.equal(r.odFitmentCheck(suzuki,v).status,'incomplete');
 assert.equal(r.odFitmentCheck(suzuki,{...v,steering:'LHD'}).status,'not_listed');
 assert.equal(r.odFitmentCheck(suzuki,{...v,steering:'RHD'}).status,'listed_lead');
 const milltek=get('Milltek','SSXTY200','exhaust system');
 const y={make:'Toyota',model:'Yaris',generation:'Gen 2',variant:'GR 1.6T'};
 assert.equal(r.odFitmentCheck(milltek,{...y,year:'2023'}).status,'not_listed');
 assert.equal(r.odFitmentCheck(milltek,{...y,year:'2025'}).status,'listed_lead');
 assert.match(r.odFitmentCheck(milltek,{...y,year:'2025'}).message,/OPF\/GPF/);
 assert.ok(get('AIRTEC','ATIKFK801'));
 assert.ok(get('Eibach','E10-55-019-01-22','lowering springs'));
 assert.ok(get('Turbosmart','TS-0223-1268','diverter valve'));
 assert.equal(r.odFitmentCheck({},v).status,'unverified');
 assert.match(h,/Related upgrade, not identified from photo/);
});
