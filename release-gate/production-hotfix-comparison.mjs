/* Read-only regression on a captured production source tree versus the staged
 * candidate; fake image bytes and deterministic model fixtures only.
 * No network, credentials, paid inference or deployment. */
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
let handler,fixture,calls,schema;
const priorFetch=globalThis.fetch,priorDeno=globalThis.Deno;
globalThis.Deno={env:{get:k=>k==='OPENAI_API_KEY'?'test-only':undefined},serve:f=>handler=f};
globalThis.fetch=async (url,opts)=>{
 assert.equal(String(url),'https://api.openai.com/v1/responses');
 calls++;const payload=JSON.parse(opts.body);assert.equal(payload.store,false);
 schema=payload.text.format.schema;
 return Response.json({model:'fixture-only',output_text:JSON.stringify(fixture)});
};
const photo='data:image/jpeg;base64,AAAA';
const base={object:'Plastic electronics project enclosure, likely Hammond 1598KGY',category:'Electronics enclosure',brand:'Hammond Manufacturing',manufacturer:'Hammond Manufacturing',model:'1598K (likely)',model_number:'1598KGY',part_number:'Unknown',variant:'Unknown',confidence:.97,exact_match_status:'likely',exact_match_confidence:.74,exact_match_evidence:'The image caption reads 1598KGY; no model mark is visible on the enclosure itself.',condition:'Good, functionality not tested',condition_grade:'used',value_estimate:'£5–£15',compatibility:'Unknown',next_photo:'Show the underside.',model_identifier_source:'photo_caption',model_identifier_text:'1598KGY',model_identifier_uncertain:false};
const samsung={...base,object:'Samsung Galaxy Buds3 Pro wireless earbuds with charging case',category:'Wireless earbuds',brand:'Samsung',manufacturer:'Samsung',model:'Galaxy Buds3 Pro',model_number:'SM-R630',exact_match_status:'exact',exact_match_confidence:.98,exact_match_evidence:'The main item label reads SM-R630.',model_identifier_source:'main_item_label',model_identifier_text:'SM-R630',model_identifier_uncertain:false};
const battery={...base,object:'FIAMM Titanium Pro L1 50P 12 V car starter battery, shown beside a separate FIAMM-made Renault Nissan starter battery',category:'Automotive lead-acid starter batteries',brand:'FIAMM; the separate black battery also carries Renault Nissan branding',manufacturer:'FIAMM',model:'Titanium Pro L1 50P',model_number:'L1 50P',variant:'12 V, 50 Ah, 460 A (EN); separate Renault Nissan battery: 12 V, L1, 50 Ah, 420 A (EN), MF',confidence:.99,exact_match_status:'likely',exact_match_evidence:'Candidate model from visual analysis; a matching maker and main-item model code have not been independently read from the same photograph.',value_estimate:'£10–£25 for both as shown, untested',is_vehicle_part:true,model_identifier_source:'unknown',model_identifier_text:'Unknown'};
const rows=(...texts)=>texts.map((text,photoIndex)=>({photoIndex,text}));
const cases=[
 ['caption not physical label',base,[],r=>r.exact_match_status==='not_confirmed'&&r.model_number==='Unknown'&&r.value_estimate==='Unknown (GBP)'&&!/1598/i.test(r.object)],
 ['ambiguous labelled model',{...samsung,model_identifier_uncertain:true},rows('Samsung\nModel: SM-R630'),r=>r.exact_match_status==='not_confirmed'&&r.model_number==='Unknown'],
 ['linked packaging not exact',{...samsung,model_identifier_source:'matching_packaging'},rows('Samsung\nModel: SM-R630'),r=>r.exact_match_status==='likely'&&!r.catalogue_match?.modelVerification],
 ['visual family not printed code',{...base,object:'Casio G-Shock GA-2000 series wristwatch',category:'Wristwatch',brand:'Casio',manufacturer:'Casio',model:'GA-2000 series',model_number:'GA-2000',exact_match_evidence:'The design suggests the GA-2000 series.',model_identifier_source:'visual_family',model_identifier_text:'Unknown'},[],r=>r.model==='GA-2000 series'&&r.model_number==='Unknown'&&r.exact_match_status==='likely'],
 ['two objects not single battery',battery,[],r=>r.identity_evidence_blocked==='conflicting_identity'&&r.model_number==='Unknown'&&r.value_estimate==='Unknown (GBP)'&&!r.is_vehicle_part],
 ['valid supported exact model',samsung,rows('Samsung\nModel: SM-R630'),r=>r.model_number==='SM-R630'&&r.exact_match_status==='exact'],
 ['known unbranded item',{...base,object:'Decorative ceramic jug',category:'Ceramics',brand:'Unknown',manufacturer:'Unknown',model:'Unknown',model_number:'Unknown',exact_match_status:'not_confirmed',model_identifier_source:'unknown',model_identifier_text:'Unknown',model_identifier_uncertain:true},[],r=>r.object==='Decorative ceramic jug'&&r.confidence===.97],
];
let result=[];
try{
 const variants=[['STAGED',path.resolve('supabase/functions/investigate-object/index.ts')]];
 if(process.env.OD_CAPTURED_PRODUCTION)variants.unshift(['LIVE_CAPTURE',path.resolve(process.env.OD_CAPTURED_PRODUCTION,'index.ts')]);
 for(const [label,file] of variants){
  await import(pathToFileURL(file).href);
  for(const [name,input,ocr,ok] of cases){
   fixture=input;calls=0;
   const response=await handler(new Request('https://fixture.invalid/identify',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({images:Array(Math.max(1,ocr.length)).fill(photo),photoCount:Math.max(1,ocr.length),extractedEvidence:ocr,mode:'multi-angle-accuracy'})}));
   assert.equal(response.status,200);assert.equal(calls,1);
   const r=await response.json();const passed=ok(r);
   const record={label,name,passed,object:r.object,model_number:r.model_number,exact_match_status:r.exact_match_status,value_estimate:r.value_estimate,blocked:r.identity_evidence_blocked||null,structuredEvidence:schema.required.includes('model_identifier_source')};
   result.push(record);console.log(JSON.stringify(record));
  }
 }
 assert.equal(result.filter(r=>r.label==='STAGED'&&!r.passed).length,0);
 console.log('PRODUCTION_GAP_SUMMARY',JSON.stringify(Object.fromEntries([...new Set(result.map(x=>x.label))].map(label=>[label,{passed:result.filter(x=>x.label===label&&x.passed).length,total:cases.length}]))));
}finally{globalThis.fetch=priorFetch;globalThis.Deno=priorDeno}
