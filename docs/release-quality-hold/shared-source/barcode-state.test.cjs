const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const h=fs.readFileSync(process.env.OD_HTML,'utf8');
const begin=h.indexOf('  async function lookupScannedProduct(){'),end=h.indexOf('  scannerEl("scanner-search-product").addEventListener("click",lookupScannedProduct);',begin);
assert.ok(begin>=0&&end>begin);
const code=h.slice(begin,end);
function makeNode(tag='div'){
 let value=''; const flags=new Set();
 return {tag,children:[],style:{},classList:{add:k=>flags.add(k),remove:k=>flags.delete(k),contains:k=>flags.has(k),toggle:(k,force)=>force?flags.add(k):flags.delete(k)},
  get textContent(){return value},set textContent(v){value=v;this.children=[]},appendChild(n){this.children.push(n)},replaceChildren(...a){this.children=a;value=''},addEventListener(){},getClientRects:()=>[],scrollIntoView(){}};
}
function harness(result){
 const nodes=new Map(),scannerEl=k=>{if(!nodes.has(k))nodes.set(k,makeNode());return nodes.get(k)};
 const context={scannerEl,scannerState:{value:'5391513952747',format:'Manual entry',isQr:false},barcodeLookupGeneration:0,window:{},document:{createElement:makeNode},URL,requestAnimationFrame:f=>f(),odBarcodeJson:async()=>({ok:true,data:result}),showBarcodeExtras:()=>{},showBarcodePhotoFallback:()=>scannerEl('fallback').classList.remove('hidden'),hideBarcodePhotoFallback:()=>scannerEl('fallback').classList.add('hidden')};
 scannerEl('scanner-product-details').appendChild(makeNode('stale-product'));
 const fn=vm.runInNewContext(code+'\nlookupScannedProduct',context);
 return {nodes,scannerEl,run:fn};
}
test('actual invalid-checksum response clears old result and prevents invalid web search and retry',async()=>{
 const a=harness({found:false,message:'Invalid barcode checksum. Please rescan.'});await a.run();
 assert.match(a.scannerEl('scanner-status').textContent,/^Invalid barcode/);
 const d=a.scannerEl('scanner-product-details');
 assert.match(d.textContent,/checksum/);assert.ok(!d.children.some(n=>n.tag==='a'||n.tag==='stale-product'));
 assert.ok(d.children.some(n=>n.textContent==='Scan barcode again'));
 assert.ok(a.scannerEl('scanner-search-product').classList.contains('hidden'));
 assert.ok(!a.scannerEl('fallback').classList.contains('hidden'));
});
test('invalid UPC-E receives same correction path',async()=>{
 const a=harness({found:false,message:'Invalid UPC-E barcode. Please rescan.'});await a.run();
 assert.match(a.scannerEl('scanner-status').textContent,/^Invalid barcode/);
 assert.ok(a.scannerEl('scanner-search-product').classList.contains('hidden'));
 assert.ok(!a.scannerEl('scanner-product-details').children.some(n=>n.tag==='a'));
});
test('genuine catalogue miss retains retry, search and photo fallback',async()=>{
 const a=harness({found:false,message:'No verified product match was returned.'});await a.run();
 assert.equal(a.scannerEl('scanner-status').textContent,'No catalogue match.');
 assert.ok(!a.scannerEl('scanner-search-product').classList.contains('hidden'));
 assert.ok(a.scannerEl('scanner-product-details').children.some(n=>n.tag==='a'));
 assert.ok(!a.scannerEl('fallback').classList.contains('hidden'));
});
test('temporary provider outage must not look like invalid barcode or definitive no match',async()=>{
 const a=harness({found:false,catalogue_unavailable:true,message:'Some catalogues were unavailable.'});await a.run();
 assert.equal(a.scannerEl('scanner-status').textContent,'Catalogue temporarily unavailable.');
 assert.ok(!a.scannerEl('scanner-search-product').classList.contains('hidden'));
});
test('a found product still hides retry and shows evidence',async()=>{
 const a=harness({found:true,product:{name:'Example',brand:'Maker',quantity:'1 box'},sourceUrl:'https://example.org/product'});await a.run();
 assert.equal(a.scannerEl('scanner-status').textContent,'Product details retrieved.');
 assert.ok(a.scannerEl('scanner-product-details').children.some(n=>n.textContent==='Product: Example'));
 assert.ok(a.scannerEl('scanner-search-product').classList.contains('hidden'));
});
