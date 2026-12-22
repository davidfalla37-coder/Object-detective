import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createReadStream} from 'node:fs';
import {createGunzip} from 'node:zlib';
import {createInterface} from 'node:readline';
const chunks=(a,n)=>Array.from({length:Math.ceil(a.length/n)},(_,i)=>a.slice(i*n,(i+1)*n));
const normal=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const text=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const titleOf=s=>'File:'+String(s).replace(/_/g,' ');
const licenseMap={'CC BY 4.0':'CC-BY-4.0','CC BY-SA 4.0':'CC-BY-SA-4.0','CC0 1.0':'CC0-1.0','Public domain':'public-domain'};
const host=(value,hosts)=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&hosts.includes(u.hostname)?u.href:''}catch{return ''}};
function titleContains(title,code){
 const parts=normal(code).split(' ').filter(Boolean);
 if(!parts.length||parts.join('').length<4)return false;
 const raw=String(title||'').normalize('NFKC').replace(/[\u2010-\u2015\u2212]/g,'-').replace(/\.(?:jpe?g|png|webp)$/i,'');
 for(const hit of raw.matchAll(new RegExp(parts.join('[ ._/-]*'),'gi'))){
   const before=raw.slice(0,hit.index),after=raw.slice(hit.index+hit[0].length);
   if(!/[a-z0-9]$/i.test(before)&&!/[a-z0-9][._/-]+$/i.test(before)&&!/^(?:[a-z0-9]|[._/-]+[a-z0-9]|,[0-9])/i.test(after))return true;
 }
 return false;
}
function claims(entity,property){return (entity?.claims?.[property]||[]).filter(c=>c.rank!=='deprecated'&&c.mainsnak?.snaktype==='value'&&c.mainsnak?.datavalue);}
function photos(entity){const all=claims(entity,'P18'),preferred=all.filter(c=>c.rank==='preferred');return [...new Set((preferred.length?preferred:all).map(c=>c.mainsnak.datavalue.value).filter(v=>typeof v==='string'&&/\.(?:jpg|jpeg|png|webp)$/i.test(v)&&v.length<200&&!/[|\n\r]/.test(v)))].slice(0,2).map(titleOf)}
function reviewImage(row,page,checked){
 const title=String(page?.title||'');
 const meta=page?.imageinfo?.[0];
 if(!meta||!/^image\/(?:jpeg|png|webp)$/.test(meta.mime)||!row.codes.some(code=>titleContains(title,code))||!(' '+normal(title)+' ').includes(' '+normal(row.brand)+' ')||/\b(?:box|packaging|manual|diagram|screenshot|logo|charger|case|replacement|accessory|replica|toy|disassembled|parts|compatible with|fits|replacement for)\b/i.test(title))return null;
 const ext=meta.extmetadata||{},licence=licenseMap[text(ext.LicenseShortName?.value)],credit=text(ext.Artist?.value).slice(0,200);
 if(!licence||!credit||text(ext.Restrictions?.value))return null;
 const url=host(meta.url,['upload.wikimedia.org','thumb.wikimedia.org']);
 if(!url)return null;
 const source='https://commons.wikimedia.org/wiki/'+encodeURIComponent(title.replace(/ /g,'_')).replace(/^File%3A/,'File:');
 const licenceEvidence=licence==='public-domain'?source:host(ext.LicenseUrl?.value,['creativecommons.org']);
 const expected={'CC-BY-4.0':'https://creativecommons.org/licenses/by/4.0','CC-BY-SA-4.0':'https://creativecommons.org/licenses/by-sa/4.0','CC0-1.0':'https://creativecommons.org/publicdomain/zero/1.0'}[licence];
 if(!licenceEvidence||expected&&licenceEvidence.replace(/\/$/,'')!==expected)return null;
 return {url,source,credit,licence,licenceEvidence,checked,match:'candidate-model-photo',requiresHumanReview:true};
}
// Preserve structured claims, including source references. Do not invent values, units or fitment.
function specs(entity){
 const output={};
 for(const property of ['P2048','P2049','P5524','P2067','P2076','P2252','P306','P400','P571','P577','P275','P4080','P2669','P2109','P2120','P2240']){
  const entries=claims(entity,property).filter(c=>Array.isArray(c.references)&&c.references.length).map(c=>({statement:c.id,rank:c.rank,value:c.mainsnak.datavalue.value,qualifiers:c.qualifiers||{},references:c.references}));
  if(entries.length)output[property]=entries;
 }
 return output;
}
async function get(base,params){
 const u=new URL(base);for(const [k,v] of Object.entries({...params,format:'json',maxlag:'5'}))u.searchParams.set(k,v);
 const res=await fetch(u,{headers:{'User-Agent':'ObjectDetectiveCatalogue/1.0 (https://github.com/davidfalla37-coder/Object-detective)','Accept':'application/json'},signal:AbortSignal.timeout(30000)});
 if(!res.ok)throw Error('Source HTTP '+res.status+'; stopped without repeated retries');
 const payload=await res.json();if(payload.error)throw Error('Source API '+payload.error.code+'; stopped');
 return payload;
}
// Official JSON dumps are line-oriented; stream them, retaining only requested entities.
async function snapshotEntities(path,ids){
 const wanted=new Set(ids),entities=Object.create(null);
 const input=createReadStream(path);
 const lines=createInterface({input:path.endsWith('.gz')?input.pipe(createGunzip()):input,crlfDelay:Infinity});
 for await(const line of lines){
  const s=line.trim().replace(/,$/,'');
  if(!s||s==='['||s===']')continue;
  const entity=JSON.parse(s);
  if(wanted.has(entity.id)){entities[entity.id]=entity;wanted.delete(entity.id);}
  if(!wanted.size)break;
 }
 return entities;
}
function arg(name){const i=process.argv.indexOf(name);return i<0?'':process.argv[i+1]||'';}

