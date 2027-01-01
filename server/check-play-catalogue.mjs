// Run node server/check-play-catalogue.mjs in the trusted billing environment.
// A pass covers the UK catalogue only. Purchase verification needs a separate test.
import {pathToFileURL} from 'node:url';
import {createGooglePlayConfigProvider} from './google-play-config.mjs';

const app = 'com.objectdetective.app';
const product = 'object_detective_pro';
const url = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' +
  app + '/subscriptions/' + product;

function single(rows, matches) {
  const found = Array.isArray(rows) ? rows.filter(matches) : [];
  return found.length === 1 ? found[0] : null;
}

export function checkPlans(data) {
  if (data?.packageName !== app || data.productId !== product) return ['unexpected_product'];
  const issues = [];
  for (const [id, duration, units] of [['monthly','P1M','7'], ['annual','P1Y','69']]) {
    const plan = single(data.basePlans, p => p?.basePlanId === id);
    if (!plan) {
      issues.push(id + '_missing_or_duplicate');
      continue;
    }
    if (plan.state !== 'ACTIVE') issues.push(id + '_inactive');
    if (plan.autoRenewingBasePlanType?.billingPeriodDuration !== duration)
      issues.push(id + '_renewal_mismatch');
    const uk = single(plan.regionalConfigs, r => r?.regionCode === 'GB');
    if (uk?.newSubscriberAvailability !== true) issues.push(id + '_uk_unavailable');
    const price = uk?.price;
    if (price?.currencyCode !== 'GBP' || price.units !== units || price.nanos !== 990000000)
      issues.push(id + '_uk_price_mismatch');
  }
  return issues;
}

export async function inspectCatalogue(env, fetchImpl = fetch) {
  if (env.OD_PLAY_PRODUCT_ID !== product) return ['check_product_id'];
  if (!env.OD_PLAY_SERVICE_ACCOUNT_JSON) return ['missing_service_account'];
  let accessToken;
  try {
    const provider = createGooglePlayConfigProvider({
      serviceAccount: JSON.parse(env.OD_PLAY_SERVICE_ACCOUNT_JSON), productId: product, fetchImpl
    });
    ({accessToken} = await provider());
  } catch {
    return ['check_service_account_and_oauth'];
  }
  try {
    const res = await fetchImpl(url, {
      method:'GET', redirect:'error', signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Bearer ' + accessToken}
    });
    if (res.status === 403) return ['check_api_and_play_permissions'];
    if (res.status === 401) return ['check_play_authorization'];
    if (res.status === 404) return ['check_app_and_subscription'];
    if (!res.ok) return ['catalogue_unavailable'];
    return checkPlans(await res.json());
  } catch {
    return ['catalogue_unavailable'];
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const issues = await inspectCatalogue(process.env);
  console.log(JSON.stringify({ukCataloguePassed: !issues.length, issues}));
  process.exitCode = issues.length ? 1 : 0;
}
