import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

// CC0 structured Wikidata only. P13802 is the manufacturer part-number property.
// Neither model labels nor generic catalogue codes are treated as part numbers.
const types=[
 ['spark plug',/\bspark plugs?\b/i],['glow plug',/\bglow plugs?\b/i],
 ['alternator',/\balternators?\b/i],['starter motor',/\bstarter motors?\b/i],
 ['fuel injector',/\bfuel injectors?\b/i],['fuel pump',/\bfuel pumps?\b/i],
 ['brake disc',/\bbrake (?:discs?|rotors?)\b/i],['brake pad',/\bbrake pads?\b/i],
 ['brake caliper',/\bbrake calipers?\b/i],['wheel hub bearing',/\bwheel hub bearings?\b/i],
 ['oil filter',/\boil filters?\b/i],['air filter',/\bair filters?\b/i],
 ['fuel filter',/\bfuel filters?\b/i],['ABS wheel speed sensor',/\b(?:ABS|wheel speed) sensors?\b/i],
 ['oxygen sensor',/\b(?:oxygen|lambda) sensors?\b/i],['ignition coil',/\bignition coils?\b/i],
 ['steering rack',/\bsteering racks?\b/i],['shock absorber',/\bshock absorbers?\b/i],
 ['water pump',/\bwater pumps?\b/i],['turbocharger',/\bturbochargers?\b/i],
 ['motorcycle sprocket',/\bmotorcycle sprockets?\b/i],['motorcycle chain',/\bmotorcycle chains?\b/i],
 ['automotive relay',/\bautomotive relays?\b/i],['wiper blade',/\bwiper blades?\b/i]
];
const val=(b,k)=>typeof b[k]?.value==='string'?b[k].value.trim():'';
const qid=s=>s.match(/^https?:\/\/www\.wikidata\.org\/entity\/(Q[1-9]\d*)$/)?.[1];
const validLabel=s=>s.length>0&&s.length<=180&&!/^Q\d+$/.test(s)&&!/[\u0000-\u001f\u007f]/.test(s);
const key=s=>s.toUpperCase().replace(/[^A-Z0-9]/g,'');
export function parseAutomotive(bindings){
 const grouped=new Map();
 for(const b of bindings){
  const q=qid(val(b,'item')),makerQ=qid(val(b,'maker')),brand=val(b,'makerLabel'),name=val(b,'itemLabel'),typeLabel=val(b,'typeLabel'),code=val(b,'code');
  if(!q||!makerQ||![brand,name,typeLabel].every(validLabel)||!/^[-A-Za-z0-9][A-Za-z0-9 ._/-]{2,79}$/.test(code)||key(code).length<4||!/\d/.test(code))continue;
  const matches=types.filter(([,re])=>re.test(typeLabel));
  if(matches.length!==1)continue;
  const type=matches[0][0],id=JSON.stringify([q,makerQ,type]);
  const r=grouped.get(id)||{qid:q,makerQ,brand,name,type,codes:[],source:'https://www.wikidata.org/wiki/'+q,license:'CC0-1.0',codeOrigin:'P13802',status:'pending_review',sourcePolicy:'external-ocr-only',imageRights:'link-only',fitment:'unconfirmed'};
  if(!r.codes.includes(code))r.codes.push(code);grouped.set(id,r);
 }
 const rows=[...grouped.values()],owners=new Map();
 for(const r of rows)for(const c of r.codes){const k=r.makerQ+':'+key(c);const set=owners.get(k)||new Set();set.add(r.qid);owners.set(k,set);}
 return rows.filter(r=>r.codes.length<=20&&r.codes.every(c=>owners.get(r.makerQ+':'+key(c)).size===1));
}
export const query='SELECT DISTINCT ?item ?maker ?itemLabel ?makerLabel ?typeLabel ?code WHERE { { SELECT DISTINCT ?item ?maker ?type ?code WHERE { ?item wdt:P13802 ?code; wdt:P176 ?maker; wdt:P31 ?type. } LIMIT 5000 } SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }';
async function main(){
 const u=new URL('https://query.wikidata.org/sparql');u.searchParams.set('query',query);u.searchParams.set('format','json');
 const response=await fetch(u,{headers:{'User-Agent':'ObjectDetectiveCatalogue/1.0 (https://github.com/davidfalla37-coder/Object-detective)','Accept':'application/sparql-results+json'},signal:AbortSignal.timeout(40000)});
 if(!response.ok)throw Error('Wikidata HTTP '+response.status);
 const body=await response.json();if(!Array.isArray(body.results?.bindings))throw Error('Unexpected source response');
 const rows=parseAutomotive(body.results.bindings);
 await writeFile('automotive-cc0-review.json',JSON.stringify({source:'Wikidata CC0 P13802',sourceRows:body.results.bindings.length,candidates:rows},null,2));
 console.log('SOURCE_ROWS='+body.results.bindings.length+' CANDIDATES='+rows.length);
 for(const row of rows)console.log('OD_AUTOMOTIVE_CANDIDATE '+JSON.stringify(row));
}
function test(){
 const v=value=>({value});const base={item:v('http://www.wikidata.org/entity/Q123'),maker:v('http://www.wikidata.org/entity/Q456'),makerLabel:v('Example Maker'),itemLabel:v('Example Filter'),typeLabel:v('oil filter'),code:v('00123-A')};
 assert.equal(parseAutomotive([base,base]).length,1);
 assert.deepEqual(parseAutomotive([base])[0].codes,['00123-A']);
 assert.equal(parseAutomotive([base,{...base,item:v('http://www.wikidata.org/entity/Q124'),code:v('00123A')}]).length,0);
 assert.equal(parseAutomotive([{...base,typeLabel:v('car model')}]).length,0);
 assert.equal(parseAutomotive([{...base,code:v('Unknown')}]).length,0);
 assert.equal(parseAutomotive([{...base,maker:v('http://example.com/Q456')}]).length,0);
 assert.equal(parseAutomotive([base])[0].fitment,'unconfirmed');
 console.log('7 automotive import checks passed');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){if(process.argv.includes('--test'))test();else await main();}
