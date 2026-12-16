import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const datasets=[['p5st-her9','fridge freezer'],['q8py-6w3f','dishwasher'],['8t9c-g3tn','freezer'],['5xn2-dv4h','air conditioner'],['gaa3-swy6','air purifier'],['mgiu-hu4z','dehumidifier'],['2te3-nmxp','ceiling fan'],['8dv7-nngq','ventilating fan'],['ifxy-2uty','uninterruptible power supply']];
function candidate(row,id,type){
 const brand=String(row.brand_name??'').trim(),code=String(row.model_number??'').trim(),uid=String(row.pd_id??'');
 if(!/^[A-Za-z0-9][A-Za-z0-9 &.'-]{0,60}$/.test(brand)||!/^\d{5,12}$/.test(uid)||!/^[A-Za-z0-9][A-Za-z0-9._/-]{3,59}$/.test(code)||!/[a-z]/i.test(code)||!/\d/.test(code))return null;
 if(type==='fridge freezer'&&!/refrigerator.freezer/i.test(String(row.product_type??'')+' '+String(row.type??'')+' '+String(row.category??'')))return null;
 if(type==='monitor'&&!/^(?:computer )?monitors?$/i.test(String(row.display_type??'').trim()))return null;
 if(type==='television'&&!/^television(?: \(TV\))?$/i.test(String(row.product_type??'').trim()))return null;
 if(type==='printer'&&!/^printers?$/i.test(String(row.product_type??'').trim()))return null;
 if(/combo|combination|all.in.one|laundry center/i.test(String(row.special_type??'')+' '+String(row.product_type??'')+' '+String(row.type??'')))return null;
 return {id:'epa-'+id+'-'+uid,brand,code,type,source:'https://data.energystar.gov/d/'+id,sourceLicense:'EPA open data',status:'pending_review',market:'US certification listing; regional availability not verified'};
}
if(process.argv.includes('--test')){
 const base={brand_name:'Example',model_number:'AB-123',pd_id:'1234567',display_type:'Computer Monitor'};
 assert(candidate(base,'qbg3-d468','monitor'));assert(candidate({...base,display_type:'Monitor'},'qbg3-d468','monitor'));assert.equal(candidate({...base,model_number:'AB-123*'},'qbg3-d468','monitor'),null);assert.equal(candidate({...base,display_type:'Signage Display'},'qbg3-d468','monitor'),null);assert.equal(candidate({...base,special_type:'Combination all-in-one'},'bghd-e2wd','washing machine'),null);assert(candidate({...base,product_type:'Printers'},'t2v6-g4nf','printer'));assert.equal(candidate({...base,product_type:'Scanners'},'t2v6-g4nf','printer'),null);assert(candidate({...base,product_type:'Television (TV)'},'pd96-rr3d','television'));console.log('Validation passed');
}else{
 const rows=[];
 for(const [id,type] of datasets){
  let offset=0, total=0, valid=0; const pageSize=1000;
  for(;;){
   const url=new URL('https://data.energystar.gov/resource/'+id+'.json');url.searchParams.set('$limit',String(pageSize));url.searchParams.set('$offset',String(offset));url.searchParams.set('$order','pd_id,:id');
   const response=await fetch(url,{headers:{Accept:'application/json','User-Agent':'ObjectDetectiveCatalogue/1.0'},signal:AbortSignal.timeout(25000)});
   if(!response.ok)throw Error('SOURCE_STOP '+id+' HTTP '+response.status);
   const body=await response.json();if(!Array.isArray(body))throw Error('Unexpected dataset response');
   if(offset===0)console.log('SCHEMA '+id+' '+JSON.stringify(Object.keys(body[0]??{}))+' DISPLAY_TYPES '+JSON.stringify([...new Set(body.map(r=>r.display_type).filter(Boolean))]).slice(0,500)+' PRODUCT_TYPES '+JSON.stringify([...new Set(body.map(r=>r.product_type).filter(Boolean))]).slice(0,500)+' TYPE_VALUES '+JSON.stringify([...new Set(body.map(r=>r.type).filter(Boolean))]).slice(0,500)+' CATEGORY_VALUES '+JSON.stringify([...new Set(body.map(r=>r.category).filter(Boolean))]).slice(0,700));
   const filtered=body.map(r=>candidate(r,id,type)).filter(Boolean);rows.push(...filtered);total+=body.length;valid+=filtered.length;
   if(body.length<pageSize)break;offset+=body.length;
   if(offset>100000)throw Error('Unexpected dataset size; review before retry');
  }
  console.log('DATASET '+id+' ROWS='+total+' CANDIDATES='+valid);
 }
 const groups=new Map();for(const r of rows){const k=r.brand.toLowerCase().replace(/[^a-z0-9]/g,'')+'|'+r.code.toLowerCase().replace(/[^a-z0-9]/g,'');const group=groups.get(k)||[];group.push(r);groups.set(k,group);}
 const result=[...groups.values()].filter(g=>g.every(r=>r.type===g[0].type)).map(g=>g[0]);
 if(!result.length)throw Error('No candidates collected');
 await fs.writeFile('epa-candidates.json',JSON.stringify(result,null,2));
 console.log('EPA_UNIQUE_CANDIDATES='+result.length+' DUPLICATE_OR_CONFLICT_ROWS_REMOVED='+(rows.length-result.length));
 for(const row of result)console.log('EPA_CANDIDATE '+JSON.stringify(row));
}
