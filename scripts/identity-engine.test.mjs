import test from "node:test";
import assert from "node:assert/strict";
import {compareObjectTypes,strictOcrIdentity,resolveFinalIdentity} from "../supabase/functions/investigate-object-free-preview/identity-engine.mjs";
const p={brand:"DeWalt",object:"DeWalt DCD776 cordless drill",category:"power tool",model:"DCD776",model_number:"DCD776",confidence:.95,exact_match_confidence:.8,exact_match_status:"exact",exact_match_evidence:"Drill label reads DCD776.",purpose:"Drilling",warning:"",compatibility:"old compatibility"};
const v={...p,verdict:"agree",evidence:"Drill label reads DCD776."};
const ocr=(text)=>JSON.stringify([{photo:1,text}]);
test("brand alone cannot verify different objects",()=>{assert.equal(compareObjectTypes({brand:"Samsung",object:"Samsung television"},{brand:"Samsung",object:"Samsung washing machine",verdict:"agree"}),"disagree");});
test("respect explicit disagreement",()=>{assert.equal(compareObjectTypes(p,{...v,verdict:"disagree"}),"disagree");});
test("do not accept partial code",()=>{assert.equal(strictOcrIdentity(p,v,ocr("DEWALT DCD7760")),null);});
test("reject competing main-model codes",()=>{assert.equal(strictOcrIdentity(p,v,ocr("DEWALT DCD776 DCD780")),null);});
test("same-photo OCR outranks later visual model",()=>{const wrong={...v,model:"DCD780",model_number:"DCD780",evidence:"Drill label reads DCD780."};const d=resolveFinalIdentity(p,wrong,ocr("DEWALT DCD776"),null);assert.equal(d.result.model_number,"DCD776");assert.equal(d.result.exact_match_status,"exact");assert.equal(d.modelPriceSupported,false);});
test("separate accessory does not overwrite main model",()=>{const primary={...p,exact_match_evidence:"Drill label reads DCD776; battery model DCB181."};const d=resolveFinalIdentity(primary,v,JSON.stringify([{photo:1,text:"DEWALT DCD776"},{photo:2,text:"DEWALT DCB181"}]),null);assert.equal(d.result.model_number,"DCD776");assert.equal(d.result.engine_revision,"identity-v3");});
test("conflicting label checks never confirm a model",()=>{const d=resolveFinalIdentity(p,v,"",{readable:true,brand:"DeWalt",model_number:"DCD780"});assert.equal(d.result.exact_match_status,"not_confirmed");assert.equal(d.result.model_number,"Unknown");});
test("visual agreement without direct marking remains likely",()=>{const d=resolveFinalIdentity(p,v,"",null);assert.equal(d.result.exact_match_status,"likely");assert.equal(d.result.model_number,"DCD776");});
test("same-photo exact evidence keeps broad object and clears mismatched details",()=>{const d=resolveFinalIdentity({...p,model:"DCD780",model_number:"DCD780",object:"DeWalt DCD780 cordless drill"},v,ocr("DEWALT DCD776"),{readable:true,brand:"DeWalt",model_number:"DCD776"});assert.equal(d.result.model_number,"DCD776");assert.match(d.result.object,/drill/);assert.match(d.result.compatibility,/not verified/);});

test("ambiguous OCR cannot be promoted to exact by two weaker visual readings",()=>{const d=resolveFinalIdentity(p,v,ocr("DEWALT DCD776 DCD780"),{readable:true,brand:"DeWalt",model_number:"DCD776"});assert.equal(d.result.exact_match_status,"likely");});
test("unbranded objects remain identifiable without a fabricated model",()=>{const a={object:"ceramic flower pot",brand:"Unknown",model:"Unknown",model_number:"Unknown",confidence:.9,purpose:"Growing plants"};const d=resolveFinalIdentity(a,{...a,verdict:"agree"},"",null);assert.equal(d.result.object,"ceramic flower pot");assert.equal(d.result.exact_match_status,"not_confirmed");});

