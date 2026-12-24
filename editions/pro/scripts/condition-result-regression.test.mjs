import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const h=fs.readFileSync('app/src/main/assets/index-2.html','utf8');
const catalogueGuard=h.slice(h.indexOf('function odCatalogueCandidate('),h.indexOf('function odShowCatalogueCandidate('));
const base=catalogueGuard+'\n'+h.slice(h.indexOf('function refWords('),h.indexOf('async function searchReferenceCatalogue('));
const c=h.slice(h.indexOf('function odOwnerCondition('),h.indexOf('function odApplyCompactResult('));
const nodes={};
const node=()=>({textContent:'',className:'',value:'',hidden:false,href:'',children:[],classList:{add(){},remove(){}},replaceChildren(){this.children=[]},append(n){this.children.push(n)},getAttribute(){return this.href},closest(){return {querySelector:()=>nodes.label}}});
for(const key of ['condition_badge','value_estimate','condition','value-basis','sold-comparison','od-condition-control','od-owner-condition','od-condition-disclosure','label'])nodes[key]=node();
const history=[{id:7,data:{object:'Test',condition_grade:'used'}}],confirmed={photo:{photo_set_key:'photo'}};
let rendered,listed,stored;
const context={URL,document:{getElementById:id=>nodes[id],createElement:node},readHistory:()=>history,writeHistory:()=>true,renderHistory(){},readConfirmedResults:()=>confirmed,localStorage:{setItem:(k,v)=>stored=JSON.parse(v)},CONFIRMED_RESULTS_KEY:'confirmed',odApplyCompactResult:d=>rendered=d,updateSellDraft:d=>listed=d};
const r=vm.runInNewContext(base+'\n'+c+'\n({odOwnerCondition,odConditionView,odConditionPresentation,odStoreCondition,odRefreshCondition,odReferenceUnavailable,refDesignSpec,refDesignCandidate})',context);
const clean={brand:'AIRTEC',manufacturer:'AIRTEC',object:'AIRTEC clamp-on foam engine intake air filter',model:'Unknown',part_number:'Unknown',is_vehicle_part:true,condition_grade:'used',condition:'Used',condition_evidence:'Clean foam surface, no visible scratches or wear marks.',value_estimate:'£15–£30'};
test('clean unboxed item is not classified as used; owner-new condition uses the actual manufacturer range only',()=>{
 assert.equal(r.odConditionView(clean).label,'Condition unconfirmed');
 const v=r.odConditionView({...clean,owner_condition:'new'});
 assert.equal(v.label,'New / unused');assert.equal(v.value,'From £50.99');assert.equal(v.valueLabel,'Manufacturer new price');assert.match(v.basis,/exact variant unconfirmed/);assert.equal(v.allowAsk,false);
 assert.equal(r.odConditionView({...clean,part_number:'ATIKREN5',owner_condition:'new'}).value,'Not verified');
 assert.equal(r.odConditionView({...clean,object:'AIRTEC foam air filter sock',owner_condition:'new'}).value,'Not verified');
});
test('universal condition workflow does not invent retail prices or carry condition into other objects',()=>{
 for(const item of ['watch','earbuds','cordless drill','toy','sofa','television','wine bottle']){
 const data={object:item,condition_grade:'used',value_estimate:'£25–£50',condition:'Used'};
 assert.equal(r.odConditionView(data).label,'Condition unconfirmed');
 assert.equal(r.odConditionView({...data,owner_condition:'new'}).value,'Not verified');
 assert.equal(r.odConditionView({...data,owner_condition:'used'}).value,'£25–£50');
 assert.equal(r.odConditionView({...data,owner_condition:'damaged'}).value,'Not verified');
 }
 assert.equal(r.odOwnerCondition('bogus'),'');
 assert.equal(r.odConditionView({...clean,condition_evidence:'Visible scratches and scuffs.'}).label,'Visible signs of wear');
 assert.equal(r.odConditionView({...clean,condition_evidence:'No visible scratches or scuffs.'}).label,'Condition unconfirmed');
});
test('actual result refresh updates badge, valuation, sale draft and persisted history together',()=>{
 const raw={...clean,local_result_id:7,photo_set_key:'photo',owner_condition:'new'};
 r.odRefreshCondition(raw);r.odStoreCondition(raw);
 assert.equal(nodes.condition_badge.textContent,'New / unused');assert.equal(nodes.label.textContent,'Manufacturer new price');
 assert.equal(rendered.value_estimate,'From £50.99');assert.equal(listed.owner_condition,'new');
 assert.equal(history[0].data.owner_condition,'new');assert.equal(stored.photo.owner_condition,'new');
 assert.equal(raw.value_estimate,'£15–£30');assert.equal(raw.condition_grade,'used');
 raw.owner_condition='damaged';r.odRefreshCondition(raw);r.odStoreCondition(raw);
 assert.equal(rendered.value_estimate,'Not verified');assert.equal(history[0].data.owner_condition,'damaged');
 assert.match(h,/resultData\.owner_condition=declaredCondition/);
 assert.match(h,/selectedFiles=\[\];\s*document\.getElementById\('od-capture-condition'\)\.value=''/);
 assert.match(h,/odRefreshCondition\(data\);odStoreCondition\(data\)/);
 assert.match(h,/odConditionView\(item\.data\|\|\{\}\)\.value/);
 assert.match(h,/conditionView\.allowAsk\?suggestedAskPrice/);
});
test('reference misses offer real external manufacturer/search links, never an image labelled exact without evidence',()=>{
 const empty=node(),note=node(),search=node();search.href='https://www.google.com/search?tbm=isch&q=foam+air+filter';
 r.odReferenceUnavailable(empty,note,{url:'https://www.airtecmotorsport.com/product/airtec-motorsport-replacement-air-filter-foam-filters/'},search);
 assert.equal(empty.children[0].textContent,'View source listing');assert.equal(empty.children[0].href,'https://www.airtecmotorsport.com/product/airtec-motorsport-replacement-air-filter-foam-filters/');assert.match(note.textContent,/^No matching reference photograph found for this product\./);assert.equal(empty.textContent,'No matching photo');assert.match(note.textContent,/matching photograph and exact variant are not verified/);
 r.odReferenceUnavailable(empty,note,null,search,true);
 assert.equal(empty.children[0].textContent,'Search for comparison photos');assert.match(note.textContent,/^A matching reference photograph could not be displayed\./);assert.equal(empty.textContent,'Reference photo unavailable');assert.match(note.textContent,/unverified/);
 const noLink=node();r.odReferenceUnavailable(empty,note,null,noLink);assert.equal(empty.children.length,0);assert.match(note.textContent,/^No matching reference photograph found for this product\./);
 assert.match(h,/No exact matching reference photograph found for this product\./);assert.match(h,/No accepted matching reference photograph for this product\./);
 const page=(title,license='CC BY-SA 4.0')=>({title:'File:'+title+'.jpg',imageinfo:[{url:'https://upload.wikimedia.org/example.jpg',extmetadata:{Artist:{value:'Creator'},LicenseShortName:{value:license}}}]});
 assert.equal(r.refDesignSpec(clean).query,'AIRTEC foam air filter');
 assert.equal(r.refDesignCandidate(clean,page('AIRTEC replacement foam air filter'))?.designOnly,true);
 for(const title of ['AIRTEC foam filter kit','AIRTEC foam cabin air filter','AIRTEC foam air filter sock','Airtec foam air filter diagram','Other brand foam air filter'])assert.equal(r.refDesignCandidate(clean,page(title)),null);
 assert.equal(r.refDesignCandidate(clean,page('AIRTEC foam air filter','All rights reserved')),null);
});
