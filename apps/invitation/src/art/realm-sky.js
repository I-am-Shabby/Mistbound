// 天穹桌：一张由双翼托住的星盘。靛蓝玻璃、金胎、翼骨和星轨分别绘制。
(function (w) {
  'use strict';
  const cache = new Map();
  const times = (n, fn) => Array.from({ length: n }, (_, k) => fn(k)).join('');
  const pair = (s) => `${s}<g transform="translate(1200 0) scale(-1 1)">${s}</g>`;
  const shapes = [
    'M600 28C464 28 443 54 294 58C250 104 162 94 99 165C177 212 215 274 420 271Q524 270 600 306Q676 270 780 271C985 274 1023 212 1101 165C1038 94 950 104 906 58C757 54 736 28 600 28Z',
    'M600 66C544 9 342 10 273 79Q155 88 110 164Q147 240 260 242C380 311 473 237 600 311C727 237 820 311 940 242Q1053 240 1090 164Q1045 88 927 79C858 10 656 9 600 66Z',
    'M600 36L828 36Q900 95 1010 87L1105 182Q1048 192 974 241L772 297Q675 281 600 305Q525 281 428 297L226 241Q152 192 95 182L190 87Q300 95 372 36Z',
    'M600 7Q733 19 882 7C988 0 959 52 1063 61C1089 135 1150 147 1150 209C1150 259 1093 289 1075 331C972 341 1007 393 863 387Q720 377 600 399Q480 377 337 387C193 393 228 341 125 331C107 289 50 259 50 209C50 147 111 135 137 61C241 52 212 0 318 7Q467 19 600 7Z',
  ];
  function art(i) {
    if (cache.has(i)) return cache.get(i);
    const play = i === 3,
      id = `sky-${i}-`,
      cy = play ? 203 : 162;
    const p = (n) => `url(#${id}${n})`,
      use = (n, t = '', style = '') => `<use href="#${id}${n}" transform="${t}" ${style}/>`;
    function grad(n, stops, axis = '') {
      const tag = axis === 'r' ? 'radialGradient' : 'linearGradient';
      return `<${tag} id="${id}${n}" ${axis === 'y' ? 'x2="0" y2="1"' : ''}>${stops
        .split(' ')
        .map((s, k, a) => {
          const [c, o = 1] = s.split('/');
          return `<stop offset="${k / (a.length - 1)}" stop-color="#${c}" stop-opacity="${o}"/>`;
        })
        .join('')}</${tag}>`;
    }
    const gold = p('gold'),
      ivory = p('ivory'),
      gleam = p('gleam'),
      blue = p('blue');
    const defs = `${grad('gold', '804826 ffd788 fff7d4 bc7330 ffeeaa e0aa4a 8d572e fce194 fffae0 b97834')}
${grad('ivory', 'fff6d9 fffefa dce9fa aebbd9 667ba1 2d476a', 'y')}
${grad('gleam', 'fffef8 fff1aa/.76 ffe18d/.24 f6d569/.06 f6d569/0', 'r')}
${grad('blue', 'd7ffff 6feaff 2886c4 1a427f 131d4f', 'y')}
${grad('tile', 'fffacd 7fd7ef 546bc3 302965 0b213d', 'y')}
${grad('pool', ['317aac 245d9b 143761 10203f 071c33', '50a695 24778e 13466a 0b2c52 111936', '5b74b7 435897 243876 1d2656 131638', '347097 205785 163964 0c264b 08192e'][i], 'r')}
${grad('mist', 'fff8da/.85 c1eeff/.3 75a9ea/.1 76c9f3/0', 'r')}
<path id="${id}rim" d="${shapes[i]}"/>
<path id="${id}star" d="M0 -26Q2 -2 18 0Q2 1 0 26Q-2 1 -18 0Q-2 -2 0 -26Z" fill="#fff6bd"/>
<g id="${id}pendant"><path d="M0 0V36" stroke="#eac274" stroke-width="4"/><path d="M0 26 Q35 62 0 98 Q-35 62 0 26Z" fill="${blue}" stroke="${gold}" stroke-width="6"/><path d="M0 34L6 61L0 86L-8 59Z" fill="#e9ffff"/>${use('star', 'translate(0 102) scale(.49)')}</g>
<g id="${id}wheel">${times(24, (k) => `<path transform="rotate(${15 * k})" d="M-4 -106L0 ${k % 3 ? -135 : -168}L4 -106L0 -81Z" fill="#ffe7a1"/>`)}<circle r="100" fill="none" stroke="#ffeac5" stroke-width="2"/><circle r="76" fill="none" stroke="#fcd78d" stroke-width="6"/><circle r="61" fill="none" stroke="#ffedca" stroke-width="2"/></g>
<g id="${id}wing">${w.RealmWings.art(id)}</g>`;
    const shape = (x, y, h, fill, stroke = 'none', size = 0) =>
      use(
        'rim',
        `translate(600 ${cy + h}) scale(${x} ${y}) translate(-600 ${-cy})`,
        `fill="${fill}" stroke="${stroke}" stroke-width="${size}"`,
      );
    const wings = pair(
      `<g class="sky-wing"><g transform="${play ? 'translate(-65 -86) scale(.76 .96)' : ['translate(-31 -297) scale(1.03 1.23)', 'translate(0 -256) scale(1.08 1.15) rotate(-7 385 380)', 'translate(-24 -222) scale(.99 1.05) rotate(6 385 380)'][i]}"><ellipse cx="233" cy="245" rx="258" ry="245" fill="${p('mist')}"/>${use('wing')}</g></g>`,
    );
    const support = play
      ? ''
      : `<ellipse cx="600" cy="448" rx="476" ry="65" fill="${p('mist')}" opacity=".55"/>
<g class="sky-orbit"><ellipse cx="600" cy="399" rx="445" ry="43" stroke="${gold}" fill="none" stroke-width="5"/><ellipse cx="600" cy="402" rx="409" ry="35" stroke="#ffffd7" fill="none" stroke-width="2"/>${use('star', 'translate(174 412)')}${use('star', 'translate(944 424) scale(.7)')}</g>
${pair(`<path d="M123 192Q351 289 600 233V390Q344 366 123 192Z" fill="${p('tile')}" stroke="${gold}" stroke-width="8"/>
${times(6, (k) => `<path d="M0 0 Q8 40 24 53Q48 39 48 0Q26 -29 0 0Z" fill="${k % 2 ? blue : ivory}" stroke="${gold}" stroke-width="5" transform="translate(${254 + k * 57} ${227 + k * 13}) rotate(12)"/>`)}
<path d="M69 137C162 327 388 368 600 414L600 360Q219 296 69 137Z" fill="${ivory}" stroke="${gold}" stroke-width="9"/>${use('pendant', 'translate(227 282) scale(.85)')}${use('pendant', 'translate(302 319) scale(.64)')}`)}`;
    const frame = `${shape(1, 0.99, play ? 24 : 48, '#0c2043', gold, 8)}${shape(1, 1, play ? 16 : 34, ivory, gold, 8)}${shape(1, 1, 6, '#705133', gold, 8)}${shape(1, 1, 0, ivory, '#ffe8a1', 5)}${shape(0.954, play ? 0.95 : 0.865, 3, p('pool'), gold, 9)}${shape(0.921, play ? 0.911 : 0.771, 3, 'none', '#f7d49c', 2)}`;
    const starmap = `<clipPath id="${id}cut">${shape(0.944, play ? 0.94 : 0.845, 3, 'white')}</clipPath><g clip-path="${p('cut')}">
${times(76, (k) => `<circle cx="${139 + ((k * 349) % 912)}" cy="${10 + ((k * k * 37 + k * 11) % (play ? 390 : 290))}" r="${k % 4 === 0 ? 1.8 : 0.91}" fill="#ffffdd" opacity=".${3 + (k % 6)}"/>`)}
<g transform="translate(600 ${cy}) scale(1 ${play ? 0.81 : 0.36})" opacity="${play ? 0.28 : 0.62}">
${times(3, (k) => `<ellipse rx="372" ry="${215 - k * 9}" transform="rotate(${k * 34 - 34})" stroke="#f5cc85" stroke-width="2" fill="none"/>`)}${use('wheel', 'scale(1.53)')}
</g>${pair(`${use('star', `translate(338 ${cy - 26}) scale(.56)`)}${use('star', `translate(284 ${cy + 30}) scale(.38)`)}<ellipse cx="194" cy="${cy}" rx="219" ry="117" fill="${p('mist')}" opacity=".5"/>`)}
</g>`;
    const emblems = [
      `<circle r="48" fill="${gold}"/><circle cx="-10" cy="-11" r="33" fill="#fff4b1"/>`,
      `<path d="M-61 -38Q-2 -15 61 -38Q54 6 7 14L7 32L45 48H-45L-7 32V14Q-54 6 -61 -38Z" fill="${gold}"/>`,
      `<path d="M0 -62C23 -24 73 -16 56 23Q39 50 6 26L23 53H-23L-6 26Q-40 50 -56 23C-73 -16 -23 -24 0 -62Z" fill="${gold}"/>`,
    ];
    const center = play
      ? ''
      : `<g transform="translate(600 ${cy})"><ellipse rx="147" ry="93" fill="#0b2954" opacity=".43"/>${use('wheel', 'scale(.98 .6)')}${emblems[i]}</g>`;
    const prow =
      pair(`<g transform="${play ? 'translate(7 31) scale(.88 1)' : 'translate(16 0)'}" class="sky-fin">
<path d="M18 17C29 168 36 264 301 305C181 245 231 178 144 130Q71 100 18 17Z" fill="${ivory}" stroke="${gold}" stroke-width="6"/>
<path d="M24 52Q63 233 272 292Q106 221 24 52M41 80Q126 184 137 185L170 247Z" fill="#7898bd" opacity=".7"/>
<path d="M11 82C116 254 153 87 226 204C156 160 185 269 300 305C144 294 108 238 11 82Z" fill="${gold}" stroke="#866031" stroke-width="3"/>
<path d="M53 148Q173 229 265 292Q165 266 53 148" fill="#174375"/>
<path d="M7 49Q70 167 161 165Q202 161 221 203" fill="none" stroke="#fff7d6" stroke-width="5"/>
<g transform="translate(159 204) rotate(-28)"><path d="M0 -89C22 -46 46 -38 42 3Q38 38 0 85Q-38 38 -42 3C-46 -38 -22 -46 0 -89Z" fill="${gold}" stroke="#ffeab7" stroke-width="3"/><path d="M0 -62Q61 7 0 57Q-61 7 0 -62Z" fill="${blue}" stroke="#835534" stroke-width="4"/><ellipse rx="47" ry="67" fill="${p('mist')}"/>${use('star', 'scale(1.1)')}</g></g>`);
    const shine = pair(
      `<g class="sky-spark"><ellipse cx="172" cy="${play ? 231 : 198}" rx="83" ry="72" fill="${gleam}" opacity=".55"/>${use('star', `translate(178 ${play ? 211 : 201}) scale(.78)`)}${use('star', `translate(58 ${play ? 5 : -95}) scale(.6)`)}</g>`,
    );
    const result = `<svg xmlns="http://www.w3.org/2000/svg" class="rt-art rt-sky rt-${i}" viewBox="0 0 1200 420" preserveAspectRatio="none" aria-hidden="true" focusable="false" stroke-linejoin="round"><defs>${defs}</defs>${wings}${support}${frame}${starmap}${center}${prow}${shine}</svg>`;
    cache.set(i, result);
    return result;
  }
  w.RealmSky = { art };
})(window);
