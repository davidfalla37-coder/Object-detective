import assert from 'node:assert/strict';
import {originalPhotoEvidence} from './original-photo-evidence.mjs';
import {formatExtractedEvidence} from './identity-ocr.mjs';
import {lookupCatalogue} from './product-catalogue.mjs';
const sample={object:'Samsung wireless earbuds',brand:'Samsung',model:'Unknown',model_number:'Unknown'};
const photoRows=(count,values={})=>Array.from({length:Math.ceil(count/3)},(_,photoIndex)=>({photoIndex,text:Array.from({length:3},(_,j)=>3*photoIndex+j+1).filter(n=>n<=count).map(n=>'Photo '+n+': '+(values[n]||'label')).join('\n')}));
for(let n=6;n<=15;n++){
 const grouped=photoRows(n,{1:'Samsung',2:'SM-R630'});
 const split=originalPhotoEvidence(grouped,n,grouped.length);
 assert.equal(split.length,n);
 assert.equal(lookupCatalogue(sample,split),null);
 const same=originalPhotoEvidence(photoRows(n,{[n]:'Samsung SM-R630'}),n,grouped.length);
 assert.equal(lookupCatalogue(sample,same)?.id,'samsung-buds3-pro');
 assert.equal(JSON.parse(formatExtractedEvidence(same,15)).at(-1).photo,n);
}
assert.deepEqual(originalPhotoEvidence([{photoIndex:0,text:'Photo 1: Samsung\nPhoto 1: SM-R630'},{photoIndex:1,text:''}],6,2),[]);
assert.deepEqual(originalPhotoEvidence([{photoIndex:0,text:'Photo 4: Samsung'},{photoIndex:1,text:''}],6,2),[]);
const single=[{photoIndex:0,text:'Samsung SM-R630'}];
assert.equal(originalPhotoEvidence(single,1,1),single);
console.log('legacy merged false match',lookupCatalogue(sample,photoRows(6,{1:'Samsung',2:'SM-R630'}))?.id);
let handler,requests=0;
globalThis.Deno={env:{get:k=>k==='OPENAI_API_KEY'?'mock':undefined},serve:f=>{handler=f}};
globalThis.fetch=async(url,options)=>{
 requests++;
 assert.equal(url,'https://api.openai.com/v1/responses');
 assert(JSON.stringify(JSON.parse(options.body).input).includes('SM-R630'));
 return Response.json({output_text:JSON.stringify(sample)});
};
await import('./index.ts');
const request=(rows)=>new Request('https://example.invalid/',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({photoCount:15,images:Array(5).fill('data:image/jpeg;base64,AA=='),extractedEvidence:rows})});
for(const [labels,expected] of [[{1:'Samsung',2:'SM-R630'},undefined],[{15:'Samsung SM-R630'},'samsung-buds3-pro']]){
 const response=await handler(request(photoRows(15,labels)));
 const data=await response.json();
 assert.equal(response.status,200,JSON.stringify(data).slice(0,130));
 assert.equal(data.catalogue_match?.id,expected);
}
assert.equal(requests,2);
console.log('grouped evidence and simulated request tests passed');