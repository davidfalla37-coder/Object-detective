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
