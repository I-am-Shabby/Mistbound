const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const createSimulation = vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, "simulation.js"), "utf8") + "\ncreateTowerSimulation;",
);
const drawPlayer = vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, "player-art.js"), "utf8") + "\ndrawTowerPlayer;",
);
const STEP = 1 / 60;

function tick(game, pressed = [], held = pressed) {
  return game.step(STEP, { pressed: new Set(pressed), held: new Set(held) });
}

function frames(game, count, pressed = [], held = pressed) {
  for (let i = 0; i < count; i++) tick(game, pressed, held);
}

function sparringEnemy(game, kind = "swordsman") {
  const enemy = game.state.enemies[0];
  enemy.kind = kind;
  enemy.x = game.state.player.x + 61;
  enemy.face = -1;
  enemy.mode = "recover";
  enemy.actionTime = 10;
  enemy.hp = kind === "shield" ? 8 : 5;
  return enemy;
}

function drawPose(player) {
  const positions = [];
  const angles = [];
  const empty = () => {};
  const context = {
    translate: (x, y) => positions.push([x, y]),
    rotate: (radians) => angles.push(radians),
    save: empty, restore: empty, scale: empty, ellipse: empty, beginPath: empty,
    moveTo: empty, lineTo: empty, closePath: empty, fill: empty, fillRect: empty, stroke: empty,
  };
  drawPlayer(context, player);
  return { hips: positions[1], grip: positions.at(-1), bladeAngle: angles.at(-1) };
}

test("early taps and held attack cannot fund a follow-up", () => {
  const game = createSimulation();
  const player = game.state.player;
  frames(game, 6, ["attack"]); // Repeated edges while the sword is winding up.
  assert.equal(player.attackPhase, "windup");
  assert.equal(player.comboQueued, false);
  frames(game, 20, [], ["attack"]);
  assert.equal(player.mode, "idle");
  assert.equal(player.combo, 0);
});

test("a single tap in the window starts only one new swing after full recovery", () => {
  const game = createSimulation();
  const player = game.state.player;
  tick(game, ["attack"]);
  frames(game, 8);
  assert.equal(player.comboReady, true);
  tick(game, ["attack"]);
  assert.equal(player.comboQueued, true);
  assert.equal(player.combo, 1);
  frames(game, 9);
  assert.equal(player.attackPhase, "recovery");
  tick(game);
  assert.equal(player.attackPhase, "windup");
  assert.equal(player.phaseProgress, 0);
  assert.equal(player.combo, 2);
  frames(game, 20);
  assert.equal(player.mode, "idle");
});

test("rapid taps preserve all phases in the three-hit sequence", () => {
  const game = createSimulation();
  const player = game.state.player;
  const sequence = [];
  for (let i = 0; i < 67; i++) {
    tick(game, ["attack"]);
    const phase = player.combo + ":" + (player.attackPhase || player.mode);
    const last = sequence.at(-1);
    if (last?.[0] === phase) last[1]++;
    else sequence.push([phase, 1]);
  }
  assert.deepEqual(sequence, [
    ["1:windup", 6], ["1:active", 4], ["1:recovery", 9],
    ["2:windup", 7], ["2:active", 4], ["2:recovery", 9],
    ["3:windup", 9], ["3:active", 5], ["3:recovery", 13],
    ["0:idle", 1],
  ]);
  tick(game, ["attack"]);
  assert.equal(player.combo, 1);
});

test("each slash releases out of anticipation, reaches forward on contact and settles before the next", () => {
  const game = createSimulation();
  const player = game.state.player;
  const idle = drawPose(player);
  const movement = new Map();
  for (let i = 0; i < 67; i++) {
    tick(game, ["attack"]);
    const phase = player.attackPhase || player.mode;
    const key = `${player.combo}:${phase}`;
    if (!movement.has(key)) movement.set(key, []);
    movement.get(key).push(drawPose(player));
  }

  for (let combo = 1; combo <= 3; combo++) {
    const windup = movement.get(`${combo}:windup`);
    const contact = movement.get(`${combo}:active`)[0];
    const recovery = movement.get(`${combo}:recovery`).at(-1);
    const neutral = (movement.get(`${combo + 1}:windup`) || movement.get("0:idle"))[0];
    assert.notDeepEqual(windup[3].hips, windup[0].hips);
    assert.ok(Math.abs(contact.bladeAngle) < 0.5);
    assert.ok(contact.grip[0] > idle.grip[0]);
    assert.ok(Math.abs(windup.at(-1).bladeAngle - contact.bladeAngle)
      < Math.abs(windup[3].bladeAngle - contact.bladeAngle));
    assert.ok(Math.hypot(recovery.grip[0] - neutral.grip[0], recovery.grip[1] - neutral.grip[1]) < 2);
    assert.ok(Math.abs(recovery.bladeAngle - neutral.bladeAngle) < 0.06);
  }
});

