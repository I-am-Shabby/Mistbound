(function () {
  'use strict';

  const TICK_MS = 100;
  const SAVE_MS = 5000;
  const AUTO_FEEDBACK_MS = 1200;
  const MAX_OFFLINE_MS = 8 * 60 * 60 * 1000;
  const STORAGE_KEY = 'dream-dust-station.v1';
  const engine = globalThis.DreamDustEngine;
  const formatNumber = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 });

  let state = engine.newGame();
  let previousSave = null;
  let hasStorage = true;
  let progressMs = 0;
  let lastTickTime = performance.now();
  let previousView = null;
  let autoCredits = 0;
  let nextAutoFeedbackAt = 0;
  let selectedDevice = 'purifier';
  const dashboard = globalThis.DreamDustView.mount(handleAction);

  function getView() {
    return engine.view(state, { selectedDevice });
  }

  function settleElapsed(elapsedMs) {
    const accumulated = progressMs + Math.min(Math.max(0, elapsedMs), MAX_OFFLINE_MS);
    const wholeTicks = Math.floor(accumulated / TICK_MS);
    progressMs = accumulated - wholeTicks * TICK_MS;
    if (wholeTicks > 0) engine.tick(state, wholeTicks);
  }

  function catchUp() {
    const now = performance.now();
    settleElapsed(now - lastTickTime);
    lastTickTime = now;
  }

  function save(showStatus = true) {
    if (!hasStorage) return;
    try {
      if (localStorage.getItem(STORAGE_KEY) !== previousSave) {
        dashboard.setSaved('另一个窗口已有更新 · 刷新可读取');
        return;
      }

      const snapshot = JSON.stringify({version: 1, savedAt: Date.now(), progressMs, state});
      localStorage.setItem(STORAGE_KEY, snapshot);
      previousSave = snapshot;
      if (showStatus) dashboard.setSaved('已保存在本浏览器');
    } catch {
      dashboard.setSaved('浏览器存档失败 · 可继续游玩');
    }
  }

  function offlineReport(elapsedMs) {
    const before = getView();
    settleElapsed(elapsedMs);
    const after = getView();
    if (elapsedMs >= 1000) {
      const seconds = Math.floor(Math.min(elapsedMs, MAX_OFFLINE_MS) / 1000);
      const minutes = Math.floor(seconds / 60);
      const time = minutes ? `${minutes} 分 ${seconds % 60} 秒` : `${seconds} 秒`;
      const creditGain = after.credits - before.credits;
      const capped = elapsedMs > MAX_OFFLINE_MS;
      const intake = after.totalWaste - before.totalWaste;
      const produced = {};
      const sold = {};
      for (const resource of after.resources) {
        const id = resource.id;
        const production = id === 'waste' ? intake : (after.produced?.[id] ?? 0) - (before.produced?.[id] ?? 0);
        const sales = (after.sold?.[id] ?? 0) - (before.sold?.[id] ?? 0);
        if (production > 0) produced[id] = production;
        if (sales > 0) sold[id] = sales;
      }
      const bottlenecks = after.devices.flatMap(({id, name}) => {
        const starvedTicks = (after.productionStats?.[id]?.starvedTicks ?? 0) -
          (before.productionStats?.[id]?.starvedTicks ?? 0);
        if (starvedTicks <= 0) return [];
        return [{name, status: `缺料约 ${formatNumber.format(starvedTicks / 10)} 秒`}];
      });
      const firstDust = (before.dustProduced ?? 0) < 1 && (after.dustProduced ?? 0) >= 1;
      dashboard.setOffline({seconds, time, capped, produced, sold, creditGain, bottlenecks, firstDust, resources: after.resources});
      autoCredits = 0;
    }
    previousView = after;
  }

  function readSave() {
    try {
      previousSave = localStorage.getItem(STORAGE_KEY);
    } catch {
      hasStorage = false;
      dashboard.setSaved('此浏览器未开放本地存档');
      return;
    }
    if (previousSave === null) return;

    let record;
    try {
      record = JSON.parse(previousSave);
    } catch {
      dashboard.event('存档无法读取，已启动新的水培站。');
      return;
    }

    const restored = record?.version === 1 && Number.isSafeInteger(record.savedAt) &&
      record.savedAt >= 0 && Number.isFinite(record.progressMs) &&
      record.progressMs >= 0 && record.progressMs < TICK_MS && engine.restore(record.state);
    if (!restored) {
      dashboard.event('存档格式无法读取，已启动新的水培站。');
      return;
    }

    state = restored;
    progressMs = record.progressMs;
    offlineReport(Math.max(0, Date.now() - record.savedAt));
    save();
  }

  function productionFeedback(view) {
    if (!previousView) return;
    const firstDust = (previousView.dustProduced ?? 0) < 1 && (view.dustProduced ?? 0) >= 1;
    for (const resource of view.resources) {
      if (!resource.sellPrice) continue;
      const id = resource.id;
      const sold = (view.sold?.[id] ?? 0) - (previousView.sold?.[id] ?? 0);
      if (sold > 0) autoCredits += sold * resource.sellPrice;
    }

    const now = performance.now();
    if (firstDust) {
      dashboard.event('第一克梦尘已凝结。可以出售，或喂给乔治奥。', {type: 'first-dust'});
      nextAutoFeedbackAt = now + AUTO_FEEDBACK_MS;
    } else if (autoCredits > 0 && now >= nextAutoFeedbackAt) {
      const credits = autoCredits;
      autoCredits = 0;
      nextAutoFeedbackAt = now + AUTO_FEEDBACK_MS;
      dashboard.event(`自动出售 +${formatNumber.format(credits)} 信用点`, {type: 'auto-sale', credits});
    }
  }

  function render() {
    const view = getView();
    dashboard.render(view);
    productionFeedback(view);
    previousView = view;
  }

  function handleAction(action) {
    catchUp();
    if (action.type === 'select-device') selectedDevice = action.id;
    render();
    if (action.type === 'select-device') return;
    if (action.type === 'save') {
      save();
      return;
    }
    if (action.type === 'reset') {
      state = engine.newGame();
      progressMs = 0;
      autoCredits = 0;
      nextAutoFeedbackAt = 0;
      previousView = null;
      selectedDevice = 'purifier';
      dashboard.setOffline(null);
      dashboard.event('新的水培站已启动。', {type: 'reset'});
      save();
      render();
      return;
    }
    const result = engine.perform(state, action);
    if (result.ok) {
      previousView = getView();
      dashboard.render(previousView);
      save(false);
    }
    dashboard.event(result.message, result.ok ? { ...action, ...result } : undefined);
  }

  readSave();
  lastTickTime = performance.now();
  render();

  setInterval(() => {
    if (document.hidden) return;
    catchUp();
    render();
  }, TICK_MS);

  setInterval(() => {
    if (document.hidden) return;
    catchUp();
    save();
  }, SAVE_MS);

  addEventListener('pagehide', () => {
    if (document.hidden) return;
    catchUp();
    save(false);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      catchUp();
      save(false);
    } else {
      const now = performance.now();
      offlineReport(now - lastTickTime);
      lastTickTime = now;
      render();
      save(false);
    }
  });
})();
