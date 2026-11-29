#!/usr/bin/env python3
"""给每位组员的社交账号生成二维码（Instagram 风格的渐变圆点；抖音用黑底青红配色）。

用法：python3 tools/make_qr.py
- 读取 data.js 里每个角色的 ig / douyin
- 输出 assets/<角色id>/ig-qr.png 或 dy-qr.png；已经有原版二维码的（奶兔）不覆盖
- 生成后会自己扫一遍，确认能扫出正确的网址
"""
import re
from pathlib import Path

import numpy as np
import qrcode
import zxingcpp
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
data = (ROOT / 'data.js').read_text(encoding='utf-8')
KEEP = {'naitu'}   # 这些角色用自己提供的原版二维码


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def grad(x, y, w, stops):
    t = min(1, max(0, (x + y) / (2 * w)))
    for i in range(len(stops) - 1):
        a, b = stops[i], stops[i + 1]
        if t <= b[0]:
            return lerp(a[1], b[1], (t - a[0]) / (b[0] - a[0]))
    return stops[-1][1]


def make(url, out, style, dark=False):
    q = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_H, border=0, box_size=1)
    q.add_data(url); q.make(fit=True)
    m = np.array(q.get_matrix(), dtype=bool); n = m.shape[0]
    S = 40; pad = S * 4; W = n * S + pad * 2
    if not dark:   # 白天：白底 + 橙粉紫渐变（抖音也用同一套，和其他组员保持一致）
        bg = (255, 255, 255); stops = [(0, (240, 120, 30)), (.45, (232, 78, 50)), (.75, (214, 40, 100)), (1, (150, 40, 160))]
    else:          # 夜间：墨蓝底 + 青 → 白 → 粉 的霓虹圆点（反色二维码）
        bg = (22, 24, 35); stops = [(0, (37, 244, 238)), (.5, (240, 244, 255)), (1, (254, 44, 85))]
    im = Image.new('RGB', (W, W), bg); d = ImageDraw.Draw(im)
    finder = lambda r, c: (r < 7 and c < 7) or (r < 7 and c >= n - 7) or (r >= n - 7 and c < 7)
    cx = cy = n // 2; hole = max(4, n // 4) // 2 * 2 + 1   # 中间留空放标志（纠错等级 H 可以容忍）
    for r in range(n):
        for c in range(n):
            if not m[r, c] or finder(r, c): continue
            if abs(r - cy) <= hole // 2 and abs(c - cx) <= hole // 2: continue
            x, y = pad + c * S, pad + r * S
            d.rounded_rectangle([x + 2, y + 2, x + S - 2, y + S - 2], radius=int(S * .42), fill=grad(x, y, W, stops))
    for (r, c) in [(0, 0), (0, n - 7), (n - 7, 0)]:          # 三个圆角定位框
        x, y = pad + c * S, pad + r * S; col = grad(x + 3 * S, y + 3 * S, W, stops)
        d.rounded_rectangle([x, y, x + 7 * S, y + 7 * S], radius=S * 2, fill=col)
        d.rounded_rectangle([x + S, y + S, x + 6 * S, y + 6 * S], radius=int(S * 1.4), fill=bg)
        d.ellipse([x + 2 * S, y + 2 * S, x + 5 * S, y + 5 * S], fill=col)
    # 中间的标志
    hs = hole * S; x0 = pad + (cx - hole // 2) * S; y0 = pad + (cy - hole // 2) * S; ccol = grad(x0 + hs / 2, y0 + hs / 2, W, stops)
    if style == 'ig':
        d.rounded_rectangle([x0 + S * .6, y0 + S * .6, x0 + hs - S * .6, y0 + hs - S * .6], radius=int(hs * .28), outline=ccol, width=int(S * .9))
        r = hs * .2; c0 = x0 + hs / 2
        d.ellipse([c0 - r, y0 + hs / 2 - r, c0 + r, y0 + hs / 2 + r], outline=ccol, width=int(S * .9))
        d.ellipse([x0 + hs * .68, y0 + hs * .2, x0 + hs * .8, y0 + hs * .32], fill=ccol)
    else:
        f = int(hs * .7); note = Image.new('RGBA', (hs, hs), (0, 0, 0, 0)); nd = ImageDraw.Draw(note)
        for dx, colr in [(0, ccol)]:
            bx = hs * .42 + dx; nd.rectangle([bx, hs * .18, bx + S * .55, hs * .7], fill=colr)
            nd.ellipse([bx - hs * .2, hs * .58, bx + S * .55, hs * .82], fill=colr)
            nd.arc([bx, hs * .05, bx + hs * .35, hs * .45], 180, 270, fill=colr, width=int(S * .55))
        im.paste(note, (int(x0), int(y0)), note)
    im = im.resize((720, 720), Image.LANCZOS)
    im.save(out, optimize=True)
    # 自检：扫一下
    # 自检：用 ZXing（手机扫码常用的解码库）在几种尺寸下都要扫得出来
    got = None
    for sz in (720, 360, 240):
        r = zxingcpp.read_barcodes(im.resize((sz, sz)), try_invert=True)
        t = r[0].text if r else ''
        if t != url: return t
        got = t
    return got


for m in re.finditer(r"id: '(\w+)', no:.*?(?=\n  \{\n    id:|\n\];)", data, re.S):
    cid, block = m[1], m[0]
    ig = re.search(r"ig: '([^']+)'", block); dy = re.search(r"douyin: '([^']+)'", block)
    for kind, url, style in ([('ig', f'https://www.instagram.com/{ig[1]}/', 'ig')] if ig else []) + ([('dy', dy[1], 'dy')] if dy else []):
        if cid not in KEEP:
            got = make(url, ROOT / f'assets/{cid}/{kind}-qr.png', style)
            print(cid, kind, 'light', 'OK' if got == url else f'SCAN FAILED: {got!r}')
        got = make(url, ROOT / f'assets/{cid}/{kind}-qr-dark.png', style, dark=True)   # 夜间模式用（奶兔也生成）
        print(cid, kind, 'dark ', 'OK' if got == url else f'SCAN FAILED: {got!r}')
