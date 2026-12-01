/* 自定义模版 · 先出页面 · 再换素材（11-30 新模块，和「导出素材提示词」素材清单流程并存，不改它）：
 * 编辑器右栏「先出页面 · 再换素材」→ 直接出整页（C.stage = 'pf'，实时模块，图片先用平台默认图，0 点）→
 * 页面上每张图标蓝色虚线框 + 编号；点编号或右栏某项 → 右栏（手机 = 底部面板）换成这一项的提示词 / 复制 / 上传 →
 * 上传后页面上这张图立刻换掉（可换回默认图）→ 必须项都换好 →「下载 Figma 源文件」可点。
 * Figma FikSmkYSPbP30PrjagWyYl 页「04-11-30 素材提示词 · 外部生图」66279:7763，y=4600 起 P0–P3（电脑 / 手机，夜 / 日），文案 ct/pf-*。
 * 素材项、上传、切分、裁切、编号层全部复用 js/ct-ext.js（window.CT_EXT._），上传状态同一份 C.ext：两条流程互相看得到对方已传的图。 */
(function () {
  const S = window.S, A = window.ACT, t = window.t, esc = window.esc, ic = window.ic;
  const K = () => window.CT_X, E = () => window.CT_EXT._;
  const X = () => E().X();
  const on = () => S.route === 'custom' && K() && K().C.stage === 'pf';

  const thumb = (it) => { const src = E().thumbOf(it); return `<span class="ct-x-rth ct-pf-th">${src ? `<img src="${src}" alt="">` : `<b>${esc(it.no)}</b>`}</span>`; };
  const stChip = (dn) => `<span class="ct-pf-st ${dn ? 'is-done' : ''}">${esc(t(dn ? 'ct/pf-st-done' : 'ct/pf-st-default'))}</span>`;
  const dlBtn = (p, cls) => `<button class="btn btn-primary ${cls} ${p.ok ? '' : 'is-disabled'}" data-act="ctPfDl" ${p.ok ? '' : 'disabled'}>${ic('download-simple', 'ic-16')}<span class="ellipsis">${esc(t('ct/ext-download-fig'))}</span></button>`;

  // 右栏 / 底部面板：某一项（提示词 + 复制 + 上传，同素材清单卡片）
  function detail(it) {
    const e = E(), dn = e.done(it);
    return `<button class="ct-link ct-pf-all" data-act="ctPfAll">${ic('caret-left', 'ic-16')}${esc(t('ct/pf-all'))}</button>${e.card(it, true)}
      <p class="ct-pf-hint">${esc(t('ct/pf-swap-hint'))}</p>${dn ? `<button class="btn btn-secondary btn-sm ct-pf-reset" data-act="ctPfReset" data-arg="${it.k}">${ic('arrow-counter-clockwise', 'ic-16')}${esc(t('ct/pf-reset'))}</button>` : ''}`;
  }

  function view() {
    const e = E(), x = X(), p = e.prog(), m = e.mob(), s = K().tagName(x.tag);
    const its = e.items().filter((it) => !it.ref), cur = x.hl ? e.itemOf(x.hl) : null;
    const title = t(p.ok ? 'ct/pf-title-done' : 'ct/pf-title', { s });
    const progT = t('ct/pf-prog', p);
    const sub = `<p class="ct-x-pvlab is-ok">${ic('check-circle-fill', 'ic-16')}<span>${esc(t('ct/pf-sub'))}</span></p>`;
    if (m) {
      const strip = its.map((it) => `<button class="ct-pf-mth ${e.done(it) ? 'is-done' : ''}" data-act="ctXGo" data-arg="${it.k}" title="${esc(e.nameOf(it))}" aria-label="${esc(it.no + ' ' + e.nameOf(it))}">${thumb(it)}</button>`).join('');
      const sheet = cur && !x.dlg ? K().ctSheet(`<div class="ct-pf-sheet-in" data-sk="ct-pf-sheet">${detail(cur)}</div>`, 'ct-pf-sheet', 'ctPfAll') : '';
      return `<div class="ct ct-m ct-x ct-xr ct-pf is-m"><header class="ct-mtop">${e.backB('ctPfBack', t('ct/pf-back-edit'))}<b class="grow ellipsis ct-x-title">${esc(title)}</b></header>
        <main class="ct-x-mmain is-pv" data-sk="ct-pf-m">${sub}${e.preview(Math.min(window.innerWidth - 30, 420), true)}</main>
        <section class="ct-x-rstrip"><div class="ct-x-rsh"><b>${esc(t('ct/pf-assets'))}</b><span class="caption faint ellipsis">${esc(progT)}</span></div><div class="ct-x-rths" data-sk="ct-pf-strip">${strip}</div></section>
        <nav class="ct-rbar"><button class="btn btn-secondary" data-act="ctPfBack"><span class="ellipsis">${esc(t('ct/pf-back-edit'))}</span></button>${dlBtn(p, '')}</nav></div>${sheet}${e.layers()}`;
    }
    const rows = its.map((it) => { const dn = e.done(it); return `<button class="ct-x-rrow ct-pf-row" data-act="ctXGo" data-arg="${it.k}">${thumb(it)}<span class="grow ellipsis">${esc(e.nameOf(it))}</span>${stChip(dn)}</button>`; }).join('');
    const contents = t('ct/ext-fig-contents', { n: its.length, m: K().modCount(K().C.doc) });
    const list = `<div class="ct-pf-head"><h3>${esc(t('ct/pf-assets'))}</h3><span class="caption faint ellipsis">${esc(progT)}</span></div><div class="ct-x-rlist">${rows}</div><p class="ct-x-rinc">${ic('file-image', 'ic-16')}<span>${esc(contents)}</span></p>`;
    const need = p.ok ? '' : `<span class="ct-x-hint">${esc(t('ct/pf-need', { n: p.rn - p.r }))}</span>`;
    return `<div class="ct ct-x ct-xr ct-pf"><header class="ct-top">${e.backB('ctPfBack', t('ct/pf-back-edit'))}<b class="ct-name ellipsis ct-x-title">${esc(title)}</b><span class="spacer"></span>${need}<button class="btn btn-secondary" data-act="ctPfBack">${ic('list', 'ic-16')}${esc(t('ct/pf-back-edit'))}</button>${dlBtn(p, '')}</header>
      <div class="ct-x-rbody"><main class="ct-x-rmain" data-sk="ct-pf-main">${sub}${e.preview(e.PVW, true)}</main>
      <aside class="ct-x-raside ct-pf-aside"><div class="ct-pf-scroll" data-sk="ct-pf-aside-${cur ? cur.k : 'list'}">${cur ? detail(cur) : list}</div>${dlBtn(p, 'btn-block')}</aside></div></div>${e.layers()}`;
  }

  window.CT_PF = {
    entry: () => `<button class="btn btn-secondary btn-block ct-pf-entry" data-act="ctPfOpen">${ic('layout-fill', 'ic-16')}<span class="ellipsis">${esc(t('ct/pf-entry-btn'))}</span></button>`,
    view,
  };

  // ---------- 动作（上传 / 切分 / 裁切 / 复制 / 定位编号 都用 ct-ext 的 ctX*）----------
  A.ctPfOpen = () => {
    const C = K().C, x = X();
    x.tag = C.tag && window.I18N['ct/tag-' + C.tag] ? C.tag : 'platinum';
    x.dlg = null; x.hl = null; x.scroll = null;
    C.stage = 'pf'; C.msheet = null; C.dlg = null; C.spec = false; C.sel = null; C.open = null; C.preview = false; C.cpk = null;
  };
  A.ctPfBack = () => { const x = X(); K().C.stage = 'edit'; x.dlg = null; x.hl = null; };
  A.ctPfAll = () => { X().hl = null; };
  A.ctPfReset = (k) => { const x = X(); if (!x.st[k]) return false; delete x.st[k]; window.toast(t('ct/pf-reset-toast')); };
  A.ctPfDl = () => (E().prog().ok ? A.ctXDl() : false);

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !on()) return;
    const x = X(); if (x.dlg) x.dlg = null; else if (x.hl) x.hl = null; else return;
    window.render();
  });
  window.addEventListener('resize', () => { if (on()) E().placeHots(); });
  window.AFTER_RENDER.push(() => {
    if (!on()) return;
    const x = X(); x.scroll = null;
    E().placeHots();
  });
})();
