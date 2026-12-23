const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const file=process.env.OD_HTML;
const h=fs.readFileSync(file,'utf8');
const start=h.indexOf('function refWords('),end=h.indexOf('async function searchReferenceCatalogue(',start);
const catalogueGuard=h.indexOf('function odCatalogueCandidate(')>end?h.slice(h.indexOf('function odCatalogueCandidate('),h.indexOf('function odShowCatalogueCandidate(')):'';
const r=vm.runInNewContext(catalogueGuard+'\n'+h.slice(start,end)+'\n({refExactQuery,refVariantCompatible,refCandidate,refManufacturerPage})',{URL});
const page=title=>({title:'File:'+title+'.jpg',imageinfo:[{url:'https://upload.wikimedia.org/example.jpg',mime:'image/jpeg',extmetadata:{Artist:{value:'Creator'},LicenseShortName:{value:'CC BY-SA 4.0'}}}]});
const remote={brand:'TCL',object:'TCL RC833A smart TV voice remote control',model_number:'RC833A',part_number:'FMB5',exact_match_status:'likely'};
test('paired model and part code survive a single precise search',()=>assert.equal(r.refExactQuery(remote),'TCL RC833A FMB5'));
test('reviewed FMB5 record is not an FMB1 image page',()=>{
 const result=r.refManufacturerPage(remote);
 assert.ok(result);assert.match(result.url,/g0401000328/);
 assert.match(result.label,/no photograph listed/);
});
test('same model but conflicting part variant is not a reference match',()=>{
 const other=page('TCL RC833A FMB1 voice TV remote control');
 assert.equal(r.refVariantCompatible(remote,other.title),false);
 assert.equal(r.refCandidate(remote,other),null);
});
test('same model and known part variant can match only after media validation',()=>{
 const exact=page('TCL RC833A FMB5 voice TV remote control');
 const hit=r.refCandidate(remote,exact);assert.ok(hit);assert.ok(hit.score>=100);assert.ok(!hit.familyOnly);
 exact.imageinfo[0].extmetadata.LicenseShortName.value='All rights reserved';
 assert.equal(r.refCandidate(remote,exact),null);
});
test('model-only photo with omitted known variant remains a family lead',()=>{
 const result=r.refCandidate(remote,page('TCL RC833A voice TV remote control'));
 assert.ok(result?.familyOnly);assert.ok(result.score<100);
});
test('other categories apply the same checks without remote-specific rules',()=>{
 const d={brand:'Acme',object:'Acme cordless drill',model_number:'AD400',part_number:'KIT300'};
 assert.equal(r.refExactQuery(d),'Acme AD400 KIT300');
 assert.equal(r.refCandidate(d,page('Acme AD400 KIT301 cordless drill')),null);
 assert.ok(r.refCandidate(d,page('Acme AD400 KIT300 cordless drill')));
 assert.ok(r.refCandidate(d,page('Acme AD400 cordless drill'))?.familyOnly);
});
test('unrelated colour and size text are not reclassified as a part identifier',()=>{
 assert.equal(r.refExactQuery({...remote,part_number:'Unknown',variant:'black handle'}),'TCL RC833A');
 assert.equal(r.refExactQuery({...remote,part_number:'Unknown',variant:'FMB5'}),'TCL RC833A FMB5');
});
test('variant unknown stays a labelled possible source, not a false exact model',()=>{
 const result=r.refManufacturerPage({...remote,part_number:'Unknown'});
 assert.match(result.label,/possible variant/);
 assert.match(h,/A source listing is available; a matching photograph and exact variant are not verified/);
});
