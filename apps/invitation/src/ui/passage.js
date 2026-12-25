// 切厅前检查 Passage.busy；新厅和当场对白渲染后，同步调用 cross(原厅, 新厅)。
(function (window) {
  'use strict';
  let busy = false;

  function cross(from, to) {
    const forward = from === '港湾' && to === '天幕';
    if (busy || (!forward && !(from === '天幕' && to === '港湾'))) return false;
    const doc = window.document;
    if (!doc?.body) return false;
    busy = true;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      window.setTimeout(() => {
        busy = false;
      }, 140);
      return true;
    }

    // 初次赴约时原生对话框已在顶层。把装饰放进同一层，不抢焦点或拦截剧情操作。
    const root = doc.documentElement;
    const host = doc.querySelector('#panel.talk[open]') || doc.body;
    const veil = doc.createElement('div');
    veil.className = 'hall-passage';
    veil.setAttribute('aria-hidden', 'true');
    const timer = window.setTimeout(finish, 400);
    function finish() {
      window.clearTimeout(timer);
      veil.removeEventListener('animationend', onEnd);
      veil.remove();
      delete root.dataset.passage;
      busy = false;
    }
    function onEnd(event) {
      if (event.animationName === 'passage-depart') finish();
    }
    veil.addEventListener('animationend', onEnd);
    root.dataset.passage = forward ? 'sky' : 'port';
    host.append(veil);
    return true;
  }

  window.Passage = {
    cross,
    get busy() {
      return busy;
    },
  };
})(window);
