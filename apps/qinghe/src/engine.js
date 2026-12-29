(function (root) {
  'use strict';

  const roles = ['guard', 'boat', 'clerk'];
  const roleInfo = {
    guard: { name: '镖师', brief: '护住全队，承接正面压力', description: '每三回合为全队添盾，并持刀攻击。' },
    boat: { name: '船工', brief: '带动队伍节奏，撬开敌方防守', description: '每三回合为全队提高本回合攻击，并持桨攻击。' },
    clerk: { name: '账房', brief: '调拨补给，扶住最吃紧的队友', description: '每三回合调度药囊，然后掷筹攻击。' },
  };

  const heroRows = [
    ['lin', 'guard', '林照川', 'common', 125, 17, 14, '横刀护阵', '为所有站着的队友添盾。', 0],
    ['han', 'guard', '韩归雁', 'uncommon', 115, 21, 17, '雁回刀阵', '全队添盾，并为身负重伤的队友补一层。', 3],
    ['cheng', 'guard', '程铁衣', 'rare', 142, 21, 12, '铁衣合阵', '给全队更厚的护盾，适合抵住横扫。', 8],
    ['zhou', 'boat', '周渡', 'common', 96, 16, 19, '顺水推舟', '喊一声号子，提高全队本回合攻击。', 0],
    ['luo', 'boat', '罗青篙', 'uncommon', 91, 20, 22, '探流借势', '更快出手，带动全队提高本回合攻击。', 5],
    ['tang', 'boat', '唐飞舷', 'rare', 104, 22, 25, '飞舷破浪', '全队本回合获得更高的攻击增幅。', 10],
    ['shen', 'clerk', '沈砚', 'common', 88, 13, 16, '调度药囊', '为生命比例最低的队友疗伤。', 0],
    ['wen', 'clerk', '温素笺', 'uncommon', 95, 16, 15, '抚伤清册', '疗伤时也给其他队友分发补给。', 4],
    ['lu', 'clerk', '陆闻钟', 'rare', 107, 19, 18, '朱批回春', '为最吃紧的队友大量疗伤，同时补给全队。', 9],
  ];

  const heroes = Object.fromEntries(heroRows.map(row => {
    const [id, role, name, rarity, hp, atk, speed, skill, description, bonus] = row;
    return [id, { id, role, name, rarity, hp, atk, speed, skill, description, bonus }];
  }));

  const gearRows = [
    ['iron', 'weapon', '铁脊刀', 'common', 0, 4, '刀背厚实，走崎岖的山路也用得住。'],
    ['oar', 'weapon', '枣木短桨', 'common', 0, 4, '船工从旧船上取下的短桨。'],
    ['abacus', 'weapon', '乌木算盘', 'common', 0, 4, '一把握在手里顺手的硬木算盘。'],
    ['cloth_guard', 'armor', '青绸护袄', 'common', 16, 0, '夹了细棉，护住近身的镖师。'],
    ['cloth_boat', 'armor', '麻布背心', 'common', 16, 0, '老渡口常见的薄夹衣。'],
    ['cloth_clerk', 'armor', '缝线长衫', 'common', 16, 0, '领襟里藏一层加厚衬布。'],
    ['reed', 'weapon', '青竹鞘刀', 'uncommon', 0, 9, '配有青竹鞘，一手便可拔刀。'],
    ['tide', 'weapon', '压浪尺', 'uncommon', 0, 10, '实心铜尺，分量足。'],
    ['wader', 'armor', '盘扣鱼皮甲', 'uncommon', 34, 0, '柔韧的鱼皮衬上多排盘扣。'],
    ['harness', 'armor', '鹿绒搭肩', 'uncommon', 36, 0, '护肩内衬软皮，分散碰撞的力道。'],
    ['goldblade', 'weapon', '沉金长刃', 'rare', 0, 18, '一把重心靠前的厚背名刀。'],
    ['redmail', 'armor', '赤绳锁子甲', 'rare', 66, 0, '用赤绳编定的细密铁环，贴身而牢靠。'],
  ];

  const gear = Object.fromEntries(gearRows.map(row => {
    const [id, slot, name, rarity, hp, atk, description] = row;
    return [id, { id, slot, name, rarity, hp, atk, description }];
  }));

  const siteRows = [
    ['ferry', '青石渡', '拦渡水客', 236, 49, '水客踏湿石逼近，每三回合横扫全队。', 'sweep', 12],
    ['market', '石桥集', '桥市打手', 246, 51, '铺子收摊后，打手优先牵制镖师。', 'front', 15],
    ['ridge', '松风岭', '松岭刀客', 230, 50, '松林混淆脚步声，刀客偏爱追打受伤的队友。', 'weak', 18],
    ['inn', '十里驿', '驿道头目', 231, 49, '单骑从驿道追上，每三回合蓄势重击一人。', 'heavy', 16],
    ['grove', '柳林道', '剪路客', 231, 50, '柳枝遮住身形，来客更常绕向账房。', 'back', 17],
    ['temple', '望河祠', '占祠寨众', 249, 49, '祠前石阶难行，寨众在第二回合举盾。', 'ward', 13],
    ['beach', '白沙汀', '卷滩水贼', 225, 50, '滩上毫无遮拦，每三回合重扫全队。', 'sweep', 14],
    ['canal', '竹溪口', '竹径哨探', 234, 49, '竹径狭长，每三回合蓄势重击一人。', 'heavy', 20],
    ['boss', '黑水寨', '魏沉舟', 1715, 95, '寨主随机点杀，每三回合横扫全队，久战攻势更重。', 'boss', 21],
  ];

  const boss = 'boss';
  const sites = Object.fromEntries(siteRows.map(row => {
    const [id, name, enemy, hp, atk, description, pattern, speed] = row;
    const kind = id === boss ? 'boss' : 'site';
    return [id, { id, name, enemy, hp, atk, description, pattern, speed, kind }];
  }));

  const siteEncounters = {
    ferry: ['逆流船客', '守桩水客'],
    market: ['赶集棍客', '守铺护院'],
    ridge: ['穿林刀客', '守坡刀客'],
    inn: ['赶路斗客', '驿门护院'],
    grove: ['快步剪路客', '柳下埋伏客'],
    temple: ['巡阶寨客', '守殿寨客'],
    beach: ['踏滩水贼', '收网水贼'],
    canal: ['竹径快哨', '守溪哨探'],
  };

  const buffs = {
    edge: { id: 'edge', rarity: 'common', name: '驿亭磨刃', description: '本趟每名队友攻击 +8。', atk: 8 },
    meal: { id: 'meal', rarity: 'common', name: '热汤添粮', description: '本趟每名队友生命上限 +33。', hp: 33 },
    rope: { id: 'rope', rarity: 'common', name: '绑紧护板', description: '开战和每隔三回合，为全队各添 13 护盾。', shield: 13 },
    herb: { id: 'herb', rarity: 'common', name: '顺路采药', description: '每三回合，为伤势最重的队友回复 31 生命，其余队友各回复 4。', healing: 31, splashHealing: 4 },
    goldEdge: { id: 'goldEdge', rarity: 'gold', name: '青河磨锋谱', description: '本趟每名队友攻击 +16，生命上限 +15。', atk: 16, hp: 15 },
    goldRope: { id: 'goldRope', rarity: 'gold', name: '九扣铜护板', description: '开战和每隔三回合，为全队各添 25 护盾；生命上限 +17。', shield: 25, hp: 17 },
    goldHerb: { id: 'goldHerb', rarity: 'gold', name: '回生药经', description: '每三回合，为重伤队友回复 48 生命，并为其他队友各回复 11；全队攻击 +5。', healing: 48, splashHealing: 11, atk: 5 },
  };

  const starterParty = { guard: 'lin', boat: 'zhou', clerk: 'shen' };
  const starterGear = {
    guard: { weapon: 'iron', armor: 'cloth_guard' },
    boat: { weapon: 'oar', armor: 'cloth_boat' },
    clerk: { weapon: 'abacus', armor: 'cloth_clerk' },
  };
  const starterGearIds = Object.values(starterGear).flatMap(Object.values);
  const normalSites = Object.keys(sites).filter(id => id !== boss);
  const normalBuffIds = Object.keys(buffs).filter(id => buffs[id].rarity === 'common');
  const goldBuffIds = Object.keys(buffs).filter(id => buffs[id].rarity === 'gold');
  const boonRules = { maxDry: 9, chance: 0.06, cooldown: 2 };
  const combatVersion = 2;
  const recruitTable = [
    ...Object.values(heroes).map(hero => ({ kind: 'hero', id: hero.id, rarity: hero.rarity })),
    ...Object.values(gear).map(item => ({ kind: 'gear', id: item.id, rarity: item.rarity })),
  ];
  const heroUpgradeCosts = [65, 100, 145, 244, 335, 430, 530];
  const gearUpgradeCosts = [68, 110, 275, 345, 430, 530];
  const duplicateRefunds = { common: 3, uncommon: 5, rare: 12 };
  const bossPower = 990;
  const clone = value => JSON.parse(JSON.stringify(value));
  const has = (dictionary, key) => Object.hasOwn(dictionary, key);
  const sum = values => values.reduce((total, value) => total + value, 0);

  function rng(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let value = Math.imul(state ^ (state >>> 15), 1 | state);
      value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffled(items, random) {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  }

  function fresh(seed = Date.now()) {
    return {
      gold: 0,
      tickets: 0,
      pulls: 0,
      completed: 0,
      wins: 0,
      clearTrips: [],
      seed: seed >>> 0,
      boonDry: 0,
      boonCooldown: 0,
      heroLevels: { guard: 1, boat: 1, clerk: 1 },
      party: { ...starterParty },
      ownedHeroes: Object.values(starterParty),
      gearLevels: Object.fromEntries(starterGearIds.map(id => [id, 1])),
      equipped: clone(starterGear),
    };
  }

  function migrate(profile, run) {
    profile.boonDry ??= 0;
    profile.boonCooldown ??= 0;
    profile.clearTrips ??= [];
    const savedClear = run?.reward?.won ? run.reward.runNumber : null;
    if (Number.isInteger(savedClear) && !profile.clearTrips.includes(savedClear)) profile.clearTrips.push(savedClear);
    if (run && run.phase !== 'settled') {
      if (run.phase === 'resolved' && (run.combatVersion !== combatVersion || run.result?.reason === 'time')) {
        run.phase = 'ready';
        run.result = null;
        run.offers = null;
      }
      run.combatVersion = combatVersion;
    }
    return profile;
  }

  function start(profile) {
    const seed = (profile.seed ^ Math.imul(profile.completed + 1, 0x9e3779b9)) >>> 0;
    return {
      seed,
      combatVersion,
      runNumber: profile.completed + 1,
      route: [...shuffled(normalSites, rng(seed)).slice(0, 4), boss],
      index: 0,
      buffs: [],
      offers: null,
      phase: 'ready',
      result: null,
      reward: null,
      loadout: clone({ party: profile.party, heroLevels: profile.heroLevels, equipped: profile.equipped, gearLevels: profile.gearLevels }),
    };
  }

  function encounter(run, index = run.index) {
    const siteId = run.route[index];
    const site = sites[siteId];
    if (siteId === boss) return { ...site, variant: '' };

    const stream = run.seed ^ Math.imul(index + 1, 0x68e31da4) ^ Math.imul(normalSites.indexOf(siteId) + 1, 0x1b56c4e9);
    const roll = Math.floor(rng(stream)() * 3);
    if (roll === 0) return { ...site, variant: '寻常路障' };
    if (roll === 1) {
      return { ...site, enemy: siteEncounters[siteId][0], hp: site.hp - 4, atk: site.atk + 1, variant: '强攻' };
    }
    return { ...site, enemy: siteEncounters[siteId][1], hp: site.hp + 4, atk: site.atk - 1, variant: '久守' };
  }

  function levelGrowth(level, firstGain) {
    const upgrades = level - 1;
    if (upgrades <= 1) return upgrades * firstGain;
    return firstGain + Math.round((upgrades - 1) * firstGain * 0.4);
  }

  function gearStats(profile, id) {
    const item = gear[id];
    const level = profile.gearLevels[id] ?? 1;
    const hp = item.hp ? item.hp + levelGrowth(level, 18) : 0;
    const atk = item.atk ? item.atk + levelGrowth(level, 6) : 0;
    return { hp, atk, level };
  }

  function boonBonuses(run) {
    const totals = { hp: 0, atk: 0, shield: 0, healing: 0, splashHealing: 0 };
    for (const id of run?.buffs ?? []) {
      const boon = buffs[id];
      for (const bonus of Object.keys(totals)) totals[bonus] += boon?.[bonus] ?? 0;
    }
    return totals;
  }

  function stats(profile, role, run, bonuses = boonBonuses(run)) {
    const loadout = run?.loadout ?? profile;
    const heroId = loadout.party[role];
    const hero = heroes[heroId];
    const level = loadout.heroLevels[role];
    const items = Object.values(loadout.equipped[role]).map(id => gearStats(loadout, id));
    return {
      id: heroId,
      role,
      name: hero.name,
      maxHp: hero.hp + levelGrowth(level, role === 'guard' ? 22 : 18) + sum(items.map(item => item.hp)) + bonuses.hp,
      atk: hero.atk + levelGrowth(level, role === 'guard' ? 6 : 4) + sum(items.map(item => item.atk)) + bonuses.atk,
      speed: hero.speed,
      level,
    };
  }

  function power(profile, run) {
    return Math.round(sum(roles.map(role => {
      const unit = stats(profile, role, run);
      const hero = heroes[unit.id];
      return unit.maxHp * 0.28 + unit.atk * 5.5 + hero.bonus * 2 + (unit.level - 1) * 6;
    })));
  }

  const snapshot = units => units.map(unit => ({ ...unit }));

  function battle(profile, run, { recordEvents = true } = {}) {
    if (run.result) return run.result;
    if (run.phase !== 'ready') return null;
    const site = encounter(run);
    const bonuses = boonBonuses(run);
    const randomTarget = rng(run.seed ^ Math.imul(run.index + 1, 0x165667b1));
    const allies = roles.map(role => {
      const attrs = stats(profile, role, run, bonuses);
      return { ...attrs, id: role, heroId: attrs.id, hp: attrs.maxHp, shield: Math.min(75, bonuses.shield), side: 'ally' };
    });
    const enemy = {
      id: 'enemy', role: null, name: site.enemy, hp: site.hp, maxHp: site.hp,
      atk: site.atk, speed: site.speed, shield: 0, side: 'enemy',
    };
    const units = [...allies, enemy];
    const initial = snapshot(units);
    const events = [];
    let round = 0;
    let offensiveBuff = 0;

    function event(type, actor, targets, value, text, details = {}) {
      if (!recordEvents) return;
      const ids = targets.map(target => target.id);
      events.push({ type, round, actor: actor?.id ?? null, target: ids[0] ?? null, targets: ids, value, text, ...details, units: snapshot(units) });
    }

    function addShield(target, amount) {
      target.shield = Math.min(75, target.shield + amount);
    }

    function applyDamage(target, amount) {
      const absorbed = Math.min(target.shield, amount);
      target.shield -= absorbed;
      const value = Math.min(target.hp, amount - absorbed);
      target.hp -= value;
      return { value, absorbed };
    }

    function damage(actor, target, amount, skill, ultimate = false) {
      const { value, absorbed } = applyDamage(target, amount);
      if (!recordEvents) return;
      const suffix = absorbed ? `，护盾抵消 ${absorbed}` : '';
      event('attack', actor, [target], value, `${actor.name}${skill ? `使出「${skill}」` : '出手'}，${target.name}受到 ${value} 伤害${suffix}。`, { skill, absorbed, ultimate });
    }

    function sweep(team, amount, skill) {
      const hits = team.map(target => applyDamage(target, amount));
      if (!recordEvents) return;
      const impact = hits.map((hit, index) => `${team[index].name}受 ${hit.value} 伤${hit.absorbed ? `（挡 ${hit.absorbed}）` : ''}`).join('，');
      event('attack', enemy, team, sum(hits.map(hit => hit.value)), `${enemy.name}使出「${skill}」，${impact}。`, { skill, ultimate: true, area: true });
    }

    function heal(target, amount) {
      const restored = Math.min(target.maxHp - target.hp, amount);
      target.hp += restored;
      return restored;
    }

    function living() {
      return allies.filter(unit => unit.hp > 0);
    }

    function guardSkill(actor) {
      const hero = heroes[actor.heroId];
      const amount = 12 + levelGrowth(actor.level, 4) + hero.bonus;
      const team = living();
      for (const ally of team) {
        const extra = actor.heroId === 'han' && ally.hp * 2 < ally.maxHp ? 6 : 0;
        addShield(ally, amount + extra);
      }
      event('shield', actor, team, amount, `${actor.name}使出「${hero.skill}」，全队获得 ${amount} 护盾。`, { skill: hero.skill, ultimate: hero.rarity === 'rare' });
    }

    function boatSkill(actor) {
      const hero = heroes[actor.heroId];
      offensiveBuff = 18 + levelGrowth(actor.level, 3) + hero.bonus;
      event('buff', actor, living(), offensiveBuff, `${actor.name}使出「${hero.skill}」，全队本回合攻击提高 ${offensiveBuff}%。`, { skill: hero.skill, ultimate: hero.rarity === 'rare' });
    }

    function clerkSkill(actor) {
      const hero = heroes[actor.heroId];
      const sorted = living().sort((left, right) => left.hp / left.maxHp - right.hp / right.maxHp);
      const target = sorted[0];
      const restored = heal(target, 22 + levelGrowth(actor.level, 5) + hero.bonus);
      const extra = sum(sorted.slice(1).map(ally => heal(ally, hero.bonus)));
      const suffix = extra ? `，其余队友合计回复 ${extra}` : '';
      event('heal', actor, hero.bonus ? sorted : [target], restored, `${actor.name}使出「${hero.skill}」，${target.name}回复 ${restored} 生命${suffix}。`, { skill: hero.skill, ultimate: hero.rarity === 'rare' });
    }

    function boonSupport() {
      const team = living();
      if (bonuses.shield && round > 1 && round % 3 === 1) {
        for (const ally of team) addShield(ally, bonuses.shield);
        event('shield', null, team, bonuses.shield, `护板撑住阵形，全队获得 ${bonuses.shield} 护盾。`);
      }
      if (bonuses.healing && round % 3 === 0) {
        const [target, ...others] = team.sort((left, right) => right.maxHp - right.hp - (left.maxHp - left.hp));
        const restored = heal(target, bonuses.healing);
        const extra = sum(others.map(ally => heal(ally, bonuses.splashHealing)));
        if (restored || extra) {
          const suffix = extra ? `，其余队友合计回复 ${extra}` : '';
          event('heal', null, extra ? [target, ...others] : [target], restored + extra, `应急药囊有了用处，${target.name}回复 ${restored} 生命${suffix}。`);
        }
      }
    }

    function pickTarget(team) {
      const weights = team.map(unit => {
        const wounded = site.pattern === 'weak' ? 2 * (1 - unit.hp / unit.maxHp) : 0;
        const guarding = unit.role === 'guard' ? (site.pattern === 'front' ? 1.6 : 0.55) : 0;
        const flank = site.pattern === 'back' && unit.role !== 'guard' ? (unit.role === 'clerk' ? 1.65 : 0.35) : 0;
        return 1 + wounded + guarding + flank;
      });
      let roll = randomTarget() * sum(weights);
      return team.find((unit, index) => (roll -= weights[index]) < 0) ?? team.at(-1);
    }

    function enemyTurn() {
      const team = living();
      const heavy = round % 3 === 0;
      // In a long fight the enemy eventually breaks through any repeatable shield or healing.
      const attack = enemy.atk + Math.max(0, round - 6) * (site.kind === 'boss' ? 5 : 4);
      if (site.pattern === 'ward' && round === 2) {
        addShield(enemy, 18);
        event('shield', enemy, [enemy], 18, `${enemy.name}举盾，获得 18 护盾。`, { skill: '占住祠阶' });
      }
      if (site.pattern === 'boss' && heavy) {
        sweep(team, Math.round(attack * 0.84), '黑水横潮');
        return;
      }
      if (site.pattern === 'sweep' && heavy) {
        sweep(team, Math.round(attack * 0.68), '扫滩');
        return;
      }
      const target = pickTarget(team);
      if (site.pattern === 'heavy' && heavy) {
        damage(enemy, target, Math.round(attack * 1.35), '蓄势重击', true);
        return;
      }
      damage(enemy, target, attack, site.pattern === 'boss' ? '断流' : null);
    }

    const turnOrder = [...units].sort((left, right) => right.speed - left.speed);
    while (enemy.hp > 0 && living().length) {
      round++;
      offensiveBuff = 0;
      event('round', null, [], round, `第 ${round} 回合`);
      boonSupport();

      const [guard, boat, clerk] = allies;
      if (round % 3 === 1 && guard.hp > 0) guardSkill(guard);
      if (round % 3 === 2) {
        if (boat.hp > 0) boatSkill(boat);
        if (clerk.hp > 0) clerkSkill(clerk);
      }

      for (const unit of turnOrder) {
        if (!enemy.hp || !living().length) break;
        if (unit.hp <= 0) continue;
        if (unit.side === 'enemy') enemyTurn();
        else damage(unit, enemy, Math.round(unit.atk * (1 + offensiveBuff / 100)), null);
      }
    }

    const won = enemy.hp === 0;
    const reason = won ? 'victory' : 'defeat';
    run.phase = 'resolved';
    run.result = { site: site.id, variant: site.variant, won, reason, rounds: round, events, initial, final: snapshot(units) };
    if (won && site.id !== boss) setOffers(profile, run);
    return run.result;
  }

  function setOffers(profile, run) {
    const random = rng(run.seed ^ Math.imul(run.index + 1, 0x5134ecb3));
    const dry = profile.boonDry ?? 0;
    const cooldown = profile.boonCooldown ?? 0;
    run.offers = choices(run);
    if (dry >= boonRules.maxDry || (cooldown === 0 && random() < boonRules.chance)) {
      const gold = goldBuffIds[Math.floor(random() * goldBuffIds.length)];
      run.offers[1] = gold;
      profile.boonDry = 0;
      profile.boonCooldown = boonRules.cooldown;
    } else {
      profile.boonDry = dry + 1;
      profile.boonCooldown = Math.max(0, cooldown - 1);
    }
  }

  function choices(run) {
    return run.offers ?? shuffled(normalBuffIds, rng(run.seed ^ Math.imul(run.index + 1, 0x45d9f3b))).slice(0, 2);
  }

  function advance(run, buffId) {
    if (run.phase !== 'resolved' || !run.result?.won || run.result.site === boss || !choices(run).includes(buffId)) return false;
    run.buffs.push(buffId);
    run.index++;
    run.result = null;
    run.offers = null;
    run.phase = 'ready';
    return true;
  }

  function finish(profile, run) {
    if (run.reward) return run.reward;
    if (run.phase !== 'resolved' || !run.result || (run.result.won && run.result.site !== boss)) return null;
    if (profile.completed + 1 !== run.runNumber) return null;
    const won = run.result.won && run.result.site === boss;
    const cleared = run.index + Number(won);
    const gold = won ? 0 : 118 + 34 * cleared;
    const tickets = won ? 0 : 10 + cleared * 2;
    run.reward = { gold, tickets, won, cleared, runNumber: run.runNumber };
    run.phase = 'settled';
    profile.gold += gold;
    profile.tickets += tickets;
    profile.completed++;
    if (won) {
      profile.wins++;
      profile.clearTrips.push(run.runNumber);
    }
    return run.reward;
  }

  function draw(profile, count = 1) {
    if (![1, 10].includes(count) || profile.tickets < count) return [];
    profile.tickets -= count;
    const results = [];
    for (let index = 0; index < count; index++) {
      profile.pulls++;
      const guaranteed = profile.pulls % 10 === 0;
      const random = rng(profile.seed ^ Math.imul(profile.pulls, 0x27d4eb2d));
      const roll = random();
      const rarity = guaranteed || roll < 0.05 ? 'rare' : roll < 0.64 ? 'uncommon' : 'common';
      const pool = recruitTable.filter(item => item.rarity === rarity);
      const available = pool.filter(item => item.kind === 'hero' ? !profile.ownedHeroes.includes(item.id) : !has(profile.gearLevels, item.id));
      const candidates = guaranteed && available.length ? available : pool;
      const { kind, id } = candidates[Math.floor(random() * candidates.length)];
      const duplicate = kind === 'hero' ? profile.ownedHeroes.includes(id) : has(profile.gearLevels, id);
      const refund = duplicate ? duplicateRefunds[rarity] : 0;
      if (duplicate) profile.gold += refund;
      else if (kind === 'hero') profile.ownedHeroes.push(id);
      else profile.gearLevels[id] = 1;
      results.push({ kind, id, rarity, duplicate, refund, guaranteed });
    }
    return results;
  }

  function heroCost(profile, role) {
    if (!roles.includes(role)) return null;
    return heroUpgradeCosts[profile.heroLevels[role] - 1] ?? null;
  }

  function gearCost(profile, id) {
    if (!has(profile.gearLevels, id)) return null;
    return gearUpgradeCosts[profile.gearLevels[id] - 1] ?? null;
  }

  function upgradeHero(profile, role) {
    const cost = heroCost(profile, role);
    if (cost === null || profile.gold < cost) return false;
    profile.gold -= cost;
    profile.heroLevels[role]++;
    return true;
  }

  function upgradeGear(profile, id) {
    const cost = gearCost(profile, id);
    if (cost === null || profile.gold < cost) return false;
    profile.gold -= cost;
    profile.gearLevels[id]++;
    return true;
  }

  function equip(profile, role, id) {
    if (!roles.includes(role) || !has(profile.gearLevels, id)) return false;
    const slot = gear[id].slot;
    const originalRole = roles.find(candidate => profile.equipped[candidate][slot] === id);
    const previousItem = profile.equipped[role][slot];
    if (originalRole) profile.equipped[originalRole][slot] = previousItem;
    profile.equipped[role][slot] = id;
    return true;
  }

  function selectHero(profile, role, id) {
    if (!roles.includes(role) || !profile.ownedHeroes.includes(id) || heroes[id].role !== role) return false;
    profile.party[role] = id;
    return true;
  }

  const api = {
    roles, roleInfo, heroes, gear, sites, boss, buffs, bossPower, boonRules,
    fresh, migrate, start, encounter, gearStats, stats, power, battle, choices, advance, finish,
    draw, heroCost, gearCost, upgradeHero, upgradeGear, equip, selectHero,
  };

  root.QH = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
