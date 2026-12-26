# Troubleshooting

- Bot silent: check positive owner ID, private chat, matching sender, saved bot token, network and service status. Groups and forwarded messages are intentionally rejected. Telegram 401/403 requires credential/access correction. 429 honors Retry-After and backoff.
- AI unavailable: check the locally saved OpenRouter key, quota and configured models. Reservations remain charged after ambiguous failures; `/usage` explains the local estimate. Free model availability is not guaranteed. See https://openrouter.ai/docs/api_reference/limits .
- Missing headlines: feeds may fail, redirect, or have no titles matching configured filters. HTTPS redirects are rejected. `/news` returns sourced headlines without AI; scheduled duplicate suppression persists across restarts.
- Delayed reminders: verify network, timezone and MIUI restrictions. Offline messages are queued; the bounded outbox can drop old messages if it fills.
- Build fails: use the pinned workflow and examine the first failing step. `tool/bootstrap.sh` regenerates Android host files; modify `platform/android/` rather than ignored generated copies. Local Windows shells should dot-source `scripts/workspace-env.ps1` before tools run.
- APK will not install: compare actual OS/API, ARMv7 ABI, signature and installed version. Never uninstall without understanding that it removes app data. An evaluation signing key can differ across CI runs.
- Service stops on newer Android: Android service runtime/boot rules are real restrictions, not a networking error. Reopen the app when required. Do not infer device compatibility from simulated tests.
- Secrets unreadable after restore: re-enter only MiniServer credentials locally. Keystore keys are bound to the app/device and are not recoverable from copied ciphertext.
