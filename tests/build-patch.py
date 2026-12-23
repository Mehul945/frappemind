"""Make a gzip-compressed XOR mask for the five updated layers, stored in a single extra asset."""
from pathlib import Path
import numpy as np,gzip,sys,hashlib
base=b''.join(Path(f'dist/mm-r2-{n}.bin').read_bytes() for n in range(8))
updated=Path(sys.argv[1]).read_bytes()
assert len(base)==len(updated)==64235520
assert hashlib.sha256(base).hexdigest()=='8562530ab43902bfde2733df853f77f3c6db354ac4f1faa261e8936eeb8e0559'
a=np.bitwise_xor(np.frombuffer(base,dtype='<u4'),np.frombuffer(updated,dtype='<u4'))
idx=np.flatnonzero(a)
raw=int(idx[0]).to_bytes(4,'little')+a[idx[0]:idx[-1]+1].tobytes()
f=Path('dist/workflow-r3.bin')
f.write_bytes(gzip.compress(raw,compresslevel=6,mtime=0))
print(len(raw),f.stat().st_size,hashlib.sha256(raw).hexdigest(),hashlib.sha256(updated).hexdigest())
