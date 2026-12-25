// node --test invitation/story.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readFileSync } = require('node:fs');
const balanceSource = readFileSync(require.resolve('../src/balance.js'), 'utf8');
const source = readFileSync(require.resolve('../src/story.js'), 'utf8');
const clone = (x) => JSON.parse(JSON.stringify(x));

function load(dice = []) {
  const window = {};
  const math = Object.create(Math);
  math.random = () => {
    assert.ok(dice.length, '多掷了一次骰');
    return (dice.shift() - 1) / 16;
  };
  vm.runInNewContext(balanceSource, { window, Math: math });
  vm.runInNewContext(source, { window, Math: math });
  assert.deepEqual(
    Object.keys(window.Story).sort(),
    [
      'checkpoint',
      'chenRule',
      'choose',
      'chooseCheckpoint',
      'chooseFanCheckpoint',
      'fanCheckpoint',
      'finish',
      'init',
      'markPactSeen',
      'markProgress',
      'next',
      'objective',
      'pactDefs',
      'pactText',
    ].sort(),
  );
  return window.Story;
}

function fresh(api) {
  return {
    day: 1,
    hall: '港湾',
    regular: 0,
    port: 0,
    energy: 10,
    chips: 120,
    skills: { 稳手: 0, 交涉: 0, 识局: 0 },
    affinity: {},
    story: api.init(),
  };
}

// 有意在每次操作间读档，检查重复渲染和过期按钮都没有副作用。
function read(api, s) {
  const save = clone(s);
  const e = api.next(s);
  assert.deepEqual(clone(e), clone(api.next(save)));
  assert.ok(api.objective(s));
  assert.deepEqual(clone(s), save);
  if (e) {
    assert.ok(e.title && e.person && e.body && !e.body.includes('undefined'));
    assert.ok(e.body.length <= 125, `${e.title} 过长`);
  }
  return e;
}

function select(api, s, id) {
  const e = read(api, s);
  assert.equal(e?.type, 'talk', s.story.node);
  id ??= e.choices[0].id;
  assert.ok(
    e.choices.some((c) => c.id === id),
    `缺少 ${id}`,
  );
  assert.equal(api.choose(s, id), true);
  const save = clone(s);
  assert.equal(api.choose(s, id), false);
  assert.deepEqual(clone(s), save);
  Object.assign(s, save);
}

function until(api, s, node) {
  for (let i = 0; i < 40 && s.story.node !== node; i++) select(api, s);
  assert.equal(s.story.node, node);
}

function finish(api, s, kind, games, results) {
  const e = read(api, s);
  assert.equal(e?.kind, kind);
  if (kind === 'first') {
    s.regular++;
    s.port++;
  }
  s.energy -= kind === 'first' ? 1 : 2;
  const before = clone(s);
  assert.equal(api.finish(s, kind, games, results.slice(1)), false);
  assert.deepEqual(clone(s), before);
  assert.equal(api.finish(s, kind, games, results), true);
  assert.equal(api.finish(s, kind, games, results), false);
  for (const key of ['regular', 'port', 'energy', 'chips', 'day', 'hall'])
    assert.equal(s[key], before[key]);
  Object.assign(s, clone(s));
}

