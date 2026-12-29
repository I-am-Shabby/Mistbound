'use strict';

const assert = require('node:assert/strict');
const game = require('./engine.js');

const campaignLength = 6;
const gearSlots = ['weapon', 'armor'];
const rarityRank = { common: 0, uncommon: 1, rare: 2 };
const normalPriority = ['edge', 'rope', 'meal', 'herb'];
const { boonRules } = game;
const isGold = id => game.buffs[id].rarity === 'gold';
const normalBoons = Object.keys(game.buffs).filter(id => !isGold(id));
const goldBoons = Object.keys(game.buffs).filter(isGold);
const economyPolicies = {
  balanced: { weapon: 26, armor: 16, draw: 'batch' },
  weapons: { weapon: 42, armor: 14, draw: 'batch' },
  armor: { weapon: 19, armor: 38, draw: 'batch' },
  single: { weapon: 26, armor: 16, draw: 'single' },
  saveRemainder: { weapon: 26, armor: 16, draw: 'ten-only' },
  afterTwoTrips: { weapon: 26, armor: 16, draw: 'after-two-trips' },
};
const sum = values => values.reduce((total, value) => total + value, 0);
const ratio = (numerator, denominator) => denominator ? +(numerator / denominator).toFixed(4) : 0;

function chooseBoon(run) {
  const offered = game.choices(run);
  const gold = offered.find(isGold);
  if (gold) return gold;

  let priority = normalPriority;
  if (run.buffs.includes('edge')) {
    priority = run.buffs.includes('rope') ? ['meal', 'herb', 'edge', 'rope'] : ['rope', 'meal', 'herb', 'edge'];
  }
  return priority.find(id => offered.includes(id)) ?? offered[0];
}

function itemValue(profile, id) {
  const { atk, hp } = game.gearStats(profile, id);
  return atk + hp * 0.3;
}

function equipLoot(profile) {
  for (const role of game.roles) {
    const best = profile.ownedHeroes.map(id => game.heroes[id])
      .filter(hero => hero.role === role)
      .sort((left, right) => rarityRank[right.rarity] - rarityRank[left.rarity])[0];
    assert(game.selectHero(profile, role, best.id));
  }

  for (const slot of gearSlots) {
    const items = Object.keys(profile.gearLevels)
      .filter(id => game.gear[id].slot === slot)
      .sort((left, right) => itemValue(profile, right) - itemValue(profile, left));
    for (const [index, role] of game.roles.entries()) {
      assert(game.equip(profile, role, items[index]));
    }
  }
}

function train(profile, policy) {
  const upgrades = { hero: 0, weapon: 0, armor: 0 };
  while (true) {
    const options = game.roles.flatMap(role => {
      const level = profile.heroLevels[role];
      const { weapon, armor } = profile.equipped[role];
      return [
        { action: 'upgradeHero', type: 'hero', key: role, cost: game.heroCost(profile, role), gain: (role === 'guard' ? 30 : 28) / level ** 0.15 },
        { action: 'upgradeGear', type: 'weapon', key: weapon, cost: game.gearCost(profile, weapon), gain: policy.weapon },
        { action: 'upgradeGear', type: 'armor', key: armor, cost: game.gearCost(profile, armor), gain: policy.armor },
      ];
    }).filter(option => option.cost !== null && option.cost <= profile.gold);
    if (!options.length) return upgrades;
    const best = options.sort((left, right) => right.gain / right.cost - left.gain / left.cost)[0];
    assert(game[best.action](profile, best.key));
    upgrades[best.type]++;
  }
}

function drawAvailable(profile, policy) {
  const items = [];
  if (policy.draw === 'after-two-trips' && profile.completed === 1) return items;
  const minimum = policy.draw === 'ten-only' ? 10 : 1;
  while (profile.tickets >= minimum) {
    const count = policy.draw === 'single' || profile.tickets < 10 ? 1 : 10;
    const priorPulls = profile.pulls;
    const priorTickets = profile.tickets;
    const priorGold = profile.gold;
    const results = game.draw(profile, count);
    assert.equal(results.length, count);
    assert.equal(profile.pulls, priorPulls + count);
    assert.equal(profile.tickets, priorTickets - count);
    assert.equal(profile.gold, priorGold + sum(results.map(item => item.refund)));
    for (const [offset, item] of results.entries()) {
      assert.equal(item.guaranteed, (priorPulls + offset + 1) % 10 === 0);
      assert.equal(item.duplicate, item.refund > 0);
      if (item.guaranteed) assert.equal(item.rarity, 'rare');
      if (item.kind === 'hero') assert(profile.ownedHeroes.includes(item.id));
      else assert(profile.gearLevels[item.id] >= 1);
    }
    items.push(...results);
  }
  return items;
}

