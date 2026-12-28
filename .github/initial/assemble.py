"""Reassemble the locally signed settings update using identical ZIP entry data."""
from pathlib import Path
from hashlib import sha256
from base64 import b64decode
import json, zlib
source = Path('candidate/HELIX-arm64.apk').read_bytes()
if sha256(source).hexdigest() != '52c6ed1da66b5b8ddb09fc0a14ef0e5ea19ccc48065d78b649c5ae3ff196b60c':
    raise ValueError('Unexpected build candidate')
ops = json.loads(zlib.decompress(b64decode(Path(__file__).with_name('signed.delta').read_bytes())))
apk = b''.join(b64decode(op) if isinstance(op,str) else source[op[0]:op[0]+op[1]] for op in ops)
if sha256(apk).hexdigest() != '49507868b9832dc469c7d1e44f10d0072e673f662a86ef5f3d3fe2a352f7f3f8':
    raise ValueError('Signed APK digest mismatch')
Path('HELIX-arm64.apk').write_bytes(apk)
