#!/usr/bin/env python3
"""生成占位幻灯片（在 etc.pptx 上传前让站点可用）。"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

W, H = 1920, 1080
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "slides")
BLACK = (8, 9, 11)
WHITE = (245, 246, 248)
GREY = (120, 124, 132)
DIM = (70, 73, 80)

FONT_BOLD = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
FONT_MED = "/usr/share/fonts/opentype/noto/NotoSansCJK-Medium.ttc"
FONT_LIGHT = "/usr/share/fonts/opentype/noto/NotoSansCJK-Light.ttc"


def font(path, size):
    try:
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.load_default()


def canvas():
    img = Image.new("RGB", (W, H), BLACK)
    d = ImageDraw.Draw(img)
    # 极淡的网格点阵，制造质感
    for y in range(80, H, 80):
        for x in range(80, W, 80):
            d.point((x, y), fill=(22, 23, 26))
    # 边框
    d.rectangle([60, 60, W - 60, H - 60], outline=(38, 40, 45), width=2)
    return img, d


def centered(d, text, f, y, fill):
    w = d.textlength(text, font=f)
    d.text(((W - w) / 2, y), text, font=f, fill=fill)


def slide_cover():
    img, d = canvas()
    f_eyebrow = font(FONT_LIGHT, 26)
    f_title = font(FONT_BOLD, 210)
    f_sub = font(FONT_LIGHT, 34)

    centered(d, "P R E S E N T A T I O N", f_eyebrow, 330, DIM)
    centered(d, "etc", f_title, 380, WHITE)
    d.line([(W / 2 - 40, 660), (W / 2 + 40, 660)], fill=(90, 94, 102), width=2)
    centered(d, "by etc|高俊", f_sub, 706, GREY)
    centered(d, "等待上传 etc.pptx · 上传后将自动生成全部页面", font(FONT_LIGHT, 24), 900, (58, 61, 68))
    return img


def slide_waiting():
    img, d = canvas()
    f_big = font(FONT_BOLD, 96)
    f_body = font(FONT_LIGHT, 32)
    f_code = font(FONT_MED, 28)

    centered(d, "还没有演示文稿", f_big, 400, WHITE)
    centered(d, "把 etc.pptx 放到仓库根目录，执行 bash tools/build.sh", f_body, 560, GREY)
    centered(d, "页面会自动重建，播放器无需改动", f_body, 616, GREY)

    # 命令块
    box_w, box_h = 760, 96
    x0, y0 = (W - box_w) / 2, 700
    d.rounded_rectangle([x0, y0, x0 + box_w, y0 + box_h], radius=12,
                        fill=(15, 16, 19), outline=(44, 46, 52), width=2)
    d.text((x0 + 40, y0 + 32), "bash tools/build.sh", font=f_code, fill=(190, 194, 200))
    return img


def slide_ready():
    img, d = canvas()
    f_big = font(FONT_BOLD, 88)
    f_body = font(FONT_LIGHT, 30)
    centered(d, "准备就绪", f_big, 420, WHITE)
    centered(d, "← → 翻页　·　F 全屏　·　O 总览　·　Esc 退出", f_body, 570, GREY)
    centered(d, "播放器只读，不提供任何编辑功能", f_body, 930, (58, 61, 68))
    return img


def main():
    os.makedirs(OUT, exist_ok=True)
    slides = [slide_cover(), slide_waiting(), slide_ready()]
    for idx, im in enumerate(slides, 1):
        im.save(os.path.join(OUT, "%d.png" % idx), optimize=True)
    manifest = {
        "title": "etc",
        "total": len(slides),
        "width": W,
        "height": H,
        "version": "placeholder",
        "generatedAt": "placeholder",
        "slides": ["slides/%d.png" % n for n in range(1, len(slides) + 1)],
    }
    with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print("✓ 占位幻灯片已生成：%d 页" % len(slides))


if __name__ == "__main__":
    main()
