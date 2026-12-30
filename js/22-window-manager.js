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
  /* Track the most recent control clicked outside a dialog so windows open on the same side as their button. */
  let lastTrigger = null;
  document.addEventListener('pointerdown', e => {
    const t = e.target instanceof Element ? e.target.closest('button,a,summary,[role="button"]') : null;
    if (t && !t.closest('dialog')) lastTrigger = t;
  }, true);
  /* Use the actually visible viewport on mobile. Safari can shrink or pan it when
     the on-screen keyboard opens, while innerWidth/innerHeight still describe
     the larger layout viewport. */
  const vv = window.visualViewport;
  const view = () => ({
    L: vv && Number.isFinite(vv.offsetLeft) ? vv.offsetLeft : 0,
    T: vv && Number.isFinite(vv.offsetTop) ? vv.offsetTop : 0,
    W: Math.max(1, Number(vv && vv.width) || Number(innerWidth) || 1),
    H: Math.max(1, Number(vv && vv.height) || Number(innerHeight) || 1)
  });
  const vw = () => view().W, vh = () => view().H;
  const isDlg = el => el.tagName === 'DIALOG';
  const visible = el => !!el && el.getClientRects().length > 0;

  /* Floating panels and dialogs share one recency-based stack. The Palette is
     portalled to the body while open, so it can rise independently of Showcase. */
  const STACK_BASE = 2147483250;
  const stack = [];
  const moreOwner = document.getElementById('more');
  function stackOwner(el) {
    if (!el) return null;
    return el.matches && (el.matches(PANELS) || el.matches('dialog')) ? el : null;
  }
  function bringToFront(el) {
    const owner = stackOwner(el);
    if (!owner || stack[stack.length-1] === owner) return;
    const old = stack.indexOf(owner);
    if (old >= 0) stack.splice(old, 1);
    stack[stack.length-1]?.removeAttribute('data-front-window');
    stack.push(owner);
    owner.setAttribute('data-front-window','');
    stack.forEach((node, i) => node.style.setProperty('z-index', String(STACK_BASE + i), 'important'));
  }
  function removeFromStack(el) {
    const i = stack.indexOf(el);
    if (i < 0) return;
    stack.splice(i, 1);
    el.removeAttribute('data-front-window');
    stack[stack.length-1]?.setAttribute('data-front-window','');
    if (el && el.style) el.style.removeProperty('z-index');
    stack.forEach((node, n) => node.style.setProperty('z-index', String(STACK_BASE + n), 'important'));
  }

  const st = new WeakMap();
  const S = el => st.get(el) || (st.set(el, { dx: 0, dy: 0, props: new Set(), sized: false, base: null, preferred: null }), st.get(el));
  const setP = (el, k, v) => { el.style.setProperty(k, v, 'important'); S(el).props.add(k) };

  /* Keep the complete window inside the available layout viewport.
     Clamp dimensions first so small screens never receive negative sizes. */
  const clampRect = (L, T, W, H, el = null) => {
    const b = view(), maxW = Math.max(1, b.W - 16), maxH = Math.max(1, b.H - 16);
    const minW = Math.min(el?.matches('.scsb') ? 320 : el?.id === 'nx_customizer' ? 268 : 250, maxW);
    const minH = Math.min(el?.matches('.scsb') ? 100 : el?.id === 'nx_customizer' ? 220 : 160, maxH);
    W = Math.min(maxW, Math.max(minW, Number.isFinite(W) ? W : minW));
    H = Math.min(maxH, Math.max(minH, Number.isFinite(H) ? H : minH));
    L = Number.isFinite(L) ? L : b.L + 8; T = Number.isFinite(T) ? T : b.T + 8;
    return { L: Math.min(Math.max(L, b.L + 8), Math.max(b.L + 8, b.L + b.W - W - 8)),
      T: Math.min(Math.max(T, b.T + 8), Math.max(b.T + 8, b.T + b.H - H - 8)), W, H };
  };
  /* Compute ~1.5x the width of the Profile page left navigation rail (falls back cleanly when #me is hidden). */
  function railWindowWidth() {
    const snav = document.querySelector('#me .snav');
    const mainEl = document.querySelector('main');
    let railW = snav && snav.getClientRects().length ? snav.getBoundingClientRect().width : 0;
    if (!railW && mainEl) {
      const mw = mainEl.getBoundingClientRect().width || Math.min(1180, vw());
      railW = Math.max(168, Math.min(200, (mw - 40) * 0.155));
    }
    if (!railW) railW = 180;
    return Math.min(vw() - 16, Math.max(268, Math.round(railW * 1.48)));
  }
  function defaultRect(el) {
    const b = view(), nav = document.getElementById('nav');
    const navBottom = nav ? Math.max(b.T + 12, nav.getBoundingClientRect().bottom + 10) : b.T + 66;
    const r = el.getBoundingClientRect();
    const id = el.id;
    const isRail = !fixedSize(el) && !new Set(['dlg', 'review-editor']).has(id);
    const W = isRail ? railWindowWidth() : Math.min(r.width || 560, b.W - 16);
    const estH = id === 'nx_customizer' ? Math.min(Math.round(b.H * 0.68), 600) : Math.min(r.height || 420, b.H - 24);
    const maxH = Math.max(160, b.T + b.H - navBottom - 16);
    const H = Math.min(estH, maxH);
    const gap = 16;

    /* Settings explicitly defaults to the left side. */
    if (id === 'um_dlg') {
      return clampRect(b.L + gap, navBottom, W, H, el);
    }
    /* Customise anchors above its bottom-right trigger button. */
    if (id === 'nx_customizer') {
      const btn = document.getElementById('nx_customize');
      const br = btn && btn.getClientRects().length ? btn.getBoundingClientRect() : null;
      const top = br ? Math.max(navBottom, br.top - H - 10) : b.T + b.H - H - 68;
      const left = br ? br.right - W : b.L + b.W - W - gap;
      return clampRect(left, top, W, H, el);
    }
    /* Child dialogs opened from Settings sit next to Settings on the left. */
    if (id === 'dp_dlg' || id === 'au_dlg' || id === 'rating-saves') {
      const setEl = document.getElementById('um_dlg');
      if (setEl && setEl.open) {
        const sr = setEl.getBoundingClientRect();
        const tryRight = sr.right + 10;
        const left = tryRight + W <= b.L + b.W - 8 ? tryRight : b.L + gap;
        return clampRect(left, sr.top, W, H, el);
      }
      return clampRect(b.L + gap, navBottom, W, H, el);
    }
    /* Explicit trigger anchors for known dialogs. */
    const anchorSel = {
      al_dlg: '#al_b',
      dlg: '#add',
      lay_dlg: '#page > .lay-open',
      trk_dlg: '#trk .trk-add'
    }[id];
    const anchor = (anchorSel && document.querySelector(anchorSel)) || lastTrigger;
    const ar = anchor && anchor.getClientRects().length ? anchor.getBoundingClientRect() : null;
    if (ar) {
      const onRight = (ar.left + ar.right) / 2 >= b.L + b.W / 2;
      const left = onRight ? ar.right - W : ar.left;
      const below = ar.bottom + 8;
      const top = below + H <= b.T + b.H - 8 ? below : navBottom;
      return clampRect(left, top, W, H, el);
    }
    return clampRect(b.L + gap, navBottom, W, H, el);
  }
  const validGeometry = g => !!g && Number.isFinite(g.l) && Number.isFinite(g.t) &&
    Number.isFinite(g.w) && g.w > 0 && (g.h === 0 || (Number.isFinite(g.h) && g.h > 0));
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
      /* Remove any centring transform before applying viewport coordinates. */
      setP(el, 'transform', 'none');
      setP(el, 'position', 'fixed'); setP(el, 'margin', '0'); setP(el, 'inset', 'auto');
      setP(el, 'left', L + 'px'); setP(el, 'top', T + 'px');
      setP(el, 'width', cw + 'px'); setP(el, 'max-width', 'none');
      if (s.sized) { setP(el, 'height', ch + 'px'); setP(el, 'max-height', 'none') }
      else setP(el, 'max-height', Math.max(1, Math.min(s.base, view().T + vh() - T - 8)) + 'px');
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
  // A compact dialog shares its shell with Settings, but never its saved bounds.
  const fixedSize = el => el.hasAttribute('data-fixed-size');
  const windowKey = el => isDlg(el) ? (fixedSize(el) ? '' : el.id) : (el.id || (el.matches('.scsb') ? 'sc_palette' : el.matches('#more') ? 'advanced_filters' : ''));
  function remember(el) {
    const key = windowKey(el);
    if (!key) return;
    const r = el.getBoundingClientRect(), s = S(el);
    saved[key] = { l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: s.sized ? Math.round(r.height) : 0 };
    s.preferred = { ...saved[key] };
    persist();
  }
  function restorePanel(el) {
    if (!el || isDlg(el)) return;
    const s = S(el), key = windowKey(el), g = key && saved[key];
    if (s.panelRestored) return;
    if (!g) {
      const r=el.getBoundingClientRect(), c=clampRect(r.left,r.top,r.width,r.height,el);
      s.preferred={l:c.L,t:c.T,w:c.W,h:0};
      if(c.L!==r.left || c.T!==r.top)place(el,c.L,c.T,c.W,c.H);
      s.panelRestored=true;
      return;
    }
    s.panelRestored = true;
    if (!validGeometry(g)) { delete saved[key]; persist(); return; }
    s.sized = g.h > 0;
    const c = clampRect(g.l, g.t, Math.min(g.w, vw() - 16), g.h > 0 ? Math.min(g.h, vh() - 16) : el.getBoundingClientRect().height, el);
    place(el, c.L, c.T, c.W, c.H);
  }
  // Animate only the visual change. Saved geometry, hit testing during a
  // drag, and keyboard/viewport adjustments always use the final bounds.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const motions = new Map();
  function settle(el) {
    motions.get(el)?.cancel();
    motions.delete(el);
  }
  function reveal(el, before) {
    settle(el);
    if (reduced.matches || !el.animate) return;
    let motion;
    if (before) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || !before.width || !before.height) return;
      const dx = before.left - r.left + (before.width - r.width) / 2;
      const dy = before.top - r.top + (before.height - r.height) / 2;
      // Centre and dimensions stay in viewport pixels across a layout change.
      motion = shelfMotion.run(el,[dx,dy,before.width,before.height],
        [0,0,r.width,r.height],before.speed || [0,0,0,0],260,
        ([x,y,w,h])=>({translate:x+'px '+y+'px',scale:w/r.width+' '+h/r.height}));
    } else {
      motion = el.animate([{opacity:0,scale:'.975'},{opacity:1,scale:'1'}],shelfMotion.timing(190));
    }
    motions.set(el,motion);
    motion.onfinish = motion.oncancel = () => {
      if (motions.get(el) === motion) motions.delete(el)
    };
  }
  reduced.addEventListener('change', () => { for (const el of motions.keys()) settle(el) });

  function reset(el) {
    const before = el.getBoundingClientRect();
    settle(el);
    const s = S(el);
    s.restore=null;
    sizeIcon(el);
    s.props.forEach(k => el.style.removeProperty(k));
    s.props.clear(); s.dx = s.dy = 0; s.sized = false; s.base = null; s.preferred = null;
    const key = windowKey(el);
    if (key && saved[key]) { delete saved[key]; persist() }
    if (el === palette && palettePortaled) { restorePalette(); mountPalette() }
    if (isDlg(el)) {
      const c = defaultRect(el);
      if (el.id === 'nx_customizer') s.sized = true;
      place(el, c.L, c.T, c.W, c.H);
      s.preferred = { l: c.L, t: c.T, w: c.W, h: s.sized ? c.H : 0 };
      reveal(el, before);
    }
  }

  /* ---- chrome: grip strip + resize corner, re-added if the app redraws the window ---- */
  function sizeIcon(el, button = el.querySelector('[data-window-size]')) {
    if (!button) return;
    const full = !!S(el).restore;
    button.title = full ? 'Restore window' : 'Maximise window';
    button.setAttribute('aria-label', button.title);
    const corners = full ? 'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6'
                         : 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6';
    button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${corners}"/></svg>`;
  }
  function chrome(el) {
    let head = el.querySelector(':scope>header');
    const title = el.querySelector(':scope>h3:first-child');
    if (!head && title && isDlg(el)) {
      head = document.createElement('header');
      head.className = 'wmx-heading';
      title.replaceWith(head);
      head.append(title);
    }
    if (fixedSize(el)) return;
    if (head) {
      let button = head.querySelector('[data-window-size]');
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.dataset.windowSize = '';
        const actions = head.querySelector('.nx-c-actions') || head;
        const close = actions.querySelector(':scope>button:last-child');
        actions.insertBefore(button, close);
      }
      sizeIcon(el, button);
    }
    if (!head && !el.querySelector(':scope>.wmx-bar')) {
      const b = document.createElement('div');
      b.className = 'wmx-bar';
      if (el.matches('#more,.scsb')) {
        const close = document.createElement('button');
        close.type = 'button';
        close.textContent = '×';
        close.setAttribute('aria-label', el === moreOwner ? 'Close filters' : 'Close palette');
        close.onclick = () => {
          if (el === moreOwner) {
            el.hidden = true;
            document.getElementById('fb')?.setAttribute('aria-expanded','false');
          } else if (studio) studio.open = false;
        };
        b.append(close);
      }
      el.prepend(b);
    }
    let z = el.querySelector(':scope>.wmx-rz');
    if (!z || z !== el.lastElementChild) {
      if (z) z.remove();
      z = document.createElement('div'); z.className = 'wmx-rz'; z.setAttribute('aria-hidden', 'true'); el.append(z);
    }
    /* The old 26px hit area could cover footer actions. Keep the visual grip,
       but reduce its interactive footprint to the bottom-right corner. */
    z.style.setProperty('flex', '0 0 18px', 'important');
    z.style.setProperty('width', '18px', 'important');
    z.style.setProperty('height', '18px', 'important');
    z.style.setProperty('margin', '-18px 0 0 auto', 'important');
  }
  function watch(el) {
    if (el._wmx) return; el._wmx = true;
    const o = new MutationObserver(() => { o.disconnect(); chrome(el); o.observe(el, { childList: true }) });
    chrome(el); o.observe(el, { childList: true });
  }
  function prepare(d) {
    if (SKIP.has(d.id)) return;
    settle(d);
    if (!d.classList.contains('wmx-on')) { d.classList.add('wmx-on'); watch(d) }
    bringToFront(d);
    const s = S(d), key = windowKey(d), g = key && saved[key];
    if (s.key !== undefined && s.key !== key) {
      s.props.forEach(k => d.style.removeProperty(k));
      s.props.clear();
      s.sized=false;
      s.restore=s.base=s.preferred=null;
    }
    s.key=key;
    if (!g && !s.restore && !s.props.size) {
      const c = defaultRect(d);
      if (d.id === 'nx_customizer') s.sized = true;
      place(d, c.L, c.T, c.W, c.H);
      s.preferred = { l: c.L, t: c.T, w: c.W, h: s.sized ? c.H : 0 };
    } else if (s.restore) {
      fitWindow(d);
    } else if (g) {
      if (!validGeometry(g)) {
        delete saved[key]; persist();
        const c = defaultRect(d);
        if (d.id === 'nx_customizer') s.sized = true;
        place(d, c.L, c.T, c.W, c.H);
        s.preferred = { l: c.L, t: c.T, w: c.W, h: s.sized ? c.H : 0 };
      } else {
        s.sized = g.h > 0;
        const W = Math.min(g.w, vw() - 16), H = g.h > 0 ? Math.min(g.h, vh() - 16) : 0;
        const c = clampRect(g.l, g.t, W, H, d);
        place(d, c.L, c.T, c.W, c.H);
        s.preferred = { l: c.L, t: c.T, w: c.W, h: s.sized ? c.H : 0 };
      }
    }
    reveal(d);
  }
  new MutationObserver(ms => {
    for (const {target:d} of ms) {
      if (d.tagName !== 'DIALOG') continue;
      if (d.open) prepare(d);
      else { settle(d); removeFromStack(d) }
    }
  })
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
      palette.style.setProperty('right', 'auto', 'important');
      palette.style.setProperty('bottom', 'auto', 'important');
      const width = Math.max(1, Math.min(560, vw() - 16));
      const left = Math.min(Math.max(r.left, 8), Math.max(8, innerWidth - width - 8));
      const header = studio.querySelector(':scope>summary');
      const headerBottom = header ? header.getBoundingClientRect().bottom : r.bottom;
      const below = Math.max(8, r.bottom + (showcase.classList.contains('mg') ? 84 : 8), headerBottom + 8);
      palette.style.setProperty('width', width + 'px', 'important');
      palette.style.setProperty('left', left + 'px', 'important');
      palette.style.setProperty('top', below + 'px', 'important');
      watch(palette);
      const h = palette.getBoundingClientRect().height;
      const top = below + h <= innerHeight - 8 ? below : Math.max(8, r.top - h - 8);
      palette.style.setProperty('top', top + 'px', 'important');
    }
    restorePanel(palette);
    reveal(palette);
    bringToFront(palette);
  }
  function restorePalette() {
    if (!palettePortaled || !palette) return;
    removeFromStack(palette);
    palette.classList.remove('wmx-portal');
    if (paletteOriginalStyle === null) palette.removeAttribute('style');
    else palette.setAttribute('style', paletteOriginalStyle);
    studio.insertBefore(palette, paletteNext && paletteNext.parentNode === studio ? paletteNext : null);
    const s = S(palette);
    s.props.forEach(k => palette.style.removeProperty(k));
    s.props.clear(); s.dx = s.dy = 0; s.sized = false; s.panelRestored = false;
    palettePortaled = false;
  }
  const initPanels = () => document.querySelectorAll(PANELS).forEach(watch);
  initPanels();
  /* Panels created after startup must receive the same drag/resize behaviour. */
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(node => {
    if (!(node instanceof Element)) return;
    if (node.matches(PANELS)) watch(node);
    node.querySelectorAll(PANELS).forEach(watch);
  }))).observe(document.documentElement, { childList: true, subtree: true });
  if (studio) studio.addEventListener('toggle', () => { if (studio.open) mountPalette(); else restorePalette(); });
  if (moreOwner) {
    const syncMoreStack = () => { if (moreOwner.hidden) { removeFromStack(moreOwner); S(moreOwner).panelRestored=false; } else { restorePanel(moreOwner); bringToFront(moreOwner); reveal(moreOwner); } };
    new MutationObserver(syncMoreStack).observe(moreOwner, { attributes: true, attributeFilter: ['hidden'] });
    if (!moreOwner.hidden) bringToFront(moreOwner);
  }
  if (studio && studio.open) mountPalette();
  document.querySelectorAll('dialog[open]').forEach(prepare);

  /* Close floating windows whenever navigation changes the active page.
     Keep window geometry preferences; only dismiss the currently open UI. */
  addEventListener('hashchange', () => {
    document.querySelectorAll('dialog[open]').forEach(d => {
      try { d.close() } catch (_) { d.removeAttribute('open') }
    });
    if (studio && studio.open) studio.open = false;
    if (moreOwner) moreOwner.hidden = true;
    document.querySelectorAll('[data-window-panel]').forEach(panel => { panel.hidden = true });
  });

  /* ---- which window and which gesture is under the pointer ---- */
  function pick(e) {
    const t = e.target; if (!(t instanceof Element)) return null;
    let el = t.closest('dialog[open]'), out = 0;
    if (el) { if (SKIP.has(el.id)) return null; if (t === el) out = 7 }
    else {
      /* Non-modal dialogs are ordinary windows: other floating panels must remain usable beside them.
         A modal dialog already makes the rest of the document inert at browser level. */
      el = t.closest(PANELS); if (!el || !visible(el)) return null;
    }
    const x = e.clientX, y = e.clientY;
    /* The explicit resize grip wins, but ordinary controls must never be mistaken for edge handles.
       This check deliberately precedes the perimeter hit-test (especially important on touch). */
    if (t.closest('.wmx-rz')) return { el, mode: 'rz', E: true, S: true };
    if (t.closest(IA)) return null;
    if (t.closest('.wmx-bar')) return { el, mode: 'mv' };
    const r = el.getBoundingClientRect();
    const header = t.closest('header');
    if (header?.parentElement === el && (fixedSize(el) || e.pointerType === 'touch' || y >= r.top + 6 ||
        Math.abs(x - (r.left + r.right)/2) < 54)) return { el, mode: 'mv' };
    // Touch scrolling in content always wins over invisible edge handles.
    if (fixedSize(el) || e.pointerType === 'touch') return null;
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
    return null;
  }

  /* ---- drag and resize ---- */
  let A = null, swallow = null, lastTap = null;
  function startMotion(el) {
    document.documentElement.classList.add('wmx-busy');
    el.classList.add('wmx-moving');
    if (A?.mode!=='pull' && S(el).restore) { S(el).restore = null; sizeIcon(el) }
  }
  function stopMotion(el) {
    el.classList.remove('wmx-moving');
    document.documentElement.classList.remove('wmx-busy');
  }
  // Keep pointer events cheap. Only the newest coordinates are painted each frame.
  function schedule(a) {
    if (a.frame) return;
    a.frame = requestAnimationFrame(() => {
      a.frame = 0;
      if (a.mode==='pull') {
        const distance=Math.max(0,a.y-a.y0);
        a.el.style.translate='0 '+(shelfMotion.resist(distance,320))+'px';
        return
      }
      if (a.mode !== 'pinch') a.bounds=dragBounds(a,a.x,a.y);
      if (a.mode === 'mv') {
        const {L,T} = a.bounds;
        a.el.style.setProperty('translate', (a.tx+L-a.r0.left)+'px '+(a.ty+T-a.r0.top)+'px','important');
      } else commit(a);
    });
  }
  function commit(a) {
    const {L,T,W,H} = a.bounds;
    place(a.el,L,T,W,H);
  }
  function finish(a) {
    cancelAnimationFrame(a.frame);
    if (a.mode === 'mv') {
      if (a.original) a.el.style.setProperty('translate',a.original,a.priority);
      else a.el.style.removeProperty('translate');
    }
    stopMotion(a.el);
    if (!a.el.isConnected || !visible(a.el)) return;
    commit(a);
    remember(a.el);
    swallow = { el:a.el, id:a.id };
  }
  function dragBounds(a,x,y) {
    const r = a.r0, dx = x-a.x0, dy = y-a.y0;
    if (a.mode === 'mv') {
      const b=view(),c=clampRect(r.left+dx,r.top+dy,r.width,r.height,a.el);
      const magnet=(pos,origin,space,travel)=>{
        if(space<32 || Math.abs(travel)<5)return pos;
        for(const stop of [origin+8,origin+space/2,origin+space-8]){
          if(Math.abs(stop-pos)<17)return shelfMotion.snap(pos,stop)
        }
        return pos
      };
      c.L=magnet(c.L,b.L,b.W-r.width,dx);
      c.T=magnet(c.T,b.T,b.H-r.height,dy);
      return c
    }
    // Keep the opposite edge fixed, even when the pointer leaves the viewport.
    const b = view();
    const w = a.W ? Math.min(r.width-dx,r.right-b.L-8) :
      a.E ? Math.min(r.width+dx,b.L+b.W-r.left-8) : r.width;
    const h = a.N ? Math.min(r.height-dy,r.bottom-b.T-8) :
      a.S ? Math.min(r.height+dy,b.T+b.H-r.top-8) : r.height;
    const limitW = a.W ? r.right-b.L-8 : b.L+b.W-r.left-8;
    const limitH = a.N ? r.bottom-b.T-8 : b.T+b.H-r.top-8;
    const c = clampRect(r.left,r.top,
      (a.W||a.E) && Math.abs(dx)>4 ? shelfMotion.snap(w,limitW) : w,
      (a.N||a.S) && Math.abs(dy)>4 ? shelfMotion.snap(h,limitH) : h,a.el);
    if (a.W) c.L = Math.max(b.L+8,r.right-c.W);
    if (a.N) c.T = Math.max(b.T+8,r.bottom-c.H);
    return c;
  }
  addEventListener('pointerdown', e => {
    swallow = null;
    if (A || P || !e.isPrimary || e.button !== 0) return;
    const p = pick(e); if (!p) return;
    const el = p.el;
    settle(el);
    A = { ...p,id:e.pointerId,x0:e.clientX,y0:e.clientY,r0:el.getBoundingClientRect(),
      original:el.style.translate,priority:el.style.getPropertyPriority('translate'),
      tx:S(el).dx,ty:S(el).dy };
    // Reserve only the centre grip of auto-saving windows for pull-down.
    // A header drag anywhere else still moves the window.
    if (p.mode==='mv' && e.pointerType==='touch' && el.matches('#um_dlg,#nx_customizer') &&
        Math.abs(e.clientX-A.r0.left-A.r0.width/2)<44 && e.clientY-A.r0.top<28) {
      A.pull=shelfMotion.gesture(85,65);
      A.pull.add(e.clientY,e.timeStamp);
      A.close=el.querySelector('[data-x],[data-nx-close]');
    }
    if (e.pointerType === 'mouse') e.preventDefault();
  }, true);
  addEventListener('pointermove', e => {
    if (!A) {
      if (!P && e.pointerType==='mouse' && !e.buttons) {
        hoverEvent=e;
        if (!hoverFrame) hoverFrame=requestAnimationFrame(()=>{
          hoverFrame=0;
          if(!A && !P)hover(hoverEvent);
          hoverEvent=null;
        });
      }
      return;
    }
    if (e.pointerId !== A.id) return;
    if (!A.moved) {
      if (Math.hypot(e.clientX-A.x0,e.clientY-A.y0) < (e.pointerType==='touch'?5:3)) return;
      A.moved = true;
      if(A.close && e.clientY-A.y0>Math.abs(e.clientX-A.x0)*1.5)A.mode='pull';
      try { A.el.setPointerCapture(A.id) } catch (_) {}
      startMotion(A.el);
      if (A.mode === 'rz') S(A.el).sized = true;
    }
    if(A.mode==='pull'){
      A.pull.add(e.clientY,e.timeStamp)
    }
    A.x=e.clientX; A.y=e.clientY;
    schedule(A);
  }, {capture:true,passive:true});
  function end(e) {
    if (!A || e.pointerId !== A.id || (e.type==='lostpointercapture' && e.target!==A.el)) return;
    const a = A; A = null;
    if (a.moved) {
      lastTap=null;
      if(a.mode==='pull'){
        cancelAnimationFrame(a.frame);
        const from=a.el.style.translate||'0px 0px';
        a.el.style.translate=a.original;
        stopMotion(a.el);
        swallow={el:a.el,id:a.id};
        // A deliberate flick can finish early. A pause or reversal cancels its momentum.
        const dy=e.clientY-a.y0,threshold=Math.min(115,a.r0.height*.25);
        const flick=dy>60&&a.pull.speed(e.timeStamp)>750&&e.clientY>=a.y-2;
        if(e.type==='pointerup' && (dy>threshold||flick) &&
            Math.abs(e.clientX-a.x0)<dy*.7){
          a.close.click()
        }else if(!reduced.matches && a.el.open){
          settle(a.el);
          const motion=a.el.animate([{translate:from},{translate:'0px 0px'}],
            shelfMotion.timing(185));
          motions.set(a.el,motion);
          motion.onfinish=()=>{if(motions.get(a.el)===motion)motions.delete(a.el)}
        }
        return
      }
      a.bounds = e.type === 'pointerup' ? dragBounds(a,e.clientX,e.clientY) : dragBounds(a,a.x,a.y);
      finish(a);
    } else if (e.type === 'pointerup' && e.pointerType==='touch' && a.mode==='mv') {
      const now = performance.now();
      if (lastTap?.el===a.el && now-lastTap.time<350 &&
          Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<24) {
        reset(a.el); lastTap=null;
      } else lastTap={el:a.el,x:e.clientX,y:e.clientY,time:now};
    }
  }
  for (const event of ['pointerup','pointercancel','lostpointercapture']) addEventListener(event,end,true);
  addEventListener('click', e => {
    const block = swallow; swallow = null;
    if (block && e.detail && block.el.contains(e.target) &&
        (block.id == null || e.pointerId == null || block.id === e.pointerId)) {
      e.stopImmediatePropagation(); e.preventDefault();
    }
  }, true);

  /* mouse cursor hints */
  let hov = null, hoverFrame=0, hoverEvent=null;
  function hover(e) {
    const p = pick(e); let cur = null;
    if (p) {
      if (p.mode === 'mv') cur = 'grab';
      else cur = (p.N || p.S) && !(p.W || p.E) ? 'ns' : (p.W || p.E) && !(p.N || p.S) ? 'ew' : ((p.N && p.W) || (p.S && p.E)) ? 'nwse' : 'nesw';
    }
    if (hov && (!cur || hov !== p.el)) { delete hov.dataset.wmxCur; hov = null }
    if (p && cur && p.el.dataset.wmxCur !== cur) { p.el.dataset.wmxCur = cur; hov = p.el }
  }

  function fitWindow(el) {
    const b=view(), c=clampRect(b.L+8,b.T+8,b.W-16,b.H-16,el);
    S(el).sized=true;
    place(el,c.L,c.T,c.W,c.H);
  }
  // Maximising is temporary. Preserve the original bounds and automatic height.
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-window-size]');
    if(!button)return;
    const el=button.closest('dialog'),s=S(el);
    const before=el.getBoundingClientRect();
    before.speed=shelfMotion.sample(el)?.map(axis=>axis.velocity);
    settle(el);
    if(s.restore){
      const {r,sized}=s.restore;
      s.restore=null;
      s.sized=sized;
      if(!sized)el.style.removeProperty('height');
      const c=clampRect(r.left,r.top,r.width,r.height,el);
      place(el,c.L,c.T,c.W,c.H);
    }else{
      s.restore={r:el.getBoundingClientRect(),sized:s.sized};
      fitWindow(el);
    }
    sizeIcon(el,button);
    reveal(el,before);
  });

  /* double-click the title or grip to put a window back where it started */
  addEventListener('dblclick', e => {
    const p = pick(e); if (!p || p.mode !== 'mv') return;
    e.preventDefault(); reset(p.el);
  }, true);

  /* Pointer use and keyboard focus both promote the actual window. */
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

  /* Keyboard, orientation and visual-viewport changes: temporarily constrain
     windows to what is actually visible, without overwriting their preferred
     geometry. When the keyboard closes or the device rotates back, restore it. */
  function reflowVisibleWindows() {
    for (const el of motions.keys()) settle(el);
    document.querySelectorAll('dialog.wmx-on[open]').forEach(d => {
      if(A?.el===d || P?.el===d)return;
      if(S(d).restore){fitWindow(d);return}
      const s = S(d), r = d.getBoundingClientRect();
      const key = windowKey(d), g = key && validGeometry(saved[key]) ? saved[key] : s.preferred;
      const L = g && Number.isFinite(g.l) ? g.l : r.left;
      const T = g && Number.isFinite(g.t) ? g.t : r.top;
      const W = g && Number.isFinite(g.w) && g.w > 0 ? g.w : r.width;
      const H = g && g.h > 0 ? g.h : r.height;
      const c = clampRect(L, T, W, H);
      place(d, c.L, c.T, c.W, c.H);
    });
    document.querySelectorAll(PANELS).forEach(el => {
      if (A?.el===el || P?.el===el || !visible(el)) return;
      const s = S(el), r = el.getBoundingClientRect();
      /* Keep preferred geometry intact while the viewport temporarily shrinks. */
      const g = s.preferred || (s.preferred = { l: r.left, t: r.top, w: r.width, h: r.height });
      const c = clampRect(g.l, g.t, g.w, g.h, el);
      if (Math.abs(c.L-r.left) > 1 || Math.abs(c.T-r.top) > 1 || c.W < r.width-1 || c.H < r.height-1 || c.W > r.width+1 || c.H > r.height+1)
        place(el, c.L, c.T, c.W, c.H);
    });
  }
  let reflowQueued = false;
  const scheduleReflow = () => {
    if (reflowQueued) return;
    reflowQueued = true;
    requestAnimationFrame(() => { reflowQueued = false; reflowVisibleWindows() });
  };
  addEventListener('resize', scheduleReflow, { passive: true });
  if (vv) {
    vv.addEventListener('resize', scheduleReflow, { passive: true });
    vv.addEventListener('scroll', scheduleReflow, { passive: true });
  }

  /* keyboard: Alt + arrows moves the front pop-up, Alt + Shift + arrows resizes it */
  addEventListener('keydown', e => {
    if (!e.altKey || !/^Arrow(Left|Right|Up|Down)$/.test(e.key)) return;
    if (A || P || e.target.closest?.('input,textarea,select,[contenteditable]')) return;
    const d = stack.slice().reverse().find(visible);
    if (!d || S(d).restore || document.querySelector('dialog:is(#lb,#sc_view)[open]')) return;
    e.preventDefault();
    const r = d.getBoundingClientRect(), k = 24, ax = e.key === 'ArrowLeft' ? -k : e.key === 'ArrowRight' ? k : 0, ay = e.key === 'ArrowUp' ? -k : e.key === 'ArrowDown' ? k : 0;
    let L = r.left, T = r.top, W = r.width, H = r.height;
    if (e.shiftKey && fixedSize(d)) return;
    if (e.shiftKey) { S(d).sized = true; W = Math.min(Math.max(Math.min(260, vw() - 16), W + ax), vw()); H = Math.min(Math.max(Math.min(160, vh() - 16), H + ay), vh()) }
    else { L += ax; T += ay }
    const c = clampRect(L, T, W, H,d); place(d, c.L, c.T, c.W, c.H); remember(d);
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
  const pinchEligible = (t, el) => {
    if (!(t instanceof Element) || !el || fixedSize(el) || t.closest(IA + ',[data-no-window-pinch]')) return false;
    /* Preserve native two-finger scrolling inside scrollable panel/dialog content. */
    for (let n = t; n && n !== el; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (/(auto|scroll)/.test(cs.overflowY + cs.overflowX) &&
          (n.scrollHeight > n.clientHeight + 2 || n.scrollWidth > n.clientWidth + 2)) return false;
    }
    return true;
  };
  const TP = new Map(); let P = null;
  const gap = () => { const [a, b] = [...TP.values()].slice(0, 2); return Math.hypot(a.x - b.x, a.y - b.y) };
  addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    const el = winOf(e.target);
    TP.set(e.pointerId, { x: e.clientX, y: e.clientY, el, eligible: pinchEligible(e.target, el) });
    if (P || TP.size !== 2) return;
    const [a, b] = [...TP.values()];
    if (!a.el || a.el !== b.el || !a.eligible || !b.eligible) return;
    const d0 = gap(); if (d0 < 40) return;
    if (A) end({pointerId:A.id});
    settle(a.el);
    P = { mode: 'pinch', el: a.el, d0, r0: a.el.getBoundingClientRect(), on: false, ids: [...TP.keys()] };
  }, true);
  addEventListener('pointermove', e => {
    const t = TP.get(e.pointerId); if (!t) return;
    t.x = e.clientX; t.y = e.clientY;
    if (!P || !P.ids.every(i => TP.has(i))) return;
    const ratio = gap() / P.d0;
    const ex = ratio > 1 + PZ_DEAD ? ratio - 1 - PZ_DEAD : ratio < 1 - PZ_DEAD ? ratio - 1 + PZ_DEAD : 0;
    if (!P.on) { if (!ex) return; P.on = true; S(P.el).sized = true; startMotion(P.el) }
    const k = Math.max(0.3, 1 + ex * PZ_GAIN), r = P.r0;
    const minW = Math.min(P.el.matches('.scsb') ? 360 : 260, vw() - 16), minH = Math.min(P.el.matches('.scsb') ? 100 : 160, vh() - 16);
    const W = Math.min(Math.max(minW, r.width * k), vw() - 8), H = Math.min(Math.max(minH, r.height * k), vh() - 8);
    const c = clampRect(r.left + (r.width - W) / 2, r.top + (r.height - H) / 2, W, H, P.el);   /* grows and shrinks around its centre */
    P.bounds=c; schedule(P);
    e.preventDefault();
  }, { capture: true, passive: false });
  const pend = e => {
    TP.delete(e.pointerId);
    if (!P || !P.ids.includes(e.pointerId)) return;
    const q = P; P = null;
    if (q.on) finish(q);
  };
  function cancelMotion() {
    if(A) end({pointerId:A.id});
    if(P) pend({pointerId:P.ids[0]});
    TP.clear();
    lastTap=null;
  }
  addEventListener('blur',cancelMotion);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelMotion()});
  document.addEventListener('close',e=>{
    if(A?.el===e.target || P?.el===e.target)cancelMotion();
  },true);
  addEventListener('pointerup', pend, true);
  addEventListener('pointercancel', pend, true);
  /* Only suppress native gestures after a valid window-pinch has actually engaged.
     Ordinary two-finger scrolling/zooming elsewhere remains under browser control. */
  addEventListener('touchmove', e => { if (P && P.on) e.preventDefault() }, { capture: true, passive: false });
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(n => addEventListener(n, e => { if (P && P.on) e.preventDefault() }, { capture: true, passive: false }));
})();

