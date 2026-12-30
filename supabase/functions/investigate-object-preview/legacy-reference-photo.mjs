// Compatibility route for old clients only. New app versions use the shared
// client-side reference engine. Never embed a fuzzy match or unlicensed photo.
const clean=v=>String(v||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const words=v=>String(v||'').normalize('NFKC').toLowerCase().match(/[a-z0-9]+/g)||[];
function completeCode(text,id){
 const chunks=String(id||'').normalize('NFKC').toLowerCase().match(/[a-z]+|[0-9]+/g)||[];if(!chunks.length)return false;
 const raw=String(text||'').normalize('NFKC').replace(/[\u2010-\u2015\u2212]/g,'-').replace(/\.(?:jpe?g|png|webp)$/i,'');
 for(const m of raw.matchAll(new RegExp(chunks.join('[ ._/-]*'),'gi'))){
  const before=raw.slice(0,m.index),after=raw.slice(m.index+m[0].length);
  if(!/[a-z0-9]$/i.test(before)&&!/[a-z0-9][._/-]+$/i.test(before)&&!/^(?:[a-z0-9]|[._/-]+[a-z0-9]|,[0-9])/i.test(after))return true;
 }
 return false;
}
// A host product code can also appear in an accessory's filename. Reject an
// accessory as a photograph of the host, not an investigation of the accessory itself.
function refHostAccessoryCompatible(object,title){
  const primary=value=>String(value||'').normalize('NFKC').replace(/^File:/i,'').replace(/[_\u2010-\u2015-]/g,' ').split(/\b(?:with|including|alongside|and its)\b/i)[0];
  const target=primary(object),subject=primary(title);
  const lensAccessory=/\b(?:lens\s+(?:(?:front|rear)\s+)?(?:caps?|covers?|hoods?|filters?)|(?:front|rear)\s+(?:lens\s+)?caps?)\b/i;
  const printerAccessory=/\b(?:(?:ink|toner|printer|printing)\s+cartridges?|(?:ink|toner)\s+(?:bottles?|refills?)|printheads?|drum\s+units?)\b/i;
  if(/\blens\b/i.test(target)&&!lensAccessory.test(target)&&lensAccessory.test(subject))return false;
  if(/\bprinter\b/i.test(target)&&!printerAccessory.test(target)&&printerAccessory.test(subject))return false;
  return true;
}
export function legacyReferenceCandidate(query,page){
 if(!refHostAccessoryCompatible(query,page?.title))return null;
 const q=String(query||'').normalize('NFKC'),tokens=q.toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*/g)||[];
 const ids=tokens.filter(x=>x.length>=4&&/[a-z]/.test(x)&&/\d/.test(x));
 const anchors=tokens.filter(x=>/^[a-z]{3,}$/.test(x)&&!/^(?:unknown|model|product|photo|image|the|and|for|with|used|new)$/.test(x));
 const title=String(page?.title||'').replace(/^File:/i,''),info=page?.imageinfo?.[0],m=info?.extmetadata;
 if(!ids.length||!anchors.length||!info||!/^image\/(?:jpeg|png|webp)$/.test(info.mime||'')||!/\.(?:jpe?g|png|webp)$/i.test(title)||clean(m?.Restrictions?.value))return null;
 const tw=words(title);
 if(!ids.some(id=>completeCode(title,id))||!tw.includes(anchors[0]))return null;
 if(/\b(?:compatible with|fits|for use with|replacement for|spare parts|for parts)\b/i.test(title))return null;
 const accessory=/\b(?:charging case|charging dock|watch strap|phone case|replacement battery)\b/i;
 if(accessory.test(title)&&!accessory.test(q))return null;
 const license=clean(m?.LicenseShortName?.value),artist=clean(m?.Artist?.value).slice(0,200);
 const match=license.match(/^CC BY(-SA)? (2\.0|2\.5|3\.0|4\.0)$/i);
 const licenseUrl=match?'https://creativecommons.org/licenses/by'+(match[1]?'-sa':'')+'/'+match[2]+'/':/^CC0(?: 1\.0)?$/i.test(license)?'https://creativecommons.org/publicdomain/zero/1.0/':/^Public domain$/i.test(license)?'https://creativecommons.org/publicdomain/mark/1.0/':'';
 if(!licenseUrl||!artist)return null;
 try{
   const url=new URL(info.thumburl||info.url),original=new URL(info.url||info.thumburl);
   if([url,original].some(u=>u.protocol!=='https:'||u.hostname!=='upload.wikimedia.org'||u.username||u.password||u.port))return null;
   return {imageUrl:url.href,originalUrl:original.href,sourceUrl:'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(title.replace(/ /g,'_')),title:'Catalogue comparison (check the exact item): '+title,credit:artist+' — '+license+' · Wikimedia Commons',licenseUrl};
 }catch{return null;}
}
