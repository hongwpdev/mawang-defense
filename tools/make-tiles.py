#!/usr/bin/env python3
"""타일·지형·변이 카드 아이콘을 32x32 도트로 그려 design/tile-sprites.json에 쓴다.

사용법: python3 tools/make-tiles.py [미리보기.png]
캐릭터는 시안 이미지에서 변환하지만(img2sprite.py), 타일과 아이콘은 시안이 없어 여기서 도형으로 그린다.
shade(): 모양의 왼쪽·위 가장자리는 밝게, 오른쪽·아래 가장자리는 어둡게 칠해 입체감을 준다.
"""
import json, math, os, random, sys
from PIL import Image, ImageDraw

N = 32
K = '#160d1f'
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'design')


class Cv:
    def __init__(self, fill=None):
        self.g = [[fill] * N for _ in range(N)]

    def put(self, x, y, c):
        if 0 <= x < N and 0 <= y < N:
            self.g[y][x] = c

    def paint(self, pts, c):
        for x, y in pts:
            self.put(x, y, c)

    def shade(self, pts, base, light, dark):
        s = set(pts)
        for x, y in pts:
            c = base
            if (x + 1, y) not in s or (x, y + 1) not in s:
                c = dark
            elif (x - 1, y) not in s or (x, y - 1) not in s:
                c = light
            self.put(x, y, c)

    def outline(self, c=K):
        src = [row[:] for row in self.g]
        for y in range(N):
            for x in range(N):
                if src[y][x] is None and any(0 <= x + dx < N and 0 <= y + dy < N and src[y + dy][x + dx] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    self.g[y][x] = c


def mask(draw):
    im = Image.new('1', (N, N), 0)
    draw(ImageDraw.Draw(im))
    return [(x, y) for y in range(N) for x in range(N) if im.getpixel((x, y))]


def ell(cx, cy, rx, ry):
    return mask(lambda d: d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=1))


def poly(pts):
    return mask(lambda d: d.polygon(pts, fill=1))


def line(a, b, w=1):
    return mask(lambda d: d.line([a, b], fill=1, width=w))


def rect(x0, y0, x1, y1):
    return [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]


def sparkle(cv, x, y, c='#ffffff'):
    for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
        cv.put(x + dx, y + dy, c)


# ---------------------------------------------------------------- 타일
def dirt():
    cv = Cv('#6b4423')
    r = random.Random(11)
    for _ in range(70):
        cv.put(r.randrange(31), r.randrange(31), r.choice(['#7d5129', '#7d5129', '#573619']))
    for _ in range(5):  # 자갈
        x, y = r.randrange(2, 27), r.randrange(2, 27)
        cv.paint(rect(x, y, x + 2, y + 1), '#9a6b3c')
        cv.paint(rect(x, y + 2, x + 2, y + 2), '#3a2210')
        cv.put(x, y, '#b98a55')
    cv.paint(rect(31, 0, 31, 31) + rect(0, 31, 31, 31), '#3a2210')
    return cv


def rock():
    cv = Cv(K)
    r = random.Random(5)
    for row in range(4):
        y0 = row * 8
        x = -r.randrange(0, 6)
        while x < N:
            w = r.randrange(8, 13)
            pts = [(px, py) for px, py in rect(x, y0, x + w - 2, y0 + 6) if 0 <= px < N]
            cv.shade(pts, '#8b8f98', '#c3c7cf', '#5d616b')
            if w > 9 and 0 <= x + 3 < N - 3:  # 금
                cv.put(x + 4, y0 + 3, '#5d616b')
                cv.put(x + 5, y0 + 4, '#5d616b')
            x += w
    return cv


