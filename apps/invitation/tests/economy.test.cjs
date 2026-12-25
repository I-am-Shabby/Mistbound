'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function setup(...rolls) {
  const context = vm.createContext({
    Math: Object.assign(Object.create(Math), {
      random() {
        assert.ok(rolls.length, '意外的随机抽取');
        return rolls.shift();
      },
    }),
  });
  context.window = context;
  const load = (name) =>
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../src', name + '.js'), 'utf8'), context);
  load('balance');
  load('economy');
  const { Econ: api } = context;
  const s = {
    day: 1,
    hall: '港湾',
    regular: 0,
    today: 0,
    port: 0,
    chips: 60,
    reserve: 0,
    energy: 10,
    met: [],
    specials: [],
    visits: [],
    visitor: '叶岚',
    skills: { 稳手: 0, 交涉: 0, 识局: 0 },
    story: { items: [], unlocked: false, ended: false },
    econ: api.init(),
  };
  const click = (...ids) => ids.forEach((id) => assert.equal(typeof api.click(s, id), 'string'));
  function next() {
    s.day++;
    s.energy = 10;
    s.today = 0;
    api.day(s);
  }
  return { s, api, click, next, context, load };
}

test('留存计入本金；回本免费、分步存档，只有正式手可再挂牌', () => {
  const { s, api, click, next } = setup();
  s.chips = 5;
  s.energy = 0;
  click('chips:5', 'rescue');
  assert.equal(s.econ.active, null);
  api.after(s, 0, false);
  assert.equal(s.econ.recovery, false);
  click('refill');
  assert.equal(s.chips, 5);
  s.chips = 0;
  api.after(s, -5, false);
  click('rescue', 'do:1:0:0');
  assert.equal(s.econ.active.step, 0);
  click('do:1:0:1');
  s.econ = JSON.parse(JSON.stringify(s.econ));
  click('do:1:1:0', 'do:1:1:0', 'rescue');
  assert.equal(s.chips, 5);
  assert.equal(s.energy, 0);
  click('chips:5', 'reserve:1');
  next();
  assert.equal(s.econ.recovery, false);
  click('reserve:4');
  s.chips -= 3;
  api.after(s, -3, true);
  assert.equal(s.econ.recovery, true);
});

test('每日跨厅限一单，未完练习跨日，预约在换班后兑现', () => {
  const { s, api, click, next } = setup(0.8);
  const html = api.render(s, 'jobs');
  assert.match(html, /换桌预约签/);
  click('daily:1:2');
  assert.equal(s.energy, 10);
  s.today = 4;
  s.energy = 1;
  click('daily:1:2');
  assert.equal(s.econ.active, null);
  s.energy = 6;
  click('daily:1:2', 'daily:1:1');
  s.hall = '天幕';
  click('do:1:0:1', 'do:1:1:0', 'daily:1:0');
  assert.deepEqual([s.energy, s.chips, s.econ.tickets], [4, 63, 1]);
  click('book:叶岚');
  s.visitor = '周岑';
  s.regular = 6;
  api.after(s, 0, true);
  assert.equal(s.visitor, '叶岚');
  assert.equal(s.econ.tickets, 0);
  next();
  s.today = 4;
  click('daily:1:1', 'daily:2:1', 'do:2:0:0');
  next();
  click('do:2:1:1');
  assert.equal(s.econ.invites, 1);
  assert.equal(s.econ.dailyDay, 2);
  s.today = 4;
  click('daily:3:0', 'do:3:0:1', 'do:3:1:0');
  assert.deepEqual([s.energy, s.chips], [8, 70]);
});

test('急单独立保底、跨日不重抽；已接急单换班后仍可选一次报酬', () => {
  const { s, api, click, next } = setup(0.3, 0.75, 0.24, 0, 0, 0.99);
  for (const n of [6, 12, 18]) {
    s.regular = n;
    api.after(s, 0, true);
    api.after(s, 0, false);
    api.after(s, 0, true);
    assert.equal(!!s.econ.urgent, n === 18);
  }
  next();
  assert.match(api.render(s, 'jobs'), /再抽一次/);
  click('urgent:18', 'do:1:0:1');
  s.regular = 24;
  api.after(s, 0, true);
  click('do:1:1:1', 'do:1:2:item', 'do:1:2:cash');
  assert.equal(s.econ.items.join(), '再抽一次');
  assert.deepEqual([s.chips, s.energy], [65, 8]);
});

test('未接急单在下个轮换过期，同名道具不可重复领取', () => {
  const { s, api, click } = setup(0.29, 0.25, 0, 0.9, 0, 0, 0, 0);
  s.regular = 6;
  api.after(s, 0, true);
  assert.equal(s.econ.urgent.item, '');
  s.regular = 12;
  api.after(s, 0, true);
  assert.equal(s.econ.urgent, null);
  s.regular = 18;
  api.after(s, 0, true);
  s.econ.items.push('再抽一次');
  click('urgent:18', 'do:1:0:1', 'do:1:1:1', 'do:1:2:item');
  assert.equal(s.chips, 60);
  click('do:1:2:cash');
  assert.equal(s.chips, 68);
});

