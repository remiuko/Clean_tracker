// Self-contained Shelf theme catalogue. The picker requests only small previews.
// Detailed artwork is loaded when a reader chooses an illustrated theme.
window.ShelfEditions = (() => {
  const base = new URL('../assets/themes/', document.currentScript.src);
  const artwork = (key, size = '') => `url(${new URL(key + size + '.webp', base).href})`;

  // [name, key, caption, light, dark, illustration, 24px insignia]
  const catalogue = [
    [
      'Apex 07',
      'apex',
      'Motorsport',
      'edeff2 ffffff 191e27 525967 bf3900 304ba8',
      '13161c 232832 f7f8fa bdc3ce ff8a39 80c6fc',
      false,
      'M5 3v18M5 4q4 -2 8 0t8 0v10q-4 2 -8 0t-8 0M6 9q3 -2 7 0t7 0M10 4v9M16 5v9',
    ],
    [
      'Folio',
      'folio',
      'Renaissance',
      'f7f3e9 fffdf5 26251f 655d50 932f22 6b5331',
      '211e1b 2b2823 f2ead7 cdc1ab f3a18b d8b474',
      true,
      'M12 22V7M12 17Q2 13 5 9Q9 7 10 15M12 17Q22 13 19 9Q15 7 14 15M12 14Q6 8 12 2Q18 8 12 14M7 18H17M8 21L12 18L16 21',
    ],
    [
      'Vespers',
      'vespers',
      'Medieval manuscript',
      'f6f2e7 fffcf2 243250 505975 7e2637 856124',
      '12192b 1b263f f6ecd8 c2cbe4 ecc57b f8afad',
      true,
      'M3 21V13Q3 7 12 2Q21 7 21 13V21ZM7 21V15Q7 12 12 10Q17 12 17 15V21M12 11V21M12 5L14 7L12 9L10 7Z',
    ],
    [
      'Cloud Sect',
      'summit',
      'Xianxia',
      'eef3eb fafbf6 193732 43655b 9f372c 186958',
      '0c201f 152e2c e5f4ec b2cfc4 f6a38c 8cd8c0',
      true,
      'M2 19L9 6L15 17M12 12L16 5L22 19M4 19H20M6 12L9 10L12 12M2 5H6',
    ],
    [
      'Jianghu',
      'jianghu',
      'Martial world',
      'f4eee3 fffaf1 251d19 65554c a5231b 824917',
      '161315 241f20 fff5e6 d3c1b0 ff7561 eac481',
      true,
      'M21 3L19 10L9 18L6 15L14 5ZM4 12L12 20M7 17L3 21M14 10L9 15',
    ],
    [
      'Orrery',
      'orrery',
      'Celestial atlas',
      'edf0f7 f8faff 172344 526080 344990 885318',
      '0b1127 151f3d f6eedf c3cee9 f9ce7b a4caff',
      true,
      'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12ZM2 16L22 8M8 3Q18 12 16 21M16 3Q6 12 8 21',
    ],
    [
      'Iris',
      'iris',
      'Art Nouveau',
      'f9f0dc fff9eb 172f31 55554b 00615b 95412c',
      '0b2326 163235 fff3d6 d4ceae f1c381 88d8bc',
      true,
      'M12 22V12M12 13Q5 8 12 2Q19 8 12 13ZM12 14Q11 6 3 7Q3 14 12 14ZM12 14Q13 6 21 7Q21 14 12 14ZM12 21Q4 20 4 16Q10 16 12 21ZM12 21Q20 20 20 16Q14 16 12 21Z',
    ],
    [
      'Calibre',
      'calibre',
      'Watchmaking',
      'ebefee fafdfc 1b2f37 4b626b 104e65 8d4119',
      '0e181f 17262f f1f6f8 a7bec8 9ce1f1 f8bb7a',
      false,
      'M21 13A9 9 0 1 1 3 13A9 9 0 1 1 21 13M12 1V4M10 1H14M12 6V8M12 18V20M5 13H7M17 13H19M9 10L12 13L17 8',
    ],
    [
      'Atelier',
      'atelier',
      'Haute couture',
      'faf9f7 ffffff 151515 636060 211c1e 903653',
      '141315 1c1b1e f6f3ee c9c3c5 f9edea e4a1bd',
      false,
      'M12 2L21 11L12 22L3 11ZM3 11H21M12 2V22M7 7L12 11L17 7',
    ],
    [
      'Transit',
      'transit',
      'Rail network',
      'f1f4f6 ffffff 11223b 43566f 004faa ac331a',
      '0b1424 162439 f4f8fc b5c8df 81bcff ffaa66',
      false,
      'M4 16V6Q4 3 8 3H16Q20 3 20 6V16Q20 18 18 18H6Q4 18 4 16ZM4 11H20M7 14V15M17 14V15M8 18L5 22M16 18L19 22M12 3V11',
    ],
  ];
  const palettes = {},
    skins = {},
    byKey = new Map();
  const colours = (s) => s.split(' ').map((x) => '#' + x);
  const url = (body, size) =>
    'url(data:image/svg+xml;base64,' +
    btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">${body}</svg>`) +
    ')';
  for (const [title, key, caption, light, dark, illustrated, icon] of catalogue) {
    palettes[title] = { light: colours(light), dark: colours(dark) };
    skins[title] = [key, caption];
    byKey.set(key, {
      illustrated,
      icon: url(
        `<path d="${icon}" stroke="black" stroke-linejoin="round" stroke-width="1.8" fill="none"/>`,
        24,
      ),
    });
  }
  function backdrop(key) {
    if (['main', 'custom', 'github'].includes(key)) return null;
    return byKey.has(key) && !byKey.get(key).illustrated ? null : 'on';
  }
  // Keep the top of each painting visible even with wrapped or customised navigation.
  let navObserver;
  function apply(root, key, illustrated) {
    const entry = byKey.get(key);
    const painted = entry?.illustrated && illustrated;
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
    root.style.setProperty('--edition-mark', entry?.icon || '');
    root.style.setProperty('--edition-art', painted ? artwork(key) : '');
  }
  function preview(name, illustrated) {
    const key = skins[name]?.[0];
    if (!key) return '';
    const entry = byKey.get(key);
    const photo = entry.illustrated && illustrated;
    return `data-plate="${key}" ${photo ? '' : 'data-plain'} style="--plate:${photo ? artwork(key, '-small') : 'none'};--mark:${entry.icon}"`;
  }
  return { palettes, skins, apply, preview, backdrop };
})();