test('港湾 1、3、5 手、第三天起且晚于初见日；7 手复盘和节目单、9 手留空、10 手领牌', () => {
  const api = load(),
    s = fresh(api);
  assert.equal(read(api, s), null);
  s.regular = s.port = 1;
  assert.doesNotMatch(read(api, s).body, /代签|替你|留座|答应/);
  finish(api, s, 'first', ['tx'], [-5]);
  assert.doesNotMatch(read(api, s).body, /替你|代签|留座|答应/);
  select(api, s);
  assert.deepEqual(s.story.items, []);
  assert.equal(read(api, s), null);
  s.regular = s.port = 3;
  until(api, s, 'closing');
  assert.deepEqual(s.story.items, ['白色练习筹码']);
  assert.equal(read(api, s), null);
  s.regular = s.port = 5;
  assert.equal(read(api, s), null);
  assert.match(api.objective(s), /邱工/);
  assert.equal(s.story.known, false);
  s.day++;
  assert.equal(read(api, s), null);
  assert.equal(api.choose(s, 'closing.go'), false);
  s.day++;
  assert.match(read(api, s).body, /天幕牌厅/);
  until(api, s, 'practice');
  assert.equal(s.story.known, true);
  assert.equal(s.affinity.陈遇, 30);
  assert.equal(s.affinity.阿绮, 25);
  finish(api, s, 'practice', ['bj', 'tx'], [-5, -5]);
  assert.equal(s.affinity.陈遇, 50);
  assert.ok(s.story.practiced);
  until(api, s, 'program');
  assert.ok(s.story.items.includes('缺角点片'));
  s.regular = 40; // 其他厅的手数不抵港湾进度。
  for (s.port = 5; s.port < 7; s.port++) {
    assert.equal(read(api, s), null);
    assert.match(api.objective(s), /陆小满.*[56]\/7/);
    assert.equal(api.choose(s, 'program.try'), false);
  }
  s.story.replyDay = s.day;
  select(api, s, 'reply.go');
  assert.equal(s.story.node, 'program');
  select(api, s, 'midbeat.go');
  assert.equal(s.story.node, 'program');
  assert.equal(read(api, s).person, '陆小满');
  select(api, s, 'program.tell');
  for (s.port = 7; s.port < 9; s.port++) {
    assert.equal(read(api, s), null);
    assert.match(api.objective(s), /陈遇.*[78]\/9/);
    assert.equal(api.choose(s, 'blank.go'), false);
  }
  assert.equal(read(api, s).person, '陈遇');
  select(api, s, 'blank.go');
  assert.equal(read(api, s), null);
  assert.match(api.objective(s), /阿绮/);
  assert.doesNotMatch(api.objective(s), /天幕|座牌|10/);
  assert.equal(api.choose(s, 'ticket.go'), false);
  assert.equal(s.story.unlocked, false);
  s.port = 10;
  select(api, s, 'ticket.go');
  assert.ok(s.story.unlocked);
  assert.equal(read(api, s), null);
  assert.equal(fresh(api).story.items.length, 0);
});

function late(api) {
  const s = fresh(api);
  s.regular = s.port = 10;
  s.day = 6;
  finish(api, s, 'first', ['bac'], [0]);
  until(api, s, 'closing');
  assert.equal(read(api, s), null);
  s.day++;
  until(api, s, 'roster');
  return s;
}

test('交涉按 DC10 和训练结算，失败只插入一次回信，优势取高；好感记选择不记骰面', () => {
  const api = load([7, 1, 8]);
  for (const advantage of [false, true]) {
    const s = late(api);
    s.skills.交涉 = 2;
    select(api, s, 'roster.wait');
    if (advantage) select(api, s, 'shifts.ask');
    assert.match(read(api, s).body, advantage ? /80.86%/ : /56.25%/);
    select(api, s, advantage ? 'confirm.roll' : 'shifts.roll');
    assert.equal(s.story.check.passed, advantage);
    assert.equal(s.story.check.total, advantage ? 10 : 9);
    until(api, s, 'practice');
    assert.equal(read(api, s).kind, 'practice');
    s.day++;
    if (!advantage) select(api, s, 'reply.go');
    assert.equal(read(api, s).kind, 'practice');
    assert.equal(s.affinity.陈遇, 25);
    assert.equal(s.affinity.阿绮, 30);
  }
});

