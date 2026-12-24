# Exact model evidence candidate — 24 December 2026

**Status: staged only; not approved for deployment.** Uses the source of the exact active production (v48), Android Free/iPhone shared identification (v73) and Pro support (v63) services. The preceding snapshot commit preserves all their actual deployed files for rollback; preview directories in the Christmas release source did not previously contain the full deployed versions. No app UI, barcode service, billing, history, packaged references or Android/iPhone build source is changed. Existing identity-v3 protocol and one primary GPT-6.2 Sol request are preserved. Production's previous battery/charger wording differed from the deployed previews; it is now aligned to allow a standalone battery or charger to have its own model label.

## Observed failure and change
On 24 December, all three actual service calls identified a plastic electronics project enclosure without a catalogue match, but one read the photo caption 1593KGY as 1598KGY. A photo caption is not independent evidence of the physical item's printed code.
- Structured model-evidence origin and literal transcription distinguish primary labels, packaging, captions, other components, serial/other marks, and visual families.
- The prompt rereads identifiers character by character (3/8, 0/O, 1/I/L, 5/S, 2/Z, punctuation and suffixes) and checks the literal reading against the returned code.
- The deterministic shared guard blocks ambiguous, non-primary and conflicting identifiers from exact claims and model-specific values/fitment. Explicit maker-and-model OCR on the same original photo catches digit-first disagreements, and a matching literal transcription can recover a wrong or missing structured code as a **likely**, not exact, candidate; a fresh label photo is requested. Evidence from separate photos or accessories cannot silently substitute.
- Valid main-item labels, broad object confidence, visual family references and catalogue verification with supported labels remain useful. Packaging alone cannot gain verified catalogue status. No additional model call, database schema, secret or photo-storage change.

## Verification
- The deployed baseline passed 127/128 of its old tests; the failing prompt parity assertion was traced to the above standalone battery/charger line. Candidate: **165/165** server-side tests passed (including 30 new cases across the three actual handler entrypoints, plus original-photo boundary and legacy-reference checks). Upstream model/DB calls mocked; one model call per request asserted; no paid investigations on the candidate.
- Existing 1.30.24 edition-specific source tests: Free 99/99; Pro 86/86; iPhone 79/79. Source-only tests expecting synthetic image bytes were not suitable for already packaged HTML; instead all six reference images per downloaded package were independently SHA-1 checked against approved file hashes (18/18).
- Neither physical-device behaviour nor fresh live-model improvement on the new prompt has been established. A regression pass is a release gate, not a guarantee of perfect identification.
- Run with Node 24: `bash scripts/verify-exact-model-accuracy.sh`. It performs no builds, releases, service updates, or model/API calls.

## Required approval and acceptance before live change
1. Verify the currently active deployed bundles still match the rollback snapshot, and check that the Google Play review is not affected.
2. Use a temporary isolated QA route or other authorized staging environment with the same secrets without exposing credentials. Run a bounded real-photo batch: enclosure caption, clear main label, ambiguous digit, watch family, accessory-vs-host, unknown item, and vehicle/part. Record actual broad/model accuracy, honest uncertainty, price/fitment, reference availability, and timing. No top-up or new spending.
3. Review evidence and require user approval before changing any shared live endpoint. Because the three apps already share the identity service, no app rebuild should be needed for this server-only change; confirmed-history locks may require a fresh investigation to exercise it.
4. Deploy in a controlled sequence, verify actual routes/compatibility and retain the rollback commit. If accuracy or existing functions regress, restore the exact previous service bundles rather than publishing a compensating app build.
