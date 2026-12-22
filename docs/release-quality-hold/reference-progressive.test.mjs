import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const editions=['OD_FREE','OD_PRO','OD_IOS'];
const page=(title,metadata={},mime='image/jpeg')=>({title:'File:'+title+'.jpg',imageinfo:[{mime,url:'https://upload.wikimedia.org/wikipedia/commons/mock.jpg',extmetadata:{Artist:{value:'Fixture author'},LicenseShortName:{value:'CC BY-SA 4.0'},...metadata}}]});
const buds={brand:'Samsung',object:'Samsung Galaxy Buds3 Pro wireless earbuds',model:'Galaxy Buds3 Pro',model_number:'SM-R630',exact_match_status:'likely',confidence:.9};
const camera={brand:'Nikon',object:'Nikon digital camera',model:'Coolpix P950',model_number:'NIK-P950',exact_match_status:'likely',confidence:.9};
const laptop={brand:'Lenovo',object:'Lenovo ThinkPad X1 Carbon laptop',model:'ThinkPad X1 Carbon',model_number:'21HM',exact_match_status:'likely',confidence:.9};
function referenceUiHarness(h,lookup){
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
 const a=h.indexOf('let referenceRetryContext='),b=h.indexOf('\n};',h.indexOf("document.getElementById('visual-reference-mismatch').onclick=",a))+3;
 const c=h.indexOf('function odReferenceUnavailable('),d=h.indexOf('\n}',c)+2;
 assert.ok(a>=0&&b>a&&c>=0&&d>c);
 const e=h.indexOf('function refImageSource('),f=h.indexOf('async function searchReferenceCatalogue(',e);
 const api=vm.runInNewContext(h.slice(h.indexOf('function odJoinSearchTerms('),h.indexOf('function refExactQuery('))+'\n'+h.slice(e,f)+'\n'+h.slice(a,b)+'\n'+h.slice(c,d)+'\n({loadVisualReference})',ctx);
 return {ctx,get,load:data=>api.loadVisualReference(data,makeNode())};
}