/* Shared press feedback. Never capture a pointer or delay native clicks,
   scrolling, long presses or the showcase swipe gesture. */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const control = 'button:not(:disabled),a[href],[role=menuitem],.shelf-item,#list article[data-open]';
  let press;
  function release(e) {
    if (!press || (e?.pointerId != null && press.id !== e.pointerId)) return;
    const {motion,el} = press;
    press = null;
    if (e?.type === 'pointerup' && !reduced.matches && el.isConnected) shelfMotion.press(el,1);
    else motion.cancel();
  }
  document.addEventListener('pointerdown', e => {
    release();
    if (!e.isPrimary || e.button !== 0 || reduced.matches) return;
    const el = e.target.closest(control);
    if (!el?.animate || el.closest('[aria-disabled="true"],.showcase-track,.wmx-moving')) return;
    const card = el.matches('article,.shelf-item');
    const motion = shelfMotion.press(el,card ? .982 : .956);
    press = {el,id:e.pointerId,x:e.clientX,y:e.clientY,motion};
  }, {capture:true, passive:true});
  document.addEventListener('pointermove', e => {
    if (press?.id === e.pointerId && Math.hypot(e.clientX-press.x,e.clientY-press.y)>8) release();
  }, {capture:true, passive:true});
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    addEventListener(type,release,true);
  }
  addEventListener('scroll',release,true);
  addEventListener('blur',release);
  document.addEventListener('visibilitychange',release);
  reduced.addEventListener('change',release);
})();
