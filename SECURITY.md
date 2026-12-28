# HELIX Android security design — 0.2.0

Scope: defensive source/config review of the Android client, RSS GitHub workflow and Firestore rules. No external hosts were scanned or attacked. This is not a penetration test or proof of zero vulnerabilities.

| Finding in prototype | Mitigation in 0.2.0 |
|---|---|
| HTTP links and broad URL acceptance | HTTPS-only public-domain link validation; no native arbitrary URLs; confirm external browser departure. |
| Automatic redirects on API requests could forward credentials or bodies | Android-only native `HttpsURLConnection`, explicit exact API host/path/method/credential checks, no redirects, standard TLS validation. RSS/AI Python requests disable redirects. |
| Automatic remote news images could track the user or access arbitrary destinations | Approved image host suffixes only; user taps to load; native anonymous fetch with MIME, byte/pixel limits and no redirects, then local data URI. Non-approved images are omitted. |
| Unbounded or slow responses could exhaust CPU/memory | Native timeouts, request and response limits, image bounds; Firestore page cap; bounded and timed feed reads, reject DTD/entity and null-byte content. |
| RSS parsing and service credentials in same process | Separate GitHub jobs/runners for public feed parsing, AI summarization, and Firebase publishing (deduplication stays inside the private publish job). Only the applicable step receives its credential; public article metadata artifacts expire after 1 day; no database-derived selection is uploaded. Never use this pipeline for private emails/content. |
| Cross-account caching | Cache ownership check on startup; clear cached private news on sign-out or account change. |
| Android automatic backup of local data | Explicitly disable backups, exclude data transfer with Android extraction rules, keep tokens/API secret in SecureStore; chat/tasks remain app-private local storage, not independently encrypted. |
| Mutable CI action references | Official action commits pinned, least-privilege GITHUB_TOKEN, checkout credentials not persisted; opt-in automation, dependency audits, Dependabot. |
| Public project repository | No user credentials or personal data committed. Firebase rules deny all other reads/writes, permit news reads only to owner; server IAM bypasses rules, so use a dedicated least-privilege credential. |

## Trust boundaries
Android calls only OpenRouter, Google Identity Toolkit, Secure Token and Firestore through the credential-aware native transport. Approved image hosts are separate, anonymous, opt-in. No local listener or port forward is present. Browser links leave the app without passing credentials. HTTPS rejects cleartext/downgrades, uses Android system CAs and default hostname validation; no user-added certificate or insecure trust override. DNS resolution is delegated to the platform; fixed host allowlists reduce destination risks but do not constitute DNS pinning. Certificate pinning is not implemented for rotating third-party services. The native transport is necessary; Expo Go cannot perform these calls.

## Deployment checks still required
- Firebase: stay on Spark, use production deny-by-default rules in `firebase/firestore.rules`; verify cross-user denial with Emulator Suite or two controlled test accounts. Configure restricted Firebase API key, appropriate Identity Toolkit quota, strong unique password and monitor sign-in abuse. The Firebase web API key is a project identifier, not authorization. Admin IAM is broader than Firestore client rules; use a dedicated service account and rotate any long-lived key. Prefer workload identity federation when feasible. App Check is not implemented. Do not enable test-mode rules.
- OpenRouter: use a dedicated revocable key, free-only model variants, no paid add-ons. The provider receives selected chat text or public article excerpts; review its data policy, avoid sensitive data. Only pass keys through SecureStore/GitHub Secrets. Do not share keys in chat or repository.
- Build: standard Linux workflow runs JS/Python tests, Java policy tests, npm production dependency advisory gate, generated and APK manifest checks, signature verification. Python workflow runs pip-audit prior to credential use. No dependency audit result or native APK is claimed until CI runs. Reproducible dependency lockfiles and formal software composition analysis remain to be completed; currently ranges resolve at build time. Update/verify dependencies after advisory results; do not bypass failing checks.
- Test on an Android device: confirm cleartext, redirect and invalid-certificate requests fail with a controlled test service; verify valid API requests, Firebase isolation, image behavior and notification delivery. A device network test is outstanding. Check Android/Expo/RN advisories and OS updates. Device compromise/root may expose app-private data; backups are off but vendor-specific behavior varies.
- News links are untrusted; browsers may redirect or track visits after the user opts in. Images from approved domains are not guaranteed to be non-tracking; IP is visible when loading. No private source data is sent to the public-feed jobs or stored as artifact. Public items may be summarized again before private deduplication (at most two AI batches per run). Gmail/Calendar, FCM and cross-device task synchronization remain unimplemented; reassess their permissions before enabling.
- Test APK uses development signing (not a secure long-term signing identity). Distribute a production build only with your private, persistent signing key and verified APK signature. Never publish the signing key; generate one yourself and store it securely. The APK has no safety-critical alarm guarantees.

References:
- Android network security configuration: https://developer.android.com/privacy-and-security/security-config
- OWASP MASWE-0027: https://mas.owasp.org/MASWE/MASVS-NETWORK/MASWE-0027/
- OWASP SSRF prevention: https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
- Firebase security checklist: https://firebase.google.com/support/guides/security-checklist
- Firebase API key restrictions: https://firebase.google.com/docs/projects/api-keys

### Stable APK updates
The release lookup is an unauthenticated GET to the exact repository-specific GitHub API path; no API keys or Firebase tokens are sent. The client accepts only stable semantic-version tags with an uploaded official APK asset and opens a fixed GitHub release page after confirmation. The Android installer enforces signing continuity; the helper does not download or install arbitrary executables. The production workflow separates dependency build, private signing, and release publication, checks the pinned certificate fingerprint, and publishes APK and certificate SHA-256 hashes. Restrict GitHub repository and signing-secret access, keep an offline signing-key backup, and never change the fingerprint as part of routine updates. This does not protect against compromise of the repository owner, trusted runner, or signing key.

### Dependency audit remediation
The original v0.3.0 APK runs were stopped by npm audit (nine findings including three high-severity). The lockfile now pins patched transitive packages for image-size, PostCSS, tar, glob and minimatch. Expo SDK 54's CLI (54.0.28) still expects the old tar stream API; the narrowly scoped, version-checked postinstall adapter uses tar v8's input API and retains the existing archive filters and checksum. Both build workflows use npm ci and retain the audit gate. Native Android project generation and manifest verification remain mandatory; no network security policy is bypassed.
