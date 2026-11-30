/* 自定义模版 · 导出素材提示词（外部生图，11-30）：编辑器右栏「AI 一键生成」下面「导出素材提示词 · 免费」→ 素材清单（C.stage = 'ext'）→
 * 复制提示词到即梦 / Midjourney / GPT Image 生图 → 回来上传（尺寸不符先自动居中裁切 + 裁切弹窗；拼图上传后切分弹窗）→ 必须素材齐了 →「生成页面 · 免费」
 * → 结果（C.stage = 'xres'，实时模块 + 你上传的素材，0 点，可下载 Figma 源文件）。
 * Figma FikSmkYSPbP30PrjagWyYl 页「04-11-30 素材提示词 · 外部生图」66279:7763（E0 / A1–A5，电脑 + 手机），文案 ct/ext-*（js/i18n-custom.js，同名 Figma 变量）。
 * 依赖 customtpl.js 暴露的 window.CT_X（状态 C、realPage、copyText、ctDialog / ctSheet …）和 ct-modules.js（实时模块）。
 * 素材项怎么来：按当前排版算——Banner 有 Banner 模块才要、尺寸跟 B5~B8；游戏卡片配件有游戏分区才要；彩金池有彩金池模块才要（尺寸跟 J1 / J2）；
 *   Logo / 游戏类型 / 消息中心 / 中部导航功能 / 底部导航是整套规范素材，换布局也用得上，所以一直要（11-30 业主：中部导航 35 个、底部导航 21 个 × 2 态都要，彩色 / 品牌图标用平台默认）。
 * 上传的图只放内存（C.ext），不进 localStorage（data URL 太大）。 */
