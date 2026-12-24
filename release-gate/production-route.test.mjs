import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const modulePath=process.env.OD_IDENTITY_INDEX||path.resolve('candidate/identity/index.ts');
let handler, calls=0, fixture;
globalThis.Deno={env:{get:k=>k==='OPENAI_API_KEY'?'test-only':undefined},serve:fn=>handler=fn};
globalThis.fetch=async (input,opts)=>{
  assert.equal(String(input),'https://api.openai.com/v1/responses','Unexpected network: all requests mocked');
  calls++;
  const body=JSON.parse(opts.body);
  assert.equal(body.store,false);
  return Response.json({model:'mock-only',output_text:JSON.stringify(fixture)});
};
await import(pathToFileURL(modulePath).href);
const base={object:'Samsung Galaxy Buds wireless earbuds SM-R630',category:'Electronics',brand:'Samsung',manufacturer:'Samsung',model:'Galaxy Buds',model_number:'SM-R630',part_number:'SM-R630',variant:'SM-R630',confidence:.94,exact_match_confidence:.96,exact_match_status:'exact',exact_match_evidence:'Read model on label',value_estimate:'£90',compatibility:'Compatible with Samsung charging case',compatible_vehicles:'vehicle',condition:'Used, untested',condition_grade:'used',warning:'',explanation:'Observed earbuds',next_photo:'Show label',is_vehicle_part:false};
const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a3ioAAAAASUVORK5CYII=';
const request=async (body)=>handler(new Request('https://fixture.invalid/functions/v1/investigate-object',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(body)}));
for(const [label,ocr] of [['accessory','Samsung charging case model SM-R630'],['serial','Samsung Serial number SM-R630'],['longer','Samsung Model SM-R630/XYZ'],['conflicting','Samsung Model SM-R640']]){
 test('actual HTTP handler clears '+label+' model evidence',async()=>{
   fixture=base;const previous=calls;
   const r=await request({images:[image],photoCount:1,extractedEvidence:[{photoIndex:0,text:ocr}]});
   assert.equal(r.status,200);const out=await r.json();assert.equal(calls-previous,1);
   assert.equal(out.engine_revision,'identity-v3');
   assert.equal(out.model_number,'Unknown');
   assert.equal(out.exact_match_status,'not_confirmed');
   assert.equal(out.value_estimate,'Unknown (GBP)');
 });
}
test('wrong or missing images rejected without model requests',async()=>{
 const previous=calls;
 for(const [body,code] of [[{},'missing_image'],[{images:['']},'invalid_image'],[{images:Array(6).fill(image)},'too_many_images']]){
   const r=await request(body);assert.equal(r.status,400);assert.equal((await r.json()).error.code,code);
 }
 assert.equal(calls,previous);
});
test('exact evidence for an ordinary item is not discarded',async()=>{
 fixture=base;
 const r=await request({images:[image],photoCount:1,extractedEvidence:[{photoIndex:0,text:'Samsung Model SM-R630'}]});
 assert.equal(r.status,200); const result=await r.json();assert.equal(result.model_number,'SM-R630');assert.equal(result.exact_match_status,'exact');
});