test('所有关键分支、读档和结局；实分只看每手正负，节目分不改结果', () => {
  const api = load();
  for (const [point, results, player, chen, reply] of [
    ['收回', [1, -9, 1], 2, 1, /重新认识/],
    ['自己', [-1, 9, -1], 1, 2, /再试试/],
    ['陈遇', [1, 0, -9], 1, 1, /谁再来写/],
  ]) {
    const s = late(api);
    select(api, s, 'roster.replace');
    assert.equal(s.affinity.陈遇, 7);
    assert.equal(s.affinity.阿绮, 7);
    until(api, s, 'practice');
    finish(api, s, 'practice', ['tx', 'bj'], [0, 0]);
    until(api, s, 'sky');
    assert.equal(read(api, s), null);
    s.hall = '天幕';
    select(api, s, 'sky.later');
    assert.equal(read(api, s), null);
    s.regular++;
    const note = point !== '收回';
    select(api, s, note ? 'sky.note' : 'sky.sit');
    until(api, s, 'alone');
    if (note) select(api, s, 'alone.ask');
    else assert.equal(api.choose(s, 'alone.ask'), false);
    until(api, s, 'phone');
    assert.match(read(api, s).body, /范叔.*病逝/);
    select(api, s, note ? 'phone.outside' : 'phone.call');
    until(api, s, 'eighteen');
    assert.match(read(api, s).body, /18.*19.*平/);
    select(api, s);
    assert.match(read(api, s).body, /戴诚.*去世/);
    until(api, s, 'final');
    s.hall = '港湾';
    assert.equal(read(api, s), null);
    s.hall = '天幕';
    s.story.showPoint = point;
    finish(api, s, 'final', ['bac', 'tx', 'bj'], results);
    const body = read(api, s).body;
    assert.match(body, reply);
    assert.match(body, /赴约成功/);
    assert.equal(s.story.score.outcome, player > chen ? '你赢' : player < chen ? '陈遇赢' : '和局');
    assert.match(body, new RegExp(`你 ${player} : ${chen} 陈遇`));
    assert.ok(body.includes(point === '收回' ? '已收回' : point === '自己' ? '你 +1' : '陈遇 +1'));
    until(api, s, 'rematch');
    select(api, s, note ? 'rematch.light' : 'rematch.window');
    until(api, s, 'end');
    assert.ok(s.story.ended && s.story.unlocked);
    assert.equal(read(api, s), null);
    assert.ok(api.objective(s).includes(note ? '天幕' : '港湾'));
    assert.deepEqual(s.story.items, [
      '白色练习筹码',
      '缺角点片',
      '双面座牌',
      ...(note ? ['折角手记'] : []),
      '约战座牌',
    ]);
  }
});

// 对每条出边至少走一次，合流后只重复走会改变选项的「有无手记」分支。
test('对话图逐选项遍历：每条路径有出口且没有失效选项', () => {
  const api = load(Array(20).fill(13));
  const start = fresh(api);
  start.regular = start.port = 10;
  const queue = [start],
    seen = new Set(),
    options = new Set();
  while (queue.length) {
    const s = queue.shift();
    const t = s.story;
    if (t.ended) {
      assert.equal(read(api, s), null);
      continue;
    }
    const key = t.node + ':' + t.items.includes('折角手记');
    if (seen.has(key)) continue;
    seen.add(key);
    if (t.node === 'closing') s.day = 3;
    if (t.unlocked) s.hall = '天幕';
    const event = read(api, s);
    assert.ok(event, key);
    if (event.type === 'match') {
      const count = { first: 1, practice: 2, final: 3 }[event.kind];
      finish(api, s, event.kind, ['bj', 'bac', 'tx'].slice(0, count), Array(count).fill(0));
      queue.push(s);
    } else {
      assert.ok(event.choices.length);
      assert.equal(event.choices.length, new Set(event.choices.map((c) => c.id)).size);
      for (const { id, label } of event.choices) {
        assert.ok(id && label);
        options.add(id);
        const copy = clone(s);
        select(api, copy, id);
        queue.push(copy);
      }
    }
  }
  for (const id of [
    'fog.play',
    'river.call',
    'river.fold',
    'fanHand.allow',
    'fanHand.refuse',
    'program.tell',
    'alone.ask',
    'phone.call',
    'phone.outside',
    'pact.announce',
    'pact.verify',
    'pact.consent',
    'rematch.window',
    'rematch.light',
    'window.go',
  ])
    assert.ok(options.has(id), id);
});

test('三种开场牌型都强制经过一次可操作核对，并把约桌习惯写进存档', () => {
  const api = load();
  for (const game of ['bj', 'bac', 'tx']) {
    const s = fresh(api);
    s.story.unlocked = true;
    s.story.node = 'final';
    s.hall = '天幕';
    const others = ['bj', 'bac', 'tx'].filter((g) => g !== game);
    const match = { kind: 'final', npc: '陈遇', games: [game, ...others], results: [1] };
    const cp = api.checkpoint(s, match);
    assert.ok(cp, game);
    assert.equal(cp.person, '陈遇');
    assert.match(cp.title, /第二手前/);
    assert.equal(cp.choices.length, 3);
    assert.deepEqual(
      Array.from(cp.choices, (x) => x.id),
      ['announce', 'verify', 'consent'],
    );
    assert.equal(api.chooseCheckpoint(s, match, 'verify'), true);
    assert.equal(api.chooseCheckpoint(s, match, 'announce'), false, '同一约战不能反复改规矩');
    assert.equal(s.story.finalAudit.game, game);
    assert.equal(s.story.tablePact.id, 'verify');
    assert.match(api.pactText(s), /收牌前核对/);
    const saved = clone(s);
    assert.deepEqual(clone(saved.story.tablePact), clone(s.story.tablePact));
    assert.equal(api.checkpoint(saved, match), null);
  }
});

