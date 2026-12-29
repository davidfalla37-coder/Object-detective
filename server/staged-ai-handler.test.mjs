import test from "node:test";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import assert from "node:assert/strict";
import {createStagedAiHandler,configureStagedAiHandler} from "./staged-ai-handler.mjs";
// Small generated, decodable test image (not a real identification result).
const photo='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAQABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCzRRRXoHIf/9k=';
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

const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAGUlEQVR4nGOs6F7JQApgIkn1qIZRDUNKAwBPkgHMD9MmbwAAAABJRU5ErkJggg==';
const webp='data:image/webp;base64,UklGRjAAAABXRUJQVlA4ICQAAABQAQCdASoQABAAAUAmJQBOgC6gAP7Iv/ih5rewdydcXNkN4AA=';

function dataBytes(uri){return Buffer.from(uri.split(",")[1],"base64");}
function withBytes(type,bytes){return "data:image/"+type+";base64,"+bytes.toString("base64");}
test("valid JPEG, PNG and WebP envelopes reach the model unchanged",async()=>{
 for(const image of [photo,png,webp,'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wgARCAAMABADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAP/xAAVAQEBAAAAAAAAAAAAAAAAAAADBP/aAAwDAQACEAMQAAABoKB//8QAFBABAAAAAAAAAAAAAAAAAAAAIP/aAAgBAQABBQIf/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPwF//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPwF//8QAFBABAAAAAAAAAAAAAAAAAAAAIP/aAAgBAQAGPwIf/8QAFBABAAAAAAAAAAAAAAAAAAAAIP/aAAgBAQABPyEf/9oADAMBAAIAAwAAABD3/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPxB//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPxB//8QAFBABAAAAAAAAAAAAAAAAAAAAIP/aAAgBAQABPxAf/9k=','data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAYAAABr5z2BAAAAG0lEQVR4nGOs6F65hYECwESJ5lEDRg0YPAYAAF4sAngybiaoAAAAAElFTkSuQmCC','data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvD8ACAAfQxeI1tf+BiOh/AAA=',...distinctPhotos]){
  const {handler,calls}=fixture("free-identify");
  const body={...identify(1),images:[image]};
  assert.equal((await handler(req(body))).status,200);
  assert.deepEqual(calls[1][1],body);
 }
});
test("malformed base64, wrong MIME and incomplete image envelopes never reserve an investigation",async()=>{
 const jpeg=dataBytes(photo),pngBytes=dataBytes(png),webpBytes=dataBytes(webp);
 const wrongDimensions=Buffer.from(pngBytes);wrongDimensions.writeUInt32BE(0,16);
 const wrongRiff=Buffer.from(webpBytes);wrongRiff.writeUInt32LE(0,4);
 const corruptJpeg=Buffer.from(jpeg);corruptJpeg[4]=255;corruptJpeg[5]=255;
 const bad=[
  "data:image/jpeg;base64,A",
  photo+"\n",
  photo.replace(/k=$/,"l="),
  "data:image/jpeg;base64,AAAA",
  "data:image/jpeg;base64,/9j/2Q==",
  photo.replace("image/jpeg","image/png"),
  png.replace("image/png","image/webp"),
  withBytes("jpeg",jpeg.subarray(0,-2)),
  withBytes("jpeg",corruptJpeg),
  withBytes("png",pngBytes.subarray(0,-12)),
  withBytes("png",wrongDimensions),
  withBytes("webp",webpBytes.subarray(0,-2)),
  withBytes("webp",wrongRiff),
 ];
 for(const image of bad){
  for(const route of ["free-identify","pro-identify"]){
   const {handler,calls}=fixture(route);
   const body={...identify(1),images:[image],purchaseToken:"fixture"};
   assert.equal((await handler(req(body))).status,400,"Malformed "+image.slice(0,45));
   assert.deepEqual(calls,[]);
  }
 }
});

test("one corrupt photo in a mixed Free investigation or grouped Pro request blocks the entire reservation",async()=>{
 for(const [route,body] of [
  ["free-identify",{...identify(3),images:[distinctPhotos[0],distinctPhotos[1],distinctPhotos[2]]}],
  ["pro-identify",{...grouped(15),purchaseToken:"fixture"}]
 ]){
  body.images[body.images.length-1]="data:image/png;base64,AAAA";
  const {handler,calls}=fixture(route);
  assert.equal((await handler(req(body))).status,400);
  assert.deepEqual(calls,[]);
 }
});