test("label specifications and incidental evidence do not defeat agreed printed model",()=>{const a={...p,exact_match_evidence:"Drill label reads DCD776 TYPE 20 18V N536552."};const d=resolveFinalIdentity(a,v,ocr("DEWALT DCD776 TYPE 20 18V 13mm N536552"),null);assert.equal(d.result.exact_match_status,"exact");});
test("explicit serial with same prefix is not a competing model",()=>{assert.equal(strictOcrIdentity(p,v,ocr("DEWALT DCD776 SERIAL DCD123456")).code,"DCD776");});
test("explicit model agreement still rejects another unlabelled model",()=>{assert.equal(strictOcrIdentity(p,v,ocr("DEWALT DCD776 DCD780")),null);});

test("host and accessory are distinct even with a shared name",()=>{
  for(const [a,b] of [["Samsung TV remote control","Samsung smart TV"],["Casio watch strap","Casio wristwatch"],["Samsung phone case","Samsung smartphone"],["DeWalt drill battery pack","DeWalt cordless drill"],["Samsung earbuds charging case","Samsung earbuds"]]){
    assert.equal(compareObjectTypes({brand:a.split(" ")[0],object:a},{brand:b.split(" ")[0],object:b,verdict:"agree"}),"disagree",a+" vs "+b);
  }
});
test("complete items with accessories remain the same object type",()=>{
  for(const [a,b] of [["DeWalt cordless drill with battery pack","DeWalt drill"],["Samsung earbuds with charging case","Samsung wireless earbuds"],["Casio watch with strap","Casio wristwatch"]]){
    assert.notEqual(compareObjectTypes({brand:a.split(" ")[0],object:a},{brand:b.split(" ")[0],object:b,verdict:"agree"}),"disagree",a+" vs "+b);
  }
});
test("readable label does not confirm a model when photos depict conflicting object types",()=>{
  const d=resolveFinalIdentity({...p,value_estimate:"£50",value_reasoning:"old valuation"},{...v,object:"DeWalt drill battery pack",verdict:"agree"},ocr("DEWALT DCD776"),null);
  assert.equal(d.verdict,"disagree");
  assert.equal(d.result.exact_match_status,"not_confirmed");
  assert.equal(d.result.model_number,"Unknown");
  assert.equal(d.result.value_estimate,"Unknown (GBP)");
  assert.equal(d.modelPriceSupported,false);
  assert.match(d.result.next_photo,/main item on its own/);
});

test("standalone battery explicit label survives component words and unrelated serial/charger codes",()=>{
 const r={brand:"Shark",object:"Shark XSBT700EU removable lithium-ion battery pack for cordless vacuum",category:"battery",model:"XSBT700EU",model_number:"XSBT700EU",confidence:.99,exact_match_status:"likely",exact_match_confidence:.74,exact_match_evidence:"Battery pack model XSBT700EU printed on label."};
 const label="Shark\nModel:\nXSBT700EU\nS/N: H25SS320A8H1\nXSBT700EU: 2450mAh 25.2V 61.74Wh\nCharger DK33-288080H";
 const code=strictOcrIdentity(r,null,ocr(label));
 assert.equal(code?.code,"XSBT700EU");assert.equal(code?.explicit,true);
 for(const text of ["Shark\nSerial: XSBT700EU","Shark\nModel: XSBT700EU/XY","Shark\nModel: XSBT700EU\nModel: XSBT701EU","Shark\nModel: XSBT700EU\nXSBT701EU","Shark\nCharger Model: XSBT700EU"]){
   assert.equal(strictOcrIdentity(r,null,ocr(text)),null,text);
 }
 assert.equal(strictOcrIdentity(r,null,JSON.stringify([{photo:1,text:"Shark"},{photo:2,text:"Model: XSBT700EU"}])),null);
});

test("separate same-brand accessory label does not invalidate an independently read main tool label",()=>{
 const main={...p,exact_match_evidence:"Drill label reads DCD776; battery model DCB181."};
 const data=JSON.stringify([{photo:1,text:"DEWALT\nModel: DCD776"},{photo:2,text:"DEWALT\nBattery\nModel: DCB181"}]);
 assert.equal(strictOcrIdentity(main,null,data)?.code,"DCD776");
});
