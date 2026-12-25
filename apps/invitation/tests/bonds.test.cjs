// node --test invitation/bonds.test.cjs
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const window = {};
vm.runInNewContext(readFileSync(require.resolve('../src/bonds.js'), 'utf8'), { window });
const B = window.Bonds;
const names = ['陈遇', '邱工', '陆小满', '许算盘', '阿绮', '叶岚', '季禾', '梁祺', '程夏', '周岑'];
const fresh = () => ({
  day: 1,
  energy: 10,
  regular: 0,
  hall: '港湾',
  visitor: '',
  met: [],
  skills: { 稳手: 0, 交涉: 0, 识局: 0 },
  affinity: {},
  story: { items: [], unlocked: false, ended: false },
  bonds: B.init(),
});

function read(s) {
  const before = JSON.stringify(s);
  const html = B.render(s);
  assert.equal(JSON.stringify(s), before);
  assert.equal(B.render(JSON.parse(before)), html);
  assert.doesNotMatch(html, /undefined|NaN|\[object Object\]/);
  return html;
}
function act(s, key, name = s.bonds.focus) {
  const id = `${key}:${name}`;
  const buttons = [...read(s).matchAll(/<button [^>]*data-bond="([^"]+)"[^>]*>/g)];
  assert.ok(
    buttons.some((m) => m[1] === id && !m[0].includes('disabled')),
    `没有可用的 ${id}：${buttons.map((m) => m[1])}`,
  );
  const result = B.click(s, id);
  Object.assign(s, JSON.parse(JSON.stringify(s)));
  return result;
}
function denied(s, id) {
  const before = JSON.stringify(s);
  assert.equal(typeof B.click(s, id), 'string');
  assert.equal(JSON.stringify(s), before, id);
}
function job(s) {
  const n = s.bonds.focus,
    energy = s.energy,
    before = s.affinity[n] || 0;
  act(s, 'job');
  denied(s, 'job:' + n);
  denied(s, 'drill0:' + n);
  for (const step of [1, 2]) {
    const key = `step${step}.`;
    // 每手两种操作都走，错的一条应留在原地，不二次扣费。
    const tries = [0, 1].map((i) => {
      const trial = JSON.parse(JSON.stringify(s));
      const msg = act(trial, key + i);
      assert.ok(msg && !msg.includes('undefined'));
      return trial;
    });
    const stays = tries.filter((t) => t.bonds.people[n].step === step);
    assert.equal(stays.length, 1);
    assert.deepEqual(stays[0], s);
    Object.assign(
      s,
      tries.find((t) => t !== stays[0]),
    );
    denied(s, key + '0:' + n);
  }
  assert.equal(s.energy, energy - 2);
  assert.equal(s.affinity[n], before + 20);
}
function drill(s, index) {
  const n = s.bonds.focus,
    energy = s.energy,
    before = s.affinity[n];
  const req = act(s, `drill${index}`);
  assert.equal(req.npc, n);
  assert.ok(['bj', 'bac', 'tx'].includes(req.game));
  assert.equal(s.energy, energy);
  denied(s, `drill${index}:${n}`);
  B.finish(s, '旁人');
  assert.equal(s.affinity[n], before);
  s.energy -= 2;
  B.finish(s, n);
  B.finish(s, n);
  assert.equal(s.affinity[n], Math.min(100, before + (index ? 10 : 5)));
  assert.equal(s.energy, energy - 2);
  assert.equal(s.regular, 0);
  assert.doesNotMatch(read(s), /data-bond="drill/);
}

test('初见不泄露身份；进度只展示本人档位，30 项均为待选 A 案', () => {
  const s = fresh();
  s.met = ['陈遇', '邱工'];
  s.visitor = '叶岚';
  s.story.items.push('白色练习筹码');
  s.regular = 30;
  assert.doesNotMatch(read(s), /陈遇|叶岚|阿绮|陆小满|十八|点片给你|灯牌/);
  denied(s, 'open:陈遇');
  assert.match(read(s), /20 ／ 40 ／ 100/);
  s.met = names;
  s.story.unlocked = true;
  const html = read(s);
  const ids = [...html.matchAll(/(\d\d-\d+A) · [^<]+? · 待选/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, 30);
  assert.ok(ids.includes('07-75A') && !ids.includes('04-100A'));
  assert.doesNotMatch(html, /戴诚|病逝|约战座牌|复战|他不是路过/);
});

test('十人 × 三种回应 × 两种顺序；无重复结算、补救后均能满好感', () => {
  for (const n of names)
    for (const i of [0, 1, 2])
      for (const jobFirst of [false, true]) {
        const s = fresh();
        s.met = [n];
        s.visitor = n;
        s.story.unlocked = true;
        if (n === '周岑' || n === '陆小满') s.hall = '天幕';
        act(s, 'open', n);
        denied(s, 'drill0:' + n);
        act(s, 'intro');
        denied(s, 'intro:' + n);
        denied(s, 'drill1:' + n);
        assert.equal(s.affinity[n], 15);
        if (jobFirst) job(s);
        act(s, 'choice');
        act(s, 'later');
        act(s, 'choice');
        act(s, 'pick' + i);
        denied(s, 'pick0:' + n);
        if (!jobFirst) job(s);
        assert.equal(s.affinity[n], [50, 45, 27][i]);
        denied(s, 'end:' + n);
        denied(s, 'confess:' + n);
        drill(s, 2);
        s.day++;
        if (i === 2) {
          denied(s, 'repair:' + n);
          act(s, 'confess');
          assert.equal(s.affinity[n], 37);
          act(s, 'repair');
          denied(s, 'repair:' + n);
        }
        drill(s, 0);
        s.story.ended = true;
        if (n === '陆小满') {
          assert.deepEqual(s.story.items, ['折角手记']);
          s.hall = '港湾';
        }
        s.day++;
        act(s, 'end');
        denied(s, 'end:' + n);
        drill(s, 1);
        s.day++;
        drill(s, 3);
        assert.equal(s.affinity[n], 100);
        s.day++;
        assert.match(read(s), /来往 4\/4 幕 · 约练 4\/4 场/);
        assert.doesNotMatch(read(s), /data-bond="(intro|drill|job|choice|end|repair)/);
      }
});

test('来访轮换与次日预约独立；体力不足不接单，已付委托跨日续答', () => {
  const s = fresh();
  s.met = ['季禾'];
  s.visitor = '叶岚';
  act(s, 'open', '季禾');
  denied(s, 'intro:季禾');
  act(s, 'book');
  s.day++;
  act(s, 'book');
  act(s, 'intro');
  s.energy = 1;
  denied(s, 'job:季禾');
  denied(s, 'drill0:季禾');
  s.energy = 2;
  act(s, 'job');
  act(s, 'step1.0');
  s.day += 2;
  act(s, 'back');
  act(s, 'open', '季禾');
  act(s, 'step2.1');
  assert.equal(s.energy, 0);
  assert.equal(s.affinity.季禾, 35);
  assert.equal(s.visitor, '叶岚');
  denied(s, 'choice:季禾');
});

test('主线已入账的三人不重领；同一张班表只撤一次，折角手记不重复赠送', () => {
  const s = fresh();
  Object.assign(s.story, {
    node: 'seat',
    known: true,
    practiced: true,
    unlocked: true,
    roster: '代填',
    repaired: false,
    items: ['缺角点片', '折角手记'],
  });
  s.affinity = { 陈遇: 27, 阿绮: 7, 陆小满: 35 };
  act(s, 'open', '陈遇');
  assert.match(read(s), /来往 3\/4 幕/);
  for (const key of ['intro', 'job', 'choice', 'end']) denied(s, key + ':陈遇');
  act(s, 'confess');
  act(s, 'repair');
  act(s, 'back');
  act(s, 'open', '阿绮');
  denied(s, 'confess:阿绮');
  denied(s, 'repair:阿绮');
  assert.deepEqual(s.affinity, { 陈遇: 45, 阿绮: 25, 陆小满: 35 });
  act(s, 'back');
  act(s, 'open', '陆小满');
  act(s, 'intro');
  s.hall = '天幕';
  denied(s, 'job:陆小满');
  denied(s, 'choice:陆小满');
  assert.equal(s.affinity.陆小满, 50);
  assert.equal(s.energy, 10);
  s.story.ended = true;
  s.story.rematch = '天幕';
  act(s, 'back');
  act(s, 'open', '陈遇');
  s.hall = '港湾';
  denied(s, 'end:陈遇');
  s.hall = '天幕';
  act(s, 'end');
  assert.equal(s.affinity.陈遇, 65);
});
