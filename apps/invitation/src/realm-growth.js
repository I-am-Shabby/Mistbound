// 只提供成长表、好感检定和演出。等级、每日次数和实际入账由调用方保存。
(function (window) {
  'use strict';

  // 价格是本次升级的费用。各级加值和每日额度取当前档，不逐级相加。
  const tracks = [
    {
      key: 'insight',
      name: '观察',
      levels: [
        { price: 12, text: '查看委托带回的旧物时，能发现被人刮过的痕迹。' },
        { price: 24, text: '看清刮痕下的字，解锁追查旧物来历的委托。' },
        { price: 40, text: '打 21 点时，按已亮出的牌估算再要一张会爆点的概率。' },
      ],
    },
    {
      key: 'trick',
      name: '戏法',
      levels: [1, 2, 3].map((count, i) => ({
        price: [14, 28, 44][i],
        text: `学会时和每晚开局，把换牌券补到 ${count} 张。每手最多用 1 张。${i === 1 ? '' : '随身千术可带 ' + (i === 0 ? 2 : 3) + ' 招。'}${i === 0 ? '在 5 枚桌，17 点也能加一点，百家乐能查暗牌是不是零点，德州能自己选亮哪张。' : ''}`,
      })),
    },
    {
      key: 'echo',
      name: '余光',
      levels: [1, 2, 3].map((lv, i) => ({
        price: [12, 26, 46][i],
        text: `对普通客，底注 5 或 10 枚时生效。21 点起手是硬 12 到 16 点，有 ${lv * 2}/16 的机会查下一张会不会爆。百家乐有 ${lv}/16 的机会翻一边暗牌。查牌或翻牌会用掉本手的道具机会。德州翻牌后下小注时，对方拿边缘牌更容易弃牌。在地狱，对方加注也会更谨慎。`,
      })),
    },
    {
      key: 'mask',
      name: '伪装',
      levels: [1, 2, 3].map((bonus, i) => ({
        price: [14, 26, 42][i],
        text: `出千时，掷出的点数加 ${bonus}。不影响牌面点数。`,
      })),
    },
    {
      key: 'die',
      name: '命运',
      levels: [1, 2, 3].map((bonus, i) => ({
        price: [14, 26, 42][i],
        text: `为好感或说服掷骰时，点数加 ${bonus}。达到目标才会增加好感。`,
      })),
    },
    {
      key: 'pact',
      name: '契约',
      levels: [2, 4, 6].map((amount, i) => ({
        price: [18, 36, 54][i],
        text: `每晚打满两手，可领 ${amount} 枚筹码补助。当天只能领一次。${i === 2 ? '按半利分账的千术少付 1 枚。' : ''}`,
      })),
    },
  ];

  function roll(bonus = 0, dc = 9) {
    const raw = Math.floor(Math.random() * 16) + 1;
    const total = raw + Math.trunc(bonus);
    const margin = total - dc;
    const success = margin >= 0;
    const gain = !success ? 0 : margin >= 8 ? 8 : margin >= 4 ? 5 : 3;
    return { raw, total, success, gain };
  }

  // 正四角反棱柱上下各加一座锥，十个顶点围成十六个等边三角形。
  const tau = Math.PI * 2;
  const half = Math.sqrt(3) / 2;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const unit = (a) => {
    const length = Math.hypot(...a);
    return a.map((v) => v / length);
  };
  const cross = ([x, y, z], [u, v, w]) => [y * w - z * v, z * u - x * w, x * v - y * u];
  const mesh = (() => {
    const h = Math.sqrt(Math.SQRT2) / 2;
    const points = [
      [0, 0, -1 - h],
      [0, 0, 1 + h],
    ];
    const faces = [];
    for (let i = 0; i < 8; i++) {
      const angle = (i * tau) / 8;
      points.push([Math.cos(angle), Math.sin(angle), i % 2 ? h : -h]);
      const left = 2 + i,
        right = 2 + ((i + 2) % 8);
      faces.push([i % 2, left, right], [2 + ((i + 1) % 8), right, left]);
    }
    for (const face of faces) {
      const [a, b, c] = face.map((n) => points[n]);
      if (dot(cross(sub(c, a), sub(b, a)), a) < 0) [face[1], face[2]] = [face[2], face[1]];
    }
    return { points, faces };
  })();

  // 先把实际掷出的那一面朝向镜头。动画只旋转同一颗骰子，不重掷、不换字。
  function orient(raw) {
    const [a, b, c] = mesh.faces[raw - 1].map((i) => mesh.points[i]);
    const x = unit(sub(c, b));
    const y = unit(
      sub(
        b.map((v, i) => (v + c[i]) / 2),
        a,
      ),
    );
    const z = cross(x, y);
    return mesh.points.map((v) => [dot(v, x), dot(v, y), dot(v, z)]);
  }

  function triangle(ctx, size, fill, line, width) {
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(-half * size, size / 2);
    ctx.lineTo(half * size, size / 2);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = width;
    ctx.strokeStyle = line;
    ctx.stroke();
  }

  function enamel(ctx, number, light, focus) {
    ctx.lineJoin = 'round';
    const gold = ctx.createLinearGradient(-0.5, -0.7, 0.2, 0.55);
    gold.addColorStop(0, '#8e4527');
    gold.addColorStop(0.36, '#ffdd92');
    gold.addColorStop(0.66, '#b55a26');
    gold.addColorStop(1, '#fca05d');
    const red = ctx.createRadialGradient(-0.09, 0.03, 0, -0.09, 0.03, 0.78);
    red.addColorStop(0, focus ? '#e23d13' : '#8b0f17');
    red.addColorStop(0.65, '#400517');
    red.addColorStop(1, '#100713');
    triangle(ctx, 1, gold, '#401420', 0.024);
    triangle(ctx, 0.91, red, '#4e1413', 0.018);
    triangle(ctx, 0.81, 'transparent', '#f4883f', 0.012);
    // 角尖嵌火种，内圈用两道倒钩托住刻字。
    ctx.save();
    ctx.fillStyle = '#ffd582';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0, -0.76);
      ctx.lineTo(0.05, -0.59);
      ctx.lineTo(0, -0.49);
      ctx.lineTo(-0.05, -0.59);
      ctx.fill();
      ctx.rotate(tau / 3);
    }
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(-0.17, -0.5);
    ctx.quadraticCurveTo(-0.17, -0.36, 0, -0.3);
    ctx.quadraticCurveTo(0.17, -0.36, 0.17, -0.5);
    ctx.quadraticCurveTo(0, -0.32, -0.17, -0.5);
    ctx.fillStyle = gold;
    ctx.fill();
    ctx.save();
    ctx.scale(0.01, 0.01);
    ctx.font = 'bold 61px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff1bb';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#29000c';
    ctx.strokeText(number, 0, 24, 67);
    ctx.fillText(number, 0, 24, 67);
    if (number === 6 || number === 9) ctx.fillRect(-10, 29, 20, 2);
    ctx.restore();
    if (!focus) triangle(ctx, 1, `rgba(11,0,14,${0.87 - light * 0.65})`, 'transparent', 0.01);
  }

  function draw(ctx, points, raw, t) {
    const spin = (1 - t) ** 2.1;
    const pitch =
      (raw % 2 ? -0.32 : 0) + tau * 4 * spin + 0.13 * Math.sin(t * 9 * Math.PI) * (1 - t);
    const yaw = tau * 6.25 * spin;
    const tilt = -tau * 2.6 * spin;
    const cp = Math.cos(pitch),
      sp = Math.sin(pitch),
      cy = Math.cos(yaw),
      sy = Math.sin(yaw);
    const ct = Math.cos(tilt),
      st = Math.sin(tilt);
    const rotated = points.map(([x, y, z]) => {
      const u = x * cy + z * sy,
        v = z * cy - x * sy;
      const w = y * cp - v * sp;
      return [u * ct - w * st, w * ct + u * st, y * sp + v * cp];
    });
    const projected = rotated.map(([x, y, z]) => {
      const scale = 72 / (1 - z / 7);
      return [x * scale, y * scale];
    });
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.save();
    const ratio = ctx.canvas.width / 256;
    ctx.setTransform(ratio, 0, 0, ratio, ratio * 128, ratio * 128);
    mesh.faces.forEach(([i, j, k], index) => {
      const [ax, ay] = projected[i],
        [bx, by] = projected[j],
        [cx, cy1] = projected[k];
      // 屏幕 y 轴向下；舍弃背面，再把刻纹连同数字投到每一个可见三角形上。
      if ((cx - ax) * (by - ay) - (cy1 - ay) * (bx - ax) <= 0) return;
      const normal = unit(cross(sub(rotated[k], rotated[i]), sub(rotated[j], rotated[i])));
      const light = Math.max(0, dot(normal, [-0.43, -0.55, 0.71]));
      const mx = (ax + bx + cx) / 3,
        my = (ay + by + cy1) / 3;
      ctx.save();
      ctx.transform((cx - bx) / (2 * half), (cy1 - by) / (2 * half), mx - ax, my - ay, mx, my);
      enamel(ctx, index + 1, light, index + 1 === raw && t > 0.93);
      ctx.restore();
    });
    ctx.restore();
  }

  // 托盘的四角、四条边和内圈共用纹样，不需要图片、字体或网络资源。
  const horn = `<path fill="#792615" stroke="#f09750" d="M6 62 Q6 19 41 12 Q19 28 28 41 Q36 33 53 35 Q36 41 36 55 Q26 39 19 51 L14 74Z"/>
    <path fill="none" d="M4 96 Q13 89 10 79 Q31 83 27 56 Q45 63 60 52 L48 48 L71 35 Q68 56 86 58 M18 18 L56 56"/>
    <path fill="#ff993f" d="M14 8 L22 18 L14 29 L7 18Z M33 59 L39 69 L33 78 L27 69Z"/>`;
  const tray = `<svg class="rg-tray" aria-hidden="true" viewBox="0 0 400 280" fill="none" stroke="#e17c45" stroke-width="1.6">
    <path d="M30 4H370L396 30V250L370 276H30L4 250V30Z" fill="#210813" stroke-width="6"/>
    <path d="M45 15H355L385 45V235L355 265H45L15 235V45Z" fill="#490f18" stroke-width="2"/>
    <path d="M61 27H339L373 61V219L339 253H61L27 219V61Z" fill="#230715"/>
    <g transform="translate(200 140)">
      <circle r="103"/><circle r="96" stroke-dasharray="1 5" stroke-width="7"/><circle r="87"/>
      <path d="M0 -98L57 79L-93 -30H93L-57 79Z" stroke="#b13627"/>
      ${[0, 180]
        .map(
          (a) => `<g transform="rotate(${a})">
        <path d="M-124 -120 Q-64 -103 0 -127 Q64 -103 124 -120 M-185 -63 Q-159 0 -185 63 M-165 -73 L-136 0 L-165 73"/>
        <path fill="#e64e26" d="M-21 -119 L0 -133 L21 -119 L0 -110Z M-181 0L-154 -15L-141 0L-154 15Z"/>
      </g>`,
        )
        .join('')}
    </g>
    ${['', 'translate(400 0) scale(-1 1)', 'translate(0 280) scale(1 -1)', 'translate(400 280) scale(-1 -1)'].map((tr) => `<g transform="${tr}">${horn}</g>`).join('')}
  </svg>`;

  const active = new WeakMap();
  function animate(container, result, done) {
    if (!container) {
      done?.();
      return;
    }
    active.get(container)?.();
    const doc = container.ownerDocument;
    const stage = doc.createElement('div');
    stage.className = 'rg-die';
    stage.innerHTML = `${tray}<div class="rg-shadow"></div><canvas width="512" height="512" aria-hidden="true"></canvas><div class="rg-score" role="status"></div>`;
    container.replaceChildren(stage);
    const canvas = stage.querySelector('canvas');
    const score = stage.querySelector('.rg-score');
    const shadow = stage.querySelector('.rg-shadow');
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const { raw, total, success, gain } = result;
    const points = orient(raw);
    const ctx = canvas.getContext('2d');
    let frame,
      timer,
      finished = false;
    function reveal() {
      if (score.textContent) return;
      if (ctx) draw(ctx, points, raw, 1);
      canvas.style.transform = shadow.style.transform = '';
      const bonus = total - raw;
      const equation = bonus
        ? `${raw} ${bonus < 0 ? '−' : '+'} ${Math.abs(bonus)} = ${total}`
        : `${raw} 点`;
      score.textContent = `${equation} · ${result.lesson ? (success ? '说服成功' : '没能说服') : success ? `好感 +${gain}` : '好感不变'}`;
    }
    function finish() {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      window.cancelAnimationFrame?.(frame);
      motion?.removeEventListener?.('change', finish);
      active.delete(container);
      reveal();
      done?.();
    }
    if (!ctx || motion?.matches || doc.hidden || !window.requestAnimationFrame) {
      finish();
      return;
    }
    active.set(container, finish);
    motion?.addEventListener?.('change', finish);
    // 页面退到后台或舞台被移除时，也只交还一次控制权。
    timer = window.setTimeout(finish, 1600);
    const start = window.performance.now();
    function tick(now) {
      if (finished) return;
      const t = Math.max(0, (now - start) / 1060);
      if (!container.contains(stage)) return finish();
      if (t >= 1) {
        reveal();
        window.clearTimeout(timer);
        timer = window.setTimeout(finish, 380);
        return;
      }
      const lift = Math.abs(Math.sin(t * Math.PI * 3.8)) * (1 - t) ** 2;
      const dx = -23 * (1 - t) ** 2 * Math.cos(t * tau * 1.45);
      canvas.style.transform = `translate(${dx}%,${-13 * lift}%) scale(${1 + 0.13 * lift})`;
      shadow.style.transform = `translateX(${dx * 2}%) scale(${1 - 0.5 * lift})`;
      draw(ctx, points, raw, t);
      frame = window.requestAnimationFrame(tick);
    }
    tick(start);
  }

  window.RealmGrowth = { tracks, roll, animate };
})(window);