const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
const tick=()=>new Promise(r=>setImmediate(r));
const A={imageUrl:'https://upload.wikimedia.org/first.jpg',title:'First',score:110};
const B={imageUrl:'https://upload.wikimedia.org/second.jpg',title:'Second',score:120};
for(const edition of editions){
 const h=fs.readFileSync(process.env[edition],'utf8');
 function context(fetch=async()=>{throw new Error('fixture network');},packaged=false){
   let core=h.slice(h.indexOf('function refWords('),h.indexOf('let referenceRetryContext'));
   if(!core.includes('function odCatalogueCandidate(')){const a=h.indexOf('function odCatalogueCandidate('),b=h.indexOf('\n}',a)+2;core=h.slice(a,b)+'\n'+core;}
   if(packaged)core=core.replace('/*OD_PACKAGED_REFERENCE_PHOTOS*/{}','{starterBattery:"data:image/jpeg;base64,BA=="}');
   return vm.runInNewContext(core+'\n({refNamedProductSpec,refNamedProductCandidate,refCandidate,refQueryPlan,searchReferenceCatalogue,refStoredCataloguePhoto,refOriginalFileKey})',{URL,URLSearchParams,AbortController,setTimeout,clearTimeout,fetch,navigator:{onLine:true},odReferenceLead:()=>'',odLikelyFamilyQuery:()=>''});
 }

 test(edition+' — exact verified reference resolves before slow sources, which remain available',async()=>{
   const slow=deferred();
   const r=context(async url=>{
     const u=new URL(url),q=u.searchParams.get('gsrsearch');
     if(q==='Samsung SM-R630')return {ok:true,status:200,json:async()=>({query:{pages:{1:page('Samsung SM-R630 wireless earbuds')}}})};
     await slow.promise;
     if(u.hostname==='api.openverse.org')return {ok:true,status:200,json:async()=>({results:[]})};
     const alt=page('Samsung Galaxy Buds3 Pro wireless earbuds');alt.imageinfo[0].url='https://upload.wikimedia.org/wikipedia/commons/second.jpg';
     return {ok:true,status:200,json:async()=>({query:{pages:{2:alt}}})};
   });
   let timer;
   try{
     const first=await Promise.race([r.searchReferenceCatalogue(buds,buds.object,true),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Slow provider blocked rendering')),500);})]);
     assert.match(first.title,/SM-R630/);assert.ok(first.pendingAlternatives);
     slow.resolve();const final=await first.pendingAlternatives;
     assert.ok(final.alternatives.some(x=>x.familyOnly)); 
   }finally{clearTimeout(timer);slow.resolve();}
 });
 test(edition+' — late alternatives never replace a displayed match',async()=>{
   const remaining=deferred();
   const ui=referenceUiHarness(h,async()=>({...A,pendingAlternatives:remaining.promise}));
   await ui.load(buds);const image=ui.get('visual-reference-image');image.onload();
   assert.equal(image.src,A.imageUrl);
   remaining.resolve({...B,alternatives:[A]});await tick();
   assert.equal(image.src,A.imageUrl);assert.equal(image.style.display,'block');
   ui.get('visual-reference-mismatch').onclick();
   assert.equal(image.src,B.imageUrl);image.onload();
   assert.match(ui.get('visual-reference-note').textContent,/Second/);
 });
 test(edition+' — early image error waits for remaining valid photo',async()=>{
   const remaining=deferred(),ui=referenceUiHarness(h,async()=>({...A,pendingAlternatives:remaining.promise}));
   await ui.load(buds);const image=ui.get('visual-reference-image');image.onerror();
   assert.match(ui.get('visual-reference-note').textContent,/remaining reference sources/);
   assert.equal(image.style.display,'none');
   remaining.resolve({...B,alternatives:[A]});await tick();
   assert.equal(image.src,B.imageUrl);image.onload();
   assert.equal(image.style.display,'block');
 });
 test(edition+' — exhausted download failures remain unavailable rather than confirmed no match',async()=>{
   const remaining=deferred(),ui=referenceUiHarness(h,async()=>({...A,pendingAlternatives:remaining.promise}));
   await ui.load(buds);ui.get('visual-reference-image').onerror();
   remaining.resolve({...A,alternatives:[],incomplete:false});await tick();
   assert.match(ui.get('od-reference-empty').textContent,/Reference photo unavailable/i);
 });
 test(edition+' — rejected photo is not shown again during retry, but next investigation is independent',async()=>{
   let count=0;
   const ui=referenceUiHarness(h,async()=>++count===2?{...A,alternatives:[B]}:A);
   await ui.load(buds);const image=ui.get('visual-reference-image');image.onload();
   ui.get('visual-reference-mismatch').onclick();assert.match(ui.get('od-reference-empty').textContent,/No accepted matching photo/);
   ui.get('reference-retry').onclick();await tick();
   assert.equal(image.src,B.imageUrl);image.onload();
   ui.ctx.investigationGeneration++;await ui.load(buds);
   assert.equal(image.src,A.imageUrl);
 });
 test(edition+' — old provider completion never affects the new result',async()=>{
   const remain=deferred();let count=0;
   const ui=referenceUiHarness(h,async()=>++count===1?{...A,pendingAlternatives:remain.promise}:B);
   await ui.load(buds);ui.get('visual-reference-image').onerror();
   ui.ctx.investigationGeneration++;await ui.load(camera);ui.get('visual-reference-image').onload();
   remain.resolve(A);await tick();assert.equal(ui.get('visual-reference-image').src,B.imageUrl);
   assert.match(ui.get('visual-reference-note').textContent,/Second/);
 });
 test(edition+' — reopened history uses only its own restored full photograph',()=>{
   const start=h.indexOf('function odHistoryReference('),end=h.indexOf('\n}',start)+2;
   const fn=vm.runInNewContext(h.slice(start,end)+'\n odHistoryReference',{});
   const original={name:'full.jpg'},thumbnail='data:image/jpeg;base64,AAAA';
   const entry={history_item_id:'own',history_thumbnail:thumbnail};
   assert.equal(fn(entry,[original],'','own').file,original);
   for(const owner of ['', 'another']){
     const v=fn(entry,[original],'',owner);assert.equal(v.saved,thumbnail);assert.ok(v.thumbnail);assert.equal(v.file,undefined);
   }
   assert.match(h,/restoredHistorySelection=\{id,generation,files:selectedFiles\}/);
   assert.match(h,/restoredHistorySelection\?\.generation===generation&&restoredHistorySelection.files===selectedFiles/);
 });
}
