import test from "node:test";
import assert from "node:assert/strict";
import {hasAccessoryTypeConflict,unresolvedTypeResult} from "../supabase/functions/investigate-object-preview/accessory-conflict.mjs";
const item=(object)=>({object,brand:"Samsung",model:"X12",model_number:"X12",confidence:.95});
test("common accessories cannot confirm their host",()=>{for(const [a,b] of [["TV remote control","smart TV"],["watch strap","wristwatch"],["phone case","smartphone"],["drill battery pack","cordless drill"],["earbuds charging case","earbuds"]])assert.equal(hasAccessoryTypeConflict(item(a),item(b)),true,a);});
test("whole item with accessory is not a conflict",()=>{for(const [a,b] of [["drill with battery pack","cordless drill"],["earbuds with charging case","earbuds"],["watch with strap","wristwatch"],["kettle","electric kettle"]])assert.equal(hasAccessoryTypeConflict(item(a),item(b)),false,a);});
test("unresolved result removes contradictory price, fitment and model",()=>{const p={...item("TV remote control"),value_estimate:"£300",is_vehicle_part:true,part_number:"X12"};const r=unresolvedTypeResult(p);assert.equal(r.exact_match_status,"not_confirmed");assert.equal(r.model_number,"Unknown");assert.equal(r.value_estimate,"Unknown (GBP)");assert.equal(r.is_vehicle_part,false);assert.equal(p.value_estimate,"£300");});
