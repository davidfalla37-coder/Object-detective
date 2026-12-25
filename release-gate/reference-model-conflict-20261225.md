# Reference model-code safeguards — 25 December 2026

Status: **source-only quality candidate, HOLD**. Based on the completed Christmas regression candidate b21718f23ab1ad0ad84949dcadd21c4bfefdd583. Not built, activated, published or submitted to Google Play.

Changes:
- A competing same-prefix numeric model explicitly in a reference file title now blocks a model/family reference even if a description mentions the requested model for comparison. Code search handles compact, hyphenated and spaced letter/number transitions; strict complete-code boundaries remain.
- Omron BF212/BF-212/BF 212/HBF-212-EW family search accepts legitimate spelling variants; family photos cannot establish the exact variant. Different object-type examples remain clearly labelled.
- Older Pro support reference endpoint now uses the same original-file, complete-code, maker, licence, MIME, attribution and URL validation as production; both helpers accept compact code queries against hyphenated titles. Invalid candidate metadata is skipped, not allowed to abort the remaining candidates. One metadata request; no added AI calls.
- New regression file runs five app source entrypoints (Free, Pro, and the three identical iPhone representations) and both older reference endpoints, all with controlled mock metadata. Existing quality CI gate now includes these tests.

Local Node 24 results: new regression 19/19; existing reference tests Free 47/47, Pro 43/43, iPhone 47/47; cross-edition series and variant 11/11 each (33/33); full staged AI service regression 180/180. Shared source check passes all nine regions; iPhone copies and legacy helpers are byte identical. No real model calls, native device or fresh live image checks were made in this session. The prior staged real-photo and browser results remain evidence for their earlier revision, not proof of this latest patch. Need real photos, on-device OCR, comparison rendering and latency check before release approval. No change to billing or public routes.

Subscription readiness: prior staged billing workflow 51424182198 passed server verification and disposable entitlement database, but Android billing compile failed because Maven Central returned HTTP 429 on two dependency downloads. Verify compilation and actual Play sandbox entitlement lifecycle before enabling the existing agreed subscriptions; no paid purchase/test or production configuration change performed.