(function () {
  const S = window.S, A = window.ACT, t = window.t, esc = window.esc, ic = window.ic;
  const K = () => window.CT_X;
  // 规范里的图标名（实时模块上的中文标签按名字对回切出来的格子）
  const GT = ['热门', '棋牌', '捕鱼', '真人', '电子', '体育', '电竞', '斗鸡', '彩票', '试玩', '区块链', '最近', '收藏'];
  const FN = ['稽核', '投注记录', '安全中心', '利息宝', 'VIP', '客服', '任务', '返水', '存款', '提现', 'APP下载', '信用借款', '分享赚钱', '收藏', '最近', '试玩', '客服代充', '立即分享', '待领取', '领取记录', '账户明细', '提现管理', '有奖反馈', '找回余额', '优惠', '个人资料', '个人报表', '语言', '更多', '搜索', '公积金', '自我禁止', '找到我们', '赛事资讯', '我的记录'];
  const BN = ['首页', '优惠', '我的', '客服', 'VIP', '利息宝', '任务', '返水', '提现', '存款', '注册', '登录', 'APP下载', '立即分享', '信用借款', '分享赚钱', '收藏', '最近', '试玩', '赛事资讯', '我的记录'];
  const ALIAS = { 充值: '存款', 分享: '分享赚钱' };
  const idxOf = (list, label) => { let s = String(label || '').trim(); s = ALIAS[s] || s; if (!s) return -1; const i = list.indexOf(s); return i >= 0 ? i : list.findIndex((n) => s.startsWith(n)); };
  // 尺寸（上传规格，@2x）：Banner 跟布局、彩金池跟布局
  const BSZ = { B5: [1500, 680], B6: [1020, 300], B7: [1020, 300], B8: [320, 202] };
  const JSZ = { J1: [1500, 240], J2: [1500, 840] };
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const ratio = (w, h) => { const g = gcd(w, h); return `${w / g}:${h / g}`; };
  const NICE = [[1, 1], [5, 4], [4, 3], [3, 2], [16, 10], [16, 9], [2, 1], [21, 9], [3, 1], [4, 1], [4, 5], [3, 4], [2, 3], [9, 16], [1, 2]];
  function niceRatio(w, h) { const r = w / h; let best = null; NICE.forEach(([a, b]) => { const e = Math.abs(a / b / r - 1); if (e < 0.02 && (!best || e < best[0])) best = [e, `${a}:${b}`]; }); if (best) return best[1]; const g = gcd(w, h); return w / g <= 40 ? ratio(w, h) : r.toFixed(2) + ':1'; }
  const TOL = 0.03; // 比例差 3% 以内算合格

  // ---------- 状态 ----------
  const X = () => { const C = K().C; return C.ext || (C.ext = { tag: 'platinum', st: {}, hl: null, tab: 'list', dlg: null, scroll: null }); };
  const mob = () => K().mob();
  const tagName = (k) => K().tagName(k);
  const visB = () => K().C.doc.blocks.filter((b) => !b.hid);

  // ---------- 素材项（按当前排版算，见文件头）----------
  function items() {
    const vis = visB(), has = (m) => vis.find((b) => b.m === m);
    const L = [{ k: 'logo', n: 1, g: 'logo', req: true, w: 480, h: 100, rr: [3.3, 6], up: 'upload-gif', chips: ['transparent'] }];
    const bn = has('banner');
    if (bn) { const [w, h] = BSZ[bn.o] || BSZ.B7; L.push({ k: 'banner', n: 2, g: 'banner', w, h, o: bn.o, max: 3, chips: ['fullbleed', 'notext'] }); }
    L.push({ k: 'gametype', n: 3, g: 'gametype', req: true, w: 100, h: 76, sheets: [[5, 3, 13]], chips: ['solid', 'notext', 'sheet'] });
    L.push({ k: 'msg', n: 4, g: 'midnav', req: true, w: 80, h: 70, sheets: [[4, 1, 4]], chips: ['solid', 'notext', 'sheet'] });
    L.push({ k: 'fn', n: 5, g: 'midnav', req: true, w: 80, h: 70, sheets: [[5, 4, 20], [5, 3, 15]], chips: ['solid', 'notext', 'sheet'] });
    L.push({ k: 'bn', n: 6, g: 'bottomnav', req: true, w: 70, h: 70, sheets: [[7, 2, 14], [7, 2, 14], [7, 2, 14]], chips: ['solid', 'notext', 'sheet'] });
    const z = has('zone');
    if (z) {
      L.push({ k: 'badge', n: 7, g: 'card', zone: z, w: 54, h: 40, chips: ['transparent', 'notext'] });
      L.push({ k: 'fav', n: 8, g: 'card', zone: z, w: 50, h: 50, sheets: [[2, 1, 2]], chips: ['solid', 'sheet'] });
      L.push({ k: 'fallback', n: 9, g: 'card', zone: z, w: 180, h: 180, chips: ['notext'] });
    }
    const j = has('jackpot');
    if (j) { const [w, h] = JSZ[j.o] || JSZ.J1; L.push({ k: 'jackpot', n: 10, g: 'jackpot', w, h, o: j.o, chips: ['fullbleed', 'notext'] }); }
    L.push({ k: 'ref', n: 11, g: 'ref', ref: true, w: 750, h: 1624, chips: [] });
    let i = 0;
    L.forEach((it) => { it.no = it.ref ? t('ct/ext-ref-no') : String(++i); });
    return L;
  }
  const itemOf = (k) => items().find((x) => x.k === k);
  const cw = (tag) => t('ct/ext-cw-' + (window.I18N['ct/ext-cw-' + tag] ? tag : 'classic')).split('|');
  function vars(it, tag = X().tag) {
    const [A1, B1, M1, L1] = cw(tag);
    const o = it.o || '';
    return { A: A1, B: B1, M: M1, L: L1, b: t('ct/ext-brand'), w: it.w, h: it.h, r: ratio(it.w, it.h), o, s: /^B/.test(o) ? t('ct/ext-bsz-' + o) : '' };
  }
  const txt = (it, part) => t(`ct/ext-i${it.n}-${part}`, vars(it));
  const nameOf = (it) => txt(it, 'name');
  const shortName = (it) => (it.k === 'banner' ? t('ct/ext-i2-short', vars(it)) : nameOf(it).replace(/\s*·\s*/, ' '));
  // 风格总述：【风格】开头 + 这个风格的一段（自定义 = 用自己的 3 个色值）
  function styleBody(tag) {
    const k = window.I18N['ct/ext-sb-' + tag] ? tag : 'classic';
    let s = t('ct/ext-sb-' + k);
    if (k === 'custom') { const c = (x) => K().colOf('custom', x); s = s.split('{p}').join(c('primary')).split('{a}').join(c('accent_3')).split('{b}').join(c('bg_1')); }
    return s;
  }
  const styleFull = (tag) => t('ct/ext-sb-head', { s: tagName(tag) }) + styleBody(tag);
  const lead = (tag) => t('ct/ext-lead', { s: tagName(tag) });
  // 参考图（整页效果图）复制的是编辑器里的整段提示词（风格 + 各模块 + 全局约束 + 色值）
  function fullPrompt(it) {
    const tag = X().tag, C = K().C, head = lead(tag) + styleBody(tag) + '\n' + txt(it, 'prompt');
    if (!it.ref) return head;
    const sty = C.tag === tag && C.prompt.trim() ? C.prompt : K().defPrompt(tag);
    return head + '\n\n' + K().joinPrompt(sty, C.doc, tag);
  }

  // ---------- 完成度 ----------
  const stOf = (it) => X().st[it.k];
  function done(it) {
    const s = stOf(it); if (!s) return false;
    if (it.sheets) return it.sheets.every((_, i) => s.sh && s.sh[i] && s.sh[i].cells.length);
    return !!(s.imgs && s.imgs.length);
  }
  const hasWarn = (it) => { const s = stOf(it); return !it.sheets && !!(s && s.imgs && s.imgs.some((x) => x && x.warn)); };
  function prog() {
    const L = items().filter((x) => !x.ref), R = L.filter((x) => x.req);
    const u = L.filter(done).length, r = R.filter(done).length;
    return { u, n: L.length, r, rn: R.length, ok: r === R.length };
  }

  // ---------- 图片处理（canvas）----------
  const readImg = (f) => new Promise((ok, no) => {
    if (!f || !/^image\//.test(f.type)) { no(); return; }
    const rd = new FileReader();
    rd.onload = () => { const im = new Image(); im.onload = () => ok({ im, w: im.naturalWidth, h: im.naturalHeight }); im.onerror = no; im.src = rd.result; };
    rd.onerror = no; rd.readAsDataURL(f);
  });
  const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const cropTo = (im, cr, ow, oh) => { const c = cnv(ow, oh); c.getContext('2d').drawImage(im, cr.x, cr.y, cr.w, cr.h, 0, 0, c.width, c.height); return c.toDataURL('image/png'); };
  const centerCrop = (w, h, R) => (w / h > R ? { x: (w - h * R) / 2, y: 0, w: h * R, h } : { x: 0, y: (h - w / R) / 2, w, h: w / R });
  // 单张：比例对（Logo：宽高比在 3.3~6 之间）→ 整张按规格缩放；不对 → 先按规格比例居中裁切、标「尺寸不符 · 已自动裁切」，并弹裁切框让业主确认（AGENTS 规则 6：不静默裁切）
  function fit(it, r) {
    const rr = r.w / r.h, R = it.w / it.h;
    if (it.ref) { const ow = Math.min(750, r.w); return { im: r.im, w: r.w, h: r.h, R: rr, crop: { x: 0, y: 0, w: r.w, h: r.h }, warn: false, src: cropTo(r.im, { x: 0, y: 0, w: r.w, h: r.h }, ow, ow / rr) }; }
    const ok = it.rr ? rr >= it.rr[0] && rr <= it.rr[1] : Math.abs(rr / R - 1) <= TOL;
    const crop = ok ? { x: 0, y: 0, w: r.w, h: r.h } : centerCrop(r.w, r.h, R);
    const ow = ok && it.rr ? Math.round(it.h * rr) : it.w;
    return { im: r.im, w: r.w, h: r.h, R: ok && it.rr ? rr : R, crop, warn: !ok, src: cropTo(r.im, crop, ow, it.h) };
  }
  function pick(cb, multi) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; if (multi) inp.multiple = true;
    inp.onchange = () => cb(Array.from(inp.files || []));
    inp.click();
  }
  const bad = () => window.toast(t('ct/ext-bad-img'), { info: true });
  const rerender = () => { if (S.route === 'custom') window.render(); };
  function loadSingle(it, files, at) {
    const fs = files.slice(0, at == null ? it.max || 1 : 1); if (!fs.length) return;
    Promise.all(fs.map((f) => readImg(f).catch(() => null))).then((rs) => {
      rs = rs.filter(Boolean); if (!rs.length) { bad(); return; }
      const x = X(), fresh = rs.map((r) => fit(it, r));
      if (at == null || !x.st[it.k]) x.st[it.k] = { imgs: fresh }; else x.st[it.k].imgs[at] = fresh[0];
      const wi = x.st[it.k].imgs.findIndex((m) => m && m.warn);
      x.dlg = wi >= 0 ? cropDlg(it, wi) : null;
      rerender();
    });
  }

  // ---------- 切分（A3）----------
  const even = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);
  function splitDlg(it, s, r, prev) {
    const [c, rw] = it.sheets[s];
    const g = prev && prev.c ? prev : { c, r: rw, xs: even(c), ys: even(rw) };
    const d = { t: 'split', k: it.k, s, im: r.im, w: r.w, h: r.h, c: g.c, r: g.r, xs: g.xs.slice(), ys: g.ys.slice(), rm: prev ? prev.rm !== false : true, cells: [] };
    cut(d, it); return d;
  }
  // 每格按规格（如 100×76）居中放进去；格子里几乎全是底色 = 空格（跳过）；去背景 = 和格子角上底色接近的像素变透明（边缘渐变）
  function cut(d, it) {
    const lim = it.sheets[d.s][2], out = [];
    const det = cnv(24, 24), dc = det.getContext('2d', { willReadFrequently: true });
    for (let j = 0; j < d.r && out.length < lim; j++) {
      for (let i = 0; i < d.c && out.length < lim; i++) {
        const sx = d.xs[i] * d.w, sy = d.ys[j] * d.h, sw = (d.xs[i + 1] - d.xs[i]) * d.w, sh = (d.ys[j + 1] - d.ys[j]) * d.h;
        if (sw < 2 || sh < 2) continue;
        dc.clearRect(0, 0, 24, 24); dc.drawImage(d.im, sx, sy, sw, sh, 0, 0, 24, 24);
        const px = dc.getImageData(0, 0, 24, 24).data; let diff = 0;
        for (let p = 0; p < px.length; p += 4) if (Math.abs(px[p] - px[0]) + Math.abs(px[p + 1] - px[1]) + Math.abs(px[p + 2] - px[2]) + Math.abs(px[p + 3] - px[3]) > 48) diff++;
        if (diff < 6) continue; // 空格
        const c = cnv(it.w, it.h), cx = c.getContext('2d', { willReadFrequently: true });
        const sc = Math.min(it.w / sw, it.h / sh), dw = sw * sc, dh = sh * sc, dx = (it.w - dw) / 2, dy = (it.h - dh) / 2;
        cx.drawImage(d.im, sx, sy, sw, sh, dx, dy, dw, dh);
        if (d.rm) {
          const id = cx.getImageData(0, 0, c.width, c.height), a = id.data;
          const q = (Math.min(c.height - 1, Math.round(dy + 1)) * c.width + Math.min(c.width - 1, Math.round(dx + 1))) * 4, br = a[q], bg = a[q + 1], bb = a[q + 2];
          for (let p = 0; p < a.length; p += 4) {
            if (!a[p + 3]) continue;
            const e = Math.max(Math.abs(a[p] - br), Math.abs(a[p + 1] - bg), Math.abs(a[p + 2] - bb));
            if (e < 26) a[p + 3] = 0; else if (e < 52) a[p + 3] = Math.round(a[p + 3] * (e - 26) / 26);
          }
          cx.putImageData(id, 0, 0);
        }
        out.push(c.toDataURL('image/png'));
      }
    }
    d.cells = out;
  }
  function loadSheet(it, s, f, keepGrid) {
    readImg(f).then((r) => { const x = X(), prev = keepGrid ? x.dlg : (stOf(it) && stOf(it).sh && stOf(it).sh[s]); x.dlg = splitDlg(it, s, r, prev); rerender(); }, bad);
  }
  // ---------- 裁切（A4）----------
  function cropDlg(it, i) { const m = stOf(it).imgs[i]; return { t: 'crop', k: it.k, i, cr: Object.assign({}, m.crop), R: m.R }; }

  // ---------- 实时模块：换成业主上传的素材 + 给素材位打标记（data-xs = 素材项 key，编号层按它定位）----------
  function artOf() {
    const st = X().st, imgs = (k) => (st[k] && st[k].imgs && st[k].imgs.length ? st[k].imgs.map((x) => x && x.src).filter(Boolean) : null);
    const sh = (k, s) => (st[k] && st[k].sh && st[k].sh[s] ? st[k].sh[s].cells : []);
    return {
      logo: imgs('logo'), banner: imgs('banner'), jackpot: imgs('jackpot'), badge: imgs('badge'), fallback: imgs('fallback'),
      gt: (i) => sh('gametype', 0)[i], msg: (i) => sh('msg', 0)[i], fav: (i) => sh('fav', 0)[i],
      fn: (i) => (i < 0 ? null : i < 20 ? sh('fn', 0)[i] : sh('fn', 1)[i - 20]),
      bn: (i, on) => (i < 0 ? null : sh('bn', Math.floor(i / 7))[(i % 7) + (on ? 7 : 0)]),
    };
  }
  function xform(mark) {
    const art = artOf(), marked = {}; let seq = 0;
    const sw = (im, src) => { if (im && src) { im.setAttribute('src', src); im.style.objectFit = 'contain'; } };
    const bg = (el, src) => { if (el && src) el.style.background = `url("${src}") center / cover no-repeat`; };
    return (o, html) => {
      const n = ++seq, tp = document.createElement('template'); tp.innerHTML = html; const r = tp.content;
      const mk = (el, slot, corner) => { if (!mark || !el || (marked[slot] && marked[slot] !== n)) return; marked[slot] = n; el.setAttribute('data-xs', slot); if (corner) el.setAttribute('data-xb', ''); };
      const lab = (el) => { const e = el && el.querySelector('em, b'); return e ? e.textContent : ''; };
      if (/^T/.test(o)) {
        const lg = r.querySelector('.q-logo'); mk(lg, 'logo');
        if (art.logo && lg) { sw(lg, art.logo[0]); lg.style.objectPosition = 'left center'; }
        r.querySelectorAll('img[src*="notice-mail"]').forEach((im) => sw(im, art.msg(0)));
      } else if (/^B[567]$/.test(o)) {
        const el = r.querySelector('.q-rel'); mk(el, 'banner'); bg(el, art.banner && art.banner[0]);
      } else if (o === 'B8') {
        r.querySelectorAll('.q-b8').forEach((el, i) => { mk(el, 'banner'); bg(el, art.banner && (art.banner[i] || art.banner[0])); });
      } else if (/^N/.test(o)) {
        const sp = r.querySelector('.q-spk'), ml = r.querySelector('.q-mail');
        mk(sp, 'msg'); mk(ml, 'msg'); sw(sp, art.msg(2)); sw(ml && ml.querySelector('img'), art.msg(0));
      } else if (/^M/.test(o)) {
        if (o === 'M3') r.querySelectorAll('.q-ico').forEach((x) => mk(x, 'fn')); else mk(r.querySelector(o === 'M1' ? '.q-row[style*="space-around"]' : '.q-card.q-grid') || r.querySelector('.q-ico'), 'fn');
        r.querySelectorAll('.q-ico').forEach((x) => sw(x.querySelector('img'), art.fn(idxOf(FN, lab(x)))));
      } else if (/^G/.test(o)) {
        mk(o === 'G3' ? r.firstElementChild : r.querySelector({ G1: '.q-grid', G2: '.q-hs', G4: '.q-rail' }[o] || '.q-grid'), 'gametype');
        r.querySelectorAll('img').forEach((im) => sw(im, art.gt(idxOf(GT, lab(im.closest('.q-tile, .q-chip, .q-card'))))));
      } else if (/^BN/.test(o)) {
        mk(r.querySelector('.q-bn'), 'bn');
        r.querySelectorAll('.q-ico').forEach((x) => sw(x.querySelector('img'), art.bn(idxOf(BN, lab(x)), x.classList.contains('q-on') || x.classList.contains('q-up'))));
      } else if (/^C/.test(o)) {
        const cells = r.querySelectorAll('.q-cell'), cim = (k) => cells[k] && (cells[k].querySelector('.q-cim') || cells[k]);
        mk(cim(0), 'fallback'); mk(cells[1] && cells[1].querySelector('.q-star'), 'fav'); mk(cim(2), 'badge', true);
        r.querySelectorAll('.q-star').forEach((s) => sw(s, art.fav(/star-on/.test(s.getAttribute('src') || '') ? 1 : 0)));
        // 兜底图标：游戏图加载失败时显示的那张 → 预览里放在第 1 格（就是编号 9 的位置），居中等比放进卡片底色里
        if (art.fallback && cim(0)) { const c = cim(0); c.style.backgroundImage = `url("${art.fallback[0]}")`; c.style.backgroundSize = 'contain'; c.style.backgroundRepeat = 'no-repeat'; c.style.backgroundPosition = 'center'; }
        if (art.badge && cim(2)) { const c = cim(2), b = document.createElement('img'); c.style.position = 'relative'; b.className = 'ct-x-badge'; b.setAttribute('src', art.badge[0]); b.setAttribute('alt', ''); c.appendChild(b); }
        const zi = r.querySelector('.q-zi img'), zt = r.querySelector('.q-zt'); if (zi && zt) sw(zi, art.gt(idxOf(GT, zt.textContent)));
      } else if (/^J/.test(o)) {
        const el = r.querySelector('[style*="url("]'); mk(el, 'jackpot'); bg(el, art.jackpot && art.jackpot[0]);
      }
      return tp.innerHTML;
    };
  }
  const PVW = 360; // 预览页宽（Figma 360）
  function preview(w, mark) {
    const z = w / 750, tag = X().tag;
    return `<div class="ct-x-pvw" ${mark ? 'data-xpv' : ''}>${K().realPage(K().C.doc, z, t('ct/ext-title', { s: tagName(tag) }), tag, null, xform(mark))}${mark ? '<div class="ct-x-hots"></div>' : ''}</div>`;
  }
  // 编号层：未上传 = 灰色斜线占位 + 中间编号；已上传 = 绿框 + 左上编号（Figma A1 / A2）
  function placeHots() {
    const w = document.querySelector('[data-xpv]'); if (!w) return;
    const lay = w.querySelector('.ct-x-hots'); if (!lay) return;
    const wr = w.getBoundingClientRect(), by = {}, x = X(); items().forEach((it) => { by[it.k] = it; });
    let h = '';
    w.querySelectorAll('[data-xs]').forEach((el) => {
      const it = by[el.dataset.xs]; if (!it) return;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
      let ww = r.width, hh = r.height;
      if (el.hasAttribute('data-xb')) { ww = Math.max(18, ww * 0.42); hh = Math.max(14, hh * 0.3); }
      ww = Math.max(ww, 18); hh = Math.max(hh, 16);
      h += `<button class="ct-x-hot ${done(it) ? 'is-done' : ''} ${x.hl === it.k ? 'is-hl' : ''}" data-act="ctXGo" data-arg="${it.k}" style="left:${Math.round(r.left - wr.left)}px;top:${Math.round(r.top - wr.top)}px;width:${Math.round(ww)}px;height:${Math.round(hh)}px" title="${esc(nameOf(it))} · ${esc(t('ct/ext-slot-hint'))}" aria-label="${esc(it.no + ' ' + nameOf(it))}"><b>${esc(it.no)}</b></button>`;
    });
    lay.innerHTML = h;
  }
  let hotRaf = 0;
  document.addEventListener('load', (e) => { if (e.target && e.target.tagName === 'IMG' && e.target.closest && e.target.closest('[data-xpv]')) { cancelAnimationFrame(hotRaf); hotRaf = requestAnimationFrame(placeHots); } }, true);
  window.addEventListener('resize', () => { if (S.route === 'custom' && K().C.stage === 'ext') placeHots(); });

  // ---------- 视图片段 ----------
  const copyB = (arg) => `<button class="ct-copy" data-act="ctXCopy" data-arg="${arg}" title="${esc(t('ct/copy'))}">${ic('copy', 'ic-16')}<span>${esc(t('ct/copy'))}</span></button>`;
  const CHIP = { transparent: 'ct/ext-chip-transparent', solid: 'ct/ext-chip-solid', fullbleed: 'ct/ext-chip-fullbleed', notext: 'ct/ext-chip-notext', sheet: 'ct/ext-chip-sheet' };
  const chips = (it) => `<div class="ct-x-chips"><span class="ct-x-chip">${esc(txt(it, 'size'))}</span>${it.chips.map((c) => `<span class="ct-x-chip ${c === 'sheet' ? 'is-brand' : ''}">${esc(t(CHIP[c]))}</span>`).join('')}</div>`;
  function slots(it) {
    const s = stOf(it);
    if (it.sheets) {
      const multi = it.sheets.length > 1;
      return `<div class="ct-x-slots ${multi ? 'is-multi' : ''}">${it.sheets.map(([c, r], i) => {
        const x = s && s.sh && s.sh[i], lab = multi ? t('ct/ext-sheet-n', { n: i + 1, g: `${c}×${r}` }) : t('ct/ext-upload-sheet');
        if (x) return `<button class="ct-x-slot is-filled is-sheet" data-act="ctXSplit" data-arg="${it.k}|${i}" title="${esc(lab)}"><img src="${x.thumb}" alt=""><span class="ct-x-ok">${ic('check-circle-fill', 'ic-16')}</span>${multi ? `<span class="ct-x-slab">${esc(lab)}</span>` : ''}</button>`;
        return `<button class="ct-x-slot" data-act="ctXUp" data-arg="${it.k}|${i}">${ic('upload-simple', 'ic-16')}<span>${esc(multi ? lab : t('ct/ext-upload-sheet'))}</span></button>`;
      }).join('')}</div>`;
    }
    const im = s && s.imgs && s.imgs.filter(Boolean);
    if (im && im.length) {
      const w = im.some((x) => x.warn);
      return `<div class="ct-x-slots"><button class="ct-x-slot is-filled ${w ? 'is-warn' : ''}" data-act="ctXUp" data-arg="${it.k}" title="${esc(t('ct/ext-replace'))}"><img src="${im[0].src}" alt=""><span class="ct-x-ok">${ic(w ? 'warning-circle-fill' : 'check-circle-fill', 'ic-16')}</span>${im.length > 1 ? `<span class="ct-x-more">+${im.length - 1}</span>` : ''}</button></div>`;
    }
    return `<div class="ct-x-slots"><button class="ct-x-slot" data-act="ctXUp" data-arg="${it.k}">${ic('upload-simple', 'ic-16')}<span>${esc(t('ct/ext-' + (it.up || 'upload')))}</span></button></div>`;
  }
  function card(it, m) {
    const x = X(), w = hasWarn(it), dn = done(it);
    const tagH = it.ref ? '' : `<span class="ct-x-tag ${it.req ? 'is-req' : ''}">${esc(t(it.req ? 'ct/ext-tag-req' : 'ct/ext-tag-opt'))}</span>`;
    const warn = w ? `<p class="ct-x-warn">${ic('warning-circle-fill', 'ic-16')}<span>${esc(t('ct/ext-warn-crop'))}</span><button class="ct-link" data-act="ctXCrop" data-arg="${it.k}">${esc(t('ct/ext-recrop'))}</button></p>` : '';
    return `<section class="ct-x-item ${w ? 'is-warn' : ''} ${x.hl === it.k ? 'is-hl' : ''}" data-xi="${it.k}">${m ? '' : slots(it)}<div class="ct-x-ib">
      <div class="ct-x-ih"><span class="ct-x-no ${dn ? 'is-done' : ''}">${esc(it.no)}</span><b class="ct-x-in">${esc(nameOf(it))}</b><span class="grow"></span>${tagH}${copyB(it.k)}</div>
      <p class="ct-x-where">${esc(txt(it, 'where'))}</p>${chips(it)}
      <p class="ct-x-pr" title="${esc(t('ct/copy'))}" data-act="ctXCopy" data-arg="${it.k}">${esc(lead(X().tag))}… ${esc(txt(it, 'prompt'))}</p>${m ? slots(it) : ''}${warn}</div></section>`;
  }
  function gHead(it) {
    let lab = t('ct/ext-g-' + it.g);
    if (it.g === 'card') lab = t('ct/ext-g-card', { s: K().cardName(K().cardOf(it.zone)) });
    return `<div class="ct-x-gh"><i></i><span>${esc(lab)}</span><hr></div>`;
  }
  function listHtml(m) {
    const tag = X().tag;
    const steps = `<div class="ct-x-steps" ${m ? 'data-sk="ct-x-steps"' : ''}>${[1, 2, 3].map((i) => `<div class="ct-x-step"><span class="ct-x-sn">${i}</span><span class="ct-x-st"><b>${esc(t(`ct/ext-step${i}-t`))}</b><small>${esc(t(`ct/ext-step${i}-s`))}</small></span></div>`).join('')}</div>`;
    const note = `<p class="ct-x-note">${ic('info-fill', 'ic-16')}<span>${esc(t('ct/ext-svg-note'))}</span></p>`;
    const sty = `<div class="ct-x-style"><div class="ct-x-sh">${ic('sparkle-fill', 'ic-16')}<b>${esc(t('ct/ext-style-title', { s: tagName(tag) }))}</b>${m ? '' : `<span class="ct-x-ssub ellipsis">${esc(t('ct/ext-style-sub'))}</span>`}<span class="grow"></span>${copyB('style')}</div><p>${esc(styleFull(tag))}</p>${m ? `<small class="ct-x-ssub">${esc(t('ct/ext-style-sub'))}</small>` : ''}</div>`;
    let h = steps + note + sty, g = null;
    items().forEach((it) => {
      if (it.ref) h += `<p class="ct-x-covers">${ic('image-fill', 'ic-16')}<span>${esc(t('ct/ext-covers'))}</span></p>`;
      if (it.g !== g) { g = it.g; h += gHead(it); }
      h += card(it, m);
    });
    return h;
  }
  const progHtml = (p) => `<span class="ct-x-pill ${p.ok ? 'is-ok' : ''}">${esc(t('ct/ext-progress', p))}</span><span class="ct-x-bar ${p.ok ? 'is-ok' : ''}"><i style="width:${p.n ? Math.round((100 * p.u) / p.n) : 0}%"></i></span>`;
  const hint = (p) => `<span class="ct-x-hint ${p.ok ? 'is-ok' : ''}">${esc(p.ok ? t('ct/ext-gen-hint-ok') : p.rn - p.r === 1 ? t('ct/ext-gen-hint-1') : t('ct/ext-gen-hint', { n: p.rn - p.r }))}</span>`;
  const genBtn = (p) => `<button class="btn btn-primary ct-x-go ${p.ok ? '' : 'is-disabled'}" data-act="ctXGen" ${p.ok ? '' : 'disabled'}>${ic('sparkle-fill', 'ic-16')}<span class="ellipsis">${esc(t('ct/ext-generate'))}</span></button>`;
  const copyAll = (cls = '') => `<button class="btn btn-secondary ${cls} ct-x-copyall" data-act="ctXCopyAll" title="${esc(t('ct/ext-copy-all'))}" aria-label="${esc(t('ct/ext-copy-all'))}">${ic('copy', 'ic-16')}<span class="ellipsis">${esc(t('ct/ext-copy-all'))}</span></button>`;
  const backB = (act, lab) => `<button class="ibtn ibtn-sm" data-act="${act}" title="${esc(lab)}" aria-label="${esc(lab)}">${ic('caret-left')}</button>`;

  function extView() {
    const p = prog(), x = X(), title = t('ct/ext-title', { s: tagName(x.tag) });
    if (mob()) {
      const tabs = [['list', 'list', 'ct/ext-tab-list'], ['preview', 'eye-fill', 'ct/ext-tab-preview']].map(([v, i, k]) => `<button class="ct-x-tab ${x.tab === v ? 'is-on' : ''}" data-act="ctXTab" data-arg="${v}" aria-pressed="${x.tab === v}">${ic(i, 'ic-16')}${esc(t(k))}</button>`).join('');
      const body = x.tab === 'preview' ? `<p class="ct-x-pvlab">${ic('eye-fill', 'ic-16')}${esc(t('ct/ext-preview-label'))}</p>${preview(Math.min(window.innerWidth - 30, 420), true)}` : `<div class="ct-x-list is-m">${listHtml(true)}</div>`;
      return `<div class="ct ct-m ct-x is-m"><header class="ct-x-mtop"><div class="ct-x-mrow">${backB('ctXBack', t('ct/ext-cancel'))}<b class="grow ellipsis ct-x-title">${esc(title)}</b>${copyAll('btn-sm')}</div><div class="ct-x-mrow ct-x-prog">${progHtml(p)}</div><div class="ct-x-tabs">${tabs}</div></header>
        <main class="ct-x-mmain ${x.tab === 'preview' ? 'is-pv' : ''}" data-sk="ct-x-m-${x.tab}">${body}</main><nav class="ct-x-mbar">${hint(p)}${genBtn(p)}</nav></div>${layers()}`;
    }
    return `<div class="ct ct-x"><header class="ct-top ct-x-top">${backB('ctXBack', t('ct/ext-cancel'))}<b class="ct-name ellipsis ct-x-title">${esc(title)}</b><span class="ct-x-prog">${progHtml(p)}</span><span class="spacer"></span>${hint(p)}${copyAll()}${genBtn(p)}</header>
      <div class="ct-x-body"><aside class="ct-x-left" data-sk="ct-x-left"><p class="ct-x-pvlab">${ic('eye-fill', 'ic-16')}${esc(t('ct/ext-preview-label'))}</p>${preview(PVW, true)}</aside>
      <main class="ct-x-main" data-sk="ct-x-main"><div class="ct-x-list">${listHtml(false)}</div></main></div></div>${layers()}`;
  }
  // ---------- 生成结果（A5b）----------
  function thumbOf(it) { const s = stOf(it); if (!s) return ''; if (s.imgs) return (s.imgs.find(Boolean) || {}).src || ''; const sh = (s.sh || []).find(Boolean); return sh ? sh.thumb : ''; }
  function resView() {
    const x = X(), p = items().filter((it) => !it.ref), got = p.filter(done), title = t('ct/ext-result-title', { s: tagName(x.tag) });
    const contents = t('ct/ext-fig-contents', { n: p.length, m: K().modCount(K().C.doc) });
    const dl = (cls) => `<button class="btn btn-primary ${cls}" data-act="ctXDl">${ic('download-simple', 'ic-16')}<span class="ellipsis">${esc(t('ct/ext-download-fig'))}</span></button>`;
    const sub = `<p class="ct-x-pvlab is-ok">${ic('check-circle-fill', 'ic-16')}<span>${esc(t('ct/ext-result-sub'))}</span></p>`;
    if (mob()) {
      const strip = got.map((it) => `<span class="ct-x-rth" title="${esc(nameOf(it))}"><img src="${thumbOf(it)}" alt="${esc(nameOf(it))}"></span>`).join('');
      return `<div class="ct ct-m ct-x ct-xr is-m"><header class="ct-mtop">${backB('ctXResBack', t('ct/ext-back-list'))}<b class="grow ellipsis ct-x-title">${esc(title)}</b></header>
        <main class="ct-x-mmain is-pv" data-sk="ct-xr-m">${sub}${preview(Math.min(window.innerWidth - 30, 420), false)}</main>
        <section class="ct-x-rstrip"><div class="ct-x-rsh"><b>${esc(t('ct/ext-result-assets'))}</b><span class="caption faint ellipsis">${esc(contents)}</span></div><div class="ct-x-rths" data-sk="ct-xr-strip">${strip}</div></section>
        <nav class="ct-rbar"><button class="btn btn-secondary" data-act="ctXResBack"><span class="ellipsis">${esc(t('ct/ext-back-list'))}</span></button>${dl('')}</nav></div>`;
    }
    const rows = got.map((it) => `<div class="ct-x-rrow"><span class="ct-x-rth"><img src="${thumbOf(it)}" alt=""></span><span class="grow ellipsis">${esc(nameOf(it))}</span>${ic('check-circle-fill', 'ic-16 ct-x-rok')}</div>`).join('');
    return `<div class="ct ct-x ct-xr"><header class="ct-top">${backB('ctXResBack', t('ct/ext-back-list'))}<b class="ct-name ellipsis ct-x-title">${esc(title)}</b><span class="spacer"></span><button class="btn btn-secondary" data-act="ctXResBack">${ic('list', 'ic-16')}${esc(t('ct/ext-back-list'))}</button>${dl('')}</header>
      <div class="ct-x-rbody"><main class="ct-x-rmain" data-sk="ct-xr-main">${sub}${preview(PVW, false)}</main>
      <aside class="ct-x-raside"><h3>${esc(t('ct/ext-result-assets'))}</h3><div class="ct-x-rlist" data-sk="ct-xr-list">${rows}</div><p class="ct-x-rinc">${ic('file-image', 'ic-16')}<span>${esc(contents)}</span></p><span class="grow"></span>${dl('btn-block')}</aside></div></div>`;
  }

  // ---------- 弹窗：切分（A3）/ 裁切（A4）；手机为底部面板 ----------
  function stageSize(w, h, mw, mh) { const s = Math.min(mw / w, mh / h); return [Math.round(w * s), Math.round(h * s)]; }
  function splitBody(m) {
    const d = X().dlg, it = itemOf(d.k), multi = it.sheets.length > 1, [c0, r0] = it.sheets[d.s];
    const title = t('ct/ext-split-title', { s: shortName(it) + (multi ? ' · ' + t('ct/ext-sheet-n', { n: d.s + 1, g: `${c0}×${r0}` }) : '') });
    const [dw, dh] = stageSize(d.w, d.h, m ? window.innerWidth - 32 : 520, m ? 240 : 300);
    const vl = d.xs.map((v, i) => (i === 0 || i === d.c ? '' : `<i class="ct-x-cut is-v" data-xl="v|${i}" style="left:${(v * 100).toFixed(3)}%"><b></b></i>`)).join('');
    const hl = d.ys.map((v, i) => (i === 0 || i === d.r ? '' : `<i class="ct-x-cut is-h" data-xl="h|${i}" style="top:${(v * 100).toFixed(3)}%"><b></b></i>`)).join('');
    const stage = `<div class="ct-x-sstage" data-xsplit style="width:${dw}px;height:${dh}px"><img src="${d.im.src}" alt="" draggable="false">${vl}${hl}</div>`;
    const stp = (act, val, lab) => `<span class="ct-x-stp"><button class="ibtn ibtn-sm" data-act="${act}" data-arg="-1" aria-label="−" ${val <= 1 ? 'disabled' : ''}>${ic('minus', 'ic-16')}</button><b>${esc(lab)}</b><button class="ibtn ibtn-sm" data-act="${act}" data-arg="1" aria-label="+" ${val >= 8 ? 'disabled' : ''}>${ic('plus', 'ic-16')}</button></span>`;
    const grid = `<div class="ct-x-sgrid"><span class="caption muted">${esc(t('ct/ext-split-grid'))}</span>${stp('ctXCol', d.c, t('ct/ext-split-cols', { n: d.c }))}${stp('ctXRow', d.r, t('ct/ext-split-rows', { n: d.r }))}</div>`;
    const pv = `<div class="ct-x-spv"><p class="caption muted">${esc(t('ct/ext-split-preview', { n: d.cells.length, w: it.w, h: it.h }))}</p><div class="ct-x-cells" data-sk="ct-x-cells">${d.cells.map((s) => `<span><img src="${s}" alt=""></span>`).join('')}</div>
      <button class="ct-x-rm" data-act="ctXRm" aria-pressed="${d.rm}">${ic('magic-wand-fill', 'ic-16')}<span class="grow"><b>${esc(t('ct/ext-rm-bg'))}</b><small>${esc(t('ct/ext-rm-bg-sub'))}</small></span><span class="switch ${d.rm ? 'is-on' : ''}"><i></i></span></button>
      <p class="ct-x-sdone">${ic('check-circle-fill', 'ic-16')}<span>${esc(t('ct/ext-split-done', { n: d.cells.length }) + (d.rm ? t('ct/ext-split-bg') : ''))}</span></p></div>`;
    const head = `<div class="ct-x-dh"><div class="grow"><h3>${esc(title)}</h3><p class="caption muted">${esc(t('ct/ext-split-sub'))}</p></div>${K().xBtn('ctXClose')}</div>`;
    const foot = `<div class="ct-x-df"><button class="btn btn-outline" data-act="ctXReup">${ic('upload-simple', 'ic-16')}${esc(t('ct/ext-reupload'))}</button><span class="grow"></span><button class="btn btn-secondary" data-act="ctXClose">${esc(t('ct/ext-cancel'))}</button><button class="btn btn-primary" data-act="ctXSplitOk" ${d.cells.length ? '' : 'disabled'}>${esc(t('ct/ext-confirm'))}</button></div>`;
    return `${head}<div class="ct-x-dbody ${m ? 'is-m' : ''}"><div class="ct-x-sl">${stage}${grid}</div>${pv}</div>${foot}`;
  }
  function cropBody(m) {
    const d = X().dlg, it = itemOf(d.k), img = stOf(it).imgs[d.i];
    const [dw, dh] = stageSize(img.w, img.h, m ? window.innerWidth - 32 : 440, m ? 230 : 330), sc = dw / img.w; d.sc = sc;
    const cr = d.cr, ow = it.rr ? Math.round(it.h * d.R) : it.w, rl = it.rr ? '24:5' : ratio(it.w, it.h);
    const rect = `<div class="ct-x-crect" data-xcrop style="left:${cr.x * sc}px;top:${cr.y * sc}px;width:${cr.w * sc}px;height:${cr.h * sc}px">${['tl', 'tr', 'bl', 'br'].map((k) => `<i data-xh="${k}" class="is-${k}"></i>`).join('')}</div>`;
    const head = `<div class="ct-x-dh"><h3 class="grow">${esc(t('ct/ext-crop-title', { s: shortName(it), w: ow, h: it.h }))}</h3>${K().xBtn('ctXClose')}</div>`;
    const side = `<div class="ct-x-cside"><span class="ct-x-cbtn is-on">${ic('crop', 'ic-16')}${esc(t('ct/ext-crop-drag'))}</span><span class="ct-x-cbtn">${ic('lock-fill', 'ic-16')}${esc(t('ct/ext-crop-lock', { r: rl }))}</span><button class="ct-link ct-x-reup" data-act="ctXCropReup">${ic('upload-simple', 'ic-16')}${esc(t('ct/ext-reupload'))}</button></div>`;
    const src = `<span class="caption muted ct-x-csrc">${esc(t('ct/ext-crop-src', { w: img.w, h: img.h, r: niceRatio(img.w, img.h), tw: ow, th: it.h }))}</span>`;
    const foot = m ? `<div class="ct-x-df is-m">${src}<div class="ct-x-dfb"><button class="btn btn-secondary" data-act="ctXClose">${esc(t('ct/ext-cancel'))}</button><button class="btn btn-primary" data-act="ctXCropOk">${esc(t('ct/ext-adopt'))}</button></div></div>`
      : `<div class="ct-x-df">${src}<span class="grow"></span><button class="btn btn-secondary" data-act="ctXClose">${esc(t('ct/ext-cancel'))}</button><button class="btn btn-primary" data-act="ctXCropOk">${esc(t('ct/ext-adopt'))}</button></div>`;
    return `${head}<div class="ct-x-dbody is-crop ${m ? 'is-m' : ''}"><div class="ct-x-cstage" style="width:${dw}px;height:${dh}px"><img src="${img.im.src}" alt="" draggable="false">${rect}</div>${side}</div>${foot}`;
  }
  function layers() {
    const d = X().dlg; if (!d || !itemOf(d.k)) return '';
    const m = mob(), body = d.t === 'split' ? splitBody(m) : cropBody(m);
    return m ? K().ctSheet(body, 'ct-x-sheet is-' + d.t, 'ctXClose') : K().ctDialog(body, 'ct-x-dlg is-' + d.t, 'ctXClose');
  }

  // ---------- 对外 ----------
  window.CT_EXT = {
    entry: () => `<button class="btn btn-secondary btn-block ct-x-entry" data-act="ctXOpen">${ic('upload-simple', 'ic-16')}<span class="ellipsis">${esc(t('ct/ext-entry-btn'))}</span></button><p class="ct-x-entry-hint">${esc(t('ct/ext-entry-hint'))}</p>`,
    view: () => (K().C.stage === 'xres' ? resView() : extView()),
    items, prompt: (k) => { const it = itemOf(k); return it ? fullPrompt(it) : null; }, progress: prog,
    // 给 js/ct-pf.js（先出页面 · 再换素材）复用：同一份上传状态 C.ext、同一套素材项 / 卡片 / 预览编号层 / 切分裁切弹窗
    _: { X, items, itemOf, done, prog, card, preview, placeHots, layers, nameOf, thumbOf, backB, mob, PVW },
  };

  // ---------- 动作 ----------
  // 入口：当前排版 + 选中的风格（没选 = 白金，Figma E0）
  A.ctXOpen = () => {
    const C = K().C, x = X();
    x.tag = C.tag && window.I18N['ct/tag-' + C.tag] ? C.tag : 'platinum';
    x.tab = 'list'; x.dlg = null; x.hl = null;
    C.stage = 'ext'; C.msheet = null; C.dlg = null; C.spec = false; C.sel = null; C.open = null; C.preview = false; C.cpk = null;
  };
  A.ctXBack = () => { K().C.stage = 'edit'; X().dlg = null; };
  A.ctXTab = (v) => { X().tab = v === 'preview' ? 'preview' : 'list'; };
  A.ctXGo = (k) => { const x = X(); x.hl = k; x.tab = 'list'; x.scroll = k; };
  A.ctXCopy = (k) => {
    const tag = X().tag;
    if (k === 'style') return K().copyText(lead(tag) + styleBody(tag), null, 'ct/ext-toast-copied');
    const it = itemOf(k); if (!it) return false;
    return K().copyText(fullPrompt(it), null, 'ct/ext-toast-copied');
  };
  A.ctXCopyAll = () => {
    const tag = X().tag;
    const all = [t('ct/ext-style-title', { s: tagName(tag) }) + '\n' + styleFull(tag)].concat(items().map((it) => `${it.no}. ${nameOf(it)}\n${fullPrompt(it)}`)).join('\n\n');
    return K().copyText(all, null, 'ct/ext-copied-all');
  };
  A.ctXUp = (arg) => {
    const [k, s] = String(arg).split('|'), it = itemOf(k); if (!it) return false;
    if (it.sheets) pick((fs) => { if (fs[0]) loadSheet(it, +s || 0, fs[0]); });
    else pick((fs) => loadSingle(it, fs), !!it.max);
    return false;
  };
  // 已切好的拼图：再点 = 打开切分弹窗按上次的网格再调
  A.ctXSplit = (arg) => {
    const [k, s] = String(arg).split('|'), it = itemOf(k), st = it && stOf(it), sh = st && st.sh && st.sh[+s];
    if (!sh) return A.ctXUp(arg);
    X().dlg = splitDlg(it, +s, { im: sh.im, w: sh.w, h: sh.h }, sh);
  };
  A.ctXCrop = (k) => { const it = itemOf(k), st = it && stOf(it); if (!st || !st.imgs) return false; const i = Math.max(0, st.imgs.findIndex((m) => m && m.warn)); X().dlg = cropDlg(it, i); };
  A.ctXClose = () => { X().dlg = null; };
  const regrid = (k, dv) => { const d = X().dlg; if (!d || d.t !== 'split') return false; const v = Math.max(1, Math.min(8, d[k] + +dv)); if (v === d[k]) return false; d[k] = v; if (k === 'c') d.xs = even(v); else d.ys = even(v); cut(d, itemOf(d.k)); };
  A.ctXCol = (dv) => regrid('c', dv);
  A.ctXRow = (dv) => regrid('r', dv);
  A.ctXRm = () => { const d = X().dlg; if (!d || d.t !== 'split') return false; d.rm = !d.rm; cut(d, itemOf(d.k)); };
  A.ctXReup = () => { const d = X().dlg; if (!d) return false; const it = itemOf(d.k); pick((fs) => { if (fs[0]) loadSheet(it, d.s, fs[0], true); }); return false; };
  A.ctXSplitOk = () => {
    const x = X(), d = x.dlg; if (!d || d.t !== 'split' || !d.cells.length) return false;
    const it = itemOf(d.k), st = x.st[d.k] || (x.st[d.k] = { sh: [] });
    st.sh = st.sh || [];
    st.sh[d.s] = { im: d.im, w: d.w, h: d.h, c: d.c, r: d.r, xs: d.xs, ys: d.ys, rm: d.rm, cells: d.cells, thumb: d.im.src };
    x.dlg = null;
    // 多张拼图：确认一张后直接提示下一张还没传（不自动弹文件框）
    if (it && it.sheets.length > 1) { x.hl = it.k; x.scroll = it.k; }
  };
  A.ctXCropOk = () => {
    const x = X(), d = x.dlg; if (!d || d.t !== 'crop') return false;
    const it = itemOf(d.k), img = stOf(it).imgs[d.i];
    img.crop = Object.assign({}, d.cr); img.warn = false;
    img.src = cropTo(img.im, img.crop, it.rr ? Math.round(it.h * d.R) : it.w, it.h);
    const nx = stOf(it).imgs.findIndex((m) => m && m.warn);
    x.dlg = nx >= 0 ? cropDlg(it, nx) : null; // Banner 3 张：下一张不合格的接着裁
  };
  A.ctXCropReup = () => { const d = X().dlg; if (!d) return false; const it = itemOf(d.k); pick((fs) => loadSingle(it, fs, d.i)); return false; };
  A.ctXGen = () => { if (!prog().ok) return false; const C = K().C; C.stage = 'xres'; X().dlg = null; };
  A.ctXResBack = () => { K().C.stage = 'ext'; };
  A.ctXDl = () => { window.toast(t('ct/dl-toast', { f: t('ct/file-name', { s: tagName(X().tag) }) })); return false; };

  // Esc：先关弹窗
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || S.route !== 'custom' || !K() || K().C.stage !== 'ext' || !X().dlg) return;
    X().dlg = null; window.render();
  });

  // ---------- 拖动：裁切框（移动 / 四角等比缩放）、切分线 ----------
  document.addEventListener('pointerdown', (e) => {
    if (S.route !== 'custom' || !K() || !X().dlg) return;
    const d = X().dlg;
    if (d.t === 'crop') {
      const rc = e.target.closest && e.target.closest('[data-xcrop]'); if (!rc) return;
      e.preventDefault();
      const it = itemOf(d.k), img = stOf(it).imgs[d.i], sc = d.sc || 1, R = d.R, h0 = e.target.dataset.xh, c0 = Object.assign({}, d.cr), x0 = e.clientX, y0 = e.clientY;
      const mv = (ev) => {
        const dx = (ev.clientX - x0) / sc, dy = (ev.clientY - y0) / sc; let c = Object.assign({}, c0);
        if (!h0) { c.x = Math.max(0, Math.min(img.w - c.w, c0.x + dx)); c.y = Math.max(0, Math.min(img.h - c.h, c0.y + dy)); }
        else {
          const left = /l/.test(h0), top = /t/.test(h0);
          const ax = left ? c0.x + c0.w : c0.x, ay = top ? c0.y + c0.h : c0.y; // 对角固定
          let w = c0.w + (left ? -dx : dx);
          const maxW = Math.min(left ? ax : img.w - ax, (top ? ay : img.h - ay) * R);
          w = Math.max(40 / sc, Math.min(maxW, w));
          c = { w, h: w / R, x: left ? ax - w : ax, y: top ? ay - w / R : ay };
        }
        d.cr = c;
        rc.style.left = c.x * sc + 'px'; rc.style.top = c.y * sc + 'px'; rc.style.width = c.w * sc + 'px'; rc.style.height = c.h * sc + 'px';
      };
      const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); };
      document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
      return;
    }
    const ln = e.target.closest && e.target.closest('[data-xl]'); if (!ln || d.t !== 'split') return;
    e.preventDefault();
    const [ax, i] = ln.dataset.xl.split('|'), k = +i, box = ln.parentElement.getBoundingClientRect(), arr = ax === 'v' ? d.xs : d.ys;
    ln.classList.add('is-drag');
    const mv = (ev) => {
      const f = ax === 'v' ? (ev.clientX - box.left) / box.width : (ev.clientY - box.top) / box.height;
      arr[k] = Math.max(arr[k - 1] + 0.02, Math.min(arr[k + 1] - 0.02, f));
      ln.style[ax === 'v' ? 'left' : 'top'] = arr[k] * 100 + '%';
    };
    const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); cut(d, itemOf(d.k)); window.render(); };
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  });

  window.AFTER_RENDER.push(() => {
    if (S.route !== 'custom' || !K() || K().C.stage !== 'ext') return;
    placeHots();
    const x = X();
    if (x.scroll) { const el = document.querySelector(`[data-xi="${x.scroll}"]`); x.scroll = null; if (el) el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' }); }
  });
})();
