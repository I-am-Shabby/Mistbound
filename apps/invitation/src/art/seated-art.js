// 座席用独立图层，不读写牌局数据，不消耗发牌或检定使用的随机数。
(function (root) {
  'use strict';
  const regular = ['邱工', '陆小满', '许算盘'];
  const fixed = ['陈遇', '阿绮', '范叔', '叶岚', '季禾', '梁祺', '程夏', '周岑'];
  // 与各 SVG 的 :target 锚点一一对应。只改变同一人物允许变动的特征。
  const layers = { f: 2, h: 2, w: 3, s: 3, j: 2, a: 2 }; // 脸型、发型、衣装、肤色、配饰、年龄感
  function profile(seed, name) {
    let v = 2166136261;
    for (const c of `${seed}:${name}`) v = Math.imul(v ^ c.charCodeAt(0), 16777619);
    v >>>= 0;
    const model = regular.includes(name) ? name : regular[v % regular.length];
    v = Math.floor(v / regular.length);
    let fragment = '';
    for (const [layer, count] of Object.entries(layers)) {
      fragment += layer + (v % count);
      v = Math.floor(v / count);
    }
    return fixed.includes(name)
      ? { model: name, fragment: '' }
      : { model, fragment: '#' + fragment };
  }
  function castSeed(fresh = false) {
    const key = 'invitation.seated-art.1';
    try {
      const old = localStorage.getItem(key);
      if (!fresh && old) return old;
    } catch {
      /* 本次会话仍可使用内存中的人物种子。 */
    } // 浏览器禁用存储时，同一次打开仍然保持一致。
    const seed = String(root.crypto?.getRandomValues?.(new Uint32Array(1))[0] ?? Date.now());
    try {
      localStorage.setItem(key, seed);
    } catch {
      /* 本次会话仍可使用内存中的人物种子。 */
    }
    return seed;
  }
  function create(seed, packed) {
    const src = (name) => {
      const { model, fragment } = profile(seed, name);
      return (packed?.[model] || `assets/portraits/seated/${model}.svg`) + fragment;
    };
    // 熟人录由独立模块渲染，只替换图片地址，不触及人物数据或按钮。
    function album(html, standing) {
      for (const n of [...regular, ...fixed]) {
        const original = standing?.[n] || `assets/portraits/${n}.svg`;
        html = html.replaceAll(`src="${original}"`, `src="${src(n)}"`);
      }
      return html;
    }
    return { src, album };
  }
  root.SeatedArt = { profile, create, castSeed, isFixed: (name) => fixed.includes(name) };
})(globalThis);