def door():
    cv = Cv(K)
    cv.shade(rect(1, 1, 30, 30), '#8b8f98', '#c3c7cf', '#5d616b')
    cv.paint(rect(5, 5, 26, 30), K)
    steps = ['#4a4d58', '#3a3d47', '#2a2d36', '#1c1e25']
    for i, c in enumerate(steps):  # 아래로 내려가는 계단
        y = 7 + i * 6
        cv.paint(rect(6 + i, y, 25 - i, y + 4), c)
        cv.paint(rect(6 + i, y, 25 - i, y), '#c3c7cf' if i < 2 else '#8b8f98')
    return cv


# ---------------------------------------------------------------- 지형물 (바닥 위에 덧그림)
def swamp():
    cv = Cv()
    body = set(ell(16, 17, 14, 8)) | set(ell(8, 13, 5, 4)) | set(ell(24, 20, 6, 5))
    cv.shade(sorted(body), '#14857a', '#2fb3a3', '#0d5f58')
    for x, y in ((9, 15), (20, 13), (14, 20)):  # 거품
        cv.paint(ell(x, y, 2, 2), '#0d5f58')
        cv.paint(ell(x, y, 1, 1), '#14857a')
        cv.put(x - 1, y - 1, '#7ff0e0')
    cv.paint(line((20, 18), (25, 18)) + line((6, 18), (9, 18)), '#7ff0e0')
    return cv


def ore():
    cv = Cv()
    for pts in ([(5, 9), (10, 5), (15, 8), (14, 14), (7, 15)], [(18, 14), (24, 11), (29, 16), (26, 22), (19, 21)], [(6, 20), (12, 18), (15, 24), (11, 28), (5, 26)]):
        cv.shade(poly(pts), '#ffc93c', '#fff3a0', '#b8860b')
    cv.outline('#5a3d0a')
    sparkle(cv, 21, 5)
    sparkle(cv, 27, 27)
    return cv


def nest():
    cv = Cv()
    for cx in (10, 21):  # 알
        cv.shade(ell(cx, 19, 4, 6), '#f2ecd8', '#ffffff', '#c9bf9f')
        cv.put(cx - 1, 17, '#c9bf9f')
        cv.put(cx + 1, 21, '#c9bf9f')
    cv.outline()
    r = random.Random(3)
    for y in range(24, 32):  # 짚
        for x in range(N):
            cv.put(x, y, r.choice(['#d9a630', '#d9a630', '#8a6410', '#b8860b']))
    for x in range(0, N, 3):
        cv.put(x + r.randrange(2), 23, '#d9a630')
    cv.paint(rect(0, 31, 31, 31), '#5c430a')
    return cv


def cave():
    cv = Cv()
    outer = [p for p in ell(16, 19, 15, 17) if p[1] <= 31]
    inner = set(p for p in ell(16, 21, 9, 12) if p[1] <= 31)
    stone = [p for p in outer if p not in inner]
    cv.shade(stone, '#6f6f7a', '#9a9aa6', '#4a4a55')
    cv.paint(sorted(inner), '#07050c')
    for a in range(-80, 261, 34):  # 돌 사이 틈
        dx, dy = math.cos(math.radians(a)), -math.sin(math.radians(a))
        for t in range(9, 17):
            x, y = int(round(16 + dx * t)), int(round(20 + dy * t * 1.1))
            if (x, y) in set(stone):
                cv.put(x, y, '#4a4a55')
    for x, y in stone:  # 위쪽에 낀 이끼
        if y < 9 and (x, y - 1) not in set(stone):
            cv.put(x, y, '#2f8f3a')
            cv.put(x, y + 1, '#4fb65a' if x % 3 else '#2f8f3a')
    return cv


def tree():
    cv = Cv()
    cv.paint(rect(14, 26, 17, 31), '#4a2e16')
    cv.paint(rect(14, 26, 14, 31), '#6b4423')
    for top, bottom, hw in ((1, 11, 6), (6, 19, 9), (13, 27, 12)):
        tier = poly([(16, top), (16 + hw, bottom), (15 - hw, bottom)])
        cv.shade(tier, '#1f6a3a', '#3f9a55', '#124a26')
        for x, y in tier:
            if x < 15 and (x + y) % 4 == 0 and y < bottom - 1:
                cv.put(x, y, '#3f9a55')
    return cv


