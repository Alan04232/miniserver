"""Make a bounded, data-only ZIP-entry delta for the Android system installer."""
import gzip, hashlib, struct, sys, zipfile
from pathlib import Path

def start(data, info):
    offset = info.header_offset
    return offset + 30 + sum(struct.unpack_from('<HH', data, offset + 26))

def create(source, target, output):
    a,b = Path(source).read_bytes(),Path(target).read_bytes()
    with zipfile.ZipFile(source) as old,zipfile.ZipFile(target) as new,gzip.open(output,'wb',compresslevel=6) as f:
        f.write(b'HXAPK001'+hashlib.sha256(a).digest()+struct.pack('>I',len(b)))
        cursor=0
        def literal(end):
            if end>cursor:
                f.write(struct.pack('>ii',-1,end-cursor))
                f.write(b[cursor:end])
        for entry in sorted(new.infolist(),key=lambda e:e.header_offset):
            if entry.filename not in old.NameToInfo or entry.compress_size<32: continue
            i=start(a,old.getinfo(entry.filename))
            j=start(b,entry)
            n=entry.compress_size
            if a[i:i+n]==b[j:j+n]:
                literal(j)
                f.write(struct.pack('>ii',i,n))
                cursor=j+n
        literal(len(b))
if __name__=='__main__': create(*sys.argv[1:])
