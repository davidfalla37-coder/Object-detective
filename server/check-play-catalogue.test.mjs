import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {checkPlans, inspectCatalogue} from './check-play-catalogue.mjs';

const productId = 'object_detective_pro';
const sample = () => ({
  packageName:'com.objectdetective.app', productId,
  basePlans:[['monthly','P1M','7'],['annual','P1Y','69']].map(([basePlanId, billingPeriodDuration, units]) => ({
    basePlanId, state:'ACTIVE', autoRenewingBasePlanType:{billingPeriodDuration},
    regionalConfigs:[{regionCode:'GB', newSubscriberAvailability:true,
      price:{currencyCode:'GBP', units, nanos:990000000}}]
  }))
});
test('exact UK rates and periods', () => assert.deepEqual(checkPlans(sample()), []));
for (const [issue, change] of [
  ['annual_uk_price_mismatch', p => p.regionalConfigs[0].price.units = '83'],
  ['annual_uk_price_mismatch', p => p.regionalConfigs[0].price.nanos = 980000000],
  ['annual_uk_price_mismatch', p => p.regionalConfigs[0].price.currencyCode = 'USD'],
  ['annual_inactive', p => p.state = 'DRAFT'],
  ['annual_renewal_mismatch', p => p.autoRenewingBasePlanType.billingPeriodDuration = 'P1M'],
  ['annual_uk_unavailable', p => p.regionalConfigs[0].newSubscriberAvailability = false],
  ['annual_uk_unavailable', p => p.regionalConfigs[0].regionCode = 'GI'],
  ['annual_missing_or_duplicate', p => p.basePlanId = 'monthly']
]) test(issue + ' ' + change.toString(), () => {
  const data = sample();
  change(data.basePlans[1]);
  assert.ok(checkPlans(data).includes(issue));
});
test('missing credentials prevent network requests', async () => {
  let called = false;
  assert.deepEqual(await inspectCatalogue({OD_PLAY_PRODUCT_ID:productId}, () => called = true), ['missing_service_account']);
  assert.equal(called, false);
});
test('only OAuth and catalogue read, with sanitized errors', async () => {
  const {privateKey} = generateKeyPairSync('rsa',{modulusLength:2048});
  const env = {OD_PLAY_PRODUCT_ID:productId, OD_PLAY_SERVICE_ACCOUNT_JSON:JSON.stringify({
    client_email:'test@example.invalid', private_key:privateKey.export({format:'pem',type:'pkcs8'})
  })};
  for (const [status, expected] of [[200,[]],[403,['check_api_and_play_permissions']],[503,['catalogue_unavailable']]]) {
    const calls = [];
    const issues = await inspectCatalogue(env, async (url, opts) => {
      calls.push([url, opts.method, opts.redirect]);
      if (calls.length === 1) return Response.json({access_token:'mock', expires_in:3600});
      return Response.json(status === 200 ? sample() : {error:'private detail'}, {status});
    });
    assert.deepEqual(calls, [
      ['https://oauth2.googleapis.com/token','POST','error'],
      ['https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.objectdetective.app/subscriptions/object_detective_pro','GET','error']
    ]);
    assert.deepEqual(issues, expected);
  }
});
