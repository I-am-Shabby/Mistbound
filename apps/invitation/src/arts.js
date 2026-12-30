// 每手只带入已装好的手艺与余量。手法选择、合约、待选牌影都随手牌保存。
(function (w) {
  'use strict';
  const list = [];
  function group(game, rows) {
    for (const [id, n, name, lv, dc, sky, hell, partner, secret] of rows)
      list.push({ game, id, n, name, lv, dc, sky, hell: hell || sky, partner, secret });
  }
  group('bj', [
    [
      'shade',
      '黑蜡',
      '影子替死',
      1,
      8,
      '爆牌时舍掉最后一张，立刻停牌。',
      '爆牌时把最后一张推给庄家，自己停牌。',
    ],
    [
      'later',
      '一刻钟',
      '借走明天',
      1,
      7,
      '看牌顶的大小，再决定是否把它压后一张。',
      '看牌顶的大小，可以让庄家先拿走它。',
    ],
    [
      'forget',
      '白鸦',
      '失忆的牌',
      1,
      8,
      '重抽自己的一张牌。新牌必须接受。',
      '重抽庄家明牌，或自己的一张牌。',
    ],
    [
      'twin',
      '雾手',
      '双生灵魂',
      1,
      9,
      '看两张牌影，挑一张补进手里，另一张作废。',
      '从两道牌影里挑一张补牌，另一张交给庄家。',
    ],
    [
      'split',
      '铁算盘',
      '拆魂',
      1,
      10,
      '拆开最后一张 2 至 10，自选保留几点后停牌。赢了分一半净利。',
      '拆开最后一张 2 至 10，留下选定点数后停牌，其余转给庄家。赢了分一半净利。',
    ],
    [
      'pardon',
      '空椅',
      '天使的赦免',
      2,
      6,
      '爆牌时退回底注，这手不能赢。',
      '爆牌时重抽最后一张，赢了分一半净利。',
    ],
    [
      'goat',
      '月食',
      '替罪羔羊',
      2,
      12,
      '把刚补的牌压到牌顶，自己停牌。',
      '刚补的牌转给庄家。庄家掷到 9 或以上会退还，你须收下并停牌。',
    ],
    [
      'last',
      '一刻钟',
      '死亡倒计时',
      4,
      15,
      '爆牌后再选一次：撤去补牌或重新抽。',
      '爆牌后再选一次：转给庄家或重新抽。',
      '金喉',
    ],
    [
      'seat',
      '空椅',
      '留个位置',
      1,
      0,
      '先扣一张未知牌。之后可拿回来补，或让它留在空位。',
      '先扣一张未知牌。可补给自己或推给庄家。',
    ],
    [
      'dream',
      '典梦人',
      '这只是一场梦',
      1,
      8,
      '撤回刚补到的牌，再决定要不要补。',
      '撤回刚补的牌，放回牌顶留给下一个摸牌的人。',
    ],
    [
      'listen',
      '听雪',
      '听牌',
      1,
      6,
      '听出牌顶是小牌、中牌还是大牌。',
      '听见牌顶是大牌时，可以把它压后一张。',
    ],
    [
      'price',
      '金喉',
      '恶魔的买卖',
      1,
      0,
      '看清下一张。赢了分一半净利，不能再叫穿。',
      '看清后可把它推给庄家。赢了分一半净利，不能再叫穿。',
    ],
    [
      'decree',
      '月食',
      '小小的王令',
      1,
      0,
      '对方动手时可以封住他的招式。双方都不能再出招。',
      '立即封住对方手法，但放弃叫穿和转送。',
    ],
    [
      'birth',
      '雾手',
      '无人记得的第 24 张牌',
      3,
      12,
      '抹去自己一张牌的名字，在两个真实牌面中选一个补回。',
      '抹去自己一张牌的名字，在两个真实牌面中选一个。另一张交给庄家。',
      '白鸦',
      true,
    ],
  ]);
  group('bac', [
    [
      'snow',
      '听雪',
      '雪落无声',
      4,
      15,
      '两边都补牌后，可以对调补牌，也可以原样留下。',
      '两边都补了牌时，选一张冻住。这张补牌算零点。',
      '一刻钟',
    ],
    [
      'fork',
      '雾手',
      '双生牌',
      2,
      10,
      '锁边后，给自己挑一道补牌的影子。',
      '选出的牌给自己，你先补，另一张留给对方。',
    ],
    [
      'cross',
      '一刻钟',
      '交换命运',
      2,
      8,
      '两边都要补时，交换两张补牌。',
      '两边都要补时，听出第一张的大小，再决定是否交换。',
    ],
    [
      'drain',
      '铁算盘',
      '偷走一点',
      2,
      12,
      '对方减一点，你加一点。只看个位。',
      '你可以反过来送一点。零减一会变成九。',
    ],
    [
      'erase',
      '白鸦',
      '让它忘记补过牌',
      2,
      12,
      '补完后，撤去自己那张补牌。',
      '补完后，撤去任意一边的补牌。',
    ],
    [
      'ten',
      '典梦人',
      '借来的十点',
      2,
      9,
      '把自己这边的明牌算成零点，按新点数判断补牌。',
      '把对方的明牌算成零点，按新点数判断补牌。',
    ],
    [
      'scales',
      '空椅',
      '天平',
      3,
      9,
      '落后一两点时，保住平局。',
      '落后一两点时改判平局，领先一两点也一样。',
    ],
    [
      'third',
      '黑蜡',
      '恶魔的第三张',
      3,
      12,
      '让本来停牌的对方再补一张。',
      '让任意一侧破例再补一张。',
    ],
    [
      'insure',
      '金喉',
      '偷来的结果',
      2,
      0,
      '选边前签约。输了退一半底注，赢了分出一半净利。',
      '选边前签约。输了退回底注，赢了只赚一枚。每晚限一次。',
    ],
  ]);
  group('tx', [
    [
      'eclipse',
      '月食',
      '日蚀下的空座',
      4,
      15,
      '翻牌或转牌轮，给空座发两张明牌。可交出一张未亮的底牌，换回其中一张，换来的牌也要亮明。',
      '翻牌或转牌轮，给空座发两张明牌。挑一张压到牌顶，作为下一张公共牌。',
      '空椅',
    ],
    [
      'illusion',
      '雾手',
      '影牌',
      2,
      8,
      '让下一次下注看起来更强。',
      '伪造低牌的影子，下一次下注施压更强。',
    ],
    [
      'redeal',
      '白鸦',
      '失忆底牌',
      2,
      9,
      '重抽一张没亮过的底牌。',
      '可让对手重抽一张没亮过的底牌。',
    ],
    [
      'suit',
      '黑蜡',
      '借来的花色',
      2,
      10,
      '河牌前，改变一张暗牌的花色。',
      '河牌前，将一张暗牌降一点，2 变 A。',
    ],
    [
      'relic',
      '空椅',
      '死者遗物',
      2,
      10,
      '翻牌后，翻开一张遗牌，拿一张未亮底牌换，换来的牌公开。',
      '换来的牌不亮明位置，对方仍然看得见遗牌。',
    ],
    [
      'river',
      '典梦人',
      '梦中的河牌',
      3,
      12,
      '转牌轮，看两道牌影，挑一张当河牌。',
      '转牌轮，看两道牌影，挑一张烧掉。留下的成为河牌。',
    ],
    [
      'invert',
      '一刻钟',
      '倒吊人的牌',
      3,
      10,
      '河牌前对调点数，2 换 K、3 换 Q，A 不动。',
      '河牌前对调点数，A 换 K、2 换 Q，7 不动。',
    ],
    [
      'silent',
      '听雪',
      '无声的赌注',
      2,
      6,
      '下一次放话不让对手读出破绽。',
      '牌桌静音，封住对方接下来的手法和你自己的放话。',
    ],
    [
      'exit',
      '金喉',
      '恶魔的退路',
      2,
      0,
      '翻前签约。弃牌退一半已投，赢了分一半净利。',
      '翻前签约。弃牌退回已投，赢了最多赚一枚。每晚限一次。',
    ],
  ]);
  const get = (id) => list.find((a) => a.id === id);
  const band = (c, api) =>
    api.value(c) <= 4 ? '小 · 1–4' : api.value(c) <= 7 ? '中 · 5–7' : '大 · 8–10';
  const description = (a, hell) =>
    (hell ? a.hell : a.sky) +
    (['invert', 'suit'].includes(a.id) ? ' 若真牌也亮了，牌影消散，按原牌算。' : '');
  const limit = (a, hell) =>
    a.dc >= 15 || (hell && ['insure', 'exit'].includes(a.id))
      ? 'forbidden'
      : a.dc >= 10
        ? 'high'
        : '';
  function adjust(h, delta) {
    const u = h.art,
      d = h.duel;
    let cost = 0;
    const win = delta > 0,
      tied = delta === 0;
    if (u) {
      if (u.vow === 'share' && delta) {
        const share = Math.min(2, Math.abs(delta));
        delta -= Math.sign(delta) * share;
        h.log.push('同舟契：' + (win ? '分出' : '退回') + share + ' 枚。');
      }
      if (u.vow === 'eye' && !delta) {
        delta--;
        h.log.push('独眼天平：和局付 1 枚。');
      }
      if ((u.cover && delta < 0) || (u.exit && u.folded && delta < 0)) {
        const back = h.hell ? -delta : Math.floor(-delta / 2);
        delta += back;
        h.log.push(`契约退回 ${back} 枚。`);
      }
      if (win && u.half)
        cost +=
          h.hell && (u.cover || u.exit)
            ? Math.max(0, delta - 1)
            : Math.max(0, Math.ceil(delta / 2) - Number(u.pact === 3));
    }
    if ((d?.fee === 'win' && win) || (d?.fee === 'tie' && tied && delta === 0)) cost++;
    if (cost) {
      const paid = Math.min(cost, Math.max(0, delta + (win ? 0 : 1)));
      h.log.push(`契约与铃钱合计 ${paid} 枚。`);
      delta -= paid;
    }
    return delta;
  }
  function conflict(vow, id) {
    return (
      (vow === 'share' && ['exit', 'insure', 'price', 'split', 'pardon'].includes(id)) ||
      (id === 'decree' && vow === 'hush')
    );
  }
  function can(h, id) {
    const u = h.art;
    return !!(
      u &&
      !conflict(u.vow, id) &&
      !u.used &&
      !h.used &&
      !h.deceptionUsed &&
      !h.pending &&
      !h.done &&
      u.items.some((t) => t.id === id) &&
      (!limit(get(id), h.hell) || u[limit(get(id), h.hell)] > 0)
    );
  }
  function stop(h, api) {
    if (api.bj(h.bottom) + h.plus > 21) return api.scoreBj(h);
    h.phase = 'play';
    api.stand(h);
  }
  function after(h, api) {
    h.phase = 'play';
    delete h.peeked;
    api.afterHit(h);
  }
  function swap(h) {
    const a = h.deck;
    [a[a.length - 1], a[a.length - 2]] = [a.at(-2), a.at(-1)];
  }
  function exchange(h, arr, i) {
    h.discard.push(arr[i]);
    arr[i] = h.deck.pop();
  }
  function promote(h, api, choice) {
    const u = h.art,
      id = u.choice;
    delete u.choice;
    if (['twin', 'birth', 'fork', 'river'].includes(id)) {
      if (choice !== Number(id === 'river' && h.hell)) swap(h);
      const first = h.deck.pop(),
        other = h.deck.pop();
      if (['birth', 'twin'].includes(id)) {
        if (id === 'birth') {
          h.discard.push(h.bottom[u.target]);
          h.bottom[u.target] = first;
        } else h.bottom.push(first);
        if (h.hell) {
          h.top.push(other);
          h.log.push(`另一张 ${other} 交给了庄家。`);
        } else {
          h.discard.push(other);
          if (id === 'twin' && u.master < 5) u.hiddenBurn = true;
        }
        return after(h, api);
      }
      if (id === 'fork') u.fork = true;
      if (h.hell && id === 'fork') h.deck.push(other);
      else h.discard.push(other);
      h.deck.push(first);
      return;
    }
    if (id === 'snow') {
      if (h.hell) u.frozen = choice;
      else if (choice) [h.top[2], h.bottom[2]] = [h.bottom[2], h.top[2]];
      return;
    }
    if (id === 'eclipse') {
      if (choice < 0) return;
      const pos = u.eclipse + (choice % 2);
      if (h.hell) {
        h.deck.push(h.discard.splice(pos, 1)[0]);
        return;
      }
      const i = Math.floor(choice / 2);
      [h.bottom[i], h.discard[pos]] = [h.discard[pos], h.bottom[i]];
      h.myShow = i;
      return;
    }
    if (id === 'relic') {
      const c = h.discard[u.relic];
      if (choice >= 0) {
        h.discard[u.relic] = h.bottom[choice];
        h.bottom[choice] = c;
        if (!h.hell) h.myShow = choice;
      }
      return;
    }
    if (id === 'last') {
      h[choice === 0 && h.hell ? 'top' : 'discard'].push(h.bottom.pop());
      if (choice === 1) api.draw(h, h.bottom);
      return after(h, api);
    }
    if (id === 'cross') {
      if (choice) swap(h);
      return;
    }
    if (choice === 1) {
      if (h.hell && id !== 'listen') api.draw(h, h.top);
      else swap(h);
      delete h.peeked;
    }
  }
  function choose(h, add, api) {
    const u = h.art,
      id = u.choice;
    const option = (i, label) => add('take' + i, label, () => promote(h, api, i));
    if (['twin', 'birth', 'fork', 'river'].includes(id)) {
      for (let i = 0; i < 2; i++) {
        const c = h.deck.at(-1 - i);
        option(i, `第 ${i + 1} 张 · ${id === 'birth' || u.master === 5 ? c : band(c, api)}`);
      }
      return id === 'river' && h.hell
        ? '选一张烧掉，另一张成为河牌。'
        : id === 'river'
          ? '选出双方共用的河牌。'
          : '选一张留下。' + (h.hell ? '另一张留给对面。' : '另一张作废。');
    }
    if (id === 'snow') {
      option(0, h.hell ? '冻住庄家补牌' : '原样留下');
      option(1, h.hell ? '冻住闲家补牌' : '对调补牌');
      return (
        '庄补了 ' +
        h.top[2] +
        '，闲补了 ' +
        h.bottom[2] +
        '。' +
        (h.hell ? '冻住的牌不算点。' : '只换补牌，底牌不动。')
      );
    }
    if (id === 'eclipse') {
      option(-1, '不换');
      for (let j = 0; j < 2; j++) {
        const c = h.discard[u.eclipse + j];
        if (h.hell) option(j, '下一张公共牌用 ' + c);
        else h.bottom.forEach((card, i) => option(i * 2 + j, card + ' 换 ' + c));
      }
      return '空座的两张牌都已亮明。' + (h.hell ? '下一张牌双方共用。' : '换来的底牌也得亮出来。');
    }
    if (id === 'relic') {
      option(-1, '不换');
      h.bottom.forEach((c, i) => {
        if (h.myShow !== i) option(i, '交出 ' + c);
      });
      return (
        '桌上留下了 ' +
        h.discard[u.relic] +
        '。' +
        (h.hell ? '交换后不标出位置。' : '换来的牌会亮明。')
      );
    }
    if (id === 'last') {
      option(0, h.hell ? '转给庄家' : '撤回补牌');
      option(1, '重抽补牌');
      return '沙漏还没落下。选最后一条退路。';
    }
    option(0, '保持原样');
    option(1, id === 'cross' ? '对调补牌' : h.hell && id !== 'listen' ? '交给庄家' : '压后一张');
    return '下一张：' + (id === 'price' ? h.deck.at(-1) : band(h.deck.at(-1), api));
  }
  function menu(h, add, api) {
    const u = h.art;
    if (!u) return;
    if (u.choice) return choose(h, add, api);
    const hell = h.hell,
      me = h.bottom,
      game = h.game,
      n = api.bj(me) + (h.plus || 0),
      last = me.at(-1),
      afterDraw = h.phase === 'keep',
      over = n > 21;
    if (u.reserve && h.phase === 'play') {
      add('seatTake', '取回空位上的牌', () => {
        me.push(u.reserve);
        delete u.reserve;
        after(h, api);
      });
      if (hell)
        add('seatGive', '空位牌给庄家', () => {
          h.top.push(u.reserve);
          delete u.reserve;
        });
    }
    const offer = (id, label, fn, tag = '') => {
      if (!can(h, id)) return;
      const a = get(id),
        lv = u.items.find((t) => t.id === id).lv,
        b = Math.min(5, u.mask + Number(lv >= 3) + Number(lv === 5)),
        dc = a.dc,
        bucket = limit(a, hell);
      const rate = dc ? ` · D16+${b} ≥ ${dc}` : '';
      add(
        'art_' + id + tag,
        `${a.name}${label ? ' · ' + label : ''}${rate}${bucket === 'high' ? ' · 高阶' : bucket ? ' · 禁术' : ''}`,
        () => {
          u.used = id;
          u.master = lv;
          u.spent = bucket;
          h.deceptionUsed = true;
          h.used = a.name;
          delete h.peeked;
          h.log.push(`你用了「${a.name}」。`);
          if (
            dc &&
            !api.roll(h, '你', '伪装', b, dc, false) &&
            !(u.vow === 'hush' && api.roll(h, '你', '噤声誓言', b, dc, false))
          ) {
            h.log.push('没能施展。这手不能再出招。');
            if (afterDraw) after(h, api);
            return;
          }
          fn();
        },
        true,
      );
    };
    const pick = (id) => {
      u.choice = id;
    };
    if (game === 'bj' && (h.phase === 'play' || afterDraw)) {
      if (afterDraw) {
        if (over) {
          offer('shade', hell ? '转给庄家并停牌' : '弃掉并停牌', () => {
            h[hell ? 'top' : 'discard'].push(me.pop());
            stop(h, api);
          });
          offer('pardon', hell ? '重抽 · 赢分半利' : '最多打平', () => {
            if (hell) {
              u.half = true;
              exchange(h, me, me.length - 1);
              after(h, api);
            } else api.finish(h, 0, '赦免生效，退回底注');
          });
          offer('last', '最后一次补救', () => pick('last'));
        }
        offer('goat', hell ? '转送 · 可能退回' : '压回牌顶并停牌', () => {
          if (!hell) h.deck.push(me.pop());
          else if (!api.roll(h, '庄家', '退牌', 0, 9, false)) h.top.push(me.pop());
          stop(h, api);
        });
        offer('dream', '撤回补牌', () => {
          h[hell ? 'deck' : 'discard'].push(me.pop());
          after(h, api);
        });
      }
      if (!afterDraw) {
        offer('seat', '先留一张', () => {
          u.reserve = h.deck.pop();
        });
        offer('price', '看牌 · 弃叫穿、分半利', () => {
          u.half = true;
          h.call = false;
          h.peeked = h.deck.at(-1);
          if (hell) pick('price');
        });
        if (h.duel && !h.duel.resolved && h.call)
          offer('decree', '封住双方手法', () => {
            u.seal = true;
            if (hell) {
              h.call = false;
              h.transferred = true;
              if (h.duel) h.duel.resolved = true;
            }
          });
        if (n < 21) {
          offer('twin', '挑一道影子补牌', () => pick('twin'));
          offer('later', '先看大小', () => pick('later'));
          offer('listen', '听牌顶大小', () => {
            u.sound = band(h.deck.at(-1), api);
            h.log.push('下一张：' + u.sound);
            if (hell && api.value(h.deck.at(-1)) >= 8) pick('listen');
          });
        }
      }
      me.forEach((c, i) => {
        offer(
          'forget',
          '重抽 ' + c,
          () => {
            exchange(h, me, i);
            after(h, api);
          },
          i,
        );
        offer(
          'birth',
          '重写 ' + c,
          () => {
            u.target = i;
            pick('birth');
          },
          i,
        );
      });
      if (hell && !afterDraw) offer('forget', '重抽庄家明牌', () => exchange(h, h.top, 0), 'd');
      if (api.rank(last) <= 10) {
        for (let i = 1; i < api.value(last); i++) {
          const cost = api.value(last) - i;
          offer(
            'split',
            `留 ${i} 点 · 赢分半利`,
            () => {
              u.half = true;
              h.plus -= cost;
              if (hell) h.dealerPlus += cost;
              stop(h, api);
            },
            i,
          );
        }
      }
    }
    if (game === 'bac') {
      if (h.phase === 'pick')
        offer('insure', hell ? '保本 · 最多赚 1 枚' : '输退一半 · 赢分半利', () => {
          u.cover = u.half = true;
        });
      if (h.phase === 'weigh') {
        if (h.top.length === 3 && h.bottom.length === 3)
          offer('snow', hell ? '冻住一张补牌' : '重新分配补牌', () => pick('snow'));
        for (const i of [0, 1])
          if ((hell || i === h.pick) && api.side(h, i).length === 3)
            offer(
              'erase',
              i ? '撤闲补牌' : '撤庄补牌',
              () => {
                h.discard.push(api.side(h, i).pop());
              },
              i,
            );
        offer('scales', hell ? '相差两点内都算和' : '落后两点内算和', () => {
          u.scales = true;
        });
        offer('drain', '拿一点', () => {
          u.drain = 1;
        });
        if (hell)
          offer(
            'drain',
            '送一点',
            () => {
              u.drain = -1;
            },
            1,
          );
      }
      if (h.phase === 'intervene') {
        if (api.needsDraw(h, h.pick) && h.duel?.effect !== 14)
          offer('fork', '选补牌', () => pick('fork'));
        if ([0, 1].every((i) => api.needsDraw(h, i)) && h.duel?.effect !== 14)
          offer('cross', '换补牌顺序', () => (hell ? pick('cross') : swap(h)));
        const side = hell ? 1 - h.pick : h.pick;
        offer('ten', (side ? '闲' : '庄') + '明牌算零', () => {
          u.ten = side;
        });
        for (const i of [0, 1])
          if (
            (hell || i !== h.pick) &&
            !api.needsDraw(h, i) &&
            !(h.duel?.effect === 14 && i === h.pick)
          )
            offer(
              'third',
              (i ? '闲' : '庄') + '强补',
              () => {
                u.third = i;
              },
              i,
            );
      }
    }
    if (game === 'tx' && h.phase === 'bet') {
      if (!h.street)
        offer('exit', hell ? '弃退全款 · 最多赚 1 枚' : '弃退一半 · 赢分半利', () => {
          u.exit = u.half = true;
        });
      if ((h.street === 1 || h.street === 2) && (hell || h.myShow < 0))
        offer('eclipse', '发两张牌给空座', () => {
          u.eclipse = h.discard.length;
          api.draw(h, h.discard);
          api.draw(h, h.discard);
          pick('eclipse');
        });
      if (h.street === 2) offer('river', '挑选河牌', () => pick('river'));
      if (h.street && h.myShow < 0)
        offer('relic', '翻出一张遗牌', () => {
          u.relic = h.discard.length;
          api.draw(h, h.discard);
          pick('relic');
        });
      if (h.theirs < h.cap && !(h.duel?.effect === 8 && h.street === 1)) {
        offer('illusion', '下次下注施压', () => {
          h.playerPressure = hell ? 0.34 : 0.26;
        });
        if (!h.talked && !h.playerPressure && (!hell || (!h.street && h.duel)))
          offer('silent', hell ? '封住放话和对面手法' : '隐藏放话破绽', () => {
            if (hell) {
              h.talked = true;
              if (h.duel) h.duel.resolved = true;
            } else u.silent = true;
          });
      }
      if (hell)
        offer('redeal', '重抽对方暗牌', () => exchange(h, h.top, h.theirShow === 0 ? 1 : 0), 'd');
      me.forEach((c, i) => {
        if (i === h.myShow) return;
        offer('redeal', '重抽 ' + c, () => exchange(h, me, i), i);
        if (h.street === 3) return;
        const change = (id, newCard) => {
          if (
            newCard === c ||
            me.includes(newCard) ||
            h.board.includes(newCard) ||
            h.top[h.theirShow] === newCard
          )
            return;
          offer(
            id,
            c + ' → ' + newCard,
            () => {
              u.shadow = { i, face: newCard };
              h.log.push('牌面变了，原牌仍在这里。');
            },
            i + newCard,
          );
        };
        const r = api.rank(c),
          suit = c.at(-1);
        if (hell) {
          if (r !== 14) change('suit', (r === 2 ? 'A' : api.faces[r - 3]) + suit);
        } else for (const s of '♠♥♦♣') change('suit', c.slice(0, -1) + s);
        if (hell)
          change('invert', (r === 13 ? 'A' : api.faces[(r === 14 ? 13 : 14 - r) - 2]) + suit);
        else if (r !== 14) change('invert', api.faces[13 - r] + suit);
      });
    }
  }
  w.Arts = { list, get, conflict, limit, description, adjust, menu, can };
})(window);