test("a landed swing lunges, contacts an enemy once, and applies three frames of hit-stop", () => {
  const game = createSimulation();
  const player = game.state.player;
  const enemy = sparringEnemy(game);
  const originalX = player.x;
  frames(game, 6, ["attack"]);
  assert.equal(enemy.hp, 5);
  assert.equal(game.state.fx.length, 0);
  tick(game);
  assert.equal(player.attackPhase, "active");
  assert.ok(player.x > originalX);
  assert.equal(enemy.hp, 3);
  assert.ok(enemy.flash > 0);
  assert.ok(enemy.impulse > 0);
  assert.ok(game.state.fx.some((fx) => fx.kind === "hit" && fx.contact && fx.age === 0));
  const frozenProgress = player.attackProgress;
  const frozenPose = drawPose(player);
  const frozenPoseTime = player.poseTime;
  for (let i = 0; i < 3; i++) {
    assert.equal(tick(game), false);
    assert.equal(player.attackProgress, frozenProgress);
    assert.equal(player.poseTime, frozenPoseTime);
    assert.deepEqual(drawPose(player), frozenPose);
  }
  assert.equal(tick(game), true);
  assert.ok(player.attackProgress > frozenProgress);
  frames(game, 12);
  assert.equal(enemy.hp, 3);
});

test("the third swing uses heavier contact, recoil, and five frames of hit-stop", () => {
  const game = createSimulation();
  const enemy = sparringEnemy(game);
  enemy.hp = 8;
  let contact;
  for (let i = 0; i < 75 && !contact; i++) {
    tick(game, ["attack"]);
    contact = game.state.fx.find((fx) => fx.kind === "finisher" && fx.contact && fx.age === 0);
  }
  assert.ok(contact);
  assert.equal(game.state.player.combo, 3);
  assert.equal(game.state.player.attackPhase, "active");
  assert.equal(enemy.hp, 1);
  assert.ok(contact.strength > 0.8);
  assert.ok(enemy.impulse > 200);
  for (let i = 0; i < 5; i++) assert.equal(tick(game), false);
  assert.equal(tick(game), true);
});

test("shield blocks a frontal slash, then the charge breaks its guard", () => {
  const game = createSimulation();
  const enemy = sparringEnemy(game, "shield");
  tick(game, ["attack"]);
  frames(game, 6);
  assert.equal(enemy.hp, 8);
  assert.ok(enemy.guardFlash > 0);
  assert.ok(game.state.fx.some((fx) => fx.kind === "block" && fx.contact && fx.age === 0));
  assert.equal(tick(game), false);
  assert.equal(tick(game), true);
  frames(game, 20);
  tick(game, ["charge"]);
  frames(game, 25);
  assert.equal(enemy.hp, 2);
  assert.ok(enemy.stagger > 0);
  assert.ok(game.state.fx.some((fx) => fx.kind === "charge" && fx.contact));
});

test("airborne attack has one complete swing and down plus attack uses the dive", () => {
  const game = createSimulation();
  const player = game.state.player;
  tick(game, ["jump", "attack"]);
  assert.equal(player.grounded, false);
  assert.equal(player.combo, 1);
  frames(game, 17, ["attack"], ["attack", "jump"]);
  assert.equal(player.mode, "idle");
  assert.equal(player.combo, 0);
  tick(game, ["attack"], ["attack", "down"]);
  assert.equal(player.mode, "dive");
  assert.ok(player.vy > 0);
  frames(game, 30);
  assert.equal(player.grounded, true);
  assert.equal(player.mode, "idle");
});

