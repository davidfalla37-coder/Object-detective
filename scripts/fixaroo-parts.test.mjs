import test from 'node:test';
import assert from 'node:assert/strict';
import {searchFixarooParts as search} from '../supabase/functions/_shared/fixaroo-parts.mjs';
const fixture={name:'Example brake pad',brand:'Example',part_number:'ABC-123',oem_numbers:['OEM-123'],category:'brakes',price_from:2499,currency:'GBP',image_url:'https://example.com/image.jpg',fitment:['all vehicles']};
const dep=(response={data:[fixture]})=>({enabled:true,key:'test-only-not-a-real-key',reserveQuota:async()=>true,fetch:async()=>new Response(JSON.stringify(response))});
test('disabled and unconfigured never make network requests',async()=>{
 let calls=0;const fetch=async()=>{calls++;throw Error('unexpected')};
 assert.equal((await search({query:'ABC-123'},{...dep(),enabled:false,fetch})).status,'disabled');
 assert.equal((await search({query:'ABC-123'},{...dep(),key:'',fetch})).status,'not_configured');
 assert.equal((await search({query:'ABC-123'},{...dep(),reserveQuota:undefined,fetch})).status,'not_configured');
 assert.equal(calls,0);
});
test('bounded documented endpoint and server-side header, no fitment/price/image claims',async()=>{
 const d=dep();d.fetch=async(url,opts)=>{const u=new URL(url);assert.equal(u.origin,'https://platform.fixaroo.co');assert.equal(u.pathname,'/v1/parts/search');assert.equal(u.searchParams.get('q'),'ABC-123');assert.equal(u.searchParams.get('per_page'),'10');assert.equal(opts.headers['X-API-Key'],d.key);assert.equal(opts.redirect,'error');return new Response(JSON.stringify({data:[fixture,fixture,{...fixture,part_number:'ABC-1234'}]}))};
 const r=await search({query:'ABC-123',brand:'Example'},d);
 assert.equal(r.status,'ok');assert.equal(r.parts.length,1);assert.equal(r.parts[0].match_level,'code_candidate');assert.equal(r.parts[0].fitment,'unverified');assert.equal(r.parts[0].new_price,null);assert.equal(r.parts[0].image_url,null);assert.ok(!JSON.stringify(r).includes(d.key));
});
test('OEM and keyword candidates are distinct; reject wrong brand and invalid query',async()=>{
 assert.equal((await search({query:'OEM-123',kind:'oem'},dep())).parts[0].match_level,'code_candidate');
 assert.equal((await search({query:'brake pads',kind:'keyword'},dep())).parts[0].match_level,'search_candidate');
 assert.equal((await search({query:'ABC-123',brand:'Other'},dep())).status,'no_match');
 assert.equal((await search({query:'https://example.com?secret=foo'},dep())).status,'invalid_query');
});
test('quota and provider errors fail safely and do not leak response details',async()=>{
 let called=false;const d=dep();d.reserveQuota=async()=>false;d.fetch=async()=>{called=true;throw Error('unexpected')};
 assert.equal((await search({query:'ABC-123'},d)).status,'quota_exhausted');assert.equal(called,false);
 for(const [status,result] of [[401,'unauthorized'],[403,'not_entitled'],[429,'rate_limited'],[500,'unavailable']]){
  assert.equal((await search({query:'ABC-123'},{...dep(),fetch:async()=>new Response('private provider details',{status})})).status,result);
 }
 assert.equal((await search({query:'ABC-123'},dep({wrong:[]}))).status,'invalid_response');
});
