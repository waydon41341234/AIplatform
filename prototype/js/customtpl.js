/* 自定义模版（#/custom）：起始模版（三区）→ 灰阶线框排版（左栏点模块展开选布局）→ 右栏选设计风格 + 提示词 → 扣点 → 生成中 → 结果（下载 Figma 源文件 / 进编辑器 / 切换风格）。
 * Figma 设计稿1127「11-27 自定义模版」01 线框组件 / 02 编辑器 / 03 AI 生成流程；11-28 简化版（选风格卡 + 自定义配色 → 风格标签 + 提示词框）见 03 页 66114:81676。
 * 文案 js/i18n-custom.js（ct/*），样式 css/customtpl.css（线框灰阶 --wf-*），规范包 js/ct-specpack.js（window.CT_SPEC）。
 * 对外：window.CT = { entry(where), pseg(...), match(doc, style), lastRequest, ... }；动作名统一 ct 前缀。
 * 结果选择规则（已和 Waydon 确认）：当前画布（顶部栏 + 可见内容区块 + 底部导航 + 悬浮层）的布局选项序列
 *   与 4 套起始线框比较：选项一致 1 分 / 个（多重集交集）+ 顺序一致再加 0.5 分 / 个（最长公共子序列），最高者胜；
 *   平分时看风格标签对应的配色（深墨绿 = A、白金 = B、暗夜绿 = C、清爽蓝 = D；不选标签按 A），再平分取靠前的。 */