function prepare(profile, policy = economyPolicies.balanced) {
  const prior = { party: { ...profile.party }, equipped: structuredClone(profile.equipped), gold: profile.gold };
  const draws = drawAvailable(profile, policy);
  equipLoot(profile);
  const equipment = Object.fromEntries(gearSlots.map(slot => [slot, game.roles.map(role => profile.equipped[role][slot])]));
  for (const [slot, ids] of Object.entries(equipment)) {
    assert.equal(new Set(ids).size, game.roles.length);
    assert(ids.every(id => game.gear[id].slot === slot));
  }
  const upgrades = train(profile, policy);
  const changed = {
    heroes: game.roles.filter(role => profile.party[role] !== prior.party[role]).length,
    weapons: game.roles.filter(role => profile.equipped[role].weapon !== prior.equipped[role].weapon).length,
    armor: game.roles.filter(role => profile.equipped[role].armor !== prior.equipped[role].armor).length,
  };
  assert(profile.gold >= 0);
  return { draws, upgrades, changed, spent: prior.gold + sum(draws.map(item => item.refund)) - profile.gold };
}

function finish(profile, run) {
  const reward = game.finish(profile, run);
  assert(reward);
  const savedGold = profile.gold;
  const savedTickets = profile.tickets;
  assert.equal(game.finish(profile, run), reward);
  assert.equal(profile.gold, savedGold);
  assert.equal(profile.tickets, savedTickets);
  return reward;
}

function branch(run, id) {
  const next = { ...run, buffs: [...run.buffs] };
  assert(game.advance(next, id));
  return next;
}

function isTerminal(result) {
  return !result.won || result.site === game.boss;
}

function playNormal(profile, run, { recordEvents = false, afterFight, afterOffer, choose = chooseBoon } = {}) {
  while (true) {
    const beforeDry = profile.boonDry;
    const beforeCooldown = profile.boonCooldown;
    const result = game.battle(profile, run, { recordEvents });
    afterFight?.(run, result);
    if (isTerminal(result)) return run;
    const offered = game.choices(run);
    afterOffer?.(run, offered, beforeDry, beforeCooldown);
    assert(game.advance(run, choose(run)));
  }
}

function score(run) {
  const { final, won } = run.result;
  const enemy = final.at(-1);
  const allies = final.slice(0, -1);
  return [Number(won), run.index, -enemy.hp / enemy.maxHp, sum(allies.map(ally => ally.hp / ally.maxHp))];
}

function isBetter(candidate, current) {
  if (!current) return true;
  const currentScore = score(current);
  for (const [index, part] of score(candidate).entries()) {
    if (part !== currentScore[index]) return part > currentScore[index];
  }
  return false;
}

function playPerfect(profile, initialRun, onLeaf) {
  function search(run, branchProfile) {
    // A victory can change the profile's gold-offer counters. Keep each branch independent.
    const simulated = { ...branchProfile };
    const result = game.battle(simulated, run, { recordEvents: false });
    if (isTerminal(result)) {
      onLeaf?.(run);
      return { run, profile: simulated };
    }
    let best;
    for (const id of game.choices(run)) {
      const candidate = search(branch(run, id), simulated);
      if (isBetter(candidate.run, best?.run)) best = candidate;
    }
    return best;
  }

  const { run, profile: simulated } = search(initialRun, profile);
  profile.boonDry = simulated.boonDry;
  profile.boonCooldown = simulated.boonCooldown;
  return run;
}

