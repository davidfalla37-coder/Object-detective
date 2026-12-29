import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const editions=[
 ['Free','app/src/main/assets/index-2.html','free'],
 ['Pro','editions/pro/app/src/main/assets/index-2.html','pro'],
 ['iPhone','editions/ios/index.html','ios']
];
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject}}
function node(){const classes=new Set(['hidden']);return{disabled:false,textContent:'',value:'',classList:{add:s=>classes.add(s),remove:s=>classes.delete(s),contains:s=>classes.has(s)},remove(){},appendChild(){}}}
function setup(html,stalled,locked=false){
 const elements=new Map(),calls=[],rendered=[],timers=new Map();
 let timerId=0,updates=0;
 const pause=deferred();
 const details={object:'Fresh result',engine_revision:'identity-v3'};
 const identify=node(),takePhoto=node(),chooseGallery=node(),statusBox=node(),errorBox=node(),result=node();
 const stages={
  fingerprint:()=>Promise.resolve('photo-key'),
  preparation:()=>Promise.resolve({images:['fixture image'],ocrInputs:['label']}),
  ocr:()=>Promise.resolve([{photoIndex:0,text:'Fixture'}]),
  sheets:images=>Promise.resolve(images),
  request:()=>Promise.resolve({ok:true,json:()=>stage('body',()=>Promise.resolve(details))}),
 };
 function stage(name,work){calls.push(name);return name===stalled&&calls.filter(x=>x===name).length===1?pause.promise:work()}
 const context={
  identify,takePhoto,chooseGallery,statusBox,errorBox,result,selectedFiles:['fixture photo'],
  investigationGeneration:0,activeInvestigation:null,currentFeedbackData:null,window:{},
  AbortController,DOMException,performance,Promise,console:{info(){}},
  document:{getElementById(id){if(!elements.has(id))elements.set(id,node());return elements.get(id)},createElement:node},
  setTimeout(fn,ms){const id=++timerId;timers.set(id,{fn,ms});return id},
  clearTimeout(id){timers.delete(id)},
  updatePhotoGuide(){updates++;identify.disabled=false;takePhoto.disabled=false;chooseGallery.disabled=false},
  odOwnerCondition:()=>'',readConfirmedResults:()=>locked?{'photo-key':{object:'Saved result',photo_set_key:'photo-key',engine_revision:'identity-v3'}}:{},
  readPhotoCorrections:()=>({}),applyCorrection:x=>x,
  fingerprintFiles:()=>stage('fingerprint',stages.fingerprint),
  preparePhotoEvidence:()=>stage('preparation',stages.preparation),
  extractOnDeviceText:()=>stage('ocr',stages.ocr),
  proEvidenceSheets:images=>stage('sheets',()=>stages.sheets(images)),
  proGroupEvidence:x=>x,
  odAiFetch:()=>stage('request',stages.request),
  FUNCTION_URL:'https://fixture.invalid',PRIMARY_IDENTITY_URL:'https://fixture.invalid',
  render(data){rendered.push(data.object);result.classList.remove('hidden')},resetChat(){}
 };
 const shared=html.match(/\/\/ BEGIN shared investigation deadline[\s\S]*?\/\/ END shared investigation deadline\./)?.[0]||'';
 const handler=html.slice(html.indexOf('identify.onclick=async()=>{'),html.indexOf('async function inspectPhoto('));
 const cancel=html.match(/function cancelInvestigation\(\)\{[^\n]+\}/)[0];
 runInNewContext(shared+'\n'+handler+'\n'+cancel+'\nglobalThis.cancelTest=cancelInvestigation;',context);
 return {context,calls,rendered,pause,timers,identify,statusBox,errorBox,result,takePhoto,chooseGallery,get updates(){return updates},
  deadline(){const timer=[...timers.values()][0];assert.ok(timer,'deadline must be armed');timer.fn()},
  start(){return identify.onclick()},
  finishOld(value){pause.resolve(value)}
 };
}
const stageValues={fingerprint:'old-key',preparation:{images:['old'],ocrInputs:[]},ocr:[],sheets:['old'],request:{ok:true,json:async()=>({object:'STALE',engine_revision:'identity-v3'})},body:{object:'STALE',engine_revision:'identity-v3'}};
for(const [name,path,legacy] of editions){
 const html=readFileSync(process.env.OD_DEADLINE_BASELINE?process.env.OD_DEADLINE_BASELINE+'/'+legacy+'.html':path,'utf8');
 for(const phase of ['fingerprint','preparation','ocr',...(name==='Pro'?['sheets']:[]),'request','body']){
  test(name+': deadline during '+phase+' releases controls and ignores late completion',async()=>{
   const f=setup(html,phase);
   const old=f.start();
   await tick();assert.ok(f.calls.includes(phase),phase+' must be reached');
   f.deadline();await tick();
   try{
    assert.equal(f.context.activeInvestigation,null,'timeout must release the busy lock even if underlying operation hangs');
    assert.equal(f.identify.disabled,false);
    assert.equal(f.statusBox.classList.contains('hidden'),true);
    assert.match(f.errorBox.textContent,/timed out/i);
    assert.equal(f.errorBox.classList.contains('hidden'),false);
    assert.deepEqual(f.rendered,[]);
    const requestsBefore=f.calls.filter(x=>x==='request').length;
    assert.equal(requestsBefore,['request','body'].includes(phase)?1:0);
    await f.start();
    assert.deepEqual(f.rendered,['Fresh result']);
    f.finishOld(stageValues[phase]);await old;await tick();
    assert.deepEqual(f.rendered,['Fresh result']);
    assert.equal(f.context.activeInvestigation,null);
    assert.equal(f.errorBox.classList.contains('hidden'),true);
    assert.equal(f.calls.filter(x=>x==='request').length,requestsBefore+1);
   }finally{f.finishOld(stageValues[phase]);await old;}
  });
 }
 test(name+': normal result preserves engine response and releases controls',async()=>{
  const f=setup(html);await f.start();assert.deepEqual(f.rendered,['Fresh result']);assert.equal(f.context.activeInvestigation,null);assert.equal(f.errorBox.classList.contains('hidden'),true);assert.equal(f.timers.size,0);
 });
 test(name+': saved exact-photo confirmation remains local with no request',async()=>{
  const f=setup(html,undefined,true);await f.start();assert.deepEqual(f.rendered,['Saved result']);assert.deepEqual(f.calls,['fingerprint']);assert.equal(f.context.activeInvestigation,null);
 });
 test(name+': cancellation while reading a response does not publish stale result or error',async()=>{
  const f=setup(html,'body');const old=f.start();await tick();assert.ok(f.calls.includes('body'));
  f.context.cancelTest();await tick();await f.start();f.finishOld(stageValues.body);await old;
  assert.deepEqual(f.rendered,['Fresh result']);assert.equal(f.errorBox.classList.contains('hidden'),true);assert.equal(f.context.activeInvestigation,null);
 });
}
if(!process.env.OD_DEADLINE_BASELINE)test('deadline helper is exactly shared across editions and iPhone entry copies',()=>{
 const get=p=>readFileSync(p,'utf8');
 const helpers=editions.map(([,p])=>get(p).match(/\/\/ BEGIN shared investigation deadline[\s\S]*?\/\/ END shared investigation deadline\./)?.[0]);
 assert.ok(helpers[0]);assert.ok(helpers.every(s=>s===helpers[0]));
 assert.equal(get(editions[2][1]),get('editions/ios/app/src/main/assets/index-2.html'));
 assert.equal(get(editions[2][1]),get('editions/ios/app/src/main/assets/index.html'));
});
