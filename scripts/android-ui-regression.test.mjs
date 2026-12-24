import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync('app/src/main/assets/index-2.html','utf8');
function between(start,end){
  const a=html.indexOf(start),b=html.indexOf(end,a+start.length);
  assert.ok(a>=0&&b>a,'Missing bundled UI function: '+start);
  return html.slice(a,b);
}
const ref=vm.runInNewContext(between('function refWords(', 'async function searchReferenceCatalogue(')+'\n({refWords,refHasId,refVehicleFamily,refVehicleFamilyMatch,refCandidate,refOpenverseCandidate,refManufacturerPage,refCommonsTitle,refRetryDelay})',{URL});
const normalize=vm.runInNewContext(between('function normalizeManualBarcode(', '  function prepareBarcodeSearch(')+'\nnormalizeManualBarcode');
const car={brand:'Renault',object:'Renault Mégane III R.S.',model:'RS265'};
function page(title,desc='',cats='',overrides={}){
  return {title:'File:'+title+'.jpg',imageinfo:[{url:'https://upload.wikimedia.org/wikipedia/commons/example.jpg',extmetadata:{ImageDescription:{value:desc},Categories:{value:cats},Artist:{value:'Example author'},LicenseShortName:{value:'CC BY-SA 4.0'}},...overrides}]};
}
test('accented names normalize and exact model codes keep token boundaries',()=>{
  assert.ok(ref.refWords('Mégane').includes('megane'));
  assert.ok(ref.refHasId('Samsung SM R630 earbuds','SM-R630'));
  assert.equal(ref.refHasId('Samsung SM-R6300','SM-R630'),false);
});
test('family-level Renault comparison never claims trim confirmation',()=>{
  const result=ref.refCandidate(car,page('Renault Megane III RS 250'));
  assert.ok(result);
  assert.match(result.title,/trim not verified/i);
});
test('ordinary car, wrong generation and detail-only image rejected',()=>{
  assert.equal(ref.refCandidate(car,page('Renault Megane III','Renault Sport RS','Megane III RS')),null);
  assert.equal(ref.refCandidate(car,page('Renault Megane II RS')),null);
  assert.equal(ref.refCandidate(car,page('Renault Megane III RS dashboard')),null);
});
test('unrelated model and non-licensed or unsafe image rejected',()=>{
  const buds={brand:'Samsung',object:'Samsung wireless earbuds',model_number:'SM-R630'};
  assert.ok(ref.refCandidate(buds,page('Samsung SM-R630 wireless earbuds')));
  assert.equal(ref.refCandidate(buds,page('Samsung SM-R530 wireless earbuds')),null);
  assert.equal(ref.refCandidate(buds,page('Samsung SM-R630 wireless earbuds','','',{url:'https://example.com/image.jpg'})),null);
  const noLicense=page('Samsung SM-R630 wireless earbuds');
  noLicense.imageinfo[0].extmetadata.LicenseShortName.value='All rights reserved';
  assert.equal(ref.refCandidate(buds,noLicense),null);
});
test('manual barcode keeps zeros, removes printed spacing and accepts ISBN check X',()=>{
  assert.equal(normalize(' 9311 2200 04343 '),'9311220004343');
  assert.equal(normalize('0-54130-02300-2'),'054130023002');
  assert.equal(normalize('0-8044-2957-x'),'080442957X');
  assert.equal(normalize('AB-123'),'AB-123');
  assert.equal(normalize('https://example.com'),'');
  assert.equal(normalize(''),'');
  assert.equal(normalize('1'.repeat(121)),'');
});
test('manual entry clears prior scan and invalidates outstanding request before validation',()=>{
  const code=between('function prepareBarcodeSearch(', '  scannerEl("manual-code-submit")');
  assert.ok(code.indexOf('++barcodeLookupGeneration')<code.indexOf('normalizeManualBarcode(value)'));
  assert.match(code,/scannerState\.value=""/);
  assert.match(code,/scannerEl\("scanner-result"\)\.classList\.add\("hidden"\)/);
});

test('compatible accessory is not a reference photograph of the host',()=>{
 const buds={brand:'Samsung',object:'Samsung wireless earbuds with charging case',model_number:'SM-R630'};
 assert.equal(ref.refCandidate(buds,page('Samsung SM-R630 charging case')),null);
 assert.ok(ref.refCandidate(buds,page('Samsung SM-R630 wireless earbuds with charging case')));
 const tv={brand:'TCL',object:'TCL television',model_number:'55C745'};
 assert.equal(ref.refCandidate(tv,page('TCL 55C745 remote control')),null);
 const remote={brand:'TCL',object:'TCL remote control',model_number:'RC802'};
 assert.ok(ref.refCandidate(remote,page('TCL RC802 remote control')));
});

