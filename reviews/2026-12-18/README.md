# Preview validation, 18 December 2026

The public appliance review staged 3,957 distinct model codes in od_engineering_review.catalogue_candidates. They are excluded from identification pending usage and exact-image review. The public preview catalogue has 6,181 records. No public catalogue constraints were changed.

For the seven new product families use the appliance review workflow at 952d2aa81ec3dee1bae371727c052a4629fb32c8. Keep the first public-appliances.json as initial.json. Run review.mjs with a copy named raw.json. The second run at 9ab188063f5ca37873de5193289cfe4255982cd9 supplies the next raw.json for extended.mjs and enrich.py. Run scripts from a temporary root with the preview matcher under supabase/functions/_shared. These are local review steps. Exclude any existing ID or normalised model code across both tables before staging. Do not promote records without review.

The edge directory contains the changes relative to the deployed investigate-object-free-preview version 65. Version 66 includes the new module and the two changes in grouped.patch. Run node test.mjs beside the version 66 modules under Node 24. It uses simulated images and a mocked model response. It checks the distinction between evidence from adjacent photos and a model code that appears alongside the brand in a single photo.
