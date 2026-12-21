import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
let handler,existingKey,mode='exact',providerCalls=0;
const code='4006381333931';
globalThis.Deno={env:{get:k=>k==='BARCODE_LOOKUP_API_KEY'?existingKey:undefined},serve:fn=>{handler=fn}};
globalThis.fetch=async input=>{
  const u=new URL(input);
  if(u.host==='api.barcodelookup.com'){
    providerCalls++;
    assert.equal(u.searchParams.get('key'),'synthetic-test-key');
    assert.equal(u.searchParams.get('barcode'),code);
    if(mode==='rate-limit')return new Response('{}',{status:429});
    const product={barcode_number:mode==='wrong'?'5010134923002':mode==='missing'?undefined:code,title:'Example product',brand:'Example',mpn:'ABC'};
    const products=mode==='conflict'?[product,{...product,title:'Unrelated product'}]:[product];
    return Response.json({products});
  }
  return new Response('{}',{status:404});
};
await import(pathToFileURL(process.env.OD_BARCODE_INDEX).href);
const lookup=async c=>await (await handler(new Request('https://example.invalid/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:c,format:'EAN_13'})}))).json();
test('no configured commercial key means no commercial request',async()=>{existingKey=undefined;providerCalls=0;assert.equal((await lookup(code)).found,false);assert.equal(providerCalls,0)});
test('known record does not call the commercial service even with an existing key',async()=>{existingKey='synthetic-test-key';providerCalls=0;assert.equal((await lookup('9311220004343')).found,true);assert.equal(providerCalls,0)});
test('existing optional provider used only after open no-match, exact record returned',async()=>{existingKey='synthetic-test-key';mode='exact';providerCalls=0;const r=await lookup(code);assert.equal(r.found,true);assert.equal(r.code,code);assert.equal(r.source,'Barcode Lookup');assert.equal(r.product.name,'Example product');assert.equal(providerCalls,1)});
test('wrong, missing or conflicting code evidence never becomes a match',async()=>{for(const m of ['wrong','missing','conflict']){mode=m;assert.equal((await lookup(code)).found,false,m)}});
test('provider rate limit is unavailable rather than no record',async()=>{mode='rate-limit';const r=await lookup(code);assert.equal(r.found,false);assert.equal(r.catalogue_unavailable,true)});
