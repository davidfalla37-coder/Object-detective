import fs from 'node:fs/promises';
const ids=JSON.parse(await fs.readFile('catalogues/reference-image-qids-20261216.json','utf8'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const chunks=(a,n)=>Array.from({length:Math.ceil(a.length/n)},(_,i)=>a.slice(i*n,(i+1)*n));
const clean=v=>String(v??'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const ua='ObjectDetectiveReferenceAudit/1.0 (https://github.com/davidfalla37-coder/Object-detective)';
const out={checkedAt:new Date().toISOString(),inputCount:ids.length,items:{},stopReason:null};
const save=async()=>fs.writeFile('reference-image-audit.json',JSON.stringify(out,null,2));
async function api(host,params){
  const url=new URL('https://'+host+'/w/api.php');url.search=new URLSearchParams({...params,format:'json',maxlag:'5'}).toString();
  for(let attempt=0;attempt<3;attempt++){
    const r=await fetch(url,{headers:{'User-Agent':ua,Accept:'application/json'},signal:AbortSignal.timeout(30000)});
    const j=r.ok?await r.json():null;
    if(r.ok&&!j.error)return j;
    const transient=r.status===429||r.status===503||j?.error?.code==='maxlag';
    const reason=r.ok?j.error.code:'HTTP '+r.status;
    if(!transient||attempt===2)throw Error(host+' '+reason);
    const retry=r.headers.get('Retry-After');
    const supplied=retry&&(/^\d+$/.test(retry)?Number(retry)*1000:Date.parse(retry)-Date.now());
    const delay=Math.max(15000*(attempt+1),Number.isFinite(supplied)?supplied:0);
    if(delay>120000)throw Error(host+' '+reason+'; retry later');
    console.log('Provider busy; respecting retry interval '+delay+'ms');
    await sleep(delay);
  }
}
function media(s){try{const u=new URL(s);return u.protocol==='https:'&&u.hostname==='upload.wikimedia.org'&&!u.username&&!u.password&&!u.port?u.href:''}catch{return ''}}
try{
  for(const batch of chunks(ids,40)){
    const j=await api('www.wikidata.org',{action:'wbgetentities',ids:batch.join('|'),props:'claims|labels',languages:'en',redirects:'yes'});
    const files=new Map();
    for(const id of batch){
      const entity=j.entities?.[id];
      if(!entity||entity.missing!==undefined){out.items[id]={status:'entity_unavailable'};continue;}
      const claims=(entity.claims?.P18??[]).filter(c=>c.rank!=='deprecated');
      const preferred=claims.filter(c=>c.rank==='preferred');
      const names=[...new Set((preferred.length?preferred:claims).map(c=>c.mainsnak?.datavalue?.value).filter(x=>typeof x==='string'&&/\.(jpe?g|png|webp)$/i.test(x)&&x.length<240))];
      out.items[id]={label:entity.labels?.en?.value??'',status:names.length?'image_metadata_pending':'no_p18_raster_candidate',candidates:[]};
      for(const name of names.slice(0,3)){const title='File:'+name.replace(/_/g,' ');if(!files.has(title))files.set(title,[]);files.get(title).push(id);}
    }
    await sleep(1100);
    for(const titles of chunks([...files.keys()],20)){
      const j=await api('commons.wikimedia.org',{action:'query',titles:titles.join('|'),prop:'imageinfo',iiprop:'url|extmetadata|mime',iiurlwidth:'640'});
      const normal=new Map((j.query?.normalized??[]).map(x=>[x.from,x.to]));
      for(const page of Object.values(j.query?.pages??{})){
        const names=titles.filter(t=>(normal.get(t)||t)===page.title);
        const info=page.imageinfo?.[0], m=info?.extmetadata??{};
        const licence=clean(m.LicenseShortName?.value),artist=clean(m.Artist?.value),credit=clean(m.Attribution?.value)||artist;
        const imageUrl=media(info?.thumburl)||media(info?.url),originalUrl=media(info?.url);
        const allowed=/^(CC BY(?:-SA)? [1-4]\.0(?: [A-Z]{2})?|CC0(?: 1\.0)?|Public domain)$/i.test(licence);
        const restrictions=clean(m.Restrictions?.value), sourceUrl='https://commons.wikimedia.org/wiki/'+encodeURIComponent(page.title.replace(/ /g,'_'));
        if(!imageUrl||!credit||!artist||!allowed||restrictions||!/^image\/(?:jpeg|png|webp)$/.test(info?.mime??''))continue;
        for(const name of names)for(const id of files.get(name)??[]){
          out.items[id].candidates.push({title:page.title,imageUrl,originalUrl,sourceUrl,licence,licenceUrl:clean(m.LicenseUrl?.value),artist,credit,description:clean(m.ImageDescription?.value).slice(0,350),review:'pending_visual_and_rights_review'});
        }
      }
      await sleep(1100);
    }
    for(const id of batch){const row=out.items[id];if(row.status==='image_metadata_pending')row.status=row.candidates.length?'licence_metadata_candidate':'no_eligible_metadata_candidate';}
    await save();
    console.log('Checked '+Object.keys(out.items).length+'/'+ids.length);
  }
}catch(e){out.stopReason=String(e.message||e);console.log('Stopped safely: '+out.stopReason);}
await save();
const counts={};for(const row of Object.values(out.items))counts[row.status]=(counts[row.status]||0)+1;
counts.not_checked=ids.length-Object.keys(out.items).length;
console.log('REFERENCE_AUDIT_SUMMARY '+JSON.stringify({counts,stopReason:out.stopReason}));
