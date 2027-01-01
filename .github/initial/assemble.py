"""Reassemble the locally signed updater release using identical ZIP entry data."""
from pathlib import Path
from hashlib import sha256
from base64 import b64decode
import json, zlib
source = Path('candidate/HELIX-arm64.apk').read_bytes()
if sha256(source).hexdigest() != '71de12c648bec70cee9822c660fbba030c403fdcf81a5e26a8f13e456b564ffd':
    raise ValueError('Unexpected build candidate')
ops = json.loads(zlib.decompress(b64decode(Path(__file__).with_name('signed.delta').read_bytes())))
apk = b''.join(b64decode(op) if isinstance(op,str) else source[op[0]:op[0]+op[1]] for op in ops)
if sha256(apk).hexdigest() != 'f354a484481d1e0b3244da5ef59a55f7c5bcd45f648dc8a9b7a593a98a6b7f24':
    raise ValueError('Signed APK digest mismatch')
Path('HELIX-arm64.apk').write_bytes(apk)
