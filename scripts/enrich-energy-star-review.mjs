import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const allowed=new Set(['8t9c-g3tn','bghd-e2wd','p5st-her9','pd96-rr3d','qbg3-d468','t2v6-g4nf','t9u7-4d2j']);
const id=r=>String(r.pd_id??'').trim();
function pick(dataset,targets,rows){
 const wanted=new Set(targets),seen=new Map(),conflicts=new Set();
 for(const row of rows){
  const key=id(row);
  if(!wanted.has(key)||!row.brand_name||!row.model_number||!/^\d+$/.test(key))continue;
  const specs=Object.fromEntries(Object.entries(row).filter(([k,v])=>/^(?:screen|display|resolution|annual_energy|energy_use|capacity|volume|water|width|height|depth|weight|size|type|technology|power|voltage|refrigerant|rated|ice_maker|defrost|printing|print_speed|number_of|washing|drying|product_type)/i.test(k)&&typeof v==='string'&&v.length<500&&v.trim()));
  const record={id:'epa-'+dataset+'-'+key,brand:row.brand_name,model:row.model_number,source:'https://data.energystar.gov/d/'+dataset,sourceRowId:key,specificationCandidates:specs,barcodeCandidates:String(row.upc||row.upc_code||'').split(/[,;|]/).map(x=>x.trim()).filter(x=>/^\d{8,14}$/.test(x)),status:'pending_review',imageStatus:'not-supplied'};
  if(seen.has(key)&&JSON.stringify(seen.get(key))!==JSON.stringify(record))conflicts.add(key);
  seen.set(key,record);
 }
 return [...seen].filter(([k])=>!conflicts.has(k)).map(([,v])=>v);
}
if(process.argv.includes('--test')){
 const row={pd_id:'12345',brand_name:'Brand',model_number:'M100',annual_energy_use:'100',upc:'012345678905',marketing:'not collected'};
 assert.equal(pick('qbg3-d468',['12345'],[row,row]).length,1);
 assert.equal(pick('qbg3-d468',['12345'],[row,{...row,model_number:'M200'}]).length,0);
 assert.deepEqual(pick('qbg3-d468',['12345'],[row])[0].specificationCandidates,{annual_energy_use:'100'});
 assert.equal(pick('qbg3-d468',['00000'],[row]).length,0);
 console.log('Source ID, deduplication and technical-field checks passed');
}else{
 const targets=JSON.parse(await fs.readFile('docs/energy-star-enrichment-targets.json','utf8'));
 const results=[],failures=[];
 for(const group of targets){
  if(!allowed.has(group.dataset)||!Array.isArray(group.ids)||group.ids.some(x=>!/^\d{5,12}$/.test(x)))throw Error('Invalid source targets');
  try{
   // Fetch only known source IDs, in bounded queries to the official public data API.
   let found=[];
   for(let i=0;i<group.ids.length;i+=100){
    const ids=group.ids.slice(i,i+100);
    const url=new URL('https://data.energystar.gov/resource/'+group.dataset+'.json');
    url.searchParams.set('$where','pd_id in ('+ids.join(',')+')');
    url.searchParams.set('$limit','1000');
    const response=await fetch(url,{headers:{'Accept':'application/json'},signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Error('HTTP '+response.status);
    const rows=await response.json();
    if(!Array.isArray(rows)||rows.length>=1000)throw Error('Unexpected or truncated source results');
    found.push(...rows);
    await new Promise(r=>setTimeout(r,500));
   }
   const records=pick(group.dataset,group.ids,found);
   results.push(...records);
   console.log('DATASET '+group.dataset+' targets='+group.ids.length+' matched='+records.length+' specs='+records.filter(x=>Object.keys(x.specificationCandidates).length).length);
  }catch(error){failures.push({dataset:group.dataset,error:String(error.message)});console.log('SOURCE STOP '+group.dataset+' '+error.message);if(/HTTP (429|503)/.test(error.message))break;}
  await fs.writeFile('energy-star-enrichment-review.json',JSON.stringify({results,failures},null,2));
 }
 await fs.writeFile('energy-star-enrichment-review.json',JSON.stringify({results,failures},null,2));
 console.log('SUMMARY matched='+results.length+' technicalCandidates='+results.filter(x=>Object.keys(x.specificationCandidates).length).length+' failures='+failures.length);
 if(!results.length)process.exitCode=1;
}
