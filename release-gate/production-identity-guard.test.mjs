import {pathToFileURL} from 'node:url';
import path from 'node:path';
const services=process.argv.slice(2);
if(!services.length)throw Error('Usage: node production-identity-guard.test.mjs <service-directory> [...]');
let failures=0;
const base={object:'Samsung Galaxy Buds SM-R630',brand:'Samsung',manufacturer:'Samsung',model:'Galaxy Buds',model_number:'SM-R630',confidence:.94,exact_match_confidence:.96,exact_match_status:'exact',value_estimate:'£90',compatibility:'Compatible with Samsung charging case',compatible_vehicles:'vehicle',part_number:'SM-R630',variant:'SM-R630'};
const cases=[
 ['exact with matching label',base,{brand:'Samsung',code:'SM-R630',explicit:true},[{photoIndex:0,text:'Samsung Model SM-R630'}],r=>r.exact_match_status==='exact'],
 ['no OCR must not claim exact',base,null,[],r=>r.exact_match_status!=='exact'],
 ['mixed items must clear model and price',{...base,warning:'Mixed photographs of different objects'},null,[],r=>r.model_number==='Unknown'&&r.value_estimate==='Unknown (GBP)'&&r.exact_match_status==='not_confirmed'],
 ['low confidence must clear model and price',{...base,confidence:.38},null,[],r=>r.model_number==='Unknown'&&r.value_estimate==='Unknown (GBP)'],
 ['accessory model cannot identify main item',base,null,[{photoIndex:0,text:'Samsung charging case model SM-R630'}],r=>r.model_number==='Unknown'&&r.identity_model_disputed===true],
 ['serial cannot identify model',base,null,[{photoIndex:0,text:'Samsung Serial number SM-R630'}],r=>r.model_number==='Unknown'&&r.identity_model_disputed===true],
 ['longer code cannot identify shorter model',base,null,[{photoIndex:0,text:'Samsung Model SM-R630/XYZ'}],r=>r.model_number==='Unknown'&&r.identity_model_disputed===true],
 ['unsupported valuation and fitment not verified',base,null,[],r=>r.compatibility.includes('not independently verified')&&r.compatible_vehicles===''],
 ['conflicting model cannot identify main item',base,null,[{photoIndex:0,text:'Samsung Model SM-R640'}],r=>r.model_number==='Unknown'&&r.identity_model_disputed===true],
];
for(const service of services){
 const {guardDirectResult}=await import(pathToFileURL(path.resolve(service,'direct-output-guard.mjs')).href);
 const {originalPhotoEvidence}=await import(pathToFileURL(path.resolve(service,'original-photo-evidence.mjs')).href);
 let passed=0;
 for(const [label,a,b,c,check] of cases){let out=guardDirectResult(a,b,c);let ok=check(out);passed+=ok;console.log(service,ok?'PASS':'FAIL',label,ok?'':JSON.stringify({status:out.exact_match_status,model:out.model_number,value:out.value_estimate,blocked:out.identity_evidence_blocked,disputed:out.identity_model_disputed}))}
 const sheets=Array.from({length:5},(_,i)=>({photoIndex:i,originalPhotos:Array.from({length:3},(_,j)=>({photoIndex:i*3+j,text:'Photo evidence '+(i*3+j)}))}));
 const rows=originalPhotoEvidence(sheets,15,5);const ok=rows.length===15&&rows.every((r,i)=>r.photoIndex===i);passed+=ok;
 console.log(service,ok?'PASS':'FAIL','15-photo structured OCR retains each original',rows.length);
 console.log('TOTAL',service,passed+'/'+(cases.length+1)); failures+=cases.length+1-passed;
}

if(failures)process.exitCode=1;

