/* Manhwa shelf - Window manager for every pop-up */
(() => {
  /* One window manager for every pop-up. Dialogs (Settings, Upload / Import, Theme, Find on AniList,
     Find duplicates, Title details, ...) and floating panels (Palette, Advanced filters) can be
     dragged by their title area (or the grip strip), resized from any edge or corner, and
     reset to the default spot by double-clicking the title. Dialog sizes are remembered. */
  const SKIP = new Set(['lb', 'sc_view']);           /* full-screen image viewers keep their own gestures */
  const PANELS = '.scsb,#more,[data-window-panel]';
  const IA = 'button,input,select,textarea,a,summary,label,[contenteditable],[role="button"],[role="slider"],.wmx-rz';
  const KEY = 'shelf_wmx';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {} } catch (_) { saved = {} }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)) } catch (_) {} };
  const coarse = () => matchMedia('(pointer:coarse)').matches;
  const vw = () => innerWidth, vh = () => innerHeight;
  const isDlg = el => el.tagName === 'DIALOG';
  const visible = el => !!el && el.getClientRects().length > 0;

  /* Shared stacking: Showcase remains a page surface; every real window sits
     above its covers, and the most recently used window is always on top. */
  const STACK_BASE = 2147483250;
  const stack = [];
  const moreOwner = document.getElementById('more');
  function stackOwner(el) {
    if (!el) return null;
    if (el.matches && (el.matches(PANELS) || el.matches('dialog'))) return el;
    return null;
  }
  function bringToFront(el) {
    const owner = stackOwner(el);
    if (!owner) return;
    const old = stack.indexOf(owner);
    if (old >= 0) stack.splice(old, 1);
    stack.push(owner);
    stack.forEach((node, i) => node.style.setProperty('z-index', String(STACK_BASE + i), 'important'));
  }
  function removeFromStack(el) {
    const i = stack.indexOf(el);
    if (i >= 0) stack.splice(i, 1);
    if (el && el.style) el.style.removeProperty('z-index');
    stack.forEach((node, n) => node.style.setProperty('z-index', String(STACK_BASE + n), 'important'));
  }

  const st = new WeakMap();
  const S = el => st.get(el) || (st.set(el, { dx: 0, dy: 0, props: new Set(), sized: false, base: null }), st.get(el));
  const setP = (el, k, v) => { el.style.setProperty(k, v, 'important'); S(el).props.add(k) };

  /* keep at least a grabbable strip of the window on screen */
  const clampRect = (L, T, W, H) => ({
    L: Math.min(Math.max(L, 70 - W), vw() - 70),
    T: Math.min(Math.max(T, 0), vh() - 44), W, H
  });
  const cssSize = (el, W, H) => {
    const cs = getComputedStyle(el);
    if (cs.boxSizing === 'border-box') return [W, H];
    const px = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((t, k) => t + (parseFloat(cs[k]) || 0), 0);
    const py = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((t, k) => t + (parseFloat(cs[k]) || 0), 0);
    return [W - px, H - py];
  };

  /** Puts a window's outer box at L,T with size W,H (viewport pixels). */
  function place(el, L, T, W, H) {
    const s = S(el);
    if (isDlg(el)) {
      if (s.base === null) { const mh = parseFloat(getComputedStyle(el).maxHeight); s.base = isFinite(mh) ? mh : Infinity }
      const [cw, ch] = cssSize(el, W, H);
      setP(el, 'position', 'fixed'); setP(el, 'margin', '0'); setP(el, 'inset', 'auto');
      setP(el, 'left', L + 'px'); setP(el, 'top', T + 'px');
      setP(el, 'width', cw + 'px'); setP(el, 'max-width', 'none');
      if (s.sized) { setP(el, 'height', ch + 'px'); setP(el, 'max-height', 'none') }
      else setP(el, 'max-height', Math.max(160, Math.min(s.base, vh() - T - 8)) + 'px');
    } else {
      const c = el.getBoundingClientRect();
      s.dx += L - c.left; s.dy += T - c.top;
      el.style.setProperty('translate', s.dx + 'px ' + s.dy + 'px'); s.props.add('translate');
      if (s.sized) {
        const [cw, ch] = cssSize(el, W, H);
        setP(el, 'width', cw + 'px'); setP(el, 'height', ch + 'px'); setP(el, 'max-width', 'none'); setP(el, 'max-height', 'none');
      }
    }
  }
  function remember(el) {
    if (!isDlg(el) || !el.id) return;
    const r = el.getBoundingClientRect(), s = S(el);
    saved[el.id] = { l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: s.sized ? Math.round(r.height) : 0 };
    persist();
  }
  function reset(el) {
    const s = S(el);
    s.props.forEach(k => el.style.removeProperty(k));
    s.props.clear(); s.dx = s.dy = 0; s.sized = false; s.base = null;
    if (el.id && saved[el.id]) { delete saved[el.id]; persist() }
  }

  /* ---- chrome: grip strip + resize corner, re-added if the app redraws the window ---- */
  function chrome(el) {
    if (!el.querySelector(':scope>header') && !el.querySelector(':scope>.wmx-bar')) {
      const b = document.createElement('div'); b.className = 'wmx-bar'; b.setAttribute('aria-hidden', 'true'); el.prepend(b);
    }
    const z = el.querySelector(':scope>.wmx-rz');
    if (!z || z !== el.lastElementChild) {
      if (z) z.remove();
      const n = document.createElement('div'); n.className = 'wmx-rz'; n.setAttribute('aria-hidden', 'true'); el.append(n);
    }
  }
  function watch(el) {
    if (el._wmx) return; el._wmx = true;
    const o = new MutationObserver(() => { o.disconnect(); chrome(el); o.observe(el, { childList: true }) });
    chrome(el); o.observe(el, { childList: true });
  }
  function prepare(d) {
    if (SKIP.has(d.id)) return;
    if (!d.classList.contains('wmx-on')) { d.classList.add('wmx-on'); watch(d) }
    bringToFront(d);
    const s = S(d), g = d.id && saved[d.id];
    if (g && s.props.size === 0) {
      s.sized = !!g.h;
      const W = Math.min(g.w, vw() - 8), H = Math.min(g.h || 0, vh() - 8), c = clampRect(g.l, g.t, W, H);
      place(d, c.L, c.T, c.W, c.H);
    }
  }
  new MutationObserver(ms => { for (const m of ms) { const d = m.target; if (d.tagName === 'DIALOG') { if (d.open) prepare(d); else removeFromStack(d); } } })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['open'], subtree: true });
  const studio = document.getElementById('sc_studio');
  const showcase = document.getElementById('sc');
  const palette = studio && studio.querySelector(':scope>.scsb');
  const paletteNext = palette && palette.nextSibling;
  const paletteOriginalStyle = palette && palette.getAttribute('style');
  let palettePortaled = false;
  function mountPalette() {
    if (!studio || !palette || !studio.open) return;
    if (!palettePortaled) {
      const r = showcase && showcase.getBoundingClientRect();
      if (!r) return;
      document.body.append(palette);
      palettePortaled = true;
      palette.classList.add('wmx-portal');
      palette.style.setProperty('position', 'fixed', 'important');
      palette.style.setProperty('inset', 'auto', 'important');
      palette.style.setProperty('width', 'min(560px, calc(100vw - 32px))', 'important');
      palette.style.setProperty('max-height', 'min(72vh, 640px)', 'important');
      palette.style.setProperty('overflow', 'auto', 'important');
      palette.style.setProperty('background', 'rgba(16,13,16,.95)', 'important');
      palette.style.setProperty('-webkit-backdrop-filter', 'blur(22px)', 'important');
      palette.style.setProperty('backdrop-filter', 'blur(22px)', 'important');
      palette.style.setProperty('border', '1px solid var(--line)', 'important');
      palette.style.setProperty('border-radius', '16px', 'important');
      palette.style.setProperty('box-shadow', '0 18px 44px rgba(0,0,0,.5)', 'important');
      palette.style.setProperty('right', 'auto', 'important');
      palette.style.setProperty('bottom', 'auto', 'important');
      const width = Math.max(1, Math.min(560, innerWidth - 16));
      const left = Math.min(Math.max(r.left, 8), Math.max(8, innerWidth - width - 8));
      const below = Math.max(8, r.bottom + (showcase.classList.contains('mg') ? 84 : 8));
      palette.style.setProperty('width', width + 'px', 'important');
      palette.style.setProperty('left', left + 'px', 'important');
      palette.style.setProperty('top', below + 'px', 'important');
      watch(palette);
      const h = palette.getBoundingClientRect().height;
      const top = below + h <= innerHeight - 8 ? below : Math.max(8, r.top - h - 8);
      palette.style.setProperty('top', top + 'px', 'important');
    }
    bringToFront(palette);
  }
  function restorePalette() {
    if (!palettePortaled || !palette) return;
    removeFromStack(palette);
    palette.classList.remove('wmx-portal');
    if (paletteOriginalStyle === null) palette.removeAttribute('style');
    else palette.setAttribute('style', paletteOriginalStyle);
    studio.insertBefore(palette, paletteNext && paletteNext.parentNode === studio ? paletteNext : null);
    palettePortaled = false;
  }
  const initPanels = () => document.querySelectorAll(PANELS).forEach(watch);
  initPanels();
  if (studio) studio.addEventListener('toggle', () => { if (studio.open) mountPalette(); else restorePalette(); });
  if (moreOwner) {
    const syncMoreStack = () => { if (moreOwner.hidden) removeFromStack(moreOwner); else bringToFront(moreOwner); };
    new MutationObserver(syncMoreStack).observe(moreOwner, { attributes: true, attributeFilter: ['hidden'] });
    if (!moreOwner.hidden) bringToFront(moreOwner);
  }
  if (studio && studio.open) mountPalette();
  document.querySelectorAll('dialog[open]').forEach(prepare);

  /* ---- which window and which gesture is under the pointer ---- */
  function pick(e) {
    const t = e.target; if (!(t instanceof Element)) return null;
    let el = t.closest('dialog[open]'), out = 0;
    if (el) { if (SKIP.has(el.id)) return null; if (t === el) out = 7 }
    else {
      if (document.querySelector('dialog[open]')) return null;
      el = t.closest(PANELS); if (!el || !visible(el)) return null;
    }
    const r = el.getBoundingClientRect(), x = e.clientX, y = e.clientY;
    if (t.closest('.wmx-rz')) return { el, mode: 'rz', E: true, S: true };
    const m = coarse() ? 12 : 7, c = coarse() ? 26 : 18;
    if (x >= r.left - out && x <= r.right + out && y >= r.top - out && y <= r.bottom + out) {
      const nearB = r.bottom - y < c, nearSide = (x - r.left < c) || (r.right - x < c);
      const Wd = x - r.left < (nearB ? c : m), N = y - r.top < m, Sd = r.bottom - y < (nearSide ? c : m);
      let Ed = r.right - x < (nearB ? c : m);
      if (Ed && !Sd && !N) {                              /* leave a visible scrollbar alone */
        const cs = getComputedStyle(el), sb = el.offsetWidth - el.clientWidth - (parseFloat(cs.borderLeftWidth) || 0) - (parseFloat(cs.borderRightWidth) || 0);
        if (sb > 6) Ed = false;
      }
      if (Wd || Ed || N || Sd) return { el, mode: 'rz', W: Wd, E: Ed, N, S: Sd };
    }
    if (isDlg(el)) {
      if (t.closest(IA)) return null;
      const h = el.querySelector(':scope>header'), lim = h ? h.getBoundingClientRect().bottom : r.top + 46;
      if (y >= r.top && y <= lim) return { el, mode: 'mv' };
    } else if (t.closest('.wmx-bar')) return { el, mode: 'mv' };
    return null;
  }

  /* ---- drag and resize ---- */
  let A = null, swallow = 0;
  addEventListener('pointerdown', e => {
    if (A || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const p = pick(e); if (!p) return;
    A = Object.assign({ id: e.pointerId, x0: e.clientX, y0: e.clientY, r0: p.el.getBoundingClientRect(), moved: false }, p);
    if (p.mode === 'rz' || e.pointerType === 'mouse') e.preventDefault();
  }, true);
  addEventListener('pointermove', e => {
    if (A) {
      if (e.pointerId !== A.id) return;
      const dx = e.clientX - A.x0, dy = e.clientY - A.y0;
      if (!A.moved) {
        if (Math.hypot(dx, dy) < 3) return;
        A.moved = true; document.documentElement.classList.add('wmx-busy');
        if (A.mode === 'rz') S(A.el).sized = true;
      }
      const r = A.r0; let L = r.left, T = r.top, W = r.width, H = r.height;
      if (A.mode === 'mv') { L += dx; T += dy }
      else {
        const minW = Math.min(260, vw() - 16), minH = Math.min(160, vh() - 16);
        if (A.E) W = Math.max(minW, r.width + dx);
        if (A.W) { W = Math.max(minW, r.width - dx); L = r.right - W }
        if (A.S) H = Math.max(minH, r.height + dy);
        if (A.N) { H = Math.max(minH, r.height - dy); T = r.bottom - H }
        if (!A.W) W = Math.min(W, vw() - L);
        if (!A.N) H = Math.min(H, vh() - T);
        W = Math.min(W, vw()); H = Math.min(H, vh());
      }
      const c = clampRect(L, T, W, H);
      place(A.el, c.L, c.T, c.W, c.H);
      e.preventDefault(); return;
    }
    if (e.pointerType === 'mouse') hover(e);
  }, { capture: true, passive: false });
  const end = e => {
    if (!A || e.pointerId !== A.id) return;
    const a = A; A = null;
    document.documentElement.classList.remove('wmx-busy');
    if (a.moved) { swallow = Date.now() + 120; remember(a.el) }
  };
  addEventListener('pointerup', end, true);
  addEventListener('pointercancel', end, true);
  addEventListener('click', e => { if (swallow > Date.now()) { e.stopImmediatePropagation(); e.preventDefault() } }, true);

  /* mouse cursor hints */
  let hov = null;
  function hover(e) {
    const p = pick(e); let cur = null;
    if (p) {
      if (p.mode === 'mv') cur = 'grab';
      else cur = (p.N || p.S) && !(p.W || p.E) ? 'ns' : (p.W || p.E) && !(p.N || p.S) ? 'ew' : ((p.N && p.W) || (p.S && p.E)) ? 'nwse' : 'nesw';
    }
    if (hov && (!p || hov !== p.el)) { delete hov.dataset.wmxCur; hov = null }
    if (p && cur) { p.el.dataset.wmxCur = cur; hov = p.el }
  }

  /* double-click the title or grip to put a window back where it started */
  addEventListener('dblclick', e => {
    const p = pick(e); if (!p || p.mode !== 'mv') return;
    e.preventDefault(); reset(p.el);
  }, true);

  /* The interface actually touched or focused becomes the topmost window. */
  const front = e => {
    if (!(e.target instanceof Element)) return;
    const d = e.target.closest('dialog[open]');
    if (d && !SKIP.has(d.id)) { bringToFront(d); return; }
    const panel = e.target.closest(PANELS);
    if (panel && visible(panel)) { bringToFront(panel); return; }
    if (studio && e.target.closest('#sc_studio') && studio.open && palette && visible(palette)) bringToFront(palette);
  };
  addEventListener('pointerdown', front, true);
  addEventListener('focusin', front, true);

  /* rotate / resize the browser: pull windows back on screen */
  addEventListener('resize', () => {
    document.querySelectorAll('dialog.wmx-on[open]').forEach(d => {
      const s = S(d); if (!s.props.size) return;
      const r = d.getBoundingClientRect(), W = Math.min(r.width, vw() - 8), H = Math.min(r.height, vh() - 8), c = clampRect(r.left, r.top, W, H);
      place(d, c.L, c.T, c.W, c.H);
    });
  });

  /* keyboard: Alt + arrows moves the front pop-up, Alt + Shift + arrows resizes it */
  addEventListener('keydown', e => {
    if (!e.altKey || !/^Arrow(Left|Right|Up|Down)$/.test(e.key)) return;
    const ds = document.querySelectorAll('dialog[open]'), d = ds[ds.length - 1];
    if (!d || SKIP.has(d.id)) return;
    e.preventDefault();
    prepare(d);
    const r = d.getBoundingClientRect(), k = 24, ax = e.key === 'ArrowLeft' ? -k : e.key === 'ArrowRight' ? k : 0, ay = e.key === 'ArrowUp' ? -k : e.key === 'ArrowDown' ? k : 0;
    let L = r.left, T = r.top, W = r.width, H = r.height;
    if (e.shiftKey) { S(d).sized = true; W = Math.min(Math.max(Math.min(260, vw() - 16), W + ax), vw()); H = Math.min(Math.max(Math.min(160, vh() - 16), H + ay), vh()) }
    else { L += ax; T += ay }
    const c = clampRect(L, T, W, H); place(d, c.L, c.T, c.W, c.H); remember(d);
  }, true);

  /* ---- pinch with two fingers on a window to make it smaller or bigger ----
     A small dead zone (the fingers must move ~12% apart or together before anything happens) and
     damping (the window follows at about half speed) keep it from feeling twitchy. */
  const PZ_DEAD = 0.12, PZ_GAIN = 0.55;
  const winOf = t => {
    if (!(t instanceof Element)) return null;
    const d = t.closest('dialog[open]');
    if (d) return SKIP.has(d.id) ? null : d;
    const p = t.closest(PANELS);
    return p && visible(p) ? p : null;
  };
  const TP = new Map(); let P = null;
  const gap = () => { const [a, b] = [...TP.values()].slice(0, 2); return Math.hypot(a.x - b.x, a.y - b.y) };
  addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    TP.set(e.pointerId, { x: e.clientX, y: e.clientY, el: winOf(e.target) });
    if (P || TP.size !== 2) return;
    const [a, b] = [...TP.values()];
    if (!a.el || a.el !== b.el) return;
    if (A) { A = null; document.documentElement.classList.remove('wmx-busy') }   /* a second finger cancels a drag */
    if (isDlg(a.el)) prepare(a.el);
    const d0 = gap(); if (d0 < 40) return;
    P = { el: a.el, d0, r0: a.el.getBoundingClientRect(), on: false, ids: [...TP.keys()] };
  }, true);
  addEventListener('pointermove', e => {
    const t = TP.get(e.pointerId); if (!t) return;
    t.x = e.clientX; t.y = e.clientY;
    if (!P || !P.ids.every(i => TP.has(i))) return;
    const ratio = gap() / P.d0;
    const ex = ratio > 1 + PZ_DEAD ? ratio - 1 - PZ_DEAD : ratio < 1 - PZ_DEAD ? ratio - 1 + PZ_DEAD : 0;
    if (!P.on) { if (!ex) return; P.on = true; S(P.el).sized = true; document.documentElement.classList.add('wmx-busy') }
    const k = Math.max(0.3, 1 + ex * PZ_GAIN), r = P.r0;
    const minW = Math.min(260, vw() - 16), minH = Math.min(160, vh() - 16);
    const W = Math.min(Math.max(minW, r.width * k), vw() - 8), H = Math.min(Math.max(minH, r.height * k), vh() - 8);
    const c = clampRect(r.left + (r.width - W) / 2, r.top + (r.height - H) / 2, W, H);   /* grows and shrinks around its centre */
    place(P.el, c.L, c.T, c.W, c.H);
    e.preventDefault();
  }, { capture: true, passive: false });
  const pend = e => {
    TP.delete(e.pointerId);
    if (!P || !P.ids.includes(e.pointerId)) return;
    const q = P; P = null;
    document.documentElement.classList.remove('wmx-busy');
    if (q.on) { swallow = Date.now() + 250; remember(q.el) }
  };
  addEventListener('pointerup', pend, true);
  addEventListener('pointercancel', pend, true);
  /* stop the browser zooming the whole page while two fingers are on a window */
  addEventListener('touchmove', e => { if (P || (e.touches.length === 2 && winOf(e.target))) e.preventDefault() }, { capture: true, passive: false });
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(n => addEventListener(n, e => { if (P || winOf(e.target)) e.preventDefault() }, { capture: true, passive: false }));
})();
