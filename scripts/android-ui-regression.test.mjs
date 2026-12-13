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
const ref=vm.runInNewContext(between('function refWords(', '// Curated catalogue data is reference-only:')+'\n({refWords,refHasId,refVehicleFamily,refVehicleFamilyMatch,refCandidate})',{URL});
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
