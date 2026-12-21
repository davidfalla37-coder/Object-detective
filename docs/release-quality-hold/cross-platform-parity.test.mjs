// Run: node --test cross-platform-parity.test.mjs with OD_FREE, OD_PRO, OD_IOS
// pointing at the patched HTML source files. No network, build or deployment.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=(key)=>{assert.ok(process.env[key],key+' must point to patched source');return fs.readFileSync(process.env[key],'utf8')};
const free=read('OD_FREE'),pro=read('OD_PRO'),ios=read('OD_IOS');
const fn=(s,name)=>{const a=s.indexOf(name),b=s.indexOf('\n}',a)+2;assert.ok(a>=0&&b>a,name);return s.slice(a,b)};
test('verified catalogue source, reference validation, failure state and original photo are identical across all three',()=>{
 for(const name of ['function refImageSource(', 'async function refStoredCataloguePhoto(', 'function odReferenceUnavailable(', 'function odCatalogueCandidate(', 'function odHistoryReference(']){
   assert.equal(fn(free,name),fn(pro,name),name+' Free/Pro');assert.equal(fn(free,name),fn(ios,name),name+' Free/iPhone');
 }
});
test('iPhone uses the identical Free result/reference, history-source and photo capture implementation',()=>{
 for(const name of ['async function loadVisualReference(', 'async function searchReferenceCatalogue(', 'async function addSelectedFiles(','function odHistoryReference('])assert.equal(fn(ios,name),fn(free,name),name);
 const route=h=>h.match(/const FUNCTION_URL='([^']+)'/)[1];
 assert.equal(route(ios),route(free).replace(/investigate-object-preview$/, 'investigate-object-free-preview'));
 assert.match(route(ios),/investigate-object-free-preview$/);
 assert.match(pro,/const PRIMARY_IDENTITY_URL='[^']+investigate-object-free-preview'/);
 assert.match(ios,/selectedFiles.length>=5/);
 assert.match(pro,/const PRO_PHOTO_LIMIT=15/);
});
test('iPhone web retains test feedback and home-screen identity without linking to Android payments',()=>{
 assert.match(ios,/id="share-confirmed-feedback"/);
 assert.match(ios,/href="manifest.webmanifest"/);
 assert.match(ios,/href="object-detective-icon-192\.png"/);
 assert.match(ios,/href="apple-touch-icon\.png"/);
 assert.match(ios,/Pro subscriptions are not enabled in this iPhone test/);
 assert.doesNotMatch(ios,/play.google.com\/store\/account\/subscriptions/);
 assert.doesNotMatch(ios,/play.google.com\/store\/apps\/details/);
 assert.doesNotMatch(ios,/signal:AbortSignal.timeout\(/);
});
const a=ios.indexOf('function odSelectWebBarcode('),b=ios.indexOf('  scannerEl("od-web-barcode-file").addEventListener',a);
assert.ok(a>=0&&b>a);
const decode=vm.runInNewContext(ios.slice(a,b)+'\nodSelectWebBarcode');
test('browser scanner preserves leading zeroes, barcode type and QR data; rejects ambiguous captures',()=>{
 const wine={format:'ean_13',rawValue:'0931122000434'};
 const match=decode([wine,wine]);
 assert.equal(match.value,wine.rawValue);
 assert.equal(match.format,'EAN_13');
 assert.equal(decode([{rawValue:'https://example.org',format:'qr_code'}]).format,'QR_CODE');
 assert.equal(decode([wine,{...wine,rawValue:'0931122000435'}]),null);
 assert.equal(decode([{...wine,format:'unknown'}]),null);
 assert.equal(decode([]),null);
 assert.match(ios,/typeof window.BarcodeDetector==="function"/);
 assert.match(ios,/window.onNativeBarcodeScanned\(hit.value,hit.format\)/);
 assert.match(ios,/if\(generation!==barcodeLookupGeneration\)return/);
 assert.match(ios,/Camera barcode scanning is not supported by this browser/);
});
test('Free, Pro and iPhone share exactly the same barcode lookup and conflict logic',()=>{
 const block=(s,a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x);assert.ok(x>=0&&y>x,a);return s.slice(x,y)};
 for(const [a,b] of [
  ['window.onNativeBarcodeScanned=function','scannerEl("open-scanner").addEventListener'],
  ['  function normalizeManualBarcode(','  scannerEl("scanner-search-product").addEventListener']
 ]){
   assert.equal(block(pro,a,b),block(free,a,b));
   assert.equal(block(ios,a,b),block(free,a,b));
 }
 assert.doesNotMatch(pro,/www.googleapis.com\/books\/v1\/volumes/);
 assert.match(free,/Check this ISBN on Google Books/);
});
test('conflicting second native scan invalidates pending result, and stale manual checks are ignored',()=>{
 const begin=free.indexOf('window.onNativeBarcodeVerified=function'),end=free.indexOf('window.onNativeBarcodeError=function',begin);
 const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',value:'',classList:{add(){}}});return nodes.get(id)};
 const ctx={window:{},scannerState:{value:'5010134923002',format:'EAN_13',isQr:false},barcodeLookupGeneration:10,scannerEl:get,showBarcodePhotoFallback:()=>{ctx.fallback=true}};
 vm.runInNewContext(free.slice(begin,end),ctx);
 ctx.window.onNativeBarcodeVerified('5010134923002','EAN_13');
 assert.equal(ctx.barcodeLookupGeneration,10);
 ctx.window.onNativeBarcodeVerified('5010134922500','EAN_13');
 assert.equal(ctx.barcodeLookupGeneration,11);assert.equal(ctx.scannerState.value,'');assert.equal(ctx.fallback,true);
 assert.match(get('scanner-status').textContent,/Conflicting barcode readings/);
 ctx.scannerState={value:'5010134923002',format:'Manual entry',isQr:false};ctx.window.onNativeBarcodeVerified('5010134922500','EAN_13');
 assert.equal(ctx.barcodeLookupGeneration,11);
});

