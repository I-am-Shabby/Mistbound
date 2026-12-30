(function (w) {
  'use strict';
  const { Realms, RealmJobs, RealmStory, RealmCast, RealmGrowth } = window;
  const headline = { daily: '今晚', urgent: '急事', long: '长线', special: '奇遇', story: '邀约' };
  const reward = {
    ...Realms.kit,
    peek: '听两边补牌',
    die: '命运升一级',
    insight: '观察升一级',
    relic: '折过的生日牌',
  };
  const short = (j) => ['daily', 'urgent'].includes(j.type);
  const cost = (j) =>
    j.coins >= 15 || j.reward === 'relic' || j.reward === 'die' || j.reward === 'insight' ? 2 : 1;
  function subsidy(s) {
    const r = s.realm;
    if (s.match || r.scene || r.lesson || s.today < 2 || !r.level.pact || r.subsidy === s.day)
      return false;
    s.chips += 2 * r.level.pact;
    r.subsidy = s.day;
    return true;
  }
  function current(s, j) {
    const r = s.realm;
    if (j.goal === 'evidence') return Number(RealmStory.found(r, j.id));
    if (j.goal === 'level') return r.level.insight;
    if (j.goal === 'friends') return Object.values(s.affinity).filter((n) => n >= 10).length;
    return (short(j) ? r.daily : r.total)[j.goal];
  }
  function entry(r, j) {
    if (j.id === 'story01')
      return { local: 'evidence', min: 1, played: Number(RealmStory.found(r, j.id)) };
    const local = RealmStory.leads[j.id]?.[0] || 'hands';
    return { local, min: j.type === 'story' ? 1 : 0, played: r.below[local] };
  }
  function jobs(s) {
    const r = s.realm;
    if (!r.learned) return [];
    const of = (t) => RealmJobs.filter((j) => j.type === t);
    const pending = (j) => (short(j) ? r.claimed[j.id] !== s.day : !r.claimed[j.id]);
    const list = [],
      story = of('story').find(pending);
    if (story && (story.reward === 'relic' ? r.fog >= 3 && s.day >= 3 : Realms.isHell(s)))
      list.push(story);
    const pick = (type, i) => {
      const pool = of(type);
      return pool[(i + r.seed) % pool.length];
    };
    if (s.today >= 2 && ((r.seed + s.day) % 3 !== 0 || s.today >= 4))
      list.push(pick('urgent', s.day));
    for (let i = 0; i < 3; i++) list.push(pick('daily', 3 * s.day + i));
    for (const type of ['long', 'special'])
      list.push(
        ...of(type)
          .filter(pending)
          .slice(0, type === 'long' ? 4 : 2),
      );
    return list.filter(pending).map((j) => ({
      ...j,
      ...entry(r, j),
      progress: current(s, j),
      cost: cost(j),
      bonus: r.level[j.reward] === 3 ? 5 : 0,
    }));
  }
  function claim(s, id) {
    const r = s.realm,
      j = jobs(s).find((x) => x.id === id);
    if (
      !j ||
      s.match ||
      r.scene ||
      r.lesson ||
      j.progress < j.need ||
      j.played < j.min ||
      s.energy < j.cost
    )
      return false;
    s.energy -= j.cost;
    s.chips += j.coins;
    r.claimed[j.id] = s.day;
    if (RealmCast.events[j.npc] && j.npc !== '雾手') Realms.meet(r, j.npc);
    if (j.reward in r.bag) r.bag[j.reward]++;
    if (j.reward in r.level) {
      if (r.level[j.reward] < 3) r.level[j.reward]++;
      else s.chips += j.bonus;
    }
    if (j.reward === 'relic') Realms.scene(s, 'relic');
    if (j.id === 'story05') Realms.scene(s, 'truth');
    return j;
  }
  function buy(s, key) {
    const r = s.realm,
      L = r.level,
      lv = RealmGrowth.tracks.find((x) => x.key === key)?.levels[L[key]];
    if (!lv || s.match || r.scene || r.lesson || !r.learned || s.chips < lv.price + 5) return false;
    s.chips -= lv.price;
    L[key]++;
    if (key === 'trick') r.bag.redraw = Math.max(r.bag.redraw, L.trick);
    return true;
  }
  function recovery(s) {
    if (
      s.match ||
      s.realm.scene ||
      s.realm.lesson ||
      s.chips + s.reserve >= 5 ||
      s.econ.recoveryUsedDay === s.day
    )
      return false;
    s.econ.recoveryUsedDay = s.day;
    s.chips += 5;
    return true;
  }
  function chat(s, n, i) {
    const r = s.realm;
    if (
      r.lesson ||
      r.reply ||
      !r.seen.includes(n) ||
      r.talked[n] === s.day ||
      s.match ||
      r.scene ||
      s.energy < 1
    )
      return;
    const a = s.affinity[n] || 0,
      event = RealmCast.events[n]?.[a >= 20 ? 2 : a >= 10 ? 1 : 0];
    if (!event?.choices[i]) return;
    const result = RealmGrowth.roll(r.level.die, 9);
    r.talked[n] = s.day;
    s.energy--;
    result.gain = Math.min(result.gain, 100 - a);
    s.affinity[n] = a + result.gain;
    return (r.reply = { n, result, reply: event.choices[i].reply });
  }
  w.RealmEconomy = { cost, subsidy, jobs, claim, buy, chat, recovery, headline, reward };
})(window);
