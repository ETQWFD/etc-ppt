#!/usr/bin/env python3
"""把站点打成一个自包含 HTML（CSS/JS/幻灯片全部内联），用于 EdgeOne 等单文件托管。"""
import base64, json, re, pathlib, sys

root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'index.html').read_text(encoding='utf-8')
css = (root / 'assets/style.css').read_text(encoding='utf-8')
ink = (root / 'assets/ink.js').read_text(encoding='utf-8')
app = (root / 'assets/app.js').read_text(encoding='utf-8')
man = json.loads((root / 'slides/manifest.json').read_text(encoding='utf-8'))

def data_uri(rel):
    p = root / rel.split('?')[0]
    ext = p.suffix.lower()
    mime = {'.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg'}.get(ext, 'image/png')
    return 'data:%s;base64,%s' % (mime, base64.b64encode(p.read_bytes()).decode())

deck = dict(man)
deck['slides'] = [data_uri(s) for s in man['slides']]
deck['version'] = str(man.get('version', '1')) + '-single'

html = re.sub(r'<link[^>]+style\.css[^>]*>', lambda m: '<style>\n' + css + '\n</style>', html)
html = re.sub(r'<script[^>]+ink\.js[^>]*></script>',
              lambda m: '<script>\n' + ink + '\n</script>', html)
html = re.sub(r'<script[^>]+app\.js[^>]*></script>',
              lambda m: '<script>window.__ETC_DECK=' + json.dumps(deck, ensure_ascii=False) +
              ';(function(){var f=window.fetch;window.fetch=function(u,o){'
              'if(String(u).indexOf("manifest.json")>-1){return Promise.resolve(new Response('
              'JSON.stringify(window.__ETC_DECK),{status:200,headers:{"content-type":"application/json"}}));}'
              'return f.apply(this,arguments);};})();</script>\n<script>\n' + app + '\n</script>', html)

audio = root / 'assets/audio.m4a'
if audio.exists():
    b64 = base64.b64encode(audio.read_bytes()).decode()
    html = html.replace('src="assets/audio.m4a"', 'src="data:audio/mp4;base64,' + b64 + '"')

out = root / 'dist/standalone.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding='utf-8')
print(out, round(out.stat().st_size / 1024), 'KB')