(function () {
  const S = window.S, A = window.ACT, I = window.INP, t = window.t, esc = window.esc, ic = window.ic, num = window.num;
  const COST = 50, GEN_MS = 3200, REF_COST = 5; // REF_COST：参考图按当前结构生成提示词（11-30 Waydon 定 5 点）
  const STEPS = ['analyze', 'match', 'assets', 'assemble'];

  // ---------- 模块与布局选项（规格表 14 模块；游戏分区 C1 有 4×3 / 3×3 两个选项）----------
  const MODS = {
    // 图标统一 16px 面性单色（11-29 Figma「左侧栏图标样式统一」：悬浮层 = 图钉、中部导航 = 九宫点）
    topbar: { ic: 'browser-fill', fixed: true, opts: ['T1', 'T2', 'T3', 'T4'] },
    bottomnav: { ic: 'rows-fill', fixed: true, opts: ['BN1', 'BN2'] },
    float: { ic: 'push-pin-fill', fixed: true, opts: ['X1', 'X2'] },
    banner: { ic: 'image-fill', opts: ['B5', 'B6', 'B7', 'B8'] }, // 11-30 v4：只留 4 种尺寸（大 / 中 / 通用 / 小），旧 B1~B4 迁移见 BN_MIG
    notice: { ic: 'bell-fill', opts: ['N1', 'N2', 'N3', 'N4'] },
    account: { ic: 'dots-nine-fill', opts: ['M1', 'M2', 'M3'] },
    gamemenu: { ic: 'diamonds-four-fill', opts: ['G1', 'G2', 'G3', 'G4'] },
    zone: { ic: 'squares-four-fill', opts: ['C1a', 'C1b', 'C2', 'C3', 'C4', 'C5', 'C6'] },
    promo: { ic: 'stack-fill', opts: ['P1'] },
    jackpot: { ic: 'sparkle-fill', opts: ['J1', 'J2'] },
    search: { ic: 'magnifying-glass-fill', opts: ['S1'] },
    rank: { ic: 'trophy-fill', opts: ['R1'] },
    app: { ic: 'download-simple-fill', opts: ['D1', 'D2'] },
    footer: { ic: 'shapes-fill', opts: ['F1', 'F2', 'F3'] },
  };
  const ADDABLE = ['banner', 'notice', 'account', 'gamemenu', 'zone', 'search', 'promo', 'jackpot', 'rank', 'app', 'footer'];
  // 新增模块上限（11-30 16:10 Waydon，Figma V4-D2 / V4-M2）：推广横幅、彩金池、游戏分区各 2 个，其他都 1 个；列表里顶部栏、底部导航只是展示（固定层，永远 1/1）
  const ADD_LIST = ['topbar', ...ADDABLE, 'bottomnav'];
  const LIMIT2 = ['promo', 'jackpot', 'zone'];
  const limOf = (m) => (LIMIT2.includes(m) ? 2 : 1);
  const FIXED = ['topbar', 'bottomnav', 'float'];
  const OPT_P = { C1a: { cols: 4, rows: 3 }, C1b: { cols: 3, rows: 3 }, C2: { cols: 4 }, C5: { rows: 3 }, C6: { rows: 3 } };
  const PV = { cols: [3, 4, 5], rows: [2, 3, 4], r: ['sm', 'md', 'lg'], g: ['tight', 'std', 'loose'], h: ['H1', 'H2', 'H3', 'H4'] };
  const RPX = { sm: 6, md: 14, lg: 26 }, GPX = { tight: 12, std: 20, loose: 30 };
  const code = (o) => o.replace(/[ab]$/, '');
  const modName = (m) => t('ct/m-' + m);
  const optName = (o) => t('ct/o-' + o);
  const tag = (b) => code(b.o) + (/^C1/.test(b.o) ? ` ${b.p.cols}×${b.p.rows}` : '');
  function paramKeys(b) {
    if (MODS[b.m].fixed) return [];
    const k = [];
    if (b.m === 'zone') { if (/^C1|^C2/.test(b.o)) k.push('cols'); if (/^C1|^C5|^C6/.test(b.o)) k.push('rows'); }
    k.push('r', 'g');
    if (b.m === 'zone') k.push('h');
    return k;
  }
  const pvLabel = (k, v) => (k === 'cols' || k === 'rows' ? String(v) : t('ct/pv-' + k + '-' + v));
  // ---------- 11-30 v4 模块提示词（Figma 26 提示词独立框）----------
  // 每个布局一段默认提示词（ct/mp-<布局>，经典蓝白描述）；业主改过才存在区块上（b.pr），没改过跟着布局 / 语言走；
  // 换布局：没改过 → 换成新布局的默认；改过 → 保留业主写的
  // 11-30 汇总改版：默认提示词里的颜色写成 {p}{c}{s}{a}{t}（主色 / 卡片底 / 浅底 / 点缀 / 文字），按当前风格换成该风格的叫法（ct/cw-<风格>），
  // 所以换风格时没改过的模块提示词跟着换色；业主改过的（b.pr）原样保留
  const cwOf = (tag) => t('ct/cw-' + (tag && window.I18N['ct/cw-' + tag] ? tag : 'classic')).split('|');
  const fillCw = (s, tag) => s.replace(/\{([pcsat])\}/g, (x, r) => cwOf(tag)['pcsat'.indexOf(r)] || '');
  const mpDef = (o, tag = C.tag) => fillCw(t('ct/mp-' + o), tag);
  const mpOf = (b, tag) => (typeof b.pr === 'string' ? b.pr : mpDef(b.o, tag));
  // 提示词开头的模块名（「顶部栏 Logo+登录注册 · 750×90：…」）在汇总里已经是段标题，正文去掉它：返回 [去掉的开头, 正文]
  const mpSplit = (s, m) => { const n = modName(m); if (!s.startsWith(n)) return ['', s]; const r = s.slice(n.length).replace(/^[\s,，、]+/, ''); return [s.slice(0, s.length - r.length), r]; };
  const mpBody = (b, tag) => mpSplit(mpOf(b, tag), b.m)[1];
  const brk = (x) => (/^zh/.test(window.S.lang) ? `【${x}】` : `[${x}]`);
  // 汇总顺序 = 画布顺序：顶部栏 → 可见内容区块 → 底部导航 → 悬浮层
  const mpBlocks = (d) => [d.fixed.topbar].concat(d.blocks.filter((b) => !b.hid), [d.fixed.bottomnav], d.fixed.float.hid ? [] : [d.fixed.float]);
  // 每段标题 = 左栏模块名（不用 T1 / G4 这类代号）；同一种模块放了两个 → 第二个标「模块名 2」
  // 11-30 16:31 Waydon：外部生图有时把模块排到左右 → 段标题带序号（【1 · 顶部栏】），前面再加【页面结构】写明从上到下单列排
  const mpName = (d) => { const n = {}; return (b) => { n[b.m] = (n[b.m] || 0) + 1; return modName(b.m) + (n[b.m] > 1 ? ' ' + n[b.m] : ''); }; };
  function mpTitles(d) { const nm = mpName(d); return mpBlocks(d).map((b, i) => ({ b, title: brk(`${i + 1} · ${nm(b)}`) })); }
  function structPart(d) {
    const bl = mpBlocks(d), nm = mpName(d), names = bl.map((b) => nm(b));
    const flow = bl.map((b, i) => ({ b, s: `${i + 1} ${names[i]}` })).filter((x) => x.b.m !== 'float');
    const g4 = d.blocks.some((b) => !b.hid && b.o === 'G4');
    return [t('ct/struct', { n: flow.length, list: flow.map((x) => x.s).join(' → ') }), g4 ? t('ct/struct-g4') : '', bl.some((b) => b.m === 'float') ? t('ct/struct-float') : ''].filter(Boolean).join('\n');
  }
  // 11-30 游戏分区段最后自动加一行卡片规格（形状 / 宽高比 / 每张尺寸 / 圆角 / 列行数），按左栏选的卡片样式和张数算（Figma ct/agg-c1）；
  // 这行不进模块提示词（b.pr），改整段时也会被认出来去掉（ct/card-pre 开头）
  const CARD_AR = { classic: [1, 1, '1:1', 16], western: [3, 4, '3:4', 28], portrait: [3, 4, '3:4', 16], square: [1, 1, '1:1', 12], round: [1, 1, '1:1', 0], landscape: [8, 5, '8:5', 10] };
  const CARD_W = { classic: 0.765, western: 1, portrait: 0.88, square: 0.906, round: 0.88, landscape: 1 };
  function cardSpec(b) {
    if (!b || b.m !== 'zone' || !/^C(1a|1b|2|5)$/.test(b.o)) return '';
    const cs = cardOf(b), [aw, ah, ar, r] = CARD_AR[cs], p = Object.assign({}, OPT_P[b.o], b.p), W = 710, G = 20;
    const o = { pre: t('ct/card-pre'), shape: t('ct/card-shape-' + cs), ar, not: t('ct/card-not-' + cs), rad: r ? t('ct/card-rad', { r }) : '' };
    if (b.o === 'C5') {
      const [w, h] = cs === 'landscape' ? [160, 100] : [104, 104];
      return t('ct/card-spec-c5', Object.assign(o, { ar: cs === 'landscape' ? ar : '1:1', w, h, lay: t('ct/card-lay-c5', { r: p.rows, n: 2 * p.rows }), fill: t('ct/card-fill-c5') }));
    }
    const cw = b.o === 'C2' ? (W - p.cols * G) / (p.cols + 0.3) : (W - G * (p.cols - 1)) / p.cols;
    const w = Math.round(cw * CARD_W[cs]), h = Math.round((w * ah) / aw);
    const lay = b.o === 'C2' ? t('ct/card-lay-hs', { c: p.cols }) : t('ct/card-lay-grid', { c: p.cols, r: p.rows, n: p.cols * p.rows });
    return t('ct/card-spec', Object.assign(o, { w, h, lay, fill: t('ct/card-fill') }));
  }
  const isCardLn = (ln) => (window.I18N['ct/card-pre'] || []).some((x) => ln.startsWith(x.trim()));
  const mpBodyFull = (b, tag) => { const c = cardSpec(b); return (c ? c + '\n' : '') + mpBody(b, tag); }; // 卡片规格放在段首：生图模型更看重前面的字
  const mpSection = (d, tag) => mpTitles(d).map(({ b, title }) => title + '\n' + mpBodyFull(b, tag)).join('\n\n');

  // ---------- 配色版本（演示结果用现成整页图：4 版式 × 4 配色，Figma 04 配色版本页；生成中画布按它逐块上色）----------
  const STYLES = {
    green: { x: 'A', bg: '#0f1a14', hero: '#1e7a52', a: '#d9b45c' },
    gold: { x: 'B', bg: '#fbf3e8', hero: '#b5835a', a: '#8a4a12' },
    night: { x: 'C', bg: '#111111', hero: '#22c55e', a: '#14b8a6' },
    blue: { x: 'D', bg: '#eef4ff', hero: '#0a7cff', a: '#bcd8ff' },
    classic: { x: 'classic', bg: '#ffffff', hero: '#1677ff', a: '#ff8a00' }, // 经典蓝白：结果图只有一张（综合版1 × 经典蓝白，Waydon 11-29 提供）
  };
  const STYLE_OF = { A: 'green', B: 'gold', C: 'night', D: 'blue' }; // 效果图本身的配色
  const resKey = (x, cs) => (!cs || cs === STYLE_OF[x] ? x : x + '-' + cs);
  // ---------- 风格标签（11-28 简化版，Figma 组件 AIF/StyleTag 66109:81570；默认提示词见 docs/ai-prompts.md）----------
  // 标签 → 演示结果的配色版本：白金 = 香槟金版（B 原稿配色）、深墨绿 = 墨绿金版（A）、暗夜绿 = C、清爽蓝 = D；
  // 不选标签只写提示词（tag = null）→ 匹配到的版式用自己的原稿配色（resKey(x, null) = x）
  // 11-29 简化 v2：5 个设计风格（顺序同 Figma AIF/StyleTile 66199:27762）；经典蓝白 = 综合版1 自己的风格；11-30 v4 起结果页一律用真实模块图拼整页（realPage）
  const TAGS = { 'brazil-green': 'green', platinum: 'gold', 'night-green': 'night', 'fresh-blue': 'blue', classic: 'classic', custom: 'classic' }; // 11-30 v4 自定义（11 个色值自己配）：结果先用经典蓝白的真实模块图
  const TAG_KEYS = Object.keys(TAGS);
  const TAG_OF = { gold: 'platinum', green: 'brazil-green', night: 'night-green', blue: 'fresh-blue', classic: 'classic' };
  const TAG_SW = { platinum: ['#faf2e8', '#b78458'], 'brazil-green': ['#157754', '#d9b66a'], 'night-green': ['#101010', '#1fcb5c'], 'fresh-blue': ['#ebf2fa', '#007eff'], classic: ['#ffffff', '#1677ff'] }; // 色点：16 圆底 + 8 圆点（Figma style/* 变量）
  // 风格卡预览三色：主色 / 底板 / 点缀（Figma style/<风格>/primary · surface · accent）
  const TILE_SW = { 'brazil-green': ['#1e7a52', '#0f1a14', '#d9b45c'], platinum: ['#b5835a', '#fbf3e8', '#8a4a12'], 'night-green': ['#22c55e', '#111111', '#14b8a6'], 'fresh-blue': ['#0a7cff', '#ffffff', '#bcd8ff'], classic: ['#1677ff', '#eef3fb', '#ff8a00'] };
  // ---------- 11-30 v4 色值（11 个基础色 Key，Figma 30~35）：每个风格一套默认，可改（只存改过的），自定义 = 第 6 张风格卡 ----------
  const CKEYS = ['primary', 'lead', 'neutral_1', 'neutral_2', 'neutral_3', 'border', 'bg_1', 'bg_2', 'home_bg', 'accent_1', 'accent_2', 'accent_3']; // 12-01 加 home_bg（首页背景色，默认 = bg_1）
  const PAL = {
    classic: ['#1678FF', '#333333', '#666666', '#999999', '#CCCCCC', '#E3E3E3', '#F8F8F8', '#FFFFFF', '#F8F8F8', '#04BE02', '#EA4E3D', '#FFAA09'],
    'brazil-green': ['#1E7A52', '#FFFFFF', '#C9D6CE', '#8FA398', '#5C6E64', '#24382D', '#0F1A14', '#16251C', '#0F1A14', '#2FD27A', '#E5484D', '#D9B45C'],
    platinum: ['#B5835A', '#3A2A1C', '#6B5A4A', '#9C8B7B', '#CBBFB2', '#EADFD2', '#FBF3E8', '#FFFFFF', '#FBF3E8', '#3FA66B', '#D2553F', '#8A4A12'],
    'night-green': ['#22C55E', '#FFFFFF', '#CCCCCC', '#8A8A8A', '#555555', '#2A2A2A', '#111111', '#1A1A1A', '#111111', '#14B8A6', '#EF4444', '#F59E0B'],
    'fresh-blue': ['#0A7CFF', '#1B2B45', '#4E5D78', '#8A97AD', '#C3CCDA', '#DCE6F4', '#EEF4FF', '#FFFFFF', '#EEF4FF', '#12B76A', '#F04438', '#FF9F1C'],
    custom: ['#7A5CFF', '#1F1A33', '#5E5873', '#9A94AD', '#CFCBDA', '#E6E1F5', '#F6F4FF', '#FFFFFF', '#F6F4FF', '#16C784', '#F2495C', '#FFB020'],
  };
  const HEX_RE = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;
  const normHex = (v) => { const m = HEX_RE.exec(String(v || '').trim()); if (!m) return null; let h = m[1]; if (h.length === 3) h = h.replace(/./g, (c) => c + c); return '#' + h.toUpperCase(); };
  const PMAX = 6000; // 提示词上限（11-29 起默认提示词是整段结构化长文，见 docs/ai-prompts.md「5 套风格提示词」；11-30 v4 整段 = 风格提示词 + 【模块提示词】汇总，放宽到 6000）
  const MPMAX = 300; // 单个模块提示词上限
  const PROMPT_VER = 'ct-style-v3'; // v3（11-30）：风格提示词只留整体视觉 + 材质语言，模块结构改由【模块名】分段汇总
  const okTag = (k) => (TAGS[k] ? k : null);
  const tagName = (k) => t(k ? 'ct/tag-' + k : 'ct/tag-none');
  const defPrompt = (k) => (k ? t('ct/prompt-' + k) : '');
  const tagDot = (k) => { const c = k === 'custom' ? [colOf('custom', 'bg_1'), colOf('custom', 'primary')] : TAG_SW[k] || TAG_SW.platinum; return `<span class="ct-tdot" style="--a:${c[0]};--b:${c[1]}" aria-hidden="true"></span>`; };
  // 结果 / 编辑器里的色点：有标签用标签，没有按结果的配色
  const resDot = (tag, cs) => tagDot(tag || TAG_OF[cs]);

  // ---------- 游戏卡片样式 → 可用布局（11-29 简化 v2，Figma N-D1b 66209:79474；对应表 Waydon 11-29 23:47 确认）----------
  // 样式与编辑器「游戏卡片 · 6 样式」同一套（modpanels.js GC_STYLES、文案 game-card/style-name/<序号>）
  const CARDS = ['classic', 'western', 'portrait', 'square', 'round', 'landscape'];
  const CARD_OPTS = { classic: ['C1a', 'C1b', 'C2'], western: ['C1b', 'C2', 'C3'], portrait: ['C1b', 'C2', 'C3'], square: ['C1a', 'C1b', 'C2', 'C3', 'C4'], round: ['C1a', 'C1b', 'C2'], landscape: ['C5', 'C6', 'C4'] };
  // 没存过卡片样式（旧存档、起始线框）：按布局取第一个支持它的样式
  const cardOf = (b) => (CARD_OPTS[b.p.card] && CARD_OPTS[b.p.card].includes(b.o) ? b.p.card : CARDS.find((x) => CARD_OPTS[x].includes(b.o)) || 'classic');
  const cardName = (x) => t('game-card/style-name/' + CARDS.indexOf(x));
  const cardMini = (x) => `<div class="c gcd s-${x} is-mini"><div class="im"><img src="${(window.A_ && window.A_['classic/game6.webp']) || 'assets/classic/game6.webp'}" alt=""><img class="wg" src="${(window.A_ && window.A_['classic/wg.png']) || 'assets/classic/wg.png'}" alt=""></div></div>`;

  // ---------- 起始线框（Figma 01 页 WF 起始 · 空白 / 综合版1 / A / B / C / D）----------
  // 综合版1（11-28，原名经典蓝白）：由通用版式「综合版1」首页反推，Figma WF 起始 夜 66145:11544 / 日 66145:11821，组件 66149:93634
  const ST = {
    blank: { top: 'T2', bn: 'BN1', fl: null, c: [] },
    classic: { top: 'T4', bn: 'BN1', fl: null, c: [['banner', 'B7'], ['notice', 'N1'], ['account', 'M3'], ['gamemenu', 'G4'], ['zone', 'C1b', 'H1']] },
    A: { top: 'T1', bn: 'BN1', fl: 'X1', c: [['banner', 'B5'], ['notice', 'N1'], ['account', 'M1'], ['gamemenu', 'G1'], ['zone', 'C1a', 'H1'], ['promo', 'P1'], ['jackpot', 'J2']] },
    B: { top: 'T3', bn: 'BN1', fl: null, c: [['banner', 'B7'], ['jackpot', 'J1'], ['notice', 'N2'], ['gamemenu', 'G3'], ['zone', 'C1a', 'H2']] },
    C: { top: 'T2', bn: 'BN2', fl: 'X1', c: [['banner', 'B7'], ['notice', 'N3'], ['search', 'S1'], ['gamemenu', 'G2'], ['zone', 'C2', 'H3'], ['zone', 'C2', 'H3'], ['zone', 'C2', 'H3'], ['app', 'D2']] },
    D: { top: 'T4', bn: 'BN2', fl: 'X2', c: [['banner', 'B7'], ['notice', 'N4'], ['account', 'M3'], ['gamemenu', 'G4'], ['zone', 'C6', 'H4']] },
  };
  const START_KEYS = ['blank', 'classic', 'A', 'B', 'C', 'D']; // 综合版1 = 第 2 张卡（Figma D1 65829:5185 / M1 65830:7300）
  let seq = 0;
  const nid = () => 'b' + Date.now().toString(36) + (++seq).toString(36);
  function mk(m, o, h, glob) { return { id: nid(), m, o, p: Object.assign({ r: glob.r, g: glob.g, h: h || glob.h }, OPT_P[o] || {}), hid: false }; }
  function fromStart(k) {
    const s = ST[k], z = s.c.find((x) => x[0] === 'zone');
    const g = { r: 'md', g: 'std', h: z ? z[2] : 'H1' };
    return {
      start: k, glob: g,
      fixed: { topbar: mk('topbar', s.top, null, g), bottomnav: mk('bottomnav', s.bn, null, g), float: Object.assign(mk('float', s.fl || 'X1', null, g), { hid: !s.fl }) },
      blocks: s.c.map((x) => mk(x[0], x[1], x[2], g)),
    };
  }
  const startDocs = {};
  const startDoc = (k) => startDocs[k] || (startDocs[k] = fromStart(k));
  const usedOf = (m, d = C.doc) => (MODS[m].fixed ? 1 : d.blocks.filter((b) => b.m === m).length); // 画布上已有几个（含隐藏的）
  const atLim = (m) => usedOf(m) >= limOf(m);
  const limMsg = (m) => t('ct/lim-msg', { m: modName(m), n: limOf(m) });
  const limToast = (m) => { const msg = t('ct/lim-max') + ' · ' + limMsg(m); S.toasts = S.toasts.filter((x) => x.msg !== msg); window.toast(msg, { info: true }); };
  const modCount = (d) => d.blocks.filter((b) => !b.hid).length + FIXED.filter((k) => !d.fixed[k].hid).length;

  // ---------- 按布局匹配结果 ----------
  const sig = (d) => [d.fixed.topbar.o].concat(d.blocks.filter((b) => !b.hid).map((b) => b.o), [d.fixed.bottomnav.o], d.fixed.float.hid ? [] : [d.fixed.float.o]);
  function lcs(a, b) {
    const dp = Array(b.length + 1).fill(0);
    for (let i = 1; i <= a.length; i++) { let prev = 0; for (let j = 1; j <= b.length; j++) { const tmp = dp[j]; dp[j] = a[i - 1] === b[j - 1] ? prev + 1 : Math.max(dp[j], dp[j - 1]); prev = tmp; } }
    return dp[b.length];
  }
  function inter(a, b) { const m = {}; a.forEach((x) => { m[x] = (m[x] || 0) + 1; }); let n = 0; b.forEach((x) => { if (m[x]) { m[x]--; n++; } }); return n; }
  function match(doc, style) {
    const cur = sig(doc);
    const rows = ['A', 'B', 'C', 'D'].map((x) => { const ref = sig(startDoc(x)); const sc = inter(cur, ref) + 0.5 * lcs(cur, ref); return { x, sc, pct: Math.round((100 * sc) / (1.5 * Math.max(cur.length, ref.length))) }; });
    const best = Math.max.apply(null, rows.map((r) => r.sc));
    const ties = rows.filter((r) => r.sc === best);
    const pref = STYLES[style] ? STYLES[style].x : 'A';
    const win = ties.find((r) => r.x === pref) || ties[0];
    return { x: win.x, pct: win.pct, rows };
  }

  // ---------- 状态 ----------
  const LS = window.LS;
  const saved = LS.get('ct', null) || {};
  function okCols(v) { const o = {}; if (v && typeof v === 'object') Object.keys(PAL).forEach((k) => { const x = v[k]; if (!x || typeof x !== 'object') return; CKEYS.forEach((c) => { const h = normHex(x[c]); if (h) (o[k] = o[k] || {})[c] = h; }); }); return o; }
  const okDoc = (d) => d && d.fixed && d.fixed.topbar && Array.isArray(d.blocks);
  // 11-30 v4 Banner 只留 B5~B8：旧存档里的 B1（750×340 通栏）→ B5 大尺寸，B2 / B3 / B4（圆角 710 宽）→ B7 通用尺寸
  const BN_MIG = { B1: 'B5', B2: 'B7', B3: 'B7', B4: 'B7' };
  const migDoc = (d) => { if (d && Array.isArray(d.blocks)) d.blocks.forEach((b) => { if (b && b.m === 'banner' && BN_MIG[b.o]) b.o = BN_MIG[b.o]; }); return d; };
  if (okDoc(saved.doc)) migDoc(saved.doc);
  if (saved.last && okDoc(saved.last.doc)) migDoc(saved.last.doc);
  // 11-28 简化版迁移（旧存档 { style: green|gold|night|blue|custom, cp } → { tag, prompt, auto }）：
  // 旧风格换成对应标签，提示词跟着标签默认（随语言）；'custom'（自定义配色，已删）没有对应标签 → 不选标签、空提示词
  function migCmp(sv) {
    if ('tag' in sv) { const tag = okTag(sv.tag); return { tag, prompt: typeof sv.prompt === 'string' ? sv.prompt.slice(0, PMAX) : '', auto: !!(tag && sv.auto) }; }
    const tag = sv.style && sv.style !== 'custom' ? TAG_OF[sv.style] || null : null;
    return { tag, prompt: '', auto: !!tag };
  }
  // 上次生成：旧的 { style, cs } → { tag, cs }（cs = 结果用的配色版本）
  function migLast(l) {
    if (!l || typeof l !== 'object' || !STYLE_OF[l.x]) return null;
    if (!('tag' in l)) l.tag = l.style && l.style !== 'custom' ? TAG_OF[l.style] || null : null;
    l.tag = okTag(l.tag);
    if (!STYLES[l.cs]) l.cs = l.tag ? TAGS[l.tag] : STYLE_OF[l.x];
    delete l.style;
    return l;
  }
  // 余额流水里旧的「自定义模版 AI 生成 · 墨绿金 / 自定义配色」→ 标签名 / 按提示词
  const OLD_LK = { 'ct/s-green': 'ct/tag-brazil-green', 'ct/s-gold': 'ct/tag-platinum', 'ct/s-night': 'ct/tag-night-green', 'ct/s-blue': 'ct/tag-fresh-blue', 'ct/s-custom': 'ct/tag-none' };
  (S.ledger || []).forEach((l) => { const v = l && l.kind === 'customtpl' && l.vars && l.vars.style; if (v && OLD_LK[v.k]) v.k = OLD_LK[v.k]; });
  const C = (window.CT_S = Object.assign({
    doc: okDoc(saved.doc) ? saved.doc : null, last: migLast(saved.last),
    sel: null, picker: false, pick: 'A', stage: 'edit', gen: null, res: null, past: [], future: [],
    zoom: 55, msheet: null, preview: false, rtab: 'ai', dlg: null, spec: false, open: null, // open：左栏展开选布局的模块 id
    ref: null, lw: (LS.get('ct.w') || {}).lw || 0, rw: (LS.get('ct.w') || {}).rw || 0, // lw/rw：拖边线调过的左右栏宽度（0 = 默认 264 / 340）；ref 参考图 {src, st: 'up'|'read'|'done'}（12-01 去掉左右栏收起 lc/rc 和提示词框拖动高度 taH）
    cols: okCols(saved.cols), cpk: null, pkv: null, pkMenu: false, colOpen: false, model: saved.model === 'gemini' ? 'gemini' : 'gpt', mmenu: false, // cols：各风格改过的色值 {风格: {key: #HEX}}；cpk：打开取色器的 key，pkv：取色器里还没应用的新颜色；colOpen：配色卡下拉的 12 色列表（默认收起）；model：生图模型（12-01）
  }, migCmp(saved))); // tag：选中的风格标签（null = 不选）；prompt：提示词；auto：提示词是标签默认、没改过（切语言跟着换）
  // 没改过的默认提示词跟着当前语言
  const syncAuto = () => { if (C.auto && C.tag) C.prompt = defPrompt(C.tag); };
  const edited = () => C.prompt.trim() !== '' && C.prompt !== defPrompt(C.tag); // 有字且和当前标签默认不同（没标签时有字就算）
  // 整段提示词 = 风格提示词（C.prompt，标签默认 / 业主写的）+ 【模块提示词】（按画布实时汇总，见 mpSection）
  const ctxDoc = () => (C.stage === 'result' && C.res && C.res.doc ? C.res.doc : C.doc);
  // 整段（11-30 上下结构，Figma V4-D1 66251:79404）：【整体风格 · 风格名】+ 风格提示词 → 每个模块一段【模块名】+ 具体结构 → 【全局约束】→ 【色值】，段与段空一行
  // 11-30：参考图换过风格（C.ref.st = done）→ 段标题写「来自参考图」（Figma ct/prompt-from-ref）
  const styleHead = (tag) => (C.ref && C.ref.st === 'done' && C.stage !== 'result' ? t('ct/agg-style-ref') : tag ? t('ct/agg-style', { s: tagName(tag) }) : t('ct/agg-style0'));
  // 约束里再强调一次卡片形状（画布上用到的卡片样式只有一种 → 写出形状；多种 → 提醒按各分区画）
  const consCard = (d) => {
    const cs = [...new Set(mpBlocks(d).filter((b) => cardSpec(b)).map(cardOf))];
    return !cs.length ? '' : cs.length > 1 ? '\n' + t('ct/cons-card-n') : '\n' + t('ct/cons-card', { shape: t('ct/card-shape-' + cs[0]), not: t('ct/card-not-' + cs[0]) });
  };
  const consPart = (tag, d) => t('ct/cons-sec') + '\n' + t('ct/cons-' + (tag && window.I18N['ct/cons-' + tag] ? tag : 'custom')) + '\n' + t('ct/cons-mobile') + consCard(d || ctxDoc());
  // 11-30 16:19 Waydon 给的参考提示词：开头直接是「高端综合游戏应用首页界面设计，竖版移动端，九比十六比例，完整页面展示。…」，
  // 不加段标题、不加【画布】；风格提示词自带这句就不重复（en / vi 风格、参考图风格、业主自己写的 → 前面补 ct/intro）。
  // 手机竖版、不要手机框这些放进【全局约束与验收】（ct/cons-mobile）
  const hasIntro = (st) => /九比十六|9:16|9 : 16/.test(st.split('\n').slice(0, 3).join(' '));
  const joinPrompt = (sty, d, tag = C.tag) => { const st = (sty || '').replace(/^\s+|\s+$/g, ''); return [hasIntro(st) ? st : t('ct/intro') + (st ? '\n\n' + st : ''), structPart(d || ctxDoc()), mpSection(d || ctxDoc(), tag), consPart(tag, d)].concat(PAL[tag] ? [colLine(tag)] : []).join('\n\n'); };
  const fullPrompt = (d) => joinPrompt(C.prompt, d);
  // 从整段里取回风格部分：去掉第一行【整体风格…】，到第一个单独成行的段标题为止（风格提示词自己的【整体视觉】【材质语言】不算；旧结果的【模块提示词】也在这里截掉）
  const STY_SECS = ['整体视觉', '整體視覺', '材质语言', '材質語言'];
  const isHead = (ln) => /^(【[^】]+】|\[[^\]]+\])$/.test(ln.trim());
  const isStyleHead = (ln) => (window.I18N['ct/agg-style0'] || []).some((h) => ln.startsWith(h.slice(0, -1)));
  function stylePart(v) {
    const ls = String(v || '').split('\n');
    const cvh = (window.I18N['ct/agg-canvas'] || []).map((x) => x.split('\n')[0]);
    if (ls.length && cvh.includes(ls[0].trim())) { ls.shift(); while (ls.length && ls[0].trim() !== '' && !isHead(ls[0]) && !isStyleHead(ls[0])) ls.shift(); }
    while (ls.length && ls[0].trim() === '') ls.shift();
    if (ls.length && isStyleHead(ls[0])) ls.shift();
    const i = ls.findIndex((ln) => isHead(ln) && !STY_SECS.includes(ln.trim().slice(1, -1)));
    const old = ls.findIndex((ln) => (window.I18N['ct/col-sec'] || []).some((h) => ln.startsWith(h))); // 11-30 前的整段：【色值】和数值同一行
    const cut = [i, old].filter((x) => x >= 0); const k = cut.length ? Math.min(...cut) : -1;
    return (k < 0 ? ls : ls.slice(0, k)).join('\n').replace(/^\s+|\s+$/g, '');
  }
  const colOf = (tag, k) => ((C.cols[tag] || {})[k]) || PAL[tag][CKEYS.indexOf(k)];
  const colsOf = (tag) => { const o = {}; CKEYS.forEach((k) => { o[k] = colOf(tag, k); }); return o; };
  const colEdited = (tag) => !!(C.cols[tag] && Object.keys(C.cols[tag]).length);
  function setCol(tag, k, hex) { const c = (C.cols[tag] = C.cols[tag] || {}); if (hex === PAL[tag][CKEYS.indexOf(k)]) delete c[k]; else c[k] = hex; if (!Object.keys(c).length) delete C.cols[tag]; }
  const colLine = (tag) => t('ct/col-sec') + '\n' + CKEYS.map((k) => `${k} ${colOf(tag, k)}`).join(' · ');
  const canGo = () => (!!C.tag || C.prompt.trim() !== '') && fullPrompt().length <= PMAX;
  let savedSnap = '';
  window.AFTER_RENDER.push(() => {
    if (!C.doc) return;
    const s = JSON.stringify({ doc: C.doc, tag: C.tag, prompt: C.prompt, auto: C.auto, last: C.last, cols: C.cols, model: C.model });
    if (s !== savedSnap) { savedSnap = s; LS.set('ct', JSON.parse(s)); }
  });
  const mob = () => window.innerWidth < 840;
  const allBlocks = () => FIXED.map((k) => C.doc.fixed[k]).concat(C.doc.blocks);
  const findB = (id) => (C.doc && id ? allBlocks().find((b) => b.id === id) : null);
  const selB = () => findB(C.sel);
  // hv：撤销历史的版本号，每次 commit / 撤销 / 重做 +1（带「撤销」的提示按它认出自己那一步还是不是最后一步，见 undoOpt）
  let hv = 0;
  function commit(fn) {
    C.past.push(JSON.stringify(C.doc)); if (C.past.length > 60) C.past.shift();
    C.future = []; hv++;
    fn();
  }
  function restore(snap) {
    C.doc = JSON.parse(snap); hv++;
    if (!findB(C.sel)) { C.sel = null; C.open = null; }
    if (!findB(C.open)) C.open = null;
  }

  // ======================================================================
  // 线框渲染（750 宽，灰阶；每个布局选项一个函数）
  // ======================================================================
  const px = (v) => (typeof v === 'number' ? v + 'px' : v);
  const IM = (w, h, st = '') => `<i class="wf-img" style="width:${px(w)};height:${px(h)};${st}"></i>`;
  const LN = (w, h = 14, st = '') => `<i class="wf-ln" style="width:${px(w)};height:${h}px;${st}"></i>`;
  const DT = (d, st = '') => `<i class="wf-dot" style="width:${d}px;height:${d}px;${st}"></i>`;
  const BT = (txt, o, st = '') => `<span class="wf-btn ${o ? 'is-o' : ''}" style="${st}">${esc(txt)}</span>`;
  const ICO = (d, lw, lh = 10) => `<span class="wf-ico">${DT(d)}${LN(lw, lh)}</span>`;
  const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const dots = (cls = '') => `<span class="wf-dots ${cls}"><b class="on"></b><b></b><b></b><b></b></span>`;
  const pad = (inner, st = '') => `<div class="wf-pad" style="${st}">${inner}</div>`;
  const W = {
    // 顶部栏
    T1: () => `<div class="wf-tb">${IM(200, 56, 'border-radius:6px')}<span class="grow"></span><i class="wf-burger"><b></b><b></b><b></b></i></div>`,
    T2: () => `<div class="wf-tb">${IM(200, 56, 'border-radius:6px')}<span class="grow"></span>${BT(t('ct/wf-login'), true)}${BT(t('ct/wf-register'))}</div>`,
    T3: () => `<div class="wf-tb">${IM(180, 56, 'border-radius:6px')}<span class="grow"></span>${ICO(38, 40, 8)}${ICO(38, 40, 8)}${BT(t('ct/wf-login'), true)}${BT(t('ct/wf-register'))}</div>`,
    T4: () => `<div class="wf-tb">${IM(200, 56, 'border-radius:6px')}<span class="grow"></span>${DT(46)}${DT(46)}${DT(46)}</div>`,
    // Banner
    // B5~B8 = 4 种尺寸（11-30，WF/Banner 66229:408874…，规格按 11-26 定）：大 750×340 通栏（上传 1500×680）/ 中 750×221 通栏直角（1020×300）/ 通用 710×209（1020×300）/ 小 230×146 一行 3 张（320×202）
    B5: () => `<div class="rel">${IM('100%', 340, 'border-radius:0')}<span class="wf-dots is-in is-sm"><b class="on"></b><b></b><b></b><b></b><b></b></span></div>`,
    B6: () => `<div class="rel">${IM('100%', 221, 'border-radius:0')}<span class="wf-dots is-in is-sm"><b class="on"></b><b></b><b></b><b></b><b></b></span></div>`,
    B7: () => pad(`<div class="rel">${IM('100%', 209)}<span class="wf-dots is-in is-sm"><b class="on"></b><b></b><b></b><b></b><b></b></span></div>`),
    B8: () => pad(`<div class="wf-row" style="gap:10px">${IM(230, 146, 'border-radius:16px')}${IM(230, 146, 'border-radius:16px')}${IM(230, 146, 'border-radius:16px')}</div>`),
    // 公告栏
    N1: () => pad(`<div class="wf-ntc">${DT(26)}${LN('auto', 14, 'flex:1')}<i class="wf-sq"></i></div>`),
    N2: () => pad(`<div class="wf-ntc">${DT(26)}${LN('auto', 14, 'flex:1')}<i class="wf-sq"></i>${BT(t('ct/wf-more'), false, 'height:36px;font-size:20px;padding:0 16px')}</div>`),
    N3: () => pad(`<div class="wf-ntc">${DT(26)}${LN('auto', 14, 'flex:1')}<i class="wf-sq wf-badge"></i></div>`),
    N4: () => pad(`<div class="wf-ntc">${DT(26)}${LN('auto', 14, 'flex:1')}<i class="wf-sq"></i><span class="wf-pl">${LN(110, 10)}</span></div>`),
    // 账户栏
    M1: () => pad(`<div class="wf-row" style="gap:var(--g);align-items:stretch"><div class="wf-card wf-acct" style="width:440px"><div class="wf-row" style="gap:16px">${DT(60)}<span class="wf-col">${LN(160, 18)}</span></div><div class="wf-row" style="gap:12px">${BT(t('ct/wf-login'), true)}${BT(t('ct/wf-register'))}</div></div><div class="wf-row" style="flex:1;justify-content:space-around">${rep(3, () => ICO(76, 56))}</div></div>`),
    M2: () => pad(`<div class="wf-card wf-grid" style="grid-template-columns:repeat(6,1fr);padding:22px 10px;gap:var(--g)">${rep(6, () => ICO(64, 56))}</div>`),
    M3: () => pad(`<div class="wf-card wf-row" style="height:124px;padding:0 22px;gap:16px"><span class="wf-col" style="flex:1">${LN(200, 22)}${LN(150, 12)}</span>${rep(5, () => ICO(54, 44, 8))}</div>`),
    // 彩金池
    J1: () => pad(`<div class="wf-card wf-row" style="height:90px;padding:0 16px;gap:14px">${DT(60)}<span class="wf-col">${LN(110, 18)}${LN(70, 10)}</span><span class="wf-well" style="flex:1">${rep(8, () => '<i class="wf-dg"></i>')}</span></div>`),
    J2: () => `<div class="rel">${IM('100%', 420, 'border-radius:0')}<div class="wf-ov is-c">${LN(240, 44, 'background:var(--wf-block-strong)')}<span class="wf-well" style="width:380px;margin-top:22px">${rep(9, () => '<i class="wf-dg"></i>')}</span></div></div>`,
    // 游戏菜单
    G1: () => pad(`<div class="wf-grid" style="grid-template-columns:repeat(5,1fr);gap:var(--g)">${rep(5, (i) => `<span class="wf-card wf-tile ${i ? '' : 'is-on'}" style="height:122px">${IM(64, 54, 'border-radius:6px')}${LN(56, 10)}</span>`)}</div>`),
    G2: () => pad(`<div class="wf-hs" style="gap:14px">${rep(5, (i) => `<span class="wf-chip ${i ? '' : 'is-on'}">${DT(30)}${LN(70, 12)}</span>`)}</div>`),
    G3: () => pad(`<div class="wf-grid" style="grid-template-columns:repeat(5,1fr);gap:var(--g)">${rep(5, () => `<span class="wf-card wf-tile" style="height:140px">${IM(84, 80, 'border-radius:6px')}${LN(60, 10)}</span>`)}</div><div class="wf-grid" style="grid-template-columns:repeat(3,1fr);gap:var(--g);margin-top:var(--g)">${rep(3, () => `<span class="wf-card wf-row" style="height:104px;padding:0 14px;gap:12px">${IM(80, 70, 'border-radius:6px')}<span class="wf-col">${LN(80, 14)}${LN(56, 10)}</span></span>`)}</div>`),
    G4: () => `<div class="wf-rail">${rep(8, (i) => `<span class="wf-card wf-tile ${i ? '' : 'is-on'}" style="height:104px">${DT(46)}${LN(46, 8)}</span>`)}</div>`,
    // 推广横幅
    P1: () => pad(`<div class="rel">${IM('100%', 180)}<div class="wf-ov">${LN(300, 28, 'background:var(--wf-block-strong)')}${LN(200, 12)}${BT(t('ct/wf-join'), false, 'margin-top:6px')}</div></div>`),
    // 排行榜
    R1: () => pad(`<div class="wf-grid" style="grid-template-columns:1fr 1fr;gap:var(--g)">${rep(2, () => `<div class="wf-card" style="padding:18px">${LN(120, 18)}${rep(3, () => `<div class="wf-row" style="gap:10px;margin-top:18px">${DT(24)}${IM(50, 50, 'border-radius:6px')}<span class="wf-col" style="flex:1">${LN('80%', 12)}${LN('50%', 8)}</span>${LN(56, 22)}</div>`)}</div>`)}</div>`),
    // APP 下载
    D1: () => pad(`<div class="wf-col is-c" style="gap:var(--g)">${LN(240, 30)}${IM('100%', 300)}<div class="wf-row" style="gap:var(--g);width:100%">${BT(t('ct/wf-android'), false, 'flex:1;height:60px')}${BT(t('ct/wf-ios'), false, 'flex:1;height:60px')}</div></div>`),
    D2: () => pad(`<div class="wf-card wf-col is-c" style="padding:28px 22px;gap:18px">${LN(280, 30)}${LN(420, 12)}<div class="wf-row" style="gap:16px">${rep(2, () => `<span class="wf-store">${DT(30)}<span class="wf-col">${LN(60, 8)}${LN(90, 12)}</span></span>`)}</div>${LN(240, 14)}<div class="wf-row" style="gap:14px">${rep(8, () => DT(46))}</div></div>`),
    // 页脚
    F1: () => pad(`<div class="wf-col" style="gap:14px">${LN(140, 22)}${LN('100%', 12)}${LN('100%', 12)}${LN('60%', 12)}${LN(140, 20, 'margin-top:14px')}<div class="wf-grid" style="grid-template-columns:repeat(4,1fr);gap:12px">${rep(8, () => '<i class="wf-rect" style="height:56px"></i>')}</div></div>`),
    F2: () => pad(`<div class="wf-grid" style="grid-template-columns:repeat(3,1fr);gap:20px">${rep(3, () => `<span class="wf-col" style="gap:14px">${LN(90, 18)}${rep(4, (i) => LN([80, 64, 96, 70][i], 10))}</span>`)}</div>
      <div class="wf-col" style="gap:14px;margin-top:28px">${LN(130, 18)}<div class="wf-row" style="gap:18px"><i class="wf-rect" style="width:130px;height:76px"></i>${DT(76)}${DT(76)}</div>${LN(130, 18)}<div class="wf-row" style="gap:18px">${rep(4, () => DT(66))}</div>${LN('100%', 10)}${LN('60%', 10)}<div class="wf-grid" style="grid-template-columns:repeat(5,1fr);gap:12px">${rep(5, () => '<i class="wf-rect" style="height:44px"></i>')}</div></div>`),
    F3: () => pad(`<div class="wf-col" style="gap:14px">${rep(3, () => `<span class="wf-card wf-row" style="height:76px;padding:0 22px">${LN(140, 16)}<span class="grow"></span>${DT(26)}</span>`)}<span class="wf-col is-c" style="gap:14px;margin-top:10px">${IM(180, 64, 'border-radius:6px')}</span>${LN('100%', 10)}${LN('100%', 10)}${LN('60%', 10)}<div class="wf-row" style="gap:18px;justify-content:center;margin-top:6px"><i class="wf-rect" style="width:150px;height:52px"></i><i class="wf-rect" style="width:150px;height:52px"></i></div></div>`),
    // 底部导航
    BN1: () => `<div class="wf-bn">${rep(5, (i) => (i === 2 ? `<span class="wf-ico is-up">${DT(100, 'border:8px solid var(--wf-page)')}${LN(56, 10)}</span>` : ICO(44, 56)))}</div>`,
    BN2: () => `<div class="wf-bn">${rep(5, () => ICO(44, 56))}</div>`,
    // 悬浮层
    X1: () => '<i class="wf-fab"></i>',
    X2: () => `<span class="wf-col" style="align-items:flex-end;gap:16px"><span class="wf-quick">${DT(30)}<span>${esc(t('ct/wf-quick'))}</span></span><i class="wf-fab"></i></span>`,
  };
  function zoneHead(h) {
    if (h === 'H4') return '';
    if (h === 'H1') return `<div class="wf-zh">${DT(40)}<span class="wf-col">${LN(150, 18)}${LN(60, 5)}</span><span class="grow"></span>${BT(t('ct/wf-more'), true, 'height:40px;font-size:20px;padding:0 18px')}</div>`;
    if (h === 'H2') return `<div class="wf-zh"><i class="wf-bar"></i>${LN(130, 22)}${LN(80, 12)}</div>`;
    return `<div class="wf-zh">${LN(150, 22)}<span class="grow"></span><span class="wf-txt">${esc(t('ct/wf-all'))}</span>${DT(32)}${DT(32)}</div>`;
  }
  // 格子形状跟卡片样式走（11-30，Figma V3-D13 66232:11796）：[宽高比, 占格宽, 圆角]
  const SHAPE = { classic: ['1', '76.5%', '16px'], western: ['3 / 4', '100%', '28px'], portrait: ['3 / 4', '88%', '16px'], square: ['1', '90.6%', '12px'], round: ['1', '88%', '50%'], landscape: ['8 / 5', '100%', '10px'] };
  const cell = (b) => { const [ar, w, r] = SHAPE[cardOf(b)] || SHAPE.classic; return `<span class="wf-cell">${IM(w, 'auto', `aspect-ratio:${ar};border-radius:${r};margin:0 auto`)}${LN('60%', 12, 'margin-top:10px;margin-left:auto;margin-right:auto')}</span>`; };
  function zoneBody(b) {
    const p = b.p;
    switch (b.o) {
      case 'C1a': case 'C1b': return `<div class="wf-grid" style="grid-template-columns:repeat(${p.cols},1fr);gap:var(--g);align-items:start">${rep(p.cols * p.rows, () => cell(b))}</div>`;
      case 'C2': return `<div class="wf-hs" style="gap:var(--g)">${rep(p.cols + 1, () => cell(b).replace('class="wf-cell"', `class="wf-cell" style="flex:0 0 calc((100% - ${p.cols} * var(--g)) / ${p.cols + 0.3})"`))}</div>`;
      case 'C3': return `<div class="wf-grid" style="grid-template-columns:2fr 1fr;gap:var(--g)">${IM('100%', 'calc(280px + var(--g))', 'grid-row:span 2')}${IM('100%', 140)}${IM('100%', 140)}</div>`;
      case 'C4': return `${IM('100%', 200)}<div class="wf-grid" style="grid-template-columns:2fr 1fr;gap:var(--g);margin-top:var(--g)">${IM('100%', 'calc(240px + var(--g))', 'grid-row:span 2')}${IM('100%', 120)}${IM('100%', 120)}</div>`;
      case 'C5': return `<div class="wf-grid" style="grid-template-columns:1fr 1fr;gap:var(--g)">${rep(2 * p.rows, () => `<span class="wf-card wf-row" style="padding:16px;gap:14px">${cardOf(b) === 'landscape' ? IM(160, 100, 'border-radius:10px') : IM(104, 104, 'border-radius:8px')}<span class="wf-col" style="flex:1;gap:12px">${LN('85%', 16)}${LN('55%', 10)}${LN(84, 28, 'background:var(--wf-block-strong)')}</span></span>`)}</div>`;
      case 'C6': return `<div class="wf-col" style="gap:var(--g)">${rep(p.rows, () => `<div class="rel">${IM('100%', 220)}<div class="wf-ov">${LN(210, 26, 'background:var(--wf-block-strong)')}${LN(140, 12)}<span class="grow"></span>${LN(116, 40, 'background:var(--wf-block-strong)')}</div></div>`)}</div>`;
      default: return '';
    }
  }
  const blockInner = (b) => (b.m === 'zone' ? pad(zoneHead(b.p.h) + zoneBody(b)) : (W[b.o] ? W[b.o](b) : ''));

  // pageHtml(doc, {act: 可点选, tags: 显示编号, lit: 生成中已上色块数, onlyIds})
  function pageHtml(doc, o = {}) {
    let i = 0;
    const lit = o.lit == null ? -1 : o.lit;
    const wrap = (b, inner, cls = '') => {
      const idx = i++;
      const lc = lit < 0 ? '' : idx < lit ? 'is-lit' : idx === lit ? 'is-cur' : '';
      const sel = o.act && C.sel === b.id ? 'is-sel' : '';
      return `<div class="wf-m wf-${b.m} ${MODS[b.m].fixed ? '' : 'wf-c'} ${cls} ${sel} ${lc}" data-bid="${b.id}" ${o.act ? `data-act="ctSel" data-arg="${b.id}"` : ''} style="--r:${RPX[b.p.r] || 14}px;--g:${GPX[b.p.g] || 20}px">${o.tags !== false ? `<span class="wf-tag">${esc(tag(b))}</span>` : ''}${inner}</div>`;
    };
    const vis = doc.blocks.filter((b) => !b.hid);
    let body = '';
    for (let k = 0; k < vis.length; k++) {
      const b = vis[k];
      if (b.m === 'gamemenu' && b.o === 'G4') { // 左侧竖向分类栏：后面紧挨的游戏分区放到右侧
        let j = k + 1; const right = [];
        while (j < vis.length && vis[j].m === 'zone') { right.push(vis[j]); j++; }
        const rail = wrap(b, W.G4(b), 'is-rail');
        body += `<div class="wf-g4">${rail}<div class="wf-g4r">${right.length ? right.map((z) => wrap(z, blockInner(z))).join('') : `<div class="wf-g4-empty">${esc(t('ct/g4-empty'))}</div>`}</div></div>`;
        k = j - 1; continue;
      }
      body += wrap(b, blockInner(b));
    }
    if (!vis.length) body = `<div class="wf-empty">${ic('plus')}<span>${esc(t('ct/canvas-empty'))}</span></div>`;
    const f = doc.fixed;
    return wrap(f.topbar, blockInner(f.topbar)) + `<div class="wf-body">${body}</div>` + wrap(f.bottomnav, blockInner(f.bottomnav)) + (f.float.hid ? '' : wrap(f.float, blockInner(f.float), 'is-float'));
  }
  const litTotal = (d) => 2 + d.blocks.filter((b) => !b.hid).length + (d.fixed.float.hid ? 0 : 1);
  const miniPage = (d, w) => `<div class="wf-page is-mini" style="zoom:${w / 750}">${pageHtml(d, { tags: false })}</div>`;
  // 单个布局选项的缩略图：同一模块换成该选项后渲染
  function optThumb(b, o) {
    const fake = { id: 'thumb', m: b.m, o, p: Object.assign({}, b.p, OPT_P[o] || {}), hid: false };
    if (o === 'G4') return `<div class="wf-page is-mini is-one" style="zoom:.18"><div class="wf-g4">${`<div class="wf-m is-rail" style="--r:14px;--g:20px">${W.G4()}</div>`}<div class="wf-g4r"><div class="wf-m" style="--r:14px;--g:20px">${pad(zoneBody({ o: 'C6', p: { rows: 3 } }))}</div></div></div></div>`;
    return `<div class="wf-page is-mini is-one ${b.m === 'float' ? 'is-fl' : ''}" style="zoom:.18"><div class="wf-m wf-${b.m}" style="--r:${RPX[fake.p.r]}px;--g:${GPX[fake.p.g]}px">${blockInner(fake)}</div></div>`;
  }

  // ======================================================================
  // 通用片段
  // ======================================================================
  // 参数分段控件（Figma ED 自定义/参数分段项 65879:17955）：左侧标签 56 宽 + 等宽分段轨道；样式只在 customtpl.css「参数分段控件」一处
  function pseg(label, vals, cur, act, keyArg, fmt) {
    return `<div class="ct-pseg-row"><span class="ct-pseg-lab">${esc(label)}</span><div class="ct-pseg" role="radiogroup" aria-label="${esc(label)}">${vals.map((v) => { const on = String(v) === String(cur); return `<button class="${on ? 'is-on' : ''}" role="radio" aria-checked="${on}" data-act="${act}" data-arg="${keyArg}|${v}">${esc(fmt(v))}</button>`; }).join('')}</div></div>`;
  }
  const stName = (k) => (k === 'classic' ? t('template/classic-blue') : t(k === 'blank' ? 'ct/start-blank' : 'ct/start-x', { x: k })); // 综合版1 与通用版式同名
  const xBtn = (act) => `<button class="ibtn ibtn-sm" data-act="${act}" aria-label="${esc(t('common/close'))}">${ic('x')}</button>`;
  // 弹层只在第一次出现时播放进场动画；之后每次重渲染（点卡片、调参数、生成进度）都加 is-still，不再闪
  let layerPrev = new Set(), layerCur = new Set();
  const still = (k) => { layerCur.add(k); return layerPrev.has(k) ? ' is-still' : ''; };
  window.AFTER_RENDER.push(() => { layerPrev = layerCur; layerCur = new Set(); });
  const ctSheet = (inner, cls = '', closeAct = 'ctClose') => { const st = still('s:' + cls); return `<div class="scrim${st}" data-act="${closeAct}"></div><div class="sheet ct-sheet ${cls}${st}" role="dialog"><div class="sheet-grab"></div>${inner}</div>`; };
  const ctDialog = (inner, cls = '', closeAct = 'ctClose') => { const st = still('d:' + cls); return `<div class="scrim${st}" data-act="${closeAct}"></div><div class="dialog ct-dlg ${cls}${st}" role="dialog">${inner}</div>`; };
  const pcLocked = () => !window.PC_OPEN;
  // 11-30 Waydon：生成后「进入编辑器调整细节」先锁上（Figma V4-R1/R2）：按钮半透明 + 锁图标，点了提示「暂未开放」；开放时改成 true
  window.CT_EDIT_OPEN = false;
  const editLocked = () => !window.CT_EDIT_OPEN;
  const editIc = () => ic(editLocked() ? 'lock-fill' : 'pencil-simple-fill', 'ic-16');
  const editAttr = () => (editLocked() ? ' is-locked" aria-disabled="true' : '');
  function devSeg() {
    return `<div class="iseg" role="group">${[['h5', 'device-mobile', 'ed/device-h5'], ['pc', 'desktop', 'ed/device-pc']].map(([v, i, k]) => { const lk = v === 'pc' && pcLocked(); return `<button class="${v === 'h5' ? 'is-on' : ''}${lk ? ' is-locked' : ''}" data-act="ctDevice" data-arg="${v}" title="${esc(t(k))}" aria-label="${esc(t(k))}"${lk ? ' aria-disabled="true"' : ''}>${ic(i)}${lk ? `<span class="pc-lock" aria-hidden="true">${ic('lock-fill')}</span>` : ''}</button>`; }).join('')}</div>`;
  }
  const undoRedo = () => `<button class="ibtn ibtn-sm" data-act="ctUndo" ${C.past.length && C.stage === 'edit' ? '' : 'disabled'} title="${esc(t('ed/undo'))}" aria-label="${esc(t('ed/undo'))}">${ic('arrow-u-up-left')}</button><button class="ibtn ibtn-sm" data-act="ctRedo" ${C.future.length && C.stage === 'edit' ? '' : 'disabled'} title="${esc(t('ed/redo'))}" aria-label="${esc(t('ed/redo'))}">${ic('arrow-u-up-right')}</button>`;

  // ---------- 左栏：模块库（11-29 简化 v2：点模块就在下面展开选布局，Figma N-D1 66202:27709 / N-D1b 66209:79474）----------
  // 游戏分区展开成两个框：上「游戏卡片」（6 样式横滑，滚动条在框里）→ 下「游戏布局」（只列这个卡片样式能用的布局，CARD_OPTS）
  function rowHtml(b, fixed, idx) {
    const name = modName(b.m), on = C.sel === b.id, open = C.open === b.id;
    const eye = fixed ? (b.m === 'float' ? `<button class="ct-eye" data-act="ctEye" data-arg="${b.id}" data-stop aria-label="${esc(t(b.hid ? 'ct/show' : 'ct/hide'))}">${ic(b.hid ? 'eye-slash-fill' : 'eye-fill', 'ic-16')}</button>` : '')
      : `<button class="ct-eye" data-act="ctEye" data-arg="${b.id}" data-stop aria-label="${esc(t(b.hid ? 'ct/show' : 'ct/hide'))}">${ic(b.hid ? 'eye-slash-fill' : 'eye-fill', 'ic-16')}</button>`;
    return `<div class="ct-row ${on ? 'is-on' : ''} ${b.hid ? 'is-hid' : ''} ${fixed ? 'is-fixed' : ''}" ${fixed ? '' : `data-ct-row="${idx}"`} data-act="ctSel" data-arg="${b.id}" role="button" tabindex="0" aria-expanded="${open && !b.hid}">
      ${fixed ? '' : `<span class="ct-hdl" data-ct-h aria-hidden="true">${ic('dots-six-vertical', 'ic-16')}</span>`}<i class="ct-live ${b.hid ? 'is-off' : ''}"></i>${ic(MODS[b.m].ic, 'ic-16 ct-row-ic')}<span class="ct-row-n ellipsis">${esc(name)}</span><span class="ct-row-c">${esc(b.m === 'float' ? optName(b.o) : tag(b))}</span>${eye}${ic(open && !b.hid ? 'caret-down' : 'caret-right', 'ic-16 ct-car')}</div>${open && !b.hid ? ddHtml(b) : ''}`;
  }
  function ddHtml(b) {
    const bn = b.m === 'banner'; // Banner 4 种尺寸：显示「B5 · 大尺寸」，规格放悬停提示
    const opt = (o) => `<button class="ct-ddopt ${b.o === o ? 'is-on' : ''}" data-act="ctOpt" data-arg="${o}" aria-pressed="${b.o === o}"${bn ? ` title="${esc(t('ct/o-' + o + '-sz'))}"` : ''}><span class="ct-ddth">${optThumb(b, o)}</span><span class="ct-ddn ellipsis">${esc(bn ? o + ' · ' + optName(o) : optName(o))}</span></button>`;
    const box = (h, inner) => `<div class="ct-ddbox"><div class="ct-ddh">${esc(h)}</div>${inner}</div>`;
    // 11-30 v4：布局框上面单独一个「默认提示词 · 可编辑」框（间距 8）
    const ed = typeof b.pr === 'string';
    const mp = `<div class="ct-ddbox ct-mpbox"><div class="ct-ddh ct-mph"><label class="grow" for="ct-mp">${esc(t('ct/mp-label'))}</label><button class="ct-mpreset" data-act="ctModPrReset" data-ct-mpreset ${ed ? '' : 'hidden'}>${ic('arrow-counter-clockwise', 'ic-12')}${esc(t('ct/mp-reset'))}</button>${copyBtn('ctCopyMp', 'is-sm')}</div><textarea id="ct-mp" class="ct-mpta" data-input="ctModPr" data-sk="ct-mp-${b.id}" rows="3" maxlength="${MPMAX}">${esc(mpOf(b))}</textarea></div>`;
    if (b.m !== 'zone') return `<div class="ct-dd">${mp}${box(t('ct/dd-layouts', { m: modName(b.m), n: MODS[b.m].opts.length }), `<div class="ct-ddgrid">${MODS[b.m].opts.map(opt).join('')}</div>`)}</div>`;
    const cs = cardOf(b), os = CARD_OPTS[cs];
    const cards = CARDS.map((x) => `<button class="ct-ddcard ${cs === x ? 'is-on' : ''}" data-act="ctCard" data-arg="${x}" aria-pressed="${cs === x}"><span class="th">${cardMini(x)}</span><b class="ellipsis">${esc(cardName(x))}</b><small class="ellipsis">${esc(t('game-card/upload-size/' + CARDS.indexOf(x)))}</small></button>`).join('');
    return `<div class="ct-dd">${mp}${box(t('ct/box-card', { n: CARDS.length }), `<div class="ct-ddcards" data-sk="ct-ddcards-${b.id}">${cards}</div>`)}${box(t('ct/box-layout', { s: cardName(cs), n: os.length }), `<div class="ct-ddgrid">${os.map(opt).join('')}</div>`)}</div>`;
  }
  function libHtml(opts = {}) {
    const d = C.doc, n = d.blocks.length;
    const fixed = FIXED.map((k) => rowHtml(d.fixed[k], true)).join('');
    const content = n ? d.blocks.map((b, i) => rowHtml(b, false, i)).join('') : `<p class="caption faint ct-lib-empty">${esc(t('ct/lib-empty'))}</p>`;
    const adds = ADD_LIST.map((m) => { const u = usedOf(m), n = limOf(m), mx = u >= n; return `<button class="ct-add ${mx ? 'is-max' : ''}" ${mx ? 'aria-disabled="true"' : `data-ct-lib="${m}"`} data-act="ctAdd" data-arg="${m}" data-ct-tip="${mx ? esc(limMsg(m)) : ''}">${ic(MODS[m].ic)}<span class="ellipsis grow">${esc(modName(m))}</span><span class="ct-add-n">${u}/${n}</span>${mx ? `<span class="ct-add-max">${esc(t('ct/lim-max'))}</span>` : ''}</button>`; }).join('');
    const repick = `<button class="btn btn-ghost btn-sm ct-repick" data-act="ctRepick" title="${esc(t('ct/repick'))}">${ic('layout-fill', 'ic-16')}<span class="ellipsis">${esc(stName(d.start || 'blank'))}</span></button>`;
    return `${opts.head === false ? '' : `<div class="ct-lib-h"><div class="grow"><h3>${esc(t('ct/lib'))}</h3><p class="caption faint">${esc(t('ct/left-hint'))}</p></div>${repick}</div>`}
      <div class="ct-grp">${esc(t('ct/grp-fixed'))}</div>${fixed}
      <div class="ct-grp">${esc(t(mob() ? 'ct/grp-content-m' : 'ct/grp-content', { n }))}</div><div class="ct-rows" data-ct-rows>${content}</div>
      ${opts.adds === false ? '' : `<div class="ct-grp">${esc(t(mob() ? 'ct/grp-add-m' : 'ct/grp-add'))}</div><p class="caption faint ct-lim-hint">${esc(t('ct/lim-hint'))}</p><div class="ct-adds">${adds}</div>`}`;
  }

  // ---------- 右栏：AI 生成整页（11-29 简化 v2，Figma N-D1 / N-D2 66203:28512：设计风格 5 张卡 + 提示词 + 右下生成按钮）----------
  // 同一套风格卡 / 提示词也用在：手机「AI 生成」抽屉（N-M3）、结果页「切换风格」大弹窗（N-D4b 66210:47256 / N-M5b 66210:47514）
  // 12-01 V5（Figma 18 / 20 / 21）：每张卡 = 三色预览条 + 名称 + 下拉箭头；卡外层 div（不嵌套 button），主按钮点选风格，箭头展开 / 收起该风格的 12 色列表
  function styleTiles(cls = '') {
    return `<div class="ct-stiles ${cls}" role="radiogroup" aria-label="${esc(t('ct/style-title'))}" ${cls === 'is-row' ? 'data-sk="ct-stiles"' : ''}>${TAG_KEYS.map((k) => { const on = C.tag === k, open = on && C.colOpen, c = k === 'custom' ? ['primary', 'lead', 'accent_3'].map((x) => colOf('custom', x)) : TILE_SW[k]; return `<div class="ct-stile ${on ? 'is-on' : ''} ${open ? 'is-open' : ''}"><button class="ct-stile-main" data-act="ctTag" data-arg="${k}" role="radio" aria-checked="${on}"><span class="ct-stile-pv" aria-hidden="true" ${k === 'custom' ? 'data-ct-cpv' : ''}><i style="background:${c[0]}"></i><i style="background:${c[1]}"></i><i style="background:${c[2]}"></i></span><b class="ellipsis">${esc(tagName(k))}</b></button><button class="ct-stile-dd" data-act="ctColList" data-arg="${k}" aria-expanded="${open}" aria-label="${esc(t('ct/col-list', { s: tagName(k) }))}">${ic('caret-down')}</button></div>`; }).join('')}</div>`;
  }
  const styleSec = (cls) => `<div class="ct-sec ct-ssec"><div class="ct-lab">${esc(t('ct/style-title'))}</div>${styleTiles(cls)}${colSec(cls === '' && !mob())}</div>`;
  // 色值列表（12-01 V5）：配色卡箭头展开才显示；一行一个（电脑 / 手机都是）：圆色点 + key + 中文名 + 色值框。点行打开取色器
  //   fl = 取色器浮在右栏左侧（电脑编辑页右栏）；否则（手机 AI 抽屉、结果页切换风格弹窗）直接显示在该行下面
  function colSec(fl) {
    const tg = C.tag; if (!PAL[tg] || !C.colOpen) return '';
    const rows = CKEYS.map((k) => { const v = colOf(tg, k), on = C.cpk === k, nm = esc(t('ct/ck-' + k)); return `<div class="ct-colrow ${on ? 'is-on' : ''}" data-ct-col="${k}"><button class="ct-crow" data-act="ctColPick" data-arg="${k}" aria-expanded="${on}" aria-label="${nm} ${v}"><span class="ct-csw" style="background:${v}"></span><code>${k}</code><span class="ct-cname">${nm}</span></button><input class="ct-chex" data-input="ctHex_${k}" data-ct-hex="${k}" value="${v}" maxlength="7" spellcheck="false" autocomplete="off" aria-label="${nm}"></div>${on && !fl ? pickerHtml('in-panel') : ''}`; }).join('');
    return `<div class="ct-colsec"><div class="ct-colh"><span class="caption faint ellipsis">${esc(t('ct/col-list', { s: tagName(tg) }))}</span><span class="grow"></span><button class="ct-link ct-colreset" data-act="ctColReset" data-ct-colreset ${colEdited(tg) ? '' : 'hidden'}>${esc(t('ct/col-reset'))}</button></div><div class="ct-cols" data-ct-cols>${rows}</div>${C.cpk && fl && C.dlg !== 'cmp' ? `<div class="pk-float ct-pkf" data-ct-pkf>${pickerHtml('')}</div>` : ''}</div>`;
  }
  // 取色器（12-01 V5，样式同编辑器文字取色器 Figma ColorPicker 141:1372，复用 editor.css .picker / .pk-*）：
  //   拖动 / 输入 / 推荐色只改 C.pkv（还没应用的新颜色），点「应用」才写进色值；取消 / Esc / 点外面 = 不保存
  let pk = { h: 0, s: 0, v: 0 };
  const PK_SUG = ['#1678ff', '#c9963b', '#10b26c', '#7b4dff', '#ea4e3d', '#ff7a1a', '#06b0ea', '#1c2033']; // 推荐色，同 editor.js SUGGEST
  function hex2hsv(hex) { const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = Math.round(h * 60); if (h < 0) h += 360; return { h, s: mx ? d / mx : 0, v: mx }; }
  function hsv2hex({ h, s, v }) { const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return '#' + [f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('').toUpperCase(); }
  // 色块上的字：按亮度取黑 / 白（同 editor.js inkOn）
  function inkOn(hex) {
    const n = parseInt(String(hex).slice(1), 16), L = [n >> 16, (n >> 8) & 255, n & 255].map((c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
    const lum = 0.2126 * L[0] + 0.7152 * L[1] + 0.0722 * L[2];
    return (lum + 0.05) / 0.05 > 1.05 / (lum + 0.05) ? '#000' : '#fff';
  }
  function pickerHtml(cls) {
    const k = C.cpk, cur = colOf(C.tag, k), v = C.pkv || cur; if (hsv2hex(pk) !== v) pk = hex2hsv(v);
    const menu = C.pkMenu ? `<div class="menu keymenu" role="menu">${CKEYS.map((x) => `<button class="menu-item ${x === k ? 'is-on' : ''}" data-act="ctPkKey" data-arg="${x}" role="menuitem"><span class="sw" style="background:${colOf(C.tag, x)}"></span>${esc(t('ct/ck-' + x))}<span class="kk">${x}</span></button>`).join('')}</div>` : '';
    const cp = esc(t('ed/hex-copy', { hex: v }));
    return `<div class="picker ct-pk ${cls}" data-ct-cpk role="dialog" aria-label="${esc(t('ct/ck-' + k))}">
      <div class="pk-head"><button class="pk-title" data-act="ctPkMenu" aria-haspopup="menu" aria-expanded="${C.pkMenu}"><span class="ellipsis">${esc(t('ct/ck-' + k))}</span>${ic('caret-down')}</button>${menu}<span class="caption faint pk-cap">${k}</span></div>
      <div class="pk-cmp"><div style="background:${cur};color:${inkOn(cur)}">${t('ed/pick-current')}</div><div data-ct-pknew style="background:${v};color:${inkOn(v)}">${t('ed/pick-new')}</div></div>
      <div class="pk-sv" data-ct-sv style="background:hsl(${pk.h},100%,50%)"><span class="pk-dot" style="left:${pk.s * 100}%;top:${(1 - pk.v) * 100}%;background:${v}"></span></div>
      <div class="pk-h" data-ct-hue><span class="pk-dot" style="left:${(pk.h / 360) * 100}%;background:hsl(${pk.h},100%,50%)"></span></div>
      <label class="pk-hex"><i data-ct-pksw style="background:${v}"></i><input data-input="ctPkHex" value="${v}" maxlength="7" spellcheck="false" autocomplete="off" aria-label="HEX"><button type="button" class="pk-copy" data-act="ctPkCopy" title="${cp}" aria-label="${cp}">${ic('copy', 'hc-ic hc-cp')}${ic('check', 'hc-ic hc-ok')}</button></label>
      <div class="caption muted" style="margin-top:8px">${t('ed/pick-suggest')}</div>
      <div class="pk-sug">${PK_SUG.map((c) => { const on = c.toUpperCase() === v; return `<button class="${on ? 'is-on' : ''}" style="background:${c}" title="${c.toUpperCase()}" aria-label="${c.toUpperCase()}" aria-pressed="${on}" data-act="ctPkSet" data-arg="${c}"></button>`; }).join('')}</div>
      <div class="caption faint pk-hint" style="margin-bottom:10px">${esc(t('ct/pk-hint'))}</div>
      <div class="pk-foot"><button class="btn btn-secondary btn-sm" data-act="ctPkCancel">${t('confirm/cancel')}</button><button class="btn btn-primary btn-sm" data-act="ctPkApply">${t('ed/pick-apply')}</button></div></div>`;
  }
  // 参考图卡（Figma AIF/RefCard 66223:55850）：已上传 → 点「按当前结构生成提示词 · 5 点」→ 读取中 → 已生成（绿勾）；缩图右上角 × 移除
  function refCard() {
    const r = C.ref; if (!r) return '';
    const nm = modCount(C.doc);
    const thumb = `<span class="ct-ref-th"><img src="${r.src}" alt=""><button class="ct-ref-x" data-act="ctRefDel" title="${esc(t('ct/ref-del'))}" aria-label="${esc(t('ct/ref-del'))}">${ic('x-circle-fill', 'ic-16')}</button></span>`;
    const line = r.st === 'read' ? `<p class="ct-ref-st is-read">${ic('circle-notch', 'ic-16 spin')}<span>${esc(t('ct/ref-reading', { n: nm }))}</span></p><div class="ct-bar ct-ref-bar"><i></i></div>`
      : r.st === 'done' ? `<p class="ct-ref-st is-done">${ic('check-circle-fill', 'ic-16')}<span>${esc(t('ct/ref-done'))}</span></p>`
      : `<p class="caption faint ct-ref-hint">${esc(t('ct/ref-hint'))}</p>`;
    const go = r.st === 'read' ? '' : `<button class="ct-ref-go" data-act="ctRefGen">${ic('sparkle-fill', 'ic-16')}<span class="ellipsis">${esc(t('ct/ref-gen', { n: REF_COST }))}</span></button>`;
    return `<div class="ct-ref ${r.st === 'read' ? 'is-read' : ''}"><div class="ct-ref-top">${thumb}<div class="ct-ref-info"><b class="ellipsis">${esc(t('ct/ref-title'))}</b>${line}</div></div>${go}</div>`;
  }
  // 12-01 生图模型下拉（Figma V5，与首页 ModelSelect 一致）：提示词框下方胶囊按钮，菜单往上弹（在右栏 / 抽屉底部）；选中项淡蓝底 + 蓝字、无勾
  const MODEL_NM = { gpt: 'GPT Image', gemini: 'Gemini' }, MODEL_ENG = { gpt: 'Sunburst Flare', gemini: 'Nano Banana Pro' };
  const modelLogo = (m) => (window.MODEL_LOGO || {})[m] || '';
  function modelSel(inDlg) {
    const item = (m) => `<button class="menu-item model-item ${C.model === m ? 'is-on' : ''}" role="menuitemradio" aria-checked="${C.model === m}" data-act="ctModel" data-arg="${m}">${modelLogo(m)}<span class="grow"><div class="nm">${MODEL_NM[m]}<span class="ct-meng">${MODEL_ENG[m]}</span></div><div class="ds">${esc(t('model/' + m + '-desc'))}</div></span></button>`;
    const menu = C.mmenu && inDlg === (C.dlg === 'cmp') ? `<div class="menu ct-mmenu" role="menu" aria-label="${esc(t('ct/img-model'))}"><div class="menu-label">${esc(t('model/label'))}</div>${['gpt', 'gemini'].map(item).join('')}</div>` : '';
    return `<div class="ct-mdl rel"><button class="c-opt ct-mbtn ${C.mmenu ? 'is-open' : ''}" data-act="ctModelMenu" aria-haspopup="menu" aria-expanded="${!!C.mmenu}" aria-label="${esc(t('ct/img-model'))} · ${MODEL_NM[C.model]}" title="${esc(t('ct/img-model'))}">${modelLogo(C.model)}<span class="ellipsis">${MODEL_NM[C.model]}</span>${ic('caret-down', 'chev')}</button>${menu}</div>`;
  }
  function promptSec(m, o = {}) {
    const n = fullPrompt().length, ref = o.ref !== false;
    return `<div class="ct-sec ct-cmp-pr"><div class="ct-cmp-ph"><div class="grow ct-cmp-pt"><label class="ct-lab" for="ct-prompt">${esc(t('ct/prompt-agg-title'))}</label></div>
      <button class="ct-chip ${C.spec ? 'is-on' : ''}" data-act="ctSpec" aria-expanded="${C.spec}" aria-haspopup="dialog">${ic('cube-fill')}<span class="ellipsis">${esc(t('ct/spec-chip'))}</span>${ic('caret-down', 'ct-chev')}</button></div>
      ${ref ? refCard() : ''}
      <div class="ct-ta"><div class="ct-ta-in"><div class="ct-ta-hl" data-ct-hl aria-hidden="true"></div><textarea id="ct-prompt" data-input="ctPrompt" data-sk="ct-prompt" placeholder="${esc(t('ct/cmp-prompt-ph'))}" ${C.ref && C.ref.st === 'read' && ref ? 'readonly' : ''}>${esc(fullPrompt())}</textarea></div>
        <div class="ct-ta-bar">${ref ? `<button class="ct-refbtn" data-act="ctRefPick">${ic('upload-simple', 'ic-16')}${esc(t('ct/ref-btn'))}</button>` : ''}${copyBtn('ctCopy')}<button class="ct-restore" data-act="ctRestore" data-ct-restore ${showRestore() ? '' : 'hidden'}>${ic('arrow-counter-clockwise')}${esc(t('ct/cmp-restore'))}</button><span class="grow"></span><span class="ct-cnt ${n >= PMAX ? 'is-max' : ''}" data-ct-cnt>${num(n)}/${num(PMAX)}</span></div></div>
      ${modelSel(!ref)}
      ${C.spec && !m ? specPop() : ''}</div>`;
  }
  const costLine = (m) => `<div class="ct-cmp-cost"><b class="${window.canAfford(COST) ? '' : 'err-text'}">${esc(t('ct/cost-n', { n: COST }))}</b><span>${esc(t(m ? 'ct/balance-eta-m' : 'ct/balance-eta', { n: num(S.credits) }))}</span></div>`;
  const goBtn = (lab, cls = '') => { const go = canGo(); return `<button class="btn btn-primary ct-go ${cls} ${go ? '' : 'is-disabled'}" data-act="ctGenGo" data-ct-go ${go ? '' : 'disabled'}>${ic('sparkle-fill', 'ic-16')}${esc(lab)}</button>`; };
  // 11-30 外部生图入口（Figma 04-11-30 E0）：「AI 一键生成」下面「导出素材提示词 · 免费」+ 说明（js/ct-ext.js）
  // 12-01 10:20 Waydon：「先出页面 · 再换素材」「导出素材提示词」两个入口先从 HTML 下掉（代码保留，改 SHOW_EXT = true 恢复）
  const SHOW_EXT = false;
  const extEntry = () => (SHOW_EXT && window.CT_EXT ? window.CT_EXT.entry() : '');
  // 11-30 新模块「先出页面 · 再换素材」（Figma 04-11-30 P0，js/ct-pf.js）：放在「导出素材提示词」上面
  const pfEntry = () => (SHOW_EXT && window.CT_PF ? window.CT_PF.entry() : '');
  function aiPanel() {
    syncAuto();
    return `<div class="ct-ai"><div class="ct-ph ct-ai-h"><div class="grow"><h3>${esc(t('ct/right-title'))}</h3><p class="caption faint">${esc(t('ct/right-sub'))}</p></div></div>
      <div class="ct-ai-body" data-sk="ct-ai">${styleSec('')}${promptSec(false)}</div>
      <div class="ct-ai-foot">${costLine(false)}${goBtn(t('ct/gen-go', { n: COST }), 'btn-block')}${pfEntry()}${extEntry()}</div></div>`;
  }
  function genSteps() {
    const g = C.gen || { p: 0, step: 0 };
    const st = Math.min(3, Math.floor(g.p * 4)), done = g.p >= 1;
    return `<div class="ct-prog"><div class="ct-prog-h"><span>${esc(t('ct/gen-progress', { n: Math.min(4, st + 1), m: 4 }))}</span>${ic('circle-notch', 'ic-16 spin is-brand')}</div><div class="ct-bar"><i style="width:${Math.round(g.p * 100)}%"></i></div></div>
      <ul class="ct-steps">${STEPS.map((k, i) => { const s = done || i < st ? 'done' : i === st ? 'run' : 'wait'; return `<li class="is-${s}">${s === 'done' ? ic('check-circle-fill', 'ic-20') : s === 'run' ? ic('circle-notch', 'ic-20 spin') : '<i class="ct-o"></i>'}<span class="grow">${esc(t('ct/step-' + k))}</span><span class="caption">${esc(t('ct/st-' + s))}</span></li>`; }).join('')}</ul>`;
  }
  function genPanel() {
    return `<div class="ct-gen"><div class="ct-ph"><h3>${esc(t('ct/gen-title'))}</h3><p class="caption muted">${esc(t('ct/gen-desc', { n: COST }))}</p></div>${genSteps()}<span class="grow"></span><button class="btn btn-secondary btn-block" data-act="ctGenCancel">${esc(t('ct/gen-cancel'))}</button></div>`;
  }
  // ---------- 画布 ----------
  const zoomVal = () => (mob() ? Math.max(0.3, (window.innerWidth - 30) / 750) : C.zoom / 100);
  function canvasHtml() {
    const z = zoomVal(), gen = C.stage === 'gen', d = C.doc;
    const lit = gen && C.gen ? Math.min(litTotal(d), Math.floor(C.gen.p * (litTotal(d) + 1))) : null;
    const st = STYLES[(C.gen && C.gen.cs) || 'green'];
    const pg = `<div class="wf-page ${gen ? 'is-gen' : ''} ${C.preview ? 'is-prev' : ''}" style="zoom:${z};--ow:${(2 / z).toFixed(2)}px;--st1:${st.hero};--st2:${st.a};--st0:${st.bg}">${pageHtml(d, { act: !gen && !C.preview, tags: !C.preview, lit })}</div>`;
    const genPill = gen ? `<div class="ct-genpill">${ic('sparkle-fill', 'ic-16')}${esc(t('ct/gen-pill', { s: t('ct/step-' + STEPS[Math.min(3, Math.floor(C.gen.p * 4))]) }))}</div>` : '';
    return `<div class="ct-stage">${pg}</div>${toolHtml()}<div class="ct-drop" hidden><span></span></div>${genPill}`;
  }
  function toolHtml() {
    const b = selB(); if (!b || C.stage !== 'edit' || C.preview) return '';
    const fixed = MODS[b.m].fixed, i = C.doc.blocks.indexOf(b), n = C.doc.blocks.length;
    const tb = (act, icn, k, dis) => `<button class="ct-tb" data-act="${act}" title="${esc(t(k))}" aria-label="${esc(t(k))}" ${dis ? 'disabled' : ''}>${ic(icn, 'ic-16')}</button>`;
    // 11-30 v3：工具条改在选中框右侧竖排（Figma ED 自定义/区块工具条 · 竖向 66222:94514）；模块名看选中框左上角编号，「换布局」是主色图标按钮，悬停出文字
    return `<div class="ct-tool is-v" data-ct-tool style="visibility:hidden" role="toolbar" aria-label="${esc(modName(b.m))} · ${esc(tag(b))}">
      ${tb('ctUp', 'arrow-up', 'ct/t-up', fixed || i <= 0)}${tb('ctDown', 'arrow-down', 'ct/t-down', fixed || i >= n - 1)}${tb('ctDup', 'copy', 'ct/t-dup', fixed || atLim(b.m))}${tb('ctHide', 'eye-slash-fill', 'ct/t-hide', fixed && b.m !== 'float')}${tb('ctDel', 'trash', 'ct/t-del', fixed)}<i class="ct-tool-div"></i>
      <button class="ct-tb ct-tool-sw" data-act="ctLayout" aria-label="${esc(t('ct/swap'))}">${ic('layout-fill', 'ic-16')}<span class="ct-tip">${esc(t('ct/swap'))}</span></button></div>`;
  }
  const zoomCtl = () => `<div class="ct-zoom"><button class="ibtn ibtn-sm" data-act="ctZoom" data-arg="-1" aria-label="${esc(t('ct/zoom-out'))}" ${C.zoom <= ZOOMS[0] ? 'disabled' : ''}>${ic('minus', 'ic-16')}</button><span>${C.zoom}%</span><button class="ibtn ibtn-sm" data-act="ctZoom" data-arg="1" aria-label="${esc(t('ct/zoom-in'))}" ${C.zoom >= ZOOMS[ZOOMS.length - 1] ? 'disabled' : ''}>${ic('plus', 'ic-16')}</button></div>`;
  const ZOOMS = [40, 50, 55, 65, 75, 100];

  // ---------- 弹层：起始模版 / 切换风格 / 手机抽屉 ----------
  // 起始模版分三区（11-29，Figma N-D0 66212:50894 / N-M0 66212:52059）：底板同为灰色，区名是彩色标签 —— 自定义（橙）/ 定制模版 4 套（蓝）/ 通用模版（绿）
  const ZONES = [['blank', ['blank'], 'plus', 'ct/grp-blank', 'ct/grp-blank-sub'], ['custom', ['A', 'B', 'C', 'D'], 'sparkle-fill', 'ct/grp-custom', 'ct/grp-custom-sub'], ['general', ['classic'], 'squares-four-fill', 'ct/grp-general', 'ct/grp-general-sub']];
  function pickerBody(m) {
    const card = (k) => `<button class="ct-pcard ${C.pick === k ? 'is-on' : ''}" data-act="ctPick" data-arg="${k}" aria-pressed="${C.pick === k}"><div class="ct-pthumb">${miniPage(startDoc(k), m ? 132 : 150)}</div><div class="ct-pname"><b>${esc(stName(k))}</b><span class="caption">${esc(t('ct/start-d-' + k))}</span></div></button>`;
    const zones = ZONES.map(([z, ks, icn, tk, sk]) => `<section class="ct-pzone is-${z}"><div class="ct-pzh"><span class="ct-ztag is-${z}">${ic(icn, 'ic-16')}${esc(t(tk, { n: ks.length }))}</span><span class="caption faint ellipsis">${esc(t(sk))}</span></div><div class="ct-pcards ${m ? 'is-m' : ''}" ${m ? `data-sk="ct-pcards-${z}"` : ''}>${ks.map(card).join('')}</div></section>`).join('');
    const head = `<div class="dialog-head"><div><h3>${esc(t('ct/pick-title'))}</h3><p class="caption muted">${esc(t(m ? 'ct/pick-sub-m' : 'ct/pick-sub'))}</p></div>${xBtn('ctPickClose')}</div>`;
    if (m) return `${head}<div class="ct-pzones is-m" data-sk="ct-pzones">${zones}</div><button class="btn btn-primary btn-block ct-pgo" data-act="ctStart">${esc(t('ct/pick-go'))}</button>`;
    return `${head}<div class="ct-pzones">${zones}</div><div class="ct-pfoot"><span class="caption muted">${esc(t('ct/pick-sel', { s: stName(C.pick), n: modCount(startDoc(C.pick)) }))}</span><span class="grow"></span><button class="btn btn-secondary" data-act="ctPickClose">${esc(t('confirm/cancel'))}</button><button class="btn btn-primary" data-act="ctStart">${esc(t('ct/pick-go'))}</button></div>`;
  }
  // 规范包（Figma 组件 AIF/SpecPackChip 66109:81583 · SpecPackPanel 66110:81628）：电脑 = 芯片下方弹层（内部滚动），手机 = 叠在上面的底部面板
  // 12-01 改版：7 组（页面与画布 / LOGO 与 Banner / 切图 / 游戏卡片表格 / 12 个基础色 / 字号 / 多语言），文案 ct/spec2-*；行标题 = 次要文字色，值 = 主文字色
  const S2 = (k) => esc(t('ct/spec2-' + k));
  const SPEC_KV = { g1: ['pages', 'h5', 'pc', 'format'], g2: ['logo', 'banner'], g3: ['gametype', 'midnav', 'bottomnav'], g7: ['multi', 'single'] };
  // 游戏卡片：样式 | 卡片 | 推荐角标 | 收藏 | 兜底图标（'-' = 无，'crop' = 按原图裁切）
  const SPEC_CARDS = [['square', '180x180', '54x40', '50x50', '180x180'], ['long', '520x203', '-', '-', '203x203'], ['euro', '300x400', '58x44', '50x50', '300x300'], ['portrait', '300x400', '75x56', '50x50', '300x300'], ['sq', '300x300', '73x55', '58x58', '300x300'], ['round', '300x300', '162x128', '58x58', '300x300'], ['landscape', '400x250', '58x44', '58x58', '250x250'], ['custom', 'crop', '58x44', '50x50', '300x300']];
  // 12 个基础色：文案 key → 色值 key（色点取当前风格的色值；主按钮文字固定白）
  const SPEC_COLS = [['primary', 'primary'], ['lead', 'lead'], ['n1', 'neutral_1'], ['n2', 'neutral_2'], ['border', 'border'], ['bg1', 'bg_1'], ['homebg', 'home_bg'], ['bg2', 'bg_2'], ['a1', 'accent_1'], ['a2', 'accent_2'], ['a3', 'accent_3'], ['btntext', null]];
  const SPEC_FS = { h5: [['44', 'pagetitle'], ['30', 'title'], ['24', 'input'], ['22', 'body'], ['20-18', 'hint']], pc: [['24', 'pagetitle'], ['22', 'title'], ['20', 'input'], ['16', 'body'], ['14', 'hint']] };
  function specRows() {
    const grp = (g, body, note) => `<section class="ct-spec-g"><div class="ct-spec-gh"><b>${S2(g)}</b>${note ? `<span>${S2(note)}</span>` : ''}</div>${body}</section>`;
    const kv = (g) => `<div class="ct-spec-rows">${SPEC_KV[g].map((k) => `<div class="ct-spec-row"><span class="k">${S2('k-' + k)}</span><span class="v">${S2('v-' + k)}</span></div>`).join('')}</div>`;
    const dim = (x) => (x === '-' ? S2('dash') : x === 'crop' ? S2('crop') : S2('dim-' + x));
    const tbl = `<div class="ct-spec-tblw"><table class="ct-spec-tbl"><thead><tr>${['style', 'card', 'badge', 'fav', 'fallback'].map((k) => `<th>${S2('th-' + k)}</th>`).join('')}</tr></thead><tbody>${SPEC_CARDS.map(([k, ...ds]) => `<tr><td>${S2('cs-' + k)}${k === 'portrait' ? `<span class="ct-spec-inuse">${S2('inuse')}</span>` : ''}</td>${ds.map((x) => `<td>${dim(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    const tg = PAL[C.tag] ? C.tag : 'classic';
    const cols = `<div class="ct-spec-rows">${SPEC_COLS.map(([k, ck]) => `<div class="ct-spec-crow"><i style="background:${ck ? colOf(tg, ck) : '#FFFFFF'}" aria-hidden="true"></i><span class="n"><span>${S2('c-' + k)}</span><code>${S2('ck-' + k)}</code></span><span class="v">${S2('u-' + k)}</span></div>`).join('')}</div>`;
    const fs = `<div class="ct-spec-rows">${['h5', 'pc'].map((p) => `<div class="ct-spec-row"><span class="k">${S2('k-' + p)}</span><span class="v ct-spec-fs">${SPEC_FS[p].map(([n, u]) => `<span><b>${S2('num-' + n)}</b>${S2('fu-' + u)}</span>`).join('')}</span></div>`).join('')}</div>`;
    return `<div class="ct-spec-body"><p class="ct-spec-ext">${S2('ext-note')}</p>${grp('g1', kv('g1'))}${grp('g2', kv('g2'))}${grp('g3', kv('g3'))}${grp('g4', tbl, 'g4-note')}${grp('g5', cols, 'g5-note')}${grp('g6', fs)}${grp('g7', kv('g7'))}</div>`;
  }
  const roBadge = () => `<span class="ct-ro">${ic('lock-fill')}${esc(t('ct/spec-readonly'))}</span>`;
  const specPop = () => `<div class="ct-spec-pop" role="dialog" aria-label="${esc(t('ct/spec-title'))}"><div class="ct-spec-h">${ic('cube-fill', 'ct-spec-ic')}<b>${esc(t('ct/spec-title'))}</b>${roBadge()}<span class="ct-spec-sub">${esc(t('ct/spec-sub'))}</span>${xBtn('ctSpecClose')}</div>${specRows()}<p class="ct-spec-src">${esc(t('ct/spec-source'))}</p></div>`;
  function specSheet() {
    const st = still('s:spec');
    return `<div class="scrim ct-spec-scrim${st}" data-act="ctSpecClose"></div><div class="sheet ct-sheet is-spec${st}" role="dialog" aria-label="${esc(t('ct/spec-title'))}"><div class="sheet-grab"></div>
      <div class="ct-spec-h">${ic('cube-fill', 'ct-spec-ic')}<h3>${esc(t('ct/spec-title'))}</h3>${roBadge()}<span class="grow"></span>${xBtn('ctSpecClose')}</div><p class="ct-spec-sub">${esc(t('ct/spec-sub'))}</p>
      ${specRows()}<p class="ct-spec-src">${esc(t('ct/spec-source'))}</p><button class="btn btn-secondary btn-block" data-act="ctSpecClose">${esc(t('ct/spec-ok'))}</button></div>`;
  }
  const showRestore = () => !!C.tag && C.prompt !== defPrompt(C.tag);
  // 结果页「切换风格」大弹窗：电脑 960 宽居中（5 张风格卡一行 + 大提示词框），手机近全屏面板（风格卡 3 列）
  function switchBody(m) {
    syncAuto();
    const head = `<div class="ct-cmp-h"><div class="grow"><h3>${esc(t('ct/switch-style'))}</h3><p class="ct-cmp-sub">${esc(t('ct/switch-style-sub'))}</p></div>${xBtn('ctClose')}</div>`;
    const foot = `<div class="ct-cmp-foot">${costLine(m)}<span class="grow"></span><button class="btn btn-secondary" data-act="ctClose">${esc(t('confirm/cancel'))}</button>${goBtn(t('ct/regen-n', { n: COST }))}</div>`;
    return `<div class="ct-cmp ct-switch ${m ? 'is-m' : ''}">${head}<div class="ct-switch-body" data-sk="ct-switch">${styleSec(m ? 'is-g3' : 'is-row5')}${promptSec(m, { ref: false })}</div>${foot}</div>`;
  }
  // 手机「AI 生成」抽屉（Figma N-M3 66207:33820）：风格卡横滑 + 提示词 + 消耗 + 生成
  function aiSheetBody() {
    syncAuto();
    return `<div class="sheet-head"><div><h3>${esc(t('ct/right-title'))}</h3><p class="caption faint">${esc(t('ct/right-sub'))}</p></div>${xBtn('ctClose')}</div>
      <div class="ct-ai-body is-m" data-sk="ct-mai">${styleSec('is-row')}${promptSec(true)}</div><div class="ct-ai-foot is-m">${costLine(true)}${goBtn(t('ct/gen-go', { n: COST }), 'btn-block')}${pfEntry()}${extEntry()}</div>`;
  }
  // 打字时不整页重渲染：只更新计数（到上限变红）、「恢复默认提示词」、生成按钮可不可点
  function cmpSync() {
    const n = fullPrompt().length;
    const c = document.querySelector('[data-ct-cnt]'); if (c) { c.textContent = num(n) + '/' + num(PMAX); c.classList.toggle('is-max', n >= PMAX); }
    const r = document.querySelector('[data-ct-restore]'); if (r) r.hidden = !showRestore();
    document.querySelectorAll('[data-ct-go]').forEach((g) => { const ok = canGo(); g.disabled = !ok; g.classList.toggle('is-disabled', !ok); });
  }
  function layers() {
    let h = '';
    const m = mob();
    if (C.picker) h += m ? ctSheet(pickerBody(true), 'is-pick', 'ctPickClose') : ctDialog(pickerBody(false), 'is-pick', 'ctPickClose');
    else if (C.dlg === 'cmp') { h += m ? ctSheet(switchBody(true), 'is-cmp is-switch') : ctDialog(switchBody(false), 'is-cmp is-switch'); if (m && C.spec) h += specSheet(); }
    if (m && C.stage === 'gen') h += `<div class="sheet ct-sheet is-gen${still('gen')}" role="status"><div class="sheet-grab"></div><div class="ct-mgen-h"><h3>${esc(t('ct/gen-title'))}</h3><span class="caption muted">${esc(t('ct/gen-charged', { n: COST }))}</span></div>${genSteps()}<button class="btn btn-secondary btn-block" data-act="ctGenCancel" style="margin-top:16px">${esc(t('ct/gen-cancel'))}</button></div>`;
    if (m && C.msheet && C.stage === 'edit' && !C.picker && !C.dlg) { h += mSheet(); if (C.msheet === 'ai' && C.spec) h += specSheet(); }
    h += window.costConfirmLayer ? window.costConfirmLayer() : '';
    return h;
  }
  function mSheet() {
    if (C.msheet === 'lib') return ctSheet(`<div class="sheet-head"><div><h3>${esc(t('ct/lib'))}</h3><p class="caption faint">${esc(t('ct/left-hint'))}</p></div>${xBtn('ctClose')}</div><div class="ct-mlib" data-sk="ct-mlib">${libHtml({ head: false })}</div><div class="ct-mlib-foot"><button class="btn btn-secondary btn-sm" data-act="ctRepick">${ic('layout-fill', 'ic-16')}${esc(t('ct/repick'))}</button></div>`, 'is-lib');
    if (C.msheet === 'ai') return ctSheet(aiSheetBody(), 'is-ai');
    return '';
  }

  // ======================================================================
  // 视图
  // ======================================================================
  // 拖边线调宽（Figma V3-D10 66227:72058）：左栏 220–400、右栏 300–480，双击边线恢复默认；拖的时候只改宽度，松手记住（本机）
  const RSZ = { l: [220, 400], r: [300, 480] };
  const rszHtml = (side) => `<div class="ct-rsz is-${side}" data-ct-rsz="${side}" role="separator" aria-orientation="vertical" aria-label="${esc(t('ct/resize-w'))}" title="${esc(t('ct/resize-w'))}"></div>`;
  function deskView() {
    const gen = C.stage === 'gen';
    return `<div class="ct ${gen ? 'is-gen' : ''}">
      <header class="ct-top"><button class="ibtn ibtn-sm" data-act="ctBack" title="${esc(t('nav/home'))}" aria-label="${esc(t('nav/home'))}">${ic('caret-left')}</button><b class="ct-name ellipsis">${esc(t('ct/title'))}</b><span class="ct-saved">${ic('check-circle-fill', 'ic-16')}${esc(t('ct/saved'))}</span>${window.demoTag ? window.demoTag() : ''}${devSeg()}
        <span class="spacer"></span>${undoRedo()}</header>
      <div class="ct-body"><nav class="ct-left" data-sk="ct-left" ${C.lw ? `style="width:${C.lw}px"` : ''}>${libHtml()}</nav>${rszHtml('l')}
        <div class="ct-cwrap"><main class="ct-canvas" data-sk="ct-canvas" data-act="ctBg">${canvasHtml()}</main><div class="ct-cvtag">${esc(t('ct/cv-tag'))}</div>${zoomCtl()}</div>
        ${rszHtml('r')}<aside class="ct-right" data-sk="ct-right" ${C.rw ? `style="width:${C.rw}px"` : ''}>${gen ? genPanel() : aiPanel()}</aside></div></div>${layers()}`;
  }
  // 手机（Figma N-M1 66206:32773）：底部只有「模块」+「AI 生成」两个按钮
  function mobileView() {
    const gen = C.stage === 'gen';
    return `<div class="ct ct-m ${gen ? 'is-gen' : ''}">
      <header class="ct-mtop"><button class="ibtn ibtn-sm" data-act="ctBack" aria-label="${esc(t('nav/home'))}">${ic('caret-left')}</button><div class="ct-mt grow"><b class="ellipsis">${esc(t('ct/title'))}</b><span class="caption faint">${esc(t('ct/saved'))}</span></div>${undoRedo()}</header>
      <main class="ct-canvas is-m" data-sk="ct-mcanvas" data-act="ctBg">${canvasHtml()}</main>
      <nav class="ct-mbar2"><button class="btn btn-secondary ${C.msheet === 'lib' ? 'is-on' : ''}" data-act="ctMTool" data-arg="lib" ${gen ? 'disabled' : ''}>${ic('sliders-horizontal', 'ic-20')}<span>${esc(t('ct/m-modules'))}</span></button><button class="btn btn-primary" data-act="ctMTool" data-arg="ai" ${gen ? 'disabled' : ''}>${ic('sparkle-fill', 'ic-20')}<span>${esc(t('ct/m-ai'))}</span></button></nav></div>${layers()}`;
  }
  // 结果页（Figma N-D4 66204:29726 / N-M5 66207:119579）：直接下载 Figma 源文件，或进编辑器扣细节（细节放最后）；顶栏「切换风格」重选风格、改提示词
  // ---------- 11-30 v4 结果预览 = 真实模块图拼整页（assets/ct-real/classic/<布局>.webp，尺寸见同目录 index.json）----------
  // 内容模块图自带上下 10px 留白，按画布顺序 0 间距叠成 750 宽整页：顶部栏在最上、底部导航在最下、悬浮层叠在右下角；
  // G4（94×916 左侧竖向分类栏）放左边，后面紧挨的游戏分区缩到剩下的宽度排在右侧。每个风格用自己那套（realDir）
  const REAL = { T1: [750, 90], T2: [750, 90], T3: [750, 90], T4: [750, 90], BN1: [750, 159], BN2: [750, 126], X1: [98, 98], X2: [185, 172], B5: [750, 360], B6: [750, 241], B7: [750, 229], B8: [750, 166], N1: [750, 70], N2: [750, 70], N3: [750, 70], N4: [750, 70], M1: [750, 212], M2: [750, 160], M3: [750, 144], G1: [750, 142], G2: [750, 84], G3: [750, 284], G4: [94, 916], C1a: [750, 598], C1b: [750, 741], C2: [750, 231], C3: [750, 386], C4: [750, 566], C5: [750, 536], C6: [750, 786], P1: [750, 200], J1: [750, 120], J2: [750, 440], S1: [750, 84], R1: [750, 291], D1: [750, 452], D2: [750, 342], F1: [750, 343], F2: [750, 572], F3: [750, 528] };
  // 每个风格一套（assets/ct-real/<风格标签>/，同一套布局代号）：不选标签 / 自定义 → 经典蓝白。单文件只内嵌经典蓝白，其他风格引用相对路径（发布时附带）；
  // 加载失败（单文件离线打开）→ 换回经典蓝白同一张（见下面的 error 监听，回退图在单文件里取内嵌数据）
  const REAL_DIRS = ['classic', 'brazil-green', 'platinum', 'night-green', 'fresh-blue'];
  const realDir = (tag) => (REAL_DIRS.includes(tag) ? tag : 'classic');
  const realSrc = (o, dir = 'classic') => `assets/ct-real/${dir}/${o}.webp`;
  document.addEventListener('error', (e) => {
    const n = e.target; if (!n || n.tagName !== 'IMG') return;
    if (n.closest && n.closest('.ctl')) { n.style.visibility = 'hidden'; return; } // 实时模块的素材缺失（单文件离线打开其他风格）→ 只留空位，不显示破图
    if (!n.dataset || !n.dataset.ctFb) return;
    const k = 'ct-real/classic/' + n.dataset.ctFb + '.webp'; delete n.dataset.ctFb;
    n.src = (window.A_ && window.A_[k]) || 'assets/' + k;
  }, true);
  // 11-30 v5：有实时模块（js/ct-modules.js，40 个布局 × 5 个风格的网页组件）就按当前 11 个色值现场渲染——改哪个色就变哪里；
  // 某个布局没有组件时才退回上面的模块图。自定义 = 经典蓝白的组件 + 自定义的色值。cols = 生成时的色值快照（结果里存的），没有就用当前色值
  const liveOk = (dir, o) => !!(window.CT_MODS && window.CT_MODS.has(dir, o));
  // xf(布局, html)：可选，改写实时模块的 html（11-30 外部生图：换成业主上传的素材 + 给素材位打标记，见 ct-ext.js）
  // 11-30 游戏分区的实时模块跟着「游戏卡片」样式与每行张数 / 行数走（模块组件只存了默认那一版）：
  // 卡片形状靠 data-card（customtpl.css .ctl-m[data-card]，尺寸同线框 SHAPE），张数按参数增减卡片，高度改成自适应
  function zoneFit(b, h) {
    if (!b || b.m !== 'zone' || !/^C(1a|1b|2|5|6)$/.test(b.o)) return h;
    const tp = document.createElement('template'); tp.innerHTML = h;
    const m = tp.content.firstElementChild; if (!m) return h;
    const p = Object.assign({}, OPT_P[b.o], b.p);
    m.style.height = 'auto'; m.dataset.card = cardOf(b);
    const fill = (box, n) => {
      if (!box || !n) return; const k = [...box.children]; if (!k.length) return;
      while (box.children.length > n) box.lastElementChild.remove();
      for (let i = box.children.length; i < n; i++) box.appendChild(k[i % k.length].cloneNode(true));
    };
    if (b.o === 'C1a' || b.o === 'C1b') { const g = m.querySelector('.q-grid'); if (g) { g.style.gridTemplateColumns = `repeat(${p.cols},1fr)`; fill(g, p.cols * p.rows); } }
    else if (b.o === 'C2') { const g = m.querySelector('.q-hs'); fill(g, p.cols + 1); if (g) [...g.children].forEach((c) => { c.style.flex = `0 0 calc((100% - ${p.cols * 20}px) / ${p.cols + 0.3})`; }); }
    else if (b.o === 'C5') fill(m.querySelector('.q-grid'), 2 * p.rows);
    else { const a = m.querySelector('.q-art'); fill(a && a.parentElement, p.rows); }
    return m.outerHTML;
  }
  function realPage(d, z, alt, tag, cols, xf) {
    const dir = realDir(tag), ctag = PAL[tag] ? tag : 'classic';
    const live = liveOk(dir, 'T1');
    const im = (o, w, b) => {
      const [iw, ih] = REAL[o] || [750, 0]; const ww = w || iw;
      if (live && liveOk(dir, o)) { const h = zoneFit(b, window.CT_MODS.mod(dir, o, ih, ww !== iw ? ww / iw : 0)); return xf ? xf(o, h) : h; }
      const hh = Math.round((ih * ww) / iw); return `<img src="${realSrc(o, dir)}" ${dir === 'classic' ? '' : `data-ct-fb="${o}"`} width="${ww}" height="${hh}" style="width:${ww}px;height:${hh}px" alt="" decoding="async">`;
    };
    const vis = d.blocks.filter((b) => !b.hid && REAL[b.o]);
    let body = '';
    for (let k = 0; k < vis.length; k++) {
      const b = vis[k];
      if (b.o === 'G4') {
        let j = k + 1; const right = [];
        while (j < vis.length && vis[j].m === 'zone') { right.push(vis[j]); j++; }
        const rw = 750 - REAL.G4[0] - 12; // 竖栏左边留 12
        body += `<div class="ct-real-g4"><div class="ct-real-rail">${im('G4')}</div><div class="ct-real-g4r" style="width:${rw}px">${right.map((z) => im(z.o, rw, z)).join('')}</div></div>`;
        k = j - 1; continue;
      }
      body += im(b.o, 0, b);
    }
    const f = d.fixed, bnH = REAL[f.bottomnav.o] ? REAL[f.bottomnav.o][1] : 0;
    const fl = f.float.hid || !REAL[f.float.o] ? '' : `<div class="ct-real-fl" style="bottom:${bnH + 24}px">${im(f.float.o)}</div>`;
    const col = (k) => (cols && normHex(cols[k])) || colOf(ctag, k);
    const st = live ? `${window.CT_MODS.vars(dir, col)};background:${(cols && !normHex(cols.home_bg) && normHex(cols.bg_1)) || col('home_bg')}` : `background:${PAL[dir][CKEYS.indexOf('home_bg')]}`; // 12-01：整页背景用 home_bg（首页背景；之前存的结果没有 home_bg 时沿用它的 bg_1）
    return `<div class="ct-real${live ? ` ctl ctl-${dir}` : ''}" role="img" aria-label="${esc(alt)}" style="zoom:${z};${st}">${live ? window.CT_MODS.css(dir) : ''}${im(f.topbar.o)}${body}${im(f.bottomnav.o)}${fl}</div>`;
  }
  const INCL = [['file-image-fill', 'ct/res-i-slices', 128], ['paint-brush-fill', 'ct/res-i-colors', 68], ['folder-fill', 'ct/res-i-comps', 42]];
  function resultView() {
    const r = C.res, m = mob(), rs = r.cs || STYLE_OF[r.x];
    const z = m ? (window.innerWidth - 34) / 750 : 0.5;
    const img = realPage(r.doc || C.doc, z, t('ct/res-ai', { s: tagName(r.tag) }), r.tag, r.cols);
    const wf = `<div class="wf-page" style="zoom:${z}">${pageHtml(r.doc || C.doc, { tags: true })}</div>`;
    const pill = `<span class="pill-tag ct-rpill">${esc(t('ct/res-style', { s: tagName(r.tag) }))}</span>`;
    const sw = `<button class="btn btn-secondary btn-sm ct-swbtn" data-act="ctSwitch">${ic('paint-brush-fill', 'ic-16')}${esc(t('ct/switch-style'))}</button>`;
    if (m) {
      return `<div class="ct ct-m ct-res is-m"><header class="ct-mtop"><button class="ibtn ibtn-sm" data-act="ctResBack" aria-label="${esc(t('ct/back-wf'))}">${ic('caret-left')}</button><b class="grow ellipsis">${esc(t('ct/res-title'))}</b>${sw}</header>
        <div class="ct-res-m" data-sk="ct-resm"><div class="seg ct-rseg">${[['ai', 'ct/res-tab-ai'], ['wf', 'ct/res-tab-wf']].map(([v, k]) => `<button class="seg-opt ${C.rtab === v ? 'is-on' : ''}" data-act="ctRTab" data-arg="${v}">${esc(t(k))}</button>`).join('')}</div>
        <div class="ct-rframe ${C.rtab === 'ai' ? 'is-img' : ''}" data-sk="ct-rframe-${C.rtab}">${C.rtab === 'ai' ? img : wf}</div>
        <div class="ct-rinfo caption muted">${resDot(r.tag, rs)}<span class="grow">${esc(tagName(r.tag))} · ${esc(t('ct/pts', { n: r.cost }))} · ${esc(t('ct/secs', { n: r.sec }))}</span><button class="ct-link" data-act="ctRegenGo">${ic('magic-wand', 'ic-16')}${esc(t('ct/regen-n', { n: COST }))}</button></div></div>
        <div class="ct-rbar"><button class="btn btn-secondary${editAttr()}" data-act="ctAdopt">${editIc()}${esc(t('ct/res-edit-m'))}</button><button class="btn btn-primary" data-act="ctDl">${ic('download-simple', 'ic-16')}${esc(t('ct/res-dl'))}</button></div></div>${layers()}`;
    }
    const info = [['ct/i-style', `${resDot(r.tag, rs)}<b>${esc(tagName(r.tag))}</b>`], ['ct/i-cost', `<b>${esc(t('ct/pts', { n: r.cost }))}</b>`], ['ct/i-time', `<b>${esc(t('ct/secs', { n: r.sec }))}</b>`]];
    const incl = `<div class="ct-incl"><span class="caption muted">${esc(t('ct/res-incl'))}</span>${INCL.map(([i, k, n]) => `<span class="ct-incl-i">${ic(i, 'ic-16')}${esc(t(k, { n }))}</span>`).join('')}</div>`;
    return `<div class="ct ct-res"><header class="ct-top"><button class="ibtn ibtn-sm" data-act="ctResBack" title="${esc(t('ct/back-wf'))}" aria-label="${esc(t('ct/back-wf'))}">${ic('caret-left')}</button><b class="ct-name">${esc(t('ct/res-title'))}</b>${pill}${sw}<span class="spacer"></span>
        <button class="btn btn-secondary btn-sm${editAttr()}" data-act="ctAdopt">${editIc()}${esc(t('ct/res-edit'))}</button><button class="btn btn-primary btn-sm" data-act="ctDl">${ic('download-simple', 'ic-16')}${esc(t('ct/res-dl'))}</button></header>
      <div class="ct-res-body" data-sk="ct-resbody">
        <section class="ct-rcol"><div class="ct-rh"><b>${esc(t('ct/res-wf'))}</b><span class="caption faint">${esc(t('ct/res-wf-sub'))}</span></div><div class="ct-rframe" data-sk="ct-rwf">${wf}</div></section>
        <div class="ct-rarrow">${ic('arrow-right')}</div>
        <section class="ct-rcol"><div class="ct-rh"><b>${esc(t('ct/res-ai', { s: tagName(r.tag) }))}</b><span class="caption faint">${esc(t('ct/res-ai-sub'))}</span></div><div class="ct-rframe is-img is-on" data-sk="ct-rimg">${img}</div></section>
        <aside class="ct-rcard"><h3>${esc(t('ct/res-done'))}</h3>${info.map(([k, v]) => `<div class="ct-rrow"><span class="muted">${esc(t(k))}</span><span class="ct-rv">${v}</span></div>`).join('')}
          <hr class="ct-cmp-hr">${incl}
          <button class="btn btn-primary btn-block" data-act="ctDl">${ic('download-simple', 'ic-16')}${esc(t('ct/res-dl'))}</button><button class="btn btn-secondary btn-block${editAttr()}" data-act="ctAdopt">${editIc()}${esc(t('ct/res-edit'))}</button><button class="btn btn-outline btn-block" data-act="ctRegenGo">${ic('magic-wand', 'ic-16')}${esc(t('ct/regen-n', { n: COST }))}</button>
          <p class="caption faint">${esc(t(editLocked() ? 'ct/res-hint-lk' : 'ct/res-hint'))}</p></aside></div></div>${layers()}`;
  }
  window.VIEWS.custom = function () {
    if (!C.doc) { C.doc = fromStart('blank'); C.picker = true; C.pickSeen = false; C.pick = 'A'; }
    if (C.stage === 'pf' && window.CT_PF) return window.CT_PF.view(); // 11-30 先出页面 · 再换素材（js/ct-pf.js）
    if ((C.stage === 'ext' || C.stage === 'xres') && window.CT_EXT) return window.CT_EXT.view(); // 11-30 外部生图：素材清单 / 生成结果（js/ct-ext.js）
    if (C.stage === 'ext' || C.stage === 'xres' || C.stage === 'pf') C.stage = 'edit';
    if (C.stage === 'result' && C.res) return resultView();
    if (C.stage === 'result') C.stage = 'edit';
    return mob() ? mobileView() : deskView();
  };

  // ---------- 入口（首页「模板」区 / 模板页）----------
  function entry() {
    const art = `<div class="ct-entry-art" aria-hidden="true"><i></i><i class="b"></i><span><i></i><i></i><i></i><i></i></span><span><i></i><i></i><i></i><i></i></span></div>`;
    return `<div class="ct-entry">${art}<div class="ct-entry-t"><h3>${esc(t('ct/entry-title'))}<span class="pill-tag">${esc(t('ct/new'))}</span></h3><p class="muted">${esc(t('ct/entry-desc'))}</p></div><button class="btn btn-primary btn-sm" data-act="ctOpen">${ic('layout-fill', 'ic-16')}${esc(t('ct/entry-btn'))}</button></div>`;
  }
  // ---------- 采用后纳入编辑器（Figma 03 页 D-05 / D-06 / M-05 / M-06，2026-11-27 晚）----------
  // 成品按模块切片（750 稿 y 坐标）：画布显示的就是采用的那张成品，左栏按成品模块列出，可选中 / 隐藏 / 排序；
  // 第 4 项 = 分区名（游戏分区 · 热门…），第 5 项 = [x0, x1] 横向切（D 左侧竖向分类栏 + 右侧游戏）
  const BANDS = {
    A: { top: [0, 90], bn: [6110, 6299], m: [['banner', 90, 378], ['notice', 378, 456], ['midnav', 456, 636], ['gamemenu', 636, 796], ['gamecards', 796, 1400, 'hot'], ['promo', 1400, 1620], ['gamecards~1', 1620, 2215, 'fish'], ['gamecards~2', 2215, 3050, 'live'], ['gamecards~3', 3050, 3590, 'chess'], ['jackpot', 3590, 4040], ['rank', 4040, 4600], ['footer', 4600, 6110]] },
    B: { top: [0, 90], bn: [3370, 3572], m: [['banner', 90, 440], ['midnav', 440, 600], ['jackpot', 600, 700], ['notice', 700, 765], ['gamemenu', 765, 1100], ['gamecards', 1100, 1600, 'rec'], ['footer', 1600, 3370]] },
    C: { top: [0, 90], bn: [5590, 5779], m: [['banner', 90, 455], ['notice', 455, 525], ['search', 525, 610], ['gamemenu', 610, 700], ['gamecards', 700, 1110, '=Hot'], ['gamecards~1', 1110, 1520, '=Nổ Hũ'], ['gamecards~2', 1520, 1910, '=Game Bài'], ['gamecards~3', 1910, 2300, '=Bàn Cá'], ['gamecards~4', 2300, 3020, '=Casino'], ['gamecards~5', 3020, 3410, '=Thể Thao'], ['gamecards~6', 3410, 3810, '=Blockchain'], ['footer', 3810, 5590]] },
    D: { top: [0, 90], bn: [4040, 4235], m: [['banner', 90, 420], ['notice', 420, 490], ['midnav', 490, 610], ['gamemenu', 610, 2005, 'side', [0, 122]], ['gamecards', 610, 2005, null, [122, 750]], ['footer', 2005, 4040]] },
  };
  // 采用：在编辑器默认设计上挂成品（D.ct），模块顺序 = 成品模块
  // tag：风格标签（null = 不选标签、按提示词）；旧调用没传时按配色反推
  function ctDesign(D, x, cs, tag) {
    const bd = BANDS[x]; if (!bd) return D;
    cs = STYLES[cs] ? cs : STYLE_OF[x];
    D.ct = { x, s: cs, tag: tag === undefined ? TAG_OF[cs] : okTag(tag), k: resKey(x, cs), b: {} };
    bd.m.forEach((r) => { D.ct.b[r[0]] = { y: [r[1], r[2]], sub: r[3] || null, xr: r[4] || null }; });
    D.ct.b.topbar = { y: bd.top }; D.ct.b.bottomnav = { y: bd.bn };
    D.order = bd.m.map((r) => r[0]); D.hidden = {};
    D.tb.items.side = false; D.tb.h = bd.top[1] - bd.top[0];
    // Banner 面板里的轮播图 = 成品自己的 Banner（换图 / AI 生成后画布改用编辑器的 Banner 组件显示新图）
    const bf = 'img:assets/custom-tpl/banner-' + D.ct.k + '.jpg';
    D.banner.size = 'medium'; D.banner.slides = [0, 1, 2].map(() => ({ f: bf, w: 1020, h: 300 }));
    D.ct.bf = bf;
    return D;
  }
  // 模块名：游戏分区带分区名
  function ctName(D, id) {
    const c = D && D.ct && D.ct.b[id]; if (!c) return null;
    const b = id.split('~')[0];
    const base = t({ banner: 'mod/banner', notice: 'mod/notice', jackpot: 'cat/jackpot', midnav: 'mod/account', gamemenu: 'mod/gamemenu', gamecards: 'mod/gamecards', footer: 'cat/footer', topbar: 'mod/topbar', bottomnav: 'mod/bottomnav', search: 'ct/m-search', promo: 'ct/m-promo', rank: 'ct/m-rank' }[b] || 'mod/banner');
    if (!c.sub) return base;
    return base + ' · ' + (c.sub[0] === '=' ? c.sub.slice(1) : t('ct/sub-' + c.sub));
  }
  // 成品大图只在根节点挂一次（CSS 变量），切片引用变量：单文件版不用每次渲染都把 1MB 的内嵌图写进 DOM
  // 16 张：原稿 result-X（内嵌），配色版本 result-X-风格（太大不内嵌，发布时作为附带文件）
  ['A', 'B', 'C', 'D'].forEach((x) => Object.keys(STYLES).filter((st) => st !== 'classic').forEach((st) => { const id = resKey(x, st), k = 'custom-tpl/result-' + id + '.jpg'; document.documentElement.style.setProperty('--ct-res-' + id, `url(${(window.A_ && window.A_[k]) || 'assets/' + k})`); }));
  // 画布切片：750 稿 → 画布 375（÷2）
  function ctSlice(D, id) {
    const c = D.ct && D.ct.b[id]; if (!c) return null;
    const [y0, y1] = c.y, [x0, x1] = c.xr || [0, 750];
    return `<div class="ct-slice" style="width:${(x1 - x0) / 2}px;height:${(y1 - y0) / 2}px;background-image:var(--ct-res-${D.ct.k || D.ct.x});background-position:${-x0 / 2}px ${-y0 / 2}px"></div>`;
  }
  // 右栏「页面」：AI 成品已纳入编辑器（Figma D-05 panel-right · 已采用）
  function edPanel(D) {
    const tg = 'tag' in D.ct ? okTag(D.ct.tag) : TAG_OF[D.ct.s]; // 11-28 前采用的成品没有 tag：按配色反推
    return `<h2 class="p-title"><span class="ellipsis">${esc(t('ct/ed-title'))}</span></h2>
      <div class="ct-edcard"><div class="row"><b>${esc(tagName(tg))} · ${esc(t('ct/ed-adopted'))}</b>${resDot(tg, D.ct.s)}</div><span class="caption muted">${esc(t('ct/plan', { x: D.ct.x }))} · ${esc(t('ct/ed-cost', { n: COST }))}</span></div>
      <p class="caption muted ct-eddesc">${esc(t('ct/ed-desc', { n: Object.keys(D.ct.b).filter((x) => x !== 'topbar' && x !== 'bottomnav').length }))}</p>
      <button class="btn btn-secondary btn-block" data-act="ctEdBack">${ic('palette-fill', 'ic-16')}${esc(t('ct/ed-back'))}</button>
      <button class="btn btn-outline btn-block" data-act="ctEdUndo">${esc(t('ct/ed-undo'))}</button>`;
  }
  A.ctEdBack = () => { C.stage = 'edit'; C.sel = null; C.open = null; C.dlg = null; window.go('custom'); return false; };
  A.ctEdUndo = () => { if (C.res) { C.stage = 'result'; C.dlg = null; } window.go('custom'); return false; };
  // lastRequest：最近一次确认扣点的整页生成请求（docs/spec-pack/request-example.md 的形状），给网关开发对照；演示版不发出去
  window.CT_X = { C, realPage, copyBtn, copyText, ctDialog, ctSheet, xBtn, still, tagName, defPrompt, joinPrompt, colOf, PAL, cardOf, cardName, optName, modName, mob, modCount, MODS }; // 给 ct-ext.js（外部生图）用的内部接口
  window.CT = { entry, pseg, match: (d, s) => match(d || C.doc, s || null), startDoc, fromTpl, ctDesign, ctName, ctSlice, edPanel, buildRequest: () => (C.doc ? buildReq() : null), get lastRequest() { return lastReq; } };

  // ======================================================================
  // 动作
  // ======================================================================
  const dragged = () => !!C.__drag;
  A.ctOpen = () => { C.picker = true; C.pickSeen = false; C.pick = C.doc ? (C.doc.start === 'blank' ? 'A' : C.doc.start || 'A') : 'A'; if (C.stage !== 'gen') C.stage = 'edit'; C.sel = null; C.open = null; C.dlg = null; C.msheet = null; C.preview = false; window.go('custom'); return false; };
  // 通用版式「用这个模板新建」（11-28，Figma 04-6 注 66149:140067 ②）：综合版1 → 直接带着综合版1起始线框进 #/custom 的排版画布
  // （不弹起始线框、不弹新建项目名）；经 commit() 载入，撤销回到之前的画布；之前画布有内容时提示上带「撤销」。生成中不打断，只跳过去。
  const TPL_START = { 'classic-blue': 'classic' };
  const shape = (d) => JSON.stringify(d, (k, v) => (k === 'id' ? undefined : v)); // 比较结构，不比 id
  function fromTpl(tk) {
    const k = TPL_START[tk]; if (!k) return false;
    if (C.stage === 'gen') { window.go('custom'); return true; }
    const prev = C.doc, fresh = fromStart(k);
    const had = !!prev && shape(prev) !== shape(startDoc('blank')) && shape(prev) !== shape(fresh);
    if (prev) commit(() => { C.doc = fresh; }); else C.doc = fresh;
    C.stage = 'edit'; C.picker = false; C.sel = null; C.open = null; C.dlg = null; C.msheet = null; C.preview = false;
    window.go('custom');
    if (had) undoToast(t('ct/started', { s: stName(k) }), 5000); else window.toast(t('ct/started', { s: stName(k) }));
    return true;
  }
  A.ctBack = () => { window.go('home'); return false; };
  A.ctPick = (k) => { C.pick = k; };
  A.ctStart = () => { const k = C.pick; commit(() => { C.doc = JSON.parse(JSON.stringify(fromStart(k))); }); C.picker = false; C.sel = null; C.open = null; C.msheet = null; window.toast(t('ct/started', { s: stName(k) })); };
  A.ctPickClose = () => { C.picker = false; };
  A.ctRepick = () => { C.pick = C.doc.start && C.doc.start !== 'blank' ? C.doc.start : 'A'; C.picker = true; C.pickSeen = false; C.msheet = null; };
  A.ctClose = () => { if (C.dlg) { C.dlg = null; C.spec = false; } else if (C.msheet) { C.msheet = null; C.spec = false; } };
  A.ctBg = () => { if (dragged()) return false; if (!C.sel && !C.open) return false; C.sel = null; C.open = null; };
  // 点模块（左栏行 / 画布）：选中并在左栏展开选布局；再点同一行收起
  A.ctSel = (id, el) => {
    if (dragged() || C.stage !== 'edit') return false;
    const fromRow = !!(el && el.closest && el.closest('.ct-row'));
    C.open = fromRow && C.sel === id && C.open === id ? null : id;
    C.sel = id;
    C.scrollSel = fromRow ? null : 'list';
  };
  // 画布工具条「换布局」：电脑 = 展开左栏那一行；手机 = 打开「模块」抽屉并展开那一行
  A.ctLayout = () => { const b = selB(); if (!b) return false; C.open = b.id; C.scrollSel = 'list'; if (mob()) C.msheet = 'lib'; };
  const openB = () => findB(C.open) || selB();
  A.ctOpt = (o) => { const b = openB(); if (!b || b.o === o) return false; commit(() => { b.o = o; Object.assign(b.p, OPT_P[o] || {}); }); C.sel = b.id; mpHl(b.id); };
  // 游戏分区卡片样式：换了样式后原布局不在可选范围 → 换成该样式第一个布局并提示
  A.ctCard = (x) => {
    const b = openB(); if (!b || b.m !== 'zone' || !CARD_OPTS[x] || cardOf(b) === x) return false;
    const keep = CARD_OPTS[x].includes(b.o), o = keep ? b.o : CARD_OPTS[x][0];
    commit(() => { b.p.card = x; if (!keep) { b.o = o; Object.assign(b.p, OPT_P[o] || {}); } });
    C.sel = b.id; if (!keep) mpHl(b.id);
    if (!keep) window.toast(t('ct/card-swap', { s: cardName(x), o: optName(o) }), { info: true });
  };
  A.ctParam = (arg) => { const b = selB(); if (!b) return false; const [k, v] = arg.split('|'); const val = k === 'cols' || k === 'rows' ? +v : v; if (b.p[k] === val) return false; commit(() => { b.p[k] = val; }); };
  A.ctGlob = (arg) => {
    const [k, v] = arg.split('|'); if (C.doc.glob[k] === v) return false;
    commit(() => { C.doc.glob[k] = v; C.doc.blocks.forEach((b) => { if (k !== 'h' || b.m === 'zone') b.p[k] = v; }); });
  };
  A.ctEye = (id) => { const b = findB(id); if (!b || (MODS[b.m].fixed && b.m !== 'float')) return false; commit(() => { b.hid = !b.hid; }); if (b.hid && C.sel === id) { C.sel = null; C.open = null; } };
  const move = (d) => { const b = selB(); const L = C.doc.blocks, i = L.indexOf(b), j = i + d; if (i < 0 || j < 0 || j >= L.length) return false; commit(() => { L.splice(i, 1); L.splice(j, 0, b); }); mpHl(b.id); };
  A.ctUp = () => move(-1);
  A.ctDown = () => move(1);
  A.ctDup = () => { const b = selB(); const L = C.doc.blocks, i = L.indexOf(b); if (i < 0) return false; if (atLim(b.m)) { limToast(b.m); return false; } const c = JSON.parse(JSON.stringify(b)); c.id = nid(); commit(() => { L.splice(i + 1, 0, c); }); C.sel = c.id; C.open = null; mpHl(c.id); window.toast(t('ct/dup-toast', { m: modName(b.m) })); };
  // 提示上的「撤销」只撤它自己那一步：之后又撤销 / 重做 / 改了别的（hv 变了），这条直接收掉，不会多撤一步（同编辑器 gcAutoCheck，11-28 回归）；
  // 离开 #/custom 或不在排版画布（生成中 / 成品页）时先收起、点不到（hold），回来时还没到时间就再出
  const undoT = new Map(); // 提示 id → 发出时的 hv
  const undoOpt = (ms) => {
    const v = hv;
    return { ms, actionLabel: t('ed/undo'), hold: () => S.route !== 'custom' || C.stage !== 'edit' || hv !== v, action: () => { if (hv !== v) return; A.ctUndo(); window.render(); } };
  };
  const undoToast = (msg, ms) => { undoT.set(window.toast(msg, undoOpt(ms)), hv); };
  window.AFTER_RENDER.push(() => { undoT.forEach((v, id) => { if (!S.toasts.some((q) => q.id === id)) undoT.delete(id); else if (v !== hv) { undoT.delete(id); window.toastDrop(id); } }); });
  A.ctHide = () => { const b = selB(); if (!b || (MODS[b.m].fixed && b.m !== 'float')) return false; commit(() => { b.hid = true; }); C.sel = null; C.open = null; undoToast(t('ct/hid-toast', { m: modName(b.m) })); };
  A.ctDel = () => { const b = selB(); const L = C.doc.blocks, i = L.indexOf(b); if (i < 0) return false; commit(() => { L.splice(i, 1); }); C.sel = null; C.open = null; undoToast(t('ct/del-toast', { m: modName(b.m) })); };
  A.ctUndo = () => { if (!C.past.length || C.stage !== 'edit') return false; C.future.push(JSON.stringify(C.doc)); restore(C.past.pop()); };
  A.ctRedo = () => { if (!C.future.length || C.stage !== 'edit') return false; C.past.push(JSON.stringify(C.doc)); restore(C.future.pop()); };
  function insertAt(m, idx) {
    if (MODS[m].fixed || atLim(m)) { limToast(m); return null; }
    const g = C.doc.glob, o = MODS[m].opts[0];
    const b = mk(m, o, null, g);
    commit(() => { C.doc.blocks.splice(idx, 0, b); });
    C.sel = b.id; C.open = null; C.scrollSel = 'canvas'; mpHl(b.id);
    window.toast(t('ct/added', { m: modName(m) }));
    return b;
  }
  A.ctAdd = (m) => {
    if (dragged() || C.stage !== 'edit') return false;
    if (MODS[m].fixed || atLim(m)) { limToast(m); return false; }
    const L = C.doc.blocks, s = selB();
    let idx = s && L.indexOf(s) >= 0 ? L.indexOf(s) + 1 : L.length;
    if (!(s && L.indexOf(s) >= 0)) { const f = L.findIndex((b) => b.m === 'footer'); if (f >= 0 && m !== 'footer') idx = f; }
    insertAt(m, idx);
    if (mob()) C.msheet = null;
  };
  A.ctZoom = (d) => { const i = ZOOMS.indexOf(C.zoom) + +d; if (i < 0 || i >= ZOOMS.length) return false; C.zoom = ZOOMS[i]; };
  A.ctDevice = (v) => { if (v !== 'pc') return false; const msg = t('level/coming-soon'); S.toasts = S.toasts.filter((x) => x.msg !== msg); window.toast(msg, { info: true }); return false; };
  // 手机底部两个按钮：模块（模块库抽屉）/ AI 生成（风格 + 提示词抽屉）
  A.ctMTool = (k) => {
    if (C.stage !== 'edit') return false;
    if (k === 'ai') { const open = () => { C.msheet = 'ai'; C.spec = false; C.preview = false; }; if (window.requireLogin) { if (!window.requireLogin(open)) return; } else open(); return; }
    C.preview = false; C.spec = false;
    C.msheet = C.msheet === k ? null : k;
  };
  A.ctPreview = () => { C.preview = false; };
  A.ctShowLast = () => { if (!C.last) return false; C.res = C.last; C.stage = 'result'; C.rtab = 'ai'; };

  // ---------- 生成 ----------
  // 结果页「切换风格」：大弹窗，带着这次结果的风格和提示词（Figma N-D4b 66210:47256 / N-M5b 66210:47514）
  const resStyle = (r) => (typeof r.sp === 'string' ? r.sp : stylePart(r.prompt || '')) || defPrompt(okTag(r.tag)); // 结果的风格部分（11-30 v4 前存的是整段 / 只有风格）
  A.ctSwitch = () => {
    if (C.stage === 'gen') return false;
    const r = C.res; if (r) { C.tag = okTag(r.tag); C.prompt = resStyle(r); C.auto = !!C.tag && C.prompt === defPrompt(C.tag); }
    C.dlg = 'cmp'; C.spec = false; C.picker = false; C.msheet = null; C.preview = false;
  };
  // 点标签：填入该标签当前语言的默认提示词并选中；之前改过的文字被换掉时给提示，可撤销（回到之前的标签 + 文字）。
  // 再点已选标签 = 取消选中，文字保留（之后按提示词、用版式原稿配色生成）；双击（第二下 detail > 1，或选中后 500ms 内）不算再点，免得选了又取消
  // 换标签的「撤销」只属于这个弹窗：弹窗关着（扣点确认、生成中、关掉了）先收起、点不到（hold），确认生成后直接收掉
  let tagAt = 0, swapT = null;
  const dropSwap = () => { if (swapT) window.toastDrop(swapT); swapT = null; };
  A.ctTag = (k, el, e) => {
    if (!TAGS[k]) return false;
    closePk();
    syncAuto();
    if (C.tag === k) { if ((e && e.detail > 1) || Date.now() - tagAt < 500) return false; C.tag = null; C.auto = false; return; }
    const prev = { tag: C.tag, prompt: C.prompt, auto: C.auto }, swap = edited();
    C.tag = k; C.prompt = defPrompt(k); C.auto = true; tagAt = Date.now();
    if (!swap) return;
    dropSwap(); // 同一时间只留最近一次换标签的撤销
    swapT = window.toast(t('ct/tag-swapped', { s: tagName(k) }), { ms: 5000, hold: () => S.route !== 'custom' || C.stage === 'gen' || C.stage === 'result' && C.dlg !== 'cmp', action: () => { swapT = null; Object.assign(C, prev); syncAuto(); if (S.route === 'custom') window.render(); }, actionLabel: t('ed/undo') });
  };
  // ---------- 12-01 V5 色值列表 / 取色器 ----------
  const closePk = () => { C.cpk = null; C.pkv = null; C.pkMenu = false; };
  // 配色卡下拉箭头：不是当前风格 → 先选中（同点卡片，但不会触发「再点取消」）再展开；是当前风格 → 展开 / 收起
  A.ctColList = (k, el, e) => {
    if (!TAGS[k]) return false;
    closePk();
    if (C.tag !== k) { A.ctTag(k, el, e); C.colOpen = true; } else C.colOpen = !C.colOpen;
  };
  // 点行（色点 / 名称）：开 / 关该行取色器（未应用的值丢掉）
  A.ctColPick = (k) => { if (!CKEYS.includes(k) || !PAL[C.tag]) return false; if (C.cpk === k) { closePk(); return; } pkOpen(k); };
  let pkScroll = false; // 刚打开：把该行（行内取色器则连取色器）滚进可视范围（右栏底部被生成按钮区挡住时）
  function pkOpen(k) { C.cpk = k; C.pkv = colOf(C.tag, k); C.pkMenu = false; pk = hex2hsv(C.pkv); pkScroll = true; }
  A.ctColReset = () => { if (!colEdited(C.tag)) return false; delete C.cols[C.tag]; if (C.cpk) pkOpen(C.cpk); };
  // 取色器：标题 Key 下拉 / 切换 Key / 推荐色 / 复制 / 取消 / 应用
  A.ctPkMenu = () => { if (!C.cpk) return false; C.pkMenu = !C.pkMenu; };
  A.ctPkKey = (k) => { if (!CKEYS.includes(k) || !PAL[C.tag]) return false; pkOpen(k); };
  A.ctPkSet = (c) => { const h = normHex(c); if (!h || !C.cpk) return false; C.pkv = h; pk = hex2hsv(h); pkPatch(); return false; };
  A.ctPkCancel = () => { closePk(); };
  A.ctPkApply = () => { if (!C.cpk || !PAL[C.tag]) return false; setCol(C.tag, C.cpk, C.pkv || colOf(C.tag, C.cpk)); closePk(); };
  A.ctPkCopy = (a, el) => {
    const hex = C.pkv; if (!hex) return false;
    const ok = () => { if (el) { el.classList.add('is-copied'); setTimeout(() => el.classList.remove('is-copied'), 1500); } window.toast(t('ed/hex-copied', { hex })); };
    const fb = () => { let done = false; try { const x = document.createElement('textarea'); x.value = hex; x.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(x); x.select(); done = document.execCommand('copy'); x.remove(); } catch (er) { done = false; } if (done) ok(); else window.toast(t('ed/hex-copy-fail'), { info: true }); };
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) navigator.clipboard.writeText(hex).then(ok, fb); else fb();
    return false;
  };
  // 取色器打补丁（拖动 / 输入 / 推荐色）：只更新取色器里的预览，不改色值、不整页重渲染
  function pkPatch() {
    const box = document.querySelector('[data-ct-cpk]'); if (!box || !C.cpk) return;
    const v = C.pkv, sv = box.querySelector('[data-ct-sv]'), sd = sv.querySelector('.pk-dot'), hd = box.querySelector('[data-ct-hue] .pk-dot'), nw = box.querySelector('[data-ct-pknew]');
    sv.style.background = `hsl(${pk.h},100%,50%)`; sd.style.left = pk.s * 100 + '%'; sd.style.top = (1 - pk.v) * 100 + '%'; sd.style.background = v;
    hd.style.left = (pk.h / 360) * 100 + '%'; hd.style.background = `hsl(${pk.h},100%,50%)`;
    nw.style.background = v; nw.style.color = inkOn(v);
    box.querySelector('[data-ct-pksw]').style.background = v;
    const inp = box.querySelector('[data-input="ctPkHex"]'); if (inp !== document.activeElement) { inp.value = v; inp.classList.remove('is-err'); }
    box.querySelectorAll('.pk-sug button').forEach((b) => { const on = b.dataset.arg.toUpperCase() === v; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
    const cp = box.querySelector('.pk-copy'); if (cp) { const tt = t('ed/hex-copy', { hex: v }); cp.title = tt; cp.setAttribute('aria-label', tt); }
  }
  // 改色值不整页重渲染：只更新色点、色值框（正在输入的那个不动）、自定义风格卡、恢复默认、右栏整段
  function colPatch() {
    const tg = C.tag; if (!PAL[tg]) return;
    const ae = document.activeElement;
    CKEYS.forEach((k) => {
      const v = colOf(tg, k), row = document.querySelector(`[data-ct-col="${k}"]`); if (!row) return;
      const sw = row.querySelector('.ct-csw'); if (sw) sw.style.background = v;
      row.querySelectorAll('[data-ct-hex]').forEach((inp) => { if (inp !== ae) { inp.value = v; inp.classList.remove('is-err'); } });
    });
    if (tg === 'custom') document.querySelectorAll('[data-ct-cpv] i').forEach((n, i) => { n.style.background = colOf('custom', ['primary', 'lead', 'accent_3'][i]); });
    const r = document.querySelector('[data-ct-colreset]'); if (r) r.hidden = !colEdited(tg);
    syncFull();
  }
  // 行内色值框输入：合法（#RGB / #RRGGBB，可不带 #）立即生效；不合法标红不保存，离开输入框恢复成当前色值
  //   正在取这一行的颜色时，取色器的「当前」「新颜色」一起换成输入的值
  function hexIn(k, v, el) {
    const h = normHex(v);
    el.classList.toggle('is-err', !h && v.trim() !== '');
    el.title = h || v.trim() === '' ? '' : t('ct/col-bad');
    if (!h || !PAL[C.tag]) return false;
    setCol(C.tag, k, h);
    colPatch();
    if (C.cpk === k) { C.pkv = h; pk = hex2hsv(h); const cur = document.querySelector('[data-ct-cpk] .pk-cmp > div'); if (cur) { cur.style.background = h; cur.style.color = inkOn(h); } pkPatch(); }
    return false;
  }
  CKEYS.forEach((k) => { I['ctHex_' + k] = (v, el) => hexIn(k, v, el); });
  // 取色器里的 HEX 框：合法值只更新新颜色（C.pkv）
  I.ctPkHex = (v, el) => {
    const h = normHex(v);
    el.classList.toggle('is-err', !h && v.trim() !== '');
    if (h && C.cpk) { C.pkv = h; pk = hex2hsv(h); pkPatch(); }
    return false;
  };
  document.addEventListener('focusout', (e) => {
    const el = e.target; if (S.route !== 'custom' || !el || !el.dataset || !PAL[C.tag]) return;
    if (el.dataset.input === 'ctPkHex') { if (C.pkv && el.value !== C.pkv) { el.value = C.pkv; el.classList.remove('is-err'); } return; }
    if (!el.dataset.ctHex) return;
    const v = colOf(C.tag, el.dataset.ctHex);
    if (normHex(el.value) === v && el.value !== v) el.value = v; // 补全 #、大写
    if (!normHex(el.value)) { el.value = v; el.classList.remove('is-err'); el.title = ''; }
  });
  // 取色器拖动：方块（饱和度 × 亮度）/ 色相条；只改 C.pkv 并打补丁
  document.addEventListener('pointerdown', (e) => {
    const sv = e.target.closest && e.target.closest('[data-ct-sv]'), hue = !sv && e.target.closest && e.target.closest('[data-ct-hue]');
    if (!sv && !hue || !C.cpk || !PAL[C.tag]) return;
    e.preventDefault();
    const el = sv || hue;
    const at = (ev) => {
      const r = el.getBoundingClientRect(), x = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), y = Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height));
      if (sv) { pk.s = x; pk.v = 1 - y; } else pk.h = Math.round(x * 360) % 360;
      C.pkv = hsv2hex(pk); pkPatch();
    };
    at(e);
    const up = () => { document.removeEventListener('pointermove', at); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); };
    document.addEventListener('pointermove', at); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  });
  // 点取色器 / 当前行以外的地方：收起取色器（不保存）；取色器里点 Key 下拉以外：收起下拉
  document.addEventListener('click', (e) => {
    if (S.route !== 'custom' || !C.cpk || !e.target.closest) return;
    const inPk = e.target.closest('[data-ct-cpk]');
    // 点到的动作返回 false（不重渲染）时也要收起：等动作跑完再看一眼
    const later = (stale) => setTimeout(() => { if (S.route === 'custom' && stale()) window.render(); });
    if (inPk) { if (C.pkMenu && !e.target.closest('.keymenu') && !e.target.closest('[data-act="ctPkMenu"]')) { C.pkMenu = false; later(() => !C.pkMenu && document.querySelector('[data-ct-cpk] .keymenu')); } return; }
    if (e.target.closest('.ct-colrow.is-on') || e.target.closest('.ct-crow')) return;
    closePk();
    if (e.target.closest('.ct-chex')) { // 点别的行的色值框：不重渲染（免得丢焦点），直接拿掉取色器
      document.querySelectorAll('[data-ct-pkf], [data-ct-cpk]').forEach((n) => n.remove());
      document.querySelectorAll('.ct-colrow.is-on').forEach((n) => { n.classList.remove('is-on'); const b = n.querySelector('.ct-crow'); if (b) b.setAttribute('aria-expanded', 'false'); });
      return;
    }
    later(() => !C.cpk && document.querySelector('[data-ct-cpk]'));
  }, true);
  // 电脑右栏：取色器 fixed 浮在右栏左侧，右边离右栏左边线 12，顶边对齐当前行，超出视口上下夹住；右栏滚动 / 窗口变化时重算
  function placePk() {
    const f = document.querySelector('[data-ct-pkf]'); if (!f) return;
    const pane = document.querySelector('.ct-right'), row = document.querySelector('.ct-right .ct-colrow.is-on'); if (!pane || !row) return;
    const pr = pane.getBoundingClientRect(), rr = row.getBoundingClientRect(), H = f.offsetHeight, W = f.offsetWidth;
    f.style.left = Math.max(8, pr.left - 12 - W) + 'px';
    f.style.top = Math.max(8, Math.min(rr.top, window.innerHeight - H - 8)) + 'px';
  }
  window.AFTER_RENDER.push(() => {
    if (S.route !== 'custom') return;
    if (pkScroll) { pkScroll = false; const n = document.querySelector('[data-ct-cpk].in-panel') || document.querySelector('.ct-colrow.is-on'); if (n && n.scrollIntoView) n.scrollIntoView({ block: 'nearest' }); }
    placePk();
  });
  document.addEventListener('scroll', (e) => { if (C.cpk && e.target && e.target.closest && e.target.closest('.ct-right')) placePk(); }, true);
  window.addEventListener('resize', () => { if (C.cpk) placePk(); });
  A.ctRestore = () => { if (!C.tag) return false; C.prompt = defPrompt(C.tag); C.auto = true; };
  // ---------- 12-01：生图模型下拉 / 11-30 v3：参考图生成提示词 ----------
  A.ctModel = (m) => { if (m !== 'gpt' && m !== 'gemini') return false; C.model = m; C.mmenu = false; }; // C.model 渲染后自动存本机
  A.ctModelMenu = () => { C.mmenu = !C.mmenu; };
  // 点模型菜单外面：收起；Esc 先关模型菜单（单独监听，比下面的 Esc 链先注册，关掉就不再往下关别的）
  document.addEventListener('click', (e) => {
    if (S.route !== 'custom' || !C.mmenu || !e.target.closest || e.target.closest('.ct-mdl')) return;
    C.mmenu = false; if (!e.target.closest('[data-act]')) window.render();
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || S.route !== 'custom' || !C.mmenu) return;
    e.stopImmediatePropagation(); C.mmenu = false; window.render();
  });
  // 菜单往上弹：滚动的右栏 / 抽屉里如果上边被挡住，把菜单滚进可见区
  window.AFTER_RENDER.push(() => { if (S.route !== 'custom' || !C.mmenu) return; const m = document.querySelector('.ct-mmenu'); if (m) m.scrollIntoView({ block: 'nearest' }); });
  // 参考图：原型或设计好的效果图都可以；缩成 240 宽 JPEG 存在内存里（不进 localStorage）
  A.ctRefPick = () => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      if (!/^image\//.test(f.type)) { window.toast(t('ct/ref-bad'), { info: true }); return; }
      const rd = new FileReader();
      rd.onload = () => { const im = new Image(); im.onload = () => { const w = 240, h = Math.round(im.height * w / im.width); const cv = document.createElement('canvas'); cv.width = w; cv.height = Math.max(1, h); cv.getContext('2d').drawImage(im, 0, 0, w, h); let src; try { src = cv.toDataURL('image/jpeg', 0.82); } catch (e) { src = rd.result; } C.ref = { src, st: 'up' }; window.render(); }; im.onerror = () => window.toast(t('ct/ref-bad'), { info: true }); im.src = rd.result; };
      rd.readAsDataURL(f);
    };
    inp.click(); return false;
  };
  A.ctRefDel = () => { if (!C.ref) return false; clearTimeout(refT); C.ref = null; };
  let refT = 0;
  const refPrompt = () => {
    // 11-30 Waydon：参考图只取整体风格和整体视觉，不动排好的模块 / 画布 / 卡片规格（那些段由 joinPrompt 照旧按左栏生成）
    return [t('ct/ref-p-style'), t('ct/ref-p-tail')].join('\n\n').slice(0, PMAX);
  };
  A.ctRefGen = () => {
    const r = C.ref; if (!r || r.st === 'read') return false;
    if (window.requireLogin && !(S.auth && S.auth.in)) { window.requireLogin(() => A.ctRefGen()); return; }
    const back = { dlg: C.dlg, ms: C.msheet };
    window.costConfirm({ title: t('ct/ref-cc-title'), body: t('ct/ref-cc-body', { n: modCount(C.doc) }), cost: REF_COST, okLabel: t('ct/ref-cc-ok'), ct: true,
      onCancel: () => { C.dlg = back.dlg; C.msheet = back.ms; },
      onOk: () => {
        C.msheet = back.ms; if (!C.ref) return;
        window.spend(REF_COST, 'ctref', {});
        C.ref.st = 'read';
        clearTimeout(refT);
        refT = setTimeout(() => {
          if (!C.ref || C.ref.st !== 'read') return;
          const prev = { tag: C.tag, prompt: C.prompt, auto: C.auto };
          C.prompt = refPrompt(); C.auto = false; C.ref.st = 'done';
          if (S.route === 'custom') window.render();
          window.toast(t('ct/ref-undo'), { ms: 5000, action: () => { Object.assign(C, prev); if (C.ref) C.ref.st = 'up'; if (S.route === 'custom') window.render(); }, actionLabel: t('ed/undo') });
        }, 1800);
      } });
  };
  document.addEventListener('pointerdown', (e) => {
    const g = e.target.closest && e.target.closest('[data-ct-rsz]'); if (!g) return;
    const side = g.dataset.ctRsz, pane = document.querySelector(side === 'l' ? '.ct-left' : '.ct-right'); if (!pane) return;
    e.preventDefault();
    const x0 = e.clientX, w0 = pane.getBoundingClientRect().width, [mn, mx] = RSZ[side]; let w = w0;
    document.body.classList.add('ct-resizing-w'); g.classList.add('is-on');
    const mv = (ev) => { const dx = ev.clientX - x0; w = Math.round(Math.max(mn, Math.min(mx, w0 + (side === 'l' ? dx : -dx)))); pane.style.width = w + 'px'; g.dataset.w = w; };
    const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); document.body.classList.remove('ct-resizing-w'); g.classList.remove('is-on'); C[side + 'w'] = w; LS.set('ct.w', { lw: C.lw, rw: C.rw }); window.render(); };
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  });
  document.addEventListener('dblclick', (e) => { const g = e.target.closest && e.target.closest('[data-ct-rsz]'); if (!g) return; C[g.dataset.ctRsz + 'w'] = 0; LS.set('ct.w', { lw: C.lw, rw: C.rw }); window.render(); });
  // 右栏整段框：【模块提示词】之前 = 风格提示词；之后每行按「模块 · 布局：」对回画布上的模块（改了就记成那个模块的提示词），
  // 删掉 / 改乱的行不影响模块；离开输入框时整段按画布重新汇总
  I.ctPrompt = (v, el, e) => {
    const comp = !!(e && e.isComposing); // 输入法拼写中：不截字，拼写结束（compositionend）再处理
    let sty = stylePart(v);
    // 自动补在最前面的 9:16 介绍句（ct/intro）不存进风格提示词，除非原来的风格提示词自己就带
    const it = t('ct/intro'); if (sty.startsWith(it) && !C.prompt.startsWith(it)) sty = sty.slice(it.length).replace(/^\s+/, '');
    if (!comp && sty.length > PMAX) sty = sty.slice(0, PMAX);
    const d = ctxDoc();
    if (d) {
      const lines = v.split('\n');
      mpTitles(d).forEach(({ b, title }) => {
        const k = lines.indexOf(title); if (k < 0) return;
        const seg = []; for (let j = k + 1; j < lines.length && lines[j].trim() !== '' && !isHead(lines[j]); j++) if (!isCardLn(lines[j])) seg.push(lines[j]);
        const body = seg.join('\n').slice(0, MPMAX); if (body === mpBody(b)) return;
        const full = mpSplit(mpOf(b), b.m)[0] + body;
        if (full === mpDef(b.o)) delete b.pr; else b.pr = full;
      });
    }
    C.prompt = sty; C.auto = !!C.tag && sty === defPrompt(C.tag);
    cmpSync();
    return false;
  };
  // 复制整段提示词（Figma AIF/PromptFooter「复制」）：剪贴板不可用时退回 execCommand，再不行就选中文字让业主自己复制
  // 蓝色复制按钮（Figma AIF/CopyBtn 66273:8156）：提示词框右上角 / 左栏模块提示词框标题行右侧
  function copyBtn(act, cls = '') { return `<button class="ct-copy ${cls}" data-act="${act}" title="${esc(t('ct/copy'))}">${ic('copy', 'ic-16')}<span>${esc(t('ct/copy'))}</span></button>`; }
  A.ctCopyMp = () => { const b = openB(); return b ? copyText(mpOf(b), document.getElementById('ct-mp'), 'ct/copied-mp') : false; };
  A.ctCopy = () => { const ta = document.getElementById('ct-prompt'); return copyText(ta ? ta.value : fullPrompt(), ta, 'ct/copied'); };
  function copyText(tx, ta, msg) {
    const ok = () => window.toast(t(msg));
    const fallback = () => {
      let done = false;
      try { const x = document.createElement('textarea'); x.value = tx; x.setAttribute('readonly', ''); x.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(x); x.select(); done = document.execCommand('copy'); x.remove(); } catch (e) { done = false; }
      if (done) { ok(); return; }
      window.toast(t('ct/copy-fail'), { info: true }); if (ta) { ta.focus(); ta.select(); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) navigator.clipboard.writeText(tx).then(ok, fallback); else fallback();
    return false;
  };
  document.addEventListener('focusout', (e) => { const el = e.target; if (S.route !== 'custom' || !el) return; if (el.id === 'ct-prompt' && el.value !== fullPrompt()) { el.value = fullPrompt(); hlSync(); } if (el.id === 'ct-mp') mpEditId = null; });
  // 左栏模块提示词：打字不整页重渲染，只同步右栏整段 + 高亮刚改的那行；每次聚焦后第一下记一步撤销
  let mpEditId = null;
  I.ctModPr = (v, el) => {
    const b = openB(); if (!b) return false;
    if (mpEditId !== b.id) { commit(() => {}); mpEditId = b.id; const u = document.querySelector('[data-act="ctUndo"]'); if (u) u.disabled = false; }
    const s = v.slice(0, MPMAX);
    if (s === mpDef(b.o)) delete b.pr; else b.pr = s;
    const r = document.querySelector('[data-ct-mpreset]'); if (r) r.hidden = typeof b.pr !== 'string';
    mpHl(b.id); syncFull();
    return false;
  };
  A.ctModPrReset = () => { const b = openB(); if (!b || typeof b.pr !== 'string') return false; commit(() => { delete b.pr; }); mpHl(b.id); };
  // 右栏整段框跟着刷新（右栏输入框正在打字时不动它）
  function syncFull() {
    const ta = document.getElementById('ct-prompt');
    if (ta && document.activeElement !== ta) { const v = fullPrompt(); if (ta.value !== v) ta.value = v; }
    cmpSync(); hlSync();
  }
  // 刚改的那行短暂高亮（约 2 秒）：textarea 下面垫一层同排版的镜像，只给那行加底色
  let hl = null, hlT = 0;
  function mpHl(id) { hl = { id, scroll: true }; clearTimeout(hlT); hlT = setTimeout(() => { hl = null; hlSync(); }, 2000); }
  function hlSync() {
    const ta = document.getElementById('ct-prompt'), mr = document.querySelector('[data-ct-hl]');
    if (!ta || !mr) return;
    // 高亮：刚改的那段（约 2 秒）；平时 = 左栏 / 画布当前选中的模块那段（Figma 选中模块段淡蓝底）
    const d = ctxDoc(), id = hl ? hl.id : C.stage === 'edit' && (C.open || C.sel), e = id && d && mpTitles(d).find((x) => x.b.id === id);
    const v = ta.value, line = e ? e.title + '\n' + mpBodyFull(e.b) : '', i = line ? v.indexOf(line) : -1;
    mr.style.width = ta.clientWidth + 'px';
    if (i < 0) { mr.textContent = ''; return; }
    mr.innerHTML = esc(v.slice(0, i)) + '<mark>' + esc(line) + '</mark>' + esc(v.slice(i + line.length)) + '\n';
    const mk = mr.querySelector('mark');
    if (hl && hl.scroll && mk) { hl.scroll = false; const top = mk.offsetTop, bot = top + mk.offsetHeight; if (top < ta.scrollTop || bot > ta.scrollTop + ta.clientHeight) ta.scrollTop = Math.max(0, top - ta.clientHeight / 3); }
    mr.scrollTop = ta.scrollTop;
  }
  document.addEventListener('scroll', (e) => { if (e.target && e.target.id === 'ct-prompt') { const mr = document.querySelector('[data-ct-hl]'); if (mr) mr.scrollTop = e.target.scrollTop; } }, true);
  window.AFTER_RENDER.push(() => { if (S.route === 'custom') hlSync(); });
  document.addEventListener('compositionend', (e) => { const el = e.target; if (el && el.id === 'ct-prompt') I.ctPrompt(el.value, el, null); });
  A.ctSpec = () => { C.spec = !C.spec; if (C.spec && !mob()) requestAnimationFrame(() => { const el = document.querySelector('.ct-spec-pop'); if (el) el.scrollIntoView({ block: 'nearest' }); }); }; // 电脑弹层变高（12-01）：打开后把右栏滚到弹层完整可见
  A.ctSpecClose = () => { C.spec = false; };
  // 生成：右栏 / 手机 AI 抽屉 / 切换风格弹窗 / 结果页「重新生成」都走这里 → 扣点确认 → 生成中
  A.ctGenGo = () => {
    syncAuto();
    if (!canGo()) return false;
    if (window.requireLogin && !(S.auth && S.auth.in)) { window.requireLogin(() => A.ctGenGo()); return; }
    const doc = C.stage === 'result' && C.res && C.res.doc ? C.res.doc : C.doc; // 结果页重新生成：用那次的排版
    const req = buildReq(doc);
    const back = { dlg: C.dlg, ms: C.msheet };
    C.dlg = null; C.spec = false; C.msheet = null;
    // ct: true → 本页的 Esc / 点空白也按「取消」处理：回到原来的弹窗 / 抽屉，风格和提示词不变
    window.costConfirm({ title: t('ct/cc-title'), body: t('ct/cc-desc-prompt'), cost: COST, okLabel: t('ct/cc-ok'), ct: true, onOk: () => startGen(req, doc), onCancel: () => { C.dlg = back.dlg; C.msheet = back.ms; } });
  };
  // 结果页「重新生成 · 50 点」：用这次的风格和提示词直接再来一次
  A.ctRegenGo = () => { const r = C.res; if (r) { C.tag = okTag(r.tag); C.prompt = resStyle(r); C.auto = !!C.tag && C.prompt === defPrompt(C.tag); } A.ctGenGo(); };
  // 下载 Figma 源文件（演示：只提示已开始下载；正式版由网关返回 .fig 链接，见 docs/spec-pack/request-example.md）
  A.ctDl = () => { const r = C.res; if (!r) return false; window.toast(t('ct/dl-toast', { f: t('ct/file-name', { s: tagName(r.tag) }) })); return false; };
  // ---------- 生成请求（docs/spec-pack/request-example.md：前端 → 平台 POST /api/ai/page-jobs；规范包永远附带）----------
  // 演示版不发出去：挂在生成 / 结果状态（C.gen.req / C.res.req）和 window.CT.lastRequest 上，给网关开发对照
  let lastReq = null;
  function buildReq(d = C.doc) {
    const sp = window.CT_SPEC || {}, vis = d.blocks.filter((b) => !b.hid), src = sp.source || {};
    const prm = (b) => { const o = {}; paramKeys(b).forEach((k) => { o[k] = b.p[k]; }); if (b.m === 'zone') o.card = cardOf(b); return o; };
    const has = (m) => vis.some((b) => b.m === m);
    const set = (id) => (sp.iconSets || []).find((x) => x.id === id);
    const icon = (id, names, more) => { const x = set(id); return x ? Object.assign({ set: id, width: x.width, height: x.height, format: 'png', names: names || x.names }, more) : null; };
    const bn = ((sp.banners && sp.banners.sizes) || []).find((x) => x.id === 'general') || { width: 1020, height: 300 };
    const blank = C.prompt.trim() === '', sty = blank ? defPrompt(C.tag) : C.prompt.slice(0, PMAX);
    return {
      projectId: null, // 原型没有后端项目；正式版填当前项目 id
      idempotencyKey: 'ct-page-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), // 防重复点击，同 key 只扣一次
      kind: 'page', locale: S.lang,
      imageModel: C.model, // 12-01 生图模型 'gpt'（GPT Image）| 'gemini'（Nano Banana Pro）
      layout: {
        platform: 'h5', starter: d.start || 'blank',
        fixed: { topbar: d.fixed.topbar.o, bottomnav: d.fixed.bottomnav.o, float: d.fixed.float.hid ? null : d.fixed.float.o },
        blocks: vis.map((b) => ({ id: b.id, module: b.m, option: b.o, params: prm(b) })),
        hidden: d.blocks.filter((b) => b.hid).map((b) => b.id),
        sequence: sig(d), // 结果匹配用的布局选项序列
      },
      styleTag: C.tag, stylePromptVersion: PROMPT_VER, promptEdited: !blank && C.prompt !== defPrompt(C.tag),
      // 整段 = 风格提示词 + 【模块提示词】（11-30 v4）；标签选中、风格文字清空（或只有空格）→ 风格部分用标签默认
      stylePrompt: sty,
      prompt: joinPrompt(sty, d).slice(0, PMAX), // 含【模块提示词】和【色值】
      colors: PAL[C.tag] ? colsOf(C.tag) : null, colorsEdited: PAL[C.tag] ? colEdited(C.tag) : false,
      modulePrompts: mpBlocks(d).map((b) => ({ id: b.id, module: b.m, option: b.o, prompt: mpOf(b), edited: typeof b.pr === 'string' })),
      specPack: { version: sp.version, source: 'figma:' + src.figmaFile + '/' + src.node, inline: sp },
      outputs: { // 由排版 + 规范包算出来，业主不选
        theme: { keys: ['primary', 'lead', 'neutral_1', 'neutral_2', 'border', 'bg_1', 'home_bg', 'bg_2', 'accent_1', 'accent_2', 'accent_3', 'text_primary'], max: 12 }, // 12-01 加 home_bg（首页背景色，默认 = bg_1）
        banners: has('banner') ? [{ slot: 'banner:general', width: bn.width, height: bn.height, format: 'png', count: 3 }] : [],
        // 12-01 中部导航 39 个（消息类 4 + 功能 35）、底部导航 21 个 × 两态，全部必须
        icons: [has('gamemenu') && icon('gameType'), has('account') && icon('midNav.message'), has('account') && icon('midNav.feature'), icon('bottomNav', null, { states: ['default', 'active'] })].filter(Boolean),
        logo: false, gameCards: false,
      },
      cost: COST,
    };
  }
  let genTok = 0, genTimer = null;
  function startGen(req, src) {
    const tag = req.styleTag;
    window.spend(COST, 'customtpl', { style: { k: 'ct/tag-' + (tag || 'none') } });
    const lid = S.ledger[0] && S.ledger[0].kind === 'customtpl' ? S.ledger[0].id : null;
    const tok = ++genTok, doc = JSON.parse(JSON.stringify(src || C.doc));
    lastReq = req; dropSwap();
    C.stage = 'gen'; C.sel = null; C.open = null; C.msheet = null; C.preview = false; C.dlg = null; C.spec = false;
    // 有标签用标签对应的配色版本；没标签用匹配到的版式自己的原稿配色
    const pick = () => { const mr = match(doc, tag ? TAGS[tag] : null); return { mr, cs: tag ? TAGS[tag] : STYLE_OF[mr.x] }; };
    C.gen = { t0: Date.now(), p: 0, tag, cs: pick().cs, lid, tok, doc, req };
    const tick = () => {
      if (tok !== genTok || C.stage !== 'gen') return;
      C.gen.p = Math.min(1, (Date.now() - C.gen.t0) / GEN_MS);
      if (C.gen.p >= 1) {
        const { mr, cs } = pick();
        const r = { x: mr.x, pct: mr.pct, tag, cs, cols: req.colors || null, prompt: req.prompt, sp: req.stylePrompt, cost: COST, sec: Math.max(1, Math.round((Date.now() - C.gen.t0) / 1000)), doc, at: Date.now() };
        C.res = Object.assign({ req }, r);
        C.last = r; // 存本地的不带请求（规范包全文），请求看 CT.lastRequest
        C.gen = null; C.stage = 'result'; C.rtab = 'ai';
        if (S.route === 'custom') { window.render(); const sc = document.querySelector('.ct-res-body'); if (sc) sc.scrollTop = 0; }
        else window.toast(t('ct/done-away'), { action: () => { window.go('custom'); }, actionLabel: t('ct/view'), ms: 5000 });
        return;
      }
      if (S.route === 'custom') window.render();
      genTimer = setTimeout(tick, 120);
    };
    genTimer = setTimeout(tick, 60);
  }
  A.ctGenCancel = () => {
    if (C.stage !== 'gen' || !C.gen) return false;
    genTok++; clearTimeout(genTimer);
    // 未完成不扣点：退回刚才扣的点数并去掉那条流水
    S.credits += COST; S.monthUsed = Math.max(0, S.monthUsed - COST); S.monthRuns = Math.max(0, S.monthRuns - 1);
    if (C.gen.lid) S.ledger = S.ledger.filter((l) => l.id !== C.gen.lid);
    if (window.persistCore) window.persistCore();
    C.gen = null; C.stage = 'edit';
    window.toast(t('ct/gen-cancelled'), { info: true });
  };
  A.ctResBack = () => { C.stage = 'edit'; C.sel = null; C.open = null; C.dlg = null; };
  A.ctRTab = (v) => { C.rtab = v; };
  A.ctAdopt = () => {
    if (editLocked()) { const m = t('level/coming-soon'); S.toasts = S.toasts.filter((x) => x.msg !== m); window.toast(m, { info: true }); return false; }
    const r = C.res; if (!r) return false;
    const cs = r.cs || STYLE_OF[r.x], pal = { green: 'green', gold: 'gold', night: 'green', blue: 'blue', classic: 'blue' }[cs];
    const classic = r.tag === 'classic' || r.tag === 'custom'; // 经典蓝白 = 综合版1 真实模板，直接用编辑器里的「综合版1」（不挂成品切片）
    const base = t('ct/proj-name', { x: r.x });
    const P = Array.isArray(window.PROJECTS) ? window.PROJECTS : [];
    let name = base, i = 2;
    while (P.some((p) => p.name === name)) name = `${base} (${i++})`;
    const go = () => {
      if (Array.isArray(window.PROJECTS)) window.PROJECTS.unshift({ name, st: 'designing', time: 'time/just', tone: pal, template: 'classic-blue' });
      C.stage = 'edit'; C.dlg = null;
      try { ['ed.d.', 'ed.st.', 'ed.x.'].forEach((k) => localStorage.removeItem('proto.' + k + name)); } catch (e) { /* 隐私模式 */ }
      window.openEditor(classic ? { name, template: 'classic-blue', palette: pal, status: 'designing' } : { name, template: 'classic-blue', palette: pal, status: 'designing', ct: r.x, cs, tag: r.tag || null });
      // 编辑器先显示约 1.5 秒加载步骤，加载完再提示
      const t0 = Date.now();
      const wait = () => { if (window.E && window.E.loading && Date.now() - t0 < 8000) { setTimeout(wait, 150); return; } window.toast(t('ct/adopted', { s: tagName(r.tag) }), { ms: 5000, action: () => { window.go('custom'); }, actionLabel: t('ct/back-wf') }); };
      setTimeout(wait, 200);
    };
    go();
    return false;
  };

  // Esc：关掉本页弹层（core 的 Esc 只管 S.*）；顺序：规范包 → 生成弹窗 → …
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || S.route !== 'custom' || S.dialog || S.sheet) return;
    if (C.pkMenu && C.cpk) C.pkMenu = false; else if (C.cpk) closePk(); else if (C.spec) C.spec = false; else if (C.picker) C.picker = false; else if (C.dlg) C.dlg = null; else if (C.msheet) C.msheet = null; else if (C.preview) C.preview = false; else if (C.open) C.open = null; else if (C.sel) C.sel = null; else return;
    window.render();
  });

  // 扣点确认（本页发起的）上按 Esc / 点空白 = 点「取消」：回到 AI 一键生成弹窗，标签和提示词不变（core 的 Esc / 点空白只关弹窗，不走 onCancel）
  const ctCost = () => S.route === 'custom' && S.cost && S.cost.ct && (S.dialog === 'cost' || S.sheet === 'cost');
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !ctCost()) return;
    e.stopPropagation(); e.preventDefault();
    A.costCancel(); window.render();
  }, true);
  // 电脑规范包弹层：点弹层外面（含弹窗其他地方）只关弹层，不触发点到的东西（Figma S-D-OV「点空白关闭」）
  document.addEventListener('click', (e) => {
    if (S.route !== 'custom') return;
    if (ctCost() && e.target.matches('.scrim[data-act="closeAll"]')) { e.stopPropagation(); A.costCancel(); window.render(); return; }
    if (!C.spec || mob()) return;
    if (e.target.closest('.ct-spec-pop') || e.target.closest('[data-act="ctSpec"]') || e.target.closest('.toast-wrap')) return; // 提示（换标签的撤销）照常点
    e.stopPropagation(); e.preventDefault(); C.spec = false; window.render();
  }, true);
  window.AFTER_RENDER.push(() => {
    if (S.route !== 'custom') return;
    // 手机：提示（换标签的撤销）放在底部面板上方，不盖住面板（同编辑器 --toast-b）
    // 规范包面板叠在生成面板上、比它高：取最高的那个
    const hs = window.innerWidth < 600 ? [...document.querySelectorAll('.ct-sheet.is-spec, .ct-sheet.is-cmp')].map((n) => n.offsetHeight) : [];
    if (hs.length) document.documentElement.style.setProperty('--toast-b', Math.max.apply(null, hs) + 12 + 'px');
  });
  // ======================================================================
  // 渲染后：工具条定位、页面高度、滚动跟随
  // ======================================================================
  window.AFTER_RENDER.push(() => {
    if (S.route !== 'custom') return;
    const cv = document.querySelector('.ct-canvas');
    const page = cv && cv.querySelector('.wf-page');
    const hEl = document.querySelector('[data-ct-ph]');
    if (hEl && page) { const z = zoomVal(); hEl.textContent = num(Math.round(page.getBoundingClientRect().height / z)); }
    if (!cv) return;
    const cr = cv.getBoundingClientRect();
    const sel = C.sel && cv.querySelector(`.wf-m[data-bid="${C.sel}"]`);
    if (sel && C.scrollSel) {
      const r = sel.getBoundingClientRect();
      if (C.scrollSel === 'top') cv.scrollTop += r.top - cr.top - 56;
      else if (r.top < cr.top + 56 || r.bottom > cr.bottom - 20) cv.scrollTop += r.top - cr.top - Math.max(64, (cr.height - Math.min(r.height, cr.height * 0.6)) / 3);
    }
    if (C.scrollSel === 'list') { const row = document.querySelector('.ct-left .ct-row.is-on'); if (row && row.scrollIntoViewIfNeeded) row.scrollIntoViewIfNeeded(); }
    C.scrollSel = null;
    const tool = cv.querySelector('[data-ct-tool]');
    if (tool && sel) {
      const r = sel.getBoundingClientRect(), pr = page.getBoundingClientRect();
      const th = tool.offsetHeight, tw = tool.offsetWidth;
      // 竖排贴在选中框右侧、和选中框顶部对齐；选中框顶部滚出去了就贴住可视区顶部（不超过选中框底）；右边放不下（手机）就收进选中框右内侧
      let top = r.top - cr.top + cv.scrollTop;
      top = Math.max(top, cv.scrollTop + 8); top = Math.min(top, Math.max(r.top - cr.top + cv.scrollTop, r.bottom - cr.top + cv.scrollTop - th));
      top = Math.min(top, cv.scrollTop + cv.clientHeight - th - 8);
      let left = pr.right - cr.left + cv.scrollLeft + 8;
      if (left + tw > cv.scrollLeft + cv.clientWidth - 4) left = pr.right - cr.left + cv.scrollLeft - tw - 6;
      tool.style.top = top + 'px'; tool.style.left = left + 'px'; tool.style.visibility = 'visible';
    }
    if (C.stage === 'gen') { // 生成中跟随正在上色的模块
      const cur = cv.querySelector('.wf-m.is-cur');
      if (cur) { const r = cur.getBoundingClientRect(); const want = cv.scrollTop + r.top - cr.top - cr.height * 0.35; if (Math.abs(want - cv.scrollTop) > 4) cv.scrollTop = want; }
    }
  });
  // 起始模版卡：电脑三区一行（1 + 4 + 1 张），缩略图按卡宽缩放（1440 时 176 宽 = Figma D1）；刚打开时把选中卡滚进可视范围（手机横滑，Figma M1）
  window.AFTER_RENDER.push(() => {
    if (S.route !== 'custom' || !C.picker) return;
    document.querySelectorAll('.ct-pcards:not(.is-m) .ct-pthumb > .wf-page').forEach((n) => { const w = n.parentNode.clientWidth; if (w) n.style.zoom = w / 750; });
    if (C.pickSeen) return;
    C.pickSeen = true;
    const on = document.querySelector('.ct-pcards.is-m .ct-pcard.is-on'), box = on && on.parentNode; // 三区各自横滑：滚的是选中卡所在那一区
    if (!on) return;
    const br = box.getBoundingClientRect(), r = on.getBoundingClientRect();
    if (r.right > br.right - 16) box.scrollLeft += r.right - br.right + 16; else if (r.left < br.left + 16) box.scrollLeft -= br.left + 16 - r.left;
  });
  window.addEventListener('resize', () => { if (S.route === 'custom' && (C.sel || C.picker)) window.render();  });

  // ======================================================================
  // 拖拽：左栏内容区块排序 / 新增模块拖入画布（pointer 事件，鼠标整行可拖，触屏用把手）
  // ======================================================================
  let drag = null;
  function canvasTarget(x, y) {
    const cv = document.querySelector('.ct-canvas'); if (!cv) return null;
    const cr = cv.getBoundingClientRect();
    if (x < cr.left || x > cr.right || y < cr.top || y > cr.bottom) return null;
    const els = Array.from(cv.querySelectorAll('.wf-m.wf-c'));
    const L = C.doc.blocks;
    if (!els.length) { const e = cv.querySelector('.wf-empty') || cv.querySelector('.wf-body'); const r = e.getBoundingClientRect(); return { idx: L.length, y: r.top + 4, x: r.left, w: r.width, after: null }; }
    let k = els.findIndex((e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 > y; });
    if (k < 0) { const e = els[els.length - 1], r = e.getBoundingClientRect(); const b = findB(e.dataset.bid); return { idx: L.indexOf(b) + 1, y: r.bottom + 2, x: r.left, w: r.width, after: b }; }
    const e = els[k], r = e.getBoundingClientRect(), b = findB(e.dataset.bid);
    const prev = k > 0 ? findB(els[k - 1].dataset.bid) : null;
    return { idx: L.indexOf(b), y: r.top - 2, x: r.left, w: r.width, after: prev };
  }
  function rowTarget(y) {
    const rows = Array.from(document.querySelectorAll('[data-ct-row]'));
    if (!rows.length) return null;
    let k = rows.findIndex((e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 > y; });
    if (k < 0) k = rows.length;
    const ref = rows[Math.min(k, rows.length - 1)].getBoundingClientRect();
    return { idx: k, y: k < rows.length ? ref.top : ref.bottom, x: ref.left, w: ref.width };
  }
  document.addEventListener('pointerdown', (e) => {
    if (S.route !== 'custom' || C.stage !== 'edit' || e.button !== 0) return;
    const lib = e.target.closest('[data-ct-lib]');
    const row = e.target.closest('[data-ct-row]');
    if (!lib && !row) return;
    if (e.target.closest('.ct-eye')) return;
    const touch = e.pointerType !== 'mouse';
    if (row && touch && !e.target.closest('[data-ct-h]')) return;
    if (lib && touch) return; // 触屏：点一下加到画布
    if (row && touch) e.preventDefault();
    drag = { kind: lib ? 'lib' : 'row', m: lib && lib.dataset.ctLib, from: row ? +row.dataset.ctRow : -1, x0: e.clientX, y0: e.clientY, on: false, el: lib || row };
  });
  document.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 5) return;
      drag.on = true;
      const g = document.createElement('div'); g.className = 'ct-ghost';
      const m = drag.kind === 'lib' ? drag.m : C.doc.blocks[drag.from].m;
      g.innerHTML = `${ic(MODS[m].ic, 'ic-16')}<span>${esc(modName(m))}</span>${ic('dots-six-vertical', 'ic-16')}`;
      document.body.appendChild(g); drag.ghost = g; document.body.classList.add('ct-dragging');
      drag.el.classList.add('is-drag');
    }
    e.preventDefault();
    drag.ghost.style.left = e.clientX + 12 + 'px'; drag.ghost.style.top = e.clientY - 18 + 'px';
    const line = document.querySelector('.ct-drop');
    if (drag.kind === 'lib') {
      const tg = canvasTarget(e.clientX, e.clientY); drag.tg = tg;
      if (!line) return;
      if (!tg) { line.hidden = true; return; }
      const cv = document.querySelector('.ct-canvas'), cr = cv.getBoundingClientRect();
      line.hidden = false;
      line.style.top = tg.y - cr.top + cv.scrollTop + 'px'; line.style.left = tg.x - cr.left + cv.scrollLeft + 'px'; line.style.width = tg.w + 'px';
      line.querySelector('span').textContent = tg.after ? t('ct/drop-after', { m: modName(tg.after.m) + ' ' + tag(tg.after) }) : t('ct/drop-top');
    } else {
      const tg = rowTarget(e.clientY); drag.tg = tg;
      let rl = document.querySelector('.ct-rowline');
      if (!rl) { rl = document.createElement('div'); rl.className = 'ct-rowline'; document.body.appendChild(rl); }
      if (!tg) { rl.hidden = true; return; }
      rl.hidden = false; rl.style.top = tg.y - 1 + 'px'; rl.style.left = tg.x + 'px'; rl.style.width = tg.w + 'px';
    }
  }, { passive: false });
  function endDrag(e) {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.on) return;
    d.ghost.remove(); document.body.classList.remove('ct-dragging'); d.el.classList.remove('is-drag');
    const rl = document.querySelector('.ct-rowline'); if (rl) rl.remove();
    const line = document.querySelector('.ct-drop'); if (line) line.hidden = true;
    C.__drag = true; setTimeout(() => { C.__drag = false; }, 0);
    if (e.type === 'pointercancel' || !d.tg) { window.render(); return; }
    if (d.kind === 'lib') insertAt(d.m, d.tg.idx);
    else {
      const L = C.doc.blocks; let to = d.tg.idx; const from = d.from;
      if (to > from) to--;
      if (to !== from) { const b = L[from]; commit(() => { L.splice(from, 1); L.splice(to, 0, b); }); C.sel = b.id; C.scrollSel = 'canvas'; mpHl(b.id); }
    }
    window.render();
  }
  // 已达上限的新增项：电脑悬停出提示（fixed 定位在该项右侧，不被左栏滚动区裁掉）；手机点一下出 toast（见 ctAdd）
  let tipEl = null;
  const tipOff = () => { if (tipEl) { tipEl.remove(); tipEl = null; } };
  document.addEventListener('mouseover', (e) => {
    const a = S.route === 'custom' && !mob() && e.target.closest && e.target.closest('.ct-add.is-max');
    if (!a) { tipOff(); return; }
    if (tipEl && tipEl.dataset.m === a.dataset.arg) return;
    tipOff();
    const r = a.getBoundingClientRect();
    tipEl = document.createElement('div'); tipEl.className = 'ct-addtip'; tipEl.dataset.m = a.dataset.arg; tipEl.setAttribute('role', 'tooltip');
    tipEl.innerHTML = `<b>${esc(t('ct/lim-max'))}</b><span>${esc(a.dataset.ctTip)}</span>`;
    document.body.appendChild(tipEl);
    tipEl.style.left = Math.round(r.right + 8) + 'px'; tipEl.style.top = Math.round(r.top + r.height / 2 - tipEl.offsetHeight / 2) + 'px';
  });
  window.AFTER_RENDER.push(tipOff);
  document.addEventListener('pointerup', endDrag); document.addEventListener('pointercancel', endDrag);
})();
