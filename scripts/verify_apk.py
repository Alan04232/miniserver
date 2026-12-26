"""Check real APK contents; manifest/signature verification additionally uses Android SDK tools."""
import hashlib
import pathlib
import sys
import zipfile

apk = pathlib.Path(sys.argv[1])
with zipfile.ZipFile(apk) as package:
    names = set(package.namelist())
    for name in ("libflutter.so", "libapp.so", "libminiserver_core.so"):
        path = f"lib/armeabi-v7a/{name}"
        assert path in names, f"Missing {path}"
        header = package.read(path)[:20]
        assert header[:4] == b"\x7fELF" and header[4] == 1, f"Not ELF32: {name}"
        assert int.from_bytes(header[18:20], "little") == 40, f"Not ARM: {name}"
    assert "AndroidManifest.xml" in names
    assert not any(n.startswith(("lib/arm64-v8a/", "lib/x86_64/")) for n in names)
print(f"Verified ARMv7 native libraries, {apk.stat().st_size} bytes")
print(f"SHA256 {hashlib.sha256(apk.read_bytes()).hexdigest()}")
