# HELIX — personal intelligence dashboard

An independent, single-user Android assistant. No Cloudflare, autonomous agent runtime, paid VPS or OpenAI subscription needed. Android-only v0.2.0 security milestone, **not a production-ready APK**. See [SECURITY.md](SECURITY.md) for the threat model and outstanding tests.

## Working in source
- Dark mobile dashboard, news feed with source URL and optional image, tasks and date-based local notifications.
- Local persistence for tasks, chats, and cached articles; OpenRouter key and Firebase refresh credentials in Expo SecureStore.
- Free-only OpenRouter model discovery, chat, connection test and natural-language task drafts that require review before saving.
- Firebase email/password login and authenticated news download, plus private Firestore rules.
- Python RSS collector with URL deduplication, optional batched AI summaries and source-excerpt fallback. GitHub Actions workflow is opt-in and runs twice daily.

## Start on your Windows/Android development machine
Install Node.js (22 LTS recommended), Android Studio/SDK if building locally, and an Expo-compatible environment.

```powershell
cd mobile
npm install
npx expo install --fix
npm test
npx expo start
```

Expo Go does not include the HELIX secure native transport. Use `npx expo run:android` with Android Studio/SDK configured for development, or install the standalone APK from GitHub Actions. The SDK is pinned to Expo 54 as a starting point; check `npx expo-doctor` and upgrade the SDK if your device tooling requires it. Date reminders are best-effort, depend on Android notification permissions and scheduling/battery policies; exact alarms and reboot restoration are not implemented. Don't use for safety-critical alarms.

Open Settings, paste your own OpenRouter key, tap Save key, discover free models and optionally Test connection. The test uses an API request. User-entered chat is sent to the selected OpenRouter model; no private email is collected or sent in this version.

## Build the test APK on GitHub
Open Actions > Build HELIX Android APK > Run workflow (main). The standard Linux runner checks network policies and dependencies, generates an ARM64 standalone release-mode APK with development signing, verifies the manifest and signature, and uploads `HELIX-Android-arm64` for 14 days. Download the artifact after a successful run and extract `HELIX-arm64.apk`. No Expo account or Firebase credentials are needed for the build. This is a test build, not a Play Store release.

## Firebase (Spark, no billing upgrade)
1. Create a Firebase project. Enable Cloud Firestore and email/password Authentication. Create your personal user via Authentication > Users.
2. In Firestore > Rules paste `firebase/firestore.rules` and publish. This allows only the owning authenticated user to read their news; client writes are blocked. Server Admin SDK uses IAM.
3. Register a web app in Project Settings to obtain the Firebase web API key and project ID (REST integration does not require a native google-services.json). In HELIX Settings enter these, your email/password and Connect Firebase. Password is not persisted.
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
- Android end-to-end testing, dependency lockfile and signed APK release.

Do not store confidential personal data in repo files or logs. GitHub Actions is not a continuously running server or a precise clock. This repository contains source code only. Keep private data and account credentials outside Git, particularly if the repository is public.
