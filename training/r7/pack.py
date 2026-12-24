"""Package or restore the fine-tuned int8 checkpoint. Run from the project root."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path

base = b"".join(Path(f"dist/mm-r2-{i}.bin").read_bytes() for i in range(8))
out = Path("dist/r7")
path = out / "checkpoint.json"
part_size = 720000


def sha(blob):
    return hashlib.sha256(blob).hexdigest()


def xor(left, right):
    if len(left) != len(right):
        raise ValueError("Checkpoint length mismatch")
    return (int.from_bytes(left, "little") ^ int.from_bytes(right, "little")).to_bytes(len(left), "little")


def restore():
    meta = json.loads(path.read_text())
    if sha(base) != meta["baseSha256"]:
        raise ValueError("Incorrect base weights")
    packed = b"".join((out / name).read_bytes() for name in meta["parts"])
    data = xor(base, gzip.decompress(packed))
    if sha(data) != meta["sha256"]:
        raise ValueError("Corrupt weights")
    return data


def pack(data):
    if sha(base) != "8562530ab43902bfde2733df853f77f3c6db354ac4f1faa261e8936eeb8e0559":
        raise ValueError("Unexpected base")
    out.mkdir(exist_ok=True)
    diff = xor(base, data)
    packed = gzip.compress(diff, compresslevel=6, mtime=0)
    parts = []
    for idx in range(0, len(packed), part_size):
        name = f"delta-{len(parts):02}.bin"
        (out / name).write_bytes(packed[idx:idx+part_size])
        parts.append(name)
    meta = dict(parameters=63912192, trainable=18186240, bytes=len(data),
                compressedBytes=len(packed), changedBytes=len(diff)-diff.count(0),
                baseSha256=sha(base), sha256=sha(data), parts=parts)
    path.write_text(json.dumps(meta, indent=2) + "\n")
    if restore() != data:
        raise ValueError("Reconstruction failed")
    print(meta)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", type=Path)
    parser.add_argument("--restore", action="store_true", help="Write full weights to file")
    args = parser.parse_args()
    if args.restore:
        args.file.write_bytes(restore())
    else:
        pack(args.file.read_bytes())