test('all three photo-reference matchers reject truncated longer model codes, preserve real names and file extensions',()=>{
 const matcher=vm.runInNewContext(fn(free,'function refHasId(')+'\nrefHasId');
 assert.equal(fn(pro,'function refHasId('),fn(free,'function refHasId('));
 assert.equal(fn(ios,'function refHasId('),fn(free,'function refHasId('));
 for(const valid of ['Samsung SM-R630.jpg','Samsung SM R630 earbuds','Samsung SM‑R630','Samsung SMR630'])assert.equal(matcher(valid,'SM-R630'),true,valid);
 for(const bad of ['Samsung SM-R630/XYZ.jpg','Samsung SM-R630-EU','Samsung SM-R630.1','Samsung SM-R630_A','ABC-SM-R630','Samsung SM-R6300'])assert.equal(matcher(bad,'SM-R630'),false,bad);
});
test('no edition displays a verified catalogue or retail search when identity is blocked',()=>{
 const candidate={level:'candidate',name:'Galaxy Buds3 Pro',brand:'Samsung',source:'https://www.samsung.com/uk/',modelVerification:{status:'exact-catalogue-model',authority:'manufacturer-catalogue',code:'SM-R630',model:'Galaxy Buds3 Pro',source:'https://www.samsung.com/uk/'}};
 for(const html of [free,pro,ios]){
  const lookup=vm.runInNewContext(fn(html,'function odCatalogueCandidate(')+'\nodCatalogueCandidate',{URL});
  assert.equal(lookup({catalogue_match:candidate,confidence:.9}).name,candidate.name);
  for(const block of [{identity_evidence_blocked:'conflicting_identity'},{identity_model_disputed:true},{confidence:.33}])assert.equal(lookup({catalogue_match:candidate,...block}),null);
  const shop=vm.runInNewContext(fn(html,'function buildShopSearchTerms(')+'\nbuildShopSearchTerms');
  assert.equal(shop({identity_evidence_blocked:'conflicting_identity'}),'');
  assert.match(html,/if\(data.identity_evidence_blocked\)\{referenceRetryContext=null;empty.textContent='No reliable reference until the item is identified'/);
 }
});

test('all three share duplicate-free maker/model search terms, preserving complete code and qualifiers',()=>{
 const get=html=>vm.runInNewContext(fn(html,'function odJoinSearchTerms(')+'\nodJoinSearchTerms');
 assert.equal(fn(free,'function odJoinSearchTerms('),fn(pro,'function odJoinSearchTerms('));
 assert.equal(fn(free,'function odJoinSearchTerms('),fn(ios,'function odJoinSearchTerms('));
 for(const html of [free,pro,ios]){
  const combine=get(html);
  assert.equal(combine(['CHINT','CHINT single-circuit consumer unit']),'CHINT single-circuit consumer unit');
  assert.equal(combine(['Shark','XSBT700EU','Shark XSBT700EU removable battery pack','25.2V']),'Shark XSBT700EU removable battery pack 25.2V');
  assert.equal(combine(['Samsung','SM-R630','SM-R630/XYZ']),'Samsung SM-R630 SM-R630/XYZ');
  assert.equal(combine(['DeWalt','DCD776','Unknown','DCD776 drill','18V']),'DeWalt DCD776 drill 18V');
  assert.match(html,/id="od-result-fit-20261221"/);
  assert.match(html,/#result #condition_badge\{[^}]*max-width:100%[^}]*white-space:normal[^}]*overflow-wrap:anywhere/);
  assert.match(html,/printedConfirmed\?'Printed model code confirmed — catalogue not verified'/);
 }
});

test('all platforms retain every original view and native OCR, without uploading unused detail crops',()=>{
 for(const html of [free,pro,ios]){
   const start=html.indexOf('identify.onclick=async()=>{');
   const end=html.indexOf('\nasync function inspectPhoto(',start);
   assert.ok(start>=0&&end>start);
   const handler=html.slice(start,end);
   assert.match(handler,/preparePhotoEvidence\(files,/);
   assert.match(handler,/extractOnDeviceText\(ocrInputs\)/);
   assert.match(handler,/JSON\.stringify\(\{images,(?:extractedEvidence,)?photoCount:files\.length,/);
   assert.doesNotMatch(handler,/JSON\.stringify\(\{images,detailImages/);
 }
 assert.match(pro,/proEvidenceSheets\(originalImages\)/);
 assert.match(pro,/proGroupEvidence\(nativeEvidence,originalImages.length\)/);
});
