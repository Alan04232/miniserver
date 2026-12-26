# MiniServer

A **Flutter + Rust + native Android** lightweight, local, Telegram-controlled headless assistant. This is an independent open-source-style project, not a ChatGPT or HELIX integration.

## Capabilities

- Telegram outbound HTTPS long polling; no public IP, hosting, port forwarding, or incoming server required.
- OpenRouter AI for `/ask` and headline-based briefing, default `openrouter/free` (free-model router, subject to provider quotas).
- Scheduled news at 07:00 and 16:30 **Asia/Kolkata** (editable in app or Telegram).
- News headlines with source URLs from BBC Technology, NASA, Hacker News. Feeds may change and may be unavailable.
- `/status`, `/battery`, `/news`, `/briefing`, `/ask`, `/usage`, `/model`, `/schedule`, `/setmorning`, `/setevening`, `/setbudget`, `/help`.
- Battery percentage, charging, battery temperature, free memory and storage, uptime, daily AI token usage.
- Background Android foreground service, optional autostart on reboot; OEM restrictions can stop it.
- Rust `armeabi-v7a` JNI module for fast RSS title fingerprint/deduplication, Java fallback.
- Android Keystore AES/GCM storage for API tokens; no credentials in Git or build artifacts.
- Only messages from the configured authorized Telegram chat ID are processed. No arbitrary shell commands.

## Build (on a development machine with Flutter, Android SDK, JDK 17, Rust + cargo-ndk)

```sh
bash tool/bootstrap.sh
rustup target add armv7-linux-androideabi
cargo install cargo-ndk --locked
cargo ndk -t armeabi-v7a -o android/app/src/main/jniLibs build --release --manifest-path core/Cargo.toml
flutter analyze
flutter test
flutter build apk --release --target-platform android-arm --split-per-abi
```

The APK will be under `build/app/outputs/flutter-apk/app-armeabi-v7a-release.apk`. You can also download it from the **Build MiniServer APK** GitHub Actions run once it passes.

### Important compatibility note

Modern Flutter requires Android **7.0 / API 24 or later** for this build. The Redmi 4A may have Android **6.0** firmware, in which case the APK **cannot install**. Verify the actual installed Android version first. If it is Android 6, an Android-6-compatible native Kotlin/Java variant is required; do not attempt to bypass the requirement or flash firmware simply for this app.

## First-run setup

1. Install APK through the Android installer or authorized ADB, open it and grant notification permission if prompted.
2. Create your own Telegram bot using BotFather and obtain its token.
3. Obtain your authorized Telegram **chat ID**; do not publish it in the repository.
4. Create your own OpenRouter API key; enter it in the app (not GitHub).
5. Enter bot token, OpenRouter key, chat ID; save and start the server.
6. Allow the app's **autostart** and **unrestricted battery** permissions if the phone supports them. Keep Wi-Fi and a safe charging power source active.
7. Use `/help` from the authorized Telegram chat to see supported commands.

**A damaged display and disabled USB debugging still block first-time APK installation and permissions.** Flutter, Rust, GitHub Actions, or Codex cannot silently enable USB debugging or install an app on a locked phone. Use a temporary compatible display or another legitimately authorized path to configure the phone.

## Architecture

- `lib/main.dart`: small Flutter on-device setup/dashboard.
- `platform/android/.../MainActivity.kt`: Flutter ↔ Android control channel.
- `platform/android/.../ServerService.kt`: actual Telegram, RSS, scheduling, AI logic in a low-RAM foreground worker.
- `platform/android/.../SecretStore.kt`: hardware-backed Android Keystore encryption when supported.
- `platform/android/.../SystemReport.kt`: Android telemetry.
- `core/src/lib.rs`: Rust JNI RSS deduplication helper.
- `tool/bootstrap.sh`: generate Android host and overlay Kotlin files.
- `.github/workflows/android.yml`: test, cross-compile Rust, build APK and publish workflow artifact.

## Safety / known limits

- GitHub Actions creates a **debug-key-signed release APK for evaluation** under Flutter's default template signing, not a production keystore release. Configure stable private signing before publishing auto-updates; updating an app built with a different signing key may require uninstall/reinstall.
- The phone needs initial authorized access for installation; ADB and Fastboot were not detected in the earlier diagnostics.
- Telegram outages or Wi-Fi loss prevent instant notifications; no external independent watchdog is included in this MVP.
- Battery health is not measured; temperature is battery sensor temperature, not necessarily CPU temperature.
- AI usage tracking uses API-reported token counts or estimates; free-model rate limits still apply. Avoid setting paid model IDs unless you accept charges.
- This MVP has no remote arbitrary code execution or OTA installation. Updates should be built and installed through a trusted signed release process.
- Android versions and manufacturers restrict background services differently; continuous 24/7 operation cannot be guaranteed.
- The app uses third-party RSS feeds, Telegram and OpenRouter. News headlines and prompts are transmitted to the AI provider only for the `/briefing` and `/ask` features.
- Respect power and battery safety; do not leave a swollen or overheating phone permanently charging.

## Development

See [CODEX_PROMPT.md](CODEX_PROMPT.md) for a full follow-up engineering prompt. No personal names, emails, API keys or personal data are embedded in this project.
