import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';

// Exercise both request builders and response adapters with a local model double.
// No paid calls, no secrets, no external catalogue access.
for(const slug of ['investigate-object-preview','investigate-object-free-preview']){
 const source=readFileSync('supabase/functions/'+slug+'/index.ts','utf8').replace(/^import .*$/gm,'');
 const code=stripTypeScriptTypes(source);
 const fields=['vehicle_type','part_number','manufacturer','compatible_vehicles','fitment_notes','common_failures','fitting_difficulty','vehicle_safety'];
 const part=Object.fromEntries(fields.map(k=>[k,'fixture '+k]));
 async function run(vehicle){
   let handle,schema;
   const passthrough=x=>x;
   vm.runInNewContext(code,{
     Deno:{env:{get:()=> 'fixture'},serve:fn=>{handle=fn}},
     TextEncoder,Response,Request,AbortSignal,performance,console:{info(){},error(){}},
     originalPhotoEvidence:()=>[],formatExtractedEvidence:()=>'',strictOcrIdentity:()=>null,
     guardDirectResult:passthrough,enforceExactModelEvidence:passthrough,
     withPreviewCatalogue:passthrough,withAutomotiveReference:passthrough,
     fetch:async(url,opts)=>{
       schema=JSON.parse(opts.body).text.format.schema;
       const value=Object.fromEntries(Object.keys(schema.properties).map(k=>[k,'Unknown']));
       Object.assign(value,{next_photo:'Show the label',identifying_clues:'Two visible markings',exact_match_evidence:'Model unclear',object:vehicle?'Brake caliper':'Rolling pin',confidence:.98,vehicle,warning:'Keep safety warning',exact_match_status:'not_confirmed',condition_grade:'used',model_identifier_uncertain:true,exact_match_confidence:0});
       return Response.json({output_text:JSON.stringify(value)});
     }
   });
   const r=await handle(new Request('https://example.invalid/',{method:'POST',body:JSON.stringify({images:['data:image/jpeg;base64,AA=='],photoCount:1,mode:'multi-angle-accuracy'})}));
   return {status:r.status,output:await r.json(),schema};
 }
 test(slug+' nullable group and unchanged public fields',async()=>{
   const {schema,status,output}=await run(null);
   assert.equal(status,200,JSON.stringify(output));
   assert.deepEqual(schema.required,Object.keys(schema.properties));
   assert.deepEqual(schema.properties.vehicle.required,fields);
   assert.deepEqual(schema.properties.vehicle.type,['object','null']);
   assert.equal(schema.properties.vehicle.additionalProperties,false);
   assert.equal(output.is_vehicle_part,false);
   assert.equal(output.warning,'Keep safety warning');
   assert.equal(output.confidence_booster,'Show the label');assert.match(output.case_file_summary,/Two visible markings.*Model unclear/);
   assert.ok(!('case_file_summary' in schema.properties)&&!('confidence_booster' in schema.properties));
   for(const key of fields)assert.equal(output[key],'');
   assert.equal('vehicle' in output,false);
 });
 test(slug+' preserve automotive and safety fields',async()=>{
   const {status,output}=await run(part);
   assert.equal(status,200);assert.equal(output.is_vehicle_part,true);
   for(const key of fields)assert.equal(output[key],part[key]);
 });
 test(slug+' reject incomplete automotive replies',async()=>{
   for(const bad of [undefined,{},[],false,{...part,vehicle_safety:null}])assert.equal((await run(bad)).status,502);
 });
}
