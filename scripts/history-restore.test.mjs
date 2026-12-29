import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const editions=[
 ['Free','app/src/main/assets/index-2.html','free',5],
 ['Pro','editions/pro/app/src/main/assets/index-2.html','pro',15],
 ['iPhone','editions/ios/index.html','ios',5],
];
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject}}
function element(){const classes=new Set(['hidden']);return{disabled:false,textContent:'',src:'',style:{},classList:{add:s=>classes.add(s),remove:s=>classes.delete(s),contains:s=>classes.has(s)},scrollIntoView(){}}}
const thumbnail='data:image/jpeg;base64,RklYVFVSRQ==';
const newerThumbnail='data:image/jpeg;base64,TkVX';
const photo=(i)=>({name:'fixture-'+i+'.jpg',type:'image/jpeg',blob:new Blob(['fixture '+i],{type:'image/jpeg'})});
function setup(html,{stall='',savedCount=2,second=false,readError=false}={}){
 const first={id:1,data:{object:'First saved result'},thumbnail,photo_count:savedCount};
 const other={id:2,data:{object:'Second saved result'},thumbnail:newerThumbnail,photo_count:1};
 const state={rows:[first,other],renders:[],shown:[],guides:0,calls:[]};
 const pause=deferred(),timers=new Map();let timerId=0,checks=0;
 const saved=Array.from({length:savedCount},(_,i)=>photo(i));
 const pendingHistoryPhotos=new Map();if(stall==='pending')pendingHistoryPhotos.set(1,pause.promise);
 const context={
  Blob,File,AbortController,DOMException,Promise,PRO_PHOTO_LIMIT:15,
  investigationGeneration:0,selectedFiles:[],photoChecks:[],restoredHistorySelection:null,
  pendingHistoryPhotos,readHistory:()=>state.rows,historyContains:id=>state.rows.some(x=>x.id===id),
  readHistoryPhotos:async id=>{state.calls.push(['read',id]);if(stall==='read'&&id===1)return pause.promise;if(readError)throw Error('storage unavailable');return id===1?saved:[photo(99)]},
  inspectPhoto:async file=>{state.calls.push(['check',file.name]);if(stall==='quality'&&checks++===0)return pause.promise;return{level:'good'}},
  showMainPhoto:file=>state.shown.push(file.name),updatePhotoGuide:()=>state.guides++,historyStatus(){},
  identify:element(),preview:element(),placeholder:element(),photoCount:element(),photoTip:element(),
  statusBox:element(),result:element(),errorBox:element(),
  window:{odShowScreen(){}},requestAnimationFrame:fn=>fn(),console:{warn(){}},
  setTimeout(fn,ms){const id=++timerId;timers.set(id,{fn,ms});return id},clearTimeout(id){timers.delete(id)}
 };
 context.clear={onclick(){context.investigationGeneration++;context.selectedFiles=[];context.photoChecks=[];context.restoredHistorySelection=null;context.result.classList.add('hidden');context.errorBox.classList.add('hidden');context.statusBox.classList.add('hidden');context.identify.disabled=true;context.preview.src=''}};
 context.render=(data,save)=>state.renders.push({data,save,files:context.selectedFiles.map(f=>f.name),owner:context.restoredHistorySelection?.id});
 const shared=html.match(/\/\/ BEGIN shared investigation deadline[\s\S]*?\/\/ END shared investigation deadline\./)?.[0]||'';
 const restore=html.slice(html.indexOf('async function restoreHistoryPhotos('),html.indexOf('const CORRECTIONS_KEY='));
 let open;
 if(html.includes('async function openSavedInvestigation(item){'))open=html.slice(html.indexOf('async function openSavedInvestigation(item){'),html.indexOf('function renderHistory(){'));
 else{
  const start=html.indexOf("openButton.addEventListener('click',async()=>{");
  const body=html.slice(start+"openButton.addEventListener('click',async()=>{".length,html.indexOf('    });\n    const remove=',start));
  open='async function openSavedInvestigation(item){'+body+'}';
 }
 runInNewContext(shared+'\n'+restore+'\n'+open+'\nglobalThis.openTest=openSavedInvestigation;',context);
 return {context,state,first,other,saved,pause,timers,start:item=>context.openTest(item||first),
  deadline(){const timer=[...timers.values()][0];assert.ok(timer,'history restoration must have a bounded deadline');assert.ok(timer.ms>0&&timer.ms<=8000,'saved result must not be blocked indefinitely');timer.fn()},
  release(){if(stall==='read')pause.resolve(saved);else if(stall==='quality')pause.resolve({level:'good'});else pause.resolve()}
 };
}
for(const [name,path,short,limit] of editions){
 const html=readFileSync(process.env.OD_HISTORY_BASELINE?process.env.OD_HISTORY_BASELINE+'/'+short+'.html':path,'utf8');
 for(const phase of ['pending','read','quality']){
  test(name+': stalled history '+phase+' still opens saved result and discards late photo work',async()=>{
   const f=setup(html,{stall:phase});const old=f.start();await tick();
   try{
    f.deadline();await tick();
    assert.equal(f.state.renders.length,1);assert.equal(f.state.renders[0].data.object,'First saved result');assert.equal(f.state.renders[0].save,false);
    assert.equal(f.context.preview.src,thumbnail);assert.equal(f.context.identify.disabled,true);
    assert.match(f.context.photoTip.textContent,/try again|reopen/i);
    assert.equal(f.context.statusBox.classList.contains('hidden'),true);
    f.release();await old;await tick();
    assert.equal(f.state.renders.length,1);assert.equal(f.state.shown.length,0);assert.equal(f.context.selectedFiles.length,0);assert.equal(f.timers.size,0);
   }finally{f.release();await old;}
  });
 }
 for(const phase of ['read','quality']){
  test(name+': deleted row during '+phase+' cannot restore deleted photos or result',async()=>{
   const f=setup(html,{stall:phase});const old=f.start();await tick();
   f.state.rows=f.state.rows.filter(x=>x.id!==1);f.release();await old;
   assert.equal(f.state.renders.length,0);assert.equal(f.state.shown.length,0);assert.equal(f.context.selectedFiles.length,0);
   assert.equal(f.context.statusBox.classList.contains('hidden'),true);
  });
 }
 test(name+': completed history restores correct photos up to edition limit without saving again',async()=>{
  const f=setup(html,{savedCount:18});await f.start();
  assert.equal(f.context.selectedFiles.length,limit);assert.equal(f.context.identify.disabled,false);
  assert.equal(f.state.renders.length,1);assert.equal(f.state.renders[0].save,false);
  assert.equal(f.state.renders[0].owner,1);assert.equal(f.state.shown[0],'fixture-0.jpg');assert.equal(f.timers.size,0);
 });
 test(name+': opening a different row while first read is pending never swaps photos or result',async()=>{
  const f=setup(html,{stall:'read'});const first=f.start();await tick();await f.start(f.other);
  f.release();await first;assert.deepEqual(f.state.renders.map(x=>x.data.object),['Second saved result']);
  assert.deepEqual(f.state.shown,['fixture-99.jpg']);assert.equal(f.context.restoredHistorySelection.id,2);
 });
 test(name+': opening while save completes uses latest saved details and thumbnail, not stale list row',async()=>{
  const f=setup(html,{stall:'pending',savedCount:0});const old=f.start();await tick();
  f.state.rows=[{...f.first,data:{object:'Updated saved result'},thumbnail:newerThumbnail},f.other];
  f.release();await old;
  assert.equal(f.state.renders[0].data.object,'Updated saved result');
  assert.equal(f.state.renders[0].data.history_thumbnail,newerThumbnail);
  assert.equal(f.context.preview.src,newerThumbnail);assert.equal(f.state.renders[0].save,false);
 });
 test(name+': storage read failure keeps saved result and thumbnail available without reidentification',async()=>{
  const f=setup(html,{readError:true});await f.start();
  assert.equal(f.state.renders[0].data.object,'First saved result');
  assert.equal(f.context.preview.src,thumbnail);assert.equal(f.context.identify.disabled,true);
  assert.equal(f.context.errorBox.classList.contains('hidden'),true);assert.equal(f.timers.size,0);
 });
}
