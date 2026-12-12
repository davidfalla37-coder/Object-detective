import test from "node:test";
import assert from "node:assert/strict";
import {guardDirectResult} from "../supabase/functions/investigate-object-free-preview/direct-output-guard.mjs";
const result={object:"Samsung wireless earbuds",brand:"Samsung",model_number:"SM-R630",confidence:.94,exact_match_confidence:.95,exact_match_status:"exact",value_estimate:"£50–£80"};
test("one visual model cannot claim an unsupported exact match",()=>{const r=guardDirectResult(result,null);assert.equal(r.exact_match_status,"likely");assert.equal(r.exact_match_confidence,.74);assert.match(r.next_photo,/label/);});
test("same brand and full OCR code preserve supported exact match",()=>assert.equal(guardDirectResult(result,{brand:"Samsung",code:"SM-R630"}).exact_match_status,"exact"));
test("accessory or different model OCR cannot verify a primary product",()=>assert.equal(guardDirectResult(result,{brand:"Samsung",code:"EP-OR630"}).exact_match_status,"likely"));
test("unknown or low-confidence items cannot have a definitive model or price",()=>{for(const item of [{...result,object:"Unknown"},{...result,confidence:.3}]){const r=guardDirectResult(item,null);assert.equal(r.value_estimate,"Unknown (GBP)");assert.equal(r.exact_match_status,"not_confirmed");}});
test("guard does not modify input or remove the broad result",()=>{const r=guardDirectResult(result,null);assert.equal(result.exact_match_status,"exact");assert.equal(r.object,result.object);});
