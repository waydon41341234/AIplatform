"""把原型打包成一个单文件 HTML（CSS、JS、图片全部内嵌），双击或在任何预览里都能打开。

用法：python3 prototype/build-single.py  → 生成 prototype/dist/prototype-single.html
"""
import base64
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent
CAP = 15_500_000  # 单文件上限 15.5 MB（十进制，按严的算）
MIME = {'.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp'}


# 单文件体积上限 15.5 MB（发布 Artifact 的页面上限 16MB）。AI 一键设计的两套 21 套素材只在单文件里重压一份更小的（源文件不动，
# 多文件版照旧用原图）：画布上入口图标最大约 40 CSS px、Banner 约 355 CSS px 宽，缩到下面的尺寸肉眼看不出差别。
#   ai-tpl（Claude 免费模版）：入口图标 96×96 → 56×56（q72，透明 q50）；Banner 720×212 → 640×188 q50
#   ai-codex（「生成 3 套」结果）：入口图标 64×64 → 56×56（同上）；Banner 690×203 → 640×188 q55
# 没装 Pillow 时照原样内嵌；写完后检查体积，超过上限就报错退出（退出码 1），不会悄悄生成一个超限的单文件（11-28 QA）。
SHRINK = [
    (re.compile(r'^ai-tpl/[^/]+/(acct|bn|gm)-[\w-]+\.webp$'), {'size': (56, 56), 'quality': 72, 'alpha_quality': 50}),
    (re.compile(r'^ai-tpl/[^/]+/banner-\d\.webp$'), {'width': 640, 'quality': 50}),
    (re.compile(r'^ai-codex/[^/]+/banner\.webp$'), {'width': 640, 'quality': 50}),
    (re.compile(r'^ai-jackpot/\w+\.webp$'), {'width': 480, 'quality': 50}),  # 彩金池 AI 底图 7 张（11-30）702×160 → 480×109，画布显示 351 宽
    (re.compile(r'^ai-codex/[^/]+/(acct|bn|gm|notice)-[\w-]+\.webp$'), {'size': (56, 56), 'quality': 72, 'alpha_quality': 50}),
    # 11-30 v4：自定义模版结果页真实模块图（750 宽，悬浮层 / G4 竖栏带透明）在结果页显示约 375 CSS px 宽 → 单文件里缩到 80%（600 宽）q50，保留透明
    (re.compile(r'^ct-real/classic/\w+\.webp$'), {'scale': 0.8, 'quality': 50, 'alpha_quality': 60}),
    # 编辑器 Banner 素材库 / 默认 Banner（1020×300 等）画布上约 355 CSS px 宽 → 720 宽 q60（腾地方给上面的真实模块图）
    (re.compile(r'^ai-banner/[\w-]+\.webp$'), {'width': 720, 'quality': 60, 'keep_alpha': True}),
]
try:
    import io
    from PIL import Image
except ImportError:  # pragma: no cover
    Image = None
    print('提示：没有 Pillow，AI 模版素材照原图内嵌，单文件可能超过 15.5 MB（pip install pillow）', file=sys.stderr)


def shrink(name, raw):
    if Image is None or not name.endswith('.webp'):
        return raw
    for rx, o in SHRINK:
        if not rx.match(name):
            continue
        im = Image.open(io.BytesIO(raw))
        if 'size' in o:
            im = im.convert('RGBA')
            if im.size != o['size']:
                im = im.resize(o['size'], Image.LANCZOS)
        elif 'scale' in o or o.get('keep_alpha'):
            im = im.convert('RGBA' if 'A' in im.getbands() else 'RGB')
            w = round(im.width * o['scale']) if 'scale' in o else min(im.width, o['width'])
            if w != im.width:
                im = im.resize((w, max(1, round(im.height * w / im.width))), Image.LANCZOS)
        else:
            im = im.convert('RGB')
            if im.width > o['width']:
                im = im.resize((o['width'], round(im.height * o['width'] / im.width)), Image.LANCZOS)
        b = io.BytesIO()
        im.save(b, 'WEBP', method=6, **{k: v for k, v in o.items() if k in ('quality', 'alpha_quality')})
        return min(raw, b.getvalue(), key=len)
    return raw


def data_uri(name):
    p = ROOT / 'assets' / name
    return f"data:{MIME[p.suffix]};base64," + base64.b64encode(shrink(name, p.read_bytes())).decode()


