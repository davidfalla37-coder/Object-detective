# Billing integration and final comparison regression — 26 December 2026

## Scope
Derived from quality/final-stage-20261226 at d21f1c33784366e50b61b94db077a4ee39e79007. No production, payment, account, Google Play release or database change. The previously approved identification-only production hotfix v49 is separate.

### Security fixes
- A fresh acknowledged Google Play response must be bound to the authenticated account and unrevoked purchase token before Pro quota is reserved. One PostgreSQL transaction binds a verified token, tombstones a replaced linked token and increments the quota. Expired, revoked, incorrectly-owned and malformed tokens never grant or reserve Pro access.
- A staged request adapter uses server-selected identify/chat routes, validates the Free five-photo and Pro fifteen-photo/grouped-five-sheet contract, ignores client-supplied account/tier/quota, validates content, reserves quota before the private model callback and fails closed. It has three explicit disabled-by-default flags. Its proposed 20 MiB total request ceiling needs representative device acceptance.
- Pro flags and proposed 3/30 monthly limits remain unapproved/unactivated. No checkout, refund, payment, grant or other lifecycle operation issued to a real account. Tests use simulated providers and disposable PostgreSQL.
- Authenticated identity and purchase binding are required; secure client login/session wiring, a private billable handler, migration with least-privilege roles, and disabling legacy unauthenticated billable access are still required before activation. Free/basic and Pro chat currently need actual contract verification on devices. An operation billed by the provider but failing to return to the client must not automatically restore quota.
- Google's subscription lifecycle source and integration instructions: https://developer.android.com/google/play/billing/lifecycle/subscriptions and https://developer.android.com/google/play/billing/integrate . The fresh provider lookup is authoritative; current lifecycle checks are not proof of a successful real checkout or refund.

### Independent visual QA
Previous original-photo download in CI was rate-limited. This branch uses five actual, credited, licensed reduced copies for browser-only tests; original SHA-1 provenance and derived SHA-256 verified, no external image request or AI call. This checks actual decoded comparison images for multimeter and derailleur and withholding for disputed sewing-machine identification across all three interfaces; not a new inference or a native device test.

### Acceptance
Local server suite: 66/66 passing. Isolated CI PostgreSQL lifecycle, 45 concurrent reservations, and offline browser cases are pending until CI reports. No new build.

### Android monetisation release gate
Agreed price plan: £7.99/month, £69.99/year. Google Play merchant/payment-profile prerequisites and product/base-plan setup are not verified complete. Configure an inactive product and sandbox/license testers first. Validate real checkout + cancellation and access through paid expiry; test renewal, restoration after reinstall on the same authenticated account, refund/revocation, pending and failed payment, lost network, account mismatch and concurrent usage. Ensure the Free app retains its working scan/identification paths and upgrade affordance; ensure paying Pro entitlement follows its account, not only a local preference. Activate only after tests on an official signed Play test release, operational limits, privacy/terms and production readiness. iPhone browser checks do not prove native StoreKit checkout. Do not create a new unrelated paid listing.

## Verified acceptance results (26 December 2026, 19:42 GMT)
- Exact tested commit: 3551392ce54f43ea433577808497d59973847a91.
- GitHub Actions run: https://github.com/davidfalla37-coder/Object-detective/actions/runs/51998719856 — SUCCESS, both jobs.
- Server: 66/66 tests, zero failures. Disposable PostgreSQL purchase binding, quota and lifetime grants scripts completed with rollback; concurrent 45 requests yielded exactly 30 reserved and 15 denied.
- Browser: 6/6 decoded independent licensed thumbnails with side-by-side display, attribution and zoom, plus 3/3 disputed Singer results correctly withheld. Free, Pro, iPhone web each passed. Original-photo service remains separate; no network image fetch or model call in this job.
- Google Play Console still lists production 71 (1.30.24) as in review, managed publishing on, no changes ready to publish. Merchant account is still not set up. The payment profile selector offers two previously existing individual profiles and a new profile; no profile selected or created. Owner's previously requested pause on payment setup pending bank card remains respected.
- Checkout is still staged, not active, not attached to production Free login/session, and no signed physical-device purchase/restore test was performed. Next work must join the secure account and billing bridge to the existing Android app; avoid bypassing public legacy endpoints; verify merchant and product configuration and an official signed license-test flow before charging. Native iPhone checkout remains unverified.