test("normal gameplay inputs clear all five rooms and both Boss phases", (t) => {
  const game = createSimulation();
  const visited = new Set();
  const cleared = new Set();
  const bossMoves = new Set();
  const pending = new Set();
  let previousHeld = new Set();
  let jumpUntil = 0;
  let frame = 0;

  for (; frame < 7200 && !game.state.outcome; frame++) {
    const { room, player, enemies, wave, marker, doorOpen } = game.state;
    visited.add(room + 1);
    if (doorOpen) cleared.add(room + 1);
    const target = enemies.reduce((nearest, enemy) => {
      if (!enemy.hp) return nearest;
      return !nearest || Math.abs(enemy.x - player.x) < Math.abs(nearest.x - player.x)
        ? enemy : nearest;
    }, null);
    const held = new Set();
    if (!target) {
      held.add("right");
    } else {
      const delta = target.x - player.x;
      const distance = Math.abs(delta);
      const towards = delta < 0 ? "left" : "right";
      const boss = target.kind === "boss";
      const shield = target.kind === "shield";
      const flyer = target.kind === "flyer";
      const up = player.y - target.y;
      const runDistance = boss ? 72 : shield && !target.stagger ? 91 : 47;
      const facing = delta * player.face >= 0;
      const waitForLeap = boss && target.hp <= target.maxHp / 2 && !bossMoves.has("leap");
      if (distance > runDistance || !facing) held.add(towards);
      if (boss && target.move) bossMoves.add(target.move);

      const approachingWave = wave && !wave.spent && (player.x - wave.x) * wave.dir > 0
        && Math.abs(wave.x - player.x) < 89;
      const overheadLeap = marker && Math.abs(marker.x - player.x) < marker.radius + 26;
      const imminentSwing = target.mode === "windup" && target.actionTime < 0.25
        && distance < (boss ? 132 : 77) && (boss ? target.move === "sweep" : !flyer);
      const reachFlyer = flyer && up > 40 && distance < 100;
      if (player.grounded && frame >= jumpUntil && (approachingWave || imminentSwing || reachFlyer)) {
        jumpUntil = frame + 25;
      }
      if (frame < jumpUntil) held.add("jump");

      if (boss && overheadLeap) {
        held.clear();
        held.add(marker.x > 790 || (marker.x >= 170 && marker.x > player.x) ? "left" : "right");
        if (target.actionTime < 0.17 && !player.cooldowns.dash) held.add("dash");
      } else if (!waitForLeap && frame % 6 === 0 && player.mode === "idle" && facing) {
        const roomForCharge = !boss || (target.mode === "recover" && target.actionTime > 0.30);
        if (roomForCharge && player.grounded && !held.has("jump") && distance <= 117
          && up < 66 && !player.cooldowns.charge) held.add("charge");
        else if (!shield && up > 18 && up < 150 && distance <= 106 && !player.cooldowns.arc) held.add("arc");
        else if ((!flyer || Math.abs(up) <= 50) && distance <= (boss ? 92 : 78)) held.add("attack");
      } else if (!waitForLeap && frame % 6 === 0 && player.comboReady && distance <= (boss ? 108 : 90)) {
        held.add("attack");
      }
    }
    for (const action of held) {
      if (!previousHeld.has(action)) pending.add(action);
    }
    if (tick(game, pending, held) !== false) pending.clear();
    previousHeld = held;
  }

  const { outcome, room, player, enemies, doorOpen } = game.state;
  assert.equal(outcome, "win", `room ${room + 1}, player HP ${player.hp}, remaining HP ${enemies.map((enemy) => enemy.hp)}`);
  if (doorOpen) cleared.add(room + 1);
  assert.deepEqual([...visited], [1, 2, 3, 4, 5]);
  assert.deepEqual([...cleared], [1, 2, 3, 4, 5]);
  assert.deepEqual([...bossMoves].sort(), ["leap", "sweep", "wave"]);
  t.diagnostic(`All five rooms in ${(frame / 60).toFixed(1)} seconds, ${player.hp} HP remaining.`);
});
