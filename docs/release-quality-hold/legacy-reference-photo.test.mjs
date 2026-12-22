import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import path from 'node:path';
const dir=path.join(process.env.OD_IDENTITY_SERVICES,'service-0');
const {legacyReferenceCandidate:f}=await import(pathToFileURL(path.join(dir,'legacy-reference-photo.mjs')).href);
const q='Samsung SM-R630 wireless earbuds';
const page=(title,opts={})=>({title:'File:'+title+'.jpg',imageinfo:[{url:'https://upload.wikimedia.org/original.jpg',thumburl:'https://upload.wikimedia.org/thumb.jpg',mime:'image/jpeg',extmetadata:{Artist:{value:'Fixture creator'},LicenseShortName:{value:'CC BY-SA 4.0'},...opts}}]});
test('legacy photo needs manufacturer, complete model, reusable licence, photograph MIME and original source',()=>{
 assert.match(f(q,page('Samsung SM-R630 wireless earbuds')).title,/Catalogue comparison/);
 for(const t of ['Brand SM-R630 wireless earbuds','Samsung SM-R6300 wireless earbuds','Samsung SM-R630-EU wireless earbuds','Samsung SM-R630 charging case','Samsung replacement for SM-R630'])assert.equal(f(q,page(t)),null,t);
 assert.equal(f(q,page('Samsung SM-R630 wireless earbuds',{LicenseShortName:{value:'All rights reserved'}})),null);
 assert.equal(f(q,page('Samsung SM-R630 wireless earbuds',{Restrictions:{value:'Non-commercial use only'}})),null);
 const wrong=page('Samsung SM-R630 wireless earbuds');wrong.imageinfo[0].mime='image/svg+xml';assert.equal(f(q,wrong),null);
 const malicious=page('Samsung SM-R630 wireless earbuds');malicious.imageinfo[0].url='https://user@upload.wikimedia.org/original.jpg';assert.equal(f(q,malicious),null);
});
let handler,calls=0,fixture=page('Samsung SM-R630 wireless earbuds');
globalThis.Deno={env:{get:k=>k==='OPENAI_API_KEY'?'mock-only':undefined},serve:fn=>handler=fn};
globalThis.fetch=async input=>{calls++;assert.equal(new URL(input).hostname,'commons.wikimedia.org');return Response.json({query:{pages:{1:fixture}}})};
await import(pathToFileURL(path.join(dir,'index.ts')).href);
test('legacy endpoint performs one metadata call, never AI; bad candidate returns no photo',async()=>{
 const doRequest=async()=>{const r=await handler(new Request('https://fixture.test/',{method:'POST',body:JSON.stringify({mode:'reference-search',query:q})}));assert.equal(r.status,200);return r.json()};
 assert.ok((await doRequest()).imageUrl);fixture=page('Samsung SM-R6300 wireless earbuds');assert.deepEqual(await doRequest(),{});assert.equal(calls,2);
});
