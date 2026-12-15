#!/usr/bin/env python3
"""裁掉 SenseNova 出图右下角的固定水印区域。

用法: python3 tools/ai-art/crop_watermark.py SRC.png DST.png
默认按 1280×1024 -> 1150×920（精确 5:4）裁切。
"""
import sys
from pathlib import Path


def main() -> int:
    if len(sys.argv) < 3:
        print(__doc__)
        return 1
    try:
        from PIL import Image
    except ImportError:
        print('需要 Pillow: pip install pillow', file=sys.stderr)
        return 2

    src, dst = Path(sys.argv[1]), Path(sys.argv[2])
    im = Image.open(src)
    w, h = im.size
    if w > 130 and h > 104:
        im = im.crop((0, 0, w - 130, h - 104))
    dst.parent.mkdir(parents=True, exist_ok=True)
    im.save(dst)
    print(f'{src} {w}x{h} -> {dst} {im.width}x{im.height}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
