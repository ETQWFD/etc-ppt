#!/usr/bin/env python3
"""生成首批幻灯片（在 etc.pptx 上传前，让站点直接可用）。"""
import json, os
from PIL import Image, ImageDraw, ImageFont

W, H = 1920, 1080
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "slides")

BLACK = (8, 9, 11)
WHITE = (245, 246, 248)
GREY = (128, 132, 140)
DIM = (72, 75, 82)

F_BOLD = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
F_MED = "/usr/share/fonts/opentype/noto/NotoSansCJK-Medium.ttc"
F_LIGHT = "/usr/share/fonts/opentype/noto/NotoSansCJK-Light.ttc"


def font(path, size):
    try:
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.load_default()


def canvas():
    img = Image.new("RGB", (W, H), BLACK)
    d = ImageDraw.Draw(img)
    for y in range(80, H, 80):
        for x in range(80, W, 80):
            d.point((x, y), fill=(21, 22, 25))
    d.rectangle([64, 64, W - 64, H - 64], outline=(36, 38, 43), width=2)
    return img, d


def mid(d, text, f, y, fill):
    w = d.textlength(text, font=f)
    d.text(((W - w) / 2, y), text, font=f, fill=fill)


def cover():
    img, d = canvas()
    mid(d, "P R E S E N T A T I O N", font(F_LIGHT, 26), 322, DIM)
    mid(d, "etc", font(F_BOLD, 210), 372, WHITE)
    d.line([(W / 2 - 42, 656), (W / 2 + 42, 656)], fill=(92, 96, 104), width=2)
    mid(d, "by etc|高俊", font(F_LIGHT, 34), 702, GREY)
    mid(d, "只读演示播放器 · 全屏 · 不可编辑", font(F_LIGHT, 24), 902, (60, 63, 70))
    return img


def keys():
    img, d = canvas()
    mid(d, "怎么播放", font(F_BOLD, 84), 150, WHITE)
    mid(d, "只用这几下就够了", font(F_LIGHT, 28), 286, DIM)
    rows = [
        ("←  →", "上一页 / 下一页"),
        ("空格", "下一页"),
        ("O", "幻灯片总览"),
        ("F", "进入 / 退出全屏"),
    ]
    y = 400
    fk = font(F_MED, 32)
    fv = font(F_LIGHT, 32)
    for k, v in rows:
        kw = d.textlength(k, font=fk)
        d.text((420 - kw, y), k, font=fk, fill=(190, 194, 202))
        d.text((560, y), v, font=fv, fill=GREY)
        y += 120
    mid(d, "点击右半屏下一页，左半屏上一页；手机直接左右滑动", font(F_LIGHT, 24), 930, (58, 61, 68))
    return img


def replace():
    img, d = canvas()
    mid(d, "换成你的 PPT", font(F_BOLD, 84), 150, WHITE)
    mid(d, "三行命令，播放器不用改", font(F_LIGHT, 28), 286, DIM)

    box = [300, 400, 1620, 700]
    d.rounded_rectangle(box, radius=14, fill=(14, 15, 18), outline=(44, 46, 52), width=2)
    f = font(F_MED, 28)
    lines = [
        ("1", "把 etc.pptx 放到仓库根目录"),
        ("2", "bash tools/build.sh"),
        ("3", "git add -A && git commit -m deck && git push"),
    ]
    y = 440
    for n, t in lines:
        d.text((350, y), n, font=font(F_BOLD, 26), fill=(96, 100, 108))
        d.text((404, y), t, font=f, fill=(196, 200, 208))
        y += 84
    mid(d, "构建后每页渲染为 1920px 高清图，像素级还原", font(F_LIGHT, 24), 780, (62, 65, 72))
    return img


def main():
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith(".png"):
            os.remove(os.path.join(OUT, f))
    slides = [cover(), keys(), replace()]
    for i, im in enumerate(slides, 1):
        im.save(os.path.join(OUT, "%d.png" % i), optimize=True)
    manifest = {
        "title": "etc",
        "total": len(slides),
        "width": W,
        "height": H,
        "version": "start",
        "generatedAt": "start",
        "slides": ["slides/%d.png" % n for n in range(1, len(slides) + 1)],
    }
    with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, ensure_ascii=False, indent=2)
    print("ok %d" % len(slides))


if __name__ == "__main__":
    main()
