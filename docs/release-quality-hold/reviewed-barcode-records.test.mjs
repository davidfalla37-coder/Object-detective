import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const {buildReviewedBarcodeIndex,reviewedBarcodeRecord}=await import(pathToFileURL(path.join(path.dirname(process.env.OD_BARCODE_INDEX),'reviewed-barcode-records.mjs')).href);
const code='4006381333931',row={gtin:code,product:{name:'Fixture item',brand:'Fixture',type:'Object',quantity:'1 unit'},reviewedDate:'2026-12-22',evidence:[
 {gtin:code,quantity:'1 unit',source:'Fixture A',group:'A',url:'https://example.com/item'},
 {gtin:code,quantity:'1 unit',source:'Fixture B',group:'B',url:'https://example.org/item'}
]};
test('review registry validates canonical exact identifiers and independent source evidence',()=>{
  assert.equal(buildReviewedBarcodeIndex([row]).get('0'+code).product.name,'Fixture item');
  for(const bad of [
    {...row,gtin:code.slice(0,-1)+'2'},
    {...row,evidence:[row.evidence[0]]},
    {...row,evidence:[row.evidence[0],{...row.evidence[1],group:'A'}]},
    {...row,evidence:[row.evidence[0],{...row.evidence[1],url:'https://example.com/another'}]},
    {...row,evidence:[row.evidence[0],{...row.evidence[1],gtin:'5391513952746'}]},
    {...row,evidence:[row.evidence[0],{...row.evidence[1],quantity:'2 units'}]},
    {...row,evidence:[row.evidence[0],{...row.evidence[1],url:'http://example.org/item'}]},
    {...row,evidence:[row.evidence[0],{...row.evidence[1],url:'https://user@example.org/item'}]}
  ])assert.throws(()=>buildReviewedBarcodeIndex([bad]));
  assert.throws(()=>buildReviewedBarcodeIndex([row,{...row,gtin:'0'+code}]),/duplicate/);
});
test('reviewed records neither return neighbouring code nor share mutable record data',()=>{
  const first=reviewedBarcodeRecord('5391513952746');first.product.name='Changed';
  assert.equal(reviewedBarcodeRecord('05391513952746').product.name,'Dioralyte Blackcurrant');
  assert.equal(reviewedBarcodeRecord('5391513951749'),null);
});
