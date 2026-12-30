'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const modules = [
  'balance',
  'cards',
  'story',
  'economy',
  'bonds',
  'wallet',
  'game',
  'ui/bookmarks',
  'realm-story',
  'realm-cast',
  'realm-jobs',
  'realm-growth',
  'realms',
  'realm-economy',
  'save',
].map(
  (name) =>
    new vm.Script(fs.readFileSync(path.join(__dirname, '../src', name + '.js'), 'utf8'), {
      filename: name + '.js',
    }),
);
function tab(localStorage) {
  const c = vm.createContext({ localStorage });
  c.window = c;
  for (const script of modules) script.runInContext(c);
  const { Save: S, Game, Bookmarks: B, Realms } = c;
  return {
    S,
    B,
    make: Realms.init,
    load: () => S.load(localStorage, S.key, Game.init, Realms.init),
  };
}
function fixture() {
  const map = new Map();
  const store = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
  const page = tab(store);
  const { S, B, make } = page;
  const n = S.names();
  const night = (day) => {
    const s = make();
    Object.assign(s, { day, chips: 89 });
    Object.assign(s.realm, { scene: '', learned: true });
    return s;
  };
  const old = JSON.stringify(night(8));
  map.set(n.main, old);
  map.set(n.checkpoint, old);
  return { map, store, ...page, n, night, prev: B.key + 'previous' };
}
const slot = (state, at = 1) => JSON.stringify({ version: 1, state, at });
test('没有事务标记时，无法解析、空对象和缺少成长等级的主档均恢复检查点', () => {
  for (const mode of ['truncated', 'empty', 'invalid', 'missing']) {
    const { map, load, n, night } = fixture();
    const bad = night(2);
    delete bad.realm.level;
    if (mode === 'missing') map.delete(n.main);
    else map.set(n.main, { truncated: '{', empty: '{}', invalid: JSON.stringify(bad) }[mode]);
    const r = load();
    assert.equal(r.status.source, 'checkpoint');
    assert.equal(r.state.day, 8);
    assert.equal(map.get(n.main), map.get(n.checkpoint));
    assert.equal(load().status.source, 'main');
  }
});
test('损坏的事务标记不会让有效主档倒退到旧检查点', () => {
  const { map, n, night, load } = fixture();
  map.set(n.pending, '{');
  map.set(n.checkpoint, JSON.stringify(night(2)));
  assert.equal(load().state.day, 8);
  assert.ok(!map.has(n.pending));
});
test('主档和检查点损坏：跳过最新坏档，按保存时间恢复离席或书签，不改原槽', () => {
  for (const id of ['previous', '2']) {
    const { map, n, B, night, load } = fixture();
    map.set(n.main, '!');
    map.set(n.checkpoint, '!');
    map.set(B.key + '1', slot(night(11), 1));
    map.set(B.key + id, slot(night(5), 2));
    const bad = night(12);
    delete bad.realm.level;
    map.set(B.key + '3', slot(bad, 3));
    const copy = B.ids.map((k) => map.get(B.key + k));
    const r = load();
    assert.equal(r.state.day, 5);
    assert.equal(r.status.source, id);
    assert.deepEqual(
      B.ids.map((k) => map.get(B.key + k)),
      copy,
    );
  }
});
test('所有来源无效时原样保留；确认期间其他页面写入书签则拒绝重开', () => {
  const { map, n, B, S, night, load, make, store } = fixture();
  map.set(n.main, '!');
  map.set(n.checkpoint, '{}');
  map.set(B.key + '1', '{');
  const copy = new Map(map);
  const r = load();
  assert.equal(r.state, null);
  assert.equal(r.status.blocked, true);
  assert.deepEqual(map, copy);
  map.set(B.key + '2', slot(night(9)));
  assert.throws(() => S.restart(store, n.main, make()));
  assert.equal(load().state.day, 9);
});
test('恢复检查点过程中存储拒写，保留所有可读取来源，稍后重试', () => {
  const { store, map, n, load } = fixture();
  map.set(n.main, '?');
  const copy = new Map(map);
  const write = store.setItem;
  store.setItem = (k, v) => {
    if (k === n.checkpoint) throw Error('quota');
    write(k, v);
  };
  assert.throws(load, /quota/);
  assert.deepEqual(map, copy);
  store.setItem = write;
  assert.equal(load().state.day, 8);
});
test('从第八晚换到第十二晚，逐个模拟写入后断电，再进游戏保持原来的两份进度', () => {
  const base = fixture();
  const { store, map, n, S, night, prev, load } = base;
  const original = slot(night(12));
  map.set(prev, original);
  const a = load().state;
  const cuts = [];
  const write = store.setItem;
  store.setItem = (k, v) => {
    write(k, v);
    cuts.push(new Map(map));
  };
  S.begin(store, n.main, a, '换档', true);
  S.commit(store, n.main, night(12), '换档');
  assert.equal(load().state.day, 12);
  assert.equal(JSON.parse(map.get(prev)).state.day, 8);
  assert.ok(cuts.length >= 5);
  store.setItem = write;
  for (const cut of cuts) {
    map.clear();
    for (const [k, v] of cut) map.set(k, v);
    const next = tab(store);
    assert.equal(next.load().state.day, 8);
    assert.equal(map.get(prev), original);
    assert.ok(!map.has(n.pending));
    const copy = new Map(map);
    assert.equal(next.load().state.day, 8);
    assert.deepEqual(map, copy);
  }
});
test('没有 storage 事件时仍拦截旧页面的升级，旧主档没有修订号也适用', () => {
  for (const same of [false, true]) {
    const { map, store, S, n, load } = fixture();
    const other = tab(store);
    const a = load().state,
      b = other.load().state;
    S.begin(store, n.main, a);
    if (!same) a.day++;
    S.commit(store, n.main, a);
    assert.equal(a.saveRevision, 1);
    const expected = new Map(map);
    assert.throws(
      () => other.S.begin(store, n.main, b),
      (e) => e.conflict,
    );
    b.chips -= 12;
    b.realm.level.insight++;
    assert.throws(
      () => other.S.commit(store, n.main, b),
      (e) => e.conflict,
    );
    assert.deepEqual(map, expected);
    const latest = other.load().state;
    assert.equal(latest.day, same ? 8 : 9);
    assert.equal(latest.chips, 89);
  }
});

