import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const paths=['app/src/main/assets/index-2.html','editions/pro/app/src/main/assets/index-2.html','editions/ios/index.html','editions/ios/app/src/main/assets/index-2.html','editions/ios/app/src/main/assets/index.html'];
const html=paths.map(p=>readFileSync(p,'utf8'));
const shared=html.map(s=>s.match(/\/\/ BEGIN shared private AI transport[\s\S]*?\/\/ END shared private AI transport\./)?.[0]);
const SOURCE=shared[0];
const privateOrigin='https://appassets.androidplatform.net';
const legacy='https://legacy.invalid/investigate';
const photo={mode:'multi-angle-accuracy',images:['fixture'],photoCount:1,extractedEvidence:[]};
const options=(payload,signal)=>({method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(payload),signal});
function setup(origin,enableBridge=true){
 const requests=[],network=[];
 const bridge={postMessage(raw){requests.push(JSON.parse(raw))}};
 const ctx={location:{origin},window:enableBridge?{AndroidPrivateAi:bridge}:{},fetch:async(...args)=>{network.push(args);return new Response('{"legacy":true}');},Response,DOMException,TextEncoder,Math,JSON,Map,setTimeout,clearTimeout};
 const call=runInNewContext(SOURCE+'\nodAiFetch',ctx);
 const respond=(id,status=200,body={object:'Fixture'},remaining=2)=>bridge.onmessage({data:JSON.stringify({id,status,body,remaining})});
 return {call,requests,network,bridge,respond};
}
test('all three editions contain exactly the same protected adapter; iPhone copies are byte equal',()=>{
 assert.ok(SOURCE);
 for(const source of shared)assert.equal(source,SOURCE);
 assert.equal(html[2],html[3]);assert.equal(html[2],html[4]);
});
test('all investigation and chat calls are routed; Pro repair photo and repair chat are included',()=>{
 for(let i=0;i<html.length;i++){
  const calls=html[i].match(/await odAiFetch\((FUNCTION_URL|PRIMARY_IDENTITY_URL),[^\n]+/g);
  assert.equal(calls.length,i===1?4:2);
  assert.equal(calls.filter(c=>c.includes("'identify'")).length,i===1?2:1);
  assert.equal(calls.filter(c=>c.includes("'chat'")).length,i===1?2:1);
  assert.doesNotMatch(html[i],/await fetch\((FUNCTION_URL|PRIMARY_IDENTITY_URL),/);
  assert.match(html[i],/lookup-barcode-preview/);
  assert.match(html[i],/indexedDB.open\(HISTORY_PHOTOS_DB/);
 }
});
for(const origin of ['null','https://objectdetective.example','https://appassets.androidplatform.net.evil.invalid']){
 test('legacy mode preserves exact URL/options: '+origin,async()=>{
  const f=setup(origin);const o=options(photo);
  assert.equal((await(await f.call(legacy,o,'identify')).json()).legacy,true);
  assert.equal(f.network.length,1);assert.equal(f.network[0][0],legacy);assert.equal(f.network[0][1],o);
  assert.deepEqual(f.requests,[]);
 });
}
test('private mode sends operation and payload only, receives response and remaining units',async()=>{
 const f=setup(privateOrigin),p=f.call(legacy,options(photo),'identify');
 assert.equal(f.requests.length,1);
 const req=f.requests[0];
 assert.deepEqual(Object.keys(req).sort(),['id','operation','payload']);
 assert.equal(req.operation,'identify');assert.deepEqual(req.payload,photo);
 f.respond(req.id,200,{object:'Fixture',engine_revision:'identity-v3'},1);
 const response=await p;assert.equal(response.status,200);assert.equal(response.headers.get('x-od-remaining'),'1');assert.equal((await response.json()).object,'Fixture');assert.deepEqual(f.network,[]);
});
test('private route with unavailable bridge never falls back to legacy',async()=>{
 const f=setup(privateOrigin,false);
 assert.equal((await f.call(legacy,options(photo),'identify')).status,503);
 assert.equal(f.network.length,0);
});
test('denied subscription, capacity, auth or other errors never call the public route',async()=>{
 for(const [status,code] of [[401,'unauthorized'],[403,'pro_required'],[429,'monthly_limit_reached'],[503,'investigation_unavailable']]){
  const f=setup(privateOrigin),p=f.call(legacy,options(photo),'identify');f.respond(f.requests[0].id,status,{error:code});
  const r=await p;assert.equal(r.status,status);assert.equal((await r.json()).code,code);
  assert.deepEqual(f.network,[]);
 }
});
test('private response without trustworthy remaining count fails closed',async()=>{
 const f=setup(privateOrigin),p=f.call(legacy,options(photo),'identify');f.respond(f.requests[0].id,200,{object:'Fixture'},null);
 assert.equal((await p).status,502);assert.equal(f.network.length,0);
});
test('malformed JSON, unknown operation and oversized request never go to network',async()=>{
 const f=setup(privateOrigin);
 for(const [o,operation] of [[{body:'{'},'identify'],[options(photo),'arbitrary'],[options({data:'x'.repeat(20*1024*1024)}),'identify']]){
  assert.ok([400,413].includes((await f.call(legacy,o,operation)).status));
 }
 assert.equal(f.network.length,0);assert.equal(f.requests.length,0);
});
test('abort before send, cancel after send and stale response are handled without retries',async()=>{
 const f=setup(privateOrigin),a=new AbortController();a.abort();
 await assert.rejects(f.call(legacy,options(photo,a.signal),'identify'),{name:'AbortError'});assert.equal(f.requests.length,0);
 const b=new AbortController(),p=f.call(legacy,options(photo,b.signal),'identify');const id=f.requests[0].id;b.abort();
 await assert.rejects(p,{name:'AbortError'});assert.deepEqual(f.requests[1],{id,operation:'cancel'});
 const p2=f.call(legacy,options(photo),'identify');f.respond(id,200,{object:'OLD'});f.respond(f.requests[2].id,200,{object:'NEW'});
 assert.equal((await(await p2).json()).object,'NEW');assert.deepEqual(f.network,[]);
});
test('private chat history is bounded, legacy requests stay untouched',async()=>{
 const f=setup(privateOrigin),payload={mode:'chat',question:'What is it?',context:{object:'Fixture'},messages:Array.from({length:10},(_,i)=>({role:i%2?'assistant':'user',content:'x'.repeat(6000),ignored:true}))};
 const p=f.call(legacy,options(payload),'chat');const req=f.requests[0];
 assert.equal(req.operation,'chat');assert.equal(req.payload.messages.length,8);assert.ok(req.payload.messages.every(m=>m.content.length===5000&&!('ignored' in m)));
 f.respond(req.id,200,{answer:'Fixture'});assert.equal((await(await p).json()).answer,'Fixture');assert.equal(f.network.length,0);
});
test('a thrown native postMessage call returns an error and does not switch to public AI',async()=>{
 const f=setup(privateOrigin);f.bridge.postMessage=()=>{throw Error('bridge closed')};
 assert.equal((await f.call(legacy,options(photo),'identify')).status,503);
 assert.equal(f.network.length,0);
});
