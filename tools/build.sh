#!/usr/bin/env bash
# ============================================================
# etc · 把 etc.pptx 构建成网页播放器可用的幻灯片
# 用法： bash tools/build.sh [path/to/xxx.pptx]
# 产物： slides/1.png … slides/N.png + slides/manifest.json + etc.pptx
# ============================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="${1:-$ROOT/etc.pptx}"
WIDTH="${WIDTH:-1920}"

if [ ! -f "$SRC" ]; then
  echo "✗ 找不到 PPT：$SRC"
  echo "  把 etc.pptx 放到仓库根目录，或执行： bash tools/build.sh /path/to/xxx.pptx"
  exit 1
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "→ 转换 PPT 为 PDF …"
soffice --headless --norestore --invisible \
        --convert-to pdf --outdir "$TMP" "$SRC" >/dev/null 2>&1

PDF="$TMP/$(basename "${SRC%.*}").pdf"
if [ ! -f "$PDF" ]; then
  echo "✗ PDF 转换失败"
  exit 1
fi

PAGES="$(pdfinfo "$PDF" | awk '/^Pages:/{print $2}')"
echo "→ 共 $PAGES 页，渲染为图片（宽 ${WIDTH}px）…"

mkdir -p "$TMP/png"
pdftoppm -png -r 150 -scale-to-x "$WIDTH" -scale-to-y -1 "$PDF" "$TMP/png/s" >/dev/null 2>&1

mkdir -p "$ROOT/slides"
rm -f "$ROOT"/slides/*.png "$ROOT"/slides/*.jpg "$ROOT/slides/manifest.json"

i=0
for f in $(ls "$TMP/png"/*.png | sort -V); do
  i=$((i + 1))
  # 削掉渲染时多出的 1px 边缘（LibreOffice 偶发白边），q90 输出（体积小一半以上，加载更快）
  convert "$f" -shave 0x1 -strip -quality "${QUALITY:-86}" -interlace JPEG "$ROOT/slides/$i.jpg"
done

# 实际尺寸
read -r W H < <(python3 - "$ROOT/slides/1.jpg" <<'PY'
import sys
from PIL import Image
im = Image.open(sys.argv[1])
print(im.width, im.height)
PY
)

TITLE="$(basename "${SRC%.*}")"
STAMP="$(date +%Y%m%d%H%M%S)"

python3 - "$ROOT/slides/manifest.json" "$TITLE" "$i" "$W" "$H" "$STAMP" <<'PY'
import json, sys
path, title, total, w, h, version = sys.argv[1:7]
data = {
    "title": title,
    "total": int(total),
    "width": int(w),
    "height": int(h),
    "version": version,
    "generatedAt": version,
    "slides": ["slides/%d.jpg" % n for n in range(1, int(total) + 1)],
}
with open(path, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
print("✓ manifest:", data["total"], "页", data["width"], "x", data["height"])
PY

# 源文件留档，便于下载
if [ "$(readlink -f "$SRC")" != "$(readlink -f "$ROOT/etc.pptx" 2>/dev/null || echo NONE)" ]; then
  cp -f "$SRC" "$ROOT/etc.pptx"
fi

SIZE="$(du -sh "$ROOT/slides" | cut -f1)"
echo "✓ 完成：$i 页，$W × $H，slides/ 共 $SIZE"
