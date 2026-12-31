import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8');
const targets=['app','editions/pro/app'];
const path=(root,file)=>root+'/src/main/java/com/objectdetective/app/'+file+'.kt';
for(const root of targets){
  test(root+' catalogue checks exact price and matching product before displaying offers',()=>{
    const text=read(path(root,'PlayCatalogue'));
    assert.match(text,/filter\s*\{\s*it\.productId\s*==\s*BuildConfig\.PLAY_PRO_PRODUCT_ID\s*\}/);
    assert.match(text,/ProPlans\.priceMatches\(offer\.basePlanId, phase\.billingPeriod, phase\.priceCurrencyCode, phase\.priceAmountMicros\)/);
    assert.match(text,/priceMismatch\s*=\s*true;?\s*return@mapNotNull null/);
    assert.doesNotMatch(text,/launchBillingFlow/);
  });
  test(root+' checkout checks approved price before constructing actual BillingFlowParams',()=>{
    const text=read(path(root,'PlayCheckout'));
    assert.match(text,/val offers = candidateOffers\.filter\s*\{/);
    assert.match(text,/ProPlans\.priceMatches\(offer\.basePlanId, phase\.billingPeriod, phase\.priceCurrencyCode, phase\.priceAmountMicros\)/);
    assert.ok(text.indexOf('ProPlans.priceMatches(')<text.indexOf('val labels = offers.map'));
    assert.match(text,/offers\[which\]\.offerToken/);
    assert.match(text,/if \(result\.responseCode != BillingClient\.BillingResponseCode\.OK \|\| item == null \|\| offers\.isEmpty\(\)\)/);
    assert.match(text,/priceMismatch/);
    // Restore is independent of the current offer price; previously paid access is still verified by the server.
    const restore=text.slice(text.indexOf('private fun restoreExisting()'),text.indexOf('private fun verify('));
    assert.match(restore,/verify\(purchases, authoritativeRestore = true\)/);
    assert.doesNotMatch(restore,/priceMatches/);
  });
  test(root+' native checkout remains disabled',()=>{
    assert.match(read(root+'/build.gradle'),/buildConfigField 'boolean', 'OD_NATIVE_CHECKOUT_ENABLED', 'false'/);
    assert.match(read(root+'/src/main/assets/index-2.html'),/Planned UK pricing: £7\.99 monthly or £69\.99 annually/);
  });
}
test('Free and Pro use byte-identical policy, read-only catalogue and checkout source',()=>{
  for(const name of ['ProPlans','PlayCatalogue','PlayCheckout'])assert.equal(read(path(targets[0],name)),read(path(targets[1],name)),name);
});
test('iPhone routes remain display-only; agreed price text and exact wrapper parity',()=>{
  const h=read('editions/ios/index.html');
  for(const p of ['editions/ios/app/src/main/assets/index.html','editions/ios/app/src/main/assets/index-2.html'])assert.equal(read(p),h);
  assert.match(h,/Planned UK pricing: £7\.99 monthly or £69\.99 annually/);
  assert.match(h,/Monthly<\/strong> · £7\.99 per month/);
  assert.match(h,/Annual<\/strong> · £69\.99 per year/);
  assert.match(h,/Actual prices, renewal terms and eligibility must be confirmed before purchase/);
});
