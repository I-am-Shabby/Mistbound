(() => {
  "use strict";

  const VERSION = 2;
  // Internal amounts are integer millionths of each material's displayed unit.
  const SCALE = 1_000_000;
  const LEVEL_CAP = 20;
  const TICK_LIMIT = 288_000;
  const AMOUNT_LIMIT = 1_000_000_000 * SCALE;
  const CREDIT_LIMIT = 1_000_000_000;
  const FEEDING_MILESTONES = [33, 66, 100];
  const GOAL = FEEDING_MILESTONES[FEEDING_MILESTONES.length - 1];
  const AUTO_UNLOCK = 8;
  const MODE_UNLOCK = 11;
  const SALE_BUFFER_SECONDS = 12;
  const MILESTONES = [
    { at: 2, name: "营养调配" },
    { at: 4, name: "梦帽菇培养" },
    { at: 6, name: "梦尘提取与喂养" },
    { at: AUTO_UNLOCK, name: "自动交易" },
    { at: MODE_UNLOCK, name: "滤芯与菌种模式" },
  ];
  const RESOURCES = [
    { id: "waste", name: "废水", unit: "mL", sellPrice: null, unlockAt: 0 },
    { id: "water", name: "纯净水", unit: "mL", sellPrice: 1, unlockAt: 0 },
    { id: "nutrient", name: "营养液", unit: "mL", sellPrice: 4, unlockAt: 2 },
    { id: "mushroom", name: "梦帽菇", unit: "g", sellPrice: 12, unlockAt: 4 },
    { id: "dust", name: "梦尘", unit: "g", sellPrice: 64, unlockAt: 6 },
    { id: "credits", name: "信用点", unit: "点", sellPrice: null, unlockAt: 0 },
    { id: "filter", name: "滤芯", unit: "个", sellPrice: null, unlockAt: 0 },
    { id: "culture", name: "菌种液", unit: "份", sellPrice: null, unlockAt: 4 },
  ];
  const DEVICES = [
    { id: "collector", name: "废水收集器", input: null, output: "waste", speed: 1, baseCost: 5, unlockAt: 0 },
    { id: "purifier", name: "废水净化机", input: "waste", output: "water", speed: 0.6, baseCost: 8, unlockAt: 0, ratio: [5, 4] },
    { id: "mixer", name: "营养调配器", input: "water", output: "nutrient", speed: 0.3, baseCost: 16, unlockAt: 2, ratio: [2, 1] },
    { id: "grower", name: "梦帽菇培养箱", input: "nutrient", output: "mushroom", speed: 0.15, baseCost: 32, unlockAt: 4, ratio: [2, 1] },
    { id: "processor", name: "梦尘加工器", input: "mushroom", output: "dust", speed: 0.035, baseCost: 64, unlockAt: 6, ratio: [4, 1] },
  ];
  const PRODUCTION = DEVICES.slice(1);
  const MATERIALS = RESOURCES.slice(0, 5);
  const DEVICE_BY_ID = new Map(DEVICES.map((device) => [device.id, device]));
  const SELLABLE = new Map(RESOURCES.filter(({ sellPrice }) => sellPrice).map((resource) => [resource.id, resource]));
  const MODES = {
    purifier: [
      { id: "speed", name: "高流量", description: "滤芯以提高净化产能为主。" },
      { id: "efficiency", name: "省废水", description: "每产出 1 mL 纯净水只用 1.05 mL 废水，滤芯的加速减半。" },
    ],
    grower: [
      { id: "speed", name: "快长", description: "菌种以提高培养产能为主。" },
      { id: "efficiency", name: "省营养", description: "每产出 1 g 梦帽菇只用 1.5 mL 营养液，菌种的加速减半。" },
    ],
  };

  function newGame() {
    return {
      version: VERSION,
      stock: Object.fromEntries(MATERIALS.map(({ id }) => [id, 0])),
      levels: Object.fromEntries(DEVICES.map(({ id }) => [id, 0])),
      running: Object.fromEntries(DEVICES.map(({ id }) => [id, id === "collector"])),
      credits: 0,
      totalWaste: 0,
      dustSold: 0,
      dustFed: 0,
      modes: { purifier: "speed", grower: "speed" },
      produced: Object.fromEntries(MATERIALS.map(({ id }) => [id, 0])),
      sold: Object.fromEntries(Array.from(SELLABLE.keys(), (id) => [id, 0])),
      productionStats: Object.fromEntries(PRODUCTION.map(({ id }) => [id, { activeTicks: 0, starvedTicks: 0 }])),
      auto: { enabled: false, resource: "water", reserve: 5 },
    };
  }

  const isRecord = (value) => Boolean(value && typeof value === "object" && !Array.isArray(value));
  const hasMode = (id) => Object.prototype.hasOwnProperty.call(MODES, id);
  const inRange = (value, max) => Number.isSafeInteger(value) && value >= 0 && value <= max;

  function upgrades(state) {
    return DEVICES.reduce((total, { id }) => total + state.levels[id], 0);
  }

  function restore(raw) {
    if (!isRecord(raw) || ![1, VERSION].includes(raw.version) || !isRecord(raw.stock) ||
        !isRecord(raw.levels) || !isRecord(raw.running) || !isRecord(raw.auto)) return null;
    const state = newGame();
    for (const { id } of MATERIALS) {
      if (!inRange(raw.stock[id], AMOUNT_LIMIT)) return null;
      state.stock[id] = raw.stock[id];
    }
    for (const { id } of DEVICES) {
      if (!inRange(raw.levels[id], LEVEL_CAP) || typeof raw.running[id] !== "boolean") return null;
      state.levels[id] = raw.levels[id];
      state.running[id] = raw.running[id];
    }
    const totalUpgrades = upgrades(state);
    if (!state.running.collector) return null;
    for (const device of PRODUCTION) {
      if (totalUpgrades < device.unlockAt &&
          (state.running[device.id] || state.levels[device.id] || state.stock[device.output])) return null;
    }
    if (!inRange(raw.credits, CREDIT_LIMIT) || !inRange(raw.totalWaste, AMOUNT_LIMIT) ||
        !inRange(raw.dustSold, CREDIT_LIMIT) || raw.stock.waste > raw.totalWaste) return null;
    const saleResource = SELLABLE.get(raw.auto.resource);
    if (typeof raw.auto.enabled !== "boolean" || !saleResource || !inRange(raw.auto.reserve, CREDIT_LIMIT) ||
        (raw.auto.enabled && totalUpgrades < AUTO_UNLOCK) || totalUpgrades < saleResource.unlockAt) return null;
    state.credits = raw.credits;
    state.totalWaste = raw.totalWaste;
    state.dustSold = raw.dustSold;
    state.auto = { enabled: raw.auto.enabled, resource: saleResource.id, reserve: raw.auto.reserve };
    if (raw.version === 1) {
      state.produced = { ...state.stock, waste: state.totalWaste };
      state.sold.dust = state.dustSold;
      state.produced.dust = Math.min(AMOUNT_LIMIT, state.stock.dust + state.dustSold * SCALE);
      return state;
    }

    if (!inRange(raw.dustFed, GOAL) || !isRecord(raw.modes) ||
        !isRecord(raw.produced) || !isRecord(raw.sold) || !isRecord(raw.productionStats)) return null;
    if (raw.dustFed > 0 && totalUpgrades < DEVICE_BY_ID.get("processor").unlockAt) return null;
    state.dustFed = raw.dustFed;
    for (const [id, options] of Object.entries(MODES)) {
      if (!options.some((mode) => mode.id === raw.modes[id])) return null;
      if (raw.modes[id] !== "speed" && !canChooseMode(state, id, totalUpgrades)) return null;
      state.modes[id] = raw.modes[id];
    }
    for (const { id } of MATERIALS) {
      if (!inRange(raw.produced[id], AMOUNT_LIMIT)) return null;
      state.produced[id] = raw.produced[id];
    }
    for (const id of SELLABLE.keys()) {
      if (!inRange(raw.sold[id], CREDIT_LIMIT)) return null;
      state.sold[id] = raw.sold[id];
    }
    for (const { id } of PRODUCTION) {
      const stats = raw.productionStats[id];
      if (!isRecord(stats) || !inRange(stats.activeTicks, Number.MAX_SAFE_INTEGER) ||
          !inRange(stats.starvedTicks, stats.activeTicks)) return null;
      state.productionStats[id] = { activeTicks: stats.activeTicks, starvedTicks: stats.starvedTicks };
    }
    if (state.sold.dust !== state.dustSold) return null;
    return state;
  }

  function canChooseMode(state, id, totalUpgrades = upgrades(state)) {
    return hasMode(id) && totalUpgrades >= MODE_UNLOCK && state.levels[id] > 0;
  }

  function speed(state, device, level = state.levels[device.id]) {
    const rate = state.modes[device.id] === "efficiency" ? 0.05 : 0.10;
    const support = hasMode(device.id) ? 1 + level * rate : 1;
    return device.speed * (1.55 ** level) * support;
  }

  function recipe(state, device) {
    if (state.modes[device.id] !== "efficiency") return device.ratio;
    return device.id === "purifier" ? [21, 20] : [3, 2];
  }

  function cost(state, device) {
    const level = state.levels[device.id];
    return level === LEVEL_CAP ? null : Math.ceil(device.baseCost * (1.7 ** level));
  }

  function sell(state, resource, units) {
    const quantity = Math.min(units, Math.floor((CREDIT_LIMIT - state.credits) / resource.sellPrice));
    if (quantity <= 0) return 0;
    state.stock[resource.id] -= quantity * SCALE;
    state.credits += quantity * resource.sellPrice;
    state.sold[resource.id] = Math.min(CREDIT_LIMIT, state.sold[resource.id] + quantity);
    if (resource.id === "dust") {
      state.dustSold = state.sold.dust;
    }
    return quantity;
  }

  function tick(state, count = 1) {
    if (!inRange(count, TICK_LIMIT)) throw new RangeError("步数必须是 0–288000 之间的整数");
    if (count === 0) return state;

    const intake = Math.round(speed(state, DEVICES[0]) * SCALE / 10);
    const stages = PRODUCTION.filter(({ id }) => state.running[id]).map((device) => {
      // Whole ratio batches keep input and output debits exact across long replays.
      const [inputParts, outputParts] = recipe(state, device);
      return {
        input: device.input,
        output: device.output,
        inputParts,
        outputParts,
        batchLimit: Math.round(speed(state, device) * SCALE / (10 * outputParts)),
        stats: state.productionStats[device.id],
      };
    });
    const saleResource = state.auto.enabled ? SELLABLE.get(state.auto.resource) : null;
    const inventory = state.stock;
    const produced = state.produced;
    for (let i = 0; i < count; i += 1) {
      inventory.waste = Math.min(AMOUNT_LIMIT, inventory.waste + intake);
      state.totalWaste = Math.min(AMOUNT_LIMIT, state.totalWaste + intake);
      produced.waste = state.totalWaste;

      for (const stage of stages) {
        const available = Math.floor(inventory[stage.input] / stage.inputParts);
        const target = Math.min(stage.batchLimit, Math.floor((AMOUNT_LIMIT - inventory[stage.output]) / stage.outputParts));
        const batches = Math.min(available, target);
        if (stage.stats.activeTicks < Number.MAX_SAFE_INTEGER) {
          stage.stats.activeTicks += 1;
          if (available < target) stage.stats.starvedTicks += 1;
        }
        inventory[stage.input] -= batches * stage.inputParts;
        const amount = batches * stage.outputParts;
        inventory[stage.output] += amount;
        produced[stage.output] = Math.min(AMOUNT_LIMIT, produced[stage.output] + amount);
      }
      if (saleResource) {
        const excess = Math.floor(inventory[saleResource.id] / SCALE) - state.auto.reserve;
        if (excess > 0) sell(state, saleResource, excess);
      }
    }
    return state;
  }

  function stageRates(state, boostedId = null, useInventory = false) {
    const output = {};
    const remaining = useInventory ? { ...state.stock } : null;
    for (const device of DEVICES) {
      if (!state.running[device.id]) {
        output[device.output] = 0;
        continue;
      }
      const level = state.levels[device.id] + Number(device.id === boostedId);
      const rated = speed(state, device, level);
      if (!device.input) {
        const intake = Math.round(rated * SCALE / 10);
        const amount = remaining ? Math.min(intake, AMOUNT_LIMIT - remaining[device.output]) : intake;
        output[device.output] = amount;
        if (remaining) remaining[device.output] += amount;
        continue;
      }
      const [inputParts, outputParts] = recipe(state, device);
      const batchLimit = Math.round(rated * SCALE / (10 * outputParts));
      const availableInput = remaining ? remaining[device.input] : output[device.input];
      const outputSpace = remaining ? Math.floor((AMOUNT_LIMIT - remaining[device.output]) / outputParts) : batchLimit;
      const batches = Math.min(batchLimit, Math.floor(availableInput / inputParts), outputSpace);
      const amount = batches * outputParts;
      output[device.output] = amount;
      if (remaining) {
        remaining[device.input] -= batches * inputParts;
        remaining[device.output] += amount;
      }
    }
    return Object.fromEntries(Object.entries(output).map(([id, amount]) => [id, amount * 10 / SCALE]));
  }

  function chooseUpgrade(state, openDevices, predictions, base, selectedDevice) {
    const candidates = openDevices.filter((device) => predictions.has(device.id));
    if (candidates.length === 0) return null;
    const selection = candidates.find(({ id }) => id === selectedDevice);
    function value(candidate) {
      const predicted = predictions.get(candidate.id).steady;
      let points = 0;
      for (const [id, resource] of SELLABLE) {
        points += Math.max(0, predicted[id] - base[id]) * resource.sellPrice;
      }
      return Math.max(points, 0.01) / cost(state, candidate);
    }
    const prioritized = selection ?? candidates.reduce((best, device) => value(device) > value(best) ? device : best);
    const upgradeCost = cost(state, prioritized);
    return {
      id: prioritized.id,
      name: prioritized.name,
      cost: upgradeCost,
      missing: Math.max(0, upgradeCost - state.credits),
    };
  }

  function salePlan(state, resource, nextUpgrade, totalUpgrades) {
    const { id, sellPrice } = resource;
    const available = Math.floor(state.stock[id] / SCALE);
    const max = Math.min(available, Math.floor((CREDIT_LIMIT - state.credits) / sellPrice));
    const downstream = PRODUCTION.find(({ input }) => input === id);
    let reserve = 0;
    if (downstream && totalUpgrades >= downstream.unlockAt) {
      const [inputParts, outputParts] = recipe(state, downstream);
      const seconds = state.running[downstream.id] ? SALE_BUFFER_SECONDS : 4;
      reserve = Math.ceil(speed(state, downstream) * inputParts / outputParts * seconds);
    }
    const availableAfterReserve = Math.max(0, Math.min(max, available - reserve));
    const toAfford = nextUpgrade?.missing ? Math.ceil(nextUpgrade.missing / sellPrice) : 0;
    const fundsUpgrade = toAfford > 0 && toAfford <= availableAfterReserve;
    if (id === "dust") reserve = fundsUpgrade ? 0 : GOAL - state.dustFed;
    const safeQuantity = Math.max(0, Math.min(max, available - reserve));
    const quantity = fundsUpgrade ? toAfford : safeQuantity;
    return {
      max,
      quantity,
      reserve: Math.min(reserve, available),
      revenue: quantity * sellPrice,
      upgrade: fundsUpgrade ? nextUpgrade : null,
    };
  }

  function requestedQuantity(requested, max) {
    if (requested === "one") return Math.min(1, max);
    if (requested === "all") return max;
    return inRange(requested, CREDIT_LIMIT) ? Math.min(requested, max) : null;
  }

  function giorgioStage(fed) {
    return FEEDING_MILESTONES.filter((threshold) => fed >= threshold).length;
  }

  function perform(state, action) {
    if (!isRecord(action)) return { ok: false, message: "无效操作。" };
    const totalUpgrades = upgrades(state);
    if (action.type === "upgrade" || action.type === "toggle") {
      const device = DEVICE_BY_ID.get(action.id);
      if (!device || totalUpgrades < device.unlockAt) return { ok: false, message: "设备尚未开放。" };
      if (action.type === "toggle") {
        if (device.input === null) return { ok: false, message: "废水收集器持续运行。" };
        state.running[device.id] = !state.running[device.id];
        return { ok: true, type: "toggle", id: device.id, enabled: state.running[device.id],
          message: device.name + (state.running[device.id] ? "已启动。" : "已暂停。") };
      }

      const price = cost(state, device);
      if (price === null) return { ok: false, message: "设备已满级。" };
      if (state.credits < price) return { ok: false, message: "信用点不足。" };
      const speedBefore = speed(state, device);
      const actualBefore = stageRates(state, null, true)[device.output];
      state.credits -= price;
      state.levels[device.id] += 1;
      const level = state.levels[device.id];
      return {
        ok: true,
        type: "upgrade",
        id: device.id,
        level,
        speedBefore,
        speedAfter: speed(state, device),
        actualBefore,
        actualAfter: stageRates(state, null, true)[device.output],
        unlocked: MILESTONES.filter(({ at }) => at === totalUpgrades + 1),
        message: device.name + "升至 " + level + " 级。",
      };
    }

    if (action.type === "sell") {
      const resource = SELLABLE.get(action.resource);
      if (!resource || totalUpgrades < resource.unlockAt) {
        return { ok: false, message: "这笔出售无效。" };
      }
      const available = Math.floor(state.stock[resource.id] / SCALE);
      if (available === 0) return { ok: false, message: resource.name + "库存不足 1 " + resource.unit + "。" };
      const requested = requestedQuantity(action.qty, available);
      if (!requested) return { ok: false, message: "请选择要出售的数量。" };
      const quantity = sell(state, resource, requested);
      if (!quantity) return { ok: false, message: "信用点已达上限。" };
      const credits = quantity * resource.sellPrice;
      return { ok: true, type: "sell", resource: resource.id, quantity, credits,
        message: "售出 " + quantity + " " + resource.unit + resource.name + "，收入 " + credits + " 信用点。" };
    }

    if (action.type === "feed") {
      if (totalUpgrades < DEVICE_BY_ID.get("processor").unlockAt) return { ok: false, message: "梦尘提取尚未开放。" };
      if (state.dustFed >= GOAL) return { ok: false, message: "乔治奥已经吃饱了。" };
      const max = Math.min(Math.floor(state.stock.dust / SCALE), GOAL - state.dustFed);
      if (max === 0) return { ok: false, message: "需要至少 1 g 梦尘。" };
      const quantity = requestedQuantity(action.qty, max);
      if (!quantity) return { ok: false, message: "请选择要喂给乔治奥的数量。" };
      const before = state.dustFed;
      state.stock.dust -= quantity * SCALE;
      state.dustFed += quantity;
      const dustFed = state.dustFed;
      return {
        ok: true, type: "feed", quantity, dustFed, stage: giorgioStage(dustFed), won: dustFed === GOAL,
        milestones: FEEDING_MILESTONES.filter((threshold) => threshold > before && threshold <= dustFed),
        message: "乔治奥收下了 " + quantity + " g 梦尘（" + dustFed + " / " + GOAL + " g）。",
      };
    }

    if (action.type === "mode") {
      if (!canChooseMode(state, action.id, totalUpgrades)) return { ok: false, message: "设备模式尚未开放。" };
      const selected = MODES[action.id].find(({ id }) => id === action.mode);
      if (!selected) return { ok: false, message: "请选择已有的设备模式。" };
      state.modes[action.id] = selected.id;
      return { ok: true, type: "mode", id: action.id, mode: selected.id, message: "已切换至「" + selected.name + "」。" };
    }

    if (action.type === "auto") {
      const resource = SELLABLE.get(action.resource);
      if (totalUpgrades < AUTO_UNLOCK || typeof action.enabled !== "boolean" || !resource ||
          totalUpgrades < resource.unlockAt || !inRange(action.reserve, CREDIT_LIMIT)) {
        return { ok: false, message: "自动出售尚未开放或设置无效。" };
      }
      state.auto = { enabled: action.enabled, resource: resource.id, reserve: action.reserve };
      return { ok: true, type: "auto", message: action.enabled ? "自动出售已开启。" : "自动出售已关闭。" };
    }

    return { ok: false, message: "无效操作。" };
  }

  function view(state, { selectedDevice = null } = {}) {
    const totalUpgrades = upgrades(state);
    const support = { filter: state.levels.purifier, culture: state.levels.grower };
    const active = stageRates(state, null, true);
    const steady = stageRates(state);
    const openDevices = DEVICES.filter(({ unlockAt }) => totalUpgrades >= unlockAt);
    const predictions = new Map(openDevices.filter(({ id }) => state.levels[id] < LEVEL_CAP).map(({ id }) => [
      id, { current: stageRates(state, id, true), steady: stageRates(state, id) },
    ]));
    const nextUpgrade = chooseUpgrade(state, openDevices, predictions, steady, selectedDevice);
    const produced = Object.fromEntries(MATERIALS.map(({ id }) => [id, state.produced[id] / SCALE]));
    return {
      resources: RESOURCES.map(({ id, name, unit, sellPrice, unlockAt }) => ({
        id,
        name,
        unit,
        amount: id === "credits" ? state.credits : support[id] ?? state.stock[id] / SCALE,
        unlocked: totalUpgrades >= unlockAt,
        sellPrice,
        sale: sellPrice && totalUpgrades >= unlockAt ? salePlan(state, SELLABLE.get(id), nextUpgrade, totalUpgrades) : null,
      })),
      devices: DEVICES.map((device) => {
        const { id, name, input, output, unlockAt } = device;
        const unlocked = totalUpgrades >= unlockAt;
        const enabled = unlocked && state.running[id];
        const rated = speed(state, device);
        const actualSpeed = active[output];
        const prediction = predictions.get(id);
        const potential = prediction ? speed(state, device, state.levels[id] + 1) : null;
        const options = canChooseMode(state, id, totalUpgrades) ? MODES[id] : null;
        const mode = options ? options.find((option) => option.id === state.modes[id]) : null;
        let status = "累计完成 " + unlockAt + " 次设备升级后开放";
        if (unlocked) {
          if (!enabled) status = "已暂停";
          else if (!input) status = "运行中";
          else if (state.stock[output] >= AMOUNT_LIMIT && actualSpeed === 0) status = "库存已满";
          else if (!actualSpeed) status = "等待原料";
          else if (actualSpeed < rated - 0.0001) status = "原料不足 · 降速";
          else status = "运行中";
        }
        const downstream = prediction ? openDevices.find((other) => other.input === output) : null;
        return {
          id, name, input, output, unlockAt, unlocked, enabled,
          level: state.levels[id],
          toggleable: input !== null,
          speed: rated,
          actualSpeed,
          steadySpeed: steady[output],
          preview: prediction ? {
            speed: potential,
            actualSpeed: prediction.current[output],
            downstream: downstream
              ? { id: downstream.id, name: downstream.name, before: active[downstream.output], after: prediction.current[downstream.output] }
              : null,
          } : null,
          mode: mode ? { ...mode, options } : null,
          cost: cost(state, device),
          status,
        };
      }),
      credits: state.credits,
      upgrades: totalUpgrades,
      totalWaste: state.totalWaste / SCALE,
      dustSold: state.dustSold,
      dustFed: state.dustFed,
      dustProduced: produced.dust,
      giorgioStage: giorgioStage(state.dustFed),
      nextFeedingMilestone: FEEDING_MILESTONES.find((threshold) => threshold > state.dustFed) ?? null,
      nextMilestone: MILESTONES.find(({ at }) => at > totalUpgrades) ?? null,
      nextUpgrade,
      produced,
      sold: { ...state.sold },
      productionStats: Object.fromEntries(Object.entries(state.productionStats).map(([id, stats]) => [id, { ...stats }])),
      goal: GOAL,
      won: state.dustFed >= GOAL,
      auto: { unlocked: totalUpgrades >= AUTO_UNLOCK, ...state.auto },
    };
  }

  const api = { newGame, restore, tick, perform, view };
  globalThis.DreamDustEngine = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