function mechanics(samples) {
  const profile = game.fresh(42);
  const routeOrders = new Set();
  const variants = {};
  for (let seed = 0; seed < samples; seed++) {
    const sample = game.fresh(seed);
    const run = game.start(sample);
    assert.deepEqual(run.route, game.start(structuredClone(sample)).route);
    assert.equal(run.route.length, 5);
    assert.equal(new Set(run.route).size, 5);
    assert.equal(run.route.at(-1), game.boss);
    routeOrders.add(run.route.join());
    for (const [index, id] of run.route.slice(0, -1).entries()) {
      const variant = game.encounter(run, index);
      variants[id] ??= new Set();
      variants[id].add(variant.variant);
      assert.deepEqual(variant, game.encounter({ ...run, index: 4, buffs: ['edge', 'herb'] }, index));
    }
  }
  assert.equal(Object.keys(variants).length, 8);
  if (samples >= 500) {
    const combinations = 8 * 7 * 6 * 5;
    const expectedDistinct = combinations * (1 - ((combinations - 1) / combinations) ** samples);
    assert(routeOrders.size > expectedDistinct * 0.9);
    assert(Object.values(variants).every(site => site.size === 3));
  }

  profile.tickets = 190;
  const singles = structuredClone(profile);
  for (let batch = 0; batch < 19; batch++) {
    const results = game.draw(profile, 10);
    const individual = Array.from({ length: 10 }, () => game.draw(singles, 1)[0]);
    assert.deepEqual(results, individual);
    assert.equal(results.length, 10);
    assert.equal(results.filter(result => result.guaranteed).length, 1);
    assert.equal(results.at(-1).rarity, 'rare');
  }
  assert.deepEqual(profile, singles);
  assert.deepEqual(game.draw(profile, 1), []);
  const mixed = game.fresh(379);
  mixed.tickets = 11;
  const mixedSingles = structuredClone(mixed);
  const firstPull = game.draw(mixed, 1);
  const shiftedBatch = game.draw(mixed, 10);
  const expectedPulls = Array.from({ length: 11 }, () => game.draw(mixedSingles, 1)[0]);
  assert.deepEqual([...firstPull, ...shiftedBatch], expectedPulls);
  assert.equal(shiftedBatch[8].guaranteed, true);
  assert.deepEqual(mixed, mixedSingles);

  const veteran = game.fresh(42);
  const expired = game.start(veteran);
  veteran.pulls = 9;
  veteran.tickets = 1;
  delete veteran.boonDry;
  delete veteran.boonCooldown;
  expired.phase = 'resolved';
  expired.result = { reason: 'time' };
  game.migrate(veteran, expired);
  assert.equal(veteran.boonDry, 0);
  assert.equal(veteran.boonCooldown, 0);
  assert.equal(expired.phase, 'ready');
  assert.equal(expired.result, null);
  const [legacyPity] = game.draw(veteran, 1);
  assert.equal(legacyPity.guaranteed, true);
  assert.equal(legacyPity.rarity, 'rare');

  const settledProfile = game.fresh(42);
  const settledRun = game.start(settledProfile);
  settledRun.phase = 'settled';
  settledRun.combatVersion = 1;
  settledRun.reward = { gold: 254, tickets: 3, won: false, cleared: 4, runNumber: 1 };
  settledProfile.gold = 254;
  settledProfile.tickets = 3;
  settledProfile.completed = 1;
  const previousGrant = structuredClone(settledProfile);
  game.migrate(settledProfile, settledRun);
  assert.deepEqual(game.finish(settledProfile, settledRun), { gold: 254, tickets: 3, won: false, cleared: 4, runNumber: 1 });
  assert.deepEqual(settledProfile, previousGrant);
  assert.equal(game.start(settledProfile).runNumber, 2);

  const base = game.fresh(42);
  base.gold = 400;
  assert.equal(game.selectHero(base, 'guard', 'zhou'), false);
  const original = game.stats(base, 'guard');
  assert(game.upgradeHero(base, 'guard'));
  assert(game.upgradeGear(base, 'iron'));
  assert(game.upgradeGear(base, 'cloth_guard'));
  const trained = game.stats(base, 'guard');
  assert(trained.atk > original.atk && trained.maxHp > original.maxHp);
  const oldGuard = base.equipped.guard.weapon;
  const oldBoat = base.equipped.boat.weapon;
  assert(game.equip(base, 'boat', oldGuard));
  assert.equal(base.equipped.guard.weapon, oldBoat);
  assert.equal(base.equipped.boat.weapon, oldGuard);

  const first = game.start(base);
  assert(game.upgradeHero(base, 'clerk'));
  assert.equal(game.stats(base, 'clerk', first).level + 1, game.stats(base, 'clerk').level);
  const copy = structuredClone(first);
  const copyProfile = structuredClone(base);
  const recorded = game.battle(base, first);
  const unrecorded = game.battle(copyProfile, copy, { recordEvents: false });
  assert.equal(recorded.initial.at(-1).maxHp, game.encounter(first).hp);
  assert.equal(recorded.initial.at(-1).name, game.encounter(first).enemy);
  assert.equal(recorded.variant, game.encounter(first).variant);
  assert.deepEqual(unrecorded, { ...recorded, events: [] });
  assert.deepEqual(game.choices(copy), game.choices(first));
  assert.deepEqual(copyProfile, base);
  assert.equal(game.battle(base, first), recorded);
  assert.deepEqual(copyProfile, base);
  for (const role of game.roles) {
    assert(recorded.events.some(event => event.actor === role && event.type === 'attack'));
  }
  for (const [type, role] of [['shield', 'guard'], ['buff', 'boat'], ['heal', 'clerk']]) {
    assert(recorded.events.some(event => event.actor === role && event.type === type));
  }

  const payout = game.fresh(21);
  const ended = playNormal(payout, game.start(payout));
  const duplicate = structuredClone(ended);
  assert.equal(ended.result.won, false);
  assert(ended.result.final.slice(0, -1).every(ally => ally.hp === 0));
  const reward = finish(payout, ended);
  assert.equal(reward.cleared, ended.index);
  assert.equal(game.finish(payout, duplicate), null);
  const second = game.start(payout);
  assert.deepEqual(second.buffs, []);
  assert.equal(second.index, 0);
  assert.notDeepEqual(second.route, ended.route);

  const payoutByDepth = Array.from({ length: 6 }, (_, cleared) => {
    const candidate = game.fresh(21);
    const run = game.start(candidate);
    const won = cleared === 5;
    run.index = won ? 4 : cleared;
    run.phase = 'resolved';
    run.result = { site: run.route[run.index], won };
    const { gold, tickets } = finish(candidate, run);
    assert.equal(candidate.gold, gold);
    assert.equal(candidate.tickets, tickets);
    assert.deepEqual(candidate.clearTrips, won ? [1] : []);
    return { cleared, gold, tickets };
  });

  const drought = game.fresh(42);
  const droughtRun = game.start(drought);
  drought.boonDry = boonRules.maxDry;
  assert(game.battle(drought, droughtRun).won);
  const forcedOffer = game.choices(droughtRun);
  assert(forcedOffer.some(isGold));
  const reloaded = structuredClone(droughtRun);
  const saved = structuredClone(drought);
  game.migrate(drought, reloaded);
  assert.equal(reloaded.phase, 'resolved');
  assert.deepEqual(game.battle(drought, reloaded), droughtRun.result);
  assert.deepEqual(game.choices(reloaded), forcedOffer);
  assert.deepEqual(drought, saved);

  const endurance = game.fresh(42);
  const enduranceRun = game.start(endurance);
  const enduranceSite = game.sites[enduranceRun.route[0]];
  const originalHp = enduranceSite.hp;
  const originalAttack = enduranceSite.atk;
  try {
    enduranceSite.hp = 3_000;
    enduranceSite.atk = 25;
    const result = game.battle(endurance, enduranceRun, { recordEvents: false });
    assert(result.rounds > 7);
    assert.equal(result.reason, 'defeat');
    assert(result.final.slice(0, -1).every(ally => ally.hp === 0));
  } finally {
    enduranceSite.hp = originalHp;
    enduranceSite.atk = originalAttack;
  }

  return { routeOrders: routeOrders.size, variants: sum(Object.values(variants).map(site => site.size)), pityChecks: 21, payoutByDepth };
}