# ---------------------------------------------------------------- 변이 카드 아이콘
def ambush_master():  # 단검
    cv = Cv()
    cv.shade(poly([(28, 2), (29, 5), (15, 20), (11, 21), (12, 17)]), '#c9d4e3', '#ffffff', '#8796ad')
    cv.shade(poly([(7, 14), (9, 12), (20, 23), (18, 25)]), '#ffc93c', '#fff3a0', '#b8860b')
    cv.shade(poly([(9, 20), (12, 23), (7, 28), (4, 25)]), '#8a5a2b', '#b98a55', '#4a2e16')
    cv.shade(ell(4, 28, 2, 2), '#ffc93c', '#fff3a0', '#b8860b')
    cv.outline()
    return cv


def mana_surge():  # 마력 수정
    cv = Cv()
    cv.paint(poly([(16, 2), (24, 10), (21, 26), (16, 30), (11, 26), (8, 10)]), '#c084fc')
    cv.paint(poly([(16, 2), (8, 10), (11, 26), (16, 30), (13, 12)]), '#e3c4ff')
    cv.paint(poly([(16, 2), (24, 10), (21, 26), (16, 30), (19, 12)]), '#7e3fbf')
    cv.paint(poly([(16, 2), (19, 12), (16, 14), (13, 12)]), '#ffffff')
    cv.outline()
    sparkle(cv, 4, 5, '#f3e8ff')
    sparkle(cv, 27, 21, '#f3e8ff')
    cv.put(26, 6, '#f3e8ff')
    cv.put(5, 24, '#f3e8ff')
    return cv


def toxic_spore():  # 산성 폭발
    cv = Cv()
    pts = []
    for i in range(16):
        r = 14 if i % 2 == 0 else 7
        a = math.radians(i * 22.5 - 90)
        pts.append((16 + math.cos(a) * r, 16 + math.sin(a) * r))
    cv.shade(poly(pts), '#84cc16', '#d9f99d', '#3f6212')
    cv.paint(ell(16, 16, 4, 4), '#ecfccb')
    cv.paint(ell(16, 16, 2, 2), '#ffffff')
    cv.outline()
    return cv


def fertile_nest():  # 알이 든 둥지
    cv = Cv()
    for cx, cy in ((9, 15), (22, 15), (16, 12)):
        cv.shade(ell(cx, cy, 5, 6), '#f2ecd8', '#ffffff', '#c9bf9f')
    cv.put(15, 10, '#c9bf9f')
    cv.put(18, 14, '#c9bf9f')
    bowl = [p for p in ell(16, 20, 14, 9) if p[1] >= 19]
    cv.shade(bowl, '#d9a630', '#f2c94c', '#8a6410')
    for x in range(4, 29, 3):
        cv.paint(line((x, 21), (x + 2, 26)), '#8a6410')
    cv.outline()
    return cv


def gluttony():  # 이빨 달린 입
    cv = Cv()
    cv.shade(ell(16, 16, 14, 13), '#c2152f', '#f0506a', '#7a0b1c')
    cv.paint(ell(16, 16, 10, 9), '#3a0510')
    cv.paint(ell(16, 21, 6, 3), '#f0506a')
    for x in range(8, 24, 4):  # 위아래 이빨
        cv.paint(poly([(x, 8), (x + 3, 8), (x + 1.5, 14)]), '#ffffff')
        cv.paint(poly([(x + 2, 24), (x + 5, 24), (x + 3.5, 19)]), '#e8e0c8')
    cv.outline()
    return cv


