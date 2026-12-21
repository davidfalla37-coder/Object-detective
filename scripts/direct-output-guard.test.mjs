import test from "node:test";
import assert from "node:assert/strict";
import {guardDirectResult} from "../supabase/functions/investigate-object-free-preview/direct-output-guard.mjs";
const result={object:"Samsung wireless earbuds",brand:"Samsung",model_number:"SM-R630",confidence:.94,exact_match_confidence:.95,exact_match_status:"exact",value_estimate:"£50–£80"};
test("one visual model cannot claim an unsupported exact match",()=>{const r=guardDirectResult(result,null);assert.equal(r.exact_match_status,"likely");assert.equal(r.exact_match_confidence,.74);assert.match(r.next_photo,/label/);});
test("same brand and full OCR code preserve supported exact match",()=>assert.equal(guardDirectResult(result,{brand:"Samsung",code:"SM-R630"}).exact_match_status,"exact"));
test("accessory or different model OCR cannot verify a primary product",()=>assert.equal(guardDirectResult(result,{brand:"Samsung",code:"EP-OR630"}).exact_match_status,"likely"));
test("unknown or low-confidence items cannot have a definitive model or price",()=>{for(const item of [{...result,object:"Unknown"},{...result,confidence:.3}]){const r=guardDirectResult(item,null);assert.equal(r.value_estimate,"Unknown (GBP)");assert.equal(r.exact_match_status,"not_confirmed");}});
test("guard does not modify input or remove the broad result",()=>{const r=guardDirectResult(result,null);assert.equal(result.exact_match_status,"exact");assert.equal(r.object,result.object);});

test("specialist next-photo guidance survives an unsupported exact match",()=>{
 for(const next_photo of ["Photograph the silver hallmark straight on.","Show the reverse and edge of the coin.","Photograph the mounting face beside a ruler."]){
  const r=guardDirectResult({...result,next_photo},null);
  assert.equal(r.exact_match_status,"likely");assert.equal(r.next_photo,next_photo);
 }
});
test("uncertain component keeps evidence request but no speculative price",()=>{
 const r=guardDirectResult({...result,object:"Unidentified mechanical component",confidence:.3,next_photo:"Photograph the casting mark and mounting face."},null);
 assert.equal(r.next_photo,"Photograph the casting mark and mounting face.");
 assert.equal(r.value_estimate,"Unknown (GBP)");assert.equal(r.exact_match_status,"not_confirmed");
});
test("unsupported exact match cannot retain a no-further-check instruction",()=>{
 const r=guardDirectResult({...result,next_photo:"No additional photo needed."},null);assert.match(r.next_photo,/label/);
});

test("likely visual-only model cannot claim near-certain exact confidence",()=>{
 const r=guardDirectResult({...result,exact_match_status:"likely",exact_match_confidence:.99},null);
 assert.equal(r.exact_match_confidence,.74);
});
test("no named candidate means model is unconfirmed without losing broad identification",()=>{
 const r=guardDirectResult({...result,object:"Decorative ceramic jug",model:"Unknown",model_number:"Unknown",exact_match_status:"likely"},null);
 assert.equal(r.object,"Decorative ceramic jug");assert.equal(r.exact_match_status,"not_confirmed");assert.equal(r.exact_match_confidence,0);assert.equal(r.confidence,.94);
});
test("uncertain object cannot retain contradictory exact-match evidence",()=>{
 const r=guardDirectResult({...result,confidence:.4,exact_match_evidence:"Definitely the exact model",case_file_summary:"Exact model proven"}, {brand:"Samsung",code:"SM-R630"});
 assert.equal(r.exact_match_status,"not_confirmed");assert.match(r.exact_match_evidence,/not identified/);assert.doesNotMatch(r.case_file_summary,/proven/);
});

test("explicit same-photo model label is surfaced without pretending a catalogue confirmed the match",()=>{
 const r=guardDirectResult({...result,exact_match_status:"likely",next_photo:"Photograph model label"},{brand:"Samsung",code:"SM-R630",explicit:true});
 assert.equal(r.printed_model_confirmed,true);assert.equal(r.exact_match_status,"likely");assert.match(r.exact_match_evidence,/Catalogue.*not independently verified/);
 assert.equal(guardDirectResult({...result,confidence:.4},{brand:"Samsung",code:"SM-R630",explicit:true}).printed_model_confirmed,undefined);
});
