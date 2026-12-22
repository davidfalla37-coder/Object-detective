import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
let handler;let mode='missing';const calls=[];
globalThis.Deno={env:{get:()=>undefined},serve:fn=>{handler=fn}};
globalThis.fetch=async input=>{
 const url=String(input);calls.push(url);
 if(url.startsWith('https://myproduct.guru/lookup/')){
   const code=url.split('/').pop().replace('.json','');
   const product=mode==='exact'?{ean:code,title:'Verified example item',brand:'Example'}:mode==='wrong'?{ean:'5010134923002',title:'Wrong code item'}:{title:'Unverified example'};
   return Response.json({product});
 }
 return new Response('{}',{status:404});
};
await import(pathToFileURL(process.env.OD_BARCODE_INDEX).href);
const lookup=async body=>{
 const r=await handler(new Request('https://example.invalid/functions/v1/lookup-barcode-preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}));
 assert.equal(r.status,200);return r.json();
};
test('actual barcode route never promotes missing or mismatched provider codes',async()=>{
 const code='4006381333931';mode='missing';
 assert.equal((await lookup({code,format:'EAN_13'})).found,false);
 mode='wrong';
 assert.equal((await lookup({code,format:'EAN_13'})).found,false);
 mode='exact';
 const good=await lookup({code,format:'EAN_13'});
 assert.equal(good.found,true);assert.equal(good.code,code);assert.equal(good.product.name,'Verified example item');
});
test('established recorded wine barcode remains instant without external service fetch',async()=>{
 calls.length=0;const result=await lookup({code:'9311220004343',format:'EAN_13'});
 assert.equal(result.found,true);assert.equal(result.product.name,'19 Crimes Red Wine');assert.equal(calls.length,0);
});
test('invalid UPC-E cannot be interpreted as a different retail barcode',async()=>{
 calls.length=0;
 const result=await lookup({code:'24210007',format:'UPC_E'});
 assert.equal(result.found,false);assert.match(result.message,/Invalid UPC-E/);assert.equal(calls.length,0);
});

test('real failed Dioralyte GTIN is now resolved instantly without paid or network lookup',async()=>{
  for(const code of ['5391513952746','05391513952746']){
    calls.length=0; const r=await lookup({code,format:'EAN_13'});
    assert.equal(r.found,true);assert.equal(r.code,code);
    assert.deepEqual(r.product,{name:'Dioralyte Blackcurrant',brand:'Dioralyte',type:'Oral electrolyte powder',quantity:'6 sachets'});
    assert.match(r.sourceUrl,/savers/);
    assert.ok(r.corroboratingSources.some(x=>x.name==='Dermacia Pharmacy'));
    assert.match(r.disclaimer,/Product identification only/);assert.equal(calls.length,0);
  }
  calls.length=0;
  const bad=await lookup({code:'5391513952747',format:'EAN_13'});
  assert.equal(bad.found,false);assert.match(bad.message,/Invalid barcode checksum/);assert.equal(calls.length,0);
});
test('a valid but different package code cannot borrow the Dioralyte record',async()=>{
  calls.length=0;mode='missing';const other=await lookup({code:'5391513951749',format:'EAN_13'});
  assert.equal(other.found,false);assert.ok(calls.length>0);
});
test('unavailable provider is not presented as a conclusive no-match',async()=>{
  const old=globalThis.fetch;
  globalThis.fetch=async input=>String(input).startsWith('https://myproduct.guru/lookup/')?new Response('{}',{status:503}):new Response('{}',{status:404});
  try{const r=await lookup({code:'4006381333931',format:'EAN_13'});assert.equal(r.found,false);assert.ok(r.catalogue_unavailable);assert.match(r.message,/catalogues were unavailable/i);}
  finally{globalThis.fetch=old;}
});
