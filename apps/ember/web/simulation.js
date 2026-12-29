function createTowerSimulation() {
  "use strict";
  const FLOOR = 420;
  const ROOM_WIDTH = 960;
  const COYOTE = 0.10;
  const JUMP_BUFFER = 0.12;
  const TOP_SPEED = 273;
  const rooms = [
    { platforms: [], enemies: [["swordsman", 405], ["swordsman", 718]] },
    { platforms: [[354, 363, 162]], enemies: [["shield", 498], ["swordsman", 748]] },
    { platforms: [[194, 356, 132], [417, 316, 136], [630, 353, 145]], enemies: [["flyer", 330, 302], ["flyer", 669, 276], ["swordsman", 811]] },
    { platforms: [[237, 361, 150], [553, 351, 143]], enemies: [["shield", 410], ["flyer", 597, 288], ["swordsman", 781]] },
    { platforms: [], enemies: [["boss", 706]] },
  ];
  const stats = {
    swordsman: { hp: 5, width: 34, height: 48, speed: 116, range: 62, sight: 208 },
    shield: { hp: 8, width: 39, height: 49, speed: 78, range: 68, sight: 218 },
    flyer: { hp: 5, width: 36, height: 29, speed: 103, range: 290, sight: 310 },
    boss: { hp: 45, width: 86, height: 100, speed: 117, range: 112, sight: 960 },
  };
  const groundSlashes = [
    { windup: 6, active: 4, recovery: 9, bufferStart: 8, bufferEnd: 15, damage: 2, reach: 65, height: 47, lunge: 208, impulse: 138, strength: 0.45 },
    { windup: 7, active: 4, recovery: 9, bufferStart: 9, bufferEnd: 16, damage: 2, reach: 75, height: 60, lunge: 244, impulse: 178, strength: 0.55 },
    { windup: 9, active: 5, recovery: 13, damage: 3, reach: 94, height: 55, lunge: 326, impulse: 276, strength: 0.90 },
  ];
  const airSlash = { windup: 5, active: 4, recovery: 8, damage: 2, reach: 68, height: 53, lunge: 0, impulse: 142, strength: 0.45 };
  const state = { t: 0 };
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const approach = (value, target, max) => value + clamp(target - value, -max, max);
  const direction = (delta, fallback = 1) => Math.sign(delta) || fallback;

  function openRoom(index, health = 7) {
    const { platforms, enemies } = rooms[index];
    Object.assign(state, {
      room: index, outcome: "", doorOpen: false, wave: null, marker: null, freeze: 0, fx: [],
      platforms: platforms.map(([x, y, w]) => ({ x, y, w, h: 12 })),
      player: {
        x: 99, y: FLOOR, vx: 0, vy: 0, face: 1, hp: index === 4 ? 7 : health, maxHp: 7,
        grounded: true, invulnerable: 0, coyote: 0, buffer: 0, spentDive: false, rising: false,
        mode: "idle", actionTime: 0, poseTime: 0, usedStrike: false, swing: null,
        combo: 0, attackPhase: "", attackProgress: 0, phaseProgress: 0, comboReady: false, comboQueued: false,
        cooldowns: { dash: 0, charge: 0, arc: 0 },
      },
      enemies: enemies.map(([kind, x, y = FLOOR]) => ({
        kind, x, y, homeX: x, homeY: y, hp: stats[kind].hp, maxHp: stats[kind].hp, face: -1,
        mode: "patrol", actionTime: 0, move: "", sequence: 0, flash: 0, guardFlash: 0,
        stagger: 0, impulse: 0, dx: 0, dy: 0,
      })),
    });
  }

  function setMode(actor, mode, seconds) {
    if (actor.mode === "normal" && mode !== "normal") {
      actor.swing = null;
      actor.combo = 0;
      actor.attackPhase = "";
      actor.attackProgress = 0;
      actor.phaseProgress = 0;
      actor.comboReady = false;
      actor.comboQueued = false;
    }
    actor.mode = mode;
    actor.actionTime = seconds;
    actor.usedStrike = false;
  }

  function effect(kind, x, y, duration = 0.19, strength = 0.5, dir = 1, contact = false) {
    state.fx.push({ kind, x, y, duration, strength, dir, contact, age: 0 });
  }

  function strike(kind, damage, bounds, swing = null) {
    const player = state.player;
    const heavy = ["dive", "charge", "finisher"].includes(kind);
    const strength = swing?.profile.strength ?? (heavy ? 0.8 : 0.55);
    const impulse = swing?.profile.impulse ?? (heavy ? 208 : 140);
    let hit = false;
    for (const enemy of state.enemies) {
      if (!enemy.hp || swing?.targets.has(enemy)) continue;
      const { width, height } = stats[enemy.kind];
      if (enemy.x + width * 0.5 < bounds.left || enemy.x - width * 0.5 > bounds.right
        || enemy.y < bounds.top || enemy.y - height > bounds.bottom) continue;
      swing?.targets.add(enemy);
      const facingShield = enemy.kind === "shield" && enemy.stagger <= 0
        && (player.x - enemy.x) * enemy.face >= -8;
      if (facingShield && kind !== "charge" && kind !== "dive") {
        enemy.guardFlash = 0.16;
        effect("block", enemy.x + enemy.face * 20, enemy.y - 25, 0.22, 0.32, -enemy.face, true);
        state.freeze = Math.max(state.freeze, 1 / 60);
        continue;
      }
      enemy.hp = Math.max(0, enemy.hp - damage);
      enemy.flash = heavy ? 0.19 : 0.13;
      const push = direction(enemy.x - player.x, player.face);
      if (enemy.kind !== "boss") enemy.impulse = impulse * push;
      if (kind === "charge" && enemy.kind === "shield") {
        enemy.stagger = 1.05;
        setMode(enemy, "recover", 1.05);
      }
      if (swing && enemy.kind === "swordsman" && enemy.mode !== "strike") {
        setMode(enemy, "recover", heavy ? 0.24 : 0.15);
      }
      if (enemy.kind === "flyer" && kind === "arc" && enemy.mode === "strike") {
        setMode(enemy, "recover", 0.73);
      }
      const impactX = clamp(enemy.x - push * width * 0.34, bounds.left, bounds.right);
      const impactY = clamp(enemy.y - height * 0.52, bounds.top, bounds.bottom);
      effect(kind, impactX, impactY, heavy ? 0.32 : 0.23, strength, push, true);
      hit = true;
    }
    if (hit) state.freeze = Math.max(state.freeze, (heavy ? 5 : 3) / 60);
    return hit;
  }

  function frontal(distance, above, below) {
    const p = state.player;
    return {
      left: p.x - (p.face === 1 ? 16 : distance), right: p.x + (p.face === 1 ? distance : 16),
      top: p.y - above, bottom: p.y + below,
    };
  }

  function jump(player) {
    player.vy = -547;
    player.grounded = false;
    player.coyote = 0;
    player.buffer = 0;
    player.rising = true;
  }

  function beginSlash(player, combo = 1) {
    const profile = player.grounded ? groundSlashes[combo - 1] : airSlash;
    const length = profile.windup + profile.active + profile.recovery;
    player.swing = { profile, length, frame: 0, targets: new Set() };
    player.combo = combo;
    player.comboQueued = false;
    setMode(player, "normal", length / 60);
    updateAttackPose(player);
  }

  function updateAttackPose(player) {
    const { profile, length, frame } = player.swing;
    const activeEnd = profile.windup + profile.active;
    player.attackProgress = clamp(frame / length, 0, 1);
    if (frame < profile.windup) {
      player.attackPhase = "windup";
      player.phaseProgress = frame / profile.windup;
    } else if (frame < activeEnd) {
      player.attackPhase = "active";
      player.phaseProgress = clamp((frame - profile.windup) / (profile.active - 1), 0, 1);
    } else {
      player.attackPhase = "recovery";
      player.phaseProgress = clamp((frame - activeEnd) / (profile.recovery - 1), 0, 1);
    }
    player.comboReady = player.grounded && !player.comboQueued
      && frame >= profile.bufferStart && frame < profile.bufferEnd;
  }

  function advanceSlash(player, input, move, dt) {
    if (player.comboReady && player.grounded && input.pressed.has("attack")) {
      player.comboQueued = true;
    }
    const swing = player.swing;
    swing.frame += dt * 60;
    if (swing.frame >= swing.length) {
      if (player.comboQueued && player.grounded) {
        if (move) player.face = move;
        beginSlash(player, player.combo + 1);
      } else {
        setMode(player, "idle", 0);
      }
      return;
    }
    player.actionTime = (swing.length - swing.frame) / 60;
    updateAttackPose(player);
  }

  function readPlayer(p, input, dt) {
    p.poseTime += dt;
    for (const skill of ["dash", "charge", "arc"]) p.cooldowns[skill] = Math.max(0, p.cooldowns[skill] - dt);
    p.invulnerable = Math.max(0, p.invulnerable - dt);
    p.coyote = p.grounded ? COYOTE : Math.max(0, p.coyote - dt);
    p.buffer = input.pressed.has("jump") ? JUMP_BUFFER : Math.max(0, p.buffer - dt);

    const move = Number(input.held.has("right")) - Number(input.held.has("left"));
    const wasSlashing = p.mode === "normal";
    if (wasSlashing) {
      advanceSlash(p, input, move, dt);
    } else if (p.mode !== "idle") {
      p.actionTime -= dt;
      if (!p.usedStrike && p.mode === "charge" && p.actionTime <= 0.17) {
        p.usedStrike = true;
        strike("charge", 6, frontal(116, 67, 7));
      }
      if (!p.usedStrike && p.mode === "arc" && p.actionTime <= 0.235) {
        p.usedStrike = true;
        strike("arc", 4, frontal(110, 154, -9));
      }
      if (p.actionTime <= 0) setMode(p, "idle", 0);
    }

    if (p.mode === "idle" && move) p.face = move;
    if (p.buffer > 0 && p.coyote > 0 && ["idle", "normal", "arc"].includes(p.mode)) jump(p);
    if (p.rising && p.vy < 0 && !input.held.has("jump")) {
      p.vy *= 0.52;
      p.rising = false;
    }
    if (p.mode === "idle") {
      if (input.pressed.has("dash") && p.cooldowns.dash <= 0) {
        p.cooldowns.dash = 1.08;
        setMode(p, "dash", 0.15);
      } else if (p.grounded && input.pressed.has("charge") && p.cooldowns.charge <= 0) {
        p.cooldowns.charge = 3.6;
        setMode(p, "charge", 0.55);
      } else if (input.pressed.has("arc") && p.cooldowns.arc <= 0) {
        p.cooldowns.arc = 4.1;
        setMode(p, "arc", 0.29);
      } else if (!p.grounded && !p.spentDive && (input.pressed.has("dive")
        || (!wasSlashing && input.pressed.has("attack") && input.held.has("down")))) {
        p.spentDive = true;
        p.rising = false;
        setMode(p, "dive", 1);
      } else if (!wasSlashing && input.pressed.has("attack")) {
        beginSlash(p);
      }
    }

    if (p.mode === "dash") {
      p.vx = p.face * 690;
      p.vy = 0;
    } else if (p.mode === "dive") {
      p.vx = 88 * move;
      p.vy = 810;
    } else {
      const locked = ["charge", "land", "hurt"].includes(p.mode);
      const speed = p.swing && p.grounded ? TOP_SPEED * 0.27 : TOP_SPEED;
      const forwardStep = p.swing && p.grounded && p.attackPhase === "active" ? p.swing.profile.lunge : 0;
      const target = forwardStep ? p.face * forwardStep : locked ? 0 : move * speed;
      p.vx = approach(p.vx, target, dt * (p.mode === "hurt" ? 620 : p.grounded ? 3900 : 2200));
      p.vy = Math.min(690, p.vy + (p.vy < 0 ? 1410 : 2150) * dt);
    }

    const oldY = p.y;
    p.x = clamp(p.x + p.vx * dt, 17, ROOM_WIDTH - 17);
    p.y += p.vy * dt;
    const diving = p.mode === "dive";
    if (diving && strike("dive", 4, { left: p.x - 34, right: p.x + 34, top: oldY - 7, bottom: p.y + 24 })) {
      p.vy = -370;
      setMode(p, "idle", 0);
      p.grounded = false;
    } else {
      land(p, oldY);
      if (p.grounded && diving) {
        effect("dive", p.x, p.y - 3, 0.20);
        setMode(p, "land", 0.13);
      }
    }
    if (p.swing && p.attackPhase === "active") {
      const { profile } = p.swing;
      const strikeKind = p.combo === 3 ? "finisher" : "hit";
      strike(strikeKind, profile.damage, frontal(profile.reach, profile.height, 8), p.swing);
    }
  }

  function land(p, oldY) {
    const wasGrounded = p.grounded;
    p.grounded = false;
    if (p.vy < 0) return;
    let surface = FLOOR;
    for (const block of state.platforms) {
      if (p.x + 10 > block.x && p.x - 10 < block.x + block.w && oldY <= block.y + 1.1) {
        surface = Math.min(surface, block.y);
      }
    }
    if (p.y < surface) return;
    p.y = surface;
    p.vy = 0;
    p.grounded = true;
    p.rising = false;
    p.spentDive = false;
    if (!wasGrounded && p.buffer > 0 && ["idle", "normal", "arc"].includes(p.mode)) jump(p);
  }

  function hurt(x) {
    const p = state.player;
    if (p.hp <= 0 || p.invulnerable > 0 || p.mode === "dash") return;
    p.hp -= 1;
    p.invulnerable = 0.90;
    p.grounded = false;
    p.vx = direction(p.x - x, -p.face) * 225;
    p.vy = -160;
    setMode(p, "hurt", 0.24);
    state.freeze = Math.max(state.freeze, 3 / 60);
    effect("hurt", p.x, p.y - 22, 0.19, 0.55, direction(p.vx), true);
    if (p.hp === 0) state.outcome = "lose";
  }

  function attackTell(enemy, player) {
    const boss = enemy.kind === "boss";
    enemy.face = direction(player.x - enemy.x, enemy.face);
    if (boss) {
      const phase2 = enemy.hp <= enemy.maxHp / 2;
      const pattern = phase2 ? ["sweep", "wave", "leap"] : ["sweep", "wave"];
      enemy.move = pattern[enemy.sequence++ % pattern.length];
      if (enemy.move === "leap") {
        state.marker = { x: clamp(player.x, 92, 868), y: FLOOR, radius: 77 };
      }
      setMode(enemy, "windup", enemy.move === "leap" ? 0.79 : enemy.move === "wave" ? 0.64 : 0.51);
    } else {
      enemy.move = enemy.kind;
      setMode(enemy, "windup", enemy.kind === "flyer" ? 0.53 : enemy.kind === "shield" ? 0.48 : 0.36);
      if (enemy.kind === "flyer") {
        const vectorX = player.x - enemy.x;
        const vectorY = player.y - 13 - enemy.y;
        const magnitude = Math.max(1, Math.hypot(vectorX, vectorY));
        enemy.dx = vectorX * 390 / magnitude;
        enemy.dy = vectorY * 390 / magnitude;
      }
    }
  }

  function attackStart(enemy) {
    const { move, kind } = enemy;
    setMode(enemy, "strike", kind === "flyer" ? 0.57 : move === "leap" ? 0.38 : move === "wave" ? 0.20 : 0.21);
    if (move === "leap") enemy.leapStart = enemy.x;
    if (move === "wave") {
      state.wave = { x: enemy.x, y: FLOOR, dir: enemy.face, spent: false };
      effect("charge", enemy.x, FLOOR - 3, 0.27);
    }
  }

  function activeEnemy(enemy, player, dt) {
    const { move, kind } = enemy;
    if (kind === "flyer") {
      enemy.x = clamp(enemy.x + enemy.dx * dt, 25, ROOM_WIDTH - 25);
      enemy.y = clamp(enemy.y + enemy.dy * dt, 180, FLOOR - 4);
      if (Math.abs(player.x - enemy.x) < 32 && player.y > enemy.y - 22 && player.y - 42 < enemy.y) hurt(enemy.x);
    } else if (move === "leap" && state.marker) {
      const progress = clamp(1 - enemy.actionTime / 0.38, 0, 1);
      enemy.x = enemy.leapStart + (state.marker.x - enemy.leapStart) * progress;
      enemy.y = FLOOR - Math.sin(progress * Math.PI) * 112;
      if (progress >= 0.98) {
        if (Math.abs(player.x - enemy.x) < state.marker.radius && player.y >= FLOOR - 33) hurt(enemy.x);
        effect("dive", enemy.x, FLOOR - 3, 0.31);
        state.marker = null;
      }
    } else if (move !== "wave") {
      if (kind === "shield") enemy.x = clamp(enemy.x + enemy.face * 137 * dt, 27, 933);
      const distance = (player.x - enemy.x) * enemy.face;
      if (distance > -18 && distance < stats[kind].range + 15 && player.y >= FLOOR - (kind === "boss" ? 48 : 37)) hurt(enemy.x);
    }
  }

  function stepEnemy(enemy, dt) {
    if (!enemy.hp) return;
    const player = state.player;
    const { kind } = enemy;
    const { speed, range, sight } = stats[kind];
    enemy.flash = Math.max(0, enemy.flash - dt);
    enemy.guardFlash = Math.max(0, enemy.guardFlash - dt);
    enemy.stagger = Math.max(0, enemy.stagger - dt);
    if (enemy.impulse !== 0) {
      enemy.x = clamp(enemy.x + enemy.impulse * dt, 27, ROOM_WIDTH - 27);
      enemy.impulse = approach(enemy.impulse, 0, 1400 * dt);
    }
    enemy.actionTime -= dt;
    if (enemy.mode === "windup") {
      if (enemy.actionTime <= 0) attackStart(enemy);
      return;
    }
    if (enemy.mode === "strike") {
      activeEnemy(enemy, player, dt);
      if (enemy.actionTime <= 0) setMode(enemy, "recover", enemy.move === "leap" ? 1.06 : kind === "boss" ? 0.77 : 0.56);
      return;
    }
    if (enemy.mode === "recover" && enemy.actionTime > 0) {
      if (kind === "flyer") enemy.y = approach(enemy.y, enemy.homeY, 128 * dt);
      return;
    }

    const diff = player.x - enemy.x;
    const seesPlayer = Math.abs(diff) <= sight;
    if (seesPlayer && Math.abs(diff) < range && (kind === "flyer" || kind === "boss" || player.y > FLOOR - 93)) {
      attackTell(enemy, player);
      return;
    }

    setMode(enemy, seesPlayer ? "approach" : "patrol", 0);
    if (seesPlayer) {
      enemy.face = direction(diff, enemy.face);
    } else if (Math.abs(enemy.x - enemy.homeX) >= 64) {
      enemy.face = direction(enemy.homeX - enemy.x, enemy.face);
    }
    if (kind === "flyer") {
      enemy.y = approach(enemy.y, enemy.homeY + Math.sin(state.t * 3 + enemy.homeX) * 17, 150 * dt);
    }
    enemy.x = clamp(enemy.x + enemy.face * speed * dt * (seesPlayer ? 1 : 0.39), 43, ROOM_WIDTH - 43);
  }

  function step(dt, input) {
    if (state.outcome) return;
    state.t += dt;
    for (const fx of state.fx) fx.age += dt;
    state.fx = state.fx.filter((fx) => fx.age < fx.duration);
    if (state.freeze > 0) {
      state.freeze = state.freeze <= dt + 1e-8 ? 0 : state.freeze - dt;
      return false;
    }
    readPlayer(state.player, input, dt);
    for (const enemy of state.enemies) {
      if (state.outcome || state.freeze > 0) break;
      stepEnemy(enemy, dt);
    }
    if (state.wave && state.freeze <= 0 && !state.outcome) {
      const wave = state.wave;
      wave.x += wave.dir * 438 * dt;
      if (!wave.spent && Math.abs(state.player.x - wave.x) < 23 && state.player.y > FLOOR - 26) {
        wave.spent = true;
        hurt(wave.x);
      }
      if (wave.x < -33 || wave.x > ROOM_WIDTH + 33) state.wave = null;
    }
    state.doorOpen = state.enemies.every((enemy) => enemy.hp === 0);
    if (state.doorOpen && !state.outcome) {
      if (state.room === 4) state.outcome = "win";
      else if (state.player.x >= 921) openRoom(state.room + 1, state.player.hp);
    }
    return true;
  }

  openRoom(0);
  return {
    state,
    step,
    restart() {
      openRoom(state.room === 4 && state.outcome !== "win" ? 4 : 0);
    },
  };
}
