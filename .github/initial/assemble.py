"""Reassemble the locally signed first release using identical ZIP entry data."""
from pathlib import Path
from hashlib import sha256
from base64 import b64decode
import json, zlib
source = Path('candidate/app-release.apk').read_bytes()
if sha256(source).hexdigest() != 'cb7d13c70f303fd6d1f1eede2d7bc5f9db6e1b8f4bbfed01e49beac1444bced4':
    raise ValueError('Unexpected build candidate')
ops = json.loads(zlib.decompress(b64decode(Path(__file__).with_name('signed.delta').read_bytes())))
apk = b''.join(b64decode(op) if isinstance(op,str) else source[op[0]:op[0]+op[1]] for op in ops)
if sha256(apk).hexdigest() != '1b78ee458853697993f40517ff78f211b84d16ad2903868e062e9b6ddf4d80df':
    raise ValueError('Signed APK digest mismatch')
Path('HELIX-arm64.apk').write_bytes(apk)