function emptyEconomy() {
  return {
    pulls: 0, guaranteed: 0, guaranteedUnlocks: 0, naturalRare: 0, duplicates: 0, rareDuplicates: 0, refunds: 0,
    heroUnlocks: 0, gearUnlocks: 0, spent: 0, unusedGold: 0, unusedTickets: 0,
    changed: { heroes: 0, weapons: 0, armor: 0 }, upgrades: { hero: 0, weapon: 0, armor: 0 },
    rareEquipped: { heroes: 0, weapons: 0, armor: 0 }, usedNew: { heroes: 0, weapons: 0, armor: 0 }, powerAfter: 0,
  };
}

function recordEconomy(record, profile, { draws, upgrades, changed, spent }) {
  record.pulls += draws.length;
  record.spent += spent;
  record.unusedGold += profile.gold;
  record.unusedTickets += profile.tickets;
  record.powerAfter += game.power(profile);
  for (const [key, count] of Object.entries(upgrades)) record.upgrades[key] += count;
  for (const [key, count] of Object.entries(changed)) record.changed[key] += count;
  const unlocked = new Set();
  for (const item of draws) {
    const rare = item.rarity === 'rare';
    record.guaranteed += Number(item.guaranteed);
    record.guaranteedUnlocks += Number(item.guaranteed && !item.duplicate);
    record.naturalRare += Number(rare && !item.guaranteed);
    record.duplicates += Number(item.duplicate);
    record.rareDuplicates += Number(rare && item.duplicate);
    record.refunds += item.refund;
    record.heroUnlocks += Number(item.kind === 'hero' && !item.duplicate);
    record.gearUnlocks += Number(item.kind === 'gear' && !item.duplicate);
    if (!item.duplicate) unlocked.add(item.id);
  }
  for (const role of game.roles) {
    const { weapon, armor } = profile.equipped[role];
    const hero = profile.party[role];
    record.rareEquipped.heroes += Number(game.heroes[hero].rarity === 'rare');
    record.rareEquipped.weapons += Number(game.gear[weapon].rarity === 'rare');
    record.rareEquipped.armor += Number(game.gear[armor].rarity === 'rare');
    record.usedNew.heroes += Number(unlocked.has(hero));
    record.usedNew.weapons += Number(unlocked.has(weapon));
    record.usedNew.armor += Number(unlocked.has(armor));
  }
}

