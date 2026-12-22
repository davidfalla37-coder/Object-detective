# Shared-edition source updates (staged, no build or deployment)

Current accepted build: 1.30.22 / code 69. The Free, Pro and iPhone
comparison releases have distinct platform packages and signed installers.
The main preview identity and barcode endpoints are shared; production
endpoints remain isolated from test endpoints.

This source-only utility establishes Free as the canonical source for eight
already-identical shared sections: reference validation, compatibility,
query planning, stored verified-reference checks, reference/history
presentation, barcode dispatch and lookup, and comparison zoom. iPhone is
derived in full from Free by the existing guarded web adaptation. Pro
retains its 15-photo limit, native evidence, specialist investigation,
repair/report features, billing, and platform-specific reference logic.

Run from this directory:
```sh
python sync_shared_editions.py check --free path/to/free/index-2.html --pro path/to/pro/index-2.html --ios path/to/ios/index-2.html
OD_FREE=path/to/free/index-2.html OD_PRO=path/to/pro/index-2.html OD_IOS=path/to/ios/index-2.html python test_sync_shared_editions.py -v
```
For the next shared change, check the three previously accepted source files
first, edit the relevant common code once in a new Free source, optionally
advance its two version markers, then:
```sh
python sync_shared_editions.py generate --free updated-free.html --baseline-free accepted-free.html --pro accepted-pro.html --ios accepted-ios.html --output coordinated-candidate
```

The output directory must not already exist. Source files are never
overwritten. Unexpected differences, missing/duplicate boundaries, and
edits to Free outside the managed sections cause an explicit failure.
Review changes outside the initial shared sections independently rather than
discarding Pro's unique functions. Run the existing system regression
suites on every new candidate. Coordinate Gradle version/code and a single
build set only after source review; production deployments and Play
publication still require separate release approval. Server-only changes to
a common service do not require new app binaries when the existing
response contract is preserved. A native or bundled app code change does.

This is a deliberately staged migration, not a claim that all three
existing source trees or deployment environments are already one app.
The next phase, after acceptance of 1.30.22, is to move the remaining
duplicated reference orchestration and identity presentation into shared
modules with explicit platform/tier adapters and connect the source gate
to the coordinated build pipeline. Android Free/Pro can ultimately be one
Play app with verified account entitlements. iPhone remains a separate web
test until the native iOS distribution decision.

Tests against the exact committed candidate files: current parity,
unchanged generation byte-identical, synthetic canonical edit propagates
to both other editions, Pro drift rejected, iPhone drift rejected, unshared
change rejected, missing anchors rejected. No actual product feature or app
binary changed.
