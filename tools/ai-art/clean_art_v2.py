#!/usr/bin/env python3
"""Turn raw SenseNova output into clean game assets.

- 5:4 scenes/NPC portraits: inpaint the fixed bottom-right watermark region.
- 16:9 wide scenes: crop the right/bottom margin (and normalize ratio), no inpaint smudge.
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "tools" / "ai-art" / "raw"
OUT = ROOT / "prototype" / "assets" / "art"

try:
    import cv2
    import numpy as np
    from PIL import Image
except ImportError as exc:
    raise SystemExit("need Pillow + opencv-python-headless (PYTHONPATH=/tmp/kn-pylibs)") from exc


def clean_inpaint(src: Path, dst: Path, size=None):
    im = cv2.imread(str(src))
    if im is None:
        raise SystemExit(f"cannot read {src}")
    h, w = im.shape[:2]
    if w / h >= 1.15:
        bw, bh = min(int(w * 0.24), 360), min(int(h * 0.20), 170)
    else:
        bw, bh = min(int(w * 0.26), 430), min(int(h * 0.13), 260)
    x1, y1 = w - 10, h - 8
    x0, y0 = x1 - bw, y1 - bh
    mask = np.zeros((h, w), np.uint8)
    mask[y0:y1, x0:x1] = 255
    out = cv2.inpaint(im, mask, 7, cv2.INPAINT_TELEA)
    out = cv2.cvtColor(out, cv2.COLOR_BGR2RGB)
    pil = Image.fromarray(out)
    # feathered dark corner keeps the inpainted patch from reading as a smudge
    if size:
        pil = pil.resize(size, Image.LANCZOS)
    dst.parent.mkdir(parents=True, exist_ok=True)
    pil.save(dst, quality=94)
    print(f"clean {src.name}: {w}x{h} -> {dst.relative_to(ROOT)} {pil.size}")


def clean_wide(src: Path, dst: Path, size=(1536, 864)):
    im = Image.open(src).convert("RGB")
    w, h = im.size
    # drop the bottom-right watermark area entirely
    im = im.crop((0, 0, int(w * 0.84), int(h * 0.905)))
    w, h = im.size
    target = size[0] / size[1]
    if w / h > target:
        nw = int(h * target)
        im = im.crop(((w - nw) // 2, 0, (w + nw) // 2, h))
    else:
        nh = int(w / target)
        im = im.crop((0, (h - nh) // 2, w, (h + nh) // 2))
    im = im.resize(size, Image.LANCZOS)
    dst.parent.mkdir(parents=True, exist_ok=True)
    im.save(dst, quality=92)
    print(f"wide  {src.name}: {w}x{h} -> {dst.relative_to(ROOT)} {im.size}")


def main():
    # wide screen art
    for name in ("title", "dawn", "workshop", "over"):
        src = RAW / f"{name}.png"
        if src.exists():
            clean_wide(src, OUT / f"{name}.png")

    # NPC portraits
    for src in sorted(RAW.glob("npc-*.png")):
        cid = src.stem[len("npc-"):]
        clean_inpaint(src, OUT / "npc" / f"{cid}.png", (1280, 1024))

    # closeup / zone art
    for src in sorted(RAW.glob("zone-*.png")):
        clean_inpaint(src, OUT / f"{src.stem}.png", (1280, 1024))


if __name__ == "__main__":
    main()