function summarizeEconomy(records, samples) {
  const average = total => ratio(total, samples);
  const averageMap = totals => Object.fromEntries(Object.entries(totals).map(([id, count]) => [id, average(count)]));
  return records.map((record, index) => ({
    trip: index + 1,
    avgPulls: average(record.pulls), avgGuaranteed: average(record.guaranteed),
    guaranteedUnlockRate: ratio(record.guaranteedUnlocks, record.guaranteed),
    naturalRareRate: ratio(record.naturalRare, record.pulls - record.guaranteed),
    duplicateRate: ratio(record.duplicates, record.pulls),
    rareDuplicateRate: ratio(record.rareDuplicates, record.naturalRare + record.guaranteed),
    avgRefund: average(record.refunds), avgHeroUnlocks: average(record.heroUnlocks), avgGearUnlocks: average(record.gearUnlocks),
    avgSpent: average(record.spent), avgUnusedGold: average(record.unusedGold), avgUnusedTickets: average(record.unusedTickets),
    avgPowerAfter: average(record.powerAfter),
    avgChanged: averageMap(record.changed), avgUpgrades: averageMap(record.upgrades),
    avgRareEquipped: averageMap(record.rareEquipped), avgUsedNew: averageMap(record.usedNew),
  }));
}

function emptyRecord() {
  return { wins: 0, cumulativeWins: 0, reached: 0, bossHp: 0, bossWipes: 0, power: 0, stronger: 0, gold: 0, tickets: 0, rounds: 0 };
}

function recordRun(record, profile, run, reward) {
  const { result } = run;
  const boss = result.site === game.boss;
  record.wins += Number(reward.won);
  record.cumulativeWins += Number(profile.wins > 0);
  record.reached += Number(boss);
  record.bossWipes += Number(boss && !result.won && result.final.slice(0, -1).every(ally => ally.hp === 0));
  record.bossHp += boss ? result.final.at(-1).hp : 0;
  record.rounds += boss ? result.rounds : 0;
  const power = game.power(profile);
  record.power += power;
  record.stronger += Number(power > game.bossPower);
  record.gold += reward.gold;
  record.tickets += reward.tickets;
  if (!result.won) {
    assert.equal(result.reason, 'defeat');
    assert(result.final.slice(0, -1).every(ally => ally.hp === 0));
  }
}

function summarizeCampaign(records, samples) {
  return records.map((record, index) => ({
    trip: index + 1,
    wins: record.wins,
    winRate: ratio(record.wins, samples),
    cumulative: ratio(record.cumulativeWins, samples),
    bossReached: ratio(record.reached, samples),
    bossWipes: record.bossWipes,
    avgBossHpLeft: Math.round(ratio(record.bossHp, record.reached)),
    avgBossRounds: ratio(record.rounds, record.reached),
    avgPower: Math.round(record.power / samples),
    powerAboveBoss: ratio(record.stronger, samples),
    avgGold: ratio(record.gold, samples),
    avgDraws: ratio(record.tickets, samples),
  }));
}

function blankPressure() {
  return {
    fights: 0, rounds: 0, damage: 0, lowestTeamLife: 0, anyDown: 0,
    targets: Object.fromEntries(game.roles.map(role => [role, 0])),
    attacks: Object.fromEntries(game.roles.map(role => [role, 0])),
    contributedSkill: Object.fromEntries(game.roles.map(role => [role, 0])),
  };
}

function recordPressure(pressure, result) {
  pressure.fights++;
  pressure.rounds += result.rounds;
  const teamMaxHp = sum(result.initial.slice(0, -1).map(ally => ally.maxHp));
  let lowest = 1;
  let fell = false;
  const usedSkills = new Set();
  for (const event of result.events) {
    if (event.actor === 'enemy' && event.type === 'attack') {
      pressure.damage += event.value;
      if (event.targets.length === 1 && !event.area) {
        pressure.targets[event.target]++;
      }
    }
    if (game.roles.includes(event.actor)) {
      if (event.type === 'attack') pressure.attacks[event.actor]++;
      if (event.type !== 'attack' && event.skill) usedSkills.add(event.actor);
    }
    const allies = event.units.slice(0, -1);
    lowest = Math.min(lowest, sum(allies.map(ally => ally.hp)) / teamMaxHp);
    fell ||= allies.some(ally => ally.hp === 0);
  }
  pressure.lowestTeamLife += lowest;
  pressure.anyDown += Number(fell);
  for (const role of usedSkills) pressure.contributedSkill[role]++;
}

function summarizePressure(pressure) {
  const { fights, rounds, damage, lowestTeamLife, anyDown, targets, attacks, contributedSkill } = pressure;
  const total = sum(Object.values(targets));
  return {
    fights, avgRounds: ratio(rounds, fights), avgHpLostToHits: ratio(damage, fights),
    avgLowestTeamLife: ratio(lowestTeamLife, fights), anyDownRate: ratio(anyDown, fights),
    singleHitShares: Object.fromEntries(Object.entries(targets).map(([role, count]) => [role, ratio(count, total)])),
    avgAttacksByRole: Object.fromEntries(Object.entries(attacks).map(([role, count]) => [role, ratio(count, fights)])),
    skillBattleRates: Object.fromEntries(Object.entries(contributedSkill).map(([role, count]) => [role, ratio(count, fights)])),
  };
}

