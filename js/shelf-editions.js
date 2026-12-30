// Self-contained Shelf theme catalogue. The picker requests only small previews.
// Detailed artwork is loaded when a reader chooses an illustrated theme.
window.ShelfEditions = (() => {
  const base = new URL('../assets/themes/', document.currentScript.src);
  const artwork = (key, size = '') => `url(${new URL(key + size + '.webp', base).href})`;

  // [name, key, caption, light, dark, illustration]
  const catalogue = [
    [
      'Apex 07',
      'apex',
      'Motorsport',
      'edeff2 ffffff 191e27 525967 bf3900 304ba8',
      '13161c 232832 f7f8fa bdc3ce ff8a39 80c6fc',
      false,
    ],
    [
      'Folio',
      'folio',
      'Renaissance',
      'f6f1e7 fcf9f2 241d17 655849 8c3123 7d6238',
      '16120f 211b16 efe5d2 b8aa96 e09a7e cfb07a',
      true,
    ],
    [
      'Vespers',
      'vespers',
      'Medieval manuscript',
      'f6f2e7 fffcf2 243250 505975 7e2637 856124',
      '12192b 1b263f f6ecd8 c2cbe4 ecc57b f8afad',
      true,
    ],
    [
      'Cloud Sect',
      'summit',
      'Xianxia',
      'edf1ed f7faf7 1c2e2b 4f6660 246a5a 9c4738',
      '0d1817 152523 e6f0eb a3bdb4 7ec6b0 e39a82',
      true,
    ],
    [
      'Jianghu',
      'jianghu',
      'Martial world',
      'f2ece1 faf6ee 1f1b18 5c5249 9b2c23 74542f',
      '131110 1d1917 f1e8d8 b5a798 dc6b59 c9ae7e',
      true,
    ],
    [
      'Transit',
      'transit',
      'Rail network',
      'f1f4f6 ffffff 11223b 43566f 004faa ac331a',
      '0b1424 162439 f4f8fc b5c8df 81bcff ffaa66',
      false,
    ],
  ];
  const palettes = {},
    skins = {},
    byKey = new Map();
  const colours = (s) => s.split(' ').map((x) => '#' + x);
  for (const [title, key, caption, light, dark, illustrated] of catalogue) {
    palettes[title] = { light: colours(light), dark: colours(dark) };
    skins[title] = [key, caption];
    byKey.set(key, { illustrated });
  }
  function backdrop(key) {
    return key === 'ukiyoe' || key === 'ps1' || byKey.get(key)?.illustrated ? 'on' : null;
  }
  // Keep the top of each painting visible even with wrapped or customised navigation.
  let navObserver;
  function apply(root, key, illustrated) {
    const entry = byKey.get(key);
    const painted = illustrated && (key === 'ukiyoe' || entry?.illustrated);
    if (painted && !navObserver) {
      navObserver = new ResizeObserver(([nav]) => {
        const height = nav.borderBoxSize?.[0]?.blockSize ?? nav.target.offsetHeight;
        root.style.setProperty('--art-inset', Math.round(height) + 'px');
      });
      navObserver.observe(document.getElementById('nav'));
    } else if (!painted && navObserver) {
      navObserver.disconnect();
      navObserver = null;
      root.style.removeProperty('--art-inset');
    }
    root.toggleAttribute('data-edition', !!entry);
    root.toggleAttribute('data-painted', !!painted);
    root.style.setProperty('--edition-art', painted ? artwork(key) : '');
  }
  function preview(name, illustrated) {
    const key = name === 'Ukiyo-e' ? 'ukiyoe' : skins[name]?.[0];
    if (!key) return '';
    if (!illustrated || (key !== 'ukiyoe' && !byKey.get(key).illustrated)) return '';
    return `data-plate="${key}" style="--plate:${artwork(key, '-small')}"`;
  }
  return { palettes, skins, apply, preview, backdrop };
})();
