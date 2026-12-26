# Native checkout session hardening — 26 December 2026
Continuation of quality/billing-integration-20261226 (2fbb376ad6820138c425353d87e3079b1ad0ac41).

## Changes
- The same staged PlayCheckout controller and NativeCheckoutSession exist in Android Free and Pro. The native account must be verified before checkout; opaque account IDs match the server SHA-256 scheme. No access or purchase token appears in the WebView, persistent preferences, or logs.
- New account / reauthentication / expiry / logout invalidate in-memory checkout tickets. Old callback cannot attach a former account's purchase. A fresh restore must verify again with Google through the server. Local tokens are not an access grant; all private AI operations must revalidate with the staged server gate.
- Native checkout requires server-reported readiness, expected product and account before enabling a purchase. Ready flag is controlled exclusively by the server after limits, paid gate and checkout readiness flags. Existing purchase restore remains permitted when new purchases are paused.
- Purchase cancellation or an unsuccessful checkout disconnects the billing client; duplicate and obsolete callbacks are suppressed. An authoritative empty restore clears the local candidate, transient verification failure does not erase an earlier candidate; server always checks its entitlement. HTTPS destination is configured by trusted native code, never supplied by the WebView, and redirects are denied.
- No client login UI/session provider or private model transport has been connected to the running app yet. No device, actual checkout, Apple checkout or existing customer was changed. No Gradle product ID or payment flag activated.
- Signed-in Google Play Console earlier today confirmed merchant profile is missing and live release 71 is in review. Physical-device Google Play license checkout, restore, cancel, expiry/refund must follow when merchant/product configuration and private AI endpoints are ready.

## Gate
Local server suite passed 67/67, including checkout readiness and paused checkout restore. The isolated Android compilation and 10 session tests per Free and Pro edition are pending until CI actually reports. Unit tests are not an APK/AAB, an Android device test or real payment.

## Verified native checkout results
GitHub Actions run https://github.com/davidfalla37-coder/Object-detective/actions/runs/52000544048 at exact commit f6b633d024db29ba0b7c42046794d6855fa1b777 succeeded: 67/67 server tests; Kotlin compilation and ten native session tests passed for Free and ten for Pro, zero failures. No APK/AAB or purchase produced. No native device or payment flow tested.
