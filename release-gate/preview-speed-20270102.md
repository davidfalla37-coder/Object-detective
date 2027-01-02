# Object Detective preview deployment · 2 January 2027

Android Free uses investigate-object-preview (63 → 64 → 65). Android Pro and iPhone use investigate-object-free-preview (73 → 74 → 75) for identification. Both functions were read back and verified active, with the same dependencies and JWT settings. The Play 1.30.28 AAB uses investigate-object, which remained at version 49 with unchanged checksum.

## Identical requests, seconds

| Photo | Client | Baseline | Vehicle grouping only | Final |
|---|---|---:|---:|---:|
| Goldcity keyed padlock | Free | 12.386 | 10.288 | 9.106 |
| Circle cutter and drawing compass | Pro | 9.286 | 14.425 | 8.089 |
| Box grater | iPhone | 10.059 | 11.345 | 8.126 |
| Meopta binoculars | Free | 10.203 | 11.431 | 9.154 |

Four independent photos, one request per stage per photo. Browser-generated payloads were byte-checked and sent via curl. No OCR hints. Mean request duration fell from 10.483 to 8.619 seconds. Mean upstream duration fell from 7.498 to 5.962 seconds. Network and server variance apply. The final server constructs the case summary and follow-up from existing evidence. It preserves vehicle safety fields and rejects malformed groups.

Correct broad types in all four final results. The binoculars' exact model remains unverified. The mixed-tool photo illustrates only the drawing compass. Each final response was replayed on all three development clients in Chromium at 390 px width with external reference searches disabled. All 12 displayed distinct, credited examples and passed rapid zoom switching. No handset installation, store update or general accuracy guarantee. 587 selected automated checks passed. Six additional adapter checks passed against the patched deployment sources with a model double.

## Release and rollback

The development sources contain additional changes that were not deployed. The adjacent patch records the exact change applied to each existing preview index.ts, relative to the functions directory. Before reversal verify active versions, file hashes and unchanged dependencies. Reverse the patch only against the matching deployed source. Preserve all original files and auth settings when redeploying.

- investigate-object-preview 65 SHA-256 95ebe513c0af07f85850ace475962254b8e12b23e8ffc99bfbc5015962d13040
- investigate-object-free-preview 75 SHA-256 a8da8f2b73e58ca0e952fab121086f43541821c0d7a13dd58aaaca76468f8068
