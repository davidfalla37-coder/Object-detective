# 1 January 2027 — multi-angle comparison photo duplicate guard

Verified Google Play production 72 (1.30.27) available, released 31 December 2026 19:40; 178 countries/regions, as seen in Play Console on 1 January. Live source rollback reference: `release/play-1.30.27` at `e3dd8285be382853db2e55ba72239df6782a9661`.

Development base: `quality/combi-drill-recovery-20261231` at `1d9ae62f8d5bcde7f3c6c453f302cc577b51f5b2`. It contains the price boundary, subscription-access and drill recovery work and is six commits ahead of the release. Previous offline comparison and replay jobs 53058588931 and 53058588939 succeeded. Fresh preview photo responses from run 53058223367 are retained in the repository for offline replay. Do not rerun inference or alter billing.

Evidence: `preparePhotoEvidence` generates signatures, but the confirmed photo-set cache returns before it and Recents restores new File objects without executing it. `loadVisualReference` otherwise checks only the displayed first original. A comparison image of another original angle can therefore appear as independent. Capture the existing tiny signature from the decoded image during `inspectPhoto`, including readable small images, for every accepted gallery/camera/restored file. Keep the normal preparation safeguard intact. No new photo decoding, API requests, model/price changes, or image storage.

Local baseline VM tests: 5 failed (one per shipped HTML); 6 controls passed. After the fix: 139/139 VM tests passed across signature ingress, Recents, evidence prompts and investigation deadline. iPhone copies are byte-identical.

Browser regression uses independent licensed real photo fixtures already in the project and injects two catalogue candidates to test duplicate rejection. It tests cached and newly restored files after reload; the second candidate is a synthetic test alternative, not a description of matching model accuracy. All external requests blocked. CI pending. No native package built; no production merge/deploy, billing activation or tester change.
