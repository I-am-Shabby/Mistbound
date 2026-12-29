function createTowerControls(onResumeOrMapChanged = () => {}) {
  const defaults = {
    left: "KeyA", right: "KeyD", down: "KeyS", jump: "Space",
    attack: "KeyJ", dive: null, dash: "KeyK", charge: "KeyL", arc: "KeyI",
  };
  const labels = {
    left: "向左移动", right: "向右移动", down: "下方向", jump: "跳跃",
    attack: "普通攻击", dive: "下劈快捷键", dash: "闪步", charge: "蓄力斩", arc: "弧光斩",
  };
  const keyNames = {
    Space: "空格", ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓",
    ShiftLeft: "左 Shift", ShiftRight: "右 Shift", Backspace: "退格",
    PageUp: "Page Up", PageDown: "Page Down", Backquote: "`", BracketLeft: "[",
    BracketRight: "]", Backslash: "\\", Comma: ",", Equal: "=", Minus: "-",
    Period: ".", Quote: "'", Semicolon: ";", Slash: "/", NumpadAdd: "小键盘 +",
    NumpadSubtract: "小键盘 -", NumpadMultiply: "小键盘 *",
    NumpadDivide: "小键盘 /", NumpadDecimal: "小键盘 .",
  };
  const storageKey = "ember-clocktower-keyboard-v1";
  const actions = Object.keys(defaults);
  const bindings = { ...defaults };
  const input = { held: new Set(), pressed: new Set() };
  const sources = new Map();
  const rowButtons = new Map();
  const get = (id) => document.getElementById(id);
  const dialog = get("bindings");
  const rows = get("binding-rows");
  const status = get("binding-status");
  const confirm = get("binding-confirm");
  const swap = get("binding-swap");
  const cancel = get("binding-cancel");
  const settings = get("settings");
  const close = get("binding-close");
  const reset = get("binding-reset");
  const touchButtons = [...document.querySelectorAll("[data-action]")];
  let capture = null;
  let pending = null;
  let returnFocus = null;
  let layout = null;

  function validCode(code) {
    return typeof code === "string"
      && /^(Key[A-Z]|Digit[0-9]|Arrow(Left|Right|Up|Down)|Space|Shift(Left|Right)|Backspace|Delete|Home|End|Page(Up|Down)|Insert|Numpad([0-9]|Add|Subtract|Multiply|Divide|Decimal)|Backquote|Bracket(Left|Right)|Backslash|Comma|Equal|IntlBackslash|IntlRo|IntlYen|Minus|Period|Quote|Semicolon|Slash)$/.test(code);
  }

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    const codes = actions.map((action) => saved?.[action]);
    const assigned = codes.filter((code) => code !== null);
    if (codes.every((code, index) => validCode(code) || (actions[index] === "dive" && code === null))
      && new Set(assigned).size === assigned.length) {
      actions.forEach((action, index) => { bindings[action] = codes[index]; });
    }
  } catch {
    // Keep the playable defaults when storage is unavailable or unreadable.
  }

  function keyName(code) {
    if (code === null) return "未绑定";
    if (!code) return "";
    if (/^Numpad[0-9]$/.test(code)) return `小键盘 ${code.slice(-1)}`;
    return layout?.get(code)?.trim().toUpperCase() || keyNames[code]
      || code.replace(/^Key|^Digit/, "");
  }

  function keyLabel(action) {
    return keyName(bindings[action]);
  }

  function paintTouch() {
    for (const button of touchButtons) {
      button.classList.toggle("is-pressed", input.held.has(button.dataset.action));
    }
  }

  function clear() {
    sources.clear();
    input.held.clear();
    input.pressed.clear();
    paintTouch();
  }

  function down(source, action) {
    if (sources.has(source)) return;
    sources.set(source, action);
    if (!input.held.has(action)) {
      input.held.add(action);
      input.pressed.add(action);
      paintTouch();
    }
  }

  function up(source) {
    const action = sources.get(source);
    if (!action) return;
    sources.delete(source);
    if (![...sources.values()].includes(action)) {
      input.held.delete(action);
      paintTouch();
    }
  }

  function renderRows() {
    for (const [action, button] of rowButtons) {
      button.textContent = capture === action ? "等待按键…" : keyLabel(action);
      button.setAttribute("aria-label", `${labels[action]}，${button.textContent}`);
    }
    confirm.hidden = pending === null;
  }

  function stopCapture(message = "", refocus = true) {
    const action = capture;
    capture = null;
    pending = null;
    status.textContent = message;
    renderRows();
    if (action && refocus) rowButtons.get(action).focus({ preventScroll: true });
  }

  function save(message) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(bindings));
    } catch {
      message += " 浏览器无法保存，当前页面仍可使用。";
    }
    stopCapture(message);
    onResumeOrMapChanged();
  }

  function receiveKey(code) {
    const action = capture;
    if (bindings[action] === code) {
      stopCapture(`${labels[action]}已绑定 ${keyName(code)}。`);
      return;
    }
    const conflict = actions.find((other) => other !== action && bindings[other] === code);
    if (conflict) {
      const canSwap = bindings[action] !== null || conflict === "dive";
      pending = canSwap ? { conflict, code } : null;
      status.textContent = canSwap
        ? `${keyName(code)} 已用于${labels[conflict]}。要交换两项的键位吗？`
        : `${keyName(code)} 已用于${labels[conflict]}。请选择未占用的按键。`;
      renderRows();
      if (pending) swap.focus({ preventScroll: true });
      return;
    }
    bindings[action] = code;
    save(`${labels[action]}已改为 ${keyName(code)}。`);
  }

  for (const action of actions) {
    const row = document.createElement("div");
    row.className = "binding-row";
    const label = document.createElement("span");
    label.textContent = labels[action];
    const button = document.createElement("button");
    button.type = "button";
    button.className = "binding-key";
    button.addEventListener("click", () => {
      capture = action;
      pending = null;
      status.textContent = `按下${labels[action]}的新按键。Esc 取消。`;
      renderRows();
    });
    rowButtons.set(action, button);
    row.append(label, button);
    rows.append(row);
  }

  function openSettings() {
    if (dialog.open) return;
    returnFocus = document.activeElement;
    clear();
    stopCapture("", false);
    dialog.showModal();
    close.focus({ preventScroll: true });
  }

  settings.addEventListener("click", openSettings);
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    clear();
    stopCapture("", false);
    returnFocus?.focus?.({ preventScroll: true });
    returnFocus = null;
    onResumeOrMapChanged();
  });
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    if (capture) stopCapture("已取消改键。");
    else dialog.close();
  });
  reset.addEventListener("click", () => {
    Object.assign(bindings, defaults);
    save("已恢复默认键位。");
  });
  cancel.addEventListener("click", () => {
    stopCapture("已取消改键。");
  });
  swap.addEventListener("click", () => {
    if (!capture || !pending) return;
    const { conflict, code } = pending;
    bindings[conflict] = bindings[capture];
    bindings[capture] = code;
    save(`已交换${labels[capture]}和${labels[conflict]}的键位。`);
  });

  window.addEventListener("keydown", (event) => {
    const { code } = event;
    if (event.isComposing) return;
    if (code === "Escape") {
      event.preventDefault();
      if (event.repeat) return;
      if (capture) stopCapture("已取消改键。");
      else if (dialog.open) dialog.close();
      else openSettings();
      return;
    }
    if (dialog.open) {
      if (!capture || pending || code === "Tab" || code === "Enter") return;
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      if (event.repeat) return;
      if (validCode(code)) receiveKey(code);
      else status.textContent = "请选择字母、数字、方向键或空格。Esc 取消。";
      return;
    }
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const action = actions.find((name) => bindings[name] === code);
    if (!action) return;
    event.preventDefault();
    if (!event.repeat) down(`key:${code}`, action);
  }, true);
  window.addEventListener("keyup", (event) => up(`key:${event.code}`));
  window.addEventListener("blur", clear);
  window.addEventListener("pagehide", clear);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clear();
  });

  for (const button of touchButtons) {
    const action = button.dataset.action;
    if (!actions.includes(action)) continue;
    button.style.touchAction = "none";
    button.addEventListener("pointerdown", (event) => {
      if (dialog.open || event.button !== 0) return;
      event.preventDefault();
      down(`pointer:${event.pointerId}`, action);
      try {
        button.setPointerCapture(event.pointerId);
      } catch {
        // Global release events still handle a pointer the browser cannot capture.
      }
    });
    button.addEventListener("lostpointercapture", (event) => up(`pointer:${event.pointerId}`));
    button.addEventListener("contextmenu", (event) => event.preventDefault());
  }
  window.addEventListener("pointerup", (event) => up(`pointer:${event.pointerId}`), true);
  window.addEventListener("pointercancel", (event) => up(`pointer:${event.pointerId}`), true);
  renderRows();

  navigator.keyboard?.getLayoutMap?.().then((keyboardLayout) => {
    layout = keyboardLayout;
    renderRows();
    onResumeOrMapChanged();
  }).catch(() => {});

  return { input, clear, openSettings, keyLabel, isPaused: () => dialog.open };
}
