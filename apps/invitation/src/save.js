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
  // 无 Web Locks 时，同源页面用同一个空仓库的读写事务排队。游戏数据仍只写原来的本地键。
  // 回调内的读写必须同步完成；一旦执行过回调，事务出错也不能重放玩家操作。
  let queue;
  function exclusive(fn) {
    const locks = window.navigator?.locks;
    if (locks) return locks.request(DEFAULT_KEY, () => fn());
    if (!window.navigator) return fn();
    queue ??= new Promise((resolve) => {
      try {
        const request = window.indexedDB.open(DEFAULT_KEY + '.queue', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('turn');
        request.onsuccess = () => resolve(request.result);
        request.onerror = request.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return queue.then((db) => {
      if (!db) return fn();
      return new Promise((resolve, reject) => {
        const tx = db.transaction('turn', 'readwrite');
        tx.onabort = () => reject(tx.error);
        tx.objectStore('turn').get(0).onsuccess = () => {
          try {
            resolve(fn());
          } catch (error) {
            reject(error);
          }
        };
      });
    });
  }
  const pages = new WeakMap();
  function session(storage, key) {
    if (!pages.has(storage)) pages.set(storage, new Map());
    const keys = pages.get(storage);
    if (!keys.has(key)) keys.set(key, {});
    return keys.get(key);
  }
  function current(storage, key = DEFAULT_KEY) {
    const page = session(storage, key);
    return page.raw === undefined || page.raw === storage.getItem(key);
  }
  function check(storage, key) {
    if (!current(storage, key)) throw Object.assign(new Error('存档已更新'), { conflict: true });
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
  const books = (key) => key === DEFAULT_KEY && window.Bookmarks;
  function valid(s, key) {
    return (
      !!s &&
      typeof s === 'object' &&
      !Array.isArray(s) &&
      (s.saveRevision === undefined ||
        (Number.isSafeInteger(s.saveRevision) && s.saveRevision >= 0)) &&
      (!books(key) || window.Bookmarks.valid(s))
    );
  }
  function decode(raw, key, factory) {
    const s = parse(raw);
    if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
    if (
      key === DEFAULT_KEY &&
      (!Number.isSafeInteger(s.day) || s.day < 1 || !Number.isSafeInteger(s.chips) || s.chips < 0)
    )
      return null;
    try {
      // 旧港湾档允许补齐后来新增的顶层字段。两界档先验原件，不能用新档补掉坏数据。
      if (books(key) && (!s.hall || !s.story || ('realm' in s && !valid(s, key)))) return null;
      migrate(s, factory);
      if (!valid(s, key)) return null;
      return s.realm && window.Realms ? window.Realms.normalize(s) : s;
    } catch {
      return null;
    }
  }
  function put(storage, k, raw) {
    if (raw == null) storage.removeItem(k);
    else storage.setItem(k, raw);
  }
  // 失败时只还原实际写过的键；例如浏览器持续拒写主档时，仍能撤销其他写入。
  function apply(storage, entries, guard) {
    const undo = [];
    try {
      for (const [k, raw] of entries) {
        const old = storage.getItem(k);
        if (raw === old) continue;
        guard?.(k);
        put(storage, k, raw);
        undo.push([k, old, raw]);
      }
    } catch (error) {
      for (const [k, old, written] of undo.reverse())
        if (storage.getItem(k) === written) put(storage, k, old);
      throw error;
    }
  }
  function load(storage, key = DEFAULT_KEY, factory, create = factory) {
    const n = names(key),
      page = session(storage, key),
      b = books(key);
    const raw = storage.getItem(key),
      cp = storage.getItem(n.checkpoint),
      marker = storage.getItem(n.pending) ?? null;
    const pending = parse(marker),
      main = decode(raw, key, factory);
    page.raw = raw;
    page.blocked = null;
    page.transaction = null;
    if (main && marker === null)
      return { state: main, status: { source: 'main', recovered: false, reason: '' } };
    const backup = decode(cp, key, factory);
    // 换档可能主动回到更早的一晚，不能用游戏天数判断事务新旧。
    const before = decode(pending?.before, key, factory);
    const revision = before?.saveRevision ?? 0;
    const linked =
      before &&
      typeof pending.id === 'string' &&
      pending.id &&
      pending.from === revision &&
      pending.to === revision + 1;
    const belongs = (value, text) =>
      !value ||
      text === pending?.before ||
      (linked && value.saveRevision === pending.to && text === pending.after);
    const interrupted =
      before &&
      ((belongs(main, raw) && belongs(backup, cp)) ||
        (linked &&
          cp === pending.before &&
          !pending.after &&
          (main?.saveRevision ?? 0) === revision));
    let state = (interrupted && before) || main || backup || before;
    let source = state && state === main ? 'main' : 'checkpoint';
    let reason = pending ? '上次操作没存完，已回到操作前。' : '自动存档无法读取，已从检查点恢复。';
    if (source === 'main') reason = '上次保存没有完成，已读取可用的自动存档。';
    if (!state) {
      const slots = b ? b.ids.map((id) => ({ id, raw: storage.getItem(b.key + id) })) : [];
      const best = slots
        .map(({ id, raw }) => ({ id, slot: b.decode(raw) }))
        .filter(({ slot }) => slot && valid(slot.state, key))
        .sort((x, y) => y.slot.at - x.slot.at)[0];
      if (best) {
        source = best.id;
        state = decode(JSON.stringify(best.slot.state), key, factory);
        reason =
          '自动存档和检查点无法读取，已从' +
          (source === 'previous' ? '「上一次离席」' : '书签 ' + source) +
          '恢复。';
      }
      if (!state) {
        if ([raw, cp, marker, ...slots.map((x) => x.raw)].some((v) => v != null)) {
          page.blocked = [
            [key, raw],
            [n.checkpoint, cp],
            [n.pending, marker],
            ...slots.map((x) => [b.key + x.id, x.raw]),
          ];
          return { state: null, status: { source: 'damaged', blocked: true, recovered: false } };
        }
        state = migrate(create(), factory);
        source = 'new';
        reason = '';
      }
    }
    const recovered = source !== 'new';
    state.saveRevision = Math.max(state.saveRevision || 0, main?.saveRevision || 0) + 1;
    if (!valid(state, key)) throw new Error('进度无法读取');
    const saved = JSON.stringify(state);
    const entries = [
      [key, saved],
      [n.checkpoint, saved],
    ];
    if (interrupted && b && Object.hasOwn(pending, 'previous')) {
      const previousKey = b.key + 'previous';
      const currentSlot = storage.getItem(previousKey);
      const departure = parse(currentSlot);
      const ownWrite =
        linked &&
        departure?.transaction === pending.id &&
        JSON.stringify(departure.state) === pending.before;
      // 只撤销这笔换档实际写入的离席记录；其他可读记录不动。
      if ((ownWrite || !b.decode(currentSlot)) && b.decode(pending.previous))
        entries.push([previousKey, pending.previous]);
      else if (ownWrite && pending.hadPrevious === false && pending.previous === null)
        entries.push([previousKey, null]);
    }
    entries.push([n.pending, null]);
    check(storage, key);
    apply(storage, entries);
    page.raw = saved;
    return { state, status: { source, recovered, reason } };
  }
  function checkpoint(storage, key = DEFAULT_KEY, state, reason = 'stable') {
    const n = names(key),
      snapshot = clone(state);
    check(storage, key);
    if (!valid(snapshot, key)) throw new Error('进度无法保存');
    apply(storage, [
      [n.checkpoint, JSON.stringify(snapshot)],
      [n.meta, JSON.stringify({ reason, at: Date.now() })],
    ]);
    return snapshot;
  }
  function begin(storage, key = DEFAULT_KEY, state, reason = 'action', switching = false) {
    const n = names(key),
      page = session(storage, key);
    check(storage, key);
    if (storage.getItem(n.pending) != null)
      throw Object.assign(new Error('存档正在更新'), { conflict: true });
    if (!valid(state, key)) throw new Error('当前进度无法备份');
    const before = JSON.stringify(state);
    const from = state.saveRevision ?? 0;
    const id = window.crypto?.randomUUID?.() ?? Date.now() + ':' + Math.random();
    const marker = { reason, at: Date.now(), before, from, to: from + 1, id };
    if (switching) {
      marker.previous = storage.getItem(books(key).key + 'previous');
      // 副本损坏为 null 不是清空离席记录的依据，需单独确认原槽为空。
      marker.hadPrevious = marker.previous != null;
    }
    const token = JSON.stringify(marker);
    const checkpoint = storage.getItem(n.checkpoint);
    apply(
      storage,
      [
        [n.pending, token],
        [n.checkpoint, before],
      ],
      (k) => {
        check(storage, key);
        if ((storage.getItem(n.pending) ?? null) !== (k === n.pending ? null : token))
          throw Object.assign(new Error('存档正在更新'), { conflict: true });
      },
    );
    page.transaction = { token, checkpoint, before, switching, id, previous: marker.previous };
  }
  function abort(storage, key = DEFAULT_KEY) {
    const n = names(key),
      page = session(storage, key),
      t = page.transaction;
    if (!t || !current(storage, key) || storage.getItem(n.pending) !== t.token) return;
    apply(storage, [
      [n.checkpoint, t.checkpoint],
      [n.pending, null],
    ]);
    page.transaction = null;
  }
  function commit(storage, key = DEFAULT_KEY, state, reason = 'action') {
    const n = names(key),
      page = session(storage, key),
      t = page.transaction;
    check(storage, key);
    if ((storage.getItem(n.pending) ?? null) !== (t?.token ?? null))
      throw Object.assign(new Error('存档正在更新'), { conflict: true });
    try {
      const snapshot = clone(state);
      snapshot.saveRevision = (parse(storage.getItem(key))?.saveRevision || 0) + 1;
      if (!valid(snapshot, key)) throw new Error('进度无法保存');
      const raw = JSON.stringify(snapshot);
      if (t) {
        // 在主档落盘前记下本次目标原文；同修订号的另一次写入不能冒充这一笔。
        const prepared = JSON.stringify({ ...parse(t.token), after: raw });
        check(storage, key);
        if (storage.getItem(n.pending) !== t.token)
          throw Object.assign(new Error('存档正在更新'), { conflict: true });
        put(storage, n.pending, prepared);
        t.token = prepared;
      }
      const entries = [
        [key, raw],
        [n.checkpoint, raw],
        [n.meta, JSON.stringify({ reason: 'commit:' + reason, at: Date.now() })],
      ];
      if (t?.switching)
        entries.push([
          books(key).key + 'previous',
          JSON.stringify({ version: 1, at: Date.now(), state: parse(t.before), transaction: t.id }),
        ]);
      entries.push([n.pending, null]);
      apply(storage, entries, (k) => {
        if (k === key) check(storage, key);
        if (
          (k !== key && storage.getItem(key) !== raw) ||
          (storage.getItem(n.pending) ?? null) !== (t?.token ?? null) ||
          (t?.switching && k === books(key).key + 'previous' && storage.getItem(k) !== t.previous)
        )
          throw Object.assign(new Error('存档正在更新'), { conflict: true });
      });
      page.raw = raw;
      page.transaction = null;
      state.saveRevision = snapshot.saveRevision;
      return snapshot;
    } catch (error) {
      abort(storage, key);
      throw error;
    }
  }
  // 仅在全部记录不可读且玩家再次确认后允许重开。确认期间任何来源更新都取消。
  function restart(storage, key, state) {
    const page = session(storage, key),
      n = names(key);
    if (
      !page.blocked ||
      page.blocked.some(([k, raw]) => storage.getItem(k) !== raw) ||
      !valid(state, key)
    )
      throw new Error('请重新读取存档');
    const raw = JSON.stringify({ ...state, saveRevision: 1 });
    apply(storage, [
      [key, raw],
      [n.checkpoint, raw],
      [n.meta, null],
      [n.pending, null],
    ]);
    page.raw = raw;
    page.blocked = null;
  }
  function clear(storage, key = DEFAULT_KEY) {
    check(storage, key);
    const n = names(key);
    Object.values(n).forEach((k) => storage.removeItem(k));
    pages.get(storage).delete(key);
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
    abort,
    restart,
    clear,
    status,
    migrate,
    current,
    exclusive,
  };
})(window);