# 递归收集 assets（含 thumbs/ 子目录），key 是相对 assets/ 的路径
# AI 风格模版 / Codex 21 套的 thumb.webp 只是 Figma 对照图，原型里卡片是实时渲染，不打进单文件（省 ~1.7MB）
# 自定义模版 12 张配色版本整页图（~5.5MB）+ 经典蓝白结果图 result-classic.jpg 不内嵌，发布 Artifact 时作为附带文件 assets/custom-tpl/*.jpg
# 11-30 v4：结果页改成真实模块图拼整页；单文件只内嵌 ct-real/classic/，其他风格 ct-real/<风格>/ 引用相对路径（发布时作为附带文件），加载不到时页面换回经典蓝白；result-classic.jpg 已不再引用
SKIP = re.compile(r'^(ai-(tpl|codex)/[^/]+/thumb\.webp|custom-tpl/(result|banner)-[A-D]-\w+\.jpg|custom-tpl/result-classic\.jpg|ct-real/(?!classic/).+)$')
assets = {p.relative_to(ROOT / 'assets').as_posix(): data_uri(p.relative_to(ROOT / 'assets').as_posix())
          for p in sorted((ROOT / 'assets').rglob('*')) if p.suffix in MIME and not SKIP.match(p.relative_to(ROOT / 'assets').as_posix())}
html = (ROOT / 'index.html').read_text(encoding='utf-8')

# CSS：背景图换成内嵌
def css(m):
    s = (ROOT / m.group(1)).read_text(encoding='utf-8')
    s = re.sub(r"url\(\.\./assets/([\w.-]+)\)", lambda a: f"url({assets[a.group(1)]})", s)
    return f"<style>\n{s}\n</style>"

html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', css, html)

# JS 原样内嵌，不改源码（以前在 JS 里替换路径会弄坏单引号字符串）；
# 图片在运行时由下面的 MutationObserver 把 src="assets/…" 换成内嵌数据。
def js(m):
    s = (ROOT / m.group(1)).read_text(encoding='utf-8')
    return f"<script>\n{s.replace('</script>', '<\\/script>')}\n</script>"

html = re.sub(r'<script src="([^"]+)"></script>', js, html)
import json
a_map = ('<script>window.A_ = ' + json.dumps(assets) + ''';
(function () {
  // 先在 innerHTML / insertAdjacentHTML 写入前把 assets/ 路径换成内嵌数据，避免发出失败请求
  const sub = (h) => typeof h === 'string' && h.includes('assets/') ? h.replace(/(["'(])assets\\/([\\w./-]+)/g, (m, q, k) => window.A_[k] ? q + window.A_[k] : m) : h;
  const d = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
  Object.defineProperty(Element.prototype, 'innerHTML', { get: d.get, set(v) { d.set.call(this, sub(v)); }, configurable: true });
  const ia = Element.prototype.insertAdjacentHTML; Element.prototype.insertAdjacentHTML = function (pos, h) { return ia.call(this, pos, sub(h)); };
  const fix = (el) => { const v = el.getAttribute && el.getAttribute('src'); if (v && v.startsWith('assets/') && window.A_[v.slice(7)]) el.setAttribute('src', window.A_[v.slice(7)]); };
  const scan = (n) => { if (n.nodeType !== 1) return; if (n.tagName === 'IMG') fix(n); n.querySelectorAll && n.querySelectorAll('img[src^="assets/"]').forEach(fix); };
  new MutationObserver((ms) => ms.forEach((m) => { if (m.type === 'attributes') fix(m.target); else m.addedNodes.forEach(scan); }))
    .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
})();</script>\n''')
html = html.replace('<div id="app"></div>', '<div id="app"></div>\n' + a_map, 1)
html = html.replace('<link rel="icon" href="assets/logo-orb.webp">', '')

out = ROOT / 'dist' / 'prototype-single.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding='utf-8')
print(out, len(html.encode('utf-8')), 'B', round(len(html.encode('utf-8')) / 1048576, 2), 'MiB')

# 展示版（给老板 / 外部看）：去掉原型快捷条（语言、日夜、演示失败开关），平台内的语言和日夜切换仍可用
boss = html.replace('</body>', "<script>window.PROTO_BAR = function () { return ''; }; window.render && window.render();</script>\n</body>", 1)
boss = re.sub(r'<title>.*?</title>', '<title>定制设计平台 · 原型展示</title>', boss, count=1, flags=re.S)
out2 = ROOT / 'dist' / 'prototype-showcase.html'
out2.write_text(boss, encoding='utf-8')
print(out2, len(boss.encode('utf-8')), 'B')

over = [(o.name, n) for o, n in ((out, len(html.encode('utf-8'))), (out2, len(boss.encode('utf-8')))) if n > CAP]
if over:
    why = '没有 Pillow，AI 模版素材没有重压（pip install pillow 后重跑）' if Image is None else '内嵌的素材太多，先缩小或去掉不需要的图'
    for name, n in over:
        print(f'错误：{name} {n} B 超过上限 {CAP} B（15.5 MB）：{why}', file=sys.stderr)
    sys.exit(1)
