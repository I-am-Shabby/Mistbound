// 没有点燃的蜡烛 · One local clock for cuts, camera and actors. Never sample the game RNG.
(() => {
  'use strict';
  const players = new WeakMap();
  let serial = 0;
  const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
  const ramp = (t, a = 0, b = 1) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  const ease = (t, a, b) => {
    const x = ramp(t, a, b);
    return x * x * (3 - 2 * x);
  };
  const move = (x, y) => `translate(${x} ${y})`;
  const zoom = (k, x = 640, y = 360) => `${move(x, y)} scale(${k}) ${move(-x, -y)}`;
  const spin = (a, x, y) => `rotate(${a} ${x} ${y})`;
  const group = (key, body) => `<g data-rf="${key}">${body}</g>`;
  const path = (d, color, stroke = 'none', width = 1) =>
    `<path d="${d}" fill="${color}" stroke="${stroke}" stroke-width="${width}"/>`;
  const line = (d, color, width = 1) => path(d, 'none', color, width);
  const rect = (x, y, w, h, color, r = 0) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"/>`;
  const oval = (x, y, w, h, color) =>
    `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${color}"/>`;
  const label = (x, y, size, words, color, extra = '') =>
    `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" fill="${color}" ${extra}>${words}</text>`;
  const paint = (name) => `url(#rfID-${name})`;
  const bg = (color) => rect(-200, -160, 1680, 1040, color);
  const ink = '#0a101e',
    dark = '#151f32',
    cold = '#476079',
    gold = '#fbc788',
    milk = '#fff0ce';
  function gradient(name, colors, axis = 'vertical') {
    const tag = axis === 'glow' ? 'radialGradient' : 'linearGradient';
    const dir = axis === 'vertical' ? 'x2="0" y2="1"' : '';
    return (
      `<${tag} id="rfID-${name}" ${dir}>` +
      colors
        .map(
          (c, i) =>
            `<stop offset="${i / (colors.length - 1)}" stop-color="${c.slice(0, 7)}" stop-opacity="${c.length > 7 ? Number(c.slice(7)) : 1}"/>`,
        )
        .join('') +
      `</${tag}>`
    );
  }
  function definitions() {
    return `<defs>
      ${gradient('rainSky', [ink, '#376681', '#b77f7d'])}
      ${gradient('heading', ['#070b19.95', '#0a101e.68', '#0a101e0'])}
      ${gradient('amber', ['#ffda99.85', '#efa458.32', '#dc74400'], 'glow')}
      ${gradient('room', ['#492d37', '#d67950', '#ffcc80'])}
      ${gradient('wall', ['#121d32', '#43536a', '#1d2335'], 'across')}
      ${gradient('floor', ['#543640', '#211b2a', ink])}
      ${gradient('wax', ['#f48868', '#ffdfb5', '#fa9c76'], 'across')}
      ${gradient('cream', ['#ab6059', '#ffe5ba', '#fcb58a', '#834452'], 'across')}
      ${gradient('glass', ['#416381', '#263c54', '#151e30'])}
      ${gradient('dawn', ['#3b83ae', '#8fd2da', '#ffdfba', '#847da0'])}
      ${gradient('cloud', ['#fffce4', '#ffe5cb', '#d2c5ce', '#8c9dc0'])}
      ${gradient('whale', ['#fffdec', '#f5f4e6', '#c6dde0', '#88b2ca', '#7398b1'])}
      ${gradient('light', ['#fffbd6.9', '#fff6cc.35', '#fff6cc0'], 'glow')}
      ${gradient('shade', ['#03071a0', '#03071a.05', '#02040f.68'], 'glow')}
      ${gradient('red', ['#dc3b59.6', '#d225400'], 'glow')}
      ${gradient('blue', ['#3f83d5.7', '#3566c000'], 'glow')}
      <pattern id="rfID-rain" width="267" height="324" patternUnits="userSpaceOnUse">
        ${repeat(28, (i) => line(`M${(i * 157) % 267} ${(i * i * 7) % 324} l-5 27`, '#c4eaff', (i % 3) * 0.45 + 0.4))}
      </pattern>
      <pattern id="rfID-glassDrops" width="335" height="280" patternUnits="userSpaceOnUse">
        ${repeat(
          11,
          (i) =>
            `<g transform="translate(${(i * 127) % 335} ${(i * i * 57) % 280}) scale(${0.35 + (i % 4) * 0.25})">` +
            path('M0 -42C2 -7 -9 -5 -6 3Q1 13 7 3C11 -4 1 -12 0 -42', '#14283c') +
            line('M-3 -5Q-6 3 2 4', '#bbdfeb', 2) +
            '</g>',
        )}
      </pattern>
      <filter id="rfID-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>
    </defs>`;
  }
  function skyline(seed, color, ht) {
    return repeat(17, (i) => {
      const x = i * 94 - 120,
        y = ht + (((i + seed) * 139) % 217);
      return (
        rect(x, y, 92, 760, color) +
        rect(x + 14, y - 17, 44, 19, color) +
        line(`M${x + 20} ${y}v-57`, color, 3) +
        repeat(36, (j) =>
          (j * 17 + i * 7 + seed) % 13 < 5
            ? rect(
                x + 9 + (j % 4) * 20,
                y + 17 + Math.floor(j / 4) * 26,
                12,
                7,
                j % 3 === 0 ? '#e8af77' : '#547d92',
              )
            : '',
        )
      );
    });
  }
  const rain = () =>
    group('rain', `<g opacity=".28">${rect(-140, -400, 1680, 1300, paint('rain'))}</g>`);
  const lamp = (x, y) =>
    oval(x, y, 330, 350, paint('amber')) +
    line(`M${x} -80V${y - 55}`, ink, 6) +
    path(`M${x - 88} ${y}q72 -35 69 -64h38q-2 28 69 64Z`, ink) +
    oval(x, y, 88, 11, gold) +
    oval(x, y + 2, 25, 12, milk);
  const knob = (x, y) =>
    rect(x - 16, y - 45, 32, 135, '#513e40', 9) +
    oval(x, y, 20, 20, '#b07250') +
    rect(x - 7, y - 10, 109, 20, '#d89b64', 9) +
    rect(x - 6, y - 8, 105, 4, milk, 2) +
    oval(x, y + 51, 6, 10, ink);

  function city() {
    return (
      bg(paint('rainSky')) +
      oval(570, 438, 650, 500, paint('amber')) +
      group('far', skyline(2, '#29364b', 168)) +
      group(
        'near',
        skyline(5, '#101c2a', 330) +
          rect(552, 364, 82, 35, '#cc774b') +
          rect(557, 367, 72, 28, milk) +
          rect(605, 364, 4, 37, ink) +
          oval(600, 380, 150, 163, paint('amber')),
      ) +
      rain() +
      group('drops', rect(-80, -326, 1500, 1180, paint('glassDrops'))) +
      group(
        'frame',
        rect(101, 0, 38, 800, ink) + rect(1056, 0, 66, 800, ink) + rect(0, 647, 1400, 100, ink),
      )
    );
  }
  function home() {
    const box =
      line('M535 504L639 376L725 490M663 510L641 377L766 488', gold, 5) +
      path('M494 486l174 30 116 -34 -149 -17Z', milk) +
      path('M494 486l174 30v145l-174 -36Z', '#cf8a6c') +
      path('M668 516l116 -34v143l-116 36Z', '#96565a') +
      path('M490 484l178 28 121 -33v24l-121 35 -178 -30Z', '#ffdeac') +
      path('M573 496l26 5v147l-26 -6ZM706 504l19 -5v143l-19 7Z', '#a33d48') +
      line('M566 498L686 472M602 468L729 501', '#a33d48', 9) +
      oval(541, 565, 16, 16, gold) +
      line('M527 564h28M541 550v28', '#9f4f4d', 2);
    return (
      bg(paint('wall')) +
      rect(285, -50, 735, 850, ink) +
      rect(312, -30, 684, 825, paint('room')) +
      oval(705, 315, 412, 527, paint('amber')) +
      rect(335, 582, 655, 160, paint('floor')) +
      group(
        'door',
        rect(310, -45, 672, 850, '#462d35') +
          rect(311, -45, 38, 840, '#824949') +
          rect(310, -45, 5, 840, gold) +
          knob(835, 374),
      ) +
      group(
        'guest',
        path(
          'M-100 840V-20H510L528 42Q628 81 628 164L580 411L471 377L488 279L455 713L492 820Z',
          ink,
        ) +
          path('M513 45Q597 62 620 147L577 347L540 330L563 205L512 218L534 173Z', '#263045') +
          line('M514 41Q649 74 615 225L589 332', '#e1996d', 4) +
          path(
            'M554 332l40 -41 64 50q19 19 19 39l-4 31q-6 8 -14 0q-12 14 -19 4q-13 7 -21 -2l-27 -24Z',
            '#bd7660',
          ) +
          line('M618 392l2 21m14 -20l6 21m15 -27l5 23', '#753f44', 4) +
          group('box', box) +
          group(
            'reach',
            path('M562 86Q721 74 738 193L872 327L829 384L647 249L584 204Z', dark) +
              path('M857 320l32 10q47 -22 79 19l18 33 -70 8 -37 -12 -40 -3Z', '#c07762') +
              line('M906 359l35 -7 18 12M917 367l28 -3 16 13', '#804747', 3),
          ),
      )
    );
  }
  function supper() {
    const person =
      path('M-100 708V200Q170 206 342 329L375 454L302 720Z', ink) +
      path(
        'M173 403L242 243C175 124 260 62 327 69Q398 69 411 166L435 207L414 214L418 232L394 233L414 249L405 274Q398 281 345 269L334 355Z',
        ink,
      ) +
      line('M403 137l9 33 23 37 -20 7M402 274l-52 -5', '#e48e63', 3);
    const arm =
      path('M177 387Q272 321 341 441L482 340L533 405L320 557L195 530Z', dark) +
      path(
        'M476 352L504 293L524 279L631 254Q650 254 640 265L573 294L579 304L577 339L516 393Z',
        ink,
      ) +
      line('M501 300L521 280L632 253', gold, 3);
    return (
      bg(paint('room')) +
      lamp(640, 95) +
      rect(0, 468, 1280, 271, paint('floor')) +
      `<g filter="${paint('soft')}">` +
      person +
      `<g transform="translate(1280 0) scale(-1 1)">` +
      person +
      oval(243, 104, 54, 59, ink) +
      group('accuse', arm) +
      '</g>' +
      group('reply', arm) +
      '</g>' +
      path('M-90 515L1390 510V850H-90Z', '#211c2b') +
      repeat(2, (i) => {
        const x = 440 + i * 400;
        return (
          path(`M${x - 72} 492q15 80 72 74t72 -74Z`, '#8d605a') +
          oval(x, 492, 72, 13, '#e3a976') +
          line(`M${x - 89} 455l166 36m-160 -48l160 48`, ink, 5)
        );
      }) +
      group(
        'third',
        path('M505 815V645Q510 611 573 609H707Q770 614 775 645V815Z', ink) +
          rect(532, 633, 216, 13, '#443040', 6),
      )
    );
  }
  function shut() {
    return (
      bg(paint('wall')) +
      rect(344, -32, 607, 900, ink) +
      rect(367, -40, 556, 850, paint('room')) +
      lamp(658, 216) +
      rect(0, 592, 1310, 280, paint('floor')) +
      group('spill', path('M368 592H920L1350 806H-40Z', '#eea86a')) +
      group(
        'panel',
        rect(365, -80, 556, 670, '#192133') +
          rect(398, -36, 490, 583, '#263043') +
          rect(413, -45, 460, 577, '#1c2437') +
          knob(823, 329) +
          rect(912, -10, 9, 611, '#4d3d43'),
      ) +
      rect(369, 590, 551, 3, gold) +
      group('black', bg('#040815'))
    );
  }
  function birthday() {
    const digits = 'M512 293C512 211 636 229 605 296Q595 318 515 381H616M737 381V242L649 335H766';
    const berries = repeat(6, (i) => {
      const x = [404, 480, 791, 865, 557, 726][i],
        y = [479, 443, 443, 479, 500, 500][i];
      return (
        `<g transform="translate(${x} ${y}) rotate(${i % 2 ? 12 : -14})">` +
        path('M-41 0C-56 48 60 46 40 -8Q0 -100 -41 0', '#a93445') +
        path('M-31 -4Q-19 -38 1 -39L-16 -23Z', '#ff9168') +
        repeat(10, (j) =>
          oval(((j * 19) % 50) - 24, Math.floor(j / 3) * 11 - 14, 1.6, 3, '#ffbf79'),
        ) +
        '</g>'
      );
    });
    return (
      bg(ink) +
      group(
        'distant',
        rect(254, -90, 760, 570, paint('glass')) +
          skyline(0, dark, 230) +
          rect(288, -30, 32, 544, ink) +
          rect(810, -30, 21, 544, ink) +
          oval(668, 355, 449, 325, paint('amber')),
      ) +
      group(
        'cake',
        rect(315, 488, 650, 320, paint('cream')) +
          oval(640, 485, 325, 89, '#ffcfa1') +
          path(
            'M315 490C333 563 387 537 406 591S442 574 455 563Q525 554 557 572C588 573 551 647 600 647S616 571 656 570Q743 578 785 561C815 564 791 612 827 612S840 546 875 548Q954 535 965 488L965 449H315Z',
            '#ffdfb3',
          ) +
          oval(640, 468, 325, 86, '#fff1ce') +
          oval(640, 461, 288, 70, '#f4c59b') +
          oval(630, 457, 280, 72, '#ffe6bc') +
          repeat(16, (i) =>
            oval(343 + i * 39.5, 476 + Math.sin((i * Math.PI) / 15) * 68, 24, 21, '#fff0cb'),
          ) +
          line('M559 388v72M710 388v72', '#874d41', 10) +
          line(digits, '#8e4441', 49) +
          line(digits, paint('wax'), 43) +
          line(digits, '#ffe8c7', 4) +
          berries +
          group(
            'wicks',
            line('M563 222q4 -18 -6 -33M737 221q-3 -14 6 -32', '#171423', 5) +
              line('M559 194l-2 -5M740 195l3 -6', '#ede2c5', 3),
          ),
      ) +
      group(
        'title',
        rect(0, 0, 1280, 214, paint('heading')) +
          label(640, 113, 39, '没有点燃的蜡烛', milk, 'letter-spacing="7"') +
          line('M398 98h39M842 98h39', gold, 2),
      )
    );
  }
  function phone() {
    return (
      bg(paint('floor')) +
      repeat(9, (i) => line(`M${i * 221 - 472} 850l660 -957`, '#322733', 4)) +
      `<g transform="rotate(-9 640 360)">` +
      rect(403, -165, 477, 921, '#050a14', 51) +
      rect(399, -163, 478, 900, cold, 55) +
      rect(405, -163, 466, 894, '#090d19', 52) +
      rect(418, -157, 440, 871, '#192639', 40) +
      group(
        'screen',
        rect(418, -157, 440, 871, paint('glass'), 40) +
          label(638, 103, 32, '家里', milk) +
          line('M420 130H856', '#597793', 2) +
          rect(450, 180, 321, 73, '#586f84', 22) +
          label(610, 228, 28, '回来就把门关上。', '#edfaff') +
          rect(441, 450, 386, 81, '#192b42', 24) +
          label(578, 502, 32, '今天我过生日', milk) +
          group('caret', rect(685, 468, 3, 44, '#badff8')) +
          path('M775 470l26 40 -26 -10 -25 10Z', '#b6deea') +
          rect(555, 686, 157, 6, '#dcf4f6', 3),
      ) +
      path('M420 -30L690 -30 418 414Z', '#b0d3e713') +
      '</g>' +
      group('reflection', oval(698, 328, 265, 392, '#07152277'))
    );
  }
  function elevator() {
    return (
      bg(paint('wall')) +
      repeat(4, (i) => line(`M${[193, 217, 1064, 1088][i]} -20v800`, ink, 4)) +
      rect(327, 145, 626, 406, ink, 22) +
      rect(335, 152, 610, 389, '#84828a', 16) +
      rect(338, 155, 604, 384, '#353c4c', 16) +
      rect(356, 174, 568, 350, '#080d15', 11) +
      path('M356 174H920L356 318Z', '#3d4b5a42') +
      group('arrow', path('M453 415V302L413 342V304L466 247L519 304V343L481 302V415Z', '#ff9372')) +
      oval(674, 346, 288, 269, '#b14d321a') +
      group('number', label(706, 427, 214, '12', '#ff8c66', 'font-family="monospace"')) +
      line('M0 619H1280M640 619V800', ink, 13) +
      line('M0 627H1280', '#7f8181', 2)
    );
  }
  function cat() {
    return group(
      'cat',
      group(
        'tail',
        path(
          'M533 468Q448 520 398 416C359 353 412 312 443 343Q449 356 430 360C395 356 410 457 524 426Z',
          ink,
        ),
      ) +
        path(
          'M472 528L488 466C475 337 601 373 640 417L704 473L685 565L663 569L651 498L619 488L589 488L555 536L568 571L521 573L509 526Z',
          ink,
        ) +
        path('M516 400Q590 360 651 424Q566 385 516 400', '#b98666') +
        group(
          'head',
          path(
            'M630 438L634 372L681 410L724 403L755 360L758 441L780 470L746 500L722 504L700 518L655 482Z',
            ink,
          ) +
            path('M652 441l36 6 -12 10 -16 -4ZM725 439l20 -15 -9 18Z', '#ffda80') +
            line('M681 488l-71 8M680 477l-74 -2M738 465l53 -18M740 474l62 -8', cold, 1.7),
        ),
    );
  }
  function alley() {
    return (
      bg(paint('glass')) +
      skyline(2, '#192b3c', 60) +
      rect(0, 0, 321, 490, dark) +
      rect(960, 0, 354, 490, dark) +
      rect(0, 488, 1280, 380, paint('glass')) +
      oval(644, 494, 443, 562, paint('amber')) +
      line('M647 0v177M545 176h204', ink, 11) +
      rect(552, 176, 189, 11, milk, 5) +
      repeat(24, (i) =>
        oval(
          146 + ((i * 129) % 1000),
          531 + ((i * 137) % 213),
          24 + ((i * 57) % 103),
          1 + (i % 2),
          i % 4 ? '#b1c3cb31' : '#f9be7566',
        ),
      ) +
      oval(711, 571, 294, 23, '#050e1abc') +
      path('M756 284H986L963 547H785Z', dark) +
      rect(735, 265, 275, 36, ink, 8) +
      rect(743, 268, 256, 4, '#d19966') +
      repeat(4, (i) => rect(805 + i * 39, 318, 9, 204, '#26364a', 4)) +
      path('M684 558Q710 510 791 511L803 476L831 499L853 471L847 511Q935 513 981 570Z', '#334359') +
      line('M702 531l93 -17 7 -39', '#b5876e', 4) +
      cat() +
      rain()
    );
  }
  function guard() {
    const head =
      path(
        'M520 185Q674 79 768 227L749 319L775 387L731 392Q737 459 699 466L627 448L590 531L456 425Z',
        '#985950',
      ) +
      path('M622 253L768 236L749 319L775 386L731 392L708 434L688 422L689 370L644 341Z', '#e5a574') +
      path('M491 198L682 216L615 313Q583 245 565 320L535 390L486 352Z', ink) +
      path(
        'M473 255L416 147Q409 126 449 107L662 48L812 124L769 213L897 238Q842 284 719 262L676 246Z',
        dark,
      ) +
      path('M466 210L773 177 768 209 895 240 712 237 475 255Z', ink) +
      line('M478 222L770 192M771 211L897 238', gold, 5) +
      path('M642 129L689 113L729 120L725 153L697 174L654 163Z', '#d99c58') +
      line('M664 134l35 18 13 -20', milk, 4) +
      line('M680 296l60 -14', ink, 9) +
      path('M695 316l37 -12 -4 14Z', milk) +
      oval(722, 310, 6, 8, ink) +
      line('M703 411l26 -1', ink, 6);
    const cup =
      line('M673 519Q581 507 629 573Q653 597 682 573', milk, 14) +
      path('M656 492H801L783 612Q743 633 673 610Z', paint('cloud')) +
      oval(729, 492, 72, 16, milk) +
      oval(729, 496, 64, 11, '#8e4b33') +
      line('M663 529Q730 544 794 529M664 539Q730 554 793 539', '#52708e', 4);
    return (
      bg(paint('glass')) +
      skyline(2, dark, 90) +
      rain() +
      rect(320, -80, 34, 946, ink) +
      rect(940, -80, 32, 946, ink) +
      oval(744, 334, 404, 400, paint('amber')) +
      group('guard', head) +
      path('M144 755Q180 516 318 489L475 389L608 492L688 772Z', dark) +
      path('M256 611L473 388L613 476L531 584L458 472Z', ink) +
      line('M252 587L374 487', cold, 17) +
      group('cup', cup) +
      group(
        'hand',
        path(
          'M369 730L550 548L613 493Q647 488 685 529L695 548L678 581L648 587L571 614L540 740Z',
          '#c28362',
        ) +
          path('M267 745L521 554L614 660L586 761Z', ink) +
          line('M613 516l52 30M607 534l50 29', '#854d49', 5),
      )
    );
  }
  function broken() {
    const bits = [
      'M-38 0L-19 -33L24 -28L51 4Q-4 31 -38 0',
      'M-30 7L-11 -36L34 20Z',
      'M-27 -4Q0 -50 26 -4L4 32Z',
    ];
    return (
      alley() +
      group(
        'splash',
        oval(660, 624, 211, 28, '#81483c') +
          oval(670, 620, 196, 16, '#a76547') +
          line('M502 627h202m-96 7h183', '#e8a967', 2),
      ) +
      repeat(13, (i) =>
        group(
          'shard' + i,
          `<g transform="scale(${i < 4 ? 1 : 0.22 + (i % 4) * 0.11})">` +
            path(bits[i % 3], i % 2 ? '#adc7d4' : milk, '#809bac', 1.5) +
            (i % 3 === 0 ? line('M-27 -15Q0 3 36 -9', '#376286', 4) : '') +
            '</g>',
        ),
      ) +
      group('black', bg('#04060c'))
    );
  }
  function silence() {
    return (
      bg('#04060c') +
      group('red', oval(212, 563, 688, 690, paint('red'))) +
      group('blue', oval(1064, 579, 711, 673, paint('blue')))
    );
  }
  function bank(x, y, k) {
    return (
      `<g transform="translate(${x} ${y}) scale(${k})">` +
      path(
        'M-325 287Q-370 108 -255 133C-282 63 -179 14 -124 64C-75 -67 84 -52 111 62Q186 7 235 113Q372 110 355 285Z',
        paint('cloud'),
      ) +
      path(
        'M-246 134Q-256 79 -191 65Q-221 86 -220 111Q-165 85 -124 126C-144 5 39 -52 110 70Q54 -90 -116 26Q-192 -3 -246 134',
        '#fffbe569',
      ) +
      path(
        'M-277 206Q-209 123 -93 174Q-77 117 -8 132C41 52 138 91 161 145Q233 119 265 205Q123 173 48 240Z',
        '#c1b3c64d',
      ) +
      '</g>'
    );
  }
  function whale() {
    return group(
      'whale',
      group(
        'fluke',
        path(
          'M871 261C959 254 1009 206 1023 152Q1007 51 1138 25Q1061 80 1057 163Q1123 81 1219 126Q1110 131 1060 208Q1019 295 870 317Z',
          paint('whale'),
        ) +
          line(
            'M1003 260Q1037 229 1056 182Q1094 124 1178 121M1029 163Q1019 85 1100 48',
            '#ffedc4',
            4,
          ),
      ) +
        path('M524 329Q615 401 813 414Q728 337 664 307Z', '#86a6be') +
        path(
          'M203 304C191 246 284 192 423 184C551 160 688 227 760 222Q806 199 832 220L808 238Q933 297 994 228Q956 311 873 320C673 339 623 446 375 397Q235 367 203 304Z',
          paint('whale'),
        ) +
        path(
          'M212 319Q259 353 417 309C535 278 604 361 790 327Q620 416 477 414Q250 398 212 319',
          '#fff9dcaa',
        ) +
        line('M204 303Q234 349 414 305Q438 296 470 305', '#7293aa', 3) +
        repeat(7, (i) =>
          line(
            `M${244 + i * 24} ${338 - i * 2}q${60 + i * 6} ${53 + i * 4} ${171 + i * 6} ${56 + i * 3}`,
            '#7490a470',
            1.6,
          ),
        ) +
        path(
          'M231 244Q331 164 507 189Q640 205 691 228Q510 179 386 211Q347 217 311 241L321 221Z',
          '#fffde9',
        ) +
        group(
          'fin',
          path(
            'M533 319C596 321 664 437 812 482Q833 498 775 491Q595 487 491 351Q478 334 533 319Z',
            paint('whale'),
          ) + line('M506 350Q596 463 774 487M526 348Q620 460 751 480', '#f7e1b0', 3),
        ) +
        line('M237 261Q326 200 459 207C617 208 711 318 928 277', '#e4bd79', 2) +
        repeat(27, (i) =>
          oval(
            249 + ((i * 149) % 449),
            249 + ((i * 37) % 41),
            1.3 + (i % 3),
            1 + (i % 3),
            '#fffcec',
          ),
        ) +
        path('M398 278Q425 259 460 273Q422 300 398 278', '#fdf9df') +
        oval(424, 278, 10, 8, '#37566a') +
        oval(426, 275, 3, 3, '#fff9df') +
        line('M393 276Q414 265 431 267L472 277', '#668ba4', 3) +
        path('M473 257l6 -13 5 13 -5 15Z', '#e1ba72') +
        oval(480, 279, 3, 3, gold),
    );
  }
  function dawn() {
    return (
      bg(paint('dawn')) +
      oval(778, 264, 635, 544, paint('light')) +
      oval(789, 269, 119, 119, '#fffdd7') +
      repeat(3, (i) =>
        oval(789, 269, 148 + i * 11, 148 + i * 11, 'none').replace(
          '/>',
          ` stroke="#fffcde99" stroke-width="${i === 1 ? 3 : 1}"/>`,
        ),
      ) +
      group('high', bank(139, 300, 1.65) + bank(1128, 327, 1.5) + bank(534, 480, 1.22)) +
      repeat(14, (i) =>
        line(
          `M${(i * 173) % 1264} ${50 + ((i * 31) % 352)}q45 -12 123 -8`,
          '#fff6d954',
          1 + (i % 4),
        ),
      ) +
      group(
        'city',
        repeat(13, (i) => {
          const x = 355 + i * 45,
            y = 416 + ((i * 37) % 86),
            r = 8 + (i % 3) * 5;
          return (
            rect(x - r, y, r * 2, 260, '#fff1d7') +
            rect(x, y, r, 260, '#beaeba') +
            rect(x - r - 3, y + 4, 2 * r + 6, 4, '#e3af73') +
            rect(x - r * 0.68, y + 11, r * 0.46, 29, '#b1a8bd', r * 0.2) +
            path(`M${x - r - 2} ${y}l${r + 2} -42 ${r + 2} 42Z`, '#d39e66') +
            line(`M${x} ${y - 42}v-24`, gold, 2)
          );
        }),
      ) +
      group(
        'bridge',
        line('M352 502H939', '#ffda9b', 9) +
          repeat(8, (i) =>
            line('M' + (357 + i * 72) + ' 583v-38q0 -39 36 -39t36 39v38', '#ffeed0', 13),
          ),
      ) +
      group('middle', bank(168, 423, 1.3) + bank(1049, 469, 1.82) + bank(596, 537, 1.28)) +
      whale() +
      group(
        'low',
        bank(53, 389, 1.45) + bank(1290, 387, 1.75) + bank(288, 606, 1.45) + bank(991, 639, 1.82),
      ) +
      group(
        'motes',
        repeat(57, (i) =>
          oval(
            ((i * 191) % 1410) - 42,
            80 + ((i * 133) % 688),
            (i % 4) + 1,
            (i % 4) + 1,
            '#fffeccbe',
          ),
        ),
      ) +
      group('lidTop', path('M-90 -240H1380V462Q665 256 -90 462Z', '#04060c')) +
      group('lidBottom', path('M-90 267Q665 468 1380 267V968H-90Z', '#04060c'))
    );
  }

  // Local time t runs from 0 to 1 per cut. Only the current shot occupies the DOM.
  const shots = [
    [
      1500,
      city,
      (t, set) => {
        set('far', move(-17 * t, 0));
        set('near', move(-32 * t, 0));
        set('rain', move(0, 324 * t));
        set('drops', move(-45 * t, 90 * t), 0.54);
        set('frame', move(-71 * t, 0));
        set('camera', zoom(1 + 0.09 * t), ease(t, 0, 0.27));
      },
    ],
    [
      1500,
      home,
      (t, set) => {
        const p = ease(t, 0, 0.78);
        set('door', `${move(982, 0)} scale(${1 - p * 0.77} 1) translate(-982 0)`);
        set('guest', move(-57 + 75 * p, 48 - 45 * p));
        set('reach', spin(4 * p + 44 * ease(t, 0.69, 1), 602, 162));
        set('box', spin(6 * Math.sin(6 * t) - 2, 639, 377));
        set('camera', zoom(1 + 0.07 * t));
      },
    ],
    [
      1500,
      supper,
      (t, set) => {
        set('accuse', spin(45 - 64 * ease(t, 0.06, 0.49) + 31 * ease(t, 0.58, 0.94), 247, 440));
        set('reply', spin(35 - 49 * ease(t, 0.36, 0.77) + 17 * ease(t, 0.81, 1), 247, 440));
        set('third', move(0, -27 * t));
        set('camera', zoom(1.16 - 0.14 * t));
      },
    ],
    [
      1500,
      shut,
      (t, set) => {
        const p = ease(t, 0.04, 0.52);
        set('panel', `${move(365, 0)} scale(${0.16 + 0.84 * p} 1) translate(-365 0)`);
        set('spill', '', 0.57 * (1 - p));
        set('black', '', 0.43 * ease(t, 0.52, 1));
        set(
          'camera',
          zoom(1.04 + 0.03 * t) + move(3 * Math.sin(56 * t) * ramp(0.72 - t, 0, 0.22) * p, 0),
        );
      },
    ],
    [
      2000,
      birthday,
      (t, set) => {
        set('cake', zoom(0.92 + 0.13 * ease(t), 640, 335));
        set('distant', move(9 * t, 0), 0.55);
        set(
          'title',
          move(0, 9 * (1 - ease(t, 0, 0.3))),
          ease(t, 0.03, 0.29) * (1 - ease(t, 0.82, 1)),
        );
      },
    ],
    [
      1500,
      phone,
      (t, set) => {
        const off = ease(t, 0.66, 0.84);
        set('caret', '', Math.cos(t * 18) > 0 ? 1 : 0);
        set('screen', '', 1 - off);
        set('reflection', '', off);
        set('camera', zoom(1.06 + 0.07 * t, 640, 499));
      },
    ],
    [
      1000,
      elevator,
      (t, set, nodes) => {
        const step = t * 4;
        nodes.number.firstChild.textContent = String(12 + Math.min(3, Math.floor(step)));
        set(
          'number',
          move(0, 9 * (1 - ease(step % 1, 0, 0.4))),
          0.5 + 0.5 * ease(step % 1, 0, 0.4),
        );
        set('arrow', move(0, -18 * (step % 1)));
        set('camera', zoom(1 + 0.17 * t));
      },
    ],
    [
      1500,
      alley,
      (t, set) => {
        set('head', spin(21 + 7 * Math.sin(t * 15) - 41 * ease(t, 0.68, 0.86), 640, 439));
        set('tail', spin(19 * Math.sin(4 * t), 510, 443));
        set('rain', move(0, 324 * t));
        set('camera', zoom(1.11 + 0.12 * t, 660, 466));
      },
    ],
    [
      1000,
      guard,
      (t, set) => {
        const jerk = ease(t, 0.12, 0.4),
          drop = ramp(t, 0.42, 1);
        set('guard', spin(6 - 29 * jerk, 594, 418));
        set('rain', move(0, 268 * t));
        set('hand', move(-82 * ease(t, 0.39, 0.72), 24 * drop));
        set('cup', move(53 * drop, 288 * drop * drop) + spin(89 * drop, 729, 547));
        set('camera', zoom(1.03 + 0.08 * t));
      },
    ],
    [
      1500,
      broken,
      (t, set) => {
        const leap = ease(t, 0.06, 0.67),
          p = ease(t, 0, 0.63);
        set('rain', move(0, 324 * t));
        set('splash', zoom(0.13 + 0.88 * ease(t, 0, 0.34), 660, 624));
        set(
          'cat',
          move(-980 * leap, -110 * Math.abs(Math.sin(6 * leap))) + ` translate(1230 0) scale(-1 1)`,
        );
        for (let i = 0; i < 13; i++) {
          const x = 654 + p * (i % 2 ? -1 : 1) * (76 + i * 41),
            y =
              625 -
              (73 + i * 12) * Math.abs(Math.sin(8 * p)) * (1 - p) +
              p * (((i * 71) % 110) - 46);
          set('shard' + i, move(x, y) + ` rotate(${(i * 87 - 360) * p})`);
        }
        set('black', '', ease(t, 0.53, 0.94));
        set('camera', zoom(1.28 - 0.13 * t, 640, 548));
      },
    ],
    [
      1500,
      silence,
      (t, set) => {
        set('red', '', 0.55 * Math.sin(Math.PI * ramp(t, 0.04, 0.56)));
        set('blue', '', 0.6 * Math.sin(Math.PI * ramp(t, 0.26, 0.81)));
      },
    ],
    [
      2000,
      dawn,
      (t, set) => {
        const p = 1 - (1 - t) ** 2,
          open = ease(t, 0, 0.45);
        set('lidTop', move(0, -520 * open));
        set('lidBottom', move(0, 529 * open));
        set('high', move(-20 * p, 8 * p));
        set('city', move(-24 * p, 20 * p));
        set('bridge', move(-24 * p, 20 * p));
        set('middle', move(-55 * p, 16 * p));
        set('low', move(-106 * p, 43 * p));
        set('whale', move(540 - 359 * p, 164 - 75 * p) + ' scale(.71)');
        set('fluke', spin(-13 + 20 * Math.sin(p * 3.33), 906, 269));
        set('fin', spin(21 - 28 * p, 531, 335));
        set('motes', move(34 * p, -59 * p));
      },
    ],
  ];
  const duration = shots.reduce((total, [length]) => total + length, 0);
  // A distant emergency siren, only if playback is already permitted. No audio downloads.
  function siren(seconds) {
    if (!window.AudioContext || seconds < 0.4 || !navigator.userActivation?.hasBeenActive) return;
    let context;
    try {
      context = new AudioContext();
      const oscillator = context.createOscillator(),
        gain = context.createGain();
      const start = context.currentTime;
      oscillator.frequency.setValueAtTime(510, start);
      oscillator.frequency.linearRampToValueAtTime(830, start + seconds * 0.35);
      oscillator.frequency.linearRampToValueAtTime(515, start + seconds * 0.75);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.027, start + seconds * 0.23);
      gain.gain.linearRampToValueAtTime(0, start + seconds * 0.8);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start();
      oscillator.stop(start + seconds * 0.81);
    } catch {
      /* The red and blue reflections carry the cue on silent devices. */
    }
    return () => context?.close().catch(() => {});
  }

  // play again on the same mount to replace a run. The returned disposer aborts silently.
  // Completion leaves a static sky beneath the caller's dialogue, never an input shield.
  function play(container, done) {
    players.get(container)?.();
    const prefix = `realm-film-${++serial}`;
    const local = (text) => text.replaceAll('rfID', prefix);
    const root = document.createElement('div');
    root.className = 'realm-film';
    root.innerHTML = `<svg class="realm-film__screen" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" role="img" aria-label="没有点燃的蜡烛">
      ${local(definitions())}<g data-rf="camera"></g>
      ${local(rect(-100, -100, 1480, 920, paint('shade')))}
      </svg><button type="button" class="realm-film__skip" data-act="skip-intro">跳过开场</button>`;
    const screen = root.firstElementChild,
      skip = root.lastElementChild;
    const camera = screen.querySelector('[data-rf="camera"]');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let current = -1,
      frame,
      timeout,
      closed = false,
      sound;
    let nodes,
      mounted = false;
    function removed() {
      if (root.isConnected) mounted = true;
      return root.parentNode !== container || (mounted && !root.isConnected);
    }
    function set(key, transform, opacity) {
      const node = nodes[key];
      if (transform) node.setAttribute('transform', transform);
      if (opacity !== undefined) node.setAttribute('opacity', opacity);
    }
    function render(ms) {
      let index = 0;
      while (index < shots.length - 1 && ms >= shots[index][0]) ms -= shots[index++][0];
      const [length, draw, update] = shots[index];
      if (current !== index) {
        sound?.();
        sound = undefined;
        current = index;
        root.dataset.shot = String(index + 1);
        camera.removeAttribute('transform');
        camera.removeAttribute('opacity');
        camera.innerHTML = local(draw());
        nodes = { camera };
        for (const node of camera.querySelectorAll('[data-rf]')) nodes[node.dataset.rf] = node;
        if (draw === silence) sound = siren((length - ms) / 1000);
      }
      if (draw === dawn) root.style.setProperty('--realm-film-open', ease(ms, 30, 890));
      update(ramp(ms / length), set, nodes);
    }
    function stop() {
      closed = true;
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
      sound?.();
      sound = undefined;
      skip.removeEventListener('click', finish);
      container.removeEventListener('keydown', escape);
      reduced.removeEventListener('change', preference);
    }
    function dispose() {
      if (!closed) stop();
      if (players.get(container) === dispose) players.delete(container);
      root.remove();
    }
    function finish(event) {
      event?.stopPropagation();
      if (closed) return;
      if (removed()) return dispose();
      stop();
      render(duration);
      screen.setAttribute('aria-label', '我睁开眼，看见一头白鲸从云海里游过。');
      root.classList.add('realm-film--still');
      skip.remove();
      done?.();
    }
    function escape(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        finish(event);
      }
    }
    function preference() {
      if (reduced.matches) finish();
    }
    function tick() {
      if (closed) return;
      if (removed()) return dispose();
      const elapsed = performance.now() - start;
      if (elapsed >= duration) return finish();
      render(elapsed);
      frame = requestAnimationFrame(tick);
    }
    players.set(container, dispose);
    container.append(root);
    mounted = root.isConnected;
    const start = performance.now();
    if (reduced.matches) {
      queueMicrotask(finish);
    } else {
      skip.addEventListener('click', finish);
      container.addEventListener('keydown', escape);
      reduced.addEventListener('change', preference);
      tick();
      timeout = setTimeout(finish, duration);
      skip.focus({ preventScroll: true });
    }
    return dispose;
  }
  window.RealmFilm = { play };
})();
