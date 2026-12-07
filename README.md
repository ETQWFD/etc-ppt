# etc · 网页版 PPT 播放器

七年级12班奔跑PPT · 极简全屏播放器，只读、不可编辑。左上角署名 **by etc|俊**。

- 打开即全屏播放，深色留白舞台，幻灯片等比铺满
- 键盘：`← →` / `空格` / `PageUp` `PageDown` 翻页，`Home` `End` 首尾，`F` 全屏，`O` 总览，`Esc` 退出
- 鼠标：左半屏上一页、右半屏下一页；滚轮翻页；底部控制条与进度条
- 触屏：左右滑动翻页
- 总览：缩略图九宫格，点击跳转
- **画笔批注**：`D` 或点控制条画笔进入，可在任意页自由勾画/圈重点；颜色 红/黄/蓝/绿/白/黑，粗细三档，橡皮擦、撤销（Ctrl+Z）、清空本页；标注按页保存，刷新不丢
- 深链：`/#12` 直达第 12 页
- 嵌入：`?nosplash=1` 跳过开场（大屏、iframe 自动播放）
- 诊断：`?debug=1` 左下角显示页数/加载状态/报错，排障用

## 目录

```
index.html            播放器
assets/style.css      样式
assets/app.js         逻辑
slides/manifest.json  页数 / 尺寸 / 版本（构建产物）
slides/1.png … N.png  每页一张图（构建产物）
etc.pptx              源文件（留档下载）
tools/build.sh        etc.pptx → slides/*.png
tools/placeholder.py  占位幻灯片生成
```

## 重建：没有 PPT 也能出片

如果原 PPT 已经损坏、只剩文字和照片，可以直接用内容稿生成整份演示：

```bash
python3 tools/make-deck.py content.json   # → slides/1..N.png
```

`content.json` 支持 7 种版式：`cover` 封面 / `section` 章节 / `bullets` 要点 /
`split` 图文 / `image` 全屏图 / `quote` 大字 / `end` 结尾。
配色、字体、页码、页脚全部自动排好，改文字即可换内容。

## 更新演示文稿

```bash
# 1. 把新的 etc.pptx 放到仓库根目录
# 2. 重新构建
bash tools/build.sh
# 3. 提交
git add -A && git commit -m "update deck" && git push
```

`build.sh` 用 LibreOffice 把 PPTX 转 PDF，再逐页渲染成 1920px 宽的 PNG，
并重写 `slides/manifest.json`；播放器读取 manifest，无需改任何代码。

## 说明

浏览器无法直接渲染 `.pptx`，因此站点在构建阶段把 PPT 渲染为逐页高清图，
播放时是像素级还原的静态画面（动画/切换效果不保留）。站点本身不提供任何编辑入口。

## 声音

幻灯片自带的配音（源文件内嵌的 `media1.mp3`）已转成 `assets/audio.m4a`（AAC 64k 单声道）。
点击「开始播放」或画面上任意位置后自动播放，右上角喇叭按钮或 `M` 键可开关，开关状态会记住。

## 换一份 PPT

```bash
bash tools/build.sh /path/to/xxx.pptx      # 自动转图 + 生成 manifest
```
若新 PPT 内嵌音频，按 `tools/pack.py` 注释取出 `ppt/media/media1.mp3` 后转码到 `assets/audio.m4a`。
