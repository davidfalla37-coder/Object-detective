const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const h=fs.readFileSync(process.env.OD_HTML||'app/src/main/assets/index-2.html','utf8');
const start=h.indexOf('function refWords('),end=h.indexOf('async function searchReferenceCatalogue(',start);
const guard=h.indexOf('function odCatalogueCandidate(')>end?h.slice(h.indexOf('function odCatalogueCandidate('),h.indexOf('function odShowCatalogueCandidate(')):'';
const api=vm.runInNewContext(guard+'\n'+h.slice(start,end)+'\n({refTypeExampleSpec,refTypeExampleCandidate,refCandidate})',{URL});
const d={object:'Acme cordless drill',brand:'Acme',model_number:'ABC-123',confidence:.98};
const page=(title,licence='CC BY-SA 4.0')=>({title:'File:'+title+'.jpg',imageinfo:[{url:'https://upload.wikimedia.org/example.jpg',mime:'image/jpeg',extmetadata:{Artist:{value:'Photographer'},LicenseShortName:{value:licence}}}]});
test('strong object type can supply clearly different type example despite unavailable exact model',()=>{
 const p=page('Bosch cordless drill');const r=api.refTypeExampleCandidate(d,p);
 assert.ok(r?.categoryOnly); assert.equal(r.score,-30); assert.equal(api.refCandidate(d,p),null);
 assert.match(r.title,/cordless drill example/);assert.ok(r.sourceUrl.startsWith('https://commons.wikimedia.org/wiki/File'));
});
test('reject unrelated items, accessories, replicas, illustrations and weak or disputed identifications',()=>{
 for(const name of ['cordless drill battery pack','toy cordless drill','cordless drill diagram','cordless drill charger','cordless drill box','cordless drill attachment','cordless screwdriver'])assert.equal(api.refTypeExampleCandidate(d,page(name)),null,name);
 for(const x of [{...d,confidence:.8},{...d,identity_evidence_blocked:true},{...d,identity_model_disputed:true},{...d,object:'possibly a cordless drill'},{...d,object:'cordless drill or sewing machine'},{...d,object:'cordless drill replacement part'}])assert.equal(api.refTypeExampleCandidate(x,page('cordless drill')),null);
});
test('require original permitted photograph, attribution and commercial-use licence',()=>{
 for(const [field,value] of [['mime','image/svg+xml'],['url','https://example.com/photo.jpg']]){
 const p=page('cordless drill');p.imageinfo[0][field]=value;assert.equal(api.refTypeExampleCandidate(d,p),null);
 }
 for(const license of ['All rights reserved','CC BY-NC 4.0','CC BY-ND 4.0'])assert.equal(api.refTypeExampleCandidate(d,page('cordless drill',license)),null);
 const restricted=page('cordless drill');restricted.imageinfo[0].extmetadata.Restrictions={value:'Restricted'};assert.equal(api.refTypeExampleCandidate(d,restricted),null);
 const anonymous=page('cordless drill');delete anonymous.imageinfo[0].extmetadata.Artist;assert.equal(api.refTypeExampleCandidate(d,anonymous),null);
});
test('cover multiple distinct product categories without guessing brand or variant',()=>{
 for(const [object,title] of [['Nikon DSLR camera','Canon digital camera'],['Casio wristwatch','Citizen wristwatch'],['digital multimeter','Fluke digital multimeter'],['electric guitar','Fender electric guitar'],['electric kettle','electric kettle'],['mountain bicycle','mountain bike']]){
 const p=api.refTypeExampleCandidate({object,confidence:.99},page(title));assert.ok(p?.categoryOnly,object);
 }
});
test('Pro search includes named product candidate and optional illustrative search remains nonblocking',()=>{
 assert.match(h,/map\(p=>refCandidate\(target,p\)\|\|refFamilyCandidate\(target,p\).*refNamedProductCandidate\(target,p\)\)\.filter\(Boolean\)/);
 assert.match(h,/typeExample\)requests\.push/);
 assert.match(h,/Different product; not evidence of model/);
});