const ov={id:'4bc43a04-ef46-4544-a0c1-63c63f56e276',title:'Samsung SM-R630 wireless earbuds',category:'photograph',creator:'Example photographer',mature:false,license:'by',license_version:'4.0',license_url:'https://creativecommons.org/licenses/by/4.0/',thumbnail:'https://api.openverse.org/v1/images/4bc43a04-ef46-4544-a0c1-63c63f56e276/thumb/',foreign_landing_url:'https://example.org/photo'};
test('additional photo catalogue requires matching model, usable licence, creator and approved thumbnail',()=>{
 const data={brand:'Samsung',object:'Samsung wireless earbuds',model_number:'SM-R630'};
 assert.ok(ref.refOpenverseCandidate(data,ov));
 for(const patch of [{license:'by-nc'},{creator:''},{mature:true},{title:'Samsung SM-R530 earbuds'},{title:'Samsung SM-R630 charging case'},{thumbnail:'https://example.org/image.jpg'},{category:'illustration'},{license_url:'https://example.org/license'}])assert.equal(ref.refOpenverseCandidate(data,{...ov,...patch}),null);
});
test('manufacturer references cover the three device-test failures without implying image rights',()=>{
 assert.match(ref.refManufacturerPage({brand:'Omron',object:'Omron BF212 bathroom scale',model_number:'HBF-212-EW'}).url,/bf212$/);
 assert.match(ref.refManufacturerPage({brand:'Vitrex',object:'Vitrex Xtreme 8 mm square-notch tile adhesive trowel'}).url,/professional-adhesive-trowels/);
 assert.match(ref.refManufacturerPage({brand:'Vax',object:'Vax SpotWash Home Pet-Design portable cleaner',model_number:'CDSW-MPXA'}).url,/spotwash-home-pet-design$/);
 assert.equal(ref.refManufacturerPage({brand:'Omron',object:'Omron BF214 bathroom scale'}),null);
});

