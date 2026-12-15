import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const clean=s=>typeof s==='string'&&s.length<=180&&!/[\u0000-\u001f\u007f]/.test(s)?s.trim():'';
export function parseRows(bindings){
 const records=new Map();
 for(const b of bindings){
  const q=b.item?.value?.match(/^http:\/\/www\.wikidata\.org\/entity\/(Q[1-9]\d*)$/)?.[1], brand=clean(b.makerLabel?.value),name=clean(b.itemLabel?.value),type=clean(b.typeLabel?.value),code=clean(b.code?.value);
  if(!q||!brand||!name||!type||!code||/^Q\d+$/.test(brand)||/^Q\d+$/.test(name)||/^Q\d+$/.test(type)||code.length>80||!/^[a-z0-9][a-z0-9 ._/-]{2,79}$/i.test(code))continue;
  const key=JSON.stringify([q,brand,name,type]);const row=records.get(key)||{qid:q,brand,name,type,codes:[],source:'https://www.wikidata.org/wiki/'+q,license:'CC0-1.0',status:'pending_review',imageRights:'link-only'};
  if(!row.codes.includes(code))row.codes.push(code);records.set(key,row);
 }
 return [...records.values()];
}
if(process.argv.includes('--test')){
 const v=x=>({value:x});
 const sample={item:v('http://www.wikidata.org/entity/Q123'),makerLabel:v('Maker'),itemLabel:v('Product A'),typeLabel:v('camera'),code:v('AB-123')};
 const result=parseRows([sample,sample,{...sample,code:v('AB-124')},{...sample,makerLabel:v('Q123')},{...sample,item:v('https://untrusted.example/Q2')}]);
 assert.equal(result.length,1);assert.deepEqual(result[0].codes,['AB-123','AB-124']);assert.equal(result[0].status,'pending_review');console.log('Import validation passed.');
}else{
 // Three small, sequential pages with no retry loop. Stop at the first failed request.
 const merged=new Map();let sourceRows=0;
 for(const offset of [400,500,600]){
  const query='SELECT DISTINCT ?item ?itemLabel ?makerLabel ?code ?typeLabel WHERE { { SELECT DISTINCT ?item ?maker ?code ?type WHERE { ?item wdt:P13351 ?code ; wdt:P176 ?maker ; wdt:P31 ?type . } ORDER BY ?item ?maker ?code ?type LIMIT 100 OFFSET '+offset+' } SERVICE wikibase:label { bd:serviceParam wikibase:language "en" . } }';
  const url=new URL('https://query.wikidata.org/sparql');url.searchParams.set('query',query);url.searchParams.set('format','json');
  const response=await fetch(url,{headers:{'User-Agent':'ObjectDetectiveCatalogue/1.0 (https://github.com/davidfalla37-coder/Object-detective)','Accept':'application/sparql-results+json'},signal:AbortSignal.timeout(30000)});
  if(!response.ok){console.log('Source stopped at offset '+offset+' HTTP '+response.status);break;}
  const body=await response.json();const bindings=body.results.bindings;sourceRows+=bindings.length;
  for(const row of parseRows(bindings)){
   const k=JSON.stringify([row.qid,row.brand,row.name,row.type]);const prior=merged.get(k);
   if(prior)prior.codes=[...new Set([...prior.codes,...row.codes])];else merged.set(k,row);
  }
  console.log('PAGE '+offset+' ROWS='+bindings.length);
  if(!bindings.length)break;
  await new Promise(resolve=>setTimeout(resolve,1000));
 }
 const records=[...merged.values()];
 if(!records.length)throw Error('No validated candidates returned');
 await fs.writeFile('wikidata-candidates.json',JSON.stringify(records,null,2));
 console.log('SOURCE_ROWS='+sourceRows+' CANDIDATES='+records.length);
 for(const record of records)console.log('OD_CANDIDATE '+JSON.stringify(record));
}

// Public source acquisition only; candidates are not live catalogue records.
