(() => {
  'use strict';

  const duration = 9200;
  const victoryDuration = 5000;
  const seenKey = 'qinghe-opening-seen';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  const titleText = '青河镖局';
  const captionsText = ['黑水寨锁江，货船已停数日。', '镖师、船工、账房押货出船。'];
  const titleStart = 6.60;
  let played = false;

  const clamp = value => Math.max(0, Math.min(1, value));
  const lerp = (from, to, progress) => from + (to - from) * progress;
  const smooth = (from, to, time) => {
    const progress = clamp((time - from) / (to - from));
    return progress * progress * (3 - 2 * progress);
  };
  const envelope = (start, end, fade, time) => smooth(start, start + fade, time) * (1 - smooth(end - fade, end, time));
  const drift = (value, span) => ((value % span) + span) % span;

  function seedRandom(seed) {
    let state = seed;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  const random = seedRandom(22617);
  const measures = (count, create) => Array.from({ length: count }, (_, index) => create(index));
  const currents = measures(94, () => [random(), random(), random(), random()]);
  const spume = measures(18, () => [random(), random(), random()]);
  const sedges = measures(30, () => [random(), random(), random()]);

  function paint(context, path, fill, stroke, width = 1) {
    const shape = typeof path === 'string' ? new Path2D(path) : path;
    if (fill) {
      context.fillStyle = fill;
      context.fill(shape);
    }
    if (stroke) {
      context.lineWidth = width;
      context.strokeStyle = stroke;
      context.stroke(shape);
    }
  }

  function gradient(context, x1, y1, x2, y2, stops) {
    const fade = context.createLinearGradient(x1, y1, x2, y2);
    for (const [offset, color] of stops) fade.addColorStop(offset, color);
    return fade;
  }

  function grainTile() {
    const tile = document.createElement('canvas');
    tile.width = 128;
    tile.height = 128;
    const context = tile.getContext('2d');
    const texture = context.createImageData(128, 128);
    const randomGrain = seedRandom(74150);
    for (let index = 0; index < texture.data.length; index += 4) {
      const tone = randomGrain() > .52 ? 255 : 8;
      texture.data[index] = tone;
      texture.data[index + 1] = tone;
      texture.data[index + 2] = tone;
      const strength = randomGrain();
      texture.data[index + 3] = Math.floor(strength * strength * 19);
    }
    context.putImageData(texture, 0, 0);
    return tile;
  }

  function sky(context, picture, width, horizon, camera, time, portrait) {
    const sunWash = gradient(context, 0, 0, 0, horizon, [[0, '#e7dcbd'], [.7, '#e5d8b0'], [1, '#d5ca9f']]);
    context.fillStyle = sunWash;
    context.fillRect(0, 0, width, horizon + 24);

    if (picture.naturalWidth) {
      const backdropWidth = Math.max(width * 1.32, horizon * 2.8);
      const backgroundX = (width - backdropWidth) * (portrait ? .54 : .44) - camera * .10;
      const backgroundHeight = horizon * 1.13;
      context.drawImage(picture, 0, 0, 1200, 412, backgroundX, -horizon * .12, backdropWidth, backgroundHeight);
    }

    const mist = gradient(context, 0, horizon * .69, 0, horizon + 6, [[0, '#dfd4a800'], [.67, '#e6dcb46e'], [1, '#d2cbaa']]);
    context.fillStyle = mist;
    context.fillRect(0, horizon * .69, width, horizon * .31 + 6);

    for (let index = 0; index < 6; index++) {
      const pace = 24 + index * 4;
      const horizontal = drift(width * .85 + index * 57 + time * pace - camera * .18, width + 190) - 95;
      const vertical = horizon * (.35 + index * .052) + Math.sin(time * 1.3 + index) * 10;
      const spread = 6 + 4 * Math.sin(time * 7.7 + index * 1.6);
      paint(context, `M${horizontal - 13} ${vertical + 2 + spread} Q${horizontal - 6} ${vertical - 4} ${horizontal} ${vertical} Q${horizontal + 7} ${vertical - 6} ${horizontal + 12} ${vertical + spread - 3}`, null, '#384b41ab', 1.25);
    }
  }

  function river(context, width, height, horizon, camera, time, arriving = false) {
    const palette = arriving
      ? [[0, '#d9c79d'], [.25, '#a9ad87'], [.67, '#5d8777'], [1, '#25463e']]
      : [[0, '#d2cbaa'], [.24, '#a8b59c'], [.63, '#679185'], [1, '#284b46']];
    context.fillStyle = gradient(context, 0, horizon, 0, height, palette);
    context.fillRect(0, horizon, width, height - horizon);
    const sun = context.createRadialGradient(width * .64 - camera * .1, horizon + 10, 5, width * .64 - camera * .1, horizon + 10, height * .52);
    sun.addColorStop(0, '#f3dab282');
    sun.addColorStop(.49, '#e6cfa517');
    sun.addColorStop(1, '#e6cfa500');
    context.fillStyle = sun;
    context.fillRect(0, horizon, width, height - horizon);

    for (const [across, depth, size, offset] of currents) {
      const distance = depth * depth;
      const range = width + 340;
      const speed = lerp(.22, .85, distance);
      const x = drift(across * range - camera * speed + time * (5 + offset * 15), range) - 170;
      const y = horizon + (height - horizon) * distance + 2 * Math.sin(time * 2.3 + offset * 7);
      const length = lerp(9, 121, distance) * (.31 + size);
      const alpha = (.12 + offset * .24) * (.79 + .21 * Math.sin(time * 1.8 + across * 18));
      context.globalAlpha = alpha;
      paint(context, `M${x} ${y} q${length * .47} ${-1.3 - distance * 2} ${length} ${Math.sin(time + y) * distance * 2 - 1}`, null, size > .28 ? '#f0e1b6' : '#284a42', .65 + distance * 1.3);
    }
    context.globalAlpha = 1;
  }

  function flag(context, x, y, width, height, time, color, label) {
    const lift = Math.sin(time * 5.8) * height * .19;
    const snap = Math.sin(time * 7.1 + .6) * height * .18;
    paint(context, `M${x} ${y} c${-width * .39} ${lift - 6} ${-width * .64} ${snap + 3} ${-width} ${snap - 3} l${width * .16} ${height * .43} l${-width * .14} ${height * .56} c${width * .4} ${lift * .61 - 2} ${width * .69} ${-snap * .55 + 4} ${width * .98} ${-snap} Z`, color, '#462e29ad', 1.1);
    paint(context, `M${x - 4} ${y + 5} q${-width * .43} ${lift - 2} ${-width * .8} ${snap - 3} M${x - 4} ${y + height - 4} q${-width * .4} ${lift * .35 - 2} ${-width * .75} ${snap * .65}`, null, '#ebbd7779', .7);
    if (label) {
      context.fillStyle = '#f0d4a0';
      context.font = `bold ${height * .62}px KaiTi, "Noto Serif CJK SC", SimSun, serif`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(label, x - width * .45, y + height * .52 + lift * .49);
    }
  }

  function watchFort(context, x, y, scale, time) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    paint(context, 'M-92 2 Q-41 -10 -18 -9 Q22 -7 84 -4 Q96 2 75 8 Q9 12 -83 8Z', '#657b68');
    paint(context, 'M-64 -6 L-58 -29 L52 -31 L69 -7Z', '#68705a', '#434f42');
    paint(context, 'M-43 -24 L-42 -67 L40 -67 L46 -24Z', '#564b39', '#3e493c', 2);
    paint(context, 'M-38 -61H38L41 -28H-39Z', '#a28757');
    paint(context, 'M-33 -52H-19V-41H-33Z M17 -53H30V-40H17Z', '#353d32');
    paint(context, 'M-5 -58Q5 -62 11 -55V-27H-5Z', '#493526');
    paint(context, 'M-60 -62 Q-41 -68 -25 -83 Q-8 -86 0 -98 Q11 -84 27 -83 Q44 -68 61 -66 Q52 -59 39 -61 Q5 -62 -42 -58 Q-55 -57 -60 -62Z', '#394944', '#31453c', 1.4);
    paint(context, 'M-46 -64 Q-31 -67 -23 -78 Q-3 -81 0 -93 Q10 -80 25 -78 Q32 -68 50 -64 M-45 -62 Q-4 -66 42 -63', null, '#a89569', .9);
    paint(context, 'M-1 -28l-7 21 m19 -20 8 17 M-16 -6l44 -2 M-15 -10l40 -2 M-12 -14l36 -2', null, '#b29b6e', 1.05);
    paint(context, 'M0 -95v-35', null, '#465345', 2);
    flag(context, 0, -128, 31, 20, time, '#483835', '寨');
    for (const side of [-1, 1]) {
      const pulse = .75 + .20 * Math.sin(time * 11 + side);
      paint(context, `M${side * 43} -60v13`, null, '#574633', 1);
      context.globalAlpha = pulse;
      paint(context, `M${side * 43} -52q-5 3 -4 10q5 4 9 0q2 -5 -5 -10Z`, '#b85839', '#c18847', .7);
      context.globalAlpha = 1;
    }
    context.restore();
  }

  function chainedPier(context, x, y, anchorX, anchorY, scale, time) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    const span = (anchorX - x) / scale + 28;
    const rise = (anchorY - y) / scale + 42;
    const links = Math.max(2, Math.ceil(span / 16));
    const slack = Math.min(span * .13, 40);
    for (let index = 0; index <= links; index++) {
      const progress = index / links;
      const linkX = -28 + progress * span;
      const linkY = -42 + slack * Math.sin(progress * Math.PI) + progress * rise;
      const angle = Math.atan2(slack * Math.PI * Math.cos(progress * Math.PI) + rise, span);
      const shrink = 1 - progress * .64;
      context.beginPath();
      context.ellipse(linkX, linkY, span / links * .69, (index % 2 ? 2.8 : 4.8) * shrink, angle, 0, tau);
      context.lineWidth = 2.45 * shrink;
      context.strokeStyle = index % 2 ? '#423e33' : '#4a4638';
      context.stroke();
    }
    paint(context, 'M-52 16Q-18 5 22 9L31 26Q-20 31 -76 24Z', '#50695b79');
    paint(context, 'M-40 28Q-42 -9 -39 -99L-29 -103L-18 -98L-18 22Z', '#43443a', '#283931', 2);
    paint(context, 'M-35 -95Q-32 -54 -35 23 M-24 -97L-24 15', null, '#88795b', 1.3);
    for (let index = 0; index < 5; index++) {
      paint(context, `M-39 ${-52 + index * 2}q11 7 22 -1`, null, index % 2 ? '#483c31' : '#b09865', 1.45);
    }
    flag(context, -19, -95, 59, 36, time + .34, '#48332e', '寨');
    context.restore();
  }

  function driftingBoats(context, width, horizon, camera, time) {
    for (let index = 0; index < 3; index++) {
      context.save();
      const x = width * (.2 + index * .31) - camera * (.4 + index * .07);
      context.translate(x, horizon + 11 + index * 9 + Math.sin(time * 1.7 + index) * 2.2);
      const scale = .46 + index * .16;
      context.scale(scale, scale);
      context.globalAlpha = .58;
      paint(context, 'M-50 -2Q-10 6 52 -6Q38 13 13 14Q-23 16 -50 -2Z', '#554b35', '#544f37');
      paint(context, 'M-33 3Q2 8 44 -1', null, '#beaa71', 1.2);
      if (index === 1) {
        paint(context, 'M4 2v-53M6 -51Q19 -37 33 -3Q16 0 6 -2Z', '#c2ad73', '#655b41', 1.2);
        paint(context, 'M7 -38l11 12M7 -24l18 11', null, '#8d7b53', .95);
      } else {
        paint(context, 'M-20 0Q-11 -23 4 -16Q14 -12 20 0Z', '#958259', '#605b3e', 1.05);
      }
      context.restore();
    }
  }

  const hull = new Path2D('M-239 -8Q-158 11 -68 4Q120 11 241 -29Q210 11 181 20Q134 30 -88 35Q-175 31 -207 17Q-224 8 -239 -8Z');
  const deck = new Path2D('M-232 -9Q-194 -12 -162 -20Q-7 -21 117 -25Q193 -31 239 -30Q151 0 68 4Q-108 18 -232 -9Z');

  function board(context, picture, x, feet, scale, turn) {
    if (!picture.naturalWidth) return;
    context.save();
    context.translate(x, feet);
    context.rotate(turn);
    context.drawImage(picture, -160 * scale, -399 * scale, 320 * scale, 420 * scale);
    context.restore();
  }

  function cargo(context, x, y, width, height) {
    const path = `M${x} ${y}l${width} -3l10 7v${height}l-10 5l${-width} -2Z`;
    const plank = gradient(context, x, y, x, y + height, [[0, '#b09461'], [1, '#6c593d']]);
    paint(context, path, plank, '#4d4532', 1.6);
    paint(context, `M${x} ${y + 9}l${width} -2l9 -4M${x} ${y + height - 1}l${width} -1M${x + width} ${y + 5}v${height - 1}`, null, '#4e433369', 1.3);
    for (const belt of [x + 10, x + width - 13]) {
      paint(context, `M${belt} ${y - 1}l1 ${height + 8}`, null, '#c5a36d', 2.4);
    }
  }

  function wake(context, x, y, scale, time) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    const wakeWash = gradient(context, -294, 36, 263, 36, [[0, '#18332c00'], [.38, '#24463e59'], [.79, '#243e335f'], [1, '#24423900']]);
    paint(context, 'M-320 20Q-130 40 74 27Q186 16 266 0Q222 36 165 45Q-23 73 -194 51Q-268 42 -320 20Z', wakeWash);
    for (let index = 0; index < 7; index++) {
      const phase = drift(time * .46 + index / 7, 1);
      const driftX = -201 - phase * 214;
      const amplitude = phase * 23;
      context.globalAlpha = Math.sin(phase * Math.PI) * .58;
      paint(context, `M${driftX} ${20 + amplitude}Q${-158 - phase * 75} ${44 + amplitude} ${-36 - phase * 61} ${39 + amplitude}Q${42 - phase * 33} ${35 + amplitude} ${121 - phase * 43} ${19 + amplitude}`, null, '#f2e5bf', 1.1 + phase * 1.6);
    }
    context.restore();
  }

  function escortBoat(context, pictures, x, y, scale, time, motion) {
    wake(context, x, y, scale, time);
    context.save();
    context.translate(x, y + Math.sin(time * 2.85) * 3.6 * scale);
    context.scale(scale, scale);
    context.rotate(-.022 + Math.sin(time * 2.92) * .028);

    paint(context, deck, '#8e7049', '#493b2d', 2.2);
    paint(context, 'M-185 -13Q8 -16 178 -27 M-158 -8Q3 -10 158 -20 M-119 -3Q-14 0 117 -13', null, '#bc9a625e', 1.8);
    paint(context, 'M-146 -13L-145 -164L-141 -165L-139 -13Z', '#a08251', '#4f4932', 1.6);
    flag(context, -142, -156, 97, 46, time, '#a54a36', '镖');
    paint(context, 'M-140 -155Q-129 -140 -124 -114L-122 -108', null, '#d4ad75', 1.2);

    board(context, pictures.clerk, -30, -8, .405, .018 + .019 * Math.sin(time * 2.5));
    cargo(context, -62, -44, 65, 32);
    cargo(context, -114, -35, 53, 25);
    board(context, pictures.guard, 109, -13, .565, -.012 + .026 * Math.sin(time * 2.7 + 1.1));

    const paddlePhase = time * 4.28;
    const reach = Math.sin(paddlePhase);
    const stroke = .5 + .5 * Math.cos(paddlePhase);
    const sway = .07 + .10 * reach;
    const handX = -143 + 17 * Math.cos(sway) + 94 * Math.sin(sway);
    const handY = -10 + 17 * Math.sin(sway) - 94 * Math.cos(sway);
    const pivot = .54 + reach * .29;
    const tipX = handX - Math.sin(pivot) * 154;
    const tipY = handY + (88 + 59 * stroke);
    const topX = handX + (handX - tipX) * .37;
    const topY = handY - (tipY - handY) * .37;
    const bladeX = lerp(handX, tipX, .68);
    const bladeY = lerp(handY, tipY, .68);
    if (pictures.boatIntro.naturalWidth) {
      paint(context, `M${topX} ${topY}L${handX} ${handY}L${bladeX} ${bladeY}`, null, '#52442f', 6);
      paint(context, `M${topX} ${topY}L${handX} ${handY}L${bladeX} ${bladeY}`, null, '#c3a56b', 3.5);
    }
    board(context, pictures.boatIntro.naturalWidth ? pictures.boatIntro : pictures.boat, -143, -10, .475, sway);

    const hullTone = gradient(context, 0, -28, 0, 36, [[0, '#7a5f42'], [.49, '#554534'], [1, '#433c31']]);
    paint(context, hull, hullTone, '#362f26', 2.5);
    paint(context, 'M-222 -4Q-83 26 110 10Q170 6 216 -15 M-209 7Q-99 31 48 24Q142 21 191 4 M-178 20Q-88 33 19 29', null, '#bd94678e', 1.7);
    paint(context, 'M-204 9L-196 21 M-143 18L-141 27 M-70 22L-70 33 M22 24L21 35 M111 17L105 29 M175 5L169 21', null, '#4d3f2c', 1.1);

    if (pictures.boatIntro.naturalWidth) {
      paint(context, `M${handX - 2} ${handY + 3}L${bladeX} ${bladeY}L${tipX} ${tipY}`, null, '#53452f', 5.1);
      paint(context, `M${handX - 2} ${handY + 3}L${bladeX} ${bladeY}`, null, '#b69a63', 3.45);
      paint(context, `M${bladeX} ${bladeY - 6} Q${tipX + 7} ${tipY - 14} ${tipX + 5} ${tipY - 2} Q${tipX + 2} ${tipY + 4} ${tipX - 5} ${tipY} Q${tipX - 14} ${tipY - 2} ${bladeX - 2} ${bladeY + 3}Z`, '#977f52', '#554632', 1.7);
      if (stroke > .49) {
        context.globalAlpha = Math.min(1, (stroke - .49) * 2.2);
        paint(context, `M${tipX + 24} ${tipY - 3}q-19 11 -38 2q-2 -3 12 -7 M${tipX - 14} ${tipY + 7}q-16 -2 0 -9`, null, '#efe1b3', 1.65);
        context.globalAlpha = 1;
      }
    }

    if (motion > .03) {
      for (const [offset, side, speed] of spume) {
        const progress = drift(paddlePhase / tau + offset * .56, 1);
        const dropAlpha = Math.max(0, (stroke - .4) * 1.7) * Math.sin(progress * Math.PI) * (1 - progress) * motion;
        if (dropAlpha < .07) continue;
        const dropX = tipX + (side - .71) * 89 * progress;
        const dropY = tipY - 6 - Math.sin(progress * Math.PI) * (7 + speed * 31);
        context.globalAlpha = dropAlpha;
        paint(context, `M${dropX} ${dropY}l${1.5 + speed * 4} ${-speed * 3}`, null, '#fbebc7', 1.25 + speed);
      }
    }
    context.restore();
  }

  function riverbank(context, width, height, horizon, camera, time) {
    const rootX = width * .065 - camera * 1.16;
    const baseY = height * 1.016;
    context.save();
    context.translate(rootX, baseY);
    const shore = gradient(context, 0, -112, 0, 10, [[0, '#567363'], [1, '#203e34']]);
    paint(context, 'M-360 -85Q-131 -76 -66 -42Q-9 -22 72 -25Q122 -14 166 9L166 85H-360Z', shore, '#526b58', 1.7);
    for (const [along, tall, lean] of sedges) {
      const x = along * 262 - 120;
      const h = (27 + tall * 106) * (along < .72 ? 1.2 : .61);
      const drift = (lean - .62) * 43 + Math.sin(time * 2.1 + tall * 8) * (3 + tall * 5);
      const y = -24 - 22 * (1 - along);
      paint(context, `M${x} ${y}q${drift * .20 - 6} ${-h * .65} ${drift} ${-h} M${x + drift * .27} ${y - h * .61}q-8 -13 -17 -17`, null, tall > .59 ? '#84956b' : '#344d3c', .9 + tall * 2.8);
      if (tall > .71) {
        paint(context, `M${x + drift} ${y - h}q-1 -4 -2 -11`, null, '#b6a777', 1.85);
      }
    }
    context.restore();

    const pierX = width * .86 - camera * 1.37;
    const pierY = lerp(horizon, height, .8);
    context.save();
    context.translate(pierX, pierY);
    const heightScale = Math.min(1.15, height / 620);
    context.scale(heightScale, heightScale);
    paint(context, 'M-23 86Q-17 30 -14 -95L-6 -108L25 -107L41 -92L35 88Z', '#2a463b', '#263d34', 2);
    paint(context, 'M-8 -107L-13 83 M20 -105L13 63 M27 -99L24 20', null, '#85916a66', 1.8);
    paint(context, 'M-14 -55q28 12 52 -1 M-14 -51q28 12 52 -1 M-14 -47q28 12 52 -1', null, '#a9956977', 2.4);
    paint(context, 'M-13 57Q17 75 61 52 M-35 70Q10 84 45 71', null, '#e2d0a366', 1.35);
    context.restore();
  }

  function landing(context, x, y, scale, time) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    paint(context, 'M-44 40Q42 9 288 12L430 109H-85Z', '#78674a', '#5d6048', 2);
    paint(context, 'M-48 83Q84 30 184 31L268 86Q85 68-48 83Z', '#a6895d', '#665d43', 2);
    paint(context, 'M-33 83v45m32-54v37m137-72v34m-21-33v30 M-42 81Q56 58 152 62', null, '#514c38', 5);
    paint(context, 'M5 59V-94M134 44V-108M276 46V-112', null, '#67533a', 4);
    paint(context, 'M6 -93Q61 -61 135 -106Q208 -67 276 -111', null, '#806544', 1.6);
    flag(context, 136, -104, 65, 30, time + .79, '#a65032', '青');
    for (const [index, lampX] of [27, 61, 96, 162, 199, 238].entries()) {
      const lampY = (index < 3 ? -83 : -93) + Math.sin(index * 1.22) * 8;
      const swing = Math.sin(time * 2.24 + index * .63) * 3.2;
      const glow = context.createRadialGradient(lampX + swing, lampY + 19, 1, lampX + swing, lampY + 19, 25);
      glow.addColorStop(0, '#ffe2a496');
      glow.addColorStop(1, '#f0a65500');
      context.fillStyle = glow;
      context.fillRect(lampX - 29, lampY - 11, 58, 54);
      paint(context, `M${lampX} ${lampY}l${swing} 12`, null, '#75593e', 1.3);
      paint(context, `M${lampX + swing - 4} ${lampY + 12}q-6 6 0 13h8q6-7 0-13Z`, '#b8573d', '#87523b', 1.2);
      paint(context, `M${lampX + swing - 1} ${lampY + 13}q-2 6 0 11`, null, '#f7c37c', 1.45);
    }
    context.restore();
  }

  function arrival(context, pictures, width, height, portrait, time) {
    const glide = 1 - (1 - clamp(time / 5.45)) ** 2;
    const camera = width * lerp(-.14, .30, glide);
    const horizon = height * lerp(.60, .56, glide);
    sky(context, pictures.dock, width, horizon, camera, time + 2.1, portrait);
    river(context, width, height, horizon, camera, time + 2.1, true);

    const lightX = width * (portrait ? .84 : .77) - camera * .14;
    const lightY = horizon * .47;
    const sunlight = context.createRadialGradient(lightX, lightY, 4, lightX, lightY, height * .72);
    sunlight.addColorStop(0, '#ffebacdd');
    sunlight.addColorStop(.18, '#fbe0a69c');
    sunlight.addColorStop(.48, '#ebce9a56');
    sunlight.addColorStop(1, '#eed59a00');
    context.fillStyle = sunlight;
    context.fillRect(0, 0, width, height);

    driftingBoats(context, width, horizon, camera, time + 2.1);
    const pierX = width * (portrait ? 1.25 : 1.06) - camera * .66;
    landing(context, pierX, horizon + height * .045, portrait ? height / 740 : height / 563, time);
    const shipX = width * lerp(portrait ? .02 : .21, portrait ? .53 : .61, glide);
    const shipY = height * lerp(.83, portrait ? .746 : .79, glide);
    const shipScale = Math.min(1.18, width * (portrait ? .89 : .53) / 460) * lerp(.66, 1.10, glide);
    escortBoat(context, pictures, shipX, shipY, shipScale, time + 4.6, 1 - glide * .69);
    riverbank(context, width, height, horizon, camera + width * .30, time + 4.6);

    const foregroundShade = gradient(context, 0, height * .72, 0, height, [[0, '#172f2500'], [1, '#172f25bc']]);
    context.fillStyle = foregroundShade;
    context.fillRect(0, height * .72, width, height * .28);
    const inkWash = 1 - smooth(.02, .74, time);
    if (inkWash > 0) {
      context.fillStyle = `rgba(29, 39, 34, ${inkWash * .93})`;
      context.fillRect(0, 0, width, height);
    }
  }

  function wash(context, width, height, time) {
    const glow = smooth(5.87, 7.57, time);
    if (glow) {
      const veil = gradient(context, 0, 0, width * .69, height * .61, [[0, '#ecdfb9ed'], [.36, '#eee1bab8'], [.69, '#ecdfb936'], [1, '#ecdfb900']]);
      context.globalAlpha = glow;
      context.fillStyle = veil;
      context.fillRect(0, 0, width, height);
      context.globalAlpha = 1;
    }
    const edge = gradient(context, 0, height * .69, 0, height, [[0, '#142a2300'], [1, '#15271fa8']]);
    context.fillStyle = edge;
    context.fillRect(0, height * .69, width, height * .31);
  }

  function rasterTitles(context, width, height, screenScale, portrait, time) {
    const fontFamily = '"STKaiti", "KaiTi", "Noto Serif CJK SC", "Songti SC", SimSun, serif';
    const fontPixels = portrait ? Math.max(40, Math.min(116, width * screenScale * .16)) : Math.max(44, Math.min(148, width * screenScale * .092));
    const size = fontPixels / screenScale;
    const x = width * (portrait ? .07 : .11);
    const top = height * (portrait ? .19 : .14);
    const startCaption = time > 2.84 ? 3.25 : .27;
    const endCaption = time > 2.84 ? 6.70 : 2.84;
    const alpha = envelope(startCaption, endCaption, .43, time);
    context.save();
    if (alpha > 0) {
      const fontPixels = portrait ? Math.max(15, Math.min(24, width * screenScale * .041)) : Math.max(16, Math.min(30, width * screenScale * .0235));
      const subtitleSize = fontPixels / screenScale;
      context.globalAlpha = alpha;
      context.font = `700 ${subtitleSize}px ${fontFamily}`;
      context.textAlign = 'center';
      context.textBaseline = 'alphabetic';
      context.letterSpacing = `${subtitleSize * .08}px`;
      context.shadowColor = '#152019';
      context.shadowBlur = 5 * screenScale;
      context.fillStyle = '#fff4db';
      context.fillText(captionsText[Number(time > 2.84)], width / 2, height * (portrait ? .863 : .851));
    }
    context.letterSpacing = '0px';
    context.font = `900 ${size}px ${fontFamily}`;
    context.textAlign = 'left';
    context.textBaseline = 'top';
    context.shadowColor = '#fff3cf';
    context.shadowBlur = 2 * screenScale;
    context.fillStyle = '#27352a';
    for (const [index, glyph] of [...titleText].entries()) {
      const start = titleStart + index * .115;
      const progress = smooth(start, start + .69, time);
      if (!progress) continue;
      const left = x + size * index * 1.045;
      const lift = (1 - progress) * 10 / screenScale;
      context.save();
      context.beginPath();
      context.rect(left - size * .16, top + size * (1 - progress) * .87, size * 1.28, size * 1.12);
      context.clip();
      context.globalAlpha = progress;
      context.fillText(glyph, left, top + lift);
      context.restore();
    }
    const stampStart = titleStart + 4 * .115;
    const stampProgress = smooth(stampStart, stampStart + .35, time);
    if (stampProgress) {
      const d = size * .37;
      context.translate(x + size * 4.46, top + d * .54);
      context.rotate(-8 * Math.PI / 180);
      context.scale(lerp(1.42, 1, stampProgress), lerp(1.42, 1, stampProgress));
      context.shadowBlur = 0;
      context.globalAlpha = stampProgress;
      context.strokeStyle = '#9d3c2c';
      context.fillStyle = '#9d3c2c';
      context.lineWidth = d * .055;
      context.strokeRect(-d / 2, -d / 2, d, d);
      context.lineWidth = d * .022;
      context.strokeRect(-d * .37, -d * .37, d * .74, d * .74);
      context.font = `900 ${d * .83}px ${fontFamily}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText('镖', 0, 0);
    }
    context.restore();
  }

  function createFilm(container, { rasterText = false, victoryParty } = {}) {
    const filmDuration = victoryParty ? victoryDuration : duration;
    const film = document.createElement('div');
    film.className = 'opening-film';
    film.setAttribute('aria-hidden', 'true');
    film.innerHTML = victoryParty ? '<canvas></canvas>' : `<canvas></canvas><div class="opening-titles">
      <p class="opening-title">${[...titleText].map(glyph => `<span>${glyph}</span>`).join('')}<span class="opening-mark">镖</span></p>
      ${captionsText.map(caption => `<p class="opening-subtitle">${caption}</p>`).join('')}
    </div>`;
    container.append(film);
    const canvas = film.querySelector('canvas');
    const context = canvas.getContext('2d', { alpha: false });
    const grain = context.createPattern(grainTile(), 'repeat');
    context.lineCap = 'round';
    context.lineJoin = 'round';
    const title = film.querySelectorAll('.opening-title > span');
    const captions = [...film.querySelectorAll('.opening-subtitle')];
    if (rasterText) film.querySelector('.opening-titles').hidden = true;
    const imageSources = { dock: QH_ART.dock, guard: QH_ART.guard, clerk: QH_ART.clerk, boat: QH_ART.boat, boatIntro: QH_ART.boat_intro };
    if (victoryParty) {
      for (const role of ['guard', 'clerk', 'boat']) imageSources[role] = QH_ART[victoryParty[role]] ?? imageSources[role];
      if (victoryParty.boat !== 'boat') imageSources.boatIntro = null;
    }
    const pictures = Object.fromEntries(Object.entries(imageSources).map(([name, source]) => {
      const picture = new Image();
      if (source) picture.src = source;
      return [name, picture];
    }));
    const ready = Promise.allSettled(Object.values(pictures).map(picture => picture.decode()));

    function render(ms) {
      const time = clamp(ms / filmDuration) * filmDuration / 1000;
      const cssWidth = film.clientWidth;
      const cssHeight = film.clientHeight;
      if (!cssWidth || !cssHeight) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const pixelsWide = Math.round(cssWidth * dpr);
      const pixelsTall = Math.round(cssHeight * dpr);
      if (canvas.width !== pixelsWide || canvas.height !== pixelsTall) {
        canvas.width = pixelsWide;
        canvas.height = pixelsTall;
        context.lineCap = 'round';
        context.lineJoin = 'round';
      }

      const portrait = cssWidth / cssHeight <= 1.2;
      const height = portrait ? 660 : 620;
      const width = height * cssWidth / cssHeight;
      const scale = pixelsTall / height;
      context.setTransform(scale, 0, 0, scale, 0, 0);
      if (victoryParty) {
        arrival(context, pictures, width, height, portrait, time);
        context.fillStyle = grain;
        context.fillRect(0, 0, width, height);
        return;
      }

      const advance = smooth(.38, 8.9, time);
      const camera = width * lerp(-.08, 1.12, advance);
      const horizon = height * lerp(portrait ? .56 : .59, .67, smooth(4.1, 8.75, time));
      const departure = smooth(1.47, 5.15, time);
      const headway = smooth(5.35, 9.52, time);
      const shipX = width * (-.44 + (portrait ? .925 : 1) * departure + (portrait ? .16 : .31) * headway);
      const shipY = height * lerp(portrait ? .77 : .83, portrait ? .72 : .735, headway);
      const boatScale = Math.min(1.08, width * (portrait ? .86 : .61) / 480) * (1 - headway * .33);

      sky(context, pictures.dock, width, horizon, camera, time, portrait);
      river(context, width, height, horizon, camera, time);
      driftingBoats(context, width, horizon, camera, time);

      const fortX = width * .66 - camera * .43;
      const chainX = width * .26 - camera * .91;
      chainedPier(context, chainX, horizon + (height - horizon) * .37, fortX - (portrait ? 27 : 46), horizon - 6, portrait ? .87 : 1.04, time);
      watchFort(context, fortX, horizon + 15, portrait ? .63 : 1.05, time);

      escortBoat(context, pictures, shipX, shipY, boatScale, time, departure);
      riverbank(context, width, height, horizon, camera, time);
      wash(context, width, height, time);
      context.fillStyle = grain;
      context.fillRect(0, 0, width, height);

      film.dataset.beat = time < 2.55 ? 'blockade' : time < titleStart ? 'departure' : 'title';
      if (rasterText) {
        rasterTitles(context, width, height, cssHeight / height, portrait, time);
        return;
      }
      captions[0].style.opacity = envelope(.27, 2.84, .46, time);
      captions[1].style.opacity = envelope(3.25, 6.70, .43, time);
      for (const [index, glyph] of title.entries()) {
        const start = titleStart + index * .115;
        const progress = smooth(start, start + (index === 4 ? .35 : .69), time);
        glyph.style.opacity = progress;
        glyph.style.clipPath = index === 4 ? '' : `inset(${(1 - progress) * 87}% -12% -8% -16%)`;
        glyph.style.transform = index === 4
          ? `rotate(-8deg) scale(${lerp(1.42, 1, progress)})`
          : `translateY(${(1 - progress) * 10}px)`;
      }
    }

    render(0);
    return { duration: filmDuration, ready, render, destroy: () => film.remove() };
  }

  function createVictoryFilm(screen, party) {
    const film = createFilm(screen.querySelector('[data-film-frame]'), { victoryParty: party });
    const trip = screen.querySelector('.victory-film-route');
    const glyphs = screen.querySelectorAll('h1 span');
    const seal = screen.querySelector('.victory-film-stamp');
    const next = screen.querySelector('.victory-film-next');

    function render(ms) {
      film.render(ms);
      const time = ms / 1000;
      trip.style.opacity = smooth(1.85, 2.6, time);
      for (const [index, glyph] of glyphs.entries()) {
        const offset = index * .13;
        const stroke = smooth(2.25 + offset, 3.02 + offset, time);
        glyph.style.opacity = stroke;
        glyph.style.clipPath = `inset(${(1 - stroke) * 100 - 8}% -15% -16% -15%)`;
        glyph.style.transform = `translateY(${(1 - stroke) * 15}px)`;
      }
      const imprint = smooth(3.47, 3.89, time);
      seal.style.opacity = imprint;
      seal.style.transform = `rotate(${lerp(-22, 8, imprint)}deg) scale(${lerp(1.5, 1, imprint)})`;
      next.hidden = ms < film.duration;
    }

    render(0);
    return { ...film, render };
  }

  function playVictory(screen, party) {
    const film = createVictoryFilm(screen, party);
    let active = true;
    let frame;
    let elapsed = 0;
    let start;

    function finish() {
      cancelAnimationFrame(frame);
      elapsed = film.duration;
      film.render(elapsed);
    }

    function tick(now) {
      start ??= now;
      elapsed = now - start;
      if (elapsed >= film.duration) return finish();
      film.render(elapsed);
      frame = requestAnimationFrame(tick);
    }

    function onMotionChange(event) {
      if (event.matches) finish();
    }

    const resize = new ResizeObserver(() => film.render(elapsed));
    resize.observe(screen);
    reducedMotion.addEventListener('change', onMotionChange);
    film.ready.then(() => {
      if (!active || elapsed === film.duration) return;
      if (reducedMotion.matches) finish();
      else frame = requestAnimationFrame(tick);
    });
    return () => {
      active = false;
      resize.disconnect();
      reducedMotion.removeEventListener('change', onMotionChange);
      cancelAnimationFrame(frame);
      film.destroy();
    };
  }

  function wasSeen() {
    if (played) return true;
    try {
      return sessionStorage.getItem(seenKey) === '1';
    } catch {
      return false;
    }
  }

  function markSeen() {
    played = true;
    try {
      sessionStorage.setItem(seenKey, '1');
    } catch {
      // Theme and playback still work when local storage is disabled.
    }
  }

  function play(onDone = () => {}) {
    if (wasSeen() || reducedMotion.matches) {
      onDone();
      return;
    }
    markSeen();
    const app = document.getElementById('app');
    const wasInert = app.inert;
    const overlay = document.createElement('div');
    overlay.className = 'opening';
    overlay.dataset.testid = 'opening';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'opening-description');
    overlay.setAttribute('aria-describedby', 'opening-summary');
    overlay.innerHTML = `<h2 class="opening-description" id="opening-description">青河镖局序幕</h2>
      <p class="opening-description" id="opening-summary">黑水寨锁住渡口。镖师、船工和账房押一船货闯水路。</p>
      <button type="button" class="opening-skip" data-testid="skip-opening">跳过开场 <span aria-hidden="true">»</span></button>`;

    app.inert = true;
    document.body.append(overlay);
    const film = createFilm(overlay);
    const skip = overlay.querySelector('.opening-skip');
    let animation;
    let hardStop;
    let done = false;

    function finish() {
      if (done) return;
      done = true;
      cancelAnimationFrame(animation);
      clearTimeout(hardStop);
      document.removeEventListener('keydown', onKey);
      reducedMotion.removeEventListener('change', onMotionChange);
      film.destroy();
      overlay.remove();
      app.inert = wasInert;
      onDone();
    }

    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        finish();
      }
    }

    function onMotionChange(event) {
      if (event.matches) finish();
    }

    const start = performance.now();
    function tick(now) {
      const elapsed = now - start;
      if (elapsed >= duration) {
        finish();
        return;
      }
      film.render(elapsed);
      overlay.style.opacity = 1 - smooth(duration - 365, duration, elapsed);
      animation = requestAnimationFrame(tick);
    }

    document.addEventListener('keydown', onKey);
    reducedMotion.addEventListener('change', onMotionChange);
    skip.addEventListener('click', finish, { once: true });
    skip.focus({ preventScroll: true });
    hardStop = setTimeout(finish, duration + 45);
    animation = requestAnimationFrame(tick);
  }

  window.QHOpening = { play, createFilm, playVictory, createVictoryFilm };
})();