function recordOffer(gold, offered, beforeDry, beforeCooldown, profile) {
  assert(offered.length >= 2);
  assert.equal(new Set(offered).size, offered.length);
  const numberGold = offered.filter(isGold).length;
  assert(numberGold <= 2);
  const guaranteed = beforeDry >= boonRules.maxDry;
  const eligible = !guaranteed && beforeCooldown === 0;
  gold.offers++;
  gold.naturalEligible += Number(eligible);
  if (guaranteed) assert(numberGold > 0);
  if (beforeCooldown) assert.equal(numberGold, 0);
  if (numberGold > 0) {
    gold.hits++;
    gold.goldOptions += numberGold;
    gold.guarantees += Number(guaranteed);
    assert.equal(profile.boonDry, 0);
    assert.equal(profile.boonCooldown, boonRules.cooldown);
  } else {
    assert.equal(profile.boonDry, beforeDry + 1);
    assert.equal(profile.boonCooldown, Math.max(0, beforeCooldown - 1));
  }
  gold.longestDry = Math.max(gold.longestDry, profile.boonDry);
  return numberGold;
}

function counterfactual(profile, run, simulatedWithout, table, borderline) {
  const outcomes = {};
  const probe = id => {
    const copy = { ...run, phase: 'ready', result: null, buffs: [...simulatedWithout, ...(id ? [id] : [])] };
    const result = game.battle(profile, copy, { recordEvents: false });
    return {
      won: result.won,
      bossHp: result.final.at(-1).hp,
      partyHp: sum(result.final.slice(0, -1).map(ally => ally.hp)),
    };
  };
  const base = probe();
  for (const id of [...normalBoons, ...goldBoons]) outcomes[id] = probe(id);
  recordComparisons(table, base, outcomes);
  if (!base.won && Object.values(outcomes).some(outcome => outcome.won)) {
    recordComparisons(borderline, base, outcomes);
  }
}

function recordComparisons(table, base, outcomes) {
  for (const [id, outcome] of Object.entries(outcomes)) {
    const record = table[id] ??= { samples: 0, baseWins: 0, wins: 0, helped: 0, hurt: 0, hpDamageGained: 0, partyHpGained: 0 };
    record.samples++;
    record.baseWins += Number(base.won);
    record.wins += Number(outcome.won);
    record.helped += Number(outcome.won && !base.won);
    record.hurt += Number(!outcome.won && base.won);
    record.hpDamageGained += base.bossHp - outcome.bossHp;
    record.partyHpGained += outcome.partyHp - base.partyHp;
  }
}

function recordActualOffer(profile, run, offered, table) {
  const outcomes = offered.map(id => {
    const next = playNormal({ ...profile }, branch(run, id));
    return { id, won: next.result.won, damage: next.result.site === game.boss ? next.result.initial.at(-1).hp - next.result.final.at(-1).hp : 0 };
  });
  for (const outcome of outcomes) {
    for (const other of outcomes) {
      if (other.id === outcome.id) continue;
      const key = [outcome.id, other.id].sort();
      if (key[0] !== outcome.id) continue;
      const record = table[key.join(' vs ')] ??= { offers: 0, leftWins: 0, rightWins: 0, leftExtraDamage: 0, exclusiveWins: 0 };
      record.offers++;
      record.leftWins += Number(outcome.won);
      record.rightWins += Number(other.won);
      record.leftExtraDamage += outcome.damage - other.damage;
      record.exclusiveWins += Number(outcome.won !== other.won);
    }
  }
}

function summarizeCounterfactual(table) {
  return Object.fromEntries(Object.entries(table).map(([id, record]) => [id, {
    samples: record.samples, winLift: ratio(record.wins - record.baseWins, record.samples),
    rescued: record.helped, lost: record.hurt,
    avgExtraBossDamage: ratio(record.hpDamageGained, record.samples),
    avgExtraPartyHp: ratio(record.partyHpGained, record.samples),
  }]));
}

