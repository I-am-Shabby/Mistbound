// 牌风不依赖招式。传入决策的只有本人牌、公开动作与筹码，牌顶只在执行手法时接触。
(function (w) {
  'use strict';
  const style = (name, bluff, open, price, lie, stop, talent, cue, spot, proof, moves) => ({
    name,
    bluff,
    open,
    price,
    lie,
    stop,
    talent,
    cue,
    spot,
    proof,
    moves,
  });
  const styles = {
    空椅: style(
      '小注陪打',
      0.04,
      -0.13,
      0.03,
      0.08,
      0.68,
      '他把一张牌留在空座上。有时十六点也会停。',
      '他起身把椅子推回去。',
      '椅背',
      '椅子推回去了，椅背上却还压着一张牌。',
      ['替你留着', '多坐一个人'],
    ),
    雾手: style(
      '过牌藏锋',
      0.19,
      -0.04,
      -0.02,
      0.65,
      0.09,
      '他总在你把手收回去之后才动。头一下，未必是真的。',
      '他的拇指又擦了一下牌角。',
      '指影',
      '无名指没动，牌角的影子却已经换了方向。',
      ['影子先行', '折痕'],
    ),
    听雪: style(
      '顺着你下',
      0.08,
      -0.03,
      0.08,
      0.24,
      0.38,
      '你又做了一遍同样的动作。她把耳坠收进了杯里。',
      '杯里的雪化了一半。',
      '杯口',
      '杯沿结了两圈霜。刚才那一声，响了两遍。',
      ['偷听明天', '重复一句'],
    ),
    白鸦: style(
      '先送后取',
      0.13,
      0.06,
      -0.04,
      0.03,
      0.24,
      '她只亮一张真牌。另一张，她等你自己去猜。',
      '她低头理了理羽毛。',
      '金线',
      '一根金线穿过牌背，另一头系在她手上。',
      ['拿回来', '抹去记忆'],
    ),
    月食: style(
      '重注逼退',
      0.24,
      0.32,
      -0.05,
      0.36,
      0,
      '他爱下重注。你真跟到底，他反而会摘下戒指。',
      '他用戒面敲了两下桌子。',
      '印戒',
      '印戒下有两道印子，第二道盖在了牌面上。',
      ['日蚀', '王座'],
    ),
    典梦人: style(
      '把故事讲完',
      0.37,
      0.08,
      0.04,
      0.73,
      0.19,
      '前一轮吹过的牛，他往往要撑到下一轮。',
      '合上的书里又传来一声哈欠。',
      '书脊',
      '有一页翻了回去。页码和牌角上的数字重在了一起。',
      ['改写梦境', '借来的结局'],
    ),
    黑蜡: style(
      '跟注藏牌',
      0.06,
      -0.18,
      -0.09,
      0.47,
      0.32,
      '他舍得跟，很少先加。别只盯着他的手。',
      '黑蜡正端着茶，两只手都在杯子上。',
      '墙壁',
      '墙上那只兔子正叼着一张牌。',
      ['影子替身', '熄灯'],
    ),
    一刻钟: style(
      '最后才动',
      0.12,
      -0.16,
      -0.06,
      0.3,
      0.54,
      '他常常等到最后一轮才下重注。',
      '最后一粒沙没落下去。',
      '沙漏',
      '沙子倒流了一格。桌上两张牌也换了先后。',
      ['再等一会儿', '倒转沙漏'],
    ),
    金喉: style(
      '小利诱人',
      0.31,
      0.13,
      0.09,
      0.64,
      0.12,
      '他先报一个好价钱。真正要你付的，写在后面。',
      '他说完了，铃铛却还在响。',
      '铃舌',
      '响的是桌上的铃，领口那只根本没动。',
      ['偷走声音', '提前响铃'],
    ),
    铁算盘: style(
      '只跟好价',
      0.025,
      -0.09,
      0.17,
      0.13,
      0.14,
      '他先算跟注占底池的几成，贵了就不跟。',
      '一枚算珠落在了两档之间。',
      '算珠',
      '那颗旧算珠从中间分开了。半颗还留在他手里。',
      ['拆账', '抵账'],
    ),
  };
  const text = {
    bj: [
      ['把下一张扣进空位', '让空座替他试一次爆牌'],
      ['暗换庄家第二张牌', '把折角牌送到牌堆第二位'],
      [
        '庄家是硬十六时，听见下一张值六点或更多就停牌',
        '你少算一点。庄家最后不足二十一，再给自己添一点',
      ],
      ['收回一枚赠点', '擦去庄家的第二张牌再摸'],
      ['遮去你最后一张牌的一点', '庄家不满二十，抢先补一张'],
      ['庄家爆牌时撤回最后一张', '庄家在硬十六停牌，再添一点'],
      ['让影子替庄家接走爆牌', '藏起下一张牌'],
      ['庄家若爆，最后一张延后到散场', '调换接下来两张牌'],
      ['赢了要付一枚铃钱', '平手时要你付一枚铃钱'],
      ['庄家超出二十一不多于两点，拆下两点', '抹掉你额外添的点数，没添就给自己补一点'],
    ],
    bac: [
      ['把第一张补牌留给空位', '对面多添一点'],
      ['换掉对面未亮的那张牌', '调换接下来两张牌'],
      ['听补牌声，替对面拦下大牌', '让你押的一边再补一次'],
      ['对面多添一点', '重抽你押的那边的暗牌'],
      ['你这边少算一点', '对面强制补牌'],
      ['对面若补坏，撤回补牌', '把第一张补牌送到牌堆底下'],
      ['让影子给对面试补两张，只留下较高的一张', '藏起第一张补牌'],
      ['把你的补牌延后到散场', '让闲先补牌'],
      ['赢了分他一枚', '平手收一枚铃钱'],
      ['拆走你押的一点', '对面不到九点就多加一点'],
    ],
    tx: [
      ['给空位留一张公牌', '亮出一张真底牌，换掉另一张'],
      ['暗换一张未亮底牌', '把下一张公牌压后'],
      ['听见下一张公牌的大小，再决定开注', '你若再加注，她更愿意跟'],
      ['亮出真牌，换走另一张', '重抽一张未公开底牌'],
      ['这轮不许双方加注', '抢先烧掉一张公牌'],
      ['换掉一张未亮底牌', '借牌影虚张声势，更敢诈唬'],
      ['让影子摸走一张公牌', '本轮不能读他的下注'],
      ['把重注留到河牌', '调换转牌和河牌的先后'],
      ['封住你这手的放话', '赢了分他一枚'],
      ['留住亮过的牌，重抽一张暗牌', '抹去你下一次强牌假动作'],
    ],
  };
  const names = Object.keys(styles);
  const profile = (h) => h.duel && styles[h.npc];
  const sideHint = (n) => ([0, 2, 4, 5, 8, 9].includes(names.indexOf(n)) ? '手边' : '灯下');
  function notes(n, e) {
    return Object.entries(e.observed || {}).flatMap(([g, bits]) =>
      styles[n].moves.flatMap((name, j) =>
        bits & (1 << j) ? [{ g, name, effect: text[g][names.indexOf(n)][j] }] : [],
      ),
    );
  }
  function init(h) {
    if (!Object.hasOwn(styles, h.npc)) return;
    h.duel = {
      expert: !!h.art?.expert?.includes(h.npc),
      index: names.indexOf(h.npc),
      familiar: h.art?.known?.includes(h.npc) || false,
    };
    h.npcReady = false;
    h.log.push('桌边习惯：' + profile(h).talent);
  }
  function adjust(h, cost, v) {
    const d = h.duel;
    if (!d) return 0;
    let x = -profile(h).price * Number(cost > 0);
    switch (d.index) {
      case 0:
        return x - 0.04;
      case 1:
        return x + (v > 0.7 && h.street < 2 ? -0.12 : 0.04);
      case 2:
        return x + (d.raises > 1 ? (d.echo ? 0.27 : 0.16) : -0.03) + (d.listen ? 0.1 : 0);
      case 3:
        return x + (h.theirShow >= 0 ? 0.08 : 0);
      case 4:
        return x - (d.calls >= 2 ? 0.2 : 0);
      case 5:
        return x + (d.brave ? 0.18 : 0);
      case 6:
        return x + (cost ? 0.05 : -0.08);
      case 7:
        return x + (h.street === 3 ? 0.22 : -0.07);
      case 8:
        return x + (cost ? -0.06 : 0.08);
      default:
        return x - (cost / Math.max(1, h.mine + h.theirs)) * 0.22;
    }
  }
  function begin(h, rng) {
    const d = h.duel;
    if (!d || d.resolved || d.wait) return false;
    const i = d.index;
    d.move = Number(rng(h) < 0.5);
    // 选择只看公开动作或自己的牌，不根据未来牌和玩家暗牌挑招。
    if (i === 2 && h.game === 'bj') d.move = Number(h.bottom.length > 2);
    if (i === 3 && h.game === 'bj') d.move = Number(!d.gift);
    if (i === 9 && h.game === 'bj' && h.plus && !h.concealed) d.move = 1;
    if (i === 7 && h.game === 'bac') d.move = Number(h.pick === 0);
    d.decoy = i === 1 && rng(h) < 0.65;
    d.real = !d.decoy && rng(h) < (i === 0 ? 0.55 : 0.81);
    d.wait = true;
    d.proof = d.real && rng(h) < (i === 6 ? 0.04 : 0.16);
    d.checked = false;
    d.pressed = false;
    h.log.push(profile(h).cue);
    return true;
  }
  function resolve(h, api, cancel) {
    const d = h.duel,
      p = profile(h),
      i = d.index,
      j = d.move,
      k = i * 2 + j,
      name = p.moves[j];
    d.wait = false;
    if (d.decoy) {
      d.empty = false;
      d.decoy = false;
      d.real = true;
      d.wait = true;
      d.checked = false;
      d.proof = d.pressed;
      d.pressed = false;
      h.log.push('拇指松开了。牌角下，无名指还压着。');
      return;
    }
    d.resolved = true;
    const active = d.real && !cancel;
    if (d.real) {
      h.npcUsed = true;
      h.npcMove = name;
      d.cancelled = cancel;
    }
    h.review.push(
      d.real
        ? `${h.npc}用了「${name}」：${text[h.game][i][j]}。${cancel ? '你先一步按住了牌。' : '能不能得手，还得看牌。'}`
        : `${h.npc}没动牌。你看见的只是个习惯动作。`,
    );
    const { bj, value, draw, side } = api;
    if (active) {
      d.effect = k;
      const burn = () => draw(h, h.discard),
        delay = () => {
          const a = h.deck.pop();
          h.deck.splice(-1, 0, a);
        },
        swap = (arr, idx) => {
          h.discard.push(arr[idx]);
          arr[idx] = h.deck.pop();
        };
      if (h.game === 'bj') {
        if ([0, 13].includes(k)) burn();
        if ([2, 7].includes(k)) swap(h.top, 1);
        if ([3, 15].includes(k)) delay();
        if (k === 4) d.heard = value(h.deck.at(-1)) >= 6;
        if (k === 5) {
          h.plus--;
          d.point = 1;
        }
        if (k === 11) d.point = 1;
        if (k === 6 && d.gift) {
          h.plus--;
          h.log.push('白鸦一收手，刚才送你的那一点也跟着回去了。');
        }
        if (k === 8) h.plus--;
        if (k === 9 && bj(h.top) < 20) draw(h, h.top);
        if (k === 19) {
          if (h.plus > 0) h.plus = 0;
          else d.point = 1;
        }
      } else if (h.game === 'bac') {
        if ([0, 13].includes(k)) burn();
        if (k === 11) h.deck.unshift(h.deck.pop());
        if (k === 3) delay();
        if ([2, 7].includes(k)) {
          const b = k === 2 ? 1 - h.pick : h.pick;
          if (!h.shown[b]) swap(side(h, b), h.window === b ? 0 : 1);
          else h.log.push('两张都亮过，他没法再换。');
        }
        if (k === 4) d.listen = true;
      } else {
        if ([0, 9, 12].includes(k)) burn();
        if ([3, 15].includes(k)) delay();
        if ([1, 6].includes(k) && h.theirShow < 0) {
          h.theirShow = api.chooseShow(h);
          h.log.push(`${h.npc}亮了 ${h.top[h.theirShow]}。`);
        }
        if ([1, 2, 6, 7, 10, 18].includes(k)) swap(h.top, h.theirShow === 0 ? 1 : 0);
        if (k === 4) d.listen = h.hell ? value(h.deck.at(-1)) < 6 : value(h.deck.at(-1)) > 6;
        if (k === 5) d.echo = true;
        if (k === 11) d.brave = true;
        if (k === 13) d.blind = h.street;
        if (k === 16) h.talked = true;
        if (k === 19) {
          d.clear = !h.playerPressure;
          h.playerPressure = 0;
        }
      }
      if ((k === 16 && h.game !== 'tx') || (k === 17 && h.game === 'tx')) d.fee = 'win';
      else if (k === 17) d.fee = 'tie';
    }
    if (h.game === 'bj') d.beforeDraw = h.top.length;
    api.resume(h);
  }
  function menu(h, add, api) {
    const d = h.duel,
      p = profile(h),
      t = text[h.game][d.index][d.move];
    const onward = (cancel = false) => resolve(h, api, cancel);
    add('pass', '先不拦', () => onward());
    if (!d.checked) {
      for (const [i, label] of ['手边', '灯下'].entries())
        add(
          'watch' + i,
          '盯住' + label,
          () => {
            d.checked = true;
            const right = h.art?.vow === 'eye' || d.expert || sideHint(h.npc) === label;
            d.proof = d.proof || !!(d.real && (right || (d.familiar && h.art?.insight >= 2)));
            d.empty = !d.real && right;
            h.log.push(d.proof ? p.proof : d.empty ? '这一下没碰到牌。' : '没看清。');
          },
          true,
        );
    }
    if (h.call && !d.empty)
      add(
        'object',
        d.proof ? '凭确证叫穿' : '叫穿 · 识局目标 12',
        () => {
          h.call = false;
          h.called = true;
          const stop =
            (d.proof || api.roll(h, '你', '识局', api.level(h, '识局'), 12, false)) && d.real;
          h.log.push(stop ? '你按住了牌。这一下作废。' : '没能拦下来。这手不能再叫穿。');
          if (stop) d.study = 2;
          onward(stop);
        },
        true,
      );
    if (h.call && !d.proof && !d.pressed && !d.checked)
      add(
        'bait',
        '假装移开视线 · 引他动手',
        () => {
          d.pressed = d.checked = true;
          if (d.decoy) return onward();
          if (d.real && api.random(h) < 0.45) d.proof = true;
          else return onward();
        },
        true,
      );
    if (!d.empty && !d.study)
      add(
        'study',
        '让对方做完 · 记下手法',
        () => {
          h.call = false;
          d.study = d.real ? 2 : 1;
          h.log.push('你没有打断对方。离桌后去熟人录问问。');
          onward();
        },
        true,
      );
    if (h.art?.seal && h.call && !d.empty)
      add('ban', '王令 · 双方收手', () => {
        h.call = false;
        d.decoy = false;
        onward(true);
      });
    if (d.empty) return '这一下没动牌。先放过去，再看他接下来做什么。';
    return (
      (d.checked ? '' : p.cue) +
      (d.familiar ? ' 上次的破绽在' + p.spot + '。' : '') +
      (d.proof
        ? ' 确证：' + p.proof
        : d.empty
          ? ' 这一下没动牌。'
          : d.checked
            ? ' 只看见了一半。'
            : '') +
      (d.proof ? ' 这一招会' + t + '。' : '') +
      (d.study ? '' : ' 记下手法或叫穿真招，多记一笔。')
    );
  }
  function settleBj(h, bj) {
    const d = h.duel,
      k = d.effect;
    let n = bj(h.top) + h.dealerPlus;
    if ([1, 10, 12, 14].includes(k) && n > 21 && h.top.length > (d.beforeDraw ?? 2)) {
      h.discard.push(h.top.pop());
      n = bj(h.top) + h.dealerPlus;
      h.log.push('最后一张离开了庄家的牌。');
    }
    if (k === 18 && [22, 23].includes(n)) h.dealerPlus -= 2;
    if (d.point && n < 21 && (k !== 11 || n === 16)) h.dealerPlus += 1;
  }
  w.Duels = { sideHint, notes, styles, init, profile, begin, adjust, menu, settleBj };
})(window);
