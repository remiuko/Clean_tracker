// Self-contained illustrations for Shelf. Only generate a plate when the
// edition is selected or its thumbnail is requested. No canvas or timers.
window.ShelfEditions = (() => {
  const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
  const spin = (n, shape) => repeat(n, (i) => `<g transform="rotate(${(i * 360) / n})">${shape(i)}</g>`);
  const stars = (n, colour) =>
    repeat(
      n,
      (i) =>
        `<circle fill="${colour}" cx="${(137 * i + 39) % 711}" cy="${(63 * i * i + 41 * i + 70) % 705}" r="${0.6 + (i % 4) * 0.4}" opacity=".${2 + (i % 7)}"/>`,
    );
  const grad = (id, colours, attrs = 'x2="0" y2="1"') =>
    `<linearGradient id="${id}" ${attrs}>${colours.map((c, i) => `<stop offset="${i / (colours.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const disc = (r, fill, stroke = 'none', width = 1) =>
    `<circle r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const ring = (r, stroke, width) => disc(r, 'none', stroke, width);
  const path = (d, fill, stroke = 'none', width = 1) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const line = (d, colour, width) => path(d, 'none', colour, width);

  // Bathypelagic survey. The bell and ribbons are separate translucent
  // layers so the radial ribs remain visible through the mantle.
  function pelagic(ink, accent, light) {
    const rim = light ? '#007592' : '#acfaff';
    return `<defs>
      ${grad('veil', ['#37dbec', '#3766d7', '#9765f1', '#ff91df'])}
      ${grad('silk', [rim, '#708afa', '#db8dfc', accent])}
      <g id="medusa">
      ${repeat(23, (i) => {
        const x = -116 + i * 10,
          b = 25 + (i % 5) * 11,
          end = 284 + (i % 7) * 42;
        return line(
          `M${x} -28q${-b} 62 8 130t-16 123Q${x - 107} 314 ${x + 60} ${end - 65} ${x - 32} ${end}`,
          'url(#silk)',
          i % 5 ? 1.4 : 3,
        );
      })}
      ${repeat(4, (i) => `<path fill="url(#veil)" stroke="${rim}" stroke-width=".8" opacity=".74" transform="translate(${i * 47 - 84} 0) scale(.8 ${0.72 + i * 0.1})" d="M0 -33C-88 70 100 78 4 178S63 315 -34 410C34 303 -111 285 -20 171S-119 73 0 -33Z"/>`)}
      <path fill="url(#veil)" opacity=".72" stroke="${rim}" stroke-width="4" d="M-176 2C-193 -226 184 -221 176 2Q0 72 -176 2Z"/>
      ${repeat(15, (i) => line(`M0 -163Q${(i - 7) * 29} -139 ${(i - 7) * 24} 8`, rim, i % 3 === 1 ? 2 : 0.7))}
      <ellipse rx="175" ry="31" fill="#7645c3" fill-opacity=".45" stroke="${rim}" stroke-width="3"/>
      ${repeat(14, (i) => line(`M${-175 + i * 25} 0q12 43 25 0`, rim, 2))}
      ${repeat(55, (i) => `<circle cx="${((i * 29) % 270) - 135}" cy="-${18 + ((i * i) % 83)}" r="${1 + (i % 3)}" fill="#f3ffff" opacity=".68"/>`)}
      <path d="M-115 -94Q-55 -172 52 -144Q-48 -151 -115 -94" fill="#e1ffff"/>
      </g></defs>
      ${stars(153, accent)}
      <g transform="translate(382 282)" opacity=".28">
        ${ring(253, ink)}${ring(222, accent)}
        ${spin(60, (i) => line('M0 -248v' + (i % 5 ? 6 : 16), accent, i % 5 ? 1 : 3))}
      </g>
      <use href="#medusa" transform="translate(131 333) rotate(-25) scale(.31)" opacity=".66"/>
      <use href="#medusa" transform="translate(590 130) rotate(36) scale(.22)" opacity=".8"/>
      <use href="#medusa" transform="translate(390 283) rotate(18)"/>
      ${repeat(13, (i) => `<circle cx="${534 + ((i * 39) % 138)}" cy="${359 - i * 19}" r="${3 + (i % 6)}" fill="none" stroke="${rim}" opacity=".7"/>`)}`;
  }

  // A shan shui scroll. Overlapping mineral washes, pine-covered ledges
  // and a pavilion above the cloud line. Fixed seeds keep the ridges still.
  function summit(ink, accent, light) {
    const rock = light ? '#1a4a43' : '#b1ddd0';
    const paper = light ? '#eef3eb' : '#0c201f';
    const pine = `<g id="pine" fill="${rock}">
      <path d="M0 0Q-4 -10 0 -29L1 -42L3 -22L1 0Z"/>
      ${repeat(5, (i) => path(`M0 ${-47 + i * 7}l${-5 - i * 2} ${10 + i}l${6 + i * 2} -3l${6 + i} 2Z`, rock))}</g>`;
    const peak = (
      x,
      y,
      s,
      opacity,
    ) => `<g opacity="${opacity}" transform="translate(${x} ${y}) scale(${s})">
      ${path('M-205 498L-172 338L-119 294L-89 143L-56 124L-47 18L-33 2L35 0L52 36L43 64L54 89L65 184L107 209L126 336L187 498Z', 'url(#wash)')}
      ${repeat(28, (i) => {
        const a = i * 3 - 39,
          b = (i * 71) % 41;
        return line(
          `M${a} ${7 + b}l${-5 - (i % 7)} ${55 + b}l-11 28l${-i % 9} ${119 + (i % 11) * 12}`,
          paper,
          (i % 4) * 0.46 + 0.25,
        );
      })}
      ${repeat(11, (i) => `<use href="#pine" transform="translate(${-50 + 9 * i} 7) scale(${((i % 4) + 1) * 0.17})"/>`)}
      ${repeat(6, (i) => `<use href="#pine" transform="translate(${-87 + i * 7} ${147 - i * 8}) scale(.56)"/>`)}
    </g>`;
    const pavilion = `<g transform="translate(432 242)" fill="${rock}">
      <path d="M-40 0v-6h80v6ZM-29 -6v-27h5v27M-11 -6v-27h4v27M8 -6v-27h4v27M25 -6v-27h5v27"/>
      ${repeat(
        3,
        (i) => `<g transform="translate(0 ${-32 - i * 19}) scale(${1 - i * 0.18})">
        <path d="M-54 -11Q-40 0 -5 -23H5Q40 0 54 -11Q47 0 30 2H-30Q-47 0 -54 -11Z"/>
        <path d="M-24 -10v-12h48v12Z"/></g>`,
      )}
      <path d="M-2 -80L0 -111L2 -80Z"/>
    </g>`;
    return `<defs>${pine}
      <linearGradient id="wash" x2="0" y2="1"><stop stop-color="${rock}"/><stop offset=".84" stop-color="${rock}" stop-opacity="0"/></linearGradient></defs>
      <circle cx="369" cy="181" r="63" fill="${light ? '#c04d35' : '#faad85'}" opacity=".84"/>
      ${peak(580, 123, 1.18, 0.23)}${peak(282, 242, 0.79, 0.22)}${peak(188, 331, 1.05, 0.25)}
      ${peak(531, 294, 1.2, 0.41)}${peak(433, 240, 0.94, 0.81)}${pavilion}
      ${peak(287, 374, 1.6, 0.48)}${peak(665, 385, 1.4, 0.68)}
      ${repeat(19, (i) => `<path opacity=".32" fill="${paper}" d="M${(i * 67) % 390} ${254 + ((i * 73) % 236)}q203 -4 340 -1q-143 4 -340 1"/>`)}
      ${repeat(5, (i) => `<g transform="translate(${150 + i * 25} ${191 - i * 10 + ((i * i) % 17)}) rotate(-12) scale(${0.64 + i * 0.13})">${path('M-15 -7Q-5 -7 0 -1Q8 -7 17 -4Q5 -3 0 2Q-5 -4 -15 -7', ink)}</g>`)}`;
  }

  // Three exposures of one landscape on a strip of 35 mm stock.
  function rushes(ink, accent) {
    const frame = (i) => `<g transform="translate(0 ${i * 259})">
      <rect width="338" height="242" rx="4" fill="url(#sky${i})"/>
      <g clip-path="url(#gate)">
        <circle cx="${215 - i * 43}" cy="${120 + i * 29}" r="64" fill="#ffebb4"/>
        ${repeat(5, (j) => path(`M0 ${140 + j * 8}h338v${1 + j}H0Z`, ['#e87d54', '#e65223', '#c64341'][i]))}
        ${path('M0 129L24 134L56 102L87 112L106 95L129 124L141 115L225 161L247 144L264 153L321 116L338 131V242H0Z', '#833d4b')}
        ${path('M0 146L44 128L84 144L116 135L162 164L211 179L246 160L297 148L338 158V242H0Z', '#402542')}
        ${path('M0 149Q156 270 338 153V242H0Z', '#161622')}
        ${repeat(36, (j) => path(`M${j * 10} ${153 + Math.round(52 * Math.sin(j / 11)) - ((j * j) % 13)}l-5 19h3l-7 15h18l-7 -15h3Z`, '#161622'))}
        ${line('M205 70l10 6 10 -6M240 60l5 4 5 -4', '#331a2c', 2)}
      </g>
      <text transform="translate(-8 75) rotate(-90)" fill="#ffba68" font-size="11" font-family="monospace">&#9654;  0${i + 1} A</text>
      <text transform="translate(347 126) rotate(90)" fill="#ffba68" font-size="10" font-family="monospace">SHELF  400</text>
    </g>`;
    return `<defs><clipPath id="gate"><rect width="338" height="242" rx="4"/></clipPath>
      ${grad('sky0', ['#cc5960', '#ffcb75', '#ff8a48'])}${grad('sky1', ['#492349', '#fc7240', '#feb939'])}${grad('sky2', ['#131030', '#914465', '#fb7b40'])}
      </defs>
      <g transform="translate(360 259) rotate(17) translate(-169 -381)">
        <rect x="-52" y="-10" width="442" height="787" fill="#141115" stroke="#473437" stroke-width="2"/>
        ${repeat(23, (i) => [-43, 362].map((x) => `<rect x="${x}" y="${i * 34}" width="20" height="15" rx="4" fill="${ink}" opacity=".69"/>`).join(''))}
        ${repeat(3, frame)}
      </g>
      <g transform="translate(360 259)">${spin(4, () => line('M-231 -159v-72h72', accent, 3))}
      ${line('M-20 0h40M0 -20v40', '#fffbe5', 2)}${ring(11, '#fffbe5')}</g>`;
  }

  // Airmail. Two perforated stamps and a cancellation mark.
  function post(ink, accent, light) {
    const stamp = (
      x,
      y,
      angle,
      s,
      c,
      subject,
      num,
    ) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${s})">
      <rect x="-155" y="-190" width="310" height="380" fill="#fbf1d5" stroke="#fbf1d5" stroke-width="14" stroke-dasharray="10 10"/>
      <rect x="-135" y="-170" width="270" height="340" fill="${c}"/>
      <rect x="-126" y="-160" width="252" height="320" stroke="#fbf1d5" stroke-width="2" fill="none"/>
      <g fill="#fbf1d5" font-family="serif">
      <text y="-119" font-size="24" letter-spacing="4" text-anchor="middle">PAR AVION</text>
      <text x="-110" y="149" font-size="51">${num}</text>
      <text x="-35" y="141" font-size="16" letter-spacing="3">AIR MAIL</text>
      ${disc(115, '#fbf1d5')}${ring(110, c, 2)}
      ${repeat(28, (i) => {
        const w = Math.round(Math.sqrt(106 ** 2 - (i * 7 - 97) ** 2));
        return line(`M${-w} ${i * 7 - 97}h${w * 2}`, c, 0.9);
      })}
      ${subject(c)}</g></g>`;
    return (
      stamp(
        242,
        264,
        -17,
        0.95,
        '#bf4c32',
        (c) => path('M-104 9L-52 -60L-33 -36L0 -95L83 29L33 0L0 -51L-26 -11L-47 -30L-78 19Z', c),
        '15',
      ) +
      stamp(
        448,
        269,
        12,
        1,
        '#145577',
        (c) => `<g transform="rotate(32)">
      ${path('M0 -105Q-13 -98 -12 -48L-96 -4V12L-11 -6L-6 64L-35 85V93L0 86L35 93V85L6 64L11 -6L96 12V-4L12 -48Q13 -98 0 -105Z', c)}
      ${line('M-7 -72Q0 -80 7 -72M0 -64V63M-86 1L-14 -25M86 1L14 -25', '#fbf1d5', 2)}
      </g>`,
        '80',
      ) +
      `<g transform="translate(288 368) rotate(-14)" opacity=".88">
      ${ring(79, '#29243b', 5)}${ring(68, '#29243b', 2)}${ring(50, '#29243b', 2)}
      <text text-anchor="middle" font-family="monospace" font-weight="bold" font-size="20" fill="#29243b" y="6">&#10022; JUL 04 &#10022;</text>
      ${repeat(5, (i) => line(`M76 ${i * 13 - 26}q40 -25 80 0t80 0t80 0`, '#29243b', 4))}</g>`
    );
  }

  // [name, key, caption, light, dark, illustration, 24px insignia]
  const catalogue = [
    [
      'Apex 07',
      'apex',
      'Motorsport',
      'edeff2 ffffff 191e27 525967 bf3900 304ba8',
      '13161c 232832 f7f8fa bdc3ce ff8a39 80c6fc',
      null,
      'M5 3v18M5 4q4 -2 8 0t8 0v10q-4 2 -8 0t-8 0M6 9q3 -2 7 0t7 0M10 4v9M16 5v9',
    ],
    [
      'Moon Pool',
      'pelagic',
      'Deep sea survey',
      'ddf7f7 f4ffff 062c40 395c73 006780 5842ba',
      '06172d 0e2744 e1faff a2c6d9 67f4f5 d3a8ff',
      pelagic,
      'M3 12a9 9 0 0 1 18 0Q12 16 3 12ZM7 14c-5 3 2 4 -2 7M12 14c-5 3 2 4 -2 8M17 14c-5 3 2 4 -2 7M9 7l1 -1',
    ],
    [
      'Folio',
      'folio',
      'Renaissance',
      'f7f3e9 fffdf5 26251f 655d50 932f22 6b5331',
      '211e1b 2b2823 f2ead7 cdc1ab f3a18b d8b474',
      null,
      'M12 22V7M12 17Q2 13 5 9Q9 7 10 15M12 17Q22 13 19 9Q15 7 14 15M12 14Q6 8 12 2Q18 8 12 14M7 18H17M8 21L12 18L16 21',
    ],
    [
      'Vespers',
      'vespers',
      'Illuminated codex',
      'f6f2e7 fffcf2 243250 505975 7e2637 856124',
      '12192b 1b263f f6ecd8 c2cbe4 ecc57b f8afad',
      null,
      'M3 21V13Q3 7 12 2Q21 7 21 13V21ZM7 21V15Q7 12 12 10Q17 12 17 15V21M12 11V21M12 5L14 7L12 9L10 7Z',
    ],
    [
      'Cloud Sect',
      'summit',
      'Xianxia',
      'eef3eb fafbf6 193732 43655b 9f372c 186958',
      '0c201f 152e2c e5f4ec b2cfc4 f6a38c 8cd8c0',
      summit,
      'M2 19L9 6L15 17M12 12L16 5L22 19M4 19H20M6 12L9 10L12 12M2 5H6',
    ],
    [
      'Rushes',
      'rushes',
      '35 mm cinema',
      'f5eee8 fffcf9 271e1b 665650 b33112 655196',
      '191417 2a2125 fff6e7 d6bfae ff7956 ffcb71',
      rushes,
      'M2 9V3H8M16 3H22V9M22 15V21H16M8 21H2V15M9 8L16 12L9 16Z',
    ],
    [
      'Calibre',
      'calibre',
      'Watchmaking',
      'ebefee fafdfc 1b2f37 4b626b 104e65 8d4119',
      '0e181f 17262f f1f6f8 a7bec8 9ce1f1 f8bb7a',
      null,
      'M21 13A9 9 0 1 1 3 13A9 9 0 1 1 21 13M12 1V4M10 1H14M12 6V8M12 18V20M5 13H7M17 13H19M9 10L12 13L17 8',
    ],
    [
      'Par Avion',
      'post',
      'Postal archive',
      'f8ecd5 fff7e7 24324a 645849 ab3028 155b85',
      '182935 253b49 fff4d6 d4c6a9 ff9480 8dd2fa',
      post,
      'M2 5H22V19H2ZM3 6L12 13L21 6M2 18L9 11M22 18L15 11',
    ],
    [
      'Atelier',
      'atelier',
      'Haute couture',
      'faf9f7 ffffff 151515 636060 211c1e 903653',
      '141315 1c1b1e f6f3ee c9c3c5 f9edea e4a1bd',
      null,
      'M12 2L21 11L12 22L3 11ZM3 11H21M12 2V22M7 7L12 11L17 7',
    ],
    [
      'Transit',
      'transit',
      'Rail network',
      'f1f4f6 ffffff 11223b 43566f 004faa ac331a',
      '0b1424 162439 f4f8fc b5c8df 81bcff ffaa66',
      null,
      'M4 16V6Q4 3 8 3H16Q20 3 20 6V16Q20 18 18 18H6Q4 18 4 16ZM4 11H20M7 14V15M17 14V15M8 18L5 22M16 18L19 22M12 3V11',
    ],
  ];
  const palettes = {},
    skins = {},
    byKey = new Map(),
    cache = new Map();
  const colours = (s) => s.split(' ').map((x) => '#' + x);
  const url = (body, size) =>
    'url(data:image/svg+xml;base64,' +
    btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">${body}</svg>`) +
    ')';
  for (const [title, key, caption, light, dark, draw, icon] of catalogue) {
    palettes[title] = { light: colours(light), dark: colours(dark) };
    skins[title] = [key, caption];
    byKey.set(key, {
      title,
      draw,
      icon: url(
        `<path d="${icon}" stroke="black" stroke-linejoin="round" stroke-width="1.8" fill="none"/>`,
        24,
      ),
    });
  }
  function art(key, light) {
    const id = key + light;
    if (!cache.has(id)) {
      const { title, draw } = byKey.get(key);
      const [, , ink, , accent] = palettes[title][light ? 'light' : 'dark'];
      cache.set(id, url(draw(ink, accent, light), 720));
    }
    return cache.get(id);
  }
  function backdrop(key) {
    const entry = byKey.get(key);
    if (entry && !entry.draw) return null;
    if (['main', 'custom', 'github'].includes(key)) return null;
    return key === 'rushes' ? 'off' : 'on';
  }
  function apply(root, bg, key, light, illustrated) {
    const entry = byKey.get(key);
    root.toggleAttribute('data-edition', !!entry);
    root.style.setProperty('--edition-mark', entry?.icon || '');
    bg.style.setProperty('--edition-art', entry?.draw && illustrated ? art(key, light) : '');
  }
  function preview(name, light, illustrated) {
    const key = skins[name]?.[0];
    if (!key) return '';
    const { draw, icon } = byKey.get(key);
    const photo = draw && illustrated;
    return `data-plate="${key}" ${photo ? '' : 'data-plain'} style="--plate:${photo ? art(key, light) : 'none'};--mark:${icon}"`;
  }
  return { palettes, skins, apply, preview, backdrop };
})();
