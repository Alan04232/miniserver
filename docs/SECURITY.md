# Security

Only credentials entered locally for MiniServer are used. Android Keystore AES/GCM protects token ciphertext in private preferences. Hardware backing depends on the device and is not claimed without verification. Secrets never appear in status, events or HTTP error messages. Cloud backup is disabled. The APK has no bundled credentials. Blank secret fields preserve saved values.

The owner must be a positive Telegram user ID. Both private-chat ID and sender ID must equal it; groups, bots and forwarded messages are rejected. An unknown sender receives no response. Bot tokens, ownership and credentials cannot be changed through Telegram. Stop the service before changing local configuration. Changing owners is not a secure multi-user migration: explicitly clear old memory and reinstall if transferring the phone to another person.

All requests require HTTPS and reject redirects. Error bodies are discarded. External RSS declarations/entities are rejected and input is bounded. AI has no tool execution channel. Explicit settings changes, memory clearing and worker restart require confirmation. `/update` is informational; no downloaded code is executed or installed.

Saved notes, reminder text, cached answers and queued replies are stored in app-private SQLite, not separately encrypted. Explicit notes are sent as context for subsequent AI questions. Telegram and OpenRouter receive the content required for those features. Do not enter sensitive personal information into this evaluation application. App-private storage does not protect against a rooted/unlocked compromised OS.

The generated release build uses Flutter's evaluation/debug signing key unless stable release signing is supplied. It must not be represented as a production release. For repeatable upgrades, configure a stable private signing key via protected CI secrets, review certificate fingerprints, retain signed versions and install through the Android package installer. Never commit signing material. No signing keys have been requested or generated in source control.

Future update work: stable signing and certificate checks; reviewed release metadata; user-visible update notification; installer approval; versioned schema migrations and backups; tested rollback compatibility. No silent updates or unreviewed download execution.
