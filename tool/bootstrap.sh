#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Flutter platform template contains machine-generated Gradle/plugin wiring.
# Custom native components are kept in platform/android and applied after generation.
flutter create --no-pub --platforms=android --org dev.miniserver --project-name miniserver .
mkdir -p android/app/src/main/kotlin/dev/miniserver/miniserver
cp platform/android/app/src/main/AndroidManifest.xml android/app/src/main/AndroidManifest.xml
cp platform/android/app/src/main/kotlin/dev/miniserver/miniserver/*.kt android/app/src/main/kotlin/dev/miniserver/miniserver/
mkdir -p android/app/src/test/kotlin/dev/miniserver/miniserver
cp platform/android/app/src/test/kotlin/dev/miniserver/miniserver/*.kt android/app/src/test/kotlin/dev/miniserver/miniserver/
# Flutter creates a default Kotlin MainActivity; replace by our overlay above.
# Set minimum Android API 24 (Flutter platform requirement for current versions).
python3 - <<'PY'
from pathlib import Path
path=Path('android/app/build.gradle.kts')
if not path.exists():
    raise SystemExit('Expected Flutter Kotlin Gradle template missing; inspect flutter create output')
s=path.read_text()
s=s.replace('minSdk = flutter.minSdkVersion', 'minSdk = 24')
s=s.replace('minSdk = 21', 'minSdk = 24')
s=s.replace('ndkVersion = flutter.ndkVersion', 'ndkVersion = "28.2.13676358"')
if 'isCoreLibraryDesugaringEnabled' not in s:
    s=s.replace('compileOptions {', 'compileOptions {\n        isCoreLibraryDesugaringEnabled = true')
if 'robolectric' not in s:
    s += '''
android {
    testOptions { unitTests.isIncludeAndroidResources = true }
}
dependencies {
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.5")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.14.1")
}
'''
path.write_text(s)
PY
flutter pub get
