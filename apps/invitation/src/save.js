(function (window) {
  'use strict';
  const DEFAULT_KEY = 'invitation.pve.1';
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const parse = (v) => {
    try {
      return v ? JSON.parse(v) : null;
    } catch {
      return null;
    }
  };
  function names(key = DEFAULT_KEY) {
    return {
      main: key,
      checkpoint: key + '.checkpoint',
      pending: key + '.pending',
      meta: key + '.meta',
    };
  }
  function write(storage, key, value) {
    storage.setItem(key, JSON.stringify(value));
  }
  function migrate(s, factory) {
    if (!s || typeof s !== 'object') s = factory();
    const fresh = factory();
    for (const k of Object.keys(fresh)) if (s[k] === undefined) s[k] = clone(fresh[k]);
    if (window.Econ && s.econ) {
      const base = window.Econ.init();
      for (const k of Object.keys(base)) if (s.econ[k] === undefined) s.econ[k] = clone(base[k]);
    }
    if (window.Wallet) window.Wallet.ensure(s);
    return s;
  }
  function load(storage, key = DEFAULT_KEY, factory) {
    const n = names(key),
      pending = parse(storage.getItem(n.pending)),
      main = parse(storage.getItem(n.main)),
      checkpoint = parse(storage.getItem(n.checkpoint));
    let state = main,
      status = { recovered: false, reason: '', source: main ? 'main' : 'new' };
    if (pending && checkpoint) {
      state = checkpoint;
      status = {
        recovered: true,
        reason: pending.reason || '上一次操作未完整保存',
        source: 'checkpoint',
      };
      write(storage, n.main, state);
      storage.removeItem(n.pending);
    } else if (pending && !checkpoint) {
      status = {
        recovered: false,
        reason: '检测到未完成标记，但没有可用检查点',
        source: main ? 'main' : 'new',
      };
      storage.removeItem(n.pending);
    }
    state = migrate(state, factory);
    if (!main && !pending) write(storage, n.main, state);
    return { state, status };
  }
  function checkpoint(storage, key = DEFAULT_KEY, state, reason = 'stable') {
    const n = names(key),
      snapshot = clone(state);
    write(storage, n.checkpoint, snapshot);
    write(storage, n.meta, { reason, at: Date.now() });
    return snapshot;
  }
  function begin(storage, key = DEFAULT_KEY, state, reason = 'action') {
    const n = names(key);
    checkpoint(storage, key, state, 'before:' + reason);
    write(storage, n.pending, { reason, at: Date.now() });
  }
  function commit(storage, key = DEFAULT_KEY, state, reason = 'action') {
    const n = names(key),
      snapshot = clone(state);
    write(storage, n.main, snapshot);
    write(storage, n.checkpoint, snapshot);
    write(storage, n.meta, { reason: 'commit:' + reason, at: Date.now() });
    storage.removeItem(n.pending);
    return snapshot;
  }
  function clear(storage, key = DEFAULT_KEY) {
    const n = names(key);
    Object.values(n).forEach((k) => storage.removeItem(k));
  }
  function status(storage, key = DEFAULT_KEY) {
    const n = names(key);
    return { pending: !!storage.getItem(n.pending), meta: parse(storage.getItem(n.meta)) };
  }
  window.Save = {
    key: DEFAULT_KEY,
    names,
    load,
    checkpoint,
    begin,
    commit,
    clear,
    status,
    migrate,
  };
})(window);
