// Actual service entrypoints with controlled upstream JSON, never live AI or DB.
// OD_IDENTITY_SERVICES: path containing service-0, service-1, service-2.
// Node 24+ parses the edge service's TypeScript directly.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const dir=process.env.OD_IDENTITY_SERVICES;
assert.ok(dir,'Set OD_IDENTITY_SERVICES to patched isolated copies of all three service bundles');
let handler,fixture,calls,modelRequest;
const DenoPrevious=globalThis.Deno,fetchPrevious=globalThis.fetch;
globalThis.Deno={env:{get:k=>k==='OPENAI_API_KEY'?'mock-only':undefined},serve:f=>{handler=f}};
globalThis.fetch=async(url,init)=>{
 assert.equal(String(url),'https://api.openai.com/v1/responses','External requests forbidden');
 assert.equal(init.method,'POST');calls++;
 const body=JSON.parse(init.body);assert.equal(body.store,false);modelRequest=body;
 return Response.json({output_text:JSON.stringify(fixture),model:'fixture-only'});
};
const buds={object:'Samsung Galaxy Buds3 Pro wireless earbuds',brand:'Samsung',manufacturer:'Samsung',model:'Galaxy Buds3 Pro',model_number:'SM-R630',category:'Wireless earbuds',confidence:.96,exact_match_status:'exact',exact_match_confidence:.98,exact_match_evidence:'Main product label reads model SM-R630',value_estimate:'£50–£80',value_reasoning:'Approximate used-value range',compatibility:'Compatible with all devices',condition:'Good',condition_grade:'used',next_photo:'No additional photo needed.'};
const photo='data:image/jpeg;base64,AAAA'; // syntactically valid fixture; not a real product image
const rows=(...texts)=>texts.map((text,photoIndex)=>({photoIndex,text}));
const route=async(item,evidence=[],opts={})=>{
 fixture=item;calls=0;
 const count=Math.max(1,evidence.length);
 const response=await handler(new Request('https://fixture.test/identify',{method:'POST',body:JSON.stringify({images:Array.from({length:count},()=>photo),photoCount:count,extractedEvidence:evidence,...opts})}));
 assert.equal(response.status,200);const body=await response.json();
 assert.equal(calls,1,'No additional model requests allowed');assert.equal(body.engine_revision,'identity-v3');
 return body;
};
const noModel=(r)=>{assert.equal(r.exact_match_status,'not_confirmed');assert.equal(r.exact_match_confidence,0);assert.equal(r.model_number,'Unknown');assert.equal(r.catalogue_match,null);};
try{
 for(const n of [0,1,2]){
  await import(pathToFileURL(path.join(dir,'service-'+n,'index.ts')));
  const prefix='Service '+n+': ';
  await test(prefix+'exact main label and normal model punctuation retain the known Samsung result',async()=>{
   for(const label of ['SAMSUNG SM-R630','SAMSUNG MODEL NO. SM-R630','SAMSUNG MODEL NO SM-R630','SAMSUNG SM‑R630']){
    const r=await route(buds,rows(label));assert.equal(r.exact_match_status,'exact');assert.equal(r.model_number,'SM-R630');assert.equal(r.catalogue_match?.modelVerification?.code,'SM-R630');
   }
  });
  await test(prefix+'serial, accessory, negative, longer and conflicting model identifiers cannot become exact or likely identity',async()=>{
   for(const text of ['SAMSUNG SERIAL NO. SM-R630','SAMSUNG SERIAL NO.\nSM-R630','SAMSUNG ACCESSORY MODEL SM-R630','SAMSUNG CHARGING CASE: MODEL SM-R630','SAMSUNG NOT SM-R630','SAMSUNG SM-R630/XYZ','SAMSUNG SM-R630-EU','SAMSUNG SM-R630.1','SAMSUNG SM-R630_A','SAMSUNG SM-R530','SAMSUNG SM-R630 SM-R530']){
    const r=await route(buds,rows(text));noModel(r);assert.equal(r.identity_model_disputed,true,text);assert.match(r.object,/wireless earbuds/);assert.doesNotMatch(r.object,/Buds3 Pro/);assert.match(r.value_estimate,/Unknown/);
   }
  });
  await test(prefix+'low object confidence or mixed photos cannot be re-promoted by the catalogue',async()=>{
   for(const item of [{...buds,confidence:.33},{...buds,warning:'Photos show different objects.'}]){
    const r=await route(item,rows('SAMSUNG SM-R630'));noModel(r);assert.ok(r.identity_evidence_blocked);assert.match(r.value_estimate,/Unknown/);
   }
  });
  await test(prefix+'iPhone/no OCR and split maker/model views remain tentative without extra AI requests',async()=>{
   for(const evidence of [[],rows('Samsung','SM-R630')]){
    const r=await route(buds,evidence);assert.equal(r.exact_match_status,'likely');assert.ok(r.exact_match_confidence<=.74);assert.equal(r.catalogue_match?.modelVerification,undefined);assert.match(r.compatibility,/not independently verified/);
   }
  });
  await test(prefix+'known watch, drill, case+earbuds and Sony controller labels still preserve their primary model',async()=>{
   const cases=[
    [{...buds,object:'Casio G-SHOCK GA-2000 wristwatch',brand:'Casio',manufacturer:'Casio',model:'GA-2000',model_number:'GA-2000',category:'Wristwatch',exact_match_evidence:'Watch label reads GA-2000; module 5590.'},rows('CASIO GA-2000 MODULE 5590'),'GA-2000'],
    [{...buds,object:'DeWalt DCD776 cordless drill with battery pack',brand:'DeWalt',manufacturer:'DeWalt',model:'DCD776',model_number:'DCD776',category:'Power tool',exact_match_evidence:'Drill label reads DCD776; battery model DCB181.'},rows('DEWALT DCD776','DEWALT BATTERY MODEL DCB181'),'DCD776'],
    [{...buds,object:'Samsung Galaxy Buds3 Pro wireless earbuds with charging case',exact_match_evidence:'Earbuds model SM-R630; charging case EP-OR630.'},rows('SAMSUNG SM-R630','SAMSUNG CHARGING CASE EP-OR630'),'SM-R630'],
    [{...buds,object:'Sony DualSense wireless game controller',brand:'Sony',manufacturer:'Sony',model:'DualSense',model_number:'CFI-ZCT2W',category:'Game controller',exact_match_evidence:'Controller label reads CFI-ZCT2W.'},rows('SONY CFI-ZCT2W'),'CFI-ZCT2W']
   ];
   for(const [item,evidence,code] of cases){const r=await route(item,evidence);assert.equal(r.exact_match_status,'exact',code);assert.equal(r.model_number,code);}
  });
  await test(prefix+'unbranded antique remains useful; automotive fitment stays unverified',async()=>{
   const antique={...buds,object:'Decorative ceramic jug',category:'Ceramics',brand:'Unknown',manufacturer:'Unknown',model:'Unknown',model_number:'Unknown',exact_match_status:'not_confirmed',exact_match_confidence:0,exact_match_evidence:'Decorative jug; no maker identified.',next_photo:'Show the underside.'};
   const a=await route(antique);assert.equal(a.object,'Decorative ceramic jug');assert.equal(a.exact_match_status,'not_confirmed');assert.equal(a.confidence,.96);
   const part={...buds,object:'Renault stop-start car battery',category:'Vehicle battery',brand:'Renault',manufacturer:'Renault',model:'Unknown',model_number:'Unknown',part_number:'7701234567',is_vehicle_part:true,exact_match_status:'not_confirmed',exact_match_evidence:'Battery label reads a part number.',compatible_vehicles:'All Renault models'};
   const b=await route(part,rows('RENAULT SERIAL NO. 7701234567'));assert.equal(b.part_number,'Unknown');assert.equal(b.compatible_vehicles,'Not confirmed');assert.match(b.fitment_notes,/VIN or registration/);
  });
  await test(prefix+'omitting unused duplicate crops preserves identical model input and identification result',async()=>{
   const base={images:[photo,photo],photoCount:2};
   const evidence=rows('SAMSUNG MODEL SM-R630','SAMSUNG wireless earbuds');
   const original=await route(buds,evidence,{...base,detailImages:['data:image/jpeg;base64,'+'ABCD'.repeat(65536),'data:image/jpeg;base64,'+'EFGH'.repeat(65536)]});
   const originalInput=structuredClone(modelRequest);
   const reduced=await route(buds,evidence,base);
   assert.deepEqual(modelRequest,originalInput);
   assert.deepEqual(reduced,original);
   assert.equal(modelRequest.input[0].content.filter(x=>x.type==='input_image').length,2);
  });
  await test(prefix+'standalone battery explicit main-item code is surfaced without inventing a catalogue match',async()=>{
   const item={...buds,object:'Shark XSBT700EU removable lithium-ion battery pack for cordless vacuum',category:'Battery pack',brand:'Shark',manufacturer:'Shark',model:'XSBT700EU',model_number:'XSBT700EU',exact_match_status:'likely',exact_match_confidence:.74,exact_match_evidence:'Battery pack model XSBT700EU printed on label.',confidence:.99};
   const r=await route(item,rows('Shark\nModel:\nXSBT700EU\nS/N: SAMPLE1234\nXSBT700EU: 2450mAh 25.2V 61.74Wh\nCharger DK33-288080H'));
   assert.equal(r.printed_model_confirmed,true);assert.equal(r.model_number,'XSBT700EU');assert.equal(r.exact_match_status,'likely');assert.match(r.exact_match_evidence,/Catalogue.*not independently verified/);
  });
  await test(prefix+'15-view Pro sheets keep original maker and code on their correct photographs',async()=>{
   const sheetRows=Array.from({length:5},(_,i)=>({photoIndex:i,originalPhotos:[],text:''}));
   sheetRows[0].originalPhotos=[{photoIndex:0,text:'SAMSUNG'}];sheetRows[0].text='Photo 1: SAMSUNG';
   sheetRows[4].originalPhotos=[{photoIndex:14,text:'SM-R630'}];sheetRows[4].text='Photo 15: SM-R630';
   const a=await route(buds,sheetRows,{images:Array(5).fill(photo),photoCount:15});assert.equal(a.exact_match_status,'likely');
   sheetRows[4].originalPhotos[0].text='SAMSUNG MODEL SM-R630';sheetRows[4].text='Photo 15: SAMSUNG MODEL SM-R630';
   const b=await route(buds,sheetRows,{images:Array(5).fill(photo),photoCount:15});assert.equal(b.exact_match_status,'exact');assert.equal(b.model_number,'SM-R630');
  });
 }
}finally{globalThis.Deno=DenoPrevious;globalThis.fetch=fetchPrevious;}
