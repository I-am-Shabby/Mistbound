(() => {
  'use strict';

  const engine = globalThis.QH;
  const app = document.getElementById('app');
  const toast = document.getElementById('toast');
  const key = 'qinghe-v1';
  const rarity = { common: '常品', uncommon: '良品', rare: '珍品' };
  const roleMark = { guard: '卫', boat: '势', clerk: '济' };
  const roleLine = { guard: '护盾 · 承伤', boat: '增伤 · 抢先', clerk: '回复 · 续战' };
  const artMap = { ferry: 'dock', beach: 'dock', canal: 'dock', market: 'home', inn: 'home', boss: 'dock' };
  const siteMark = { ferry: '渡', market: '集', ridge: '岭', inn: '驿', grove: '林', temple: '祠', beach: '汀', canal: '溪', boss: '寨' };
  const slotName = { weapon: '兵器', armor: '护具' };
  const speeds = [2, 4];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const combatEffects = ['striking', 'casting-shield', 'casting-heal', 'casting-buff', 'effect-attack', 'effect-shield', 'effect-heal', 'effect-buff'];
  const eventTimes = { round: 125, attack: 290, shield: 380, heal: 380, buff: 380 };
  const goldMarks = '<span class="gold-marks" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
  let slot = readSave();
  let state = null;
  let confirmNew = false;
  let role = 'guard';
  let gearTab = 'weapon';
  let resultCards = [];
  let fight = null;
  let speedIndex = 0;
  let battleTimer;
  let battleDue = 0;
  let toastTimer;
  let storageFailed = false;
  let drawOrigin;
  let stopVictoryFilm;

  function readSave() {
    let serialized;
    try {
      serialized = localStorage.getItem(key);
      const value = JSON.parse(serialized);
      if (value?.profile?.heroLevels?.guard && Array.isArray(value.profile.ownedHeroes)) {
        const original = JSON.stringify(value);
        if (!['home', 'roster', 'armory', 'recruit', 'route', 'battle', 'victory', 'result'].includes(value.screen)) value.screen = 'home';
        engine.migrate(value.profile, value.run);
        return { exists: true, save: value, migrated: JSON.stringify(value) !== original };
      }
    } catch { /* A damaged or inaccessible save leaves the menu usable. */ }
    return { exists: serialized != null, save: null };
  }

  function persist() {
    slot = { exists: true, save: state };
    try {
      localStorage.setItem(key, JSON.stringify(state));
      storageFailed = false;
    } catch {
      if (!storageFailed) notice('浏览器无法保存进度。本次仍可继续游玩。');
      storageFailed = true;
    }
  }

  function notice(message) {
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add('visible');
    toastTimer = setTimeout(() => toast.classList.remove('visible'), 2300);
  }

  function art(name) {
    return QH_ART[name] || '';
  }

  function backdrop(name) {
    return art(name) ? `style="--scene-image:url('${art(name)}')"` : '';
  }

  function illustration(name, cls = '') {
    return art(name) ? `<img class="${cls}" src="${art(name)}" alt="" draggable="false">` : `<div class="${cls} painted-mark" aria-hidden="true">${roleMark[name] || '寨'}</div>`;
  }

  function heroArt(id, cls) {
    return illustration(art(id) ? id : engine.heroes[id].role, cls);
  }

  function equipmentArt(id, cls) {
    const { slot } = engine.gear[id];
    return art(id) ? illustration(id, `${cls} ${slot}`) : `<span class="${cls} ${slot}" aria-hidden="true">${slot === 'weapon' ? '攻' : '护'}</span>`;
  }

  function button(label, action, options = {}) {
    const { id = action, value, cls = '', disabled = false, pressed, title, tabindex, kind } = options;
    const toggle = pressed === undefined ? '' : ` aria-pressed="${pressed}"`;
    const tip = title ? ` title="${title}"` : '';
    const tab = tabindex === undefined ? '' : ` tabindex="${tabindex}"`;
    return `<button type="button" class="${cls}" data-action="${action}" data-testid="${id}"${value === undefined ? '' : ` data-value="${value}"`}${kind ? ` data-rarity="${kind}"` : ''}${disabled ? ' disabled' : ''}${toggle}${tip}${tab}>${label}</button>`;
  }

  function currentRun() {
    return state.run && !state.run.reward ? state.run : null;
  }

  function currentSite() {
    return engine.encounter(state.run);
  }

  function go(screen, saveProgress = true) {
    clearTimeout(battleTimer);
    state.screen = screen;
    if (saveProgress) persist();
    paint();
    focusHeading();
    window.scrollTo(0, 0);
  }

  function focusHeading() {
    app.querySelector('[data-heading]')?.focus({ preventScroll: true });
  }

  function returnToMenu() {
    clearTimeout(battleTimer);
    fight = null;
    resultCards = [];
    state = null;
    if (!storageFailed) slot = readSave();
    paint();
    focusHeading();
    window.scrollTo(0, 0);
  }

  function beginGame() {
    state = { profile: engine.fresh(), run: null, screen: 'home' };
    role = 'guard';
    gearTab = 'weapon';
    speedIndex = 0;
    confirmNew = false;
    go('home');
  }

  function loadGame() {
    const { save, migrated = false } = slot;
    if (!save) return;
    state = save;
    if (state.screen === 'battle' && currentRun()) return replay(migrated);
    if (!currentRun() && (state.screen === 'battle' || state.screen === 'route')) state.screen = 'home';
    if (state.screen === 'result' && !state.run?.reward) state.screen = 'home';
    if (state.screen === 'victory' && !state.run?.reward?.won) state.screen = 'home';
    if (migrated) persist();
    paint();
    focusHeading();
    window.scrollTo(0, 0);
  }

  function closeNewGame() {
    confirmNew = false;
    paint();
    app.querySelector('[data-action="new-game"]')?.focus({ preventScroll: true });
  }

  function mainMenu() {
    const save = slot.save;
    let status = slot.exists ? '存档无法读取' : '暂无存档';
    if (save?.run && !save.run.reward) {
      const checkpoint = save.screen === 'battle' ? '战斗中' : '押镖途中';
      status = `第 ${save.run.runNumber} 趟 · ${checkpoint}`;
    } else if (save) {
      status = save.profile.completed ? `已完成 ${save.profile.completed} 趟押镖` : '已在青河镖局落脚';
    }
    const latestClear = save?.profile.clearTrips.at(-1);
    if (latestClear) status += ` · 第 ${latestClear} 趟通关`;
    return `<main class="title-screen scenic" data-testid="main-menu" data-view="menu" ${backdrop('home')}>
      <div class="title-content">
        <h1 data-heading tabindex="-1">青河镖局</h1>
        <div class="title-actions">
          ${button('新游戏', 'new-game', { cls: 'title-choice title-new' })}
          ${button('读取存档', 'load-game', { cls: 'title-choice title-load', disabled: !save })}
        </div>
        <p class="title-save">${status}</p>
      </div>
      ${confirmNew ? `<dialog class="title-confirm" aria-labelledby="new-game-title" aria-describedby="new-game-detail"><h2 id="new-game-title">开始新的镖局？</h2><p id="new-game-detail">开始新游戏将覆盖现有存档。</p><div class="title-confirm-actions">${button('取消', 'cancel-new-game', { cls: 'btn secondary-btn' })}${button('覆盖并开始', 'confirm-new-game', { cls: 'btn primary' })}</div></dialog>` : ''}
    </main>`;
  }

  function header() {
    const { profile, screen } = state;
    const active = currentRun();
    const tab = (label, target, on) => `<button type="button" class="nav-tab${on ? ' selected' : ''}" data-action="${target}"${on ? ' aria-current="page"' : ''}>${label}</button>`;
    return `<header class="masthead"><div class="masthead-inner">
      <button class="wordmark" type="button" data-action="home" aria-label="青河镖局首页"><span class="seal" aria-hidden="true">青</span><span>青河镖局</span></button>
      <nav class="navigation" aria-label="主界面">
        ${tab('镖局', 'home', screen === 'home')}
        ${active ? tab('镖路', 'resume', screen === 'route' || screen === 'battle') : tab('整备', 'roster', screen === 'roster' || screen === 'armory')}
        ${active ? '' : tab('招募', 'recruit', screen === 'recruit')}
      </nav>
      ${button('主菜单', 'return-menu', { cls: 'return-menu nav-tab' })}
      <div class="currencies"><span title="金币"><i class="coin-icon" aria-hidden="true"></i><span data-testid="gold-count" aria-label="金币">${profile.gold}</span></span><span title="招募券"><i class="ticket-icon" aria-hidden="true">券</i><span data-testid="ticket-count" aria-label="招募券">${profile.tickets}</span></span></div>
    </div></header>`;
  }

  function sectionHead(kicker, name, detail = '', right = '') {
    return `<div class="section-head"><div>${kicker ? `<p class="location-tag">${kicker}</p>` : ''}<h1 tabindex="-1" data-heading>${name}</h1>${detail ? `<p class="section-detail">${detail}</p>` : ''}</div>${right}</div>`;
  }

  function powerTag() {
    const power = engine.power(state.profile);
    return `<div class="power-tag${power > engine.bossPower ? ' ahead' : ''}" title="整备战力按生命、攻击和团队技估算"><span>队伍战力</span><strong>${power}</strong><small>寨主 ${engine.bossPower}</small></div>`;
  }

  function rosterStrip() {
    return `<div class="team-strip">${engine.roles.map(id => {
      const hero = engine.heroes[state.profile.party[id]];
      const stats = engine.stats(state.profile, id);
      const action = currentRun() ? 'resume' : 'edit-role';
      return `<button class="team-tile ${id}" type="button" data-action="${action}" data-value="${id}">
        <span class="tile-text"><span class="label-tag">${engine.roleInfo[id].name}</span><strong>${hero.name}</strong><span class="secondary">${roleLine[id]}</span><span class="stat-inline">生命 <b>${stats.maxHp}</b>　攻击 <b>${stats.atk}</b></span></span>
        ${heroArt(hero.id, 'team-figure')}<span class="tile-arrow" aria-hidden="true">↗</span>
      </button>`;
    }).join('')}</div>`;
  }

  function home() {
    const active = currentRun();
    const journey = state.profile.completed + 1;
    const clears = state.profile.clearTrips;
    return `<main class="container" data-testid="home" data-view="home">
      <section class="home-scene scenic" ${backdrop('home')}>
        <div class="hero-copy"><p class="hero-local"><i></i> 青河渡口</p><h1 tabindex="-1" data-heading>青河镖局</h1><p class="hero-line">护一车货，走一趟江湖。</p>
        <div class="hero-actions">${button(active ? '继续押镖 <span aria-hidden="true">→</span>' : '出发押镖 <span aria-hidden="true">→</span>', active ? 'resume' : 'start', { id: 'expedition', cls: 'btn primary' })}${active ? '' : button('整备队伍', 'roster', { id: 'roster', cls: 'btn on-dark' })}</div></div>
        <aside class="hero-note"><span class="note-top">黑水寨</span><strong>魏沉舟</strong><div class="hero-rule"></div><span>寨主战力 <b>${engine.bossPower}</b></span></aside>
      </section>
      ${clears.length ? `<section class="clear-ledger" aria-labelledby="clear-ledger-title" data-testid="clear-history"><i aria-hidden="true">捷</i><h2 id="clear-ledger-title">通关记录</h2><ul>${clears.map(trip => `<li>第 ${trip} 趟通关</li>`).join('')}</ul></section>` : ''}
      <div class="strip-head"><div><h2>出镖阵容</h2><span class="secondary">第 ${journey} 趟</span></div>${powerTag()}</div>
      ${rosterStrip()}
      <p class="home-note">${active ? '本趟的临时增益和路线会随行程保留。' : '每趟抽取四处同档地点，最后前往黑水寨。'}</p>
    </main>`;
  }

  function roleTabs() {
    return `<div class="subtabs" aria-label="出镖职责">${engine.roles.map(id => button(`<span class="role-dot ${id}">${roleMark[id]}</span>${engine.roleInfo[id].name}`, 'role-tab', { value: id, id: `role-${id}`, pressed: id === role, cls: 'subtab' })).join('')}</div>`;
  }

  function equipmentRow(id, slot) {
    const item = engine.gear[id];
    const { hp, atk, level } = engine.gearStats(state.profile, id);
    return `<div class="gear-brief">${equipmentArt(id, 'gear-glyph')}<div><small>${slotName[slot]} · ${slot === 'weapon' ? `攻击 +${atk}` : `生命 +${hp}`}</small><strong>${item.name}</strong></div><span>Lv. ${level}</span></div>`;
  }

  function roster() {
    const profile = state.profile;
    const hero = engine.heroes[profile.party[role]];
    const stats = engine.stats(profile, role);
    const cost = engine.heroCost(profile, role);
    const nextStats = cost === null ? stats : engine.stats({ ...profile, heroLevels: { ...profile.heroLevels, [role]: stats.level + 1 } }, role);
    const options = profile.ownedHeroes.filter(id => engine.heroes[id]?.role === role);
    return `<main class="container" data-view="roster" data-testid="roster-view">
      ${sectionHead('出镖整备', '三人一队', '每种职责上阵一人。训练等级由同职责的候选角色共用。', powerTag())}
      ${roleTabs()}
      <div class="two-columns"><section class="character-panel ${role}"><div class="character-art">${heroArt(hero.id, 'character-figure')}<span class="brush-role" aria-hidden="true">${roleMark[role]}</span></div>
        <div class="character-copy"><span class="label-tag ${hero.rarity}">${rarity[hero.rarity]} · ${engine.roleInfo[role].name}</span><h2>${hero.name}</h2><span class="level-chip">训练 Lv. ${stats.level}</span>
        <div class="profile-stats"><span>生命 <b>${stats.maxHp}</b></span><span>攻击 <b>${stats.atk}</b></span><span>速度 <b>${stats.speed}</b></span></div>
        <div class="skill-copy"><span>团队技</span><strong>${hero.skill}</strong><p>${hero.description}</p></div>
        <div class="panel-action">${button(cost == null ? '训练已满' : `训练升级 · ${cost} 金币`, 'upgrade-hero', { id: `upgrade-${role}`, disabled: cost == null || cost > profile.gold, cls: 'btn primary', title: cost > profile.gold ? '金币不足' : '' })}${cost === null ? '' : `<small>下一级 · 生命 +${nextStats.maxHp - stats.maxHp} / 攻击 +${nextStats.atk - stats.atk}</small>`}</div></div></section>
      <aside class="surface side-panel"><h2>携带装备</h2>${equipmentRow(profile.equipped[role].weapon, 'weapon')}${equipmentRow(profile.equipped[role].armor, 'armor')}
        ${button('管理装备 <span aria-hidden="true">→</span>', 'armory', { cls: 'btn secondary-btn' })}
        <h2 class="subheading">同职候选</h2><div class="candidate-list">${options.map(id => {
          const option = engine.heroes[id];
          const active = id === hero.id;
          return button(`${heroArt(option.id, 'candidate-figure')}<span><b>${option.name}</b><small>${option.skill}</small></span><span>${active ? '上阵中' : '换上'}</span>`, 'select-hero', { value: id, cls: 'candidate', disabled: active, title: option.description });
        }).join('')}</div>
      </aside></div>
    </main>`;
  }

  function armory() {
    const profile = state.profile;
    const items = Object.keys(profile.gearLevels).filter(id => engine.gear[id]?.slot === gearTab);
    return `<main class="container" data-view="armory" data-testid="armory-view">
      ${sectionHead('出镖整备', '装备库', '兵器提高攻击，护具提高生命。同件装备由一人携带。', button('返回队伍', 'roster', { cls: 'btn secondary-btn' }))}
      <div class="armory-tools">${roleTabs()}<div class="equip-tabs" aria-label="装备类型">${Object.entries(slotName).map(([id, name]) => button(name, 'gear-tab', { id: `gear-${id}`, value: id, pressed: gearTab === id, cls: 'equip-tab' })).join('')}</div></div>
      <div class="inventory-grid">${items.map(id => {
        const item = engine.gear[id];
        const equipped = profile.equipped[role][gearTab] === id;
        const wearer = engine.roles.find(other => profile.equipped[other][gearTab] === id);
        const cost = engine.gearCost(profile, id);
        const { hp, atk, level } = engine.gearStats(profile, id);
        const attribute = gearTab === 'weapon' ? '攻击' : '生命';
        const value = gearTab === 'weapon' ? atk : hp;
        const next = cost === null ? value : engine.gearStats({ gearLevels: { [id]: level + 1 } }, id)[gearTab === 'weapon' ? 'atk' : 'hp'];
        return `<article class="inventory-card ${item.rarity}${equipped ? ' is-equipped' : ''}">
          <div class="item-art">${equipmentArt(id, 'inventory-figure')}</div>
          <div class="item-heading"><span class="label-tag ${item.rarity}">${rarity[item.rarity]} · Lv. ${level}</span><h2>${item.name}</h2>
            <p class="item-description">${item.description}</p>
            <p class="equipment-owner${wearer ? ` ${wearer}` : ' unassigned'}">${wearer ? `<span class="role-dot" aria-hidden="true">${roleMark[wearer]}</span><strong>${engine.heroes[profile.party[wearer]].name}携带</strong>` : '未装备'}</p>
          </div>
          <p class="equipment-stat"><span class="stat-attribute">${attribute}</span> <b>+${value}</b>${cost === null ? '' : ` <span class="stat-arrow">→</span> <strong>+${next}</strong>`}</p>
          <div class="inventory-buttons">${button(equipped ? '已装备' : wearer ? '交换装备' : '装备', 'equip-gear', { value: id, disabled: equipped, cls: 'btn secondary-btn' })}${button(cost == null ? '已满级' : `强化 · ${cost} 金币`, 'upgrade-gear', { value: id, disabled: cost == null || profile.gold < cost, cls: 'btn primary', title: profile.gold < cost ? '金币不足' : '' })}</div>
        </article>`;
      }).join('')}</div>
    </main>`;
  }

  function recruit() {
    const profile = state.profile;
    const pity = profile.pulls % 10;
    return `<main class="container" data-view="recruit" data-testid="recruit-view">
      ${sectionHead('镖局伙计与行装', '招募', '同一张招募券可开出角色或装备。重复收获折为金币。')}
      <section class="recruit-scene scenic" ${backdrop('home')}>
        <div class="recruit-copy"><span class="label-tag cream">珍品保底</span><h2>再抽 ${10 - pity} 次必出珍品</h2><div class="pity-meter" role="progressbar" aria-label="珍品保底进度" aria-valuenow="${pity}" aria-valuemin="0" aria-valuemax="10">${Array.from({ length: 10 }, (_, n) => `<i class="${n < pity ? 'filled' : ''}">${n === 9 ? '珍' : ''}</i>`).join('')}</div><p>每逢第 10 抽保底。已招募 ${profile.pulls} 次。</p>
          <div class="hero-actions">${button('招募一次', 'draw-one', { cls: 'btn primary', disabled: profile.tickets < 1 })}${button('招募十次', 'draw-ten', { cls: 'btn on-dark', disabled: profile.tickets < 10 })}</div>${profile.tickets < 1 ? '<p class="ticket-note">提前收队时，按走过的地点发放招募券。</p>' : ''}</div>
        <div class="recruit-stamp" aria-hidden="true"><small>青河镖局</small><strong>招</strong><small>伙计　行装</small></div>
      </section>
      <div class="recruit-bottom"><div><h2>可招募职责</h2><div class="role-badges">${engine.roles.map(id => `<span class="role-badge ${id}"><i>${roleMark[id]}</i>${engine.roleInfo[id].name}</span>`).join('')}</div></div><div><h2>招募规则</h2><p>单抽和十连共享保底进度。保底优先给尚未拥有的珍品角色或装备。</p><p>普通抽取概率 · 常品 36% / 良品 59% / 珍品 5%</p></div></div>
    </main>`;
  }

  function route() {
    const run = state.run;
    const site = currentSite();
    const atBoss = site.id === engine.boss;
    const buffs = run.buffs.map(id => engine.buffs[id]);
    return `<main class="container" data-view="route" data-testid="route">
      ${sectionHead(`第 ${state.profile.completed + 1} 趟押镖`, '青河镖路', '先经过四处地点，再到黑水寨。战胜途中对手可选取本趟增益。', powerTag())}
      <ol class="route-track" aria-label="本趟行程">${run.route.map((id, i) => {
        const s = engine.sites[id];
        const status = i === run.index ? 'current' : i < run.index ? 'cleared' : 'later';
        return `<li class="${status} ${id === engine.boss ? 'boss' : ''}"${status === 'current' ? ' aria-current="step" data-testid="waypoint-card"' : ''}><span class="route-medal" aria-hidden="true">${siteMark[id]}</span><strong>${s.name}</strong><small>${status === 'cleared' ? '已通过' : status === 'current' ? '当前地点' : id === engine.boss ? '终点' : '待抵达'}</small></li>`;
      }).join('')}</ol>
      <section class="waypoint scenic" ${backdrop(artMap[site.id] || 'grove')}><div class="waypoint-copy"><span class="label-tag cream">${atBoss ? '终战' : `途中 · 第 ${run.index + 1} 站${site.variant ? ` · ${site.variant}` : ''}`}</span><h2>${site.name}</h2><p>${site.description}</p><div class="waypoint-enemy"><span>对手</span><strong>${site.enemy}</strong><small>生命 ${site.hp} · 攻击 ${site.atk}</small></div>${button('进入战斗 <span aria-hidden="true">→</span>', 'next-battle', { cls: 'btn primary' })}</div></section>
      <div class="trail-buffs"><h2>本趟增益</h2>${buffs.length ? `<ul>${buffs.map(buff => `<li${buff.rarity === 'gold' ? ' class="chosen-gold"' : ''} title="${buff.description}">${buff.name}</li>`).join('')}</ul>` : '<span class="secondary">战胜第一个地点后可选取</span>'}</div>
    </main>`;
  }

  function fighter(unit, boss) {
    const side = unit.side === 'enemy' ? 'enemy' : unit.role;
    const image = side === 'enemy' ? boss ? 'boss' : 'bandit' : side;
    return `<div class="fighter ${side}" data-fighter="${unit.id}"><div class="fighter-info"><strong>${unit.name}</strong><div class="fighter-bar"><i data-hp-bar style="width:${Math.ceil(unit.hp / unit.maxHp * 100)}%"></i></div><div class="fighter-numbers"><span data-fighter-hp>${unit.hp} / ${unit.maxHp}</span><span data-fighter-shield></span></div></div><div class="fighter-body">${unit.side === 'enemy' ? illustration(image, 'combat-figure') : heroArt(unit.heroId, 'combat-figure')}<span class="action-effect" aria-hidden="true"></span><span class="hit-mark" aria-hidden="true"></span></div></div>`;
  }

  function battle() {
    const site = currentSite();
    const boss = site.id === engine.boss;
    return `<main class="container battle-view" data-view="battle" data-testid="battle">
      <div class="battle-header"><div><span class="location-tag">${boss ? '黑水寨终战' : `${site.name} · 途中遭遇`}</span><h1 data-heading tabindex="-1">${boss ? '对阵魏沉舟' : '护镖迎敌'}</h1></div><span class="autofight">自动回合</span></div>
      <section class="arena scenic${boss ? ' boss-arena' : ''}${speedIndex ? ' fast-playback' : ''}" ${backdrop(artMap[site.id] || 'grove')}>
        <div class="battle-command"><div class="round-stamp"><span>回合</span><strong data-round>1</strong></div><div class="battle-controls" role="group" aria-label="战斗播放">
          ${button('暂停', 'pause-battle', { cls: 'btn small', pressed: false })}<button type="button" class="btn small" data-action="battle-speed" data-testid="battle-speed" data-playback-rate="${speeds[speedIndex]}" aria-pressed="${speedIndex > 0}" title="切换原战斗速度的 2 倍或 4 倍">${speedIndex ? '2× 快进' : '标准'}</button>${button('跳过', 'skip-battle', { cls: 'btn small', title: '直接查看结果' })}
        </div></div>
        <div class="ultimate-ribbon" aria-hidden="true"><small>绝技</small><b data-ultimate-name></b></div>
        <div class="ultimate-light" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
        ${fight.result.initial.map(unit => fighter(unit, boss)).join('')}
      </section>
      <div class="battle-caption"><div><strong data-current-event>双方就位</strong><small data-secondary-event>三名队员依速度与技能顺序自动行动</small></div><details class="log-pane"><summary>战报</summary><ol data-battle-log aria-label="战斗记录"></ol></details></div>
      <div id="battle-outcome"></div>
    </main>`;
  }

  function victoryFilmView() {
    return `<main class="victory-film-screen" data-view="victory" data-testid="victory-film" aria-labelledby="victory-film-title">
      <div class="victory-film-frame" data-film-frame aria-hidden="true"></div>
      <div class="victory-film-lettering">
        <p class="victory-film-route">第 ${state.run.reward.runNumber} 趟 · 黑水寨告捷</p>
        <div class="victory-film-title-line"><h1 id="victory-film-title" data-heading tabindex="-1">${[...'恭喜通关'].map(glyph => `<span>${glyph}</span>`).join('')}</h1><span class="victory-film-stamp" aria-hidden="true">交镖<br>平安</span></div>
      </div>
      <div class="victory-film-next" hidden>${button('查看战绩 <span aria-hidden="true">→</span>', 'view-record', { cls: 'btn' })}</div>
    </main>`;
  }

  function victoryView(run) {
    const { reward, result } = run;
    const party = run.loadout?.party ?? state.profile.party;
    const allies = result?.final?.filter(unit => unit.side === 'ally') ?? [];
    const standing = allies.filter(unit => unit.hp > 0).length;
    const route = run.route?.filter(id => engine.sites[id]) ?? [];
    const portraitOrder = ['boat', 'clerk', 'guard'];
    return `<main class="container victory-view" data-view="result" data-testid="result">
      <section class="victory-scene scenic" data-testid="victory-scene" aria-labelledby="victory-title" ${backdrop('home')}>
        <div class="victory-copy">
          <p class="victory-kicker"><span>黑水寨告捷</span>第 ${reward.runNumber} 趟押镖</p>
          <div class="victory-title-line"><h1 id="victory-title" data-heading tabindex="-1">通关结算</h1><span class="victory-seal" aria-hidden="true">交<br>讫</span></div>
          <p class="victory-story">魏沉舟已败，镖货平安送抵青河。</p>
        </div>
        <div class="victory-party" aria-hidden="true">${portraitOrder.map(id => {
          const hero = party[id];
          return engine.heroes[hero] ? heroArt(hero, `victory-portrait victory-portrait-${id}`) : '';
        }).join('')}</div>
        <div class="victory-sparks" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
      </section>
      <section class="victory-ledger" aria-labelledby="victory-record-title" data-testid="settlement-record">
        <h2 id="victory-record-title">押镖战绩</h2>
        <dl class="victory-record"><div><dt>通过地点</dt><dd>${reward.cleared}</dd></div>${result?.rounds ? `<div><dt>终战回合</dt><dd data-testid="victory-rounds">${result.rounds}</dd></div>` : ''}${allies.length ? `<div><dt>终战存活</dt><dd data-testid="victory-standing">${standing} / ${allies.length}</dd></div>` : ''}<div><dt>本趟增益</dt><dd>${run.buffs?.length ?? 0}</dd></div></dl>
        ${route.length ? `<ol class="victory-route" aria-label="本趟通过的地点">${route.map((id, index) => `<li><i aria-hidden="true"></i><span>${engine.sites[id].name}</span>${index === route.length - 1 ? '<span class="victory-route-clear">已攻破</span>' : ''}</li>`).join('')}</ol>` : ''}
        <div class="victory-footer"><dl class="victory-roster" aria-label="本趟出战阵容">${engine.roles.map(id => `<div><dt>${engine.roleInfo[id].name}</dt><dd>${engine.heroes[party[id]]?.name ?? '—'}</dd></div>`).join('')}</dl>${button('返回镖局 <span aria-hidden="true">→</span>', 'home', { cls: 'btn primary' })}</div>
      </section>
    </main>`;
  }

  function resultView() {
    const reward = state.run?.reward;
    if (!reward) return home();
    if (reward.won) return victoryView(state.run);
    return `<main class="container" data-view="result" data-testid="result">
      <section class="result-banner scenic" ${backdrop('dock')}><div class="result-copy"><span class="hero-local"><i></i> 第 ${reward.runNumber} 趟结算</span><h1 data-heading tabindex="-1">收队回镖局</h1><p>${reward.cleared >= 4 ? '已过四站，黑水寨仍需再闯。' : `已走过 ${reward.cleared} 处地点，余下货物改日再送。`}</p></div></section>
      <div class="reward-surface surface" data-testid="settlement-rewards"><div><h2>本趟所得</h2><div class="reward-items"><div><i class="coin-icon" aria-hidden="true"></i><span>金币</span><strong>+${reward.gold}</strong></div><div><i class="ticket-icon" aria-hidden="true">券</i><span>招募券</span><strong>+${reward.tickets}</strong></div></div></div><div class="reward-actions">${button('整备升级', 'roster', { cls: 'btn primary' })}${button('前往招募', 'recruit', { cls: 'btn secondary-btn' })}${button('返回镖局', 'home', { cls: 'btn text-btn' })}</div></div>
    </main>`;
  }

  function drawDialog() {
    if (!resultCards.length) return '';
    return `<dialog class="draw-dialog" aria-labelledby="draw-title" data-testid="draw-results"><div class="dialog-head"><div><span class="location-tag">招募完成</span><h2 id="draw-title">本次收获</h2></div>${button('关闭', 'close-draw', { cls: 'btn secondary-btn' })}</div>
      <div class="reveal-grid${resultCards.length === 1 ? ' single' : ''}">${resultCards.map((card, index) => {
        const item = card.kind === 'hero' ? engine.heroes[card.id] : engine.gear[card.id];
        const gold = item.rarity === 'rare';
        return `<article class="draw-card ${item.rarity}${gold ? ' is-gold' : ''}" data-rarity="${item.rarity}" style="--reveal:${Math.min(index, 9) * 45}ms">${gold ? goldMarks : ''}<span>${card.guaranteed ? '十抽保底' : rarity[item.rarity]}</span>${card.kind === 'hero' ? heroArt(item.id, 'draw-figure') : equipmentArt(item.id, 'draw-gear')}<strong>${item.name}</strong><small>${card.duplicate ? `重复 · +${card.refund} 金币` : card.kind === 'hero' ? engine.roleInfo[item.role].name : slotName[item.slot]}</small></article>`;
      }).join('')}</div>${button('收下', 'close-draw', { id: 'accept-draw', cls: 'btn primary dialog-confirm' })}</dialog>`;
  }

  const views = { home, roster, armory, recruit, route, battle, victory: victoryFilmView, result: resultView };

  function paint() {
    stopVictoryFilm?.();
    stopVictoryFilm = null;
    if (!state) {
      app.innerHTML = mainMenu();
      const confirmation = app.querySelector('.title-confirm');
      if (confirmation) {
        confirmation.showModal();
        confirmation.addEventListener('cancel', event => { event.preventDefault(); closeNewGame(); });
      }
      return;
    }
    const victory = state.screen === 'victory';
    const victoryResult = state.screen === 'result' && state.run?.reward?.won;
    app.innerHTML = (victory || victoryResult ? '' : header()) + views[state.screen]() + drawDialog();
    if (victory) {
      const screen = app.querySelector('.victory-film-screen');
      const party = state.run.loadout?.party ?? state.profile.party;
      stopVictoryFilm = QHOpening.playVictory(screen, party);
    }
    const dialog = app.querySelector('dialog');
    if (dialog) {
      dialog.showModal();
      dialog.addEventListener('cancel', event => { event.preventDefault(); closeDraw(); });
    }
    if (state.screen === 'battle') showFrame();
  }

  function showFrame(event) {
    const units = event?.units || (fight.done ? fight.result.final : fight.result.initial);
    for (const unit of units) {
      const node = app.querySelector(`[data-fighter="${unit.id}"]`);
      if (!node) continue;
      node.classList.remove(...combatEffects);
      node.classList.toggle('down', unit.hp <= 0);
      node.querySelector('[data-hp-bar]').style.width = `${Math.ceil(unit.hp / unit.maxHp * 100)}%`;
      node.querySelector('[data-fighter-hp]').textContent = `${unit.hp} / ${unit.maxHp}`;
      node.querySelector('[data-fighter-shield]').textContent = unit.shield ? `盾 ${unit.shield}` : '';
    }
    if (!event) return;
    const subject = event.actor ? app.querySelector(`[data-fighter="${event.actor}"]`) : null;
    const fx = event.type === 'attack' ? 'striking' : ['shield', 'heal', 'buff'].includes(event.type) ? `casting-${event.type}` : null;
    if (subject && fx) animate(subject, fx);
    if (event.type !== 'round') {
      const previous = app.querySelector('[data-current-event]');
      app.querySelector('[data-secondary-event]').textContent = previous.textContent;
      previous.textContent = event.text;
      const line = document.createElement('li');
      line.textContent = event.text;
      app.querySelector('[data-battle-log]').prepend(line);
      for (const target of event.targets?.length ? event.targets : [event.target]) {
        const node = app.querySelector(`[data-fighter="${target}"]`);
        if (!node) continue;
        const previousUnit = fight.units.find(unit => unit.id === target);
        const nextUnit = units.find(unit => unit.id === target);
        if (!previousUnit || !nextUnit) continue;
        const hpDelta = nextUnit.hp - previousUnit.hp;
        const shieldDelta = nextUnit.shield - previousUnit.shield;
        if (event.type === 'heal' && !hpDelta) continue;
        const mark = node.querySelector('.hit-mark');
        mark.textContent = event.type === 'attack' ? hpDelta ? `−${Math.abs(hpDelta)}` : '格挡' : event.type === 'heal' ? `+${hpDelta}` : event.type === 'shield' ? shieldDelta > 0 ? `盾 +${shieldDelta}` : '护盾' : '增伤';
        animate(node, `effect-${event.type}`);
      }
    }
    fight.units = units;
    app.querySelector('[data-round]').textContent = event.round;
  }

  function animate(node, name) {
    node.classList.remove(name);
    void node.offsetWidth;
    node.classList.add(name);
  }

  function replay(saveProgress = true) {
    if (!currentRun()) return;
    const result = engine.battle(state.profile, state.run);
    fight = { result, units: result.initial, cursor: 0, paused: false, done: false, pending: null, remaining: 210 };
    go('battle', saveProgress);
    scheduleFrame(fight.remaining);
  }

  function scheduleFrame(delay) {
    clearTimeout(battleTimer);
    if (!fight || fight.paused || fight.done || state.screen !== 'battle') return;
    fight.remaining = delay;
    battleDue = performance.now() + delay;
    battleTimer = setTimeout(nextFrame, delay);
  }

  function nextFrame() {
    const arena = app.querySelector('.arena');
    if (fight.pending) {
      arena.classList.replace('ultimate-windup', 'ultimate-impact');
      showFrame(fight.pending);
      fight.pending = null;
      scheduleFrame(speedIndex ? 180 : 285);
      return;
    }

    clearUltimate(arena);
    if (fight.cursor >= fight.result.events.length) return finishPlayback();
    const event = fight.result.events[fight.cursor++];
    if (event.ultimate && event.skill && !reducedMotion.matches) {
      fight.pending = event;
      arena.dataset.caster = event.actor;
      arena.querySelector('[data-ultimate-name]').textContent = event.skill;
      arena.classList.add('is-ultimate', 'ultimate-windup');
      scheduleFrame(speedIndex ? 80 : 125);
      return;
    }
    showFrame(event);
    scheduleFrame((eventTimes[event.type] ?? 350) / speeds[speedIndex]);
  }

  function clearUltimate(arena) {
    if (!arena.classList.contains('is-ultimate')) return;
    arena.classList.remove('is-ultimate', 'ultimate-windup', 'ultimate-impact');
    delete arena.dataset.caster;
  }

  function finishPlayback(skipped = false) {
    clearTimeout(battleTimer);
    if (fight.done) return;
    fight.done = true;
    clearUltimate(app.querySelector('.arena'));
    if (fight.result.won && fight.result.site === engine.boss && engine.finish(state.profile, state.run)) {
      fight = null;
      go('victory');
      return;
    }
    showFrame();
    app.querySelector('[data-round]').textContent = fight.result.rounds;
    app.querySelector('[data-current-event]').textContent = fight.result.won ? '队伍获胜' : '全队落败';
    app.querySelector('[data-secondary-event]').textContent = `共 ${fight.result.rounds} 回合`;
    if (fight.pending || fight.cursor < fight.result.events.length) {
      app.querySelector('[data-battle-log]').replaceChildren(...fight.result.events.filter(event => event.type !== 'round').reverse().map(event => {
        const line = document.createElement('li');
        line.textContent = event.text;
        return line;
      }));
    }
    for (const action of ['pause-battle', 'skip-battle', 'battle-speed']) app.querySelector(`[data-action="${action}"]`).disabled = true;
    const choose = fight.result.won && currentSite().id !== engine.boss;
    const title = choose ? '选择一项本趟增益' : '本趟押镖结束';
    const panel = app.querySelector('#battle-outcome');
    panel.innerHTML = `<section class="outcome-panel surface${choose ? ' boon-panel' : ''}" data-testid="${choose ? 'boon' : 'battle-end'}"><div><span class="location-tag">${fight.result.won ? '胜利' : '落败'}</span><h2>${title}</h2></div><div class="outcome-actions">${choose ? engine.choices(state.run).map((id, index) => {
      const buff = engine.buffs[id];
      const gold = buff.rarity === 'gold';
      return button(`${gold ? `${goldMarks}<span class="boon-rarity">✦ 金色祝福</span>` : ''}<b>${buff.name}</b><small>${buff.description}</small>`, 'choose-boon', { cls: `boon-button${gold ? ' is-gold' : ''}`, kind: gold ? 'gold' : 'common', value: id, id: `boon-${index}` });
    }).join('') : button('领取结算奖励 <span aria-hidden="true">→</span>', 'claim', { cls: 'btn primary' })}</div></section>`;
    if (skipped || document.activeElement === document.body) panel.querySelector('button')?.focus({ preventScroll: true });
  }

  function resume() {
    if (!currentRun()) return go('home');
    if (state.run.phase === 'resolved') {
      if (state.screen === 'battle' && fight) return;
      replay();
      return;
    }
    go('route');
  }

  function closeDraw() {
    resultCards = [];
    paint();
    (app.querySelector(`[data-action="${drawOrigin}"]:not(:disabled)`) || app.querySelector('h1'))?.focus({ preventScroll: true });
  }

  function updateInventory(action, selected, success) {
    if (!success) return notice('当前无法进行此操作。');
    persist();
    paint();
    const destination = [...app.querySelectorAll(`[data-action="${action}"]`)].find(node => !node.disabled && (selected === undefined || node.dataset.value === selected));
    (destination || app.querySelector('[data-heading]'))?.focus({ preventScroll: true });
  }

  app.addEventListener('click', event => {
    const control = event.target.closest('button[data-action]');
    if (!control || control.disabled) return;
    const { action, value } = control.dataset;
    const profile = state?.profile;
    switch (action) {
      case 'new-game':
        if (!slot.exists) beginGame();
        else { confirmNew = true; paint(); }
        break;
      case 'load-game': loadGame(); break;
      case 'confirm-new-game': beginGame(); break;
      case 'cancel-new-game': closeNewGame(); break;
      case 'return-menu': returnToMenu(); break;
      case 'home': fight = null; go('home'); break;
      case 'resume': resume(); break;
      case 'roster': case 'armory': case 'recruit':
        if (!currentRun()) go(action);
        break;
      case 'edit-role': role = value; go('roster'); break;
      case 'role-tab': role = value; paint(); app.querySelector(`[data-testid="role-${value}"]`)?.focus(); break;
      case 'gear-tab': gearTab = value; paint(); app.querySelector(`[data-testid="gear-${value}"]`)?.focus(); break;
      case 'start':
        if (!currentRun()) { state.run = engine.start(profile); go('route'); }
        break;
      case 'next-battle': replay(); break;
      case 'pause-battle':
        fight.paused = !fight.paused;
        control.textContent = fight.paused ? '继续' : '暂停';
        control.setAttribute('aria-pressed', String(fight.paused));
        app.querySelector('.arena').classList.toggle('motion-paused', fight.paused);
        if (fight.paused) {
          fight.remaining = Math.max(0, battleDue - performance.now());
          clearTimeout(battleTimer);
        } else scheduleFrame(fight.remaining);
        break;
      case 'battle-speed':
        speedIndex = (speedIndex + 1) % speeds.length;
        control.textContent = speedIndex ? '2× 快进' : '标准';
        control.dataset.playbackRate = speeds[speedIndex];
        control.setAttribute('aria-pressed', String(speedIndex > 0));
        app.querySelector('.arena').classList.toggle('fast-playback', speedIndex > 0);
        break;
      case 'skip-battle': finishPlayback(true); break;
      case 'choose-boon':
        if (engine.advance(state.run, value)) { fight = null; go('route'); }
        break;
      case 'claim':
        if (engine.finish(profile, state.run)) { fight = null; go('result'); }
        break;
      case 'view-record':
        if (state.screen === 'victory') go('result');
        break;
      case 'upgrade-hero': updateInventory(action, undefined, engine.upgradeHero(profile, role)); break;
      case 'upgrade-gear': updateInventory(action, value, engine.upgradeGear(profile, value)); break;
      case 'equip-gear': updateInventory(action, value, engine.equip(profile, role, value)); break;
      case 'select-hero': updateInventory(action, value, engine.selectHero(profile, role, value)); break;
      case 'draw-one': case 'draw-ten':
        resultCards = engine.draw(profile, action === 'draw-one' ? 1 : 10);
        if (resultCards.length) { drawOrigin = action; persist(); paint(); }
        break;
      case 'close-draw': closeDraw(); break;
      default: break;
    }
  });

  paint();
  if (globalThis.QHOpening?.play) globalThis.QHOpening.play(focusHeading);
  else focusHeading();
})();
