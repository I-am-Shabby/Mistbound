(() => {
  "use strict";

  const number = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 3 });
  const water = new Intl.NumberFormat("zh-CN", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const detailed = new Intl.NumberFormat("zh-CN", { minimumFractionDigits: 1, maximumFractionDigits: 3 });
  const sellable = ["water", "nutrient", "mushroom", "dust"];
  const scenePositions = { collector: 10, purifier: 30, mixer: 50, grower: 70, processor: 90 };
  const supportHints = { filter: "升级净化机获得，每个提高净化速度。", culture: "升级培养箱获得，每份提高培养速度。" };
  const giorgioMoods = ["乔治奥还在打盹", "乔治奥睁开了眼", "乔治奥笑开了花", "乔治奥吃饱了"];

  const showNumber = value => number.format(value);
  const byId = id => document.getElementById(id);
  const field = (element, name) => element.querySelector(`[data-field="${name}"]`);
  const insufficientInput = status => status === "等待原料" || status === "原料不足 · 降速";
  const rateDelta = delta => `${delta >= 0.0005 ? "＋" : ""}${showNumber(Math.abs(delta) < 0.0005 ? 0 : delta)}`;

  function setText(element, value) {
    const text = String(value);
    if (element && element.textContent !== text) element.textContent = text;
  }

  const dialogIsOpen = dialog => dialog.hasAttribute("open");

  function openDialog(dialog) {
    if (dialogIsOpen(dialog)) return;
    if (typeof dialog.showModal === "function" && typeof dialog.close === "function") {
      dialog.showModal();
      return;
    }
    dialog.classList.add("fallback-dialog");
    dialog.setAttribute("open", "");
    dialog.setAttribute("aria-modal", "true");
  }

  function closeDialog(dialog) {
    if (!dialogIsOpen(dialog)) return;
    if (!dialog.classList.contains("fallback-dialog")) {
      dialog.close();
      return;
    }
    dialog.removeAttribute("open");
    dialog.removeAttribute("aria-modal");
    dialog.dispatchEvent(new Event("close"));
  }

  function makeDevice(device, list, output, sharedWaterSale) {
    const card = document.createElement("article");
    card.className = "device";
    card.dataset.device = device.id;
    card.innerHTML = `
      <div class="device__control">
        <div class="device__operation">
          <h3 data-field="name"></h3>
          <p data-field="status"></p>
        </div>
        <div class="device__buttons">
          <button type="button" class="primary" data-action="toggle">启动</button>
          <button type="button" data-action="upgrade">升级</button>
        </div>
      </div>
      <details class="device__inspect">
        <summary>设备详情</summary>
        <p class="device__formula"><span data-field="level"></span> · <span data-field="recipe"></span></p>
        <p class="device__speed" data-field="speed"></p>
        <p class="device__formula" data-field="preview"></p>
        <div class="device__mode" data-field="mode-controls" hidden>
          <label>设备模式 <select data-action="mode"></select></label>
          <p class="device__formula" data-field="mode-description"></p>
        </div>
      </details>`;
    const toggle = card.querySelector('[data-action="toggle"]');
    const upgrade = card.querySelector('[data-action="upgrade"]');
    toggle.dataset.deviceId = device.id;
    upgrade.dataset.deviceId = device.id;
    let shortcut;
    if (output?.id === "water" && sharedWaterSale) {
      card.querySelector(".device__buttons").append(sharedWaterSale.parentElement);
    } else if (output?.sellPrice) {
      shortcut = document.createElement("button");
      shortcut.type = "button";
      shortcut.className = "trade-shortcut";
      shortcut.dataset.action = "open-sale";
      shortcut.dataset.resourceId = output.id;
      shortcut.textContent = `出售${output.name}`;
      upgrade.after(shortcut);
    }
    const mode = card.querySelector('[data-action="mode"]');
    mode.dataset.deviceId = device.id;
    list.append(card);
    return {
      card, toggle, upgrade,
      name: field(card, "name"), level: field(card, "level"), status: field(card, "status"),
      recipe: field(card, "recipe"), speed: field(card, "speed"), preview: field(card, "preview"),
      mode, modeControls: field(card, "mode-controls"), modeDescription: field(card, "mode-description"),
      shortcut, inspect: card.querySelector(".device__inspect")
    };
  }

  function makeResource(resource, list) {
    const item = document.createElement("div");
    item.className = "resource";
    item.dataset.resource = resource.id;
    if (resource.id === "water") {
      item.id = "water-stock";
      item.tabIndex = -1;
    }
    item.innerHTML = `
      <div class="resource__label"><span class="resource__dot" aria-hidden="true"></span><span data-field="name"></span></div>
      <span class="resource__amount" data-field="amount"></span>
      <p class="resource__hint" data-field="hint" hidden></p>
      <div class="resource__sales" data-field="sales">
        <p data-field="price"></p>
        <div class="resource__actions">
          <button type="button" data-action="open-sale">出售</button>
        </div>
      </div>`;
    const sale = item.querySelector('[data-action="open-sale"]');
    sale.dataset.resourceId = resource.id;
    if (resource.id === "water") {
      field(item, "name").id = "water-stock-name";
      item.setAttribute("role", "group");
      item.setAttribute("aria-labelledby", "water-stock-name");
    }
    list.append(item);
    return {
      item, sale,
      amount: field(item, "amount"), name: field(item, "name"), hint: field(item, "hint"),
      sales: field(item, "sales"), price: field(item, "price")
    };
  }

  function mount(handleAction) {
    const ui = Object.fromEntries([
      "credits", "waste-intake", "waste-rate", "waste-step", "waste-total",
      "stage-list", "resource-list", "next-milestone", "upgrade-count",
      "station-status", "goal-display", "goal-progress", "goal-message",
      "save-status", "offline-report", "offline-banner", "auto-locked", "auto-settings",
      "auto-enabled", "auto-resource", "auto-reserve", "auto-reserve-unit",
      "station-scene", "quick-trade", "quick-stock", "sale-dialog", "sale-title",
      "sale-quantity", "sale-quantity-text", "sale-summary", "sale-recommendation",
      "sale-confirm", "giorgio", "giorgio-threshold", "feed-button", "feed-all-button",
      "offline-details", "motion-toggle", "fx-layer", "bottleneck-text", "current-line", "quick-upgrade", "cargo-dialog"
    ].map(id => [id, byId(id)]));
    const deviceNodes = new Map();
    const resourceNodes = new Map();
    const autoOptions = new Map();
    const sceneNodes = new Map(Array.from(
      document.querySelectorAll('[data-action="select-device"]'),
      button => [button.dataset.deviceId, { button, status: button.querySelector('[data-scene-field="status"]') }]
    ));
    const flashes = new WeakMap();
    let selected = "purifier";
    let latestView;
    let latestResources = new Map();
    let saleResourceId;
    let saleOrigin;
    let cargoOrigin;
    let lastAutoSale = 0;
    let autoTotal = 0;
    let autoReward;
    let stationRun = 0;
    let statusTimeout;
    const mobileActions = document.querySelector(".mobile-actions");
    const motionQuery = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
    let motionPreference;
    try {
      const stored = localStorage.getItem("dream-dust-reduce-motion");
      if (stored === "true" || stored === "false") motionPreference = stored === "true";
    } catch {}

    function applyMotionPreference() {
      const reduced = motionPreference ?? motionQuery.matches;
      document.documentElement.dataset.reducedMotion = String(reduced);
      if (ui["motion-toggle"]) ui["motion-toggle"].checked = reduced;
    }

    ui["motion-toggle"]?.addEventListener("change", event => {
      motionPreference = event.target.checked;
      try { localStorage.setItem("dream-dust-reduce-motion", String(motionPreference)); } catch {}
      applyMotionPreference();
    });
    if (typeof motionQuery.addEventListener === "function") motionQuery.addEventListener("change", applyMotionPreference);
    else if (typeof motionQuery.addListener === "function") motionQuery.addListener(applyMotionPreference);
    applyMotionPreference();

    function saleMax(resource) {
      return resource?.sale?.max ?? Math.floor(resource?.amount ?? 0);
    }

    function paintSale(reset = false) {
      const resource = latestResources.get(saleResourceId);
      if (!resource) return;
      const slider = ui["sale-quantity"];
      const max = saleMax(resource);
      const recommendation = resource.sale;
      const amount = reset ? (recommendation?.quantity ?? max) : Number(slider.value);
      if (slider.max !== String(max)) slider.max = max;
      if (reset || amount > max) slider.value = Math.max(0, Math.min(max, amount));
      const chosen = Number(slider.value);
      setText(ui["sale-title"], `出售${resource.name}`);
      setText(ui["sale-quantity-text"], `${showNumber(chosen)} ${resource.unit}`);
      setText(ui["sale-summary"], `收入 ${showNumber(chosen * resource.sellPrice)} 信用点 · 交易后剩余 ${showNumber(Math.max(0, resource.amount - chosen))} ${resource.unit}`);
      if (recommendation) {
        let reason;
        const reserve = showNumber(recommendation.reserve);
        const upgrade = recommendation.upgrade;
        if (recommendation.quantity === 0) {
          reason = `建议先保留 ${reserve} ${resource.unit} 供生产，你仍可手动出售。`;
        } else if (upgrade && upgrade.missing > 0 && recommendation.revenue >= upgrade.missing) {
          reason = `建议卖 ${showNumber(recommendation.quantity)} ${resource.unit}，凑够${upgrade.name}升级所需的信用点，尽量给生产留 ${reserve} ${resource.unit}。`;
        } else {
          reason = `建议卖 ${showNumber(recommendation.quantity)} ${resource.unit}，至少保留 ${reserve} ${resource.unit} 供后续使用。`;
        }
        if (resource.id === "dust") {
          reason = `建议卖 ${showNumber(recommendation.quantity)} ${resource.unit}。留下的梦尘也可用来喂乔治奥。`;
          if (upgrade && upgrade.missing > 0 && recommendation.revenue >= upgrade.missing) {
            reason = `卖 ${showNumber(recommendation.quantity)} ${resource.unit} 可凑够${upgrade.name}的升级费用。也可留下梦尘喂乔治奥。`;
          }
        }
        setText(ui["sale-recommendation"], reason);
      }
      ui["sale-confirm"].disabled = chosen < 1 || chosen > max;
    }

    function openSale(id, origin) {
      const resource = latestResources.get(id);
      if (!resource?.unlocked || !resource.sellPrice || !saleMax(resource)) return;
      saleResourceId = id;
      saleOrigin = origin;
      paintSale(true);
      openDialog(ui["sale-dialog"]);
      ui["sale-quantity"].focus();
    }

    ui["sale-quantity"]?.addEventListener("input", () => paintSale());
    ui["sale-dialog"]?.addEventListener("close", () => {
      if (dialogIsOpen(ui["sale-dialog"])) return;
      saleResourceId = undefined;
      const origin = saleOrigin;
      saleOrigin = undefined;
      const upgrade = deviceNodes.get(selected)?.upgrade;
      const scene = sceneNodes.get(selected)?.button;
      const closeCargo = ui["cargo-dialog"].querySelector('[data-action="close-cargo"]');
      const candidates = dialogIsOpen(ui["cargo-dialog"]) ? [origin, closeCargo] : [origin, upgrade, scene];
      const target = candidates.find(node => node?.isConnected && !node.disabled && node.getClientRects().length);
      if (!target) return;
      target.focus({ preventScroll: true });
      const { top, bottom } = target.getBoundingClientRect();
      const availableBottom = mobileActions?.getClientRects().length ? mobileActions.getBoundingClientRect().top : window.innerHeight;
      if (top < 0 || bottom > availableBottom) target.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    });

    ui["cargo-dialog"].addEventListener("close", () => {
      if (cargoOrigin?.isConnected) cargoOrigin.focus({preventScroll: true});
    });

    document.addEventListener("keydown", event => {
      const dialogs = [ui["sale-dialog"], ui["cargo-dialog"]];
      const dialog = dialogs.find(dialogIsOpen);
      if (!dialog || !dialog.classList.contains("fallback-dialog")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeDialog(dialog);
      } else if (event.key === "Tab") {
        const controls = Array.from(dialog.querySelectorAll("button, input, select")).filter(control =>
          !control.disabled && control.getClientRects().length);
        const boundary = event.shiftKey ? controls[0] : controls[controls.length - 1];
        if (controls.length && (document.activeElement === boundary || !dialog.contains(document.activeElement))) {
          event.preventDefault();
          (event.shiftKey ? controls[controls.length - 1] : controls[0]).focus();
        }
      }
    });

    document.addEventListener("click", event => {
      const button = event.target.closest("button[data-action]");
      if (!button || button.disabled) return;
      const { action, deviceId, resourceId, qty } = button.dataset;
      switch (action) {
        case "save":
          handleAction({ type: "save" });
          break;
        case "reset":
          if (window.confirm("要重开游戏吗？本机已有进度会被清除。")) handleAction({ type: "reset" });
          break;
        case "upgrade":
        case "toggle":
          handleAction({ type: action, id: deviceId });
          break;
        case "select-device":
          selected = deviceId;
          if (latestView) render(latestView);
          handleAction({ type: "select-device", id: selected });
          break;
        case "open-cargo":
          cargoOrigin = button;
          openDialog(ui["cargo-dialog"]);
          ui["cargo-dialog"].querySelector('[data-action="close-cargo"]').focus();
          break;
        case "close-cargo":
          closeDialog(ui["cargo-dialog"]);
          break;
        case "open-sale":
          openSale(resourceId, button);
          break;
        case "close-sale":
          closeDialog(ui["sale-dialog"]);
          break;
        case "confirm-sale": {
          const quantity = Number(ui["sale-quantity"].value);
          if (!saleResourceId || quantity < 1) break;
          const resource = saleResourceId;
          closeDialog(ui["sale-dialog"]);
          handleAction({ type: "sell", resource, qty: quantity });
          break;
        }
        case "feed":
          handleAction({ type: "feed", qty: qty === "all" ? "all" : "one" });
          break;
      }
    });

    ui["stage-list"].addEventListener("change", event => {
      const select = event.target.closest('select[data-action="mode"]');
      if (select) handleAction({ type: "mode", id: select.dataset.deviceId, mode: select.value });
    });

    function changeAuto() {
      const reserve = ui["auto-reserve"].valueAsNumber;
      handleAction({
        type: "auto",
        enabled: ui["auto-enabled"].checked,
        resource: ui["auto-resource"].value,
        reserve: Number.isFinite(reserve) ? Math.min(1_000_000_000, Math.max(0, Math.trunc(reserve))) : 0
      });
    }

    for (const control of [ui["auto-enabled"], ui["auto-resource"], ui["auto-reserve"]]) {
      control.addEventListener("change", changeAuto);
    }

    function render(view) {
      const resources = new Map(view.resources.map(resource => [resource.id, resource]));
      latestView = view;
      latestResources = resources;
      const scene = ui["station-scene"];
      const machinePosition = `${scenePositions[selected] ?? 30}%`;
      if (scene.style.getPropertyValue("--machine-spot") !== machinePosition) {
        scene.style.setProperty("--machine-spot", machinePosition);
      }
      const collector = view.devices.find(device => device.id === "collector");
      const purifier = view.devices.find(device => device.id === "purifier");
      const waste = resources.get("waste");
      setText(ui.credits, showNumber(view.credits));
      if (waste) {
        const speed = collector?.speed ?? 1;
        setText(ui["waste-intake"], water.format(view.totalWaste));
        setText(ui["waste-rate"], `流入 ＋${detailed.format(speed)} mL/s`);
        setText(ui["waste-step"], `＋${detailed.format(speed / 10)} mL / 100 ms`);
        setText(ui["waste-total"], water.format(view.totalWaste));
        const status = ui["station-status"];
        if (view.totalWaste > 0 && status.hasAttribute("data-starting")) {
          status.removeAttribute("data-starting");
          if (!purifier.enabled) {
            setText(status, "启动净化机，开始生产纯净水。");
          } else {
            setText(status, "收集器正在进水。");
          }
        }
      }

      const upcoming = view.nextMilestone;
      setText(ui["next-milestone"], upcoming ? `再升 ${upcoming.at - view.upgrades} 次 · ${upcoming.name}` : "产线全部接通");
      setText(ui["upgrade-count"], `已升级 ${showNumber(view.upgrades)} 次`);
      const currentLine = [...view.devices].reverse().find(device => device.unlocked);
      setText(ui["current-line"], currentLine ? `当前产线 · ${resources.get(currentLine.output)?.name ?? currentLine.name}` : "");
      const blocked = view.devices.find(device => device.unlocked && device.enabled &&
        (insufficientInput(device.status) || device.status === "库存已满"));
      let bottleneck = "";
      if (blocked) {
        const material = resources.get(blocked.input)?.name ?? "原料";
        if (blocked.status === "等待原料") bottleneck = `${blocked.name}等待${material}`;
        else if (insufficientInput(blocked.status)) bottleneck = `${blocked.name}因${material}不足而降速`;
        else bottleneck = `${resources.get(blocked.output)?.name ?? "产物"}库存已满`;
      }
      setText(ui["bottleneck-text"], bottleneck);
      if (ui["bottleneck-text"]) ui["bottleneck-text"].hidden = !blocked;
      if (ui["quick-upgrade"]) {
        const upgrade = view.nextUpgrade;
        ui["quick-upgrade"].hidden = !upgrade;
        if (upgrade) {
          ui["quick-upgrade"].dataset.deviceId = upgrade.id;
          ui["quick-upgrade"].disabled = upgrade.missing > 0;
          setText(ui["quick-upgrade"], `升级${upgrade.name} · ${showNumber(upgrade.cost)} 点`);
        }
      }

      for (const device of view.devices) {
        const output = resources.get(device.output);
        const input = resources.get(device.input);
        if (!deviceNodes.has(device.id)) deviceNodes.set(device.id, makeDevice(device, ui["stage-list"], output, ui["quick-trade"]));
        const node = deviceNodes.get(device.id);
        node.card.dataset.locked = String(!device.unlocked);
        node.card.hidden = device.id !== selected;
        node.status.dataset.running = String(device.status === "运行中");
        let sceneState = "idle";
        if (!device.unlocked) sceneState = "locked";
        else if (device.status === "原料不足 · 降速") sceneState = "limited";
        else if (insufficientInput(device.status) || device.status === "库存已满") sceneState = "starved";
        else if (device.enabled) sceneState = "running";
        const sceneNode = sceneNodes.get(device.id);
        if (sceneNode) {
          sceneNode.button.dataset.state = sceneState;
          const following = view.devices.find(next => next.input === device.output);
          let flow = "stopped";
          if (following && following.actualSpeed > 0) {
            flow = following.actualSpeed < following.speed - 0.0001 ? "limited" : "running";
          }
          if (sceneNode.button.dataset.flow !== flow) sceneNode.button.dataset.flow = flow;
          sceneNode.button.setAttribute("aria-pressed", String(device.id === selected));
          const intake = device.id === "collector" ? `＋${showNumber(device.speed)} mL/s` : "";
          setText(sceneNode.status, intake || (device.id === selected && device.unlocked ? device.status : ""));
          const status = device.unlocked ? device.status : `再升 ${device.unlockAt - view.upgrades} 次解锁`;
          const label = `${device.name}，${status}${intake ? `，${intake}` : ""}`;
          if (sceneNode.button.getAttribute("aria-label") !== label) sceneNode.button.setAttribute("aria-label", label);
          if (device.id === "collector") {
            const fill = Math.min(88, 10 + Math.log1p(waste.amount) * 20);
            const waterLevel = `${Math.round(100 - fill)}%`;
            if (sceneNode.button.style.getPropertyValue("--tank-water") !== waterLevel) sceneNode.button.style.setProperty("--tank-water", waterLevel);
          }
        }
        setText(node.name, device.name);
        setText(node.level, device.unlocked ? `等级 ${showNumber(device.level)}` : "待开放");
        const live = device.enabled && output ? ` · ${showNumber(device.actualSpeed ?? device.speed)} ${output.unit}/s` : "";
        const status = device.id === "collector" ? `罐内 ${water.format(waste.amount)} mL${live}` : `${device.status}${live}`;
        setText(node.status, device.unlocked ? status : `再升 ${device.unlockAt - view.upgrades} 次解锁`);
        node.inspect.hidden = !device.unlocked;
        setText(node.recipe, input && output ? `${input.name} → ${output.name}` : output ? `持续接收${output.name}` : "—");
        const actual = device.actualSpeed ?? (device.enabled ? device.speed : 0);
        const unit = output?.unit ?? "单位";
        setText(node.speed, device.unlocked && output ? `实际 ${showNumber(actual)} · 额定 ${showNumber(device.speed)} ${unit}/s` : "");
        if (device.unlocked && device.preview) {
          const predicted = device.preview.actualSpeed;
          const delta = predicted - actual;
          let reason = "";
          if (!device.enabled) reason = " · 设备已暂停";
          else if (device.status === "库存已满") reason = " · 库存已满";
          else if (predicted < device.preview.speed - 0.0001) reason = " · 受上游供料限制";
          const downstream = device.preview.downstream;
          let downstreamText = "";
          if (downstream && Math.abs(downstream.after - downstream.before) >= 0.0005) {
            const next = view.devices.find(item => item.id === downstream.id);
            const nextUnit = resources.get(next?.output)?.unit ?? "单位";
            downstreamText = ` · ${downstream.name} ${showNumber(downstream.before)} → ${showNumber(downstream.after)} ${nextUnit}/s`;
          }
          setText(node.preview, device.enabled
            ? `升级后实际 ${showNumber(actual)} → ${showNumber(predicted)} ${unit}/s（${rateDelta(delta)}）${reason}${downstreamText}`
            : `启动后的额定产能 ${showNumber(device.speed)} → ${showNumber(device.preview.speed)} ${unit}/s`);
        } else {
          setText(node.preview, "");
        }
        node.preview.hidden = !device.preview;
        node.toggle.hidden = !device.toggleable || !device.unlocked;
        node.toggle.disabled = !device.unlocked;
        node.toggle.classList.toggle("primary", !device.enabled);
        const verb = device.enabled ? "暂停" : "启动";
        setText(node.toggle, device.id === "purifier" && !device.enabled ? "启动净化" : verb);
        node.toggle.setAttribute("aria-label", `${verb}${device.name}`);
        node.upgrade.hidden = !device.unlocked;
        node.upgrade.disabled = !device.unlocked || typeof device.cost !== "number" || view.credits < device.cost;
        const costText = typeof device.cost === "number" ? ` · ${showNumber(device.cost)} 点` : " · 已满级";
        setText(node.upgrade, `升级${costText}`);
        node.upgrade.setAttribute("aria-label", `升级${device.name}${costText}`);
        if (node.shortcut) {
          node.shortcut.hidden = !device.unlocked;
          node.shortcut.disabled = saleMax(output) < 1;
        }
        const mode = device.mode;
        node.modeControls.hidden = !device.unlocked || !mode;
        if (mode) {
          if (!node.mode.options.length) {
            for (const option of mode.options) node.mode.add(new Option(option.name, option.id));
          }
          if (node.mode.value !== mode.id) node.mode.value = mode.id;
          setText(node.modeDescription, mode.options.find(option => option.id === mode.id)?.description ?? "");
        }
      }

      for (const resource of view.resources) {
        if (!resourceNodes.has(resource.id)) resourceNodes.set(resource.id, makeResource(resource, ui["resource-list"]));
        const node = resourceNodes.get(resource.id);
        const canSell = sellable.includes(resource.id) && Number.isFinite(resource.sellPrice) && resource.sellPrice > 0;
        node.item.dataset.locked = String(!resource.unlocked);
        setText(node.name, resource.name);
        const amount = resource.id === "waste" ? water.format(resource.amount) : showNumber(resource.amount);
        setText(node.amount, resource.unlocked ? resource.unit ? `${amount} ${resource.unit}` : amount : "未开放");
        const supportHint = supportHints[resource.id];
        node.hint.hidden = !resource.unlocked || !supportHint;
        if (supportHint) setText(node.hint, supportHint);
        node.sales.hidden = !canSell || !resource.unlocked;
        node.sale.disabled = !resource.unlocked || saleMax(resource) < 1;
        if (canSell) {
          const saleUnit = resource.unit || "单位";
          setText(node.price, `${showNumber(resource.sellPrice)} 点 / ${saleUnit}`);
          node.sale.setAttribute("aria-label", `出售${resource.name}`);
        }
      }

      const pureWater = resources.get("water");
      if (pureWater) {
        setText(ui["quick-stock"], `${water.format(pureWater.amount)} ${pureWater.unit}`);
        if (ui["quick-trade"]) {
          const quick = ui["quick-trade"];
          quick.disabled = saleMax(pureWater) < 1;
          quick.classList.toggle("primary", purifier.enabled && !quick.disabled && view.credits < purifier.cost);
          quick.parentElement.hidden = selected !== "purifier";
        }
      }
      if (dialogIsOpen(ui["sale-dialog"])) paintSale();

      const dust = resources.get("dust");
      const dustUnit = dust?.unit ?? "g";
      const dustFed = view.dustFed ?? 0;
      setText(ui["goal-display"], `${showNumber(dustFed)} / ${showNumber(view.goal)} ${dustUnit}`);
      if (ui["goal-progress"].max !== view.goal) ui["goal-progress"].max = view.goal;
      const goalValue = Math.min(dustFed, view.goal);
      if (ui["goal-progress"].value !== goalValue) ui["goal-progress"].value = goalValue;
      setText(ui["goal-message"], view.won ? "游戏胜利 · 乔治奥吃饱了" : (giorgioMoods[view.giorgioStage] ?? giorgioMoods[0]));
      setText(ui["giorgio-threshold"], view.won ? "" : `再喂 ${(view.nextFeedingMilestone ?? 33) - dustFed} ${dustUnit}，看看乔治奥的反应`);
      if (ui.giorgio) ui.giorgio.dataset.mood = String(view.giorgioStage ?? 0);
      const feedable = Math.min(Math.floor(dust?.amount ?? 0), Math.max(0, view.goal - dustFed));
      if (ui["feed-button"]) ui["feed-button"].disabled = feedable < 1;
      if (ui["feed-all-button"]) {
        ui["feed-all-button"].disabled = feedable < 1;
        setText(ui["feed-all-button"], feedable > 0 ? `喂养 ${showNumber(feedable)} ${dustUnit}` : "喂养现有梦尘");
      }

      const auto = view.auto;
      ui["auto-locked"].hidden = auto.unlocked;
      ui["auto-settings"].hidden = !auto.unlocked;
      if (auto.unlocked) {
        for (const id of sellable) {
          const resource = resources.get(id);
          if (!resource?.unlocked || autoOptions.has(id)) continue;
          const option = new Option(resource.name, id);
          ui["auto-resource"].add(option);
          autoOptions.set(id, option);
        }
        if (ui["auto-enabled"].checked !== auto.enabled) ui["auto-enabled"].checked = auto.enabled;
        if (document.activeElement !== ui["auto-resource"] && ui["auto-resource"].value !== auto.resource) {
          ui["auto-resource"].value = auto.resource;
        }
        if (document.activeElement !== ui["auto-reserve"] && ui["auto-reserve"].value !== String(auto.reserve)) {
          ui["auto-reserve"].value = auto.reserve;
        }
        const reserveUnit = resources.get(auto.resource)?.unit;
        setText(ui["auto-reserve-unit"], reserveUnit ? `单位 ${reserveUnit}` : "");
      }
    }

    function flash(node, kind) {
      if (!node) return;
      window.clearTimeout(flashes.get(node));
      delete node.dataset.flash;
      if (document.documentElement.dataset.reducedMotion !== "true") void node.offsetWidth;
      node.dataset.flash = kind;
      flashes.set(node, window.setTimeout(() => delete node.dataset.flash, 1450));
    }

    function addReward(message, kind, origin) {
      const layer = ui["fx-layer"];
      if (!layer || document.documentElement.dataset.reducedMotion === "true") return null;
      const reward = document.createElement("span");
      reward.className = "fx-reward";
      reward.dataset.fxKind = kind;
      reward.setAttribute("aria-hidden", "true");
      reward.textContent = message;
      const rect = origin?.getBoundingClientRect();
      const left = rect && rect.top >= 0 && rect.top < window.innerHeight ?
        Math.min(window.innerWidth - 16, Math.max(16, rect.left + rect.width / 2)) : window.innerWidth / 2;
      const top = rect && rect.top >= 0 && rect.top < window.innerHeight ? Math.max(56, rect.top - 8) : 74;
      reward.style.setProperty("--fx-x", `${left}px`);
      reward.style.setProperty("--fx-y", `${top}px`);
      layer.append(reward);
      window.setTimeout(() => reward.remove(), kind === "victory" ? 2000 : 1350);
      return reward;
    }

    function highlightDevice(id, kind) {
      flash(sceneNodes.get(id)?.button, kind);
      flash(deviceNodes.get(id)?.card, kind);
    }

    function event(message, detail = {}) {
      if (message) {
        ui["station-status"].removeAttribute("data-starting");
        setText(ui["station-status"], message);
        window.clearTimeout(statusTimeout);
        statusTimeout = window.setTimeout(() => setText(ui["station-status"], ""), 4500);
      }
      switch (detail.type) {
        case "sell": {
          const resource = latestResources.get(detail.resource);
          const origin = saleOrigin ?? resourceNodes.get(detail.resource)?.item;
          const earned = Number(detail.credits) || 0;
          if (earned > 0) addReward(`＋${showNumber(earned)} 信用点`, "sell", origin);
          flash(resourceNodes.get(detail.resource)?.item, "sell");
          if (resource?.id === "water") flash(ui["quick-trade"], "sell");
          break;
        }
        case "auto-sale": {
          const now = Date.now();
          const earned = Number(detail.credits) || 0;
          if (now - lastAutoSale > 1250 || !autoReward?.isConnected) autoTotal = 0;
          autoTotal += earned;
          lastAutoSale = now;
          const label = `自动出售 ＋${showNumber(autoTotal)} 信用点`;
          if (autoReward?.isConnected) setText(autoReward, label);
          else if (earned > 0) autoReward = addReward(label, "auto-sale", ui.credits);
          flash(ui.credits, "auto-sale");
          break;
        }
        case "upgrade": {
          const device = latestView?.devices.find(item => item.id === detail.id);
          const output = latestResources.get(device?.output);
          const delta = detail.actualAfter - detail.actualBefore;
          const target = sceneNodes.get(detail.id)?.button;
          if (output && Number.isFinite(delta)) {
            const change = Math.abs(delta) < 0.0005 ? "实际产出不变" : `实际产出 ${rateDelta(delta)} ${output.unit}/s`;
            addReward(change, "upgrade", target);
            if (document.documentElement.dataset.reducedMotion === "true") {
              setText(ui["station-status"], `${message ?? ""} ${change}`.trim());
            }
          }
          highlightDevice(detail.id, "upgrade");
          const currentStation = stationRun;
          for (const milestone of detail.unlocked ?? []) {
            const next = latestView?.devices.find(item => item.unlockAt === milestone.at);
            const target = next ? sceneNodes.get(next.id)?.button : ui["auto-settings"];
            if (next?.input) {
              const upstream = latestView.devices.find(item => item.output === next.input);
              if (upstream) highlightDevice(upstream.id, "unlock");
            }
            const reveal = () => {
              if (currentStation !== stationRun) return;
              if (next) highlightDevice(next.id, "unlock");
              else flash(target, "unlock");
              addReward(milestone.name + "已解锁", "unlock", target);
            };
            if (document.documentElement.dataset.reducedMotion === "true") reveal();
            else window.setTimeout(reveal, 220);
          }
          break;
        }
        case "first-dust":
          highlightDevice("processor", "first-dust");
          flash(resourceNodes.get("dust")?.item, "first-dust");
          addReward("第一克梦尘", "first-dust", sceneNodes.get("processor")?.button);
          break;
        case "feed": {
          const thresholds = detail.milestones ?? [];
          const thresholdText = thresholds.map(amount => `${amount} g`).join("、");
          if (thresholdText) setText(ui["station-status"], `${message ?? ""} 已达到 ${thresholdText} 喂养阈值。`.trim());
          const kind = detail.won ? "victory" : "feed";
          const label = detail.won ? "喂养完成 · 游戏胜利" :
            thresholdText ? `乔治奥更兴奋了 · ${thresholdText}` : `喂养 ＋${showNumber(detail.quantity)} g`;
          flash(ui.giorgio, kind);
          addReward(label, kind, ui.giorgio);
          break;
        }
        case "reset":
          stationRun++;
          selected = "purifier";
          closeDialog(ui["sale-dialog"]);
          saleResourceId = undefined;
          saleOrigin = undefined;
          autoOptions.clear();
          ui["auto-resource"].textContent = "";
          autoTotal = 0;
          lastAutoSale = 0;
          autoReward = undefined;
          ui["fx-layer"].textContent = "";
          for (const node of document.querySelectorAll("[data-flash]")) {
            window.clearTimeout(flashes.get(node));
            delete node.dataset.flash;
          }
          break;
      }
    }

    function setOffline(report) {
      const banner = ui["offline-banner"];
      const details = ui["offline-details"];
      ui["offline-report"].hidden = !report;
      if (!report || typeof report === "string") {
        setText(banner, report ?? "");
        banner.hidden = !report;
        if (details) details.hidden = true;
        return;
      }
      const seconds = Math.max(0, Math.floor(report.seconds ?? 0));
      const duration = typeof report.time === "string" ? report.time :
        seconds >= 3600 ? `${Math.floor(seconds / 3600)} 小时 ${Math.floor(seconds % 3600 / 60)} 分钟` :
        seconds >= 60 ? `${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒` : `${seconds} 秒`;
      setText(banner, `离线结算 · ${duration}${report.capped ? "（最多结算 8 小时）" : ""}`);
      banner.hidden = false;
      if (!details) return;
      details.hidden = false;
      const resources = new Map(Array.isArray(report.resources) ?
        report.resources.map(resource => [resource.id, resource]) : latestResources);
      const lines = [
        ["生产", report.produced], ["出售", report.sold]
      ].map(([label, amounts]) => {
        const values = Object.entries(amounts ?? {}).filter(([, amount]) => amount > 0).map(([id, amount]) => {
          const resource = resources.get(id);
          return `${resource?.name ?? id} ${showNumber(amount)} ${resource?.unit ?? ""}`.trim();
        });
        return `${label}：${values.join("、") || "无"}`;
      });
      lines.push(`信用点收入：＋${showNumber(report.creditGain ?? 0)}`);
      if (report.bottlenecks?.length) {
        const bottlenecks = report.bottlenecks.map(device => typeof device === "string" ?
          device : `${device.name}${device.status ? " " + device.status : ""}`);
        lines.push(`产线瓶颈：${bottlenecks.join("、")}`);
      }
      if (report.firstDust) lines.push("离线期间获得了第一克梦尘。");
      details.textContent = "";
      details.append(...lines.map(line => {
        const p = document.createElement("p");
        p.textContent = line;
        return p;
      }));
    }

    return { render, event, setOffline, setSaved: message => setText(ui["save-status"], message) };
  }

  globalThis.DreamDustView = Object.freeze({ mount });
})();