function playCampaigns(samples, startSeed = 1) {
  const normal = Array.from({ length: campaignLength }, emptyRecord);
  const perfect = Array.from({ length: campaignLength }, emptyRecord);
  const economy = Array.from({ length: campaignLength }, emptyEconomy);
  const goldByTrip = Array.from({ length: campaignLength }, () => [{ trips: 0, wins: 0 }, { trips: 0, wins: 0 }, { trips: 0, wins: 0 }]);
  const realOffers = { offers: 0, hits: 0, goldOptions: 0, guarantees: 0, longestDry: 0, naturalEligible: 0, tripsWithGold: [0, 0, 0] };
  const first = { leaves: 0, wins: 0, bossWipes: 0, longestFight: 0, minBossHpLeft: Infinity };
  const ordinary = blankPressure();
  const boss = blankPressure();
  const ordinaryBySite = {};
  const ordinaryByVariant = {};
  const laterPressure = Object.fromEntries([4, 6].map(trip => [trip, { ordinary: blankPressure(), boss: blankPressure() }]));
  const counterfactuals = {};
  const borderline = {};
  const pairings = {};
  const examples = {};

  for (let sample = 0; sample < samples; sample++) {
    const seed = startSeed + sample;
    const normalProfile = game.fresh(seed);
    const perfectProfile = game.fresh(seed);
    const outcomes = [];
    for (let trip = 0; trip < campaignLength; trip++) {
      let tripGold = 0;
      const regular = playNormal(normalProfile, game.start(normalProfile), {
        recordEvents: (trip === 0 && sample < 200) || (Boolean(laterPressure[trip + 1]) && sample < 100),
        afterFight(_run, result) {
          if (!result.events.length) return;
          if (trip !== 0) {
            const pressure = laterPressure[trip + 1];
            recordPressure(result.site === game.boss ? pressure.boss : pressure.ordinary, result);
            return;
          }
          if (result.site === game.boss) {
            recordPressure(boss, result);
          } else {
            recordPressure(ordinary, result);
            ordinaryBySite[result.site] ??= blankPressure();
            recordPressure(ordinaryBySite[result.site], result);
            const matchup = `${result.site}/${result.variant}`;
            ordinaryByVariant[matchup] ??= blankPressure();
            recordPressure(ordinaryByVariant[matchup], result);
          }
        },
        afterOffer(run, offered, beforeDry, beforeCooldown) {
          tripGold += recordOffer(realOffers, offered, beforeDry, beforeCooldown, normalProfile);
          if (trip >= 1) recordActualOffer(normalProfile, run, offered, pairings);
        },
      });
      assert(tripGold <= 2);
      realOffers.tripsWithGold[tripGold]++;
      const optimal = playPerfect(perfectProfile, game.start(perfectProfile), trip ? undefined : leaf => {
        first.leaves++;
        first.longestFight = Math.max(first.longestFight, leaf.result.rounds);
        first.wins += Number(leaf.result.won);
        if (leaf.result.site === game.boss) {
          first.bossWipes += Number(leaf.result.reason === 'defeat' && leaf.result.final.slice(0, -1).every(ally => ally.hp === 0));
          first.minBossHpLeft = Math.min(first.minBossHpLeft, leaf.result.final.at(-1).hp);
        }
      });
      if (trip >= 1 && regular.result.site === game.boss) {
        // Keep the real route, boss roll and other three boons fixed in each paired comparison.
        const replaceAt = (seed + trip) % regular.buffs.length;
        const otherBoons = regular.buffs.filter((_id, index) => index !== replaceAt);
        counterfactual(normalProfile, regular, otherBoons, counterfactuals, borderline);
      }
      const normalReward = finish(normalProfile, regular);
      const perfectReward = finish(perfectProfile, optimal);
      goldByTrip[trip][tripGold].trips++;
      goldByTrip[trip][tripGold].wins += Number(normalReward.won);
      recordRun(normal[trip], normalProfile, regular, normalReward);
      recordRun(perfect[trip], perfectProfile, optimal, perfectReward);
      outcomes.push({ win: normalReward.won, optimal: perfectReward.won, boons: regular.buffs, stage: regular.result.site });
      const changes = prepare(normalProfile);
      recordEconomy(economy[trip], normalProfile, changes);
      prepare(perfectProfile);
    }
    const firstWin = outcomes.findIndex(result => result.win) + 1;
    if (firstWin >= 3 && outcomes[0].stage === game.boss && !examples[firstWin]) {
      examples[firstWin] = { seed, outcomes };
    }
  }

  return {
    normal: summarizeCampaign(normal, samples),
    perfect: summarizeCampaign(perfect, samples),
    economy: summarizeEconomy(economy, samples),
    first,
    firstTripPressure: {
      ordinary: summarizePressure(ordinary), boss: summarizePressure(boss),
      sites: Object.fromEntries(Object.entries(ordinaryBySite).map(([id, pressure]) => [id, summarizePressure(pressure)])),
      variants: Object.fromEntries(Object.entries(ordinaryByVariant).map(([id, pressure]) => [id, summarizePressure(pressure)])),
    },
    laterTripPressure: Object.fromEntries(Object.entries(laterPressure).map(([trip, { ordinary, boss }]) => [trip, {
      ordinary: summarizePressure(ordinary), boss: summarizePressure(boss),
    }])),
    gold: { ...realOffers, offerRate: ratio(realOffers.hits, realOffers.offers), naturalRate: ratio(realOffers.hits - realOffers.guarantees, realOffers.naturalEligible),
      byTrip: goldByTrip.map((buckets, index) => ({
        trip: index + 1, byNumberFound: buckets.map(({ trips, wins }) => ({ trips, wins, winRate: ratio(wins, trips) })),
      })),
    },
    comparedBoons: summarizeCounterfactual(counterfactuals),
    borderlineBoons: summarizeCounterfactual(borderline),
    actualOffers: Object.fromEntries(Object.entries(pairings).map(([pair, { offers, leftWins, rightWins, leftExtraDamage, exclusiveWins }]) => [pair, {
      offers, leftWinLift: ratio(leftWins - rightWins, offers), leftExtraBossDamage: ratio(leftExtraDamage, offers), exclusiveWins,
    }])),
    examples,
  };
}

