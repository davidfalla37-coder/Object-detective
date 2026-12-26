# Browser QA fixtures only

The five JPEG thumbnails are derived from the independently downloaded and SHA-1 validated real Commons photographs listed in manifest.json. Each image is credited to its author, with the source and the original Creative Commons Attribution-ShareAlike license link. Each derivative retains the original license. Modifications: auto-orientation, resize, strip metadata and JPEG recompression. No original photograph is redistributed here, no customer material is included, and these fixtures must never be packaged in the app, used as model training data, or passed off as exact-model evidence.

The original-photo download check remains separate. These reduced copies let browser regression tests exercise actual decoded images and zoom entirely offline instead of retrying a source that returned HTTP 429.
