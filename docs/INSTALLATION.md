# Installation and setup

1. Verify the actual phone runs Android 7/API 24 or later. Model name alone does not establish the installed OS.
2. Obtain the APK and build report from a successful repository workflow. Compare its SHA-256 and signing certificate. CI artifacts currently use evaluation signing, so successive builds may not update one another in place.
3. Use the Android installer with legitimate interactive access, or ADB only if already authorized. The damaged display and disabled USB debugging currently block verified installation. A temporary working display may be needed. Do not unlock, flash, bypass authentication or erase the phone.
4. Open MiniServer. Enter only its Telegram bot token, OpenRouter key and the owner's positive Telegram user ID. Use a private conversation with the bot, not a group. Save, then start. The setup page preserves secrets when their fields are blank.
5. Allow notification permission where requested and enable MIUI autostart/background operation through available device settings. Verify operation with `/status`. After setup, no laptop is required for the app's network functions.
6. Use `/settings set topics robotics,semiconductor` and `/confirm` for keyword filtering. Set `jobQuery` to a comma-separated filter for jobs. Configure `morning`, `evening`, `budget`, `inputLimit`, `outputLimit`, `model`, `fallback`, `lowBattery`, `hotBattery`, `alerts` and `newsEnabled` similarly. Times use Asia/Kolkata.
7. `/schedule add 10 check battery` persists a reminder; `/schedule cancel ID` removes it. `/memory add ...` saves explicit context. `/memory clear` requires confirmation. `/logs` returns fixed diagnostic events, not prompts or credentials.

Backup/recovery: credentials must be re-entered after uninstall or device migration; Android Keystore ciphertext is not portable. There is currently no user-facing export/import facility. Preserve settings manually using `/settings` and explicit notes through `/memory` before migration. Do not assume uninstall preserves SQLite data. Automatic encrypted backup remains unfinished.
