// 先让对方愿意听，再掷骰。问话、说服和学会是三个独立的存档节点。
(function (w) {
  'use strict';
  const scene = (
    school,
    dc,
    opening,
    question,
    choices,
    answer,
    invite,
    wrong,
    miss,
    win,
    again,
  ) => ({ school, dc, opening, question, choices, answer, invite, wrong, miss, win, again });
  const scenes = {
    空椅: scene(
      '命术',
      7,
      '他给我搬了把椅子。椅背上贴着一张纸条，写着「常来」。',
      '我要是不在，你还认得这张桌子吗？',
      [
        '你把招教我，以后就不用守在这儿了。',
        '往里挪挪。我也给你留个座。',
        '这儿的椅子都一样，坐哪儿都行。',
      ],
      1,
      '给我留的？那我要是哪天来晚了呢？',
      ['他把「常来」撕了下来。「也是，省事了。」', '', '「哦。」他把旁边那把也搬走了。'],
      '他站着陪我打完了这手。走的时候，回头看了一眼那把椅子。',
      '我把牌扣在他的空位上。他隔着半个厅就喊：「对！别让人收走，我马上来！」',
      '那把椅子还在。这回，他把外套搭了上去。',
    ),
    雾手: scene(
      '影术',
      11,
      '他把一张牌推到灯下。两只手都摊开了。桌面上却有三道指影。',
      '哪只手？',
      ['左手。你一直在擦牌角。', '把袖子卷起来，我就知道了。', '都不是。把灯往我这边挪一点。'],
      2,
      '他没动。灯下那根无名指倒是弯了弯。',
      ['「再看。」他把左手揣进了兜里。', '他卷起两只袖口。桌上仍有三道影子。', ''],
      '我一伸手，牌就落了地。他替我捡起来。「慢了。」',
      '他用无名指轻轻按住我的指节。灯下，一张牌分出了两道影子。「这回，挑一张。」',
      '他没问我来干什么。灯已经挪到我这边了。',
    ),
    听雪: scene(
      '忆术',
      9,
      '她递来半杯雪水。杯底有人在喊「姐姐」，后半句话还冻着。',
      '化开就能听全了。你想知道她还说了什么吗？',
      ['把杯盖给我。等她自己来揭。', '你要是不敢听，我替你听。', '她都喊你了，你怎么还不答应？'],
      0,
      '可你不是来学怎么听的吗？',
      [
        '',
        '她把杯子贴在胸前。「我上次也是这么劝自己的。」',
        '她轻轻应了一声。杯底又响起一模一样的「姐姐」。',
      ],
      '杯盖碰了一下杯沿。她缩回手。「我还是想再听一遍。」',
      '她盖好杯子，往空杯里发了张牌。「听见没有？牌有两声。别人的话，听到这儿就够了。」',
      '她带来两只空杯。那半杯雪水没带来。',
    ),
    白鸦: scene(
      '忆术',
      11,
      '她挑走我碟子里最后一颗酸糖，剥了颗甜的，放回原处。',
      '上回酸得眼泪都出来了。今天还要？',
      ['你挑的总是好的。', '要。你问我一声，我也许就分你一半。', '你留着吧，我以后不吃糖了。'],
      1,
      '她把糖捏在指间。「要是还酸呢？」',
      ['她又挑走一颗。「那我就替你选了。」', '', '她把两碟糖都收进了抽屉。'],
      '她摊开手，糖纸已经空了。「瞧，我又替你剥了。」',
      '她把糖递回来，没松手。「要我替你换吗？」我摇头。她笑了：「那你自己来。先把牌上的名字擦掉。」',
      '两颗糖一酸一甜，都还裹着纸。她把碟子推到正中。',
    ),
    月食: scene(
      '律术',
      9,
      '他摘了印戒，请我坐上那把高椅。隔桌的人也跟着站起来。',
      '你也觉得那把椅子好？',
      ['您请我坐，我就坐。', '等他们走了，我再说实话。', '不坐。太高了，脚够不着地。'],
      2,
      '他往椅子底下看了一眼。「你当着我的面也敢说不？」',
      ['「我说的是请。」他又戴上了戒指。', '他扫了一眼四周。半个厅的人都起身走了。', ''],
      '他正想开口，侍者已经扛来了一排脚凳。我们只好先挪桌子。',
      '他光着手指敲了敲桌。「好。现在轮到你立一条规矩。我也得守。」',
      '他把高椅换成了两把矮凳。「这回呢？」',
    ),
    典梦人: scene(
      '命术',
      9,
      '梦书里，买面包的队伍拐过了第三个街角。最后一个孩子踮起脚，还是看不见柜台。',
      '添一笔就能让他排到头一个。你替我写？',
      ['把我画在他后面。我想问问他想吃哪种。', '我把前面的人擦掉。', '你说过不能改。合上吧。'],
      0,
      '「他可要等很久。」他递过来的笔还沾着面粉。',
      ['', '书里一片骂声。孩子把面包藏到了背后。', '书合上了。里面还传来孩子跺脚的声音。'],
      '笔尖刚碰到纸，孩子就回头了。他飞快地合上书。「别让他看见我。」',
      '孩子选了葡萄干。典梦人把笔塞进我手里。「记住这页。下一页要是写坏了，咱们就翻回来。」',
      '梦里有人往后招手。队尾多空出了一个人的位置。',
    ),
    黑蜡: scene(
      '影术',
      10,
      '幕布上那只兔子谢了三次幕。掌声停了，帘子后面的一双旧手套还在等。',
      '海报只剩一行。写谁？',
      ['写你。观众都是冲你来的。', '把我的名字划了，写上你们两个。', '干脆谁也不写。'],
      1,
      '「你今晚也出了力。」他用指头量了量那一行。',
      ['兔子垂下两只耳朵。他把笔帽扣回去了。', '', '「上回少了一个名字。这回少两个。」'],
      '他写了第一个字，又拿袖口擦掉。「我得先问问他还愿不愿意。」',
      '旧手套从帘子后递出半截蜡。「你举灯，我教你的影子先摸。」',
      '旧手套把海报裁宽了一寸。现在写得下三个名字了。',
    ),
    一刻钟: scene(
      '时术',
      9,
      '弟弟唱到最后一句，他又把沙漏横了过来。尾音卡住了，台上的人憋红了脸。',
      '沙走完，他就得走了。',
      ['把沙漏倒过来，再唱一遍。', '我替你去拦他。', '先让他喘口气。我陪你听到最后。'],
      2,
      '「他最后那个音，老跑调。」他把手松开了一点。',
      ['歌从头响起。台上的人没再看他。', '「别去。」他攥紧了表链。', ''],
      '最后一粒沙卡住了。他用指甲拨了半天，没舍得把它弹下去。',
      '最后一个音果然跑了。他笑着鼓完掌，把沙漏交给我。「横过来，牌就能等你一会儿。人不行。」',
      '台上在试音。他把沙漏搁在离自己最远的地方。',
    ),
    金喉: scene(
      '契术',
      10,
      '他开价只要一声喝彩。摊开的契纸上，「一声」后头留着整整半页空白。',
      '怎么，舍不得替我叫一声好？',
      [
        '就今晚，就这一声。剩下的地方划掉，你先签。',
        '往后你每次上台，我都来。',
        '要不，我把别人的掌声买给你？',
      ],
      0,
      '「划掉可就添不回来了。」他的铃铛悄悄响了半声。',
      ['', '「成交。」他卷起契纸。我还没来得及问学费。', '他的嗓子忽然哑了。「别人的，不卖。」'],
      '他拿起笔，在空白处绕开了我的那道线。「还漏了个角。」',
      '我把最后一个角也涂黑。铃铛终于响了。「好！这回算我替你叫的。来，教你怎么给赌注留条退路。」',
      '契纸已经裁短了。他递来一支比昨天粗一倍的笔。',
    ),
    铁算盘: scene(
      '律术',
      10,
      '猫把一颗旧算珠拨到我脚边。账上记着半条鱼，碗里却堆了满满一条。',
      '你说，剩下那半条记谁账上？',
      [
        '猫的。明天扣回来就是了。',
        '记你账上。把珠子找回来的人，高兴的是你。',
        '一笔勾掉，没人知道。',
      ],
      1,
      '「那你算算，我高兴这一回值多少？」',
      ['猫叼着算珠又走了。他望着空掉的那一格。', '', '「我知道。」他把账本转了回去。'],
      '我报了三个价，他都摇头。猫吃完了鱼，他还在等第四个。',
      '「算不出来？」我点点头。他把珠子拆成两半。「那就分开记。鱼归鱼，人情归人情。」',
      '猫趴在账本上。那半条鱼底下，已经写了他的名字。',
    ),
  };
  // 选中要害后，再由玩家把话说完；把代价留在这句承诺里。
  const appeals = {
    空椅: '我把自己的牌扣在这儿。你来得再晚，也知道我等过你。',
    雾手: '灯归我挪。再来一次，我不看你的手。',
    听雪: '我只听牌。她没说完的那半句，咱俩谁都别听。',
    白鸦: '酸就酸一会儿。你教我换，下次我自己选。',
    月食: '我敢。你把戒指放在这儿，待会儿也拒绝我一次。',
    典梦人: '他要是不想等，我陪他走。先让我问问他。',
    黑蜡: '我站到灯后头去。你们两个，能再演一遍吗？',
    一刻钟: '你给我打拍子。他唱完，咱俩一块儿鼓掌。',
    金喉: '那就别添了。你教我看清小字，我当面给你叫好。',
    铁算盘: '你把鱼钱和这份高兴拆开算，教我怎么算前一笔。',
  };
  const book = (s) => s.realm.apprentice || {};
  const entry = (s, n) => book(s)[n] || { marks: 0, level: 0, fails: 0 };
  function change(s, n) {
    const b = (s.realm.apprentice ??= {});
    return (b[n] ??= { ...entry(s, n) });
  }
  function progress(s, n) {
    const e = entry(s, n),
      a = s.affinity[n] || 0;
    const bonus = Math.min(
      5,
      s.realm.level.die + Number(a >= 10) + Number(e.marks >= 2) + Math.min(2, e.fails),
    );
    return {
      ...e,
      bonus,
      dc: scenes[n].dc,
      ready: !!(
        s.realm.learned &&
        s.realm.seen.includes(n) &&
        e.marks &&
        !e.level &&
        e.day !== s.day &&
        s.energy >= 1
      ),
    };
  }
  function available(s) {
    return !s.match && !s.realm.scene && !s.realm.reply && !s.realm.lesson;
  }
  function ask(s, n) {
    if (!available(s) || !Object.hasOwn(scenes, n) || !progress(s, n).ready) return false;
    s.realm.lesson = { n, step: 'intro' };
    return true;
  }
  function answer(s, id) {
    const t = s.realm.lesson;
    if (!t || s.match || s.realm.scene) return false;
    const { n, step } = t,
      d = scenes[n],
      p = progress(s, n);
    if (step === 'intro' && id === 'listen') {
      t.step = 'choice';
      return true;
    }
    if (step === 'choice' && Number.isInteger(id) && id >= 0 && id < d.choices.length && p.ready) {
      const e = change(s, n);
      s.energy--;
      e.day = s.day;
      t.pick = id;
      if (id !== d.answer) {
        e.fails++;
        t.step = 'wrong';
      } else {
        t.step = 'roll';
        t.bonus = p.bonus;
        t.dc = p.dc;
      }
      return true;
    }
    if (
      step === 'roll' &&
      id === 'note' &&
      t.pick === d.answer &&
      p.marks >= 2 &&
      t.bonus < 5 &&
      !t.note
    ) {
      t.note = true;
      t.bonus++;
      change(s, n).marks--;
      return true;
    }
    if (step === 'roll' && id === 'roll' && t.pick === d.answer && !p.level) {
      const e = change(s, n);
      t.result = { ...w.RealmGrowth.roll(t.bonus, t.dc), lesson: true, gain: 0 };
      t.step = 'result';
      if (t.result.success) {
        e.level = 1;
        for (const game of ['bj', 'bac', 'tx']) {
          const list = kit(s, game);
          const art = w.Arts.list.find(
            (a) => a.n === n && a.game === game && a.lv === 1 && unlocked(s, a),
          );
          if (art && list.length < slots(s)) list.push(art.id);
        }
      } else e.fails++;
      return true;
    }
    if (id === 'back' && step !== 'roll') {
      delete s.realm.lesson;
      return true;
    }
    return false;
  }
  const slots = (s) => 1 + Number(s.realm.level.trick >= 1) + Number(s.realm.level.trick >= 3);
  function kit(s, g) {
    return ((s.realm.loadout ??= {})[g] ??= []);
  }
  function equip(s, id) {
    const a = w.Arts.list.find((a) => a.id === id);
    if (!available(s) || !a || !unlocked(s, a)) return false;
    const list = kit(s, a.game);
    if (list.includes(id)) list.splice(list.indexOf(id), 1);
    else if (list.length < slots(s)) list.push(id);
    else return false;
    return true;
  }
  function unlocked(s, a) {
    return (
      entry(s, a.n).level >= a.lv &&
      (!a.partner || entry(s, a.partner).level > 0) &&
      (!a.secret || s.realm.truth)
    );
  }
  function next(s, n) {
    const e = entry(s, n),
      lv = e.level;
    return {
      price: [0, 8, 14, 22, 32][lv],
      need: [0, 1, 2, 3, 4][lv],
      bond: [0, 0, 0, 10, 20][lv],
    };
  }
  function upgrade(s, n) {
    if (!available(s) || !Object.hasOwn(scenes, n)) return false;
    const e = entry(s, n),
      p = next(s, n);
    if (!p.price || e.marks < p.need || (s.affinity[n] || 0) < p.bond || s.chips < p.price + 5)
      return false;
    s.chips -= p.price;
    e.level++;
    return true;
  }
  // 只预订下一手，发牌前可反悔。教学、剧情桌和二十枚桌不消耗约定。
  const vows = {
    hush: {
      n: '听雪',
      name: '噤声誓言',
      line: '她把手指按在唇上。「我可以替你再听一次。可你得保证，不管听见什么，都不喊出来。」',
      rule: '对上特殊牌客时，千术掷骰失败可自动再掷一次。这手不能叫穿，也不能用王令。',
    },
    share: {
      n: '金喉',
      name: '同舟契',
      line: '「亏两枚，我替你掏。赚两枚呢？」他推来两只小碟，离自己近的那只深一些。',
      rule: '输了退回最多 2 枚，赢了交出最多 2 枚。和局不收钱。不能同时用拆魂、赦免、恶魔的买卖、偷来的结果或恶魔的退路。',
    },
    eye: {
      n: '铁算盘',
      name: '独眼天平',
      line: '他拨了拨算珠。「算珠替你盯着另一头。要是刚好打平，算我赢一枚。」',
      rule: '对上特殊牌客时，盯住手边或灯下，任选一处都能看清真伪。代价是和局扣 1 枚。',
    },
  };
  function reserve(s, id) {
    const r = s.realm;
    if (!available(s) || r.vowDay === s.day) return false;
    if (!id) {
      delete r.vow;
      return true;
    }
    if (!Object.hasOwn(vows, id) || !entry(s, vows[id].n).level) return false;
    r.vow = id;
    return true;
  }
  function active(s, n) {
    const r = s.realm,
      id = r.vow;
    if (
      !Object.hasOwn(vows, id) ||
      !entry(s, vows[id].n).level ||
      r.vowDay === s.day ||
      (id !== 'share' && !Object.hasOwn(scenes, n))
    )
      return '';
    return id;
  }
  function load(s, g) {
    const r = s.realm,
      u = r.uses?.day === s.day ? r.uses : {};
    return {
      items: (r.loadout?.[g] || []).slice(0, slots(s)).flatMap((id) => {
        const a = w.Arts.list.find((a) => a.game === g && a.id === id);
        return a && unlocked(s, a) ? [{ id, lv: entry(s, a.n).level }] : [];
      }),
      high: 2 - (u.high || 0),
      forbidden: 1 - (u.forbidden || 0),
      mask: r.level.mask,
      pact: r.level.pact,
      insight: r.level.insight,
      expert: Object.keys(book(s)).filter((n) => entry(s, n).level >= 4),
      known: Object.keys(book(s)).filter((n) => entry(s, n).marks >= 2),
    };
  }
  function settle(s, h) {
    if (h.art?.vow) {
      s.realm.vowDay = s.day;
      delete s.realm.vow;
    }
    if (h.duel) {
      const e = change(s, h.npc);
      e.marks = Math.min(4, e.marks + (h.duel.study || 1));
      if (h.duel.real && h.duel.resolved) {
        const observed = (e.observed ??= {});
        observed[h.game] = (observed[h.game] || 0) | (1 << h.duel.move);
      }
    }
    if (h.art?.spent) {
      const r = s.realm;
      if (r.uses?.day !== s.day) r.uses = { day: s.day, high: 0, forbidden: 0 };
      r.uses[h.art.spent]++;
    }
  }
  w.Apprentice = {
    appeals,
    vows,
    reserve,
    active,
    scenes,
    entry,
    progress,
    ask,
    answer,
    slots,
    equip,
    upgrade,
    next,
    unlocked,
    load,
    settle,
  };
})(window);