test('source verification only accepts actual Commons file pages',()=>{
 assert.equal(ref.refCommonsTitle('https://commons.wikimedia.org/wiki/File:Samsung_SM-R630.jpg'),'File:Samsung SM-R630.jpg');
 for(const s of ['https://example.com/wiki/File:x.jpg','https://commons.wikimedia.org/wiki/Samsung','http://commons.wikimedia.org/wiki/File:x.jpg','https://commons.wikimedia.org/wiki/File:x.svg'])assert.equal(ref.refCommonsTitle(s),'');
});
test('rate limits enforce a cooldown including Retry-After',()=>{
 assert.equal(ref.refRetryDelay('120',0),120000);assert.equal(ref.refRetryDelay('1',0),60000);assert.equal(ref.refRetryDelay(null,0),3600000);
});
test('unverified Openverse metadata is not displayed as an image',()=>{
 const code=between('async function searchReferenceCatalogue(', 'let manualComparisonUrl=');
 assert.match(code,/refCommonsTitle\(item.sourceUrl\)/);
 assert.match(code,/originals\?\.query\?\.pages/);
 assert.match(between('function refImageSource(', 'async function searchReferenceCatalogue('),/return refMediaUrl\(candidate\?\.imageUrl\)/);
 assert.match(code,/while\(!allowed\(payload\)/);
 assert.match(code,/const allowed=item=>!!refImageSource\(item\)/);
 assert.match(code,/response.status===429/);
});

const dual=vm.runInNewContext(between('function refDualSenseFamily(', 'async function searchReferenceCatalogue(')+'\nrefDualSenseFamily');
test('DualSense family reference is attributed and never claims the newer model revision',()=>{
 const data={brand:'Sony',object:'Sony DualSense CFI-ZCT2W wireless controller for PlayStation 5',model_number:'CFI-ZCT2W'};
 const r=dual(data);assert.ok(r.familyOnly);assert.match(r.title,/revision and colour not verified/);assert.match(r.credit,/Alex Cochrane/);assert.match(r.licenseUrl,/by-sa/);
 for(const object of ['Sony DualSense Edge controller','Sony DualSense limited edition controller','Sony DualSense controller charging dock','Sony DualSense controller red','Sony DualShock controller'])assert.equal(dual({...data,object}),null);
});

test('a new photo selection after a completed Free result discards previous photos, not history',async()=>{
 const classes=new Set();const cls={add:v=>classes.add(v),contains:v=>classes.has(v)};
 const old={name:'watch'},fresh={name:'controller'};
 const ctx={selectedFiles:[old],photoChecks:[{}],currentFeedbackData:{object:'Watch'},investigationGeneration:0,statusBox:{classList:{add(){}}},result:{classList:cls},errorBox:{classList:{add(){}}},takePhoto:{},chooseGallery:{},identify:{},clear:{},showMainPhoto(){},updatePhotoGuide(){},inspectPhoto:async()=>({level:'ok'})};
 ctx.cancelInvestigation=()=>{ctx.investigationGeneration++;ctx.currentFeedbackData=null;};
 ctx.clear.onclick=()=>{ctx.cancelInvestigation();ctx.selectedFiles=[];ctx.photoChecks=[];cls.add('hidden');};
 const add=vm.runInNewContext(between('async function addSelectedFiles(', 'clear.onclick=()=>{')+'\naddSelectedFiles',ctx);
 await add([]);assert.equal(ctx.selectedFiles[0],old);
 const pending=add([fresh]);assert.equal(ctx.selectedFiles.length,0);assert.ok(classes.has('hidden'));await pending;
 assert.equal(ctx.selectedFiles.length,1);assert.equal(ctx.selectedFiles[0],fresh);
 const next={name:'controller-back'};await add([next]);assert.equal(ctx.selectedFiles.length,2);assert.equal(ctx.selectedFiles[1],next);
});
test('Free photo feedback and cached results require the exact current photo-set fingerprint',()=>{
 assert.ok(html.includes('savedResults[photoKey]?.photo_set_key===photoKey'));
 assert.equal(html.split('actualKey&&actualKey===current.photo_set_key?actualKey:null').length-1,2);
 assert.ok(!html.includes('current.photo_set_key||await fingerprintFiles'));
});

test('barcode extras show dated source-backed prices and reject invalid or unsafe data',()=>{
 const fmt=vm.runInNewContext(between('  function barcodePriceText(', '  async function showBarcodeExtras(')+'\nbarcodePriceText',{URL,Intl,Date});
 const p={amount:8.47,currency:'GBP',observedDate:'2026-11-22',sourceUrl:'https://www.hellosupermarket.co.uk/product/5010134923002'};
 assert.ok(fmt(p).includes('8.47'));assert.ok(fmt(p).includes('2026-11-22'));
 for(const bad of [{amount:-1},{currency:'£'},{sourceUrl:'https://evil.example/a'},{observedDate:'2099-01-01'}])assert.equal(fmt({...p,...bad}),'');
 assert.ok(html.includes('void showBarcodeExtras(details,heading,data,code,lookupFormat,generation)'));
 assert.ok(html.includes('generation===barcodeLookupGeneration&&details.contains(priceLine)'));
});

test('Free offers a voluntary Pro plan choice without enabling purchases',()=>{
 for(const id of ['od-plan-choice','od-home-pro','od-view-pro-plans','od-continue-free'])assert.ok(html.includes('id="'+id+'"'),id);
 assert.ok(html.includes('Subscriptions are not yet enabled'));
 assert.ok(html.includes('window.AndroidPlayCatalogue.showPlans()'));
 assert.ok(html.includes('https://play.google.com/store/account/subscriptions'));
 assert.ok(!html.includes('launchBillingFlow'));
});

test('reference photo retry, failed thumbnail and rejection recover without modifying identification',async()=>{
 const nodes=new Map();
 const node=()=>({style:{},classList:{add(){},remove(){}},textContent:'',src:'',href:'',removeAttribute(k){this[k]='';},setAttribute(){},querySelector(){return node();},appendChild(){}});
 const document={getElementById(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);}};
 const image=document.getElementById('visual-reference-image');
 const original='https://upload.wikimedia.org/original.jpg',thumb='https://upload.wikimedia.org/thumb.jpg',other='https://upload.wikimedia.org/other.jpg';
 const timers=new Map();let tick=0,lookups=0;
 const data=Object.freeze({brand:'Example',object:'Example car battery'});
 const ctx={document,visualReferenceRequestId:0,investigationGeneration:0,manualComparisonUrl:'',visualUserPhotoUrl:'',selectedFiles:[],preview:{hasAttribute:()=>false},result:{querySelector:()=>null},
 URL,refMediaUrl:s=>typeof s==='string'&&s.startsWith('https://upload.wikimedia.org/')?s:'',
 refManufacturerPage:()=>null,refVehicleFamily:()=>null,refExactQuery:()=>'',refDesignSpec:()=>null,odReferenceLead:()=>'',odLikelyFamilyQuery:()=>'',refCompactQuery:()=>'',odHistoryReference:()=>({}),refPublicHttps:()=>false,
 searchReferenceCatalogue:async()=>{lookups++;return {imageUrl:thumb,originalUrl:original,title:'First photo',alternatives:[{imageUrl:other,title:'Alternative'}]};},
 setTimeout:f=>{const id=++tick;timers.set(id,f);return id;},clearTimeout:id=>timers.delete(id)};
 const api=vm.runInNewContext(between('function odJoinSearchTerms(', 'function refExactQuery(')+between('function refImageSource(', 'async function searchReferenceCatalogue(')+between('let referenceRetryContext=', 'let manualComparisonUrl=')+'\n({loadVisualReference,next:()=>referenceNextCandidate?.(),retry:()=>referenceRetryContext})',ctx);
 await api.loadVisualReference(data);assert.equal(image.src,thumb);
 [...timers.values()][0]();assert.equal(image.src,original);
 image.onerror();assert.equal(image.src,other);
 image.onload();assert.equal(timers.size,0);
 assert.equal(api.next(),false);
 await api.loadVisualReference(data);image.onload();
 assert.equal(api.next(),true);assert.equal(image.src,other);
 ctx.investigationGeneration++;image.onload();assert.equal(api.next(),false);
 assert.equal(lookups,2);assert.equal(data.object,'Example car battery');
 assert.match(html,/id="reference-retry"/);
 assert.match(html,/if\(referenceNextCandidate\?\.\(\)\)return/);
});
