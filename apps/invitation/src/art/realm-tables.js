// 纯本地桌具。画面只依赖厅和桌位，不读取任何牌局信息。
(function (w) {
  'use strict';
  const cache = new Map();
  const mirror = (s, axis = 600) =>
    s + `<g transform="translate(${axis * 2} 0) scale(-1 1)">${s}</g>`;
  // 远沿收窄，近沿向观者展开。对战桌单独拉直两条长边，保留三排牌的净空。
  const ash = [
    'M380 49H820L1017 82L1125 172L1061 228L828 280L600 298L372 280L139 228L75 172L183 82Z',
    'M600 42Q797 43 970 79L989 114L1105 128L1126 210Q932 282 600 284Q268 282 74 210L95 128L211 114L230 79Q403 43 600 42Z',
    'M600 66L863 38L1035 92L1137 191L1096 243L958 249L886 290H314L242 249L104 243L63 191L165 92L337 38Z',
    'M227 14H973L1077 46L1168 178L1150 286L1030 362L925 378H275L170 362L50 286L32 178L123 46Z',
  ];
  function art(hell, index) {
    const i = Number.isInteger(index) && index >= 0 && index <= 3 ? index : 3;
    if (!hell) return w.RealmSky.art(i);
    const play = i === 3,
      theme = 'ash',
      id = `rt-${theme}-${i}-`;
    if (cache.has(id)) return cache.get(id);
    const ink = (name) => `url(#${id}${name})`;
    const use = (name, transform = '', attrs = '') =>
      `<use href="#${id}${name}" transform="${transform}" ${attrs}/>`;
    const grad = (name, colors, axis = 'x') => {
      const radial = axis.startsWith('r'),
        tag = radial ? 'radialGradient' : 'linearGradient';
      const direction = radial
        ? axis.slice(1)
        : axis === 'y'
          ? 'x2="0" y2="1"'
          : axis === 'd'
            ? 'x1="1" x2="0" y2="1"'
            : '';
      return `<${tag} id="${id}${name}" ${direction}>${colors
        .split(' ')
        .map((c, k, a) => {
          const [color, opacity = 1] = c.split('/');
          return `<stop offset="${k / (a.length - 1)}" stop-color="#${color}" stop-opacity="${opacity}"/>`;
        })
        .join('')}</${tag}>`;
    };
    const gold = ink('gold'),
      body = ink('body'),
      carve = ink('carve'),
      eye = ink('eye');
    const dark = '#170d19',
      light = '#ffb75f';
    const dyes = ['923043', '792436', '852039', '64192f'];
    const materials = `
      ${grad('gold', '491a21 c05728 ffbc58 792629 321622 a64020 ffe28a e96a21 59202a')}
      ${grad('body', '0b0a12 463039 211e2a 110e17 50343c 201720 090912 6b3731 190e19')}
      ${grad('carve', 'fff0b2 d89352 975140 482330 241422 793c32', 'd')}
      ${grad('eye', 'fff6b3 ff9d32 e42a13 760d1e 320e19', 'rcx="66%" cy="27%" r="78%"')}
      ${grad('rail', 'ffba5e a4442c 2c1f2a 19131d 372331 110f19 5f3535', 'y')}
      ${grad('felt', `${dyes[i]} 501326 330e20 140c19`, `rcx="50%" cy="18%" r="86%"`)}
      ${grad('backlight', 'ffd077/.7 ff531c/.26 ff4712/0', 'r')}
      ${grad('shade', `130514/.94 090921/.56 090921/0`, 'r')}
      <path id="${id}top" d="${ash[i]}"/>
      <pattern id="${id}nap" patternUnits="userSpaceOnUse" width="13" height="9">
        <path d="M0 1l3 -1M7 4l4 -1M3 8l2 -1" stroke="#ffeac7" stroke-opacity=".07"/>
        <path d="M2 4l4 -1M9 8l3 -1" stroke="#08061b" stroke-opacity=".17"/>
      </pattern>`;

    // 足底反射和接触暗部独立于桌面，脚踵跨过桌签两侧。
    const foot = `
      <path d="M142 204L334 224L253 337L225 398L150 437L165 361L146 311Z" fill="${body}" stroke="${dark}" stroke-width="8"/>
      <path d="M169 292L246 316L183 379L208 328Z" fill="${gold}"/>
      <path d="M224 344L201 390L123 435Q147 366 224 344M242 354L229 409L189 446Q197 382 242 354" fill="${carve}" stroke="${dark}" stroke-width="6"/>
      <path d="M151 403L182 376L177 390L199 378M251 313L228 342L233 325L213 336" stroke="#ff7726" stroke-width="5" fill="none"/>`;
    const feetX = [0, 47, -12][i];
    const base = play
      ? ''
      : `
      <ellipse cx="570" cy="412" rx="555" ry="77" fill="${ink('shade')}"/>
      <path d="M200 202H1000L888 365Q600 410 312 365Z" fill="${body}" stroke="${dark}" stroke-width="9"/>
      ${mirror(`<ellipse cx="${209 + feetX}" cy="442" rx="149" ry="29" fill="${ink('shade')}"/>
        ${use('foot', `translate(${feetX} 534) scale(1 -.21)`, 'opacity=".18"')}
        ${use('foot', `translate(${feetX} 0)`)}`)}
      <ellipse cx="600" cy="287" rx="563" ry="93" fill="${ink('shade')}"/>`;

    // 羊角倒卷穿过铁箍，角纹顺弧面收束。眼窝下留出骨弓与断齿的负形。
    const beast = `<g transform="rotate(${[0, -8, 6, 0][i]} 160 196)">
      <path d="M173 199C48 307 -28 84 76 9C42 108 105 137 179 106Z" fill="${carve}" stroke="${dark}" stroke-width="6"/>
      <path d="M74 16Q2 134 112 189Q35 166 40 94Q44 51 74 16" fill="#ffb552"/>
      <path d="M42 68Q49 59 64 57M33 97Q55 77 67 83M36 128Q55 103 78 101M48 159Q63 121 94 112M67 184Q80 141 115 116" stroke="#482028" stroke-width="5" fill="none"/>
      <path d="M93 206Q91 138 132 110L162 107L128 214Z" fill="${body}" stroke="${gold}" stroke-width="6"/>
      <path d="M117 173C71 86 169 32 236 102Q274 133 287 68Q309 138 249 146L202 130Q135 80 154 167Z" fill="${carve}" stroke="${dark}" stroke-width="6"/>
      <path d="M111 134Q123 34 233 103Q152 56 111 134M249 130Q276 133 288 92Q292 142 249 130" fill="#ffcd77"/>
      <path d="M149 81L161 116M182 75L184 113M211 87L205 123" fill="none" stroke="#50212a" stroke-width="5"/>
      <path d="M89 184L150 120L198 138L236 119L246 179L227 211L250 267L211 305L176 255L129 244Z" fill="${carve}" stroke="${dark}" stroke-width="7"/>
      <path d="M100 190L177 206L191 249L163 233L141 234ZM204 198L239 168L218 221Z" fill="#160d18"/>
      <path d="M126 200L169 211L174 227Q153 234 126 200M217 201L233 184L220 213Z" fill="${eye}"/>
      <path d="M119 166L194 191L229 143L198 218L220 261L186 209Z" fill="#ffcf84"/>
      <path d="M122 175L80 122L152 152L180 105L207 155L243 131L194 192Z" fill="${body}" stroke="${gold}" stroke-width="5"/>
      <path d="M181 123L196 159L185 175L168 153Z" fill="${eye}"/>
      <path d="M189 263L218 270L231 246L235 269L211 289Z" fill="${dark}"/>
      <path d="M139 243L172 253L183 310Q147 287 139 243M227 296L247 272L248 315Z" fill="${carve}" stroke="${dark}" stroke-width="4"/>
    </g>`;
    // 大厅的浅浮雕嵌在毡里；对战时不在信息区放任何纹饰。
    const relics = [
      'M-113 -38Q-39 -61 29 -39L95 -51Q60 -15 86 35Q4 58 -43 35L-120 47Q-85 9 -113 -38ZM-85 -21L24 -25L-75 -15ZM-80 -3L21 -6L-70 3ZM-77 17L-5 11L-62 21Z',
      'M-104 -51Q-97 9 -28 -14L0 -43L28 -14Q97 9 104 -51Q106 26 32 17L0 55L-32 17Q-106 26 -104 -51ZM-14 -6L0 27L14 -6L0 -18Z',
      'M-140 36Q-59 31 -31 -9Q-88 22 -111 -36Q-61 -5 0 -51Q61 -5 111 -36Q88 22 31 -9Q59 31 140 36Q54 50 0 14Q-54 50 -140 36ZM-35 -15L0 2L35 -15L0 -11Z',
    ];
    const crest = play
      ? ''
      : `<g transform="translate(600 165)">
      <path d="${relics[i]}" transform="translate(0 5)" fill="${dark}" opacity=".6"/>
      <path d="${relics[i]}" fill="${gold}" fill-rule="evenodd" opacity=".74"/>
      ${i === 0 ? `<path d="M31 7L18 66L44 50L68 62L58 8" fill="#7e1026"/><circle cx="46" cy="9" r="29" fill="${eye}" stroke="${gold}" stroke-width="4"/>` : ''}
      ${mirror(`<path d="M-311 2Q-247 -7 -158 1Q-239 1 -274 10Z" fill="${gold}" opacity=".64"/>`, 0)}
    </g>`;
    const rail = (x, y, drop, fill, stroke = 'none', width = 0) =>
      use(
        'top',
        `translate(600 ${(play ? 196 : 155) + drop}) scale(${x} ${y}) translate(-600 ${play ? -196 : -155})`,
        `fill="${fill}" stroke="${stroke}" stroke-width="${width}"`,
      );
    const depth = play ? 32 : 71,
      lip = play ? 0.924 : 0.794;
    const shoulders =
      mirror(`<g class="rt-shoulders"><g transform="${play ? 'translate(13 69) scale(.58 .76)' : 'translate(0 0)'}">
      <ellipse cx="180" cy="227" rx="186" ry="92" fill="${ink('shade')}"/>${beast}
    </g></g>`);
    const result = `<svg xmlns="http://www.w3.org/2000/svg" class="rt-art rt-${theme} rt-${i}" viewBox="0 0 1200 420" preserveAspectRatio="none" aria-hidden="true" focusable="false" stroke-linejoin="round">
      <defs>${materials}${play ? '' : `<g id="${id}foot">${foot}</g>`}</defs>
      ${base}
      ${rail(0.973, 1, depth, dark, dark, 8)}
      ${rail(0.984, 1, depth - 6, gold)}
      ${rail(0.989, 1, depth - 14, body, dark, 4)}
      ${rail(0.995, 1, depth * 0.45, dark, gold, 4)}
      ${rail(1, 1, 9, gold, dark, 4)}
      ${rail(1, 1, 0, ink('rail'), gold, 6)}
      ${rail(0.966, play ? 0.959 : 0.889, 1, '#371722', light, 2)}
      ${rail(0.947, lip, 5, ink('felt'), gold, 6)}
      ${rail(0.947, lip, 5, ink('nap'))}
      ${rail(0.903, lip - 0.065, 7, 'none', '#b35035', 1.7)}
      ${crest}${shoulders}
      <g class="rt-glints">
        <ellipse cx="600" cy="${play ? 15 : 53}" rx="365" ry="44" fill="${ink('backlight')}"/>
        ${mirror(`<ellipse cx="${play ? 101 : 152}" cy="${play ? 233 : 216}" rx="45" ry="24" fill="${ink('backlight')}"/>`)}
      </g>
    </svg>`;
    cache.set(id, result);
    return result;
  }
  w.RealmTables = { art };
})(window);
