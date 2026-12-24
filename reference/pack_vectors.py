"""Pack English WordPieces from a pinned Potion base checkpoint, using four bits."""
from pathlib import Path
import hashlib
import json
import struct
import sys
import re
import numpy as np

src = Path(sys.argv[1])
dst = Path(__file__).resolve().parents[1] / "dist" / "engine"
raw = (src / "model.safetensors").read_bytes()
assert hashlib.sha256(raw).hexdigest() == "f65d0f325faadc1e121c319e2faa41170d3fa07d8c89abd48ca5358d9a223de2"
offset = 8 + int.from_bytes(raw[:8], "little")
matrix = np.frombuffer(raw, "<f4", offset=offset).reshape(-1, 256)
tokens = (src / "tokenizer.json").read_bytes()
assert hashlib.sha256(tokens).hexdigest() == "e67e803f624fb4d67dea1c730d06e1067e1b14d830e2c2202569e3ef0f70bb50"
vocab = json.loads(tokens)["model"]["vocab"]
assert len(vocab) == len(matrix) == 29528
words = [k for k in vocab if re.fullmatch("(?:##)?[a-z0-9]+", k)]
rows = matrix[[vocab[k] for k in words]]
unit = np.maximum(np.max(np.abs(rows), axis=1, keepdims=True) / 7, 1e-10)
codes = np.clip(np.rint(rows / unit) + 8, 1, 15).astype("u1")
packed = codes[:, ::2] | (codes[:, 1::2] << 4)
v = "\n".join(words).encode("ascii")
data = struct.pack("<I",len(v))+v+unit.astype("<f4").tobytes()+packed.tobytes()
chunk = 752000
for i, start in enumerate(range(0, len(data), chunk)):
    (dst / f"vec-{i}.bin").write_bytes(data[start:start+chunk])
print(len(words),len(data),hashlib.sha256(data).hexdigest())
