# Private AI photo envelope acceptance — 29 December 2026

Base: `2d1f46d064810d225d43c7c42227251a5f77d798` (quality/ocr-ingress-20261228), which already includes the native checkout, account and private-gateway staging. No customer-facing route or configuration changed.

## Fault reproduced and fixed
The private AI handler used only a data URL regex. An invalid base64 value such as "A" and a JPEG containing only start/end markers could pass the image test and authorize a reserved investigation before the actual model pipeline encountered unusable data. This is a staged-route defect, not proof of an actual customer charge or production issue.

The private handler now checks canonical base64, MIME-matching JPEG frame/scan markers and nonzero dimensions, PNG header/chunk bounds and terminating data, or the WebP RIFF/chunk/frame envelope. A bad image in a mixed direct or grouped request rejects the entire request before authorization. Accepted image bytes and existing OCR/model evidence are unchanged. This is bounded structural screening, not a full image decode, decompression, visual-quality assessment, or protection against every malformed image. WebP animation is excluded by the still-frame requirement; the current native/web clients prepare still JPEGs. No change to photo count limits, existing public routes or payment configuration.

## Verified local tests
- Retrieved server source, real licensed input thumbnails and current Pro grouping source at exact base revision; Git blob hashes matched.
- Baseline full server suite 85/85, newly expanded focused suite against original implementation 12/13 (new malformed-photo check failed, returning HTTP 200 instead of 400).
- Fixed full server suite **88/88**, including direct Free/iPhone-shaped and grouped 6–15 Pro inputs, no-OCR paths, original licensed meter/derailleur/sewing JPEG transport fixtures, small generated baseline/progressive JPEG, RGB/alpha PNG and lossy/lossless WebP fixtures, malformed encoding/headers/truncation and invalid photo in mixed requests.
- Tests use mocked authorization/model callbacks and no real model/AI, physical devices, payment, build or production activation. No new provider spend. CI intentionally skipped.
- Android native gateway and corresponding WebView integration remain unconnected. Next stage is the disabled native transport bridge, fail-closed routing for identification/chat/repair and lifecycle testing; then device, actual fresh photo model inference, verified checkout/restore and merchant/configuration acceptance. Do not publish or activate payments without approval.

