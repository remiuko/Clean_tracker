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

  // Motorsport. Mirror the suspension, slicks and sidepods around
  // the centreline of the chassis, then turn the car into the apex.
  function apex(ink, accent) {
    const half = `
      <path fill="#12151c" stroke="#414750" stroke-width="2" d="M10 -131L86 -154V-138L10 -121M10 -79L85 -132V-115L10 -65M0 91L80 124V158L0 133"/>
      ${[-162, 88].map((y) => `<g transform="translate(62 ${y})"><rect width="43" height="80" rx="8" fill="url(#rubber)"/><path d="M6 4V76M37 4V76" stroke="#ff8630" stroke-width="2"/><path d="M11 2V78M32 2V78" stroke="#111"/></g>`).join('')}
      <path d="M8 -219H98L103 -173L61 -187L14 -177Z" fill="#181a22" stroke="#ff681b" stroke-width="3"/>
      ${repeat(3, (i) => line(`M11 ${-211 + i * 10}L58 ${-217 + i * 10}L95 ${-209 + i * 10}`, '#eee', 1.5))}
      ${path('M0 -203L12 -201L26 -69L62 -32L65 48L38 128L22 187H0Z', 'url(#paint)', '#ffa12c', 2)}
      ${path('M26 -40L53 -20L52 7L33 0Z M28 33L63 3L40 98L21 118Z', '#252834')}
      ${line('M56 16L36 82L23 94M3 -183L11 -90', '#fff', 3)}
      ${path('M10 148H42L75 174V210H0Z', '#14161d')}
      ${line('M0 175H75M0 200H73', '#ff7627', 6)}
    `;
    return `<defs>
      ${grad('rubber', ['#191a20', '#424552', '#1a1c21'], 'x2="1" y2="0"')}
      ${grad('paint', ['#fff6b3', '#ff9827', '#ff5015', '#b52c12'], 'x2="1" y2="0"')}
      <pattern id="flag" width="24" height="24" patternUnits="userSpaceOnUse"><path fill="${ink}" d="M0 0h12v12H0zM12 12h12v12H12z"/></pattern>
      <g id="side">${half}</g></defs>
      <g transform="translate(357 279) rotate(42)">
        <g opacity=".23">${repeat(15, (i) => line(`M${-260 + i * 37} ${-471 + (i % 3) * 150}v${310 + (i % 5) * 90}`, ink, i % 4 === 0 ? 3 : 1))}</g>
        <path d="M-163 -485V-70Q-163 289 235 343" fill="none" stroke="${accent}" stroke-width="36"/>
        <path d="M-163 -485V-70Q-163 289 235 343" fill="none" stroke="#fff" stroke-width="28" stroke-dasharray="24 24"/>
        <path d="M125 -310H179V254H125Z" fill="url(#flag)" opacity=".42"/>
        ${line('M116 -312V490M-130 -370V82Q-130 223 102 304', ink, 3)}
        <use href="#side"/><use href="#side" transform="scale(-1 1)"/>
        <ellipse cy="-12" rx="25" ry="55" fill="#0e131d" stroke="#ff9b28" stroke-width="5"/>
        ${disc(19, '#f6eecc', '#272936', 3)}
        ${path('M-18 -5H18L15 -15H-15Z', '#293b56')}
        ${line('M0 -63V-35M-26 -16Q0 -54 26 -16', '#626677', 6)}
        <text y="78" fill="white" font-family="sans-serif" font-style="italic" font-size="33" font-weight="900" text-anchor="middle">07</text>
      </g>`;
  }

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

  // Vienna Secession. A solar eye in a tessellated, gilded halo.
  function aureole(ink, accent, light) {
    const gold = ['#8d6322', '#cf9b48', '#ffe399', '#b48431', '#ffecad'];
    return `<defs>${grad('leaf', gold, 'x2="1" y2=".65"')}
      <g id="tile">${path('M0 -216L14 -169H-14Z', 'url(#leaf)')}
      <circle cy="-227" r="5" fill="#fff2ba"/></g>
      <g id="curl">${line('M0 0C100 -66 116 71 45 64S18 -21 62 9S44 51 42 29', '#d4a647', 5)}
      <circle cx="42" cy="29" r="6" fill="#64ada2"/></g></defs>
      <g transform="translate(361 266)">
        ${spin(48, (i) => line('M0 -242v-' + [114, 36, 66, 9][i % 4], accent, i % 6 ? 1 : 5))}
        ${disc(239, light ? '#fff0c8' : '#2a2419', 'url(#leaf)', 5)}
        ${ring(233, accent)}${spin(36, (i) => '<use href="#tile"/>')}
        ${disc(164, '#122e2a', 'url(#leaf)', 6)}
        ${spin(28, (i) => `<rect x="-10" y="-153" width="20" height="${i % 2 ? 20 : 32}" fill="${gold[i % 5]}"/><circle cy="-143" r="5" fill="${i % 2 ? '#306258' : '#ab5026'}"/>`)}
        ${disc(113, 'url(#leaf)', '#fcdf9b', 4)}
        ${path('M-185 0Q-16 -154 185 0Q16 155 -185 0', '#fff2c7', '#181c18', 8)}
        ${disc(74, '#185348', '#111f1b', 6)}${spin(32, (i) => line('M0 -69v' + (i % 2 ? 19 : 29), gold[i % 5], 3))}
        ${disc(38, '#101916', '#fadb8c', 3)}<circle cx="-16" cy="-16" r="11" fill="#fff9cd"/>
        ${[-1, 1]
          .map(
            (s) => `<g transform="scale(${s} 1)" stroke-linecap="round">
          ${line('M150 79Q305 72 253 310Q219 427 59 423M236 341Q267 275 365 271', 'url(#leaf)', 8)}
          <use href="#curl" transform="translate(254 139) rotate(-74)"/>
          <use href="#curl" transform="translate(251 261) rotate(-135) scale(1.2)"/>
          <use href="#curl" transform="translate(85 421) rotate(-100) scale(1.55)"/>
        </g>`,
          )
          .join('')}
        ${repeat(7, (i) => `<path stroke="url(#leaf)" stroke-width="2" d="M${i * 30 - 90} 240v${i % 2 ? 65 : 124}"/><rect x="-9" y="-9" width="18" height="18" transform="translate(${i * 30 - 90} ${i % 2 ? 305 : 364}) rotate(45)" fill="${gold[i % 5]}"/>`)}
      </g>`;
  }

  // An original miniature RPG overworld, on a four-pixel grid.
  function checkpoint(ink, accent, light) {
    const dark = '#302350',
      lilac = '#8261b8',
      face = '#ffcb99',
      turf = '#91f9bd';
    const tower = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
      ${path('M-5 0h10v28h-10z', face)}${path('M1 0h4v28H1z', lilac)}
      ${path('M-7 0v-2h2v-3h2v-4h2v-5h2v5h2v4h2v3h2v2z', dark)}
      ${path('M-3 -2h-2v-2h2v-4h2v5h-2zM0 -14v-6h10v1H8v2H1v3z', '#ff6089')}
      ${path('M-3 3h2v5h-2zM2 3h2v5h-2zM-3 11h2v5h-2z', dark)}</g>`;
    return `<g shape-rendering="crispEdges" transform="scale(4)">
      ${repeat(39, (i) => path(`M${(71 * i + 25) % 173} ${(i * 47 + 8) % 144}h1v1h-1z`, ink))}
      ${repeat(17, (i) => {
        const w = Math.round(Math.sqrt(17 * 17 - (i - 8) ** 2 * 4) * 2);
        return path(
          `M${121 - w} ${20 + i * 4}h${w * 2}v${i > 11 ? 2 : 4}H${121 - w}z`,
          i < 10 ? '#ffda8f' : '#ff987c',
        );
      })}
      ${repeat(7, (i) => path(`M${13 + ((i * 61) % 118)} ${32 + ((i * 23) % 62)}h8v-2h7v-3h12v3h5v2h12v1H${13 + ((i * 61) % 118)}z`, light ? '#fbffff' : '#a680db'))}
      ${tower(65, 60, 0.8)}${tower(96, 47, 1.1)}${tower(81, 36, 1.5)}${tower(120, 57, 0.85)}
      ${path('M54 78V66h3v-4h4v4h8v-4h4v4h25v-4h4v4h8v-4h4v4h10v12Z', face)}
      ${path('M81 79V68h2v-3h6v3h2v11zM58 71h2v4h-2zM108 71h2v4h-2z', dark)}
      ${path('M34 78h110v6h-6v9h-8v9h-6v8h-6v8h-4v-15h-5v6H99v9h-5v5h-6v9h-4v-17h-6v-5H66v-6h-8v-9h-6v8h-5V91h-7v-7h-6Z', dark)}
      ${repeat(15, (i) => path(`M${39 + i * 7} 83h4v${5 + ((i * 7) % 13)}h-3v-3h-1z`, i % 2 ? lilac : '#583e95'))}
      ${repeat(8, (i) => path(`M${[40, 49, 56, 112, 119, 128, 133, 137][i]} 78v-5h2v-5h2v-6h2v6h2v5h2v5z`, i % 2 ? '#186475' : '#31ad95'))}
      ${path('M34 78h110v3H34z', turf)}${path('M34 81h110v3H34z', '#27a698')}
      ${path('M61 78h11v68h-2v-4h-4v12h-2v-20h-3zM101 78h6v52h-3v7h-3z', '#56c4ee')}
      ${path('M61 78h2v46h-2zM66 91h1v18h-1zM101 78h2v39h-2zM70 108h1v20h-1z', '#dbffff')}
      ${repeat(10, (i) => path(`M${22 + ((i * 41) % 132)} ${97 + ((i * 11) % 69)}h3v4h-1v2h-1v-2h-1z`, lilac))}
      ${repeat(7, (i) => path(`M${10 + ((i * 27) % 163)} ${41 + ((i * 33) % 102)}h1v2h2v1h-2v2h-1v-2h-2v-1h2z`, accent))}
    </g>`;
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

  // Delft faience. A cobalt heron, reed bed and repeating floral border.
  function delft(ink, accent, light) {
    const blue = '#124693',
      china = '#fcfbef';
    return `<defs>
      ${grad('glaze', ['#fffef4', '#deecf7', '#fffdf5', '#c6deed'], 'x2=".85" y2=".55"')}
      <g id="sprig">${line('M0 0Q-15 -22 0 -60', blue, 2)}
        ${repeat(4, (i) => path(`M-7 ${-9 - i * 10}q${i % 2 ? 24 : -24} -6 ${i % 2 ? 21 : -21} -21q${i % 2 ? -16 : 16} 6 ${i % 2 ? -21 : 21} 21`, blue))}
      </g>
      <g id="bloom">${spin(6, () => `<ellipse cy="-9" rx="5" ry="9" fill="${blue}" stroke="${china}"/>`)}${disc(5, china, blue, 2)}</g></defs>
      <g transform="translate(368 264)">
        ${disc(258, 'url(#glaze)', blue, 4)}${ring(251, blue, 2)}${ring(241, blue, 8)}
        ${spin(
          24,
          (i) => `<g transform="translate(0 -209)">
          <use href="#bloom"/>${path('M0 -20Q25 -43 27 -16Q19 -29 0 -20M0 21Q17 -2 27 16Q11 12 0 21', blue)}
        </g>`,
        )}
        ${ring(186, blue, 2)}${ring(180, blue, 5)}${ring(172, blue)}
        ${disc(161, 'url(#glaze)')}
        ${repeat(8, (i) => line(`M${-121 + i * 8} ${90 + i * 7}h${234 - i * 15}`, blue, i % 3 ? 1 : 2))}
        ${[-126, -98, 90, 119].map((x, i) => `<use href="#sprig" transform="translate(${x} 86) rotate(${i * 7 - 10}) scale(1 ${1 + (i % 3) * 0.6})"/>`).join('')}
        ${path('M-49 104L-37 40L-20 38L-39 50L-46 106H-62ZM1 91L-9 40L3 39L-2 48L5 93H-11Z', blue)}
        ${path('M74 -76C-7 -139 -46 -73 -14 -43C53 21 -57 -51 -101 62C-24 53 87 65 7 -47Q-19 -88 74 -76Z', china, blue, 4)}
        ${path('M17 -85Q-41 -71 -95 -116Q-40 -83 2 -103L27 -92L114 -68Z M3 0Q-44 -31 -89 63Q-21 47 3 0', blue)}
        ${repeat(6, (i) => line(`M${-5 - i * 5} ${-3 + i * 2}Q-49 32 ${-83 + i * 8} 56`, china, 1.5))}
        <circle cx="7" cy="-92" r="4" fill="white"/>
        <use href="#bloom" transform="translate(-100 -30) scale(1.5)"/><use href="#bloom" x="81" y="-9"/>
      </g>`;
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

  // Electro-mechanical pinball. Chrome rails, illuminated inserts,
  // star burst bumpers and flippers, drawn on both sides of the playfield.
  function tilt(ink, accent, light) {
    const pink = '#ff54b8',
      mint = '#53efee',
      gold = '#ffd452',
      base = '#261241';
    const rail = 'M-40 -185C-237 -248 -290 -9 -212 97L-99 207';
    return `<defs>
      ${grad('chrome', ['#f6ffff', '#9a9ace', '#fff', '#291957', '#302a65', '#9a81d1'])}
      <radialGradient id="steel" cx=".36" cy=".27" r=".77">
      ${['#fff', '#dcfaff', '#8786c6', '#221449', '#311c60', '#c5eefa'].map((c, i) => `<stop offset="${i / 5}" stop-color="${c}"/>`).join('')}</radialGradient>
      <g id="bumper">
        ${disc(76, base, 'url(#chrome)', 6)}${ring(68, pink, 5)}
        ${spin(20, (i) => `<circle cy="-57" r="4" fill="${i % 2 ? gold : '#fff'}"/>`)}
        ${disc(48, pink, '#fdadf3', 3)}
        ${path('M0 -46L10 -15L44 -15L17 5L28 37L0 17L-28 37L-17 5L-44 -15H-10Z', gold, base, 4)}
      </g></defs>
      ${stars(120, accent)}
      <g transform="translate(360 264) rotate(-9)">
      ${[-1, 1]
        .map(
          (s) => `<g transform="scale(${s} 1)">
        ${line(rail, base, 31)}${line(rail, 'url(#chrome)', 24)}${line(rail, base, 16)}${line(rail, mint, 3)}
        ${repeat(5, (i) => path(`M-311 ${-68 + i * 34}l24 -11 24 11v14l-24 -11 -24 11Z`, i % 2 ? pink : gold, base, 2))}
        <use href="#bumper" transform="translate(-145 -81)"/>
        ${path('M-175 35L-121 4L-151 70L-118 53L-149 137L-144 84L-183 99Z', gold, base, 4)}
        ${path('M-157 171Q-160 128 -116 151L-31 211Q-15 239 -47 237L-147 195Z', pink, base, 6)}
        ${line('M-136 166L-46 223', mint, 9)}
        <circle cx="-134" cy="170" r="10" fill="url(#chrome)"/>
      </g>`,
        )
        .join('')}
      <use href="#bumper" transform="translate(0 -141) scale(.64)"/>
      ${spin(12, (i) => path('M0 -105L-6 -70H6Z', i % 2 ? mint : pink))}
      ${disc(62, 'url(#steel)', base, 3)}
      <ellipse cx="-19" cy="-28" rx="19" ry="10" fill="#fff" transform="rotate(-18)"/>
      ${line('M-37 32Q-9 56 42 16', pink, 4)}
      </g>`;
  }

  // [name, key, caption, light, dark, illustration, 24px insignia]
  const catalogue = [
    [
      'Apex 07',
      'apex',
      'Motorsport',
      'edeff2 ffffff 191e27 525967 bf3900 304ba8',
      '13161c 232832 f7f8fa bdc3ce ff8a39 80c6fc',
      apex,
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
      'Aureole',
      'aureole',
      'Vienna Secession',
      'f6edd6 fffbf1 302416 66573f 855309 116055',
      '141d19 23322b fcf0d3 d2c39d f1c165 6dd3bc',
      aureole,
      'M2 12Q12 1 22 12Q12 23 2 12ZM16 12a4 4 0 1 1 -8 0a4 4 0 1 1 8 0ZM12 2V4M5 4L6 6M19 4L18 6M12 20V22',
    ],
    [
      'Save Point',
      'checkpoint',
      'Pixel quest',
      'f3e6ff fffaff 322048 674c81 7639a6 006361',
      '211b40 322754 fff3e1 d6c5f9 ffc581 79efc1',
      checkpoint,
      'M3 6H6V3H10V6H14V3H18V6H21V12H18V15H15V18H12V21H11V18H8V15H5V12H3ZM7 8H9',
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
      'Delft',
      'delft',
      'Porcelain',
      'edf4ff fffef8 12326e 455f8e 154bb0 126b7d',
      '0b2052 15346b fffef3 b9d4f7 99d4ff f4dfb0',
      delft,
      'M12 8C4 -1 20 -1 12 8C21 0 25 14 16 12C26 20 11 26 12 16C8 26 -3 16 8 12C-2 13 3 0 12 8ZM14 12a2 2 0 1 1 -4 0a2 2 0 1 1 4 0Z',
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
      'Tilt!',
      'tilt',
      'Pinball hall',
      'fce5f5 fff8fd 3b134a 734465 a9136e 056775',
      '1b0e33 321951 fff6ff e0c3f9 ff78d2 5cebf8',
      tilt,
      'M13 2L3 14H11L9 22L21 9H13ZM4 5H6M5 4V6M18 19H22M20 17V21',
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
  function apply(root, bg, key, light) {
    const entry = byKey.get(key);
    root.toggleAttribute('data-edition', !!entry);
    root.style.setProperty('--edition-mark', entry?.icon || '');
    bg.style.setProperty('--edition-art', entry ? art(key, light) : '');
  }
  function preview(name, light) {
    const key = skins[name]?.[0];
    return key
      ? `data-plate="${key}" style="--plate:${art(key, light)};--mark:${byKey.get(key).icon}"`
      : '';
  }
  return { palettes, skins, apply, preview };
})();
