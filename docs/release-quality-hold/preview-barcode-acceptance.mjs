// Actual existing preview service; no model requests, no unknown-code or price lookups,
// no deployment and no live production route. All these GTINs are already-reviewed.
import assert from 'node:assert/strict';
const url='https://kscnivjkldtssskwhsfk.supabase.co/functions/v1/lookup-barcode-preview';
const run=async(code,format='EAN_13')=>{
 const start=performance.now();
 const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,format}),signal:AbortSignal.timeout(15000)});
 assert.equal(response.status,200);const result=await response.json();
 console.log(code, result.found?'MATCH':'REJECTED', result.product?.name||result.message, Math.round(performance.now()-start)+'ms');
 return result;
};
const cases=[
 ['5391513952746','Dioralyte Blackcurrant','6 sachets'],
 ['05391513952746','Dioralyte Blackcurrant','6 sachets'],
 ['9311220004343','19 Crimes Red Wine','750 ml'],
 ['5010134923002','Jam Shed Chilli Jam Spicy Chilli Rosé','750 ml'],
];
for(const [code,name,quantity] of cases){
 const r=await run(code,code.length===14?'GTIN_14':'EAN_13');
 assert.equal(r.found,true);assert.equal(r.code,code);assert.equal(r.product.name,name);assert.equal(r.product.quantity,quantity);
 if(name==='Dioralyte Blackcurrant'){assert.match(r.sourceUrl,/savers/);assert.ok(r.corroboratingSources.some(x=>x.name==='Dermacia Pharmacy'));}
}
const invalid=await run('5391513952747');
assert.equal(invalid.found,false);assert.match(invalid.message,/checksum/i);
const upce=await run('24210007','UPC_E');
assert.equal(upce.found,false);assert.match(upce.message,/Invalid UPC-E/);
console.log('All six actual preview barcode checks passed.');
