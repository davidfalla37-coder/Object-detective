import test from 'node:test';
import assert from 'node:assert/strict';
import {verifiedProductGuru,validIsbn10,expandVerifiedUpcE,validBarcodeGtin} from './barcode-provider-evidence.mjs';
const code='5010134923002',product={ean:code,title:'Example Product',brand:'Example'};
test('explicit code and name on the same product record are required',()=>{
 assert.equal(verifiedProductGuru({product},code).product.name,'Example Product');
 assert.equal(verifiedProductGuru({product:{title:product.title}},code),null);
 assert.equal(verifiedProductGuru({ean:code,product:{title:product.title}},code),null);
 assert.equal(verifiedProductGuru({items:[{ean:code},{title:product.title}]},code),null);
 assert.equal(verifiedProductGuru({product:{title:product.title,attributes:{gtin:'0'+code}}},code).product.name,product.title);
});
test('wrong, malformed and contradictory GTINs or contradictory exact-code titles are rejected',()=>{
 for(const p of [{...product,ean:'5010134922500'},{...product,upc:'bad-code'},{...product,title:'',name:''},{...product,ean:code.slice(0,-1)+'9'}])assert.equal(verifiedProductGuru({product:p},code),null);
 assert.equal(verifiedProductGuru({items:[product,{...product,title:'Different item'}]},code),null);
 assert.equal(verifiedProductGuru({items:[product,{...product,brand:'Different'}]},code),null);
});
test('ISBN-10 check digit must be valid including X',()=>{
 assert.ok(validIsbn10('0306406152'));assert.ok(validIsbn10('080442957X'));
 assert.equal(validIsbn10('0306406153'),false);
});
test('UPC-E expansion validates number system and original check digit',()=>{
 const raw='04210007',expanded=expandVerifiedUpcE(raw);
 assert.ok(expanded);assert.ok(validBarcodeGtin(expanded));
 assert.equal(expandVerifiedUpcE('24210007'),null);
 assert.equal(expandVerifiedUpcE('04210006'),null);
 assert.equal(expandVerifiedUpcE('0421000'),null);
});
