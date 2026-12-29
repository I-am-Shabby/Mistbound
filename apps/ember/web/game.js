(() => {
  "use strict";
  const select = (id) => document.getElementById(id);
  const canvas = select("playfield");
  const ctx = canvas.getContext("2d");
  const game = createTowerSimulation();
  const controls = createTowerControls(renderGuide);
  const rooms = ["钟塔入口", "维修层", "传动层", "炉心前厅", "炉心"];
  const hints = [
    "看准巡刃兵抬刀，跳过横挥后可接下劈。",
    "蓄力斩能破盾。闪步绕背或从正上方下劈也能命中。",
    "飞梭俯冲前会停顿。弧光斩可以向上拦截。",
    "先挡住俯冲，再找空档解决盾卫。",
    "跳过地面冲击波，趁炉心守卫收招时追击。",
  ];
  const STEP = 1 / 60;
  const skills = ["dash", "charge", "arc"];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let previousTime = 0;
  let lag = 0;
  let audio = null;
  let noiseBuffer = null;
  let lastOutcome = "";
  let lastHud = {};

  const keycap = (action) => {
    const key = document.createElement("kbd");
    key.textContent = controls.keyLabel(action);
    return key;
  };

  function renderGuide() {
    if (!document.getElementById("guide")) return;
    const guide = select("guide");
    guide.replaceChildren();
    for (const [actions, text] of [
      [["left", "right"], "移动"], [["jump"], "跳跃"], [["attack"], "攻击"],
      [["down", "attack"], "空中下劈"], [["dash"], "闪步"], [["charge"], "蓄力斩"], [["arc"], "弧光斩"],
    ]) {
      const span = document.createElement("span");
      actions.forEach((action, index) => {
        if (index) span.append(text === "移动" ? " / " : " + ");
        span.append(keycap(action));
      });
      span.append(" " + text);
      guide.append(span);
    }
  }

  function updateHud() {
    const { room, player, enemies, doorOpen, outcome } = game.state;
    const boss = enemies.find((enemy) => enemy.kind === "boss" && enemy.hp > 0);
    const percent = boss ? Math.max(1, Math.round(100 * boss.hp / boss.maxHp)) : 0;
    const phase = boss ? (boss.hp <= boss.maxHp / 2 ? 2 : 1) : 0;
    const comboStep = player.combo;
    const comboNext = player.comboQueued ? "queued" : player.comboReady ? "ready" : "";
    const cooldowns = skills.map((skill) => {
      const seconds = player.cooldowns[skill];
      return seconds > 1e-8 ? Math.ceil(seconds * 10 - 1e-8) / 10 : 0;
    });
    if (lastHud.room !== room) {
      select("room-number").textContent = String(room + 1).padStart(2, "0") + " / 05";
      select("room-name").textContent = rooms[room];
    }

    if (lastHud.hp !== player.hp || lastHud.maxHp !== player.maxHp) {
      const health = select("health");
      select("life-label").textContent = "生命 " + player.hp + " / " + player.maxHp;
      health.setAttribute("aria-label", "生命 " + player.hp + " / " + player.maxHp);
      health.dataset.danger = String(player.hp <= 2);
      health.replaceChildren();
      for (let i = 0; i < player.maxHp; i += 1) {
        const ember = document.createElement("span");
        ember.className = "ember" + (i >= player.hp ? " empty" : "");
        health.append(ember);
      }
    }
    if (lastHud.comboStep !== comboStep || lastHud.comboNext !== comboNext) {
      const combo = select("combo");
      const label = { ready: "可接续", queued: "已接续" }[comboNext] || "连斩";
      combo.dataset.step = String(comboStep);
      combo.dataset.next = comboNext;
      combo.setAttribute("aria-label", comboStep ? `连斩 ${comboStep} / 3${comboNext ? "，" + label : ""}` : label);
      select("combo-label").textContent = label;
    }

    if (lastHud.room !== room || lastHud.doorOpen !== doorOpen) {
      const exitReady = doorOpen && room < rooms.length - 1;
      const objective = select("objective");
      objective.dataset.exit = String(exitReady);
      objective.textContent = exitReady ? "区域已清空，向右穿过通道。" : hints[room];
    }
    skills.forEach((skill, index) => {
      const rest = cooldowns[index];
      if (lastHud.cooldowns?.[index] === rest) return;
      const text = rest ? rest.toFixed(1) + "s" : "";
      const desktop = select(skill + "-cd");
      desktop.textContent = text || "就绪";
      desktop.dataset.cooling = String(Boolean(rest));
      select(skill + "-touch-cd").textContent = text;
    });

    if (lastHud.phase !== phase || lastHud.percent !== percent) {
      const bossHud = select("boss-hud");
      bossHud.hidden = !boss;
      bossHud.dataset.phase = String(phase);
      if (boss) {
        select("boss-label").textContent = phase === 2 ? "炉心守卫 · 第二阶段" : "炉心守卫";
        select("boss-health").setAttribute("aria-valuenow", percent);
        select("boss-fill").style.width = percent + "%";
      }
    }
    lastHud = { room, hp: player.hp, maxHp: player.maxHp, doorOpen, phase, percent, comboStep, comboNext, cooldowns };
    if (outcome !== lastOutcome) {
      lastOutcome = outcome;
      select("result").hidden = !outcome;
      if (outcome) {
        const win = outcome === "win" || outcome === "victory" || outcome === "won";
        select("result-title").textContent = win ? "钟塔重新运转" : "倒在钟塔中";
        select("result-info").textContent = win
          ? "炉心守卫已被击败。"
          : room === 4 ? "从炉心检查点满血重试。" : "从钟塔入口重新出发。";
        select("retry").textContent = win ? "再玩一次" : "重试";
        controls.clear();
        if (!controls.isPaused()) {
          select("retry").focus({ preventScroll: true });
        }
      }
    }
  }

  function unlockAudio() {
    if (!window.AudioContext && !window.webkitAudioContext) return;
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume().catch(() => {});
  }

  function tone(type, from, to, volume, duration) {
    const now = audio.currentTime;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, now);
    oscillator.frequency.exponentialRampToValueAtTime(to, now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  function noise(from, to, volume, duration, swell = 0.008) {
    if (!noiseBuffer) {
      noiseBuffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.24), audio.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
    }
    const now = audio.currentTime;
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = noiseBuffer;
    filter.type = "bandpass";
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(from, now);
    filter.frequency.exponentialRampToValueAtTime(to, now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + swell);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    source.start(now);
    source.stop(now + duration);
  }

  function combatSound(before, previousPhase, previousSwing) {
    if (!audio || audio.state !== "running") return;
    const { player, fx } = game.state;
    if (player !== before) return;

    if (player.attackPhase === "windup" && player.swing !== previousSwing) {
      noise(500, 1150, 0.035, 0.072, 0.026);
    } else if (player.attackPhase === "active" && previousPhase !== "active") {
      const heavy = player.combo === 3;
      noise(heavy ? 1250 : 1900, heavy ? 470 : 710, heavy ? 0.19 : 0.12, heavy ? 0.138 : 0.095, 0.016);
    }

    let contact = null;
    let blocked = false;
    let hurt = false;
    for (const effect of fx) {
      if (effect.age !== 0 || !effect.contact) continue;
      if (effect.kind === "hurt") hurt = true;
      else if (effect.kind === "block") blocked = true;
      else if (!contact || effect.strength > contact.strength) contact = effect;
    }
    if (hurt) {
      tone("triangle", 172, 57, 0.12, 0.13);
      noise(1050, 390, 0.15, 0.085);
    }
    if (blocked) {
      tone("triangle", 1020, 825, 0.095, 0.13);
      tone("sine", 1610, 1440, 0.048, 0.095);
      noise(4200, 1900, 0.12, 0.055);
    }
    if (contact) {
      const heavy = contact.strength >= 0.75;
      tone("triangle", heavy ? 168 : 226, heavy ? 44 : 78, heavy ? 0.23 : 0.145, heavy ? 0.16 : 0.11);
      noise(heavy ? 2600 : 3300, heavy ? 610 : 1100, heavy ? 0.25 : 0.16, heavy ? 0.115 : 0.072);
    }
  }

  function tick(now) {
    lag = Math.min(lag + (now - previousTime) / 1000, 0.08);
    previousTime = now;
    if (controls.isPaused() || game.state.outcome || document.hidden) {
      lag = 0;
      controls.input.pressed.clear();
    }
    while (lag >= STEP) {
      const player = game.state.player;
      const previousPhase = player.attackPhase;
      const previousSwing = player.swing;
      const advanced = game.step(STEP, controls.input);
      if (advanced !== false) {
        controls.input.pressed.clear();
        combatSound(player, previousPhase, previousSwing);
      }
      lag -= STEP;
      if (game.state.outcome) {
        lag = 0;
        break;
      }
    }
    game.state.reduceMotion = reduceMotion.matches;
    drawTower(ctx, game.state);
    updateHud();
    requestAnimationFrame(tick);
  }

  select("retry").addEventListener("click", () => {
    controls.clear();
    game.restart();
    requestAnimationFrame(() => select("retry").blur());
  });
  window.addEventListener("keydown", unlockAudio);
  window.addEventListener("pointerup", unlockAudio);
  renderGuide();
  requestAnimationFrame((now) => {
    previousTime = now;
    tick(now);
  });
})();
