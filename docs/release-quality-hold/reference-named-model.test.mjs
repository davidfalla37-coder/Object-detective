import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const editions=['OD_FREE','OD_PRO','OD_IOS'];
const page=(title,metadata={},mime='image/jpeg')=>({title:'File:'+title+'.jpg',imageinfo:[{mime,url:'https://upload.wikimedia.org/wikipedia/commons/mock.jpg',extmetadata:{Artist:{value:'Fixture author'},LicenseShortName:{value:'CC BY-SA 4.0'},...metadata}}]});
const buds={brand:'Samsung',object:'Samsung Galaxy Buds3 Pro wireless earbuds',model:'Galaxy Buds3 Pro',model_number:'SM-R630',exact_match_status:'likely',confidence:.9};
const camera={brand:'Nikon',object:'Nikon digital camera',model:'Coolpix P950',model_number:'NIK-P950',exact_match_status:'likely',confidence:.9};
const laptop={brand:'Lenovo',object:'Lenovo ThinkPad X1 Carbon laptop',model:'ThinkPad X1 Carbon',model_number:'21HM',exact_match_status:'likely',confidence:.9};
for(const edition of editions){
 const h=fs.readFileSync(process.env[edition],'utf8');
 function context(fetch=async()=>{throw new Error('fixture network');},packaged=false){
   let core=h.slice(h.indexOf('function refWords('),h.indexOf('let referenceRetryContext'));
   if(!core.includes('function odCatalogueCandidate(')){const a=h.indexOf('function odCatalogueCandidate('),b=h.indexOf('\n}',a)+2;core=h.slice(a,b)+'\n'+core;}
   if(packaged)core=core.replace('/*OD_PACKAGED_REFERENCE_PHOTOS*/{}','{starterBattery:"data:image/jpeg;base64,BA=="}');
   return vm.runInNewContext(core+'\n({refNamedProductSpec,refNamedProductCandidate,refCandidate,refQueryPlan,searchReferenceCatalogue,refStoredCataloguePhoto,refOriginalFileKey})',{URL,URLSearchParams,AbortController,setTimeout,clearTimeout,fetch,navigator:{onLine:true},odReferenceLead:()=>'',odLikelyFamilyQuery:()=>''});
 }
 test(edition+' — commercial-name search handles missing technical code without upgrading model confidence',()=>{
   const r=context();
   assert.ok(r.refQueryPlan(buds,buds.object).includes('Samsung Galaxy Buds3 Pro'));
   assert.ok(r.refQueryPlan(buds,buds.object).includes('Samsung SM-R630'));
   for(const [d,t] of [[buds,'Samsung Galaxy Buds3 Pro wireless earbuds'],[camera,'Nikon Coolpix P950 camera'],[laptop,'Lenovo ThinkPad X1 Carbon laptop']]){
     const hit=r.refNamedProductCandidate(Object.freeze(d),page(t));assert.ok(hit?.familyOnly,t);assert.equal(hit.score,45);
   }
   assert.ok(r.refNamedProductCandidate(buds,page('Samsung Galaxy Buds 3 Pro')));
   assert.equal(buds.exact_match_status,'likely');
 });
 test(edition+' — wrong models, variants, accessories and source restrictions are rejected',()=>{
   const r=context();
   for(const t of ['Samsung Galaxy Buds3 earbuds','Samsung Galaxy Buds2 Pro','Samsung Galaxy Buds3 Pro Max','Samsung Galaxy Buds3 Pro 2','Samsung Galaxy Buds3 Pro charging case','Samsung Galaxy Buds3 Pro compatible with cases','Other Galaxy Buds3 Pro','Samsung Galaxy Buds3 Pro replacement earbuds'])assert.equal(r.refNamedProductCandidate(buds,page(t)),null,t);
   assert.equal(r.refNamedProductCandidate(buds,page('Samsung Galaxy Buds3 Pro',{Restrictions:{value:'Non-commercial only'}})),null);
   assert.equal(r.refNamedProductCandidate(buds,page('Samsung Galaxy Buds3 Pro',{LicenseShortName:{value:'All rights reserved'}})),null);
   assert.equal(r.refNamedProductCandidate(buds,page('Samsung Galaxy Buds3 Pro',{},'image/svg+xml')),null);
   assert.equal(r.refCandidate(buds,page('Samsung SM-R630 replacement for wireless earbuds')),null);
   assert.equal(r.refCandidate(buds,page('Samsung SM-R630 wireless earbuds',{Restrictions:{value:'Non-commercial only'}})),null);
   assert.equal(r.refNamedProductSpec({...buds,identity_evidence_blocked:true}),null);
   assert.equal(r.refNamedProductSpec({...buds,identity_model_disputed:true}),null);
   assert.equal(r.refNamedProductSpec({...buds,model:'Wireless Professional'}),null);
   assert.equal(r.refNamedProductSpec({...buds,model:'SM-R630'}),null);
 });
 test(edition+' — actual search route returns named candidate, exact technical code still wins',async()=>{
   for(const exact of [false,true]){
    const calls=[];
    const r=context(async url=>{
      calls.push(url);const u=new URL(url);if(u.hostname==='api.openverse.org')return {ok:true,status:200,json:async()=>({results:[]})};
      const q=u.searchParams.get('gsrsearch')||'';
      const found=q==='Samsung Galaxy Buds3 Pro'?[page('Samsung Galaxy Buds3 Pro wireless earbuds')]:exact&&q==='Samsung SM-R630'?[page('Samsung SM-R630 wireless earbuds')]:[];
      return {ok:true,status:200,json:async()=>({query:{pages:Object.fromEntries(found.map((p,i)=>[i,p]))}})};
    });
    const hit=await r.searchReferenceCatalogue(buds,buds.object);assert.ok(hit.imageUrl);
    assert.equal(!!hit.familyOnly,!exact);assert.ok(calls.length<=6);
   }
 });
 test(edition+' — stored reference survives harmless Commons URL tracking and uses the matching catalogue alias',async()=>{
   const source='https://commons.wikimedia.org/wiki/File:Nikon_D5000_body_(front).jpg';
   const url='https://upload.wikimedia.org/wikipedia/commons/9/95/Nikon_D5000_body_(front).jpg';
   const candidate={level:'candidate',brand:'Nikon',name:'Nikon D5000',type:'digital camera',source:'https://www.wikidata.org/wiki/Q1030263',referenceImage:{url,source,credit:'Alessandro Pace',licence:'CC-BY-SA-4.0',licenceEvidence:'https://creativecommons.org/licenses/by-sa/4.0/',match:'exact-model',codes:['D5100','D5000']}};
   const data={brand:'Nikon',object:'Nikon D5000 digital camera',model_number:'D5000',catalogue_match:candidate,confidence:.9};
   for(const [media,valid] of [[url+'?utm_source=commons.wikimedia.org&utm_campaign=imageinfo',true],[url.replace('(','%28').replace(')','%29'),true],[url.replace('D5000','D5100'),false],[url+'?variant=other',false]]){
     const p={title:'File:Nikon D5000 body (front).jpg',imageinfo:[{mime:'image/jpeg',url:media,extmetadata:{Artist:{value:'Alessandro Pace'},LicenseShortName:{value:'CC BY-SA 4.0'}}}]};
     const r=context(async()=>({status:200,ok:true,json:async()=>({query:{pages:{1:p}}})}));
     const matches=await r.refStoredCataloguePhoto(data);
     assert.equal(matches.length,valid?1:0,media);
     if(valid)assert.ok(matches[0].storedCatalogue);
   }
 });
 test(edition+' — online known-code battery searches the exact model rather than stopping at generic offline example',async()=>{
   let calls=0;const r=context(async url=>{
     calls++;const u=new URL(url);const q=u.searchParams.get('gsrsearch');
     const found=q==='Bosch S5A08'?[page('Bosch S5A08 car starter battery')]:[];
     return {ok:true,status:200,json:async()=>({query:{pages:Object.fromEntries(found.map((p,i)=>[i,p]))},results:[]})};
   },true);
   const d={brand:'Bosch',object:'Bosch car starter battery',model_number:'S5A08',exact_match_status:'likely'};
   const hit=await r.searchReferenceCatalogue(d,d.object);assert.ok(calls>0);assert.match(hit.title,/S5A08/);assert.equal(!!hit.categoryOnly,false);
 });
}