for (const broken of ['{', slot({ day: 12 }), null]) {
  test('中断换档：不让无效离席副本替换有效记录 ' + broken, () => {
    const { S, map, n, store, load, night, prev } = fixture();
    const saved = slot(night(12));
    map.set(prev, saved);
    S.begin(store, n.main, load().state, '换档', true);
    map.set(n.pending, JSON.stringify({ ...JSON.parse(map.get(n.pending)), previous: broken }));
    assert.equal(tab(store).load().state.day, 8);
    assert.equal(map.get(prev), saved);
  });
}

test('换档已写入离席后中断：副本异常变空时保住可读记录，原本为空才撤销', () => {
  for (const originalEmpty of [false, true]) {
    const { map, store, n, prev, night, load, S } = fixture();
    if (!originalEmpty) map.set(prev, slot(night(12)));
    S.begin(store, n.main, load().state, '换档', true);
    // 模拟断电时，写入了离席记录，但还没来得及移除事务标记。
    store.removeItem = () => {};
    S.commit(store, n.main, night(12), '换档');
    store.removeItem = (k) => map.delete(k);
    const departure = map.get(prev);
    const marker = JSON.parse(map.get(n.pending));
    marker.previous = null;
    map.set(n.pending, JSON.stringify(marker));
    assert.equal(tab(store).load().state.day, 8);
    assert.equal(map.get(prev), originalEmpty ? undefined : departure);
    assert.ok(!map.has(n.pending));
  }
});

test('旧标记、无关事务和过期换档不能回滚较新的主档或离席记录', () => {
  for (const kind of ['legacy', 'expired', 'unrelated', 'invalid']) {
    const { S, map, n, store, load, night, prev } = fixture();
    const a = load().state;
    S.begin(store, n.main, a, '换档', true);
    const marker = JSON.parse(map.get(n.pending));
    const latest = night(12);
    if (kind !== 'legacy') latest.saveRevision = kind === 'expired' ? 9 : 1;
    if (kind === 'invalid') marker.before = '{';
    map.set(
      n.pending,
      JSON.stringify(
        kind === 'legacy'
          ? { before: JSON.stringify(night(3)), reason: '换档', previous: null }
          : marker,
      ),
    );
    map.set(n.main, JSON.stringify(latest));
    map.set(n.checkpoint, JSON.stringify(latest));
    const original = slot(night(10));
    map.set(prev, original);
    assert.equal(tab(store).load().state.day, 12, kind);
    assert.equal(JSON.parse(map.get(n.checkpoint)).day, 12);
    assert.equal(map.get(prev), original);
    assert.ok(!map.has(n.pending));
  }
});

test('空槽被占、确认期间更新和同时间写入都不能绕过书签复核', () => {
  const { B, map, store, night } = fixture();
  const other = tab(store).B;
  const empty = B.snapshot('1');
  assert.ok(other.write('1', night(8)));
  const confirmed = B.snapshot('1');
  assert.throws(
    () => B.write('1', night(9), empty),
    (e) => e.slotChanged,
  );
  assert.equal(B.read('1').state.day, 8);
  map.set(B.key + '1', slot(night(12), B.read('1').at));
  assert.throws(
    () => B.write('1', night(9), confirmed),
    (e) => e.slotChanged,
  );
  assert.equal(B.read('1').state.day, 12);
  assert.ok(B.write('1', night(9), B.snapshot('1')));
});
