"""Reassemble the locally signed updater release using identical ZIP entry data."""
from pathlib import Path
from hashlib import sha256
from base64 import b64decode
import json, zlib
source = Path('candidate/HELIX-arm64.apk').read_bytes()
if sha256(source).hexdigest() != '4637fea17f9f277d4c5632ee12ac5061c6a5f93988f54eb977f9a026c86ffae7':
    raise ValueError('Unexpected build candidate')
ops = json.loads(zlib.decompress(b64decode(Path(__file__).with_name('signed.delta').read_bytes())))
apk = b''.join(b64decode(op) if isinstance(op,str) else source[op[0]:op[0]+op[1]] for op in ops)
if sha256(apk).hexdigest() != '38629bdd0bf8b1e1cf77189602ff72b2fc72a87f3eb4a0d5bb06d3175b36f79c':
    raise ValueError('Signed APK digest mismatch')
Path('HELIX-arm64.apk').write_bytes(apk)
