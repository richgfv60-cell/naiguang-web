"""按 spec.json 重新给漫画写字：每个对话框先清空，再用一种语言居中写上。
spec: { "角色/comic-NN.jpg": [ {"box":[x0,y0,x1,y1], "zh":"…", "ko":"…", "size":可选, "color":可选, "bg":可选}, … ] }
输出 assets/角色/comic-NN-zh.jpg 和 -ko.jpg，并在 scratchpad/out/ 生成对比预览
"""
import json, os, sys
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFont
SP = os.path.dirname(os.path.abspath(__file__)); SPEC = os.path.join(SP, 'comic_text.json')
ROOT = '/home/user/naiguang-web/assets/'
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
IDX = {'zh': 2, 'ko': 1}   # .ttc 里的字形：SC / KR（两种都能显示中韩文字）


def face_index(lang):
    for i in range(10):
        try:
            n = ImageFont.truetype(FONT, 20, index=i).getname()[0]
            if (lang == 'zh' and 'CJK SC' in n) or (lang == 'ko' and 'CJK KR' in n): return i
        except Exception: break
    return 0


FI = {l: face_index(l) for l in ('zh', 'ko')}


def bg_of(im, box):
    a = np.asarray(im.crop(box)).reshape(-1, 3).astype(int)
    light = a[a.min(axis=1) > 180]
    return tuple(int(v) for v in np.median(light if len(light) > 20 else a, axis=0))


def draw_text(dr, box, text, lang, size, color):
    x0, y0, x1, y1 = box; W, H = x1 - x0, y1 - y0
    lines = text.split('\n')
    s = size or int(H / len(lines) * .78)
    while s > 9:
        f = ImageFont.truetype(FONT, s, index=FI[lang])
        ws = [dr.textlength(l, font=f) for l in lines]; lh = s * 1.28
        if max(ws) <= W * .96 and lh * len(lines) <= H * 1.02: break
        s -= 1
    tot = lh * len(lines); y = y0 + (H - tot) / 2
    for l, w in zip(lines, ws):
        dr.text((x0 + (W - w) / 2, y + (lh - s) / 2 - s * .08), l, font=f, fill=color)
        y += lh


def wipe(im, src, b, bg):
    """只在对话框内部（浅色区域 + 被它包住的文字）填底色，不碰描边和外面的画"""
    x0, y0, x1, y1 = b; a = np.asarray(src).astype(int)
    light = a.min(axis=2) > 200
    lab, n = ndimage.label(light)
    ids = set(np.unique(lab[y0:y1, x0:x1])) - {0}
    big = [i for i in ids if (lab == i).sum() > 800]
    m = np.isin(lab, big) if big else np.zeros_like(light)
    m = ndimage.binary_fill_holes(m)
    box = np.zeros_like(m); box[y0:y1, x0:x1] = True
    m &= box
    arr = np.asarray(im).copy(); arr[m] = bg; im.paste(Image.fromarray(arr.astype('uint8')))


def build(key, items):
    src = Image.open(ROOT + key).convert('RGB')
    outs = {}
    for lang in ('zh', 'ko'):
        im = src.copy()
        for it in items:
            b = it['box']
            if it.get('keep') == lang: continue                      # 这个框里原来就是这种语言，保持原样
            bg = tuple(it['bg']) if it.get('bg') else bg_of(src, b)
            wipe(im, src, b, bg)
            dr = ImageDraw.Draw(im); t = it.get(lang, '')
            if t: draw_text(dr, it.get('tbox', b), t, lang, it.get('size'), tuple(it.get('color', (45, 35, 35))))
        out = ROOT + key.replace('.jpg', f'-{lang}.jpg'); im.save(out, quality=90); outs[lang] = im
    a, b2 = outs['zh'].copy(), outs['ko'].copy()
    for i in (a, b2): i.thumbnail((640, 900))
    s = Image.new('RGB', (a.width * 2 + 16, a.height), 'white'); s.paste(a, (0, 0)); s.paste(b2, (a.width + 16, 0))
    os.makedirs(f'{SP}/out', exist_ok=True); s.save(f'{SP}/out/' + key.replace('/', '-').replace('.jpg', '.png'))


if __name__ == '__main__':
    spec = json.load(open(SPEC, encoding='utf-8'))
    for key in (sys.argv[1:] or spec):
        build(key, spec[key]); print('ok', key)
