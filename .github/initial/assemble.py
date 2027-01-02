"""Reassemble the locally signed updater release using identical ZIP entry data."""
from pathlib import Path
from hashlib import sha256
from base64 import b64decode
import json, zlib
source = Path('candidate/HELIX-arm64.apk').read_bytes()
if sha256(source).hexdigest() != 'e17965b5cb49a5c23413b290e25288184eb20831364f1039af540ce9f6c76e47':
    raise ValueError('Unexpected build candidate')
ops = json.loads(zlib.decompress(b64decode(Path(__file__).with_name('signed.delta').read_bytes())))
apk = b''.join(b64decode(op) if isinstance(op,str) else source[op[0]:op[0]+op[1]] for op in ops)
if sha256(apk).hexdigest() != '73aea0cd436d783eb170dd22cf7972586733e648a76fd087fb7da8a8d88f42d5':
    raise ValueError('Signed APK digest mismatch')
Path('HELIX-arm64.apk').write_bytes(apk)
