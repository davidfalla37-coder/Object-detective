// Replay actual prior failure and verify new guard via the real HTTP handlers.
// All model responses are controlled; network and paid calls are forbidden.
import test from 'node:test';
import assert from 'node:assert/strict';
const routes=['investigate-object-free-preview','investigate-object-preview','investigate-object'];
const photo='data:image/jpeg;base64,AAAA';
let handler,fixture,calls,request;
const originalFetch=globalThis.fetch,originalDeno=globalThis.Deno;
globalThis.Deno={env:{get:k=>k==='OPENAI_API_KEY'?'mock-only':undefined},serve:f=>handler=f};
globalThis.fetch=async(url,init)=>{
 assert.equal(String(url),'https://api.openai.com/v1/responses');
 calls++;request=JSON.parse(init.body);assert.equal(request.store,false);
 return Response.json({model:'fixture-only',output_text:JSON.stringify(fixture)});
};
const base={object:'Plastic electronics project enclosure with a blank end panel',category:'Electronics enclosure',brand:'Hammond Manufacturing',manufacturer:'Hammond Manufacturing',model:'1598K (likely)',model_number:'1598KGY',part_number:'Unknown',variant:'Unknown',confidence:.97,exact_match_status:'likely',exact_match_confidence:.74,exact_match_evidence:'Main label appears to read 1598KGY.',condition:'Good, functionality not tested',condition_grade:'used',value_estimate:'£5–£15',compatibility:'Unknown',next_photo:'Show the underside.',model_identifier_source:'main_item_label',model_identifier_text:'1598KGY',model_identifier_uncertain:false};
const ocr=(...texts)=>texts.map((text,photoIndex)=>({photoIndex,text}));
async function run(data,rows=[],body={}){
 fixture=data;calls=0;
 const count=Math.max(1,rows.length);
 const r=await handler(new Request('https://fixture.test/identify',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({images:Array(count).fill(photo),photoCount:count,extractedEvidence:rows,mode:'multi-angle-accuracy',...body})}));
 assert.equal(r.status,200);
 const out=await r.json();assert.equal(calls,1);assert.equal(out.engine_revision,'identity-v3');
 assert.equal(request.model,'gpt-6.2-sol');
 const schema=request.text.format.schema;
 for(const k of ['model_identifier_source','model_identifier_text','model_identifier_uncertain','visual_product_family'])assert.ok(schema.required.includes(k));
 return out;
}
function withheld(r){
 assert.equal(r.exact_match_status,'not_confirmed');assert.equal(r.exact_match_confidence,0);assert.equal(r.model_number,'Unknown');assert.equal(r.part_number,'Unknown');assert.equal(r.catalogue_match,null);
 assert.equal(r.printed_model_confirmed,undefined);
}
const samsung={...base,object:'Samsung Galaxy Buds3 Pro wireless earbuds with charging case',category:'Wireless earbuds',brand:'Samsung',manufacturer:'Samsung',model:'Galaxy Buds3 Pro',model_number:'SM-R630',exact_match_status:'exact',exact_match_confidence:.98,exact_match_evidence:'The main item label reads SM-R630.',model_identifier_text:'SM-R630'};
try{
 for(const slug of routes){
  await import('../supabase/functions/'+slug+'/index.ts');
  await test(slug+' — legacy enclosure caption, both 3 and 8 readings, never becomes a product model',async()=>{
   for(const code of ['1593KGY','1598KGY']){
    const family=code.slice(0,5);
    const r=await run({...base,object:'Plastic electronics project enclosure, likely Hammond '+family,model:family+' (likely)',model_number:code,exact_match_evidence:'The image caption reads “'+code+'”; no model mark is visible on the enclosure itself.',model_identifier_source:undefined,model_identifier_text:undefined,model_identifier_uncertain:undefined});
    withheld(r);assert.match(r.object,/electronics project enclosure/i);assert.doesNotMatch(r.object,/159[38]/);assert.equal(r.confidence,.97);assert.equal(r.condition,base.condition);
   }
  });
  await test(slug+' — contradictory origin classification cannot override caption-only narrative',async()=>{
   const r=await run({...base,exact_match_evidence:'The image caption reads 1598KGY; no model mark is visible on the enclosure itself.',model_identifier_source:'main_item_label'});
   withheld(r);assert.match(r.object,/enclosure/);
  });
  await test(slug+' — photo caption, secondary component, serial and unlinked packaging suppress model and model-specific price',async()=>{
   for(const origin of ['photo_caption','secondary_component','serial_or_other','unlinked_packaging']){
    const r=await run({...base,model_identifier_source:origin});
    withheld(r);assert.match(r.value_estimate,/Unknown/);assert.match(r.next_photo,/main item's manufacturer and model label/i);
   }
  });
  await test(slug+' — digit-first label conflict is withheld; matching literal OCR can recover the correct candidate',async()=>{
   const rows=ocr('Hammond Manufacturing\nModel: 1593KGY');
   const conflict=await run(base,rows);withheld(conflict);assert.match(conflict.exact_match_evidence,/1593KGY/);
   const corrected=await run({...base,model_identifier_text:'1593KGY'},rows);
   assert.equal(corrected.model_number,'1593KGY');assert.equal(corrected.exact_match_status,'likely');
   assert.equal(corrected.catalogue_match,null);assert.doesNotMatch(corrected.object,/1598/);
   assert.match(corrected.exact_match_evidence,/literal label reading and independent same-photo OCR/i);
   const recovered=await run({...base,model:'Unknown',model_number:'Unknown',exact_match_status:'not_confirmed',model_identifier_text:'1593KGY'},rows);
   assert.equal(recovered.model_number,'1593KGY');assert.equal(recovered.exact_match_status,'likely');
  });
  await test(slug+' — two different main labels, split maker/label or a component label cannot silently correct identity',async()=>{
   const two=await run({...base,model_identifier_text:'1593KGY'},ocr('Hammond Manufacturing\nModel: 1593KGY','Hammond Manufacturing\nModel: 1598KGY'));withheld(two);
   const split=await run({...base,model_identifier_text:'1593KGY'},ocr('Hammond Manufacturing','Model: 1593KGY'));withheld(split);
   const accessory=await run({...samsung,model_identifier_text:'EP-OR630'},ocr('Samsung\nCharging case\nModel: EP-OR630'));withheld(accessory);
  });
  await test(slug+' — ambiguous characters or missing origin cannot be asserted even if OCR appears to match',async()=>{
   const ambiguous=await run({...samsung,model_identifier_uncertain:true},ocr('Samsung\nModel: SM-R630'));withheld(ambiguous);
   const noOrigin=await run({...samsung,model_identifier_source:'unknown'},ocr('Samsung\nModel: SM-R630'));withheld(noOrigin);
   const incomplete=await run({...samsung,model_identifier_text:'SM-R63'},ocr('Samsung\nModel: SM-R630'));withheld(incomplete);
  });
  await test(slug+' — real disputed sewing machine result cannot retain a tentative unique code only in the headline',async()=>{
   const r=await run({...base,object:'Singer Featherweight portable electric straight-stitch sewing machine with carrying case (likely 222K)',category:'Vintage domestic sewing machine',brand:'Singer',manufacturer:'Singer',model:'Featherweight',model_number:'Unknown',part_number:'Unknown',model_identifier_source:'main_item_label',model_identifier_text:'Unknown',model_identifier_uncertain:true,confidence:.99});
   withheld(r);assert.match(r.object,/sewing machine/);assert.doesNotMatch(r.object,/222K/i);assert.equal(r.identity_model_disputed,true);
  });
  await test(slug+' — existing verified Samsung model, separate accessory and service part markers remain correct',async()=>{
   const r=await run(samsung,ocr('Samsung\nModel: SM-R630\nPart number: 123456','Samsung\nCharging case\nModel: EP-OR630'));
   assert.equal(r.model_number,'SM-R630');assert.equal(r.exact_match_status,'exact');assert.equal(r.catalogue_match?.modelVerification?.code,'SM-R630');
  });
  await test(slug+' — package-only model is tentative, cannot gain verified catalogue or exact fitment',async()=>{
   const r=await run({...samsung,model_identifier_source:'matching_packaging'},ocr('Samsung\nModel: SM-R630'));
   assert.equal(r.model_number,'SM-R630');assert.equal(r.exact_match_status,'likely');
   assert.equal(r.printed_model_confirmed,undefined);assert.equal(r.catalogue_match?.modelVerification,undefined);
  });
  await test(slug+' — G-Shock visual family remains available for comparison, without inventing label code',async()=>{
   const r=await run({...base,object:'Casio G-Shock GA-2000 series wristwatch',category:'Wristwatch',brand:'Casio',manufacturer:'Casio',model:'GA-2000 series',model_number:'GA-2000',exact_match_evidence:'The design suggests the GA-2000 series.',model_identifier_source:'visual_family',model_identifier_text:'Unknown'});
   assert.equal(r.model,'GA-2000 series');assert.equal(r.model_number,'Unknown');assert.equal(r.exact_match_status,'likely');assert.match(r.object,/wristwatch/);
  });
  await test(slug+' — real-photo regression: DualSense and Mégane family survives absent or ambiguous code',async()=>{
   const cases=[
    {object:'Sony PlayStation 5 DualSense wireless controller',brand:'Sony',manufacturer:'Sony',category:'Video game console controller',model:'DualSense',model_number:'CFI-ZCT1W',visual_product_family:'DualSense'},
    {object:'Renault Mégane RS three-door hot hatch',brand:'Renault',manufacturer:'Renault',category:'Complete passenger car — performance hatchback',model:'Mégane RS',model_number:'Unknown',visual_product_family:'Mégane RS'}
   ];
   for(const c of cases)for(const source of ['visual_family','unknown']){
    const r=await run({...base,...c,exact_match_status:'likely',exact_match_evidence:'Distinctive visible product design; no readable unique code.',model_identifier_source:source,model_identifier_text:'Unknown',model_identifier_uncertain:true});
    assert.equal(r.model,c.visual_product_family);assert.ok(r.object.includes(c.visual_product_family));assert.equal(r.model_number,'Unknown');assert.equal(r.exact_match_status,'likely');assert.equal(r.printed_model_confirmed,undefined);assert.equal(r.catalogue_match,null);assert.equal(r.model_label_unverified,true);
   }
  });
  await test(slug+' — family recovery cannot turn disputed readings, captions, secondary marks or bare codes into model claims',async()=>{
   for(const source of ['main_item_label','photo_caption','secondary_component','serial_or_other','unlinked_packaging']){
    const r=await run({...samsung,visual_product_family:'Galaxy Buds3 Pro',model_identifier_source:source,model_identifier_uncertain:true,model_identifier_text:'Unknown'});withheld(r);
   }
   const bare=await run({...base,model:'1598KGY',model_number:'1598KGY',visual_product_family:'1598KGY',model_identifier_source:'visual_family',model_identifier_uncertain:true,model_identifier_text:'Unknown'});withheld(bare);
  });
  const omron={...base,object:'Omron digital body-composition bathroom scale',category:'Body composition scale',brand:'Omron',manufacturer:'Omron',model:'Unknown',model_number:'Unknown',part_number:'Unknown',variant:'Unknown',confidence:.99,exact_match_status:'not_confirmed',exact_match_confidence:0,exact_match_evidence:'Four metal foot electrodes and Omron logo.',model_identifier_source:'main_item_label',model_identifier_text:'BF212',model_identifier_uncertain:false,value_estimate:'Unknown (GBP)'};
  await test(slug+' — Christmas morning BF212: missing structured model recovered from visual faceplate reading',async()=>{
   for(const rows of [[],ocr('OMRON\nBF212')]){
    const r=await run(omron,rows);
    assert.equal(r.model_number,'BF212');assert.equal(r.model,'BF212');assert.match(r.object,/Omron.*scale.*BF212/i);
    assert.equal(r.exact_match_status,'likely');assert.equal(r.printed_model_confirmed,undefined);assert.equal(r.model_label_unverified,true);assert.equal(r.confidence,.99);assert.equal(r.catalogue_match,null);
    assert.equal(r.value_estimate,'Unknown (GBP)');
   }
  });
  await test(slug+' — missing model can recover a unique explicit same-photo maker and label, not a naked OCR token',async()=>{
   const missing={...omron,model_identifier_source:'unknown',model_identifier_text:'Unknown'};
   const r=await run(missing,ocr('OMRON\nModel: HBF-212-EW'));
   assert.equal(r.model_number,'HBF-212-EW');assert.equal(r.exact_match_status,'likely');assert.equal(r.printed_model_confirmed,undefined);
   for(const rows of [ocr('OMRON\nBF212'),ocr('OMRON','Model: HBF-212-EW'),ocr('OMRON\nSerial: BF212'),ocr('OMRON\nCharging case\nModel: BF212'),ocr('OMRON\nRetail box\nModel: BF212'),ocr('OMRON\nModel: BF212','OMRON\nModel: BF214')]){
    const bad=await run(missing,rows);assert.equal(bad.model_number,'Unknown');assert.equal(bad.exact_match_status,'not_confirmed');
   }
  });
  await test(slug+' — omitted model recovery rejects contradictory, ambiguous, accessory, serial and caption text',async()=>{
   const cases=[
    [{...omron,model_identifier_uncertain:true},ocr('OMRON\nModel: BF212')],
    [{...omron,model_identifier_source:'photo_caption'},ocr('OMRON\nModel: BF212')],
    [{...omron,model_identifier_source:'secondary_component'},ocr('OMRON\nModel: BF212')],
    [{...omron,exact_match_evidence:'The image caption reads BF212.'},[]],
    [{...omron,exact_match_evidence:'The serial label contains BF212.'},ocr('OMRON\nSerial: BF212')],
    [omron,ocr('OMRON\nModel: BF214')],
    [omron,ocr('OMRON\nBF214')],
    [omron,ocr('OMRON\nSerial: BF212')],
    [{...omron,confidence:.6},[]],
    [{...omron,warning:'Mixed photos of different objects'},[]]
   ];
   for(const [input,rows] of cases){
    const r=await run(input,rows);assert.equal(r.model_number,'Unknown',JSON.stringify([input.exact_match_evidence,rows]));assert.equal(r.exact_match_status,'not_confirmed');assert.equal(r.printed_model_confirmed,undefined);
   }
  });
  await test(slug+' — real-photo replay: independent batteries in one frame cannot produce a single model, valuation or fitment',async()=>{
   const battery={...base,object:'FIAMM Titanium Pro L1 50P 12 V car starter battery, shown beside a separate FIAMM-made Renault Nissan starter battery',category:'Automotive lead-acid starter batteries',brand:'FIAMM; the separate black battery also carries Renault Nissan branding',manufacturer:'FIAMM',model:'Titanium Pro L1 50P',model_number:'L1 50P',variant:'12 V, 50 Ah, 460 A (EN); separate Renault Nissan battery: 12 V, L1, 50 Ah, 420 A (EN), MF',confidence:.99,exact_match_status:'likely',exact_match_evidence:'Candidate model from visual analysis; a matching maker and main-item model code have not been independently read from the same photograph.',value_estimate:'£10–£25 for both as shown, untested',is_vehicle_part:true,model_identifier_source:'unknown',model_identifier_text:'Unknown'};
   const r=await run(battery);
   withheld(r);assert.equal(r.identity_evidence_blocked,'conflicting_identity');assert.match(r.object,/identify one item/i);assert.match(r.next_photo,/one item on its own/i);assert.match(r.value_estimate,/Unknown/);assert.equal(r.is_vehicle_part,false);assert.equal(r.brand,'Unknown');
   // A compatible accessory beside its main item is NOT a second candidate.
   const accessory=await run({...samsung,object:'Samsung Galaxy Buds3 Pro wireless earbuds shown beside a separate charging case'},ocr('Samsung\nModel: SM-R630'));
   assert.equal(accessory.identity_evidence_blocked,undefined);assert.equal(accessory.model_number,'SM-R630');
   const standalone=await run({...battery,object:'FIAMM Titanium Pro L1 50P car starter battery shown beside a separate charger',brand:'FIAMM',model_identifier_source:'main_item_label',model_identifier_uncertain:false,model_identifier_text:'L1 50P'},ocr('FIAMM\nModel: L1 50P'));
   assert.equal(standalone.identity_evidence_blocked,undefined);assert.equal(standalone.model_number,'L1 50P');
  });
  await test(slug+' — strong standalone battery and unbranded antique results are preserved',async()=>{
   const battery=await run({...base,object:'Shark XSBT700EU removable lithium-ion battery pack',category:'Battery pack',brand:'Shark',manufacturer:'Shark',model:'XSBT700EU',model_number:'XSBT700EU',model_identifier_text:'XSBT700EU',confidence:.99},ocr('Shark\nModel:\nXSBT700EU\nS/N: SAMPLE1234\nCharger DK33-288080H'));
   assert.equal(battery.model_number,'XSBT700EU');assert.equal(battery.printed_model_confirmed,true);
   const antique=await run({...base,object:'Decorative ceramic jug',category:'Ceramics',brand:'Unknown',manufacturer:'Unknown',model:'Unknown',model_number:'Unknown',exact_match_status:'not_confirmed',model_identifier_source:'unknown',model_identifier_text:'Unknown',model_identifier_uncertain:true});
   assert.equal(antique.object,'Decorative ceramic jug');assert.equal(antique.confidence,.97);
  });
 }
}finally{globalThis.fetch=originalFetch;globalThis.Deno=originalDeno;}
