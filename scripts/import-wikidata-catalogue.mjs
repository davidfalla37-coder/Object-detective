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
 // Car-model structured data. Model names are badge leads, never VINs or fitment data.
 const query='SELECT DISTINCT ?item ?itemLabel ?makerLabel WHERE { { SELECT DISTINCT ?item ?maker WHERE { ?item wdt:P31 wd:Q3231690 ; wdt:P176 ?maker . } LIMIT 500 } SERVICE wikibase:label { bd:serviceParam wikibase:language "en" . } }';
 const url=new URL('https://query.wikidata.org/sparql');url.searchParams.set('query',query);url.searchParams.set('format','json');
 const response=await fetch(url,{headers:{'User-Agent':'ObjectDetectiveCatalogue/1.0 (https://github.com/davidfalla37-coder/Object-detective)','Accept':'application/sparql-results+json'},signal:AbortSignal.timeout(45000)});
 if(!response.ok)throw Error('Wikidata HTTP '+response.status);
 const body=await response.json();const bindings=body.results.bindings;const sourceRows=bindings.length;
 const enriched=[];
 for(const row of bindings){
  const name=clean(row.itemLabel?.value),brand=clean(row.makerLabel?.value);
  if(!brand||!name.toLowerCase().startsWith(brand.toLowerCase()+' '))continue;
  const code=name.slice(brand.length+1).trim();
  if(!/^[A-Za-z0-9][A-Za-z0-9 .-]{3,39}$/.test(code)||!/[A-Za-z]/.test(code))continue;
  enriched.push({...row,typeLabel:{value:'car model'},code:{value:code}});
 }
 const records=parseRows(enriched).map(row=>({...row,codeOrigin:'vehicle model label',catalogueDomain:'cars'}));
 if(!records.length)throw Error('No validated car candidates returned');
 await fs.writeFile('wikidata-candidates.json',JSON.stringify(records,null,2));
 console.log('SOURCE_ROWS='+sourceRows+' CANDIDATES='+records.length);
 for(const record of records)console.log('OD_CANDIDATE '+JSON.stringify(record));
}

// Public source acquisition only; candidates are not live catalogue records.