test('五份长单共 88 枚，去重、门槛、留存、赠礼及桌牌轮换', () => {
  const { s, api, click } = setup(0.9, 0, 0.8);
  Object.assign(s, {
    regular: 60,
    port: 20,
    met: ['甲', '甲'],
    specials: ['A', 'A'],
    visits: ['甲', '乙', '乙'],
  });
  click('claim:cashbox', 'claim:seat', 'claim:signed');
  assert.equal(s.chips, 60);
  s.story.ended = s.story.unlocked = true;
  s.met.push('乙');
  click('claim:cashbox', 'claim:seat', 'claim:signed', 'claim:lights', 'auto:0');
  assert.equal(s.chips, 92);
  s.specials.push('B');
  click('claim:lights', 'claim:table');
  assert.equal(s.chips, 116);
  s.visits.push('丙');
  click('claim:table', 'gift:1', 'gift:0');
  for (const id of ['cashbox', 'seat', 'signed', 'lights', 'table']) click('claim:' + id);
  assert.equal(s.chips, 148);
  assert.equal(s.energy, 10);
  assert.equal(s.econ.table, '天幕');
  assert.equal(s.econ.items.join(), '两边都看');
  s.chips += 4;
  api.after(s, 4, false);
  assert.equal(s.reserve, 0);
  s.chips += 5;
  api.after(s, 5, false);
  assert.equal(s.reserve, 1);
  s.regular = 66;
  api.after(s, 0, true);
  const [first, second] = s.econ.choices;
  assert.notEqual(first, second);
  click('guest:66:' + second, 'guest:66:' + first);
  assert.equal(s.visitor, second);
});

test('购买保留可用本金，手法和检定分开升级，资格只付一次，渲染无副作用', () => {
  const { s, api, click, next } = setup();
  const before = JSON.stringify(s);
  api.render(s, 'jobs');
  api.render(s, 'shop');
  click('buy:bj:0', 'buy:交涉:0', 'buy:rotation', 'chips:-5', 'reserve:1');
  assert.equal(JSON.stringify(s), before);
  s.story.practiced = true;
  s.chips = 12;
  s.reserve = 500;
  click('buy:bj:0');
  assert.equal(s.chips, 12);
  s.chips = 250;
  click('buy:bj:0', 'buy:bj:0', 'buy:bj:1');
  s.econ.cooldown.bj = 3;
  click('buy:bj:2', 'buy:bj:3', 'buy:交涉:0', 'buy:交涉:1', 'buy:交涉:2');
  assert.equal(s.chips, 98);
  assert.equal(s.skills.交涉, 3);
  assert.equal(s.econ.moves.bj, 3);
  next();
  assert.equal(s.econ.cooldown.bj, 2);
  s.story.unlocked = true;
  click('buy:characters', 'buy:characters', 'buy:rotation', 'buy:rotation');
  assert.equal(s.chips, 11);
  assert.equal(s.reserve, 500);
  assert.ok(s.econ.characters && s.econ.rotation);
});

test('邀请和常驻练习通过实际 Game / Cards 结算，不动主筹码或常规手数', () => {
  const { s, click, context, load } = setup(0.7, 0.8);
  load('cards');
  load('story');
  load('bonds');
  load('game');
  s.met = [];
  s.history = [];
  s.econ.invites = 1;
  for (const id of ['try:bac', 'practice:bac']) {
    click(id);
    assert.ok(s.match && !s.match.paid && !s.match.regular);
    for (let i = 0; i < 8 && !s.match.settled; i++) {
      context.Game.play(s, context.Cards.view(s.match.hand).actions[0].id);
    }
    assert.ok(s.match.settled);
    context.Game.advance(s);
    s.econ.lights = true;
    click('pin:bac');
  }
  assert.deepEqual([s.chips, s.regular, s.energy, s.econ.invites], [60, 0, 8, 0]);
});

test('回本从 1-4 枚只补到最低门票 5 枚，不额外固定发 5 枚', () => {
  const { s, api, click } = setup();
  s.chips = 3;
  s.reserve = 0;
  api.after(s, -2, true);
  assert.equal(s.econ.recovery, true);
  click('rescue', 'do:1:0:1', 'do:1:1:0');
  assert.equal(s.chips, 5);
});
test('回本同一营业日只能完成一次，次日跌破门票才重新开放', () => {
  const { s, api, click, next } = setup();
  s.chips = 0;
  s.reserve = 0;
  api.after(s, -5, true);
  assert.equal(s.econ.recovery, true);
  click('rescue', 'do:1:0:1', 'do:1:1:0');
  assert.equal(s.chips, 5);
  assert.equal(s.econ.recoveryUsedDay, 1);
  assert.equal(s.econ.recoveryCount, 1);
  s.chips = 0;
  api.after(s, -5, true);
  assert.equal(s.econ.recovery, false);
  assert.match(api.click(s, 'rescue'), /条件不符/);
  next();
  api.after(s, 0, false);
  assert.equal(s.econ.recovery, true);
});

test('旧经济档缺少回本次数字段时仍按未使用处理', () => {
  const { s, api } = setup();
  delete s.econ.recoveryUsedDay;
  delete s.econ.recoveryCount;
  s.chips = 0;
  s.reserve = 0;
  api.after(s, -5, false);
  assert.equal(s.econ.recovery, true);
});
