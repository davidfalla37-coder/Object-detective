import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync('app/src/main/assets/index-2.html','utf8');
const between=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return html.slice(i,j)};
const prices=vm.runInNewContext(between('  const finite=(v)', '  function refreshBargain(')+'\n'+between('  function comparablePrices(', '  const compIds=')+'\n({profit,bargain,comparablePrices})');
test('profit accounts for fees and other costs; invalid fee rejected',()=>{
 const p=prices.profit('20','70','10','5');assert.equal(p.net,38);assert.equal(p.fees,7);
 assert.equal(prices.profit('20','70','101','5'),null);
 assert.equal(prices.profit('100','70','0','0').net,-30);
});
test('maximum purchase price never rounds above available profit',()=>{
 assert.equal(prices.bargain('70','10','5','20').maximum,38);
 assert.equal(prices.bargain('10','10','5','20').possible,false);
});
test('sold-price comparison requires three positive sales and calculates median',()=>{
 assert.equal(prices.comparablePrices(['20','30','','','']),null);
 assert.equal(prices.comparablePrices(['20','100','30','','']).median,30);
 assert.equal(prices.comparablePrices(['20','0','30','','']),null);
 assert.equal(prices.comparablePrices(['10','20','30','40','']).median,25);
});
const prompts=vm.runInNewContext(between('  const prompts={','  function to(id)')+'\nprompts');
test('specialist prompts are complete within the assistant request limit',()=>{
 for(const k of ['deep','heritage','auto','value','auth']){assert.ok(prompts[k].length>30&&prompts[k].length<=700,k);assert.ok(html.includes('data-pro-task="'+k+'"'),k)}
 assert.match(prompts.heritage,/Do not invent provenance/);
 assert.match(prompts.auto,/Do not infer dimensions/);
 assert.match(prompts.value,/Do not claim to have fetched live listings/);
});
test('standalone mechanical research is not hidden by a vehicle-only gate',()=>{
 assert.doesNotMatch(html,/querySelector\('\[data-pro-task="auto"\]'\)\.classList\.toggle\('hidden'/);
});
const grouping=vm.runInNewContext(between('function proGroupEvidence(', 'async function buildInvestigationImages(')+'\nproGroupEvidence');
test('all fifteen original photo evidence records survive five groups',()=>{
 const photos=Array.from({length:15},(_,i)=>({photoIndex:i,text:'evidence-'+i,barcodes:[]}));
 const grouped=grouping(photos,15);assert.equal(grouped.length,5);
 for(let i=0;i<15;i++)assert.ok(grouped[Math.floor(i/3)].text.includes('Photo '+(i+1)+': evidence-'+i));
 assert.match(html,/const PRO_PHOTO_LIMIT=15;/);
});
test('existing repair, inventory, report and collection controls remain',()=>{
 for(const id of ['pro-repair-generate','pro-repair-risk','pro-repair-ack','pro-inventory-add','pro-pdf-report','pro-share-report','pro-save-collection','pro-comps-use'])assert.ok(html.includes('id="'+id+'"'),id);
});

test('primary identity uses shared fast Android route, preserving chat and the grouped photo contract',()=>{const body=between('identify.onclick=async()=>','async function inspectPhoto(');assert.match(html,/const PRIMARY_IDENTITY_URL='https:\/\/gboyflbwcobhzbvpdtat\.supabase\.co\/functions\/v1\/investigate-object-free-preview'/);assert.match(body,/odAiFetch\(PRIMARY_IDENTITY_URL/);assert.match(html,/if\(!odPrivateAiMode\)return fetch\(url,options\)/);assert.doesNotMatch(body,/await fetch\(PRIMARY_IDENTITY_URL/);assert.match(body,/preparePhotoEvidence\(files,/);assert.match(between('async function preparePhotoEvidence(','async function buildInvestigationImages('),/buildOcrInputs\(decoded\)/);assert.match(body,/proEvidenceSheets\(originalImages\)/);assert.match(body,/proGroupEvidence\(nativeEvidence,originalImages.length\)/);assert.match(body,/engine_revision!=='identity-v3'/);assert.match(html,/odAiFetch\(FUNCTION_URL,\{signal:controller.signal,method:"POST"/);assert.doesNotMatch(html,/await fetch\(FUNCTION_URL,/);});

test('new gallery selection after a completed investigation replaces old photos and hides old results immediately',async()=>{
 const classes=new Set();const cls={add:v=>classes.add(v),contains:v=>classes.has(v)};
 const old={name:'watch'},fresh={name:'controller'};
 const ctx={PRO_PHOTO_LIMIT:15,selectedFiles:[old],photoChecks:[{}],currentFeedbackData:{object:'Watch'},investigationGeneration:0,statusBox:{classList:{add(){}}},result:{classList:cls},errorBox:{classList:{add(){}}},takePhoto:{},chooseGallery:{},identify:{},clear:{},showMainPhoto(){},updatePhotoGuide(){},inspectPhoto:async()=>({level:'ok'})};
 ctx.cancelInvestigation=()=>{ctx.investigationGeneration++;ctx.currentFeedbackData=null;};
 ctx.clear.onclick=()=>{ctx.cancelInvestigation();ctx.selectedFiles=[];ctx.photoChecks=[];cls.add('hidden');};
 const add=vm.runInNewContext(between('async function addSelectedFiles(', 'clear.onclick=()=>{')+'\naddSelectedFiles',ctx);
 await add([]);assert.equal(ctx.selectedFiles[0],old);
 const pending=add([fresh]);assert.equal(ctx.selectedFiles.length,0);assert.ok(classes.has('hidden'));await pending;
 assert.equal(ctx.selectedFiles.length,1);assert.equal(ctx.selectedFiles[0],fresh);
 const next={name:'controller-back'};await add([next]);assert.equal(ctx.selectedFiles.length,2);assert.equal(ctx.selectedFiles[1],next);
});
test('photo feedback and cached results require a matching exact photo-set fingerprint',()=>{
 assert.ok(html.includes('locked.photo_set_key===photoKey'));
 assert.equal(html.split('actualKey&&actualKey===current.photo_set_key?actualKey:null').length-1,2);
 assert.ok(!html.includes('current.photo_set_key||await fingerprintFiles'));
});

test('repair risk dropdown is readable in light and system-light modes',()=>{
 for(const theme of ['light','system']) assert.ok(html.includes(':root[data-theme="'+theme+'"] #pro-repair-risk{'));
});
test('initial and follow-up repair prompts keep powered device work external',()=>{
 const initial=between('function repairQuestion(', 'function repairRisk(');
 const follow=between('function followQuestion(', 'function repairCost(');
 assert.ok(initial.includes('do not suggest opening the housing or replacing internal batteries'));
 assert.ok(initial.includes('do not guess button sequences'));
 assert.ok(follow.includes('No powered-equipment disassembly or internal battery replacement'));
 assert.ok(follow.includes('no guessed button sequences'));
});

test('barcode extras show dated source-backed prices and reject invalid or unsafe data',()=>{
 const fmt=vm.runInNewContext(between('  function barcodePriceText(', '  async function showBarcodeExtras(')+'\nbarcodePriceText',{URL,Intl,Date});
 const p={amount:8.47,currency:'GBP',observedDate:'2026-11-22',sourceUrl:'https://www.hellosupermarket.co.uk/product/5010134923002'};
 assert.ok(fmt(p).includes('8.47'));assert.ok(fmt(p).includes('2026-11-22'));
 for(const bad of [{amount:-1},{currency:'£'},{sourceUrl:'https://evil.example/a'},{observedDate:'2099-01-01'}])assert.equal(fmt({...p,...bad}),'');
 assert.ok(html.includes('void showBarcodeExtras(details,heading,data,code,lookupFormat,generation)'));
 assert.ok(html.includes('generation===barcodeLookupGeneration&&details.contains(priceLine)'));
});