def harvest():  # 낫과 낟알
    cv = Cv()
    blade = set(ell(17, 12, 11, 10)) - set(ell(20, 15, 11, 10))
    cv.shade(sorted(blade), '#c9d4e3', '#ffffff', '#8796ad')
    cv.shade(line((6, 29), (13, 19), 3), '#8a5a2b', '#b98a55', '#4a2e16')
    for cx, cy in ((22, 24), (26, 20), (27, 27)):
        cv.shade(ell(cx, cy, 2, 3), '#ffc93c', '#fff3a0', '#b8860b')
    cv.outline()
    return cv


def golden_pick():  # 황금 곡괭이
    cv = Cv()
    cv.shade(line((5, 28), (20, 11), 3), '#8a5a2b', '#b98a55', '#4a2e16')
    head = set(ell(13, 22, 19, 19)) - set(ell(12, 24, 17, 18))
    head = [p for p in head if p[1] < 17 and p[0] > 5]
    cv.shade(head, '#ffc93c', '#fff3a0', '#b8860b')
    cv.outline()
    sparkle(cv, 27, 4)
    return cv


def sticky_swamp():  # 끈적한 점액 방울
    cv = Cv()
    body = set(ell(16, 19, 9, 9)) | set(poly([(16, 2), (23, 15), (9, 15)]))
    cv.shade(sorted(body), '#14857a', '#2fb3a3', '#0d5f58')
    cv.paint(ell(12, 17, 2, 3), '#7ff0e0')
    cv.put(11, 15, '#ffffff')
    cv.shade(ell(5, 26, 2, 2), '#14857a', '#2fb3a3', '#0d5f58')
    cv.shade(ell(27, 24, 2, 2), '#14857a', '#2fb3a3', '#0d5f58')
    cv.outline()
    return cv


SPRITES = {
    'dirt': ('흙', dirt), 'rock': ('암반', rock), 'swamp': ('점액 늪', swamp), 'ore': ('곡괭이 광맥', ore),
    'door': ('던전 입구', door), 'nest': ('번식 둥지', nest), 'cave': ('동굴 입구', cave), 'tree': ('나무', tree),
    'ambush_master': ('매복의 달인', ambush_master), 'mana_surge': ('마력 폭주', mana_surge),
    'toxic_spore': ('산성 폭발', toxic_spore), 'fertile_nest': ('비옥한 둥지', fertile_nest),
    'gluttony': ('재료 흡수', gluttony), 'harvest': ('수확', harvest),
    'golden_pick': ('황금 곡괭이', golden_pick), 'sticky_swamp': ('끈적한 늪', sticky_swamp),
}
CHARS = 'abcdefghijklmnopqrstuvwxyz'


def to_sprite(name, cv):
    colors = sorted({c for row in cv.g for c in row if c and c != K})
    key = {c: CHARS[i] for i, c in enumerate(colors)}
    key[K] = 'K'
    used = {c for row in cv.g for c in row if c}
    return {'name': name, 'pal': {key[c]: c for c in sorted(used, key=lambda c: key[c])},
            'rows': [''.join('.' if c is None else key[c] for c in row) for row in cv.g]}


def main():
    out = {k: to_sprite(name, fn()) for k, (name, fn) in SPRITES.items()}
    with open(os.path.join(ROOT, 'tile-sprites.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(len(out), 'sprites → design/tile-sprites.json')
    if len(sys.argv) > 1:
        sc = 6
        sheet = Image.new('RGB', (8 * (N * sc + 10), -(-len(out) // 8) * (N * sc + 10)), (26, 36, 38))
        d = ImageDraw.Draw(sheet)
        for i, k in enumerate(out):
            X, Y = (i % 8) * (N * sc + 10) + 5, (i // 8) * (N * sc + 10) + 5
            for y, row in enumerate(out[k]['rows']):
                for x, ch in enumerate(row):
                    if ch != '.':
                        d.rectangle([X + x * sc, Y + y * sc, X + x * sc + sc - 1, Y + y * sc + sc - 1], fill=out[k]['pal'][ch])
        sheet.save(sys.argv[1])


main()
