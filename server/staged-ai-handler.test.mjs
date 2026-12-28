import test from "node:test";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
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

// Replay the current client payload contract before enabling the private
// route. The committed, licensed JPEGs are transport fixtures only; the
// following text rows are synthetic OCR, not fresh AI/OCR results.
const fixturePhoto=(name)=>"data:image/jpeg;base64,"+readFileSync(new URL("../release-gate/qa-thumbnails/"+name+"-input.jpg",import.meta.url)).toString("base64");
const distinctPhotos=["meter","derailleur","sewing"].map(fixturePhoto);
const proClient=readFileSync(new URL("../editions/pro/app/src/main/assets/index-2.html",import.meta.url),"utf8");
const groupSource=proClient.match(/function proGroupEvidence\(photos,count\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(groupSource,"Pro client's current evidence grouping must be available");
const groupEvidence=runInNewContext(groupSource+"\nproGroupEvidence");
const grouped=(n,rows=Array.from({length:n},(_,photoIndex)=>({photoIndex,text:"Fixture OCR "+photoIndex})))=>({
 mode:"multi-angle-accuracy",photoCount:n,
 images:Array.from({length:Math.ceil(n/3)},(_,i)=>distinctPhotos[i%distinctPhotos.length]),
 extractedEvidence:JSON.parse(JSON.stringify(groupEvidence(rows,n)))
});
test("direct Free/iPhone-shaped photo requests preserve three distinct real JPEG fixtures and bounded OCR before one authorization",async()=>{
 const {handler,calls}=fixture("free-identify");
 const body={mode:"multi-angle-accuracy",photoCount:3,images:distinctPhotos,
  extractedEvidence:[{photoIndex:0,text:"FLUKE\n87"},{photoIndex:1,text:"RD-M310"},{photoIndex:2,text:"SINGER"}]};
 assert.equal((await handler(req(body))).status,200);
 assert.deepEqual(calls.map(c=>c[0]),["authorize","invoke"]);
 assert.deepEqual(calls[1][1],body);
});
test("Pro client's real grouping contract accepts every count 6–15, missing OCR, and full 1800-character original text",async()=>{
 for(let n=6;n<=15;n++){
  const {handler,calls}=fixture("pro-identify");
  const body=grouped(n,Array.from({length:n},(_,photoIndex)=>({photoIndex,text:photoIndex===0?"X".repeat(1800):"OCR "+photoIndex})));
  assert.equal((await handler(req({...body,purchaseToken:"fixture"}))).status,200,"count "+n);
  assert.deepEqual(calls[1][1],body);
 }
 const {handler,calls}=fixture("pro-identify");
 const body=grouped(15,[]);
 assert.equal((await handler(req({...body,purchaseToken:"fixture"}))).status,200);
 assert.deepEqual(calls[1][1],body);
 const long=grouped(6,Array.from({length:6},(_,photoIndex)=>({photoIndex,text:"X".repeat(1800)})));
 assert.equal(long.extractedEvidence[0].text.length,5000);
 assert.equal((await handler(req({...long,purchaseToken:"fixture"}))).status,200);
 assert.deepEqual(calls.at(-1)[1],long);
 for(const route of ["free-identify","pro-identify"]){
  for(let n=1;n<=5;n++){
   const {handler,calls}=fixture(route);
   const body={...identify(n),images:Array.from({length:n},(_,i)=>distinctPhotos[i%3])};
   for(const evidence of [undefined,[]]){
    const request={...body,extractedEvidence:evidence,purchaseToken:"fixture"};
    assert.equal((await handler(req(request))).status,200);
    assert.deepEqual(calls.at(-1)[1],evidence===undefined?{mode:body.mode,images:body.images,photoCount:n}:body);
   }
  }
 }
});
test("bad direct OCR metadata is rejected before authorization, quota or model calls",async()=>{
 for(const evidence of [
  [{photoIndex:1,text:"not a submitted photo"}],
  [{photoIndex:0,text:"A"},{photoIndex:0,text:"duplicate"}],
  [{photoIndex:0,text:{"model":"forged"}}],
  [{photoIndex:0,text:"X".repeat(1801)}],
  [{photoIndex:0,text:"A",originalPhotos:[{photoIndex:0,text:"B"}]}],
  [{photoIndex:0,text:"A",barcodes:[{value:"https://private.invalid",format:"QR_CODE"}]}]
 ]){
  const {handler,calls}=fixture("free-identify");
  assert.equal((await handler(req({...identify(1),extractedEvidence:evidence}))).status,400);
  assert.deepEqual(calls,[]);
 }
});
test("grouped OCR may not cross sheets, duplicate original indices, omit sheets or contradict structured text",async()=>{
 for(const mutate of [
  b=>{b.extractedEvidence[0].originalPhotos[0].photoIndex=3},
  b=>{b.extractedEvidence[0].originalPhotos[1].photoIndex=0},
  b=>{b.extractedEvidence.pop()},
  b=>{b.extractedEvidence[1].photoIndex=0},
  b=>{b.extractedEvidence[0].text="Photo 1: conflicting model"},
  b=>{delete b.extractedEvidence[1].originalPhotos},
  b=>{b.extractedEvidence[0].originalPhotos[0].text="X".repeat(1801)}
 ]){
  const body=grouped(7);mutate(body);
  const {handler,calls}=fixture("pro-identify");
  assert.equal((await handler(req({...body,purchaseToken:"fixture"}))).status,400);
  assert.deepEqual(calls,[]);
 }
});
test("only recognized OCR and product-code fields may reach the model callback",async()=>{
 const {handler,calls}=fixture("free-identify");
 const body={...identify(1),extractedEvidence:[{photoIndex:0,text:"LABEL",hidden:{account:"private"},barcodes:[{value:"0123456789012",format:"EAN_13",raw:"ignored"}]}]};
 assert.equal((await handler(req(body))).status,200);
 assert.deepEqual(calls[1][1].extractedEvidence,[{photoIndex:0,text:"LABEL",barcodes:[{value:"0123456789012",format:"EAN_13"}]}]);
});
