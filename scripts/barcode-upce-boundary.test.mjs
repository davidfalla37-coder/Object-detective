import test from 'node:test';
import assert from 'node:assert/strict';

// Exercise the real shared Deno HTTP handler in Node 24, including the actual
// GTIN, price and image validators. No external provider or model is called.
let handler;
const originalFetch=globalThis.fetch,originalDeno=globalThis.Deno;
let calls=[],expectedGtin='';
globalThis.Deno={serve:fn=>{handler=fn;},env:{get:()=>undefined}};
globalThis.fetch=async input=>{
  const url=new URL(String(input));calls.push(url.href);
  const code=decodeURIComponent(url.pathname.split('/').at(-1));
  let response;
  if(url.hostname==='world.openfoodfacts.org' && url.pathname.startsWith('/api/v3/product/') &&
      expectedGtin && code.padStart(14,'0')===expectedGtin.padStart(14,'0')){
    response=Response.json({product:{code,product_name:'Exact fixture '+expectedGtin,brands:'Fixture brand',product_type:'food',image_front_url:'https://images.openfoodfacts.org/fixture.jpg'}});
  }else if(url.hostname==='prices.openfoodfacts.org' && expectedGtin &&
      url.searchParams.get('product_code')?.padStart(14,'0')===expectedGtin.padStart(14,'0')){
    response=Response.json({items:[{product_code:expectedGtin,type:'PRODUCT',price_per:'UNIT',price_is_discounted:false,currency:'GBP',date:'2024-01-01',price:2.5,id:1}]});
  }else response=new Response(null,{status:404});
  Object.defineProperty(response,'url',{value:url.href});
  return response;
};
await import('../supabase/functions/lookup-barcode-preview/index.ts');
assert.equal(typeof handler,'function');
test.after(()=>{globalThis.fetch=originalFetch;if(originalDeno===undefined)delete globalThis.Deno;else globalThis.Deno=originalDeno;});
async function request(code,format,extra={},gtin=''){
  calls=[];expectedGtin=gtin;
  const response=await handler(new Request('https://example.test/lookup-barcode-preview',{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code,format,...extra})
  }));
  return {status:response.status,data:await response.json(),calls:[...calls]};
}

// An explicit UPC-E scan is not an invitation to retry as EAN-8, EAN-13,
// UPC-A, GS1 or ISBN. The existing UI already has an invalid barcode path.
for(const [label,code,format,wrongGtin] of [
  ['valid manufacturer EAN-13 falsely marked UPC-E','4062172406932','UPC_E','4062172406932'],
  ['ordinary UPC-A falsely marked UPC-E','036000291452','UPC-E','036000291452'],
  ['GS1 payload falsely marked UPC-E','(01)04062172406932','UPC_E','04062172406932'],
  ['seven digits (missing check digit)','0614193','UPC_E',''],
  ['non-numeric compressed data','061A1939','UPC-E',''],
  ['invalid number system 2, valid expanded checksum','21234569','UPC_E','212345000069'],
  ['invalid number system 9, valid expanded checksum','91234568','UPC-E','912345000068'],
  ['wrong UPC-E checksum','06141930','UPC_E',''],
]){
  for(const [mode,extra] of [['product',{}],['photo/price extras',{mode:'extras',needImage:true}]]){
    test(label+' — '+mode+' rejects before any provider call',async()=>{
      const r=await request(code,format,extra,wrongGtin);
      assert.equal(r.status,200);
      assert.equal(r.data.found,false);
      assert.equal(r.data.invalid_barcode,true);
      assert.match(r.data.message,/^Invalid UPC-E barcode/);
      assert.equal(r.data.product,undefined);
      assert.equal(r.data.price,undefined);
      assert.equal(r.data.image,undefined);
      assert.deepEqual(r.calls,[]);
    });
  }
}

// Valid examples cover the four expansion cases and both number systems.
for(const [code,gtin,format] of [
  ['06141939','061400000199','UPC_E'],
  ['01234505','012000003455','UPC-E'],
  ['11234520','112200003450','upc_e'],
  ['01234543','012340000053','UPC-E'],
  ['11234579','112345000079','UPC_E'],
]){
  test('valid '+code+' still resolves only the expanded UPC-A in product and extras requests',async()=>{
    const r=await request(code,format,{},gtin);
    assert.equal(r.status,200);
    assert.equal(r.data.found,true);
    assert.equal(r.data.product.name,'Exact fixture '+gtin);
    assert.ok(r.calls.some(u=>u.includes('/product/'+gtin)));
    assert.ok(r.calls.every(u=>!new URL(u).pathname.endsWith('/'+code)&&!new URL(u).pathname.endsWith('/'+code+'.json')));
    const extra=await request(code,format,{mode:'extras',needImage:true},gtin);
    assert.equal(extra.data.code,gtin);
    assert.equal(extra.data.price.amount,2.5);
    assert.equal(extra.data.image.url,'https://images.openfoodfacts.org/fixture.jpg');
    assert.equal(extra.calls.length,2);
  });
}
test('normal EAN-13 manufacturer record remains a zero-provider lookup',async()=>{
  const r=await request('4062172406932','EAN_13');
  assert.equal(r.data.found,true);
  assert.match(r.data.product.name,/OSRAM/);
  assert.deepEqual(r.calls,[]);
});
for(const [code,format] of [['21234569','EAN_8'],['036000291452','UPC_A'],['036000291452','Manual entry']]){
  test('ordinary '+format+' '+code+' remains accepted in its declared format',async()=>{
    const r=await request(code,format,{},code);
    assert.equal(r.data.found,true);
    assert.equal(r.data.product.name,'Exact fixture '+code);
  });
}
