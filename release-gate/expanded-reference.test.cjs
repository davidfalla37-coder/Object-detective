const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const fresh=require('./fresh-real-20261226.json');
const paths=['app/src/main/assets/index-2.html','editions/pro/app/src/main/assets/index-2.html','editions/ios/index.html'];
const page=(title,desc='',license='CC BY-SA 4.0')=>({title:'File:'+title+'.jpg',imageinfo:[{url:'https://upload.wikimedia.org/reference.jpg',mime:'image/jpeg',extmetadata:{Artist:{value:'Fixture photographer'},ImageDescription:{value:desc},LicenseShortName:{value:license}}}]});
const realDell={object:'Dell D/Dock PD01X laptop docking and expansion station',brand:'Dell',model:'D/Dock',model_number:'PD01X',confidence:.99,exact_match_status:'likely'};
const realUPS={object:'APC Back-UPS XS 1000 (BX1000) tower uninterruptible power supply',brand:'APC',model:'Back-UPS XS 1000',model_number:'BX1000',confidence:.99,exact_match_status:'likely'};
const realPhone={object:'Nokia 3310 candybar mobile phone (likely original model)',brand:'Nokia (likely)',model:'3310 (likely)',model_number:'Unknown',confidence:.99,exact_match_status:'likely'};
const realHarmonica={object:'Hohner Marine Band 10-hole diatonic harmonica in a hinged presentation box',brand:'Hohner',model:'Marine Band Classic (likely)',model_number:'Unknown',confidence:.99,exact_match_status:'likely'};
for(const file of paths){
 const h=fs.readFileSync(file,'utf8'),start=h.indexOf('function refWords('),end=h.indexOf('let referenceRetryContext=',h.indexOf('async function searchReferenceCatalogue('));
 const guard=h.indexOf('function odCatalogueCandidate(')>end?h.slice(h.indexOf('function odCatalogueCandidate('),h.indexOf('function odShowCatalogueCandidate(')):'';
 let requests=0,pages=[];
 const helper=name=>{const i=h.indexOf('function '+name+'(');return h.slice(i,h.indexOf('\n}',i)+2)};
 const api=vm.runInNewContext(guard+'\n'+helper('odReferenceLead')+'\n'+helper('odLikelyFamilyQuery')+'\n'+h.slice(start,end)+'\n({refTypeExampleSpec,refTypeExampleCandidate,refCandidate,refKnownCatalogue,refCategoryExamples,searchReferenceCatalogue,refCommercialLicenceURL})',{URL,URLSearchParams,AbortController,AbortSignal,setTimeout,clearTimeout,Date,console,fetch:async url=>{requests++;return {ok:true,status:200,headers:new Headers(),json:async()=>({query:{pages:Object.fromEntries(pages.map((p,i)=>[i,p]))},results:[]})}}});
 test(file+' — four actual prior AI responses retain a relevant category-photo route',()=>{
  for(const [data,example] of [[realDell,'laptop docking station'],[realUPS,'uninterruptible power supply'],[realPhone,'mobile phone'],[realHarmonica,'harmonica']])assert.equal(api.refTypeExampleSpec(data)?.query,example);
  for(const [data,source] of [[realDell,/Dell_E-Port_II_PR03X/],[realUPS,/APC_BR700G-TW/]]){
   const candidates=api.refCategoryExamples(data);assert.equal(candidates.length,1);assert.equal(candidates[0].categoryOnly,true);assert.match(candidates[0].sourceUrl,source);
   assert.ok(candidates[0].licenseUrl);assert.ok(candidates[0].credit);assert.ok(candidates[0].score<0);
  }
 });
 test(file+' — title plus explicit computer/power type caption is category-only, never exact',()=>{
  for(const [d,p] of [[realDell,page('Acer docking station','Dockingstation for an Acer TravelMate laptop')],[realUPS,page('Apc UPS example','Uninterruptible power supply')],[realPhone,page('Nokia 3120 mobile phone')],[realHarmonica,page('Harmonica')]]){
   const result=api.refTypeExampleCandidate(d,p);assert.ok(result?.categoryOnly);assert.equal(result.score,-30);assert.match(result.licenseUrl,/creativecommons.org\/licenses\/by-sa\/4.0/);
  }
 });
 test(file+' — no misleading UPS waveforms, dock accessories, toy/road car crossover or unlicensed media',()=>{
  for(const title of ['APC UPS uninterruptible power supply output waveform','Uninterruptible power supply circuit diagram','Uninterruptible power supply prototype','Uninterruptible power supply replacement battery','UPS delivery truck'])assert.equal(api.refTypeExampleCandidate(realUPS,page(title,'Uninterruptible power supply')),null,title);
  for(const title of ['Laptop docking station cover','Phone docking station','Laptop docking station with T61 laptop','Charging laptop docking station'])assert.equal(api.refTypeExampleCandidate(realDell,page(title,'Laptop docking station')),null,title);
  const toy={object:'Die-cast model of an early open touring car',confidence:.98};assert.equal(api.refTypeExampleSpec(toy)?.query,'die-cast model car');
  assert.ok(api.refTypeExampleCandidate(toy,page('Die-cast model car'))?.categoryOnly);
  assert.equal(api.refTypeExampleCandidate(toy,page('Renault touring car')),null);
  assert.equal(api.refTypeExampleCandidate({...toy,object:'Renault passenger car'},page('Die-cast model car')),null);
  assert.equal(api.refTypeExampleCandidate(realPhone,page('Mobile phone','', 'CC BY-NC 4.0')),null);
 });
 test(file+' — broadened independent categories do not remove the confidence or ambiguity guard',()=>{
  for(const [object,kind] of [['Ridgid vernier caliper','vernier caliper'],['Makita angle grinder','angle grinder'],['Bosch food processor','food processor'],['Sony portable radio','portable radio'],['Kidde smoke alarm','smoke alarm'],['Nikon camera tripod','tripod'],['mechanical keyboard','mechanical keyboard']]){
   const d={object,confidence:.98};assert.equal(api.refTypeExampleSpec(d)?.query,kind);assert.equal(api.refTypeExampleSpec({...d,confidence:.8}),null);assert.equal(api.refTypeExampleSpec({...d,identity_model_disputed:true}),null);
  }
  assert.equal(api.refTypeExampleSpec({object:'angle grinder or cordless drill',confidence:.99}),null);
 });
 test(file+' — explicitly blocked/disputed identification cannot fetch or offer a pinned photograph',async()=>{
  for(const data of [{...realUPS,identity_model_disputed:true},{...realDell,identity_evidence_blocked:true}]){
   const before=requests;assert.equal(api.refCategoryExamples(data).length,0);assert.equal(api.refKnownCatalogue(data),null);
   assert.equal((await api.searchReferenceCatalogue(data,'private test',true)).incomplete,false);assert.equal(requests,before);
  }
 });
 test(file+' — exact matching reference outranks the reviewed type-only fallback',async()=>{
  const exact=page('APC BX1000 uninterruptible power supply');pages=[exact];const r=await api.searchReferenceCatalogue(realUPS,'APC BX1000',false);
  assert.ok(r.score>0);assert.equal(!!r.categoryOnly,false);assert.match(r.title,/BX1000/);
  pages=[];const fallback=await api.searchReferenceCatalogue(realUPS,'APC BX1000',false);
  assert.ok(fallback.categoryOnly);assert.match(fallback.sourceUrl,/BR700G-TW/);
 });
 test(file+' — same-generation Renault trim comparison is a family lead only, never another generation or accessory',()=>{
  const d={object:'Renault Mégane III R.S.',brand:'Renault',model:'RS265',confidence:.98};
  const r=api.refCandidate(d,page('Renault Megane III RS 250'));assert.ok(r?.familyOnly);assert.match(r.title,/trim not verified/i);
  for(const title of ['Renault Megane II RS 225','Renault Megane IV RS 280','Renault Megane III RS 250 dashboard','Renault Megane III RS 250 toy'])assert.equal(api.refCandidate(d,page(title)),null,title);
 });
 test(file+' — fresh real meter and bicycle component get separate reviewed type-only photos, not fitment proof',()=>{
  for(const [key,type,pattern] of [['meter','digital multimeter',/Fluke_17B/],['derailleur','bicycle rear derailleur',/Shimano_Deore_Rear_Derailleur/]]){
   const data=fresh.find(x=>x.key===key).data;assert.equal(api.refTypeExampleSpec(data)?.query,type);
   const [hit]=api.refCategoryExamples(data);assert.ok(hit?.categoryOnly);assert.ok(hit.score<0);assert.match(hit.sourceUrl,pattern);assert.ok(hit.licenseUrl);
  }
  const d=fresh.find(x=>x.key==='derailleur').data;
  for(const title of ['Bicycle front derailleur','Rear derailleur hanger','Rear derailleur pulley','Rear derailleur mounting bracket','Rear derailleur cage','Rear derailleur diagram','Rear derailleur replacement part'])assert.equal(api.refTypeExampleCandidate(d,page(title)),null,title);
  assert.equal(api.refTypeExampleSpec({...d,object:'Bicycle rear derailleur hanger'}),null);
 });
 test(file+' — actual disputed Singer result neither fetches nor displays any reference',async()=>{
  const d=fresh.find(x=>x.key==='sewing').data;
  assert.equal(d.identity_model_disputed,true);const before=requests;
  assert.equal(api.refTypeExampleSpec(d),null);assert.equal(api.refCategoryExamples(d).length,0);
  assert.equal(api.refKnownCatalogue(d),null);
  assert.equal((await api.searchReferenceCatalogue(d,'Singer Featherweight',true)).incomplete,false);assert.equal(requests,before);
 });
 test(file+' — licence links derive from permitted licence, not arbitrary page URL',()=>{
  assert.equal(api.refCommercialLicenceURL('CC BY-SA 4.0'),'https://creativecommons.org/licenses/by-sa/4.0/');
  assert.equal(api.refCommercialLicenceURL('CC BY 3.0 CH'),'https://creativecommons.org/licenses/by/3.0/ch/');
  assert.equal(api.refCommercialLicenceURL('CC0 1.0'),'https://creativecommons.org/publicdomain/zero/1.0/');
  assert.equal(api.refCommercialLicenceURL('CC BY-NC 4.0'),'');
 });
}
