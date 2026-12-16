# Fixaroo pilot — preview only

Provider documentation: https://platform.fixaroo.co/docs (reviewed 16 Dec 2026).

Free parts search: GET /v1/parts/search, q required; optional brand/category/page/per_page. API key is server-side only, in FIXAROO_API_KEY. No key should be entered in source code or logs. Rotate any exposed key.

This commit is a tested-by-CI adapter candidate, not deployed or connected to the app. No live provider call made. The dedicated part-detail and fitment endpoints are documented as not available; VRM lookup is not on the free plan. No price unit or image licence assumed. No commercial permissions or data retention rights verified.

Activation gates: verify replacement key using a private authorized test; obtain commercial display and caching permissions; implement atomic account-wide daily quota (at most 100 requests total, preferably a smaller pilot limit), authenticated access and a server-side kill switch; use only identified public product names/codes, no photos/plates/VINs; verify response units and identity; test on devices. No paid plan or bulk scraping. Keep existing fitment checks and never treat search candidates as confirmed fitment. No production changes.
