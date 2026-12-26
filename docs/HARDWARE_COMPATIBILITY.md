# Hardware compatibility

Target requested: Redmi 4A, Snapdragon 425, 2 GB RAM, ARMv7. Actual device Android version, installed firmware, sensors, MIUI settings and sustained performance have **not** been verified; no authorized device is connected.

The build pins Flutter 3.38.5 for reproducibility, uses minimum SDK 24, JDK 17, NDK 28.2.13676358 and `armv7-linux-androideabi`. Java time APIs are core-library-desugared for API 24/25. Native APK verification checks ELF32 ARM copies of Flutter, Dart AOT and Rust libraries; CI additionally checks manifest metadata and signature.

Current Flutter documentation lists Android API 24 and later and Arm32 support: https://docs.flutter.dev/reference/supported-platforms . Flutter 3.35 raised the minimum to API 24: https://flutter.dev/blog/whats-new-in-flutter-3-35 . Android 6/API 23 cannot run this build. A historical Flutter version supporting API 23 would require a separate dependency/toolchain evaluation and would lose subsequent engine fixes; switching to native-only would change the requested stack. Neither workaround has been silently applied. The pinned toolchain also requires ongoing security review and update testing.

Android 15+ limits dataSync foreground-service runtime and prohibits this service type from starting at boot. MiniServer handles the timeout by stopping, and asks for manual launch after boot on those versions. It does not bypass the restriction. See https://developer.android.com/develop/background-work/services/fgs/timeout and https://developer.android.com/develop/background-work/services/fgs/service-types . Continuous 24/7 behavior is therefore not supported on every Android release.

MIUI may terminate even a foreground service or block autostart. Doze, connectivity loss and OEM restrictions can delay reminders. Boot and process recovery must be tested on the actual phone. Battery level/temperature/voltage, RAM, storage, uptime, Wi-Fi RSSI and validated connectivity use Android APIs. CPU temperature/utilization remain unavailable rather than guessed. Unsupported metrics display unavailable. No RAM, CPU, battery drain or thermal benchmark is claimed.
