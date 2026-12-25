# Paid release gates — Object Detective (staging only)

Existing production app remains unchanged. Do not accept payment until all gates pass.

- Existing Android identification, barcode, reference comparison and history pass device tests.
- Pro signed test APK passes all specialist, commercial and repair tests; actual 15-photo tests required.
- Play Console monthly £7.99 and annual £69.99 plans; real price and terms from Play, not hardcoded checkout.
- Connect authenticated checkout, purchase verification, expiry/revocation and restore to the existing app package.
- Founding tester lifetime grants must be verified and honoured without requiring a purchase.
- Enforce usage on the server before AI invocation, not just in browser storage. Free 3 / Pro 30 monthly units. Proposed conservative rule: each separately requested paid AI follow-up consumes a unit; disclose this clearly before selling and confirm actual unit economics. Non-AI barcode lookup, calculations, inventory, reports and collections do not consume units.
- Staged SQL reserves a unit atomically per authenticated opaque account per UTC calendar month. Entitlement boolean comes only from trusted server verification, never the client. Upgrade does not reset usage. No user photos/text stored in quota records. Define retention and deletion before deployment.
- Quota SQL is a foundation only. A real authenticated AI gateway, verified entitlement integration, aggregate spend/rate safeguards, privacy controls and failure handling are outstanding. Existing public AI routes cannot be considered protected by this schema alone.
- Test purchase success, cancellation, pending payment, refund, renewal, account restore and denial for invalid tokens. Use Play license testers before live checkout.
- Measure actual Pro AI costs and set a sustainable budget before launch.
- Never publish a preview APK or enable live charges before acceptance checks.

25 December 2026 checkpoint: Play release 71 (1.30.24) is still in review. A separately staged billing workflow passed Android checkout compilation, DB tests, and server verification. The billing source is carried forward into this candidate without merging the older diverged application tree; actual licensed test checkout, restore, lifecycle revalidation and authenticated gateway wiring are not yet demonstrated. Google Payments merchant profile is the next owner-only console prerequisite. No production billing flag or database migration was enabled. The 3/30 limits above are proposals, not agreed subscriber terms.
