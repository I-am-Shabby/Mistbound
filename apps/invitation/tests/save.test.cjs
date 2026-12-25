const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
class Store {
  constructor() {
    this.m = new Map();
  }
  getItem(k) {
    return this.m.has(k) ? this.m.get(k) : null;
  }
  setItem(k, v) {
    this.m.set(k, String(v));
  }
  removeItem(k) {
    this.m.delete(k);
  }
}
function load() {
  const c = vm.createContext({ window: null, Date });
  c.window = c;
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/save.js'), 'utf8'), c);
  return c.Save;
}
const fresh = () => ({ day: 1, chips: 120, reserve: 0, econ: { recovery: false }, match: null });
test('正常提交保持旧主键为完整游戏状态', () => {
  const S = load(),
    st = new Store(),
    s = fresh();
  S.commit(st, S.key, s, 'init');
  const raw = JSON.parse(st.getItem('invitation.pve.1'));
  assert.equal(raw.chips, 120);
  assert.equal(S.status(st).pending, false);
});
test('动作中断时回退到动作前检查点，不重复结算', () => {
  const S = load(),
    st = new Store(),
    s = fresh();
  S.commit(st, S.key, s, 'init');
  S.begin(st, S.key, s, 'advance');
  s.chips += 10;
  const loaded = S.load(st, S.key, fresh);
  assert.equal(loaded.state.chips, 120);
  assert.equal(loaded.status.recovered, true);
  assert.equal(S.status(st).pending, false);
});
test('主状态写入后若 pending 未清仍回退旧稳定点', () => {
  const S = load(),
    st = new Store(),
    s = fresh();
  S.commit(st, S.key, s, 'init');
  S.begin(st, S.key, s, 'award');
  const changed = { ...s, chips: 130 };
  st.setItem(S.key, JSON.stringify(changed));
  const loaded = S.load(st, S.key, fresh);
  assert.equal(loaded.state.chips, 120);
  assert.equal(JSON.parse(st.getItem(S.key)).chips, 120);
});
test('旧档自动补顶层字段且仍从旧键读取', () => {
  const S = load(),
    st = new Store();
  st.setItem(S.key, JSON.stringify({ day: 5, chips: 7 }));
  const r = S.load(st, S.key, fresh);
  assert.equal(r.state.day, 5);
  assert.equal(r.state.chips, 7);
  assert.equal(r.state.reserve, 0);
  assert.equal(r.state.match, null);
});
test('重复加载已提交状态不会重复改变余额', () => {
  const S = load(),
    st = new Store(),
    s = fresh();
  s.chips = 135;
  S.commit(st, S.key, s, 'settle');
  assert.equal(S.load(st, S.key, fresh).state.chips, 135);
  assert.equal(S.load(st, S.key, fresh).state.chips, 135);
});
