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
 // Batch acquisition of existing supported classes; no image copying or paid APIs.
 const classes=[['Q136260412','computer monitor model'],['Q109796918','television model'],['Q128493564','printer model'],['Q127604357','earbuds model']];
 const merged=new Map();let sourceRows=0;
 for(const [qid,type] of classes){
  const query='SELECT DISTINCT ?item ?itemLabel ?makerLabel ?code WHERE { { SELECT DISTINCT ?item ?maker ?code WHERE { ?item wdt:P31 wd:'+qid+'; wdt:P176 ?maker . OPTIONAL { ?item wdt:P13351 ?code } } LIMIT 1500 } SERVICE wikibase:label { bd:serviceParam wikibase:language "en" . } }';
  const url=new URL('https://query.wikidata.org/sparql');url.searchParams.set('query',query);url.searchParams.set('format','json');
  const response=await fetch(url,{headers:{'User-Agent':'ObjectDetectiveCatalogue/1.0 (https://github.com/davidfalla37-coder/Object-detective)','Accept':'application/sparql-results+json'},signal:AbortSignal.timeout(20000)});
  if(!response.ok){console.log('SOURCE STOP '+qid+' HTTP '+response.status);break;}
  const body=await response.json();const bindings=body.results.bindings;sourceRows+=bindings.length;
  const enriched=[];
  for(const row of bindings){
   const name=clean(row.itemLabel?.value),brand=clean(row.makerLabel?.value);
   const canonical=({'Samsung Electronics':'Samsung','Sony Group':'Sony','Sony Mobile Communications':'Sony','Apple Inc.':'Apple','HP Inc.':'HP','Hewlett-Packard':'HP','Canon Inc.':'Canon','Nikon Corporation':'Nikon','Panasonic Corporation':'Panasonic','Lenovo Group':'Lenovo','ASUSTeK Computer':'ASUS','Dell Technologies':'Dell','Fujifilm Holdings':'Fujifilm','Olympus Corporation':'Olympus','Sigma Corporation':'Sigma','Tamron Co., Ltd.':'Tamron','Sony Interactive Entertainment':'Sony','Microsoft Corporation':'Microsoft','Nintendo Co., Ltd.':'Nintendo'})[brand]||brand;
   let code=clean(row.code?.value),origin='model number';
   if(!code&&canonical&&name.toLowerCase().startsWith(canonical.toLowerCase()+' ')){code=name.slice(canonical.length+1).trim();origin='model label';}
   if(!/^[A-Za-z0-9][A-Za-z0-9 ._/-]{3,79}$/.test(code)||!/[A-Za-z]/.test(code)||!/\d/.test(code))continue;
   enriched.push({...row,makerLabel:{value:canonical},typeLabel:{value:type},code:{value:code},origin});
  }
  for(const row of parseRows(enriched)){
   const k=JSON.stringify([row.qid,row.brand,row.type]);const previous=merged.get(k);
   const origins=enriched.filter(x=>x.item.value.endsWith('/'+row.qid)&&x.makerLabel.value===row.brand).map(x=>x.origin);
   // Conservative policy for mixed sources.
   row.codeOrigin=origins.includes('model label')?'model label':'model number';row.catalogueDomain='electronics-bulk-6';
   if(previous){previous.codes=[...new Set([...previous.codes,...row.codes])];if(row.codeOrigin==='model label')previous.codeOrigin='model label';}else merged.set(k,row);
  }
  console.log('CLASS '+qid+' ROWS='+bindings.length);await new Promise(resolve=>setTimeout(resolve,1000));
 }
 const records=[...merged.values()];
 if(!records.length)throw Error('No validated candidates returned');
 await fs.writeFile('wikidata-candidates.json',JSON.stringify(records,null,2));
 console.log('SOURCE_ROWS='+sourceRows+' CANDIDATES='+records.length);
 for(const record of records)console.log('OD_CANDIDATE '+JSON.stringify(record));
}

// Public source acquisition only; candidates are not live catalogue records.
