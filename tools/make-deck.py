#!/usr/bin/env python3
"""把一份 content.json 直接排成幻灯片（1920×1080 PNG）。

用法：
    python3 tools/make-deck.py content.json

content.json 结构：
{
  "title": "etc",
  "theme": {"bg": "#0B0C0F", "fg": "#F5F6F8", "muted": "#8A8F98", "accent": "#CBA55C"},
  "slides": [
    {"layout": "cover",  "eyebrow": "2026 · 项目汇报", "title": "城市之眼", "subtitle": "…", "meta": "汇报人 / 日期"},
    {"layout": "section","index": "01", "title": "项目概览", "subtitle": "…"},
    {"layout": "bullets","title": "三个关键判断", "kicker": "KEY POINTS", "items": ["…","…"]},
    {"layout": "split",  "title": "场地条件", "items": ["…"], "image": "assets/a.jpg"},
    {"layout": "image",  "image": "assets/a.jpg", "caption": "效果图 · 北立面"},
    {"layout": "quote",  "text": "一句话结论。", "by": "— 署名"},
    {"layout": "end",    "title": "谢谢", "subtitle": "…"}
  ]
}
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

W, H = 1920, 1080
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "slides")

FB = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
FM = "/usr/share/fonts/opentype/noto/NotoSansCJK-Medium.ttc"
FL = "/usr/share/fonts/opentype/noto/NotoSansCJK-Light.ttc"

THEME = {"bg": "#0B0C0F", "fg": "#F5F6F8", "muted": "#8A8F98", "accent": "#CBA55C"}

_cache = {}


def font(path, size):
    k = (path, size)
    if k not in _cache:
        _cache[k] = ImageFont.truetype(path, size)
    return _cache[k]


def hx(c):
    c = c.lstrip("#")
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    a, b = hx(a), hx(b)
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def wrap(d, text, f, maxw):
    """中英混排按宽度折行。"""
    lines, cur = [], ""
    for ch in text:
        if ch == "\n":
            lines.append(cur); cur = ""; continue
        if d.textlength(cur + ch, font=f) > maxw and cur:
            lines.append(cur); cur = ch
        else:
            cur += ch
    if cur:
        lines.append(cur)
    return lines


def draw_lines(d, lines, x, y, f, fill, lh):
    for ln in lines:
        d.text((x, y), ln, font=f, fill=fill)
        y += lh
    return y


def canvas(th):
    img = Image.new("RGB", (W, H), hx(th["bg"]))
    return img, ImageDraw.Draw(img)


def bg_marks(d, th):
    for y in range(120, H - 60, 120):
        for x in range(120, W - 60, 120):
            d.point((x, y), fill=mix(th["bg"], th["fg"], 0.05))
    d.rectangle([72, 72, W - 72, H - 72], outline=mix(th["bg"], th["fg"], 0.09), width=2)


def footer(d, th, idx, total, deck_title):
    f = font(FL, 22)
    d.text((108, H - 104), deck_title, font=f, fill=mix(th["bg"], th["fg"], 0.26))
    t = "%02d / %02d" % (idx, total)
    d.text((W - 108 - d.textlength(t, font=f), H - 104), t, font=f, fill=mix(th["bg"], th["fg"], 0.26))


# ---------------- 版式 ----------------

def s_cover(th, s, idx, total, deck_title):
    img, d = canvas(th)
    bg_marks(d, th)
    y = 300
    if s.get("eyebrow"):
        f = font(FL, 26)
        d.text((150, y), s["eyebrow"].upper(), font=f, fill=hx(th["accent"]))
        y += 70
    f = font(FB, 108)
    for ln in wrap(d, s.get("title", ""), f, W - 320):
        d.text((146, y), ln, font=f, fill=hx(th["fg"]))
        y += 132
    if s.get("subtitle"):
        y += 40
        f2 = font(FL, 34)
        for ln in wrap(d, s["subtitle"], f2, W - 420):
            d.text((150, y), ln, font=f2, fill=hx(th["muted"]))
            y += 52
    if s.get("meta"):
        f3 = font(FL, 24)
        d.text((150, H - 180), s["meta"], font=f3, fill=mix(th["bg"], th["fg"], 0.38))
    footer(d, th, idx, total, deck_title)
    return img


def s_section(th, s, idx, total, deck_title):
    img, d = canvas(th)
    bg_marks(d, th)
    if s.get("index"):
        f = font(FB, 220)
        d.text((120, 250), s["index"], font=f, fill=mix(th["bg"], th["accent"], 0.55))
    d.line([(150, 560), (150 + 120, 560)], fill=hx(th["accent"]), width=4)
    f = font(FB, 78)
    y = 610
    for ln in wrap(d, s.get("title", ""), f, W - 340):
        d.text((150, y), ln, font=f, fill=hx(th["fg"]))
        y += 100
    if s.get("subtitle"):
        f2 = font(FL, 30)
        for ln in wrap(d, s["subtitle"], f2, W - 480):
            d.text((150, y + 10), ln, font=f2, fill=hx(th["muted"]))
            y += 46
    footer(d, th, idx, total, deck_title)
    return img


def s_bullets(th, s, idx, total, deck_title):
    img, d = canvas(th)
    bg_marks(d, th)

    items = s.get("items") or []
    n = max(1, len(items))
    fs = 38 if n <= 4 else (32 if n <= 6 else 28)
    f_item = font(FL, fs)
    lh = int(fs * 1.55)
    tw = W - 460
    f_title = font(FB, 68)

    title_lines = wrap(d, s.get("title", ""), f_title, W - 340) if s.get("title") else []
    item_lines = [wrap(d, it, f_item, tw) for it in items]

    block = 0
    if s.get("kicker"):
        block += 56
    block += len(title_lines) * 88
    block += 56
    for ls in item_lines:
        block += len(ls) * lh + 16

    y = max(150, (H - block) // 2 - 10)

    if s.get("kicker"):
        d.text((150, y), s["kicker"].upper(), font=font(FL, 24), fill=hx(th["accent"]))
        y += 56
    for ln in title_lines:
        d.text((150, y), ln, font=f_title, fill=hx(th["fg"]))
        y += 88
    y += 56
    for ls in item_lines:
        d.rectangle([150, y + int(fs * 0.42), 168, y + int(fs * 0.42) + 3], fill=hx(th["accent"]))
        for ln in ls:
            d.text((200, y), ln, font=f_item, fill=mix(th["bg"], th["fg"], 0.86))
            y += lh
        y += 16
    footer(d, th, idx, total, deck_title)
    return img


def paste_cover(img, path, box):
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    try:
        im = Image.open(path).convert("RGB")
    except Exception:
        im = Image.new("RGB", (w, h), (26, 28, 33))
    r = max(w / im.width, h / im.height)
    im = im.resize((int(im.width * r + 1), int(im.height * r + 1)), Image.LANCZOS)
    left = (im.width - w) // 2
    top = (im.height - h) // 2
    img.paste(im.crop((left, top, left + w, top + h)), (x0, y0))


def s_image(th, s, idx, total, deck_title):
    img, d = canvas(th)
    paste_cover(img, s.get("image", ""), (0, 0, W, H))
    # 底部渐变遮罩
    GH = 380
    grad = Image.new("L", (1, GH))
    for i in range(GH):
        grad.putpixel((0, i), int(225 * (i / GH) ** 1.5))
    mask = grad.resize((W, GH))
    dark = Image.new("RGB", (W, GH), (4, 5, 7))
    img.paste(dark, (0, H - GH), mask)
    d = ImageDraw.Draw(img)
    if s.get("caption"):
        f = font(FM, 30)
        d.text((110, H - 186), s["caption"], font=f, fill=(255, 255, 255))
    footer(d, th, idx, total, deck_title)
    return img


def s_split(th, s, idx, total, deck_title):
    img, d = canvas(th)
    img.paste(Image.new("RGB", (W, H), mix(th["bg"], "#000000", 0.35)), (0, 0))
    d = ImageDraw.Draw(img)
    nw = 790
    paste_cover(img, s.get("image", ""), (W - 60 - nw, 60, W - 60, H - 60))
    d = ImageDraw.Draw(img)
    y = 210
    if s.get("kicker"):
        d.text((110, y), s["kicker"].upper(), font=font(FL, 24), fill=hx(th["accent"]))
        y += 56
    f = font(FB, 60)
    for ln in wrap(d, s.get("title", ""), f, nw + 120):
        d.text((110, y), ln, font=f, fill=hx(th["fg"]))
        y += 78
    y += 40
    f2 = font(FL, 28)
    for it in (s.get("items") or []):
        d.rectangle([110, y + 14, 126, y + 17], fill=hx(th["accent"]))
        for ln in wrap(d, it, f2, nw + 60):
            d.text((152, y), ln, font=f2, fill=mix(th["bg"], th["fg"], 0.82))
            y += 44
        y += 10
    f = font(FL, 22)
    d.text((110, H - 104), deck_title, font=f, fill=mix(th["bg"], th["fg"], 0.26))
    t = "%02d / %02d" % (idx, total)
    d.text((150 + 92, H - 104), t, font=f, fill=mix(th["bg"], th["fg"], 0.26))
    return img


def s_quote(th, s, idx, total, deck_title):
    img, d = canvas(th)
    bg_marks(d, th)
    f = font(FB, 76)
    lines = wrap(d, s.get("text", ""), f, W - 400)
    total_h = len(lines) * 108
    y = (H - total_h) // 2 - 40
    for i, ln in enumerate(lines):
        d.text((200, y), ln, font=f, fill=hx(th["fg"]))
        y += 108
    if s.get("by"):
        d.text((200, y + 44), s["by"], font=font(FL, 30), fill=hx(th["accent"]))
    footer(d, th, idx, total, deck_title)
    return img


def s_end(th, s, idx, total, deck_title):
    img, d = canvas(th)
    bg_marks(d, th)
    f = font(FB, 96)
    t = s.get("title", "谢谢")
    d.text(((W - d.textlength(t, font=f)) / 2, 400), t, font=f, fill=hx(th["fg"]))
    d.line([(W / 2 - 42, 560), (W / 2 + 42, 560)], fill=hx(th["accent"]), width=3)
    if s.get("subtitle"):
        f2 = font(FL, 30)
        t2 = s["subtitle"]
        d.text(((W - d.textlength(t2, font=f2)) / 2, 600), t2, font=f2, fill=hx(th["muted"]))
    footer(d, th, idx, total, deck_title)
    return img


RENDER = {
    "cover": s_cover, "section": s_section, "bullets": s_bullets,
    "image": s_image, "split": s_split, "quote": s_quote, "end": s_end,
}


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "content.json")
    with open(src, encoding="utf-8") as fh:
        spec = json.load(fh)

    th = dict(THEME)
    th.update(spec.get("theme") or {})
    base = os.path.dirname(os.path.abspath(src))
    slides = spec.get("slides") or []
    total = len(slides)
    title = spec.get("title", "etc")

    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith(".png") or f.endswith(".jpg"):
            os.remove(os.path.join(OUT, f))

    names = []
    for i, s in enumerate(slides, 1):
        lay = s.get("layout", "bullets")
        fn = RENDER.get(lay, s_bullets)
        if s.get("image") and not os.path.isabs(s["image"]):
            s["image"] = os.path.join(base, s["image"])
        img = fn(th, s, i, total, title)
        if lay in ("image", "split"):
            name = "%d.jpg" % i
            img.save(os.path.join(OUT, name), quality=90, optimize=True, progressive=True)
        else:
            name = "%d.png" % i
            img.save(os.path.join(OUT, name), optimize=True)
        names.append("slides/" + name)
        print("  %02d %-8s %s" % (i, lay, name))

    manifest = {
        "title": title, "total": total, "width": W, "height": H,
        "version": "deck-%d" % total,
        "slides": names,
    }
    with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, ensure_ascii=False, indent=2)
    print("✓ %d 页已生成" % total)


if __name__ == "__main__":
    main()
