const drawTowerPlayer = (() => {
  const idle = {
    hips: [0, -21], lean: 0.04, front: [8, 0], rear: [-8, 0],
    grip: [15, -23], free: [-12, -20], blade: 0.65,
  };
  const swings = [
    {
      wind: { hips: [-6, -19], lean: -0.26, front: [11, 0], rear: [-13, 0], grip: [-13, -38], free: [9, -24], blade: -2.5 },
      hit: { hips: [6, -22], lean: 0.31, front: [23, 0], rear: [-13, 0], grip: [18, -32], free: [-17, -20], blade: -0.04 },
      follow: { hips: [8, -18], lean: 0.46, front: [21, 0], rear: [-10, 0], grip: [23, -22], free: [-14, -19], blade: 0.67 },
    },
    {
      wind: { hips: [1, -15], lean: 0.25, front: [13, 0], rear: [-14, 0], grip: [13, -13], free: [-15, -25], blade: 1.20 },
      hit: { hips: [9, -25], lean: 0.20, front: [19, -3], rear: [-9, 0], grip: [25, -33], free: [-9, -15], blade: -0.44 },
      follow: { hips: [5, -25], lean: -0.19, front: [15, 0], rear: [-6, 0], grip: [11, -48], free: [-12, -21], blade: -1.78 },
    },
    {
      wind: { hips: [-6, -24], lean: -0.37, front: [15, 0], rear: [-19, 0], grip: [-5, -48], free: [-2, -46], blade: -2.09 },
      hit: { hips: [11, -21], lean: 0.56, front: [26, 0], rear: [-14, 0], grip: [40, -31], free: [35, -28], blade: 0.19 },
      follow: { hips: [12, -15], lean: 0.70, front: [23, 0], rear: [-7, 0], grip: [32, -19], free: [26, -16], blade: 0.46 },
    },
  ];
  const dash = { hips: [3, -14], lean: 0.72, front: [20, -5], rear: [-20, -8], grip: [-11, -16], free: [26, -23], blade: 3.10 };
  const airborne = { hips: [1, -23], lean: 0.12, front: [16, -7], rear: [-10, -3], grip: [17, -27], free: [-13, -24], blade: 0.57 };
  const dive = { hips: [5, -29], lean: 0.33, front: [15, -10], rear: [-11, -11], grip: [16, -22], free: [12, -23], blade: 1.48 };
  const hurt = { hips: [-7, -19], lean: -0.51, front: [11, -2], rear: [-10, 0], grip: [6, -22], free: [-24, -31], blade: 1.08 };
  const low = { hips: [3, -14], lean: 0.41, front: [15, 0], rear: [-15, 0], grip: [16, -17], free: [-13, -16], blade: 0.27 };
  const charge = { hips: [-8, -18], lean: -0.36, front: [14, 0], rear: [-17, 0], grip: [-13, -35], free: [-8, -34], blade: -2.89 };
  const bladeLength = 50;
  const armor = {
    ink: "#101921", edge: "#243643", steel: "#4e6d75", lit: "#a0aea9",
    leather: "#644c3c", sun: "#dbad73", eye: "#bdfaf0", mantle: "#327976",
    mantleShadow: "#234e53", mantleLight: "#6dbaa9",
  };

  const lerp = (from, to, t) => from + (to - from) * t;
  const point = (from, to, t) => [lerp(from[0], to[0], t), lerp(from[1], to[1], t)];
  const clamp = (t) => Math.min(1, Math.max(0, t));
  const inOut = (t) => t * t * (3 - 2 * t);
  const out = (t) => 1 - (1 - t) ** 3;

  function blend(from, to, t) {
    return {
      hips: point(from.hips, to.hips, t), lean: lerp(from.lean, to.lean, t),
      front: point(from.front, to.front, t), rear: point(from.rear, to.rear, t),
      grip: point(from.grip, to.grip, t), free: point(from.free, to.free, t),
      blade: lerp(from.blade, to.blade, t),
    };
  }

  function attackPose(swing, phase, progress, base) {
    const t = clamp(progress);
    if (phase === "windup") {
      const release = 0.64;
      if (t <= release) return blend(base, swing.wind, out(t / release));
      return blend(swing.wind, swing.hit, ((t - release) / (1 - release)) ** 2);
    }
    if (phase === "active") return blend(swing.hit, swing.follow, inOut(t));
    return blend(swing.follow, base, inOut(t));
  }

  function motionPose(actor, t) {
    const moving = Math.min(1, Math.abs(actor.vx ?? 0) / 240);
    if (!actor.grounded) {
      return actor.vy < 0 ? airborne : blend(airborne, idle, 0.45);
    }
    const cycle = Math.sin(t * 19);
    const lift = (1 - Math.cos(t * 38)) * moving;
    return {
      ...idle, hips: [1 + moving, -21 - lift], lean: 0.04 + moving * 0.18,
      front: [8 + cycle * 8 * moving, -Math.max(0, cycle) * 5 * moving],
      rear: [-8 - cycle * 8 * moving, Math.min(0, cycle) * 5 * moving],
      grip: [15 - cycle * 3 * moving, -23 - lift], free: [-12 + cycle * 7 * moving, -20],
    };
  }

  function poly(ctx, color, points) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const vertex of points.slice(1)) ctx.lineTo(...vertex);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function segment(ctx, points, color, width) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const vertex of points.slice(1)) ctx.lineTo(...vertex);
    ctx.lineWidth = width;
    ctx.lineCap = "square";
    ctx.lineJoin = "bevel";
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  function weaponTip(pose, offset) {
    return [pose.grip[0] + Math.cos(pose.blade) * (bladeLength + offset),
      pose.grip[1] + Math.sin(pose.blade) * (bladeLength + offset)];
  }

  function bladeTrail(ctx, swing, phaseProgress, heavy) {
    const front = [];
    const inside = [];
    const travel = 0.54 + clamp(phaseProgress) * 0.46;
    for (let i = 0; i <= 9; i++) {
      const sample = travel - 0.50 + i * 0.50 / 9;
      const pose = sample < 0.54
        ? blend(swing.wind, swing.hit, out(sample / 0.54))
        : blend(swing.hit, swing.follow, inOut((sample - 0.54) / 0.46));
      front.push(weaponTip(pose, 3));
      inside.push(weaponTip(pose, -16 - i / 2));
    }
    poly(ctx, heavy ? "#fcb76868" : "#8dfad16b", front.concat(inside.reverse()));
    segment(ctx, front.slice(1), heavy ? "#ffe1a3e8" : "#b3fce6de", heavy ? 3.5 : 2.5);
  }

  function boot(ctx, hip, foot, rear) {
    const knee = [lerp(hip[0], foot[0], 0.60) + (rear ? -2 : 4), lerp(hip[1], foot[1], 0.54)];
    const ankle = [foot[0], foot[1] - 3];
    segment(ctx, [hip, knee, ankle], armor.ink, 10);
    segment(ctx, [hip, knee, ankle], rear ? armor.edge : armor.steel, 6);
    segment(ctx, [knee, ankle], rear ? armor.ink : armor.edge, 6);
    ctx.fillStyle = armor.ink;
    ctx.fillRect(foot[0] - 4, foot[1] - 6, 12, 6);
    ctx.fillStyle = rear ? armor.steel : armor.lit;
    ctx.fillRect(foot[0] + 1, foot[1] - 5, 6, 1.5);
  }

  function arm(ctx, shoulder, hand, rear) {
    const elbow = [lerp(shoulder[0], hand[0], .48) + (rear ? -6 : 2), lerp(shoulder[1], hand[1], .50) + 5];
    segment(ctx, [shoulder, elbow, hand], armor.ink, rear ? 8 : 9);
    segment(ctx, [shoulder, elbow, hand], rear ? armor.steel : armor.lit, rear ? 5 : 6);
    segment(ctx, [elbow, hand], armor.leather, 4);
    ctx.fillStyle = armor.sun;
    ctx.fillRect(hand[0] - 2, hand[1] - 2, 4, 4);
  }

  function sword(ctx, pose, charged) {
    ctx.save();
    ctx.translate(...pose.grip);
    ctx.rotate(pose.blade);
    const length = bladeLength;
    poly(ctx, armor.ink, [[-8, -4], [length - 7, -5], [length + 1, 0], [length - 7, 5], [-8, 4]]);
    poly(ctx, charged ? "#f6bc7c" : "#91a6a5", [[7, -3], [length - 8, -3], [length - 1, 0], [length - 8, 3], [7, 3]]);
    segment(ctx, [[8, -3], [length - 8, -3]], charged ? "#fff2c7" : "#f4fff0", 1.5);
    ctx.fillStyle = armor.leather;
    ctx.fillRect(-7, -2, 11, 4);
    ctx.fillStyle = armor.sun;
    ctx.fillRect(2, -7, 4, 14);
    ctx.restore();
  }

  function fighter(ctx, pose, actor, t, finisher) {
    const hips = pose.hips;
    const shoulder = [hips[0] + Math.sin(pose.lean) * 23, hips[1] - Math.cos(pose.lean) * 20];
    const breeze = Math.sin(t * 10) * 2;
    const flare = Math.min(17, Math.abs(actor.vx ?? 0) * 0.03) + Math.max(0, pose.lean * 17);
    const hem = [hips[0] - 19 - flare, hips[1] + 10 + breeze];
    poly(ctx, armor.ink, [[shoulder[0] + 2, shoulder[1] - 4], [shoulder[0] - 10, shoulder[1] - 5],
      [hem[0] + 2, hem[1] - 16], hem, [hips[0] + 3, hips[1] + 4]]);
    poly(ctx, armor.mantleShadow, [[shoulder[0] - 5, shoulder[1] - 1], [hem[0] + 4, hem[1] - 12],
      [hem[0] + 3, hem[1] - 3], [hips[0] - 4, hips[1] + 1]]);
    poly(ctx, armor.mantle, [[shoulder[0] - 7, shoulder[1] + 1], [hem[0] + 4, hem[1] - 12],
      [hips[0] - 11, hips[1] - 4]]);
    boot(ctx, [hips[0] - 4, hips[1]], pose.rear, true);
    boot(ctx, [hips[0] + 4, hips[1]], pose.front, false);
    arm(ctx, [shoulder[0] - 4, shoulder[1] + 2], pose.free, true);

    ctx.save();
    ctx.translate(...hips);
    ctx.rotate(pose.lean);
    poly(ctx, armor.ink, [[-11, -21], [-6, -25], [7, -25], [12, -18], [8, 3], [-9, 3]]);
    poly(ctx, armor.edge, [[-9, -18], [-5, -22], [7, -22], [9, -17], [6, 1], [-7, 1]]);
    poly(ctx, actor.mode === "hurt" ? "#a65547" : armor.mantle, [[-8, -19], [7, -20], [8, -13],
      [2, -6], [-6, -10]]);
    segment(ctx, [[-7, -17], [2, -12], [7, -16]], armor.mantleLight, 2);
    segment(ctx, [[-8, -3], [8, -3]], armor.leather, 3);
    ctx.fillStyle = armor.sun;
    ctx.fillRect(1, -5, 4, 4);

    ctx.translate(1, -24);
    ctx.rotate(-pose.lean * 0.54);
    poly(ctx, armor.ink, [[-11, -11], [-7, -17], [5, -18], [11, -13], [14, -4], [8, 1], [-8, 1]]);
    poly(ctx, armor.steel, [[-8, -11], [-5, -15], [5, -16], [10, -12], [12, -5], [6, -1], [-6, -1]]);
    poly(ctx, armor.lit, [[-7, -13], [-5, -15], [6, -16], [9, -12], [-3, -12]]);
    poly(ctx, armor.edge, [[0, -11], [10, -10], [12, -6], [0, -5]]);
    segment(ctx, [[4, -8], [11, -8]], armor.eye, 1.8);
    ctx.restore();

    sword(ctx, pose, finisher || ["charge", "dive"].includes(actor.mode));
    arm(ctx, [shoulder[0] + 4, shoulder[1] + 3], pose.grip, false);
  }

  return function drawPlayerArt(ctx, actor, still = false) {
    const localTime = still ? 0 : actor.poseTime;
    const base = motionPose(actor, localTime);
    const combo = Math.min(3, Math.max(1, actor.combo || 1));
    const isSwing = actor.mode === "normal";
    const swing = swings[combo - 1];
    const phase = actor.attackPhase || "windup";
    const phaseProgress = actor.phaseProgress ?? 0;
    let pose = base;
    if (isSwing) pose = attackPose(swing, phase, phaseProgress, base);
    else if (actor.mode === "dash") pose = dash;
    else if (actor.mode === "dive") pose = dive;
    else if (actor.mode === "hurt") pose = hurt;
    else if (actor.mode === "land") pose = low;
    else if (actor.mode === "charge") pose = actor.actionTime > 0.17 ? charge : swings[2].follow;
    else if (actor.mode === "arc") pose = attackPose(swings[1], "active", clamp((0.29 - actor.actionTime) / 0.16), base);

    ctx.save();
    ctx.translate(Math.round(actor.x), Math.round(actor.y));
    ctx.scale(actor.face < 0 ? -1 : 1, 1);
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 4, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#050b1084";
    ctx.fill();
    if (actor.mode === "dash" && !still) {
      for (let i = 0; i < 4; i++) segment(ctx, [[-63 + i * 7, -6 - i * 8], [-18, -6 - i * 8]], "#a3e2cf63", 2);
    }
    if (isSwing && phase === "active") bladeTrail(ctx, swing, phaseProgress, combo === 3);
    if (actor.mode === "arc") bladeTrail(ctx, swings[1], clamp((0.29 - actor.actionTime) / 0.19), false);
    if (actor.mode === "dive" && !still) {
      segment(ctx, [[-13, -42], [-8, -24], [-5, 5]], "#f7b37577", 2);
      segment(ctx, [[20, -43], [23, -24], [25, 8]], "#f7b37577", 2);
    }
    fighter(ctx, pose, actor, localTime, isSwing && combo === 3);
    ctx.restore();
  };
})();
