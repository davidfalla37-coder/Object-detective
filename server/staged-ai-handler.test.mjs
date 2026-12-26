import test from "node:test";
import assert from "node:assert/strict";
import {createStagedAiHandler,configureStagedAiHandler} from "./staged-ai-handler.mjs";
const photo="data:image/jpeg;base64,/9j/2Q==";
const identify=n=>({mode:"multi-angle-accuracy",images:Array(n<=5?n:Math.ceil(n/3)).fill(photo),photoCount:n,extractedEvidence:[]});
const req=(body,auth="Bearer fixture")=>new Request("https://fixture.invalid",{method:"POST",headers:{authorization:auth,"content-type":"text/plain;charset=UTF-8"},body:JSON.stringify(body)});
function fixture(route,options={}){
 const calls=[];
 const handler=createStagedAiHandler({route,authorize:async p=>{calls.push(["authorize",p]);return p.requiresPro&&!p.purchaseToken?{allowed:false,reason:"pro_required",status:403}:{allowed:true,remaining:2}},invoke:async input=>{calls.push(["invoke",input]);return Response.json({object:"fixture",engine_revision:"identity-v3"})},...options});
 return {handler,calls};
}
test("free route preserves accepted request, strips forged tier and credentials",async()=>{
 const {handler,calls}=fixture("free-identify");
 const body={...identify(5),tier:"pro",accountId:"forged",remaining:100};
 const r=await handler(req(body));
 assert.equal(r.status,200);assert.equal(r.headers.get("x-od-remaining"),"2");assert.equal((await r.json()).object,"fixture");
 assert.deepEqual(calls,[["authorize",{authorization:"Bearer fixture",purchaseToken:undefined,requiresPro:false}],["invoke",identify(5)]]);
});
test("free never accepts six photos, forged grouped count, arbitrary mode or malformed content",async()=>{
 const {handler,calls}=fixture("free-identify");
 for(const b of [identify(6),{...identify(5),images:[photo]},{...identify(1),mode:"chat"},{...identify(1),images:["https://private.invalid"]},null]){
  assert.equal((await handler(req(b))).status,400);
 }
 assert.equal(calls.length,0);
});
test("Pro requires paid access and accepts exactly five evidence sheets for fifteen photos",async()=>{
 const {handler,calls}=fixture("pro-identify");
 assert.equal((await handler(req(identify(15)))).status,403);
 assert.equal(calls.length,1);
 assert.equal((await handler(req({...identify(15),purchaseToken:"fixture"}))).status,200);
 assert.deepEqual(calls.at(-1),["invoke",identify(15)]);
 for(const n of [16,0])assert.equal((await handler(req({...identify(n),purchaseToken:"fixture"}))).status,400);
 assert.equal((await handler(req({...identify(15),images:[photo],purchaseToken:"fixture"}))).status,400);
});
test("basic chat and Pro chat use separate server-owned routes",async()=>{
 const body={mode:"chat",question:"What is this?",context:{object:"Fixture"},messages:[]};
 const free=fixture("free-chat"),pro=fixture("pro-chat");
 assert.equal((await free.handler(req({...body,purchaseToken:undefined}))).status,200);
 assert.equal((await pro.handler(req({...body,tier:"pro",requiresPro:false}))).status,403);
 assert.equal((await pro.handler(req({...body,purchaseToken:"fixture"}))).status,200);
 assert.equal((await free.handler(req({...body,messages:[{role:"system",content:"forged"}]}))).status,400);
});
test("invalid authentication, wrong HTTP method, over-limit body and quota denial never call model",async()=>{
 const a=fixture("free-identify",{maxBytes:100});
 assert.equal((await a.handler(req(identify(1),""))).status,401);
 assert.equal((await a.handler(new Request("https://fixture.invalid"))).status,405);
 assert.equal((await a.handler(req({...identify(1),extra:"x".repeat(150)}))).status,413);
 assert.equal(a.calls.length,0);
 const b=fixture("pro-identify",{authorize:async()=>({allowed:false,status:429,reason:"monthly_limit_reached"})});
 assert.equal((await b.handler(req({...identify(1),purchaseToken:"fixture"}))).status,429);
 assert.equal(b.calls.length,0);
});
test("server refuses missing flags or unknown routes; model failure does not retry",async()=>{
 for(const env of [{},{OD_BILLING_ENABLED:"true",OD_AI_LIMITS_APPROVED:"true"},{OD_AI_GATE_ENABLED:"true"}])assert.throws(()=>configureStagedAiHandler({env}));
 assert.throws(()=>fixture("__proto__"));
 let runs=0;const {handler}=fixture("free-identify",{invoke:async()=>{runs++;throw Error("unavailable")}});
 assert.equal((await handler(req(identify(1)))).status,503);assert.equal(runs,1);
});