async function main(){
 const raw=JSON.parse(await fs.readFile(process.argv[2]||'docs/catalogue-enrichment-batch-001.json','utf8'));
 // Initial import and historical repair use the same review pipeline.
 const rows=(Array.isArray(raw)?raw:raw.candidates||[]).map(r=>({...r,id:r.id||(r.qid?'wd-'+r.qid.toLowerCase():'')}));
 if(!Array.isArray(rows)||rows.length>5000||rows.some(r=>!/^wd-q[1-9]\d*$/.test(r.id)||!Array.isArray(r.codes)||!r.codes.length||r.codes.some(c=>typeof c!=='string'||c.length>80)||r.source!=='https://www.wikidata.org/wiki/'+r.id.slice(3).toUpperCase()))throw Error('Invalid input');
 const date=new Date().toISOString().slice(0,10),results=[];
 const snapshot=arg('--snapshot'),commonsSnapshot=arg('--commons-snapshot');
 const offline=process.argv.includes('--offline');
 if(offline&&!snapshot)throw Error('Offline mode requires a local Wikidata snapshot or extract');
 if(offline&&!commonsSnapshot)console.log('OFFLINE: image candidates need separate cached Commons licence evidence; no live API calls');
 const localEntities=snapshot?await snapshotEntities(snapshot,rows.map(r=>r.id.slice(3).toUpperCase())):null;
 const localPages=commonsSnapshot?JSON.parse(await fs.readFile(commonsSnapshot,'utf8')):null;
 if(localPages&&!Array.isArray(localPages))throw Error('Expected array of previously acquired Commons imageinfo pages');
 const save=async stopped=>fs.writeFile('catalogue-enrichment-review.json',JSON.stringify({input:rows.length,processed:results.length,stopped,results},null,2));
 let stopped='';
 for(const batch of chunks(rows,20)){
  try{
   const ids=batch.map(r=>r.id.slice(3).toUpperCase());
   const e=localEntities?{entities:localEntities}:await get('https://www.wikidata.org/w/api.php',{action:'wbgetentities',ids:ids.join('|'),props:'claims'});
   const links=new Map(batch.map(r=>[r.id,photos(e.entities?.[r.id.slice(3).toUpperCase()])]));
   const titles=[...new Set([...links.values()].flat())],pages=new Map();
   if(localPages){for(const item of localPages)if(titles.includes(item.title))pages.set(item.title,item);}
   else if(!offline)for(const ts of chunks(titles,20)){
    const p=await get('https://commons.wikimedia.org/w/api.php',{action:'query',titles:ts.join('|'),prop:'imageinfo',iiprop:'url|mime|extmetadata'});
    for(const item of Object.values(p.query?.pages||{}))pages.set(item.title,item);
   }
   for(const row of batch){
    const entity=e.entities?.[row.id.slice(3).toUpperCase()];
    if(!entity||entity.missing!==undefined)continue;
    const imageCandidates=(links.get(row.id)||[]).map(t=>reviewImage(row,pages.get(t),date)).filter(Boolean);
    results.push({id:row.id,brand:row.brand,name:row.name,type:row.type,codes:row.codes,source:row.source,checked:date,imageCandidates,structuredClaimCandidates:specs(entity),status:'pending_review',missing:['verified physical features','price or reason','fitment or not-applicable','human verification of source and image rights']});
   }
   console.log('BATCH reviewed='+results.length+' photoCandidates='+results.filter(r=>r.imageCandidates.length).length);
   await save('checkpoint');
   if(!offline)await new Promise(resolve=>setTimeout(resolve,1000));
  }catch(e){stopped=String(e.message||e);console.log('SOURCE STOP '+stopped);break;}
 }
 await save(stopped);
 console.log('SUMMARY '+JSON.stringify({input:rows.length,processed:results.length,photoCandidates:results.filter(r=>r.imageCandidates.length).length,specificationCandidates:results.filter(r=>Object.keys(r.structuredClaimCandidates).length).length,stopped}));
 if(!results.length)process.exitCode=1;
}
if(process.argv.includes('--test')){
 const row={brand:'Nikon',codes:['D5000']};
 const base={title:'File:Nikon D5000 body.jpg',imageinfo:[{mime:'image/jpeg',url:'https://upload.wikimedia.org/photo.jpg',extmetadata:{LicenseShortName:{value:'CC BY-SA 4.0'},LicenseUrl:{value:'https://creativecommons.org/licenses/by-sa/4.0/'},Artist:{value:'Photographer'}}}]};
 assert.ok(reviewImage(row,base,'2026-12-17'));
 for(const title of ['File:Nikon D50000.jpg','File:Nikon D5000-EU.jpg','File:Nikon D5000/XYZ.jpg','File:Nikon D5100.jpg','File:Nikon D5000 box.jpg','File:Canon D5000.jpg'])assert.equal(reviewImage(row,{...base,title},'2026-12-17'),null);
 assert.equal(reviewImage(row,{...base,imageinfo:[{...base.imageinfo[0],extmetadata:{...base.imageinfo[0].extmetadata,Restrictions:{value:'Restricted'}}}]},'2026-12-17'),null);
 assert.equal(reviewImage(row,{...base,imageinfo:[{...base.imageinfo[0],url:'https://example.com/photo.jpg'}]},'2026-12-17'),null);
 assert.deepEqual(specs({claims:{P2067:[{mainsnak:{snaktype:'value',datavalue:{value:100}}}]}}),{});
 assert.equal(photos({claims:{P18:[{rank:'deprecated',mainsnak:{snaktype:'value',datavalue:{value:'Old.jpg'}}}]}}).length,0);
 console.log('Enrichment source and review safeguards passed');
}else await main();
