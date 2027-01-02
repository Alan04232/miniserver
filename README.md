# HELIX — personal intelligence dashboard

An independent, single-user Android assistant. No Cloudflare, autonomous agent runtime, paid VPS or OpenAI subscription needed. Download the [signed Android update](https://github.com/Alan04232/miniserver/releases/latest/download/HELIX-arm64.apk) from GitHub Releases. See [SECURITY.md](SECURITY.md) for the threat model and outstanding tests.

## Working in source
- Public RSS is the default when Intel is enabled and Supabase is disconnected. The phone contacts NASA, GitHub Blog and arXiv directly on launch or resume when the cache is older than an hour, or on manual refresh. Publishers see the network request including your IP. No account or hosted database is needed. Excerpts are source text. Supabase uses a separate cache and replaces this feed when connected.
- Dark glass dashboard with a task completion dial, news feed with source URL and optional image, tasks and date-based local notifications.
- Separate local chat threads. Open the menu in Chat to switch, or use + for a new conversation. The app sends at most 12 messages from the active thread to OpenRouter on each AI request.
- Type `/remind in 30 min Review notes` to prepare a task offline. Review it and tap Add task. News and chat messages can also become drafts.
- Standalone Android implementation inspired by OpenBot workflows. No OpenBot server, desktop agent, or direct shell access is required.
- Android Keystore-backed encryption for tasks, chats and private news. Public RSS is cached separately. OpenRouter key and Supabase refresh credentials in Expo SecureStore.
- Free-only OpenRouter model discovery, chat, connection test and natural-language task drafts that require review before saving.
- Supabase email/password login and private news sync with row-level security.
- Python RSS collector with URL deduplication, optional batched AI summaries and source-excerpt fallback. GitHub Actions workflow is opt-in and runs twice daily.

## Start on your Windows/Android development machine
Install stable Rust for the build-time glass renderer and Node.js (22 LTS recommended), Android Studio/SDK if building locally, and an Expo-compatible environment.

```powershell
cd mobile
npm ci
npm run glass
npx expo install --check
npm test
npx expo start
```

Expo Go does not include the HELIX secure native transport. Use `npx expo run:android` with Android Studio/SDK configured for development, or install the standalone APK from GitHub Actions. The SDK is pinned to Expo 54 as a starting point; check `npx expo-doctor` and upgrade the SDK if your device tooling requires it. Date reminders are best-effort, depend on Android notification permissions and scheduling/battery policies; exact alarms and reboot restoration are not implemented. Don't use for safety-critical alarms.

In Settings, choose OpenRouter > Set up. Enter your own key, optionally discover models or test the connection, then save. Saved connections show only Edit and Delete. Edit opens empty credential fields. A blank OpenRouter replacement keeps the current key. Firebase requires sign-in again to replace the session. Delete clears the local connection and, for Firebase, cached articles. It does not revoke the provider key or delete cloud data. The test uses an API request. User-entered chat is sent to the selected OpenRouter model; Firebase email and password are used for sign-in only. On upgrade, the app removes legacy email, Firebase key, project and feed owner fields from ordinary workspace storage.

## Build the test APK on GitHub
Open Actions > Build HELIX Android APK > Run workflow (main). The standard Linux runner checks network policies and dependencies, generates an ARM64 standalone release-mode APK with development signing, verifies the manifest and signature, and uploads `HELIX-Android-arm64` for 14 days. Download the artifact after a successful run and extract `HELIX-arm64.apk`. No Expo account or Firebase credentials are needed for the build. This is a test build, not a Play Store release.

## Connect private news in v0.10.0
Open Settings → Supabase → Set up. In [Authentication → Users](https://supabase.com/dashboard/project/ldgvcemolcadgeztjxbl/auth/users), the project owner can add an app user with a unique password and Auto Confirm User for their own verified address. Return to HELIX and connect with that user. The dashboard password and secret keys do not belong in HELIX. Tap Intel → Sync to merge RSS with your latest 50 private stories. Removing the connection clears the local session and private cache, and leaves the remote copy in place. No Firebase data is migrated. Projects built from forks should use their own Supabase URL, publishable key and migration.

## Legacy Firebase collector (not used by the current Android app)
1. Create a Firebase project. Enable Cloud Firestore and email/password Authentication. Create your personal user via Authentication > Users.
2. In Firestore > Rules paste `firebase/firestore.rules` and publish. This allows only the owning authenticated user to read their news; client writes are blocked. Server Admin SDK uses IAM.
3. Register a web app in Project Settings to obtain the Firebase web API key and project ID (REST integration does not require a native google-services.json). Set GitHub Actions secrets `FIREBASE_PROJECT_ID` and `FIREBASE_WEB_API_KEY` before building to make this the default project. These two client values are readable in the APK. Protect data with Authentication and Firestore rules. In Intel choose Connect news, enter email and password, then verify. Without build defaults the form also requests the project ID and web API key. Existing sessions keep their saved project. HELIX never saves your password.
4. In GitHub repository Settings > Secrets and variables > Actions, add `HELIX_USER_ID` (Firebase auth user UID), `FIREBASE_SERVICE_ACCOUNT` (credentials JSON for a dedicated, least-privilege service account permitted to write/read Firestore), and optionally `OPENROUTER_API_KEY`. Never put them into commits or the app. Prefer short-lived federated credentials in future; do not use a broad owner key. This starter expects a service-account JSON key. If key creation is disallowed, don't bypass the policy.
5. Review `automation/sources.json` and `FEED_HOSTS` in `automation/collect.py` for the fixed HTTPS feed allowlist. Redirects are rejected; only known public feed hosts should be added. Set repository variable `HELIX_AUTOMATION_ENABLED` to `true` only when ready. Run Collect HELIX news manually from Actions, then use Sync in the Intel tab. The cron is best effort; it may be delayed.
6. Set a GitHub Actions spending limit / stop usage when budget is reached. Stay on Firebase Spark and use only OpenRouter free variants. External providers may change quotas.

## Automation local test
```sh
cd automation
python -m unittest test_collect.py
pip install -r requirements.txt
python collect.py --dry-run
```
Dry run fetches RSS and prints extracted articles, but does not call AI or write Firebase. The workflow separates collection, summarizing and publishing into separate runners. Intermediate artifacts contain only public article metadata. Feed availability and image rights vary; only display images provided by feeds when permitted. Source previews may be incomplete. AI summaries are based on the source excerpt, not full articles. News is cached locally; no remote notification sends are implemented yet.

## Next milestones
- Native FCM push delivery and notification permission handling (trusted workflow sender; never embed credentials).
- Cloud task/profile/chat sync with owner-scoped write rules and conflict resolution.
- Recurrence, improved timezone handling, alarm reliability and reboot recovery.
- Google Calendar and Gmail delegated OAuth with minimal scopes and explicit opt-in; job/research source configuration UI.
- Physical Android end-to-end testing.

Do not store confidential personal data in repo files or logs. GitHub Actions is not a continuously running server or a precise clock. This repository contains source code only. Keep private data and account credentials outside Git, particularly if the repository is public.

## Production Android release and in-app updates (v0.3.0)

The normal Android workflow builds a **development-signed test APK**, not a stable release. For production, use [Publish HELIX Android release](https://github.com/Alan04232/miniserver/actions/workflows/release.yml). The GitHub Actions runner builds, independently signs, checks the APK certificate fingerprint and final manifest, and publishes the APK plus checksum to GitHub Releases. No Firebase or OpenRouter credentials are needed to build.

For existing releases restore the original helix-release.p12 to %USERPROFILE%\.helix-signing before setup. Generating a new key breaks updates. One-time signing setup on your Windows computer (JDK and GitHub CLI installed, authenticated as repo owner):
```powershell
gh auth login
powershell -ExecutionPolicy Bypass -File scripts/setup-release-signing.ps1
```
The script generates or reuses a private PKCS12 key outside the repository. It uploads the keystore and password as GitHub Actions secrets and sets the public expected certificate fingerprint as a repository variable. Keep a secure offline backup; do not commit or share your private signing key. Alternatively, configure those two secrets and the fingerprint variable manually.

To publish after configuring the existing production signing key, on GitHub, open **Actions > Publish HELIX Android release > Run workflow**, select main, and check the run result. The APK appears under [Releases](https://github.com/Alan04232/miniserver/releases) only after a successful signing and verification run. For later releases increase both the semantic version in mobile/app.json and mobile/package.json and the Android versionCode; do not reuse tags or signing keys from other apps.

In HELIX, **Settings > App updates > Check for updates** queries only this repository's public latest stable GitHub release. It compares numeric versions, validates the official APK asset, and shows the download size. Starting with v0.5.0, tap Update to download the matching delta or the complete APK inside HELIX. If Android asks, allow installs from HELIX, return and tap Update again. Confirm the system prompt. Older versions need one manual APK update. Android checks package identity and signature on updates. If you previously installed a development-signed APK, Android will reject the production APK as an update; uninstalling deletes local task/chat data, so preserve important information first. Subsequent production builds must retain the same signing key and increase versionCode.

## Settings in v0.4.0

Customize HELIX controls visibility of Intel, Chat, AI task drafts and completed tasks. Hiding panels keeps local data and credentials. To delete a connection use its Delete button.

App updates checks the existing GitHub latest stable release API. The optional release-note marker below offers numeric preferences to compatible phones. Apply presets now replaces the previous settings, including old shortcuts. No executable payload, URLs or additional permissions are accepted. Application code updates continue to use a signed APK.

```
<!-- HELIX-PRESETS-1 {"revision":1,"minutes":[10,25,60],"stories":2} -->
```

Increment revision for a new offer. Use 1–4 unique whole minutes from 1 through 1440 and a Home story count from 1 through 5. Keep the marker on one line. Shortcuts fill a local date and time and do not schedule a reminder until Add task is pressed.