function playPolicyCampaigns(samples, startSeed = 1) {
  const policies = Object.entries(economyPolicies).filter(([name]) => name !== 'balanced');
  return Object.fromEntries(policies.map(([name, policy]) => {
    const records = Array.from({ length: campaignLength }, emptyRecord);
    const economy = Array.from({ length: campaignLength }, emptyEconomy);
    for (let sample = 0; sample < samples; sample++) {
      const profile = game.fresh(startSeed + sample);
      for (const [index, record] of records.entries()) {
        const run = playNormal(profile, game.start(profile));
        const reward = finish(profile, run);
        recordRun(record, profile, run, reward);
        const changes = prepare(profile, policy);
        recordEconomy(economy[index], profile, changes);
      }
    }
    return [name, { campaign: summarizeCampaign(records, samples), economy: summarizeEconomy(economy, samples) }];
  }));
}

function verify(results) {
  assert.equal(results.first.wins, 0);
  assert(results.first.leaves > 0);
  assert.equal(results.first.bossWipes, results.first.leaves);
  assert(results.first.longestFight > 7);
  assert.equal(results.normal[0].bossReached, 1);
  assert(results.firstTripPressure.ordinary.avgLowestTeamLife < 0.8);
  assert(results.firstTripPressure.ordinary.anyDownRate >= 0.03);
  assert(Object.values(results.firstTripPressure.ordinary.singleHitShares).every(share => share > 0.15));
  assert(Object.values(results.firstTripPressure.boss.singleHitShares).every(share => share > 0.15));
  assert.equal(Object.keys(results.firstTripPressure.sites).length, 8);
  assert.equal(Object.keys(results.firstTripPressure.variants).length, 24);
  assert(results.perfect[2].winRate >= 0.03);
  assert(results.perfect[3].cumulative >= 0.5);
  assert(results.normal[5].cumulative >= 0.85 && results.normal[5].cumulative <= 0.96);
  assert(results.economy[0].avgGuaranteed >= 1);
  assert(results.economy[0].guaranteedUnlockRate >= 0.98);
  assert(results.economy[0].avgUsedNew.heroes + results.economy[0].avgUsedNew.weapons + results.economy[0].avgUsedNew.armor >= 1);
  assert(results.economy[0].avgPowerAfter > results.normal[0].avgPower);
  assert(results.economy.slice(1).every(entry => entry.avgRefund > 0 && entry.avgUnusedTickets === 0));
  assert(results.economy.every(entry => Math.abs(entry.naturalRareRate - 0.05) < 0.02));
  const regularLift = normalBoons.map(id => results.comparedBoons[id].winLift);
  const goldLift = goldBoons.map(id => results.comparedBoons[id].winLift);
  assert(Math.min(...regularLift) >= 0.04);
  assert(Math.max(...regularLift) - Math.min(...regularLift) <= 0.05);
  for (const [index, left] of normalBoons.entries()) {
    for (const right of normalBoons.slice(index + 1)) {
      const match = results.actualOffers[[left, right].sort().join(' vs ')];
      assert(match.offers > 0 && Math.abs(match.leftWinLift) <= 0.05);
    }
  }
  assert(Math.min(...goldLift) >= 1.65 * Math.max(...regularLift));
  assert(results.gold.hits > 0 && results.gold.guarantees > 0);
  assert(results.gold.longestDry <= boonRules.maxDry);
  assert(Math.abs(results.gold.naturalRate - boonRules.chance) < 0.02);
}

if (require.main === module) {
  const samples = Number(process.argv[2]) || 500;
  const sanity = mechanics(samples);
  const results = playCampaigns(samples);
  const policies = playPolicyCampaigns(samples);
  if (!process.argv.includes('--quiet')) console.log(JSON.stringify({ samples, mechanics: sanity, ...results, policies }, null, 2));
  if (process.argv.includes('--verify')) {
    assert.deepEqual(sanity.payoutByDepth.map(reward => reward.gold), [118, 152, 186, 220, 254, 0]);
    assert.deepEqual(sanity.payoutByDepth.map(reward => reward.tickets), [10, 12, 14, 16, 18, 0]);
    assert.deepEqual(policies.single.campaign, results.normal);
    assert.deepEqual(policies.single.economy, results.economy);
    verify(results);
  }
}

module.exports = { chooseBoon, playNormal, playPerfect, prepare, playCampaigns, playPolicyCampaigns, mechanics, verify };
