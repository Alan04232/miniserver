"""Reassemble the locally signed updater release using identical ZIP entry data."""
from pathlib import Path
from hashlib import sha256
from base64 import b64decode
import json, zlib
source = Path('candidate/HELIX-arm64.apk').read_bytes()
if sha256(source).hexdigest() != '13d87ea21b1a65b982c637a19048339f1e6a4f4419db294503e1f74d96d8b798':
    raise ValueError('Unexpected build candidate')
ops = json.loads(zlib.decompress(b64decode(Path(__file__).with_name('signed.delta').read_bytes())))
apk = b''.join(b64decode(op) if isinstance(op,str) else source[op[0]:op[0]+op[1]] for op in ops)
if sha256(apk).hexdigest() != 'a427d22bb6213a1924ad15e6d367c3737631cf4de53f11ea319734fd48d2dc86':
    raise ValueError('Signed APK digest mismatch')
Path('HELIX-arm64.apk').write_bytes(apk)
