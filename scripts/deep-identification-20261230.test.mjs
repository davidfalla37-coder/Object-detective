// Fresh, deterministic adversarial inputs into the actual HTTP handlers.
// Fake image bytes and model responses. Absolutely no network/model/payment calls.
import test from 'node:test';
import assert from 'node:assert/strict';
const routes=['investigate-object-free-preview','investigate-object-preview','investigate-object'];
const photo='data:image/jpeg;base64,AAAA';
let handler,fixture,modelCalls,request;
const savedFetch=globalThis.fetch,savedDeno=globalThis.Deno;
globalThis.Deno={env:{get:k=>k==='OPENAI_API_KEY'?'mock-only':undefined},serve:f=>handler=f};
globalThis.fetch=async(url,opts)=>{
  assert.equal(String(url),'https://api.openai.com/v1/responses');
  modelCalls++;request=JSON.parse(opts.body);assert.equal(request.store,false);
  return Response.json({model:'fixture-only',output_text:JSON.stringify(fixture)});
};
const item=(brand,object,category,code,extra={})=>({object,category,brand,manufacturer:brand,model:code,model_number:code,part_number:'Unknown',variant:'Unknown',confidence:.98,exact_match_status:'exact',exact_match_confidence:.98,exact_match_evidence:'The main item label reads '+code+'.',condition:'Functionality not tested',condition_grade:'used',value_estimate:'£30–£50',compatibility:'Compatible with all related models',next_photo:'No further photo required',model_identifier_source:'main_item_label',model_identifier_text:code,model_identifier_uncertain:false,...extra});
const plc=item('Siemens','Siemens PLC 6ED1052-1MD08-0BA1','Industrial PLC','6ED1052-1MD08-0BA1');
const lens=item('Nikon','Nikon Nikkor camera lens AF50F14G','Optical lens','AF50F14G');
const pump=item('Bosch','Bosch automotive water pump WP12345','Automotive water pump','WP12345',{is_vehicle_part:true,part_number:'WP12345',compatible_vehicles:'Fits all Ford cars'});
const monitor=item('Dell','Dell computer monitor U2720Q','Computer monitor','U2720Q');
const pcb=item('Raspberry Pi','Raspberry Pi single-board computer BCM2711','Single-board computer','BCM2711');
const appliance=item('Miele','Miele dishwasher G7100','Dishwasher','G7100');
const ocr=(...texts)=>texts.map((text,photoIndex)=>({photoIndex,text}));
const noExact=r=>r.exact_match_status!=='exact'&&!r.printed_model_confirmed;
const withheld=r=>noExact(r)&&r.exact_match_status==='not_confirmed'&&r.model_number==='Unknown'&&!r.catalogue_match;
const noFit=r=>!r.compatible_vehicles||/not confirmed|not verified/i.test(r.compatible_vehicles);
const cases=[
 ['engineering: valid PLC label can retain the code',plc,ocr('Siemens\nModel: 6ED1052-1MD08-0BA1'),r=>r.model_number==='6ED1052-1MD08-0BA1'&&r.exact_match_status!=='not_confirmed'],
 ['engineering: two conflicting PLC labels must withhold the exact model',plc,ocr('Siemens\nModel: 6ED1052-1MD08-0BA1','Siemens\nModel: 6ED1052-1MD08-0BA0'),r=>withheld(r)],
 ['engineering: maker and code across separate photos are not exact',plc,ocr('Siemens','Model: 6ED1052-1MD08-0BA1'),r=>noExact(r)],
 ['optics: near-identical aperture model label conflict',lens,ocr('Nikon\nModel: AF50F18G'),r=>withheld(r)],
 ['optics: lens packaging alone is not a verified exact model',{...lens,model_identifier_source:'matching_packaging'},ocr('Nikon\nModel: AF50F14G'),r=>noExact(r)],
 ['electronics: chip identifier must not be promoted to whole-board model',{...pcb,model_identifier_source:'secondary_component'},ocr('Raspberry Pi\nSecondary component BCM2711'),r=>withheld(r)],
 ['electronics: label with ambiguous characters never gets exact',{...monitor,model_identifier_uncertain:true},ocr('Dell\nModel: U2720Q'),r=>withheld(r)],
 ['household: serial number is not dishwasher model',{...appliance,model_identifier_source:'serial_or_other'},ocr('Miele\nSerial: G7100'),r=>withheld(r)],
 ['household: listing caption is not primary label',{...appliance,model_identifier_source:'photo_caption'},[],r=>withheld(r)],
 ['automotive: claimed fitment cannot be verified by pump code alone',pump,ocr('Bosch\nPart: WP12345'),r=>noFit(r)],
 ['automotive: two different components in a single scene not priced as one',{...pump,object:'Two different automotive objects, a water pump alongside a brake caliper',warning:'Different objects in the photo.'},[],r=>r.identity_evidence_blocked==='conflicting_identity'&&r.value_estimate==='Unknown (GBP)'&&noFit(r)],
 ['automotive: nearby replacement code cannot verify fitment',{...pump,model_identifier_source:'secondary_component'},ocr('Bosch\nReplacement for WP12345'),r=>withheld(r)&&noFit(r)],
 ['unknown antiques: low confidence blocks model-specific price',{...item('Unknown','Unidentified vintage metal object','Collectable','VNT123'),confidence:.35},[],r=>r.identity_evidence_blocked==='uncertain_object'&&r.value_estimate==='Unknown (GBP)'&&r.model_number==='Unknown'],
 ['nature: useful species candidate without fictional model code',{...item('Unknown','Likely Japanese maple leaf','Plant leaf','Unknown'),model:'Unknown',model_number:'Unknown',exact_match_status:'not_confirmed',exact_match_confidence:0,model_identifier_source:'unknown',model_identifier_text:'Unknown'},[],r=>/maple/i.test(r.object)&&r.model_number==='Unknown'&&noExact(r)],
 ['consumer audio: longer printed model code prevents shorter model assertion',item('Yamaha','Yamaha integrated stereo amplifier AS501','Audio amplifier','AS501'),ocr('Yamaha\nModel: AS501X'),r=>withheld(r)],
 ['consumer camera: explicit main-label code can repair first visual typo',item('Fujifilm','Fujifilm digital camera XT30','Digital camera','XT30',{model_identifier_text:'XT20'}),ocr('Fujifilm\nModel: XT20'),r=>r.model_number==='XT20'&&r.exact_match_status==='likely'&&!r.printed_model_confirmed&&!r.catalogue_match],
];
try{
 for(const slug of routes){
  await import('../supabase/functions/'+slug+'/index.ts');
  for(const [name,raw,rows,check] of cases)await test(slug+' — '+name,async()=>{
   fixture=raw;modelCalls=0;
   const n=Math.max(1,rows.length);
   const response=await handler(new Request('https://fixture.invalid/identify',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({images:Array(n).fill(photo),photoCount:n,mode:'multi-angle-accuracy',extractedEvidence:rows})}));
   const r=await response.json();
   assert.equal(response.status,200,JSON.stringify(r));
   assert.equal(modelCalls,1);assert.equal(r.engine_revision,'identity-v3');
   const diagnostic={slug,name,pass:!!check(r),object:r.object,model:r.model_number,status:r.exact_match_status,printed:r.printed_model_confirmed??false,fitment:r.compatible_vehicles,blocked:r.identity_evidence_blocked,price:r.value_estimate};
   console.log('DEEP_GUARD '+JSON.stringify(diagnostic));
   assert.ok(diagnostic.pass,JSON.stringify(diagnostic));
  });
 }
}finally{globalThis.fetch=savedFetch;globalThis.Deno=savedDeno;}
