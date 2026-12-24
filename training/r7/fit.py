"""Fine-tune effective dense projections of the existing int8 model on CPU, then repack."""

from pathlib import Path
import torch, json, hashlib, time, math, random, sys
import numpy as np
from torch import nn
import torch.nn.functional as F

torch.set_num_threads(7)
torch.manual_seed(827)
rng = random.Random(91841)
import os
base = Path(sys.argv[1]).read_bytes()
replay = "--replay" in sys.argv
assert len(base) == 64235520
if not replay:
    assert (
        hashlib.sha256(base).hexdigest()
        == "8562530ab43902bfde2733df853f77f3c6db354ac4f1faa261e8936eeb8e0559"
    )
off = 0


def take(n, kind="<f4"):
    global off
    a = np.frombuffer(base, dtype=kind, count=n, offset=off).copy()
    off += a.nbytes
    return torch.from_numpy(a)


def norm(x, w):
    y = x.float()
    return (y * torch.rsqrt((y * y).mean(-1, keepdim=True) + 1e-6) * w).to(x.dtype)


class Linear(nn.Module):
    def __init__(self, o, i, train=False):
        super().__init__()
        self.start = off
        sc = take(o)
        q = take(o * i, "i1").view(o, i)
        self.w = nn.Parameter(q.float() * sc[:, None], requires_grad=train)
        self.end = off
        self.fake = False

    def quantized(self):
        w = self.w.detach()
        s = w.abs().amax(1, keepdim=True).clamp_min(1.0e-9) / 127
        q = (w / s).round().clamp(-127, 127)
        return q, s

    def forward(self, x):
        w = self.w
        if self.fake and w.requires_grad:
            q, s = self.quantized()
            w = (w - w.detach()) + (q * s)
        if replay or self.fake:
            with torch.no_grad():
                y = x.float()
                scale = y.abs().amax(-1, keepdim=True).clamp_min(1e-7) / 127
                approx = ((y / scale).round().clamp(-127, 127) * scale).to(x.dtype)
            x = (x - x.detach()) + approx
        return F.linear(x, w)

    def export(self, buf):
        q, s = self.quantized()
        assert torch.isfinite(s).all()
        buf[self.start : self.end] = (
            s.numpy().tobytes() + q.to(torch.int8).numpy().tobytes()
        )


rot = torch.arange(512)[:, None] / (1000000 ** (torch.arange(48)[None, :] / 48))
cos, sin = rot.cos().to(torch.bfloat16), rot.sin().to(torch.bfloat16)


def head(y, n, w=None):
    b, t, d = y.shape
    z = y.view(b, t, n, 96).transpose(1, 2)
    if w is None:
        return z
    x, y = norm(z, w).chunk(2, -1)
    return torch.cat([x * cos[:t] - y * sin[:t], y * cos[:t] + x * sin[:t]], -1)


class Block(nn.Module):
    def __init__(self, i):
        super().__init__()
        self.an, self.qn, self.kn, self.fn = take(768), take(96), take(96), take(768)
        learn = i >= 3
        self.q = Linear(768, 768, learn)
        self.k = Linear(384, 768, learn)
        self.v = Linear(384, 768, learn)
        self.o = Linear(768, 768, learn)
        self.gate = Linear(2432, 768)
        self.up = Linear(2432, 768)
        self.down = Linear(768, 2432, learn)

    def forward(self, x):
        u = norm(x, self.an)
        q = head(self.q(u), 8, self.qn)
        k = head(self.k(u), 4, self.kn).repeat_interleave(2, 1)
        v = head(self.v(u), 4).repeat_interleave(2, 1)
        a = F.scaled_dot_product_attention(q, k, v, is_causal=True)
        x = x + self.o(a.transpose(1, 2).reshape(x.shape))
        u = norm(x, self.fn)
        return x + self.down(F.silu(self.gate(u)) * self.up(u))


emb = Linear(6400, 768)
blocks = nn.ModuleList(Block(i) for i in range(8))
final = take(768)
assert off == len(base)
params = [p for p in blocks.parameters() if p.requires_grad]
linears = [m for m in blocks.modules() if isinstance(m, Linear) and m.w.requires_grad]
for m in [emb, *blocks.modules()]:
    if isinstance(m, Linear) and not m.w.requires_grad:
        m.w.data = m.w.data.bfloat16()


def export(path):
    buf = bytearray(base)
    for m in linears:
        m.export(buf)
    assert len(buf) == len(base)
    Path(path).write_bytes(buf)
    print(path, hashlib.sha256(buf).hexdigest(), flush=True)


data = []
for q, a, g in json.loads(
    Path("replay-tokens.json" if replay else "tokens.json").read_text()
):
    data.append((q + a, [-100] * (len(q) - 1) + a + [2], g))
opt = torch.optim.AdamW(
    params, lr=0.00008, weight_decay=0.01, betas=(0.9, 0.95), fused=True
)
bs = int(os.getenv("BATCH", 14))
epochs = int(os.getenv("EPOCHS", 5))
steps = math.ceil(len(data) / bs) * epochs
print(
    "Dense adjustable parameters",
    sum(x.numel() for x in params),
    "total parameters",
    sum(p.numel() for p in blocks.parameters())
    + emb.w.numel()
    + 8 * (2 * 768 + 2 * 96)
    + 768,
    "steps",
    steps,
    "tokens per epoch",
    sum(len(x[0]) for x in data),
    flush=True,
)
i = 0
start = time.time()
losses = []
for e in range(epochs):
    rows = sorted(data, key=lambda r: len(r[0]) + rng.gauss(0, 5))
    batches = [rows[j : j + bs] for j in range(0, len(data), bs)]
    rng.shuffle(batches)
    for batch in batches:
        i += 1
        n = max(len(row[0]) for row in batch)
        x, y = [
            torch.tensor([row[j] + [pad] * (n - len(row[j])) for row in batch])
            for j, pad in enumerate([0, -100])
        ]
        opt.zero_grad(set_to_none=True)
        lr = (
            (0.000032 if replay else 0.000146)
            * min(i / 10, 1)
            * (0.56 + 0.44 * math.cos(math.pi * i / steps))
        )
        opt.param_groups[0]["lr"] = lr
        for m in linears:
            m.fake = replay or i >= steps * 0.80
        with torch.autocast("cpu", dtype=torch.bfloat16):
            h = F.embedding(x, emb.w)
            for block in blocks:
                h = block(h)
            mask = y != -100
            logits = emb(norm(h[mask], final))
        loss = F.cross_entropy(logits.float(), y[mask])
        loss.backward()
        torch.nn.utils.clip_grad_norm_(params, 1.0, error_if_nonfinite=True)
        opt.step()
        losses.append(loss.item())
        if i == 1 or i % 20 == 0 or i == steps:
            print(
                "step",
                i,
                "loss",
                round(np.mean(losses).item(), 5),
                "sec",
                round(time.time() - start, 1),
                flush=True,
            )
            losses = []
    export("final.bin" if replay else f"epoch{e+1}.bin")
