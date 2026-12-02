# Object Detective iOS preview

This branch is isolated from Android releases. Reuse app/src/main/assets/index-2.html and the preview identification endpoint. Do not deploy or change the production backend.

Proposed wrapper: Capacitor iOS, with a separate bundle identifier com.objectdetective.app.iospreview (subject to Apple availability). Copy web assets into a dedicated web directory with index-2.html as index.html. Audit relative assets, network origin/CORS, camera and gallery permissions, local storage and external links. Replace AndroidOcr and AndroidScanner bridges with iOS Vision and barcode equivalents or explicit supported fallbacks. Test HEIC and multi-photo handling.

Build on a compatible macOS/Xcode runner only after checking available build minutes and obtaining approval for any cost. First compile for simulator without signing; this cannot be installed on a physical iPhone. For physical-device testing use Apple signing and TestFlight with an enrolled developer account and external beta review where required. Never commit signing credentials. No production release or automatic deployment.
