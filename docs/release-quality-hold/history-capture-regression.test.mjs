import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
const sources=[['Free','OD_FREE',5,10],['Pro','OD_PRO',15,50],['iPhone','OD_IOS',5,10]].map(([tier,key,limit,historyLimit])=>({tier,h:fs.readFileSync(process.env[key],'utf8'),limit,historyLimit}));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
const copy=v=>JSON.parse(JSON.stringify(v));
const segment=(h,a,b)=>{const x=h.indexOf(a),y=h.indexOf(b,x+a.length);assert.ok(x>=0&&y>x,a);return h.slice(x,y)};
const sampleImage='data:image/jpeg;base64,AA==';
function historyHarness(h,{thumbnail=()=>Promise.resolve(sampleImage),images=()=>Promise.resolve([sampleImage]),onPut=async()=>{},onClear=async()=>{},onDelete=async()=>{}}={}){
 let entries=[];const photos=new Map(),messages=[];
 let nodes=new Map(),completed=0,failWrites=false;
 const db={transaction(name,mode){
   const tx={error:null,objectStore(){return{
     get(id){const request={};queueMicrotask(()=>{request.result=photos.get(id);request.onsuccess?.()});return request},
     put(item){void (async()=>{try{await onPut(item.id);photos.set(item.id,item);tx.oncomplete?.()}catch(e){tx.error=e;tx.onerror?.()}})()},
     delete(id){void (async()=>{try{await onDelete(id);photos.delete(id);tx.oncomplete?.()}catch(e){tx.error=e;tx.onerror?.()}})()},
     clear(){void (async()=>{try{await onClear();photos.clear();tx.oncomplete?.()}catch(e){tx.error=e;tx.onerror?.()}})()}
   }}};
   return tx;
 }};
 const indexedDB={open(){const r={result:db};queueMicrotask(()=>r.onsuccess?.());return r}};
 const readHistory=()=>copy(entries);
 const writeHistory=items=>{if(failWrites)return false;entries=copy(items);return true};
 const ctx={window:{indexedDB},indexedDB,HISTORY_PHOTOS_DB:'test',readHistory,writeHistory,renderHistory:()=>{completed++},
  document:{getElementById:id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',classList:{toggle(){}}});return nodes.get(id)}},
  console:{warn(){}},Date:{now:()=>1234},Blob,File,Uint8Array,atob,
  selectedFiles:[new File(['one'],'a.jpg',{type:'image/jpeg'})],photoChecks:[],investigationGeneration:0,
  makeHistoryThumbnail:thumbnail,buildInvestigationImages:images,inspectPhoto:async()=>({level:'good'}),
  showMainPhoto(){},updatePhotoGuide(){},identify:{},PRO_PHOTO_LIMIT:15};
 // Use real Date constructor while fixing Date.now to exercise same-ms identity.
 ctx.Date=class extends Date{static now(){return 1234}};
 const source=segment(h,'let historyPhotosDbPromise=','const CORRECTIONS_KEY=')+
  segment(h,'async function saveInvestigation(data){','const GUIDE_KEY=')+
  segment(h,'async function removeSavedInvestigation(id){','clearHistory.onclick=');
 const api=vm.runInNewContext(source+'\n({saveInvestigation,removeSavedInvestigation,removeAllSavedInvestigations,restoreHistoryPhotos,odUpdateSavedResult,readHistoryPhotos})',ctx);
 return {api,ctx,entries:()=>copy(entries),photos,failWrites:v=>{failWrites=v},status:()=>nodes.get('od-history-status')?.textContent||''};
}
for(const {tier,h,limit,historyLimit} of sources){
 test(tier+': Recents saves metadata now; clearing during thumbnail preparation never resurrects history',async()=>{
   const gate=deferred(),ui=historyHarness(h,{thumbnail:()=>gate.promise});
   const data={object:'Drill'};
   const pending=ui.api.saveInvestigation(data);
   assert.equal(ui.entries().length,1);
   assert.equal(ui.entries()[0].data.object,'Drill');
   await ui.api.removeAllSavedInvestigations();
   gate.resolve(sampleImage);await pending;
   assert.deepEqual(ui.entries(),[]);assert.equal(ui.photos.size,0);
 });
 test(tier+': deleting during full photograph preparation prevents an orphan write',async()=>{
   const ready=deferred(),gate=deferred(),ui=historyHarness(h,{images:()=>{ready.resolve();return gate.promise}});
   const data={object:'Controller'};const pending=ui.api.saveInvestigation(data);await ready.promise;
   await ui.api.removeSavedInvestigation(data.local_result_id);
   gate.resolve([sampleImage]);await pending;
   assert.deepEqual(ui.entries(),[]);assert.equal(ui.photos.size,0);
 });
 test(tier+': deletion queues after an active photo write and removes the stored photograph',async()=>{
   const entered=deferred(),gate=deferred(),ui=historyHarness(h,{onPut:()=>{entered.resolve();return gate.promise}});
   const data={object:'Watch'};const pending=ui.api.saveInvestigation(data);await entered.promise;
   const deleting=ui.api.removeSavedInvestigation(data.local_result_id);
   assert.equal(ui.entries().length,0);gate.resolve();
   await Promise.all([deleting,pending]);assert.equal(ui.photos.size,0);
 });
 test(tier+': pending photo restore waits for the original save rather than claiming unavailable photos',async()=>{
   const ready=deferred(),gate=deferred(),ui=historyHarness(h,{images:()=>{ready.resolve();return gate.promise}});
   const data={object:'Earbuds'};const pending=ui.api.saveInvestigation(data);await ready.promise;
   const restoring=ui.api.restoreHistoryPhotos(data.local_result_id);
   gate.resolve([sampleImage]);assert.equal(await restoring,true);await pending;
   assert.equal(ui.ctx.selectedFiles.length,1);assert.equal(ui.photos.size,1);
 });
 test(tier+': failed metadata deletion does not discard photos; failed photo deletion is reported and can be retried',async()=>{
   let fail=true;const ui=historyHarness(h,{onDelete:async()=>{if(fail)throw Error('disk busy')}});
   const data={object:'Filter'};await ui.api.saveInvestigation(data);
   ui.failWrites(true);await ui.api.removeSavedInvestigation(data.local_result_id);
   assert.equal(ui.entries().length,1);assert.equal(ui.photos.size,1);assert.match(ui.status(),/Could not delete/);
   ui.failWrites(false);await ui.api.removeSavedInvestigation(data.local_result_id);
   assert.equal(ui.entries().length,0);assert.equal(ui.photos.size,1);assert.match(ui.status(),/could not be deleted/);
   fail=false;await ui.api.removeAllSavedInvestigations();assert.equal(ui.photos.size,0);
 });
 test(tier+': correction updates only its original history entry and never recreates a deleted result',async()=>{
   const ui=historyHarness(h),a={object:'Old'},b={object:'New'};
   await ui.api.saveInvestigation(a);await ui.api.saveInvestigation(b);
   assert.notEqual(a.local_result_id,b.local_result_id);
   assert.equal(ui.api.odUpdateSavedResult({...a,object:'Corrected'}),true);
   assert.equal(ui.entries().length,2);assert.equal(ui.entries().find(x=>x.id===a.local_result_id).data.object,'Corrected');
   await ui.api.removeSavedInvestigation(a.local_result_id);
   assert.equal(ui.api.odUpdateSavedResult({...a,object:'Another correction'}),false);
   assert.equal(ui.entries().length,1);
 });
 test(tier+': a manually corrected object cannot inherit an old make, part code, vehicle fitment or confidence',()=>{
   const apply=vm.runInNewContext(segment(h,'function applyCorrection(data,correction){',"document.getElementById('apply-correction').onclick=")+'\napplyCorrection');
   const data={object:'Renault battery',brand:'Renault',category:'vehicle',is_vehicle_part:true,part_number:'ABC-123',model_number:'ABC-123',confidence:.98,vehicle_type:'Car',compatible_vehicles:'Renault Megane',catalogue_match:{id:1},pro_family_lead:'Renault Mégane Renault Sport'};
   const out=apply(data,{object:'Sony DualSense controller'});
   assert.equal(out.object,'Sony DualSense controller');assert.equal(out.brand,'Unknown');assert.equal(out.part_number,'Unknown');
   assert.equal(out.is_vehicle_part,false);assert.equal(out.compatible_vehicles,'Unknown');assert.equal(out.confidence,undefined);assert.equal(out.catalogue_match,null);assert.equal(out.pro_family_lead,'');assert.equal(data.part_number,'ABC-123');
 });
 test(tier+': unreadable picker input does not occupy a slot, and valid input still works',async()=>{
   const existing={name:'existing'},bad={name:'unreadable'},good={name:'valid'};
   const cls={add(){},remove(){},contains:()=>true};let shown=null;
   const ctx={PRO_PHOTO_LIMIT:15,selectedFiles:[existing],photoChecks:[{level:'good'}],currentFeedbackData:null,
     investigationGeneration:0,statusBox:{classList:cls},result:{classList:cls},errorBox:{classList:cls,textContent:''},
     takePhoto:{},chooseGallery:{},identify:{},clear:{onclick(){}},cancelInvestigation(){ctx.investigationGeneration++},
     showMainPhoto:f=>{shown=f},updatePhotoGuide(){},inspectPhoto:async f=>({level:f===bad?'invalid':'good'})};
   const add=vm.runInNewContext(segment(h,'async function addSelectedFiles(fileList){','clear.onclick=()=>{')+'\naddSelectedFiles',ctx);
   await add([bad,good]);assert.ok(ctx.selectedFiles.includes(existing));assert.ok(ctx.selectedFiles.includes(good));assert.ok(!ctx.selectedFiles.includes(bad));
   assert.match(ctx.errorBox.textContent,/could not be opened/);assert.equal(shown,existing);
   const many=Array.from({length:limit*2},(_,i)=>({name:'photo'+i}));await add(many);assert.equal(ctx.selectedFiles.length,limit);
 });
 test(tier+': hashing is bounded to one original file at a time and preserves the established exact set key',async()=>{
   let active=0,peak=0;
   const bytes=Array.from({length:limit},(_,i)=>new Uint8Array([i]).buffer);
   const files=bytes.map(b=>({arrayBuffer:async()=>{active++;peak=Math.max(active,peak);await Promise.resolve();active--;return b}}));
   const ctx={window:{crypto:webcrypto},crypto:webcrypto,TextEncoder,Uint8Array};
   const hash=vm.runInNewContext(segment(h,'async function fingerprintFiles(files){','function applyCorrection(')+'\nfingerprintFiles',ctx);
   const result=await hash(files);
   const hex=b=>Buffer.from(b).toString('hex');
   const old=await Promise.all(bytes.map(async b=>hex(await webcrypto.subtle.digest('SHA-256',b))));
   assert.equal(result,hex(await webcrypto.subtle.digest('SHA-256',new TextEncoder().encode(old.sort().join(':')))));
   assert.equal(peak,1);
 });
}