test('三种约桌习惯在陈遇复战中产生不同的实际规则接口，旧档兼容', () => {
  const api = load();
  const base = fresh(api);
  delete base.story.finalAudit;
  delete base.story.tablePact;
  delete base.story.pactSeen;
  const snapshot = clone(base);
  assert.equal(api.pactText(base), '');
  assert.equal(api.chenRule(base, { kind: 'rematch', npc: '陈遇' }, 0), null);
  assert.deepEqual(clone(base), snapshot);
  for (const [id, field] of [
    ['announce', 'forceOpen'],
    ['verify', 'refreshCall'],
    ['consent', 'suppressNpcMove'],
  ]) {
    const s = fresh(api);
    s.story.tablePact = {
      id,
      name: api.pactDefs[id].name,
      text: api.pactDefs[id].short,
      effect: api.pactDefs[id].effect,
      setDay: 3,
    };
    const rule = api.chenRule(s, { kind: 'rematch', npc: '陈遇' }, 0);
    assert.ok(rule && rule[field] === true, id);
    assert.match(rule.note, /约桌习惯/);
    assert.equal(api.chenRule(s, { kind: 'character', npc: '陈遇' }, 0), null);
    assert.equal(api.chenRule(s, { kind: 'rematch', npc: '邱工' }, 0), null);
  }
});

test('赢输和都能完成赴约，且已定规矩会进入记分、结尾目标和后续对白', () => {
  const api = load();
  for (const results of [
    [1, 1, -1],
    [-1, -1, 1],
    [1, 0, -1],
  ]) {
    const s = fresh(api);
    s.story.unlocked = true;
    s.story.node = 'final';
    s.hall = '天幕';
    const match = { kind: 'final', npc: '陈遇', games: ['tx', 'bj', 'bac'], results: [results[0]] };
    assert.equal(api.chooseCheckpoint(s, match, 'announce'), true);
    assert.equal(api.finish(s, 'final', ['tx', 'bj', 'bac'], results), true);
    assert.equal(s.story.node, 'score');
    const score = api.next(s);
    assert.match(score.body, /约桌规矩已记下：改动先说/);
    assert.match(score.body, /实分/);
    api.choose(s, score.choices[0].id);
    const nextGuest = api.next(s);
    assert.match(nextGuest.body, /改动先说/);
    while (s.story.node !== 'rematch') {
      const e = api.next(s);
      assert.ok(e);
      api.choose(s, e.choices[0].id);
    }
    api.choose(s, api.next(s).choices[0].id);
    while (s.story.node !== 'end') {
      if (!api.next(s)) {
        s.hall = '港湾';
        continue;
      }
      const e = api.next(s);
      api.choose(s, e.choices[0].id);
    }
    assert.ok(s.story.ended);
    assert.match(api.objective(s), /改动先说/);
  }
});

