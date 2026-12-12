# Founding testers — lifetime Pro commitment

All approved development testers receive Object Detective Pro for life, including future Pro features, without subscription fees, expiry, or payment details. Ordinary customers must not be able to self-grant this entitlement. Never convert a founding tester grant to a paid subscription.

## Issuance and recovery
The owner maintains the approved tester roster privately; do not publish it or put personal details in Git. In the Object Detective Supabase project's SQL editor, the owner issues one unique recovery key per approved tester using:

```sql
select od_entitlements.issue_founding_tester();
```

Deliver each key individually and privately. A key is a bearer credential: do not share it or include it in logs, screenshots or public links. The database stores a SHA-256 hash, not the key. No account, email, phone, photo or history is collected by this system. Testers keep their key for reinstalls and new devices. If lost or compromised, the owner verifies eligibility using the private roster and replaces the credential; never revoke eligibility because a tester stopped testing or because a paid plan changed.

## Release gate
The server-side register and verification endpoint must be the authority for the complimentary tier. A local flag or test package is not a production authorization decision. Before enabling paid access on any platform, integrate the same verified founding-tester grant into the production entitlement resolver, with precedence over billing, and verify valid/invalid/replaced keys, reinstall and new-device recovery, no payment prompt, service outage handling, and separation from regular paid subscriptions. Current Pro preview remains usable without a key; do not lock out existing testers while distributing keys. Do not publish until every eligible tester has been provisioned or has a private recovery route, and all platform gates pass.

The register has no expiration field. The only revocation path is a credential replacement or explicit removal, not subscription state. Row-level security without public policies is intentional; only the server verification role can read the required hash fields and only the owner can issue grants.
