# 1 January 2027 — multi-angle comparison photo duplicate guard

Verified Google Play production 72 (1.30.27) available, released 31 December 2026 19:40; 178 countries/regions, as seen in Play Console on 1 January. Live source rollback reference: `release/play-1.30.27` at `e3dd8285be382853db2e55ba72239df6782a9661`.

Development base: `quality/combi-drill-recovery-20261231` at `1d9ae62f8d5bcde7f3c6c453f302cc577b51f5b2`. It contains the price boundary, subscription-access and drill recovery work and is six commits ahead of the release. Previous offline comparison and replay jobs 53058588931 and 53058588939 succeeded. Fresh preview photo responses from run 53058223367 are retained in the repository for offline replay. Do not rerun inference or alter billing.

Evidence: `preparePhotoEvidence` generates signatures, but the confirmed photo-set cache returns before it and Recents restores new File objects without executing it. `loadVisualReference` otherwise checks only the displayed first original. A comparison image of another original angle can therefore appear as independent. Capture the existing tiny signature from the decoded image during `inspectPhoto`, including readable small images, for every accepted gallery/camera/restored file. Keep the normal preparation safeguard intact. No new photo decoding, API requests, model/price changes, or image storage.

Local baseline VM tests: 5 failed (one per shipped HTML); 6 controls passed. After the fix: 139/139 VM tests passed across signature ingress, Recents, evidence prompts and investigation deadline. iPhone copies are byte-identical.

Browser regression uses independent licensed real photo fixtures already in the project and injects two catalogue candidates to test duplicate rejection. It tests cached and newly restored files after reload; the second candidate is a synthetic test alternative, not a description of matching model accuracy. All external requests blocked. CI passed (see below). No native package built; no production merge/deploy, billing activation or tester change.

## Verified CI — 1 January 2027

- Exact code commit: `58738ee8f1e2fb519e306edca481d9fbd8411857`; [GitHub Actions 53112955035](https://github.com/davidfalla37-coder/Object-detective/actions/runs/53112955035) concluded success, job 164470759037.
- 714/714 source, catalogue, billing and shared boundary automated tests passed, zero failed. iPhone wrapper parity verified.
- Baseline browser reproduced the duplicate on both paths in all three editions (6/6); fixed browser skipped it and displayed the alternative in all six, with independent zoom, no AI requests, History retained and clean reset.
- 30 offline comparison examples, 36 evidence/reset checks, nine real-photo response replays (three inputs × three editions), and six mocked iPhone billing screens passed. In the nine replays the two pictures were both visible in 43–61 ms after result render; median preparation was 12–33 ms without native bridge and 24–65 ms with a bridge stub. Not a network/model speed measurement or a new model-identification test. The reference examples are object-type comparisons and explicitly not exact model matches.
- New real inference, physical handset camera/zoom/OCR, native scanner and live billing/store validation not executed in this run. No fresh API usage, builds, deployment or store change. Hold the coordinated release until live preview inference/handset checks and subscription gates are verified.