for (const [id, result, memory] of [
  ['allow', /十九对十九，平了/, /点了头.*十八改成十九/],
  ['refuse', /十八就是十八。你赢了/, /摇了头.*十八原样留在纸上/],
]) {
  test('范叔免费短场景：' + id + '，读档后保留点数与天幕回忆', () => {
    const api = load(),
      s = fresh(api);
    Object.assign(s, {
      chips: 0,
      energy: 0,
      port: 10,
      regular: 10,
      today: 3,
      history: [],
      match: null,
    });
    s.day = 3;
    s.story.node = 'fan';
    s.story.practiceGames = ['tx', 'bj'];
    const { story, ...outside } = clone(s);
    assert.match(read(api, s).body, /德州换到21 点/);
    select(api, s, 'fan.go');
    const e = read(api, s);
    assert.match(e.body, /19.*10.*8/);
    assert.deepEqual(clone(e.choices.map((c) => c.id)), ['fanHand.allow', 'fanHand.refuse']);
    assert.equal(api.choose(s, 'fanHand.verify'), false);
    assert.equal(api.finish(s, 'fan', ['bj'], [1]), false);
    select(api, s, 'fanHand.' + id);
    assert.equal(s.story.fanConsent, id);
    assert.equal(s.story.fanResult, null);
    assert.match(read(api, s).body, result);
    select(api, s, 'chip.go');
    assert.deepEqual(s.story.items, ['缺角点片']);
    assert.deepEqual(Object.keys(s.story), Object.keys(story));
    assert.deepEqual({ ...s, story: undefined }, { ...outside, story: undefined });
    select(api, s, 'program.try');
    select(api, s, 'blank.go');
    select(api, s, 'ticket.go');
    assert.equal(s.story.midbeatSeen, false, '已满十手不补等待或复盘');
    s.hall = '天幕';
    until(api, s, 'ready');
    assert.match(read(api, s).body, memory);
    select(api, s, 'ready.go');
    assert.equal(read(api, s).kind, 'final');
  });
}

test('旧档缺少范叔字段：可收点片、领座牌，不编造玩家的回答', () => {
  const api = load(),
    s = fresh(api);
  for (const key of ['fanConsent', 'fanResult', 'progressMarks', 'midbeatSeen'])
    delete s.story[key];
  s.day = 3;
  s.story.node = 'chip';
  s.port = s.regular = 10;
  assert.match(read(api, s).body, /等对面点了头/);
  until(api, s, 'sky');
  assert.deepEqual(s.story.items, ['缺角点片', '双面座牌']);
  s.hall = '天幕';
  until(api, s, 'ready');
  assert.match(read(api, s).body, /我还当他逗我呢/);
});

test('旧档已经入座范叔短局：保留三种回应和真实输赢，不套用固定点数', () => {
  const api = load();
  for (const [choice, result, text] of [
    ['allow', 1, /你赢了这手/],
    ['refuse', -1, /范叔赢了这手/],
    ['verify', 0, /这手打和/],
  ]) {
    const s = fresh(api);
    s.story.node = 'fan';
    s.match = { kind: 'fan', npc: '范叔', games: ['tx'], results: [] };
    assert.equal(read(api, s).kind, 'fan');
    assert.equal(api.fanCheckpoint(s, s.match).choices.length, 3);
    assert.equal(api.chooseFanCheckpoint(s, s.match, choice), true);
    assert.equal(api.chooseFanCheckpoint(s, s.match, choice), false);
    assert.equal(s.story.fanConsent, choice);
    Object.assign(s, clone(s));
    assert.equal(api.finish(s, 'fan', ['tx'], [result]), true);
    assert.equal(api.finish(s, 'fan', ['tx'], [result]), false);
    s.match = null;
    assert.deepEqual(clone(s.story.fanResult), { game: 'tx', delta: result, consent: choice });
    assert.equal(s.story.node, 'chip');
    assert.equal(read(api, s), null);
    s.day = 3;
    assert.match(read(api, s).body, text);
    s.hall = '天幕';
    s.story.unlocked = true;
    s.story.node = 'ready';
    assert.doesNotMatch(read(api, s).body, /十八改成十九|十八原样/);
  }
});

test('旧档已到 ticket：七手复盘不回退，过期复盘按钮不能代领座牌', () => {
  const api = load(),
    s = fresh(api);
  s.day = 3;
  s.story.node = 'ticket';
  s.port = s.regular = 7;
  api.markProgress(s, '第一次识破手法');
  assert.match(read(api, s).body, /第一次识破手法/);
  select(api, s, 'midbeat.go');
  assert.equal(s.story.midbeatSeen, true);
  assert.equal(s.story.node, 'ticket');
  s.port = s.regular = 9;
  assert.equal(read(api, s), null);
  s.port = s.regular = 10;
  assert.equal(api.choose(s, 'midbeat.go'), false);
  assert.equal(s.story.unlocked, false);
  select(api, s, 'ticket.go');
  assert.ok(s.story.unlocked);
});
