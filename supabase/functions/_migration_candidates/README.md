# Deployed-source migration candidates

These candidate directories were captured from the Object Detective Supabase project on 13 December 2026 before changing model selection and response parsing. They retain the server-only identity-v3 and accessory conflict safeguards absent from some repository revisions. They are not deployed and must not be deployed over existing endpoints before actual photo accuracy, speed, model access and usage tests pass. The original branch implementations are retained separately. The production, preview and free preview routes remain unchanged.

For the direct engine, OD_DIRECT_USE_SOL=true restores the prior Sol model for a controlled comparison; Terra is the candidate default. No API keys are stored in this change.
