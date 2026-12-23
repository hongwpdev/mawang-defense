#!/usr/bin/env python3
"""시안 이미지(design/ref/*.jpg)에서 캐릭터를 잘라 게임용 도트 스프라이트로 바꾼다.

사용법: python3 tools/img2sprite.py [미리보기.png]
결과:   design/ref-sprites.json  (design/sprites.js가 읽어서 합친다)

방법: 배경을 테두리에서부터 지우고 → 색을 15가지로 줄이고 → 칸마다 가장 많은 색을 골라
      N×N으로 줄인 뒤 → 바깥에 어두운 외곽선 1px을 두른다.
좌표는 이미지를 가로 2000px로 봤을 때의 (왼쪽, 위, 오른쪽, 아래).
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageEnhance
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'design')
OUTLINE = (22, 13, 31)  # 게임 공통 외곽선 색 K = #160d1f
CHARS = 'abcdefghijklmnopqrstuvwxyz'

# key: (이름, 이미지, 자를 영역, 크기 N, 추가 옵션)
SPRITES = {
    'novice':   ('견습 용사',   'heroes.jpg',   (496, 463, 634, 597), 32, {}),
    'knight':   ('방패 기사',   'heroes.jpg',   (1121, 463, 1259, 597), 32, {}),
    'mage':     ('화염 술사',   'heroes.jpg',   (1746, 463, 1884, 597), 32, {}),
    'healer':   ('치유 사제',   'heroes.jpg',   (846, 763, 911, 826), 32, {}),
    'boss':     ('보스 용사',   'heroes.jpg',   (1508, 763, 1573, 826), 32, {}),
    'slime':    ('슬라임',      'monsters.jpg', (571, 413, 711, 537), 32, {}),
    'skeleton': ('해골 병사',   'monsters.jpg', (1678, 386, 1856, 537), 32, {}),
    'golem':    ('골렘',        'monsters.jpg', (571, 834, 711, 957), 32, {}),
    'eye':      ('마법 눈알',   'monsters.jpg', (1488, 834, 1627, 957), 32, {}),
    'bat':      ('흡혈 박쥐',   'monsters2.jpg', (68, 975, 154, 1042), 32, {'bri': 1.45, 'sat': 1.6, 'tol': 30,
                 # 시안의 미니 그림은 너무 작아 얼굴이 뭉개지므로 눈과 송곳니를 찍어 주고, 날고 있게 5줄 올린다
                 'lift': 5, 'paint': {(14, 20): '#ffd23c', (18, 20): '#ffd23c', (15, 22): '#ffffff', (17, 22): '#ffffff'}}),
}
# 마왕 6종 (판마다 무작위로 한 명이 나온다)
KINGS = {
    'king1': ('01 클래식 갑옷', 'king.jpg', (511, 319, 629, 419), 32, {}),
    'king2': ('02 귀여운 SD',   'king.jpg', (1146, 471, 1264, 591), 32, {}),
    'king3': ('03 암흑 마법사', 'king.jpg', (1784, 319, 1902, 419), 32, {}),
    'king4': ('04 익룡 마수',   'king.jpg', (511, 761, 629, 861), 32, {}),
    'king5': ('05 타락한 국왕', 'king.jpg', (1146, 761, 1264, 861), 32, {}),
    'king6': ('06 이계 대마왕', 'king.jpg', (1784, 913, 1902, 1033), 32, {}),
}


def fg_mask(a, tol):
    """테두리와 이어진 배경색 영역을 뺀 나머지 = 캐릭터."""
    h, w, _ = a.shape
    edge = np.concatenate([a[:4].reshape(-1, 3), a[-4:].reshape(-1, 3), a[:, :4].reshape(-1, 3), a[:, -4:].reshape(-1, 3)])
    cand = np.abs(a - np.median(edge, axis=0)).sum(axis=2) < tol
    seen = np.zeros((h, w), bool)
    stack = [(y, x) for x in range(w) for y in (0, h - 1)] + [(y, x) for y in range(h) for x in (0, w - 1)]
    stack = [p for p in stack if cand[p]]
    for p in stack:
        seen[p] = True
    while stack:
        y, x = stack.pop()
        for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= ny < h and 0 <= nx < w and cand[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True
                stack.append((ny, nx))
    return ~seen


def convert(src, box, n, colors=15, tol=42, sat=1.35, con=1.25, bri=1.12, cutb=0.0, drop=None):
    im = Image.open(os.path.join(ROOT, 'ref', src)).convert('RGB')
    sc = im.size[0] / 2000
    im = im.crop(tuple(int(v * sc) for v in box))
    m = fg_mask(np.asarray(im).astype(int), tol)
    if drop:  # 캐릭터가 아닌 장식 지우기: 잘라낸 그림 안의 (x0, y0, x1, y1) 비율 영역
        hh, ww = m.shape
        m[int(hh * drop[1]):int(hh * drop[3]), int(ww * drop[0]):int(ww * drop[2])] = False
    if cutb:  # 발밑 그림자 잘라내기
        m[int(m.shape[0] * (1 - cutb)):] = False
    ys, xs = np.where(m)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    im = im.crop((x0, y0, x1, y1))
    m = m[y0:y1, x0:x1]
    im = ImageEnhance.Brightness(ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(sat)).enhance(con)).enhance(bri)
    w, h = im.size
    inner = n - 2
    cell = max(w, h) / inner
    q = Image.fromarray(np.asarray(im)[m].reshape(1, -1, 3)).quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.NONE)
    pal = np.array(q.getpalette()[:colors * 3]).reshape(-1, 3)
    full = np.zeros((h, w), int)
    full[m] = np.asarray(q).reshape(-1)
    idx = np.full((n, n), -1, int)
    ox, oy = (max(w, h) - w) / 2, max(w, h) - h  # 가로 가운데, 바닥에 붙인다
    for cy in range(inner):
        for cx in range(inner):
            xa, xb = max(int(round(cx * cell - ox)), 0), min(int(round((cx + 1) * cell - ox)), w)
            ya, yb = max(int(round(cy * cell - oy)), 0), min(int(round((cy + 1) * cell - oy)), h)
            if xb <= xa or yb <= ya or m[ya:yb, xa:xb].mean() < 0.45:
                continue
            idx[cy + 1, cx + 1] = np.bincount(full[ya:yb, xa:xb][m[ya:yb, xa:xb]], minlength=colors).argmax()
    out = idx.copy()
    for y in range(n):
        for x in range(n):
            if idx[y, x] < 0 and any(0 <= y + dy < n and 0 <= x + dx < n and idx[y + dy, x + dx] >= 0 for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                out[y, x] = colors
    return out, np.vstack([pal, [OUTLINE]])


def to_sprite(name, idx, pal):
    """쓰인 색만 남겨 { name, pal: {글자: '#rrggbb'}, rows: [...] } 형식으로."""
    used = sorted(set(idx[idx >= 0].tolist()))
    key = {c: ('K' if c == len(pal) - 1 else CHARS[i]) for i, c in enumerate(used)}
    return {
        'name': name,
        'pal': {key[c]: '#%02x%02x%02x' % tuple(int(v) for v in pal[c]) for c in used},
        'rows': [''.join('.' if c < 0 else key[c] for c in row) for row in idx.tolist()],
    }


def draw(sprite, scale):
    n = len(sprite['rows'])
    out = Image.new('RGBA', (n * scale, n * scale), (0, 0, 0, 0))
    d = ImageDraw.Draw(out)
    for y, row in enumerate(sprite['rows']):
        for x, ch in enumerate(row):
            if ch != '.':
                d.rectangle([x * scale, y * scale, x * scale + scale - 1, y * scale + scale - 1], fill=sprite['pal'][ch])
    return out


def main():
    result = {}
    for key, (name, src, box, n, kw) in {**SPRITES, **KINGS}.items():
        kw = dict(kw)
        lift, paint = kw.pop('lift', 0), kw.pop('paint', {})
        sp = result[key] = to_sprite(name, *convert(src, box, n, **kw))
        for (x, y), color in paint.items():  # 손으로 찍는 점 (변환 뒤 좌표)
            ch = next((c for c, v in sp['pal'].items() if v == color), None) or CHARS[len(sp['pal']) - 1]
            sp['pal'][ch] = color
            sp['rows'][y] = sp['rows'][y][:x] + ch + sp['rows'][y][x + 1:]
        if lift:
            sp['rows'] = sp['rows'][lift:] + ['.' * n] * lift
    game = result
    with open(os.path.join(ROOT, 'ref-sprites.json'), 'w', encoding='utf-8') as f:
        json.dump(game, f, ensure_ascii=False, indent=1)
    print(len(game), 'sprites →', 'design/ref-sprites.json')

    if len(sys.argv) > 1:  # 미리보기: 크게 한 장 + 게임 속 크기(흙 위 / 통로 위)
        cols, cw, chh = 6, 330, 290
        keys = list(result)
        sheet = Image.new('RGB', (cols * cw, ((len(keys) + cols - 1) // cols) * chh), (23, 19, 31))
        d = ImageDraw.Draw(sheet)
        for i, k in enumerate(keys):
            X, Y = (i % cols) * cw, (i // cols) * chh
            big = draw(result[k], 8)
            sheet.paste(big, (X + 4, Y + 22), big)
            small = draw(result[k], 1).resize((60, 60), Image.NEAREST)
            for j, bg in enumerate(((107, 68, 35), (26, 36, 38))):
                d.rectangle([X + 264, Y + 22 + j * 66, X + 326, Y + 84 + j * 66], fill=bg)
                sheet.paste(small, (X + 265, Y + 23 + j * 66), small)
            d.text((X + 4, Y + 4), k, fill=(255, 255, 255))
        sheet.save(sys.argv[1])


main()
