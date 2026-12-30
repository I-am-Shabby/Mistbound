(function (window) {
  'use strict';

  const scenes = {
    intro: [
      ['', '我坐在石阶上，脚边落了一小片云。'],
      ['我', '这是哪儿？'],
      ['天使', '天堂啊。'],
      ['我', '那我……还能回去吗？'],
      ['', '天使把一手牌扣在膝盖上，往旁边挪了挪。'],
      ['天使', '你已经死了。回不去了。'],
      ['', '我挨着他坐了很久。他没催我。'],
      ['天使', '能帮我拿一下牌吗？我想上厕所。'],
      ['我', '天使也要上厕所？'],
      ['天使', '你以为我为什么一直坐这儿？'],
      ['', '等我站起来，街对面那扇金门里正有人喊着缺一位。'],
      ['我', '天堂还开赌场？'],
      ['空椅', '还让人输钱呢。来，坐我这儿。'],
      ['', '他把搭在椅背上的外套抱回怀里。'],
      ['空椅', '都叫我空椅。没打过吧？拿这副牌试试。'],
    ],
    lesson: [
      ['', '空椅解开袖口，往我面前推了六摞筹码。'],
      ['空椅', '六十枚，给你当本钱。'],
      ['我', '我拿什么还你？'],
      ['空椅', '哪天我这儿缺个人，你肯来就行。'],
      ['', '他伸手来跟我拉钩。小指上缠着一根黑线，一直绕进袖子里。'],
    ],
    trick: [
      ['空椅', '刚才那手，你盯着牌看，我可一直在看你的手。'],
      ['', '他摊开手心。方才压在杯底的那张牌，正躺在他掌心里。'],
      ['我', '那杯子底下呢？'],
      ['空椅', '自己掀。'],
      ['', '底下也有一张。花色变了。'],
      ['空椅', '想学换牌？来，你当着我的面换一次。'],
    ],
    lost: [
      ['', '一枚筹码滚到雾手腕边，被他轻轻挡住。'],
      ['我', '奇怪。我明明看见……'],
      ['', '雾手用拇指擦过牌角，无名指跟着压了一下。'],
      ['雾手', '再来吗？'],
      ['', '我低头去看那张牌。牌已经收走了。'],
    ],
    relic: [
      ['', '委托的报酬里，夹着一张对折过的生日牌。'],
      ['', '第24张。折痕里挤着两个签名：雾手、白鸦。'],
      ['', '我朝老位子看过去。雾手的拇指停在牌角。他头一次没把折痕压平。'],
      ['我', '这两个名字怎么会签在一块儿？'],
      ['听雪', '天堂赌场最会骗人的两个家伙，合伙骗过地狱一次。'],
      ['听雪', '你把牌摊平，看看他们那天押了什么。'],
      ['', '纸上浮出一行小字：一个孩子出生时的记忆。'],
      ['', '我把底下的年月日，挨个数了两遍。'],
      ['我', '二十四年前……我就是那天出生的。'],
    ],
    descent: [
      ['', '我把生日牌放到空椅面前。黑线猛地绷紧，勒翻了他的杯子。'],
      ['空椅', '这回总算能把你那段记忆取回来了。'],
      ['我', '我还没说这是谁的。'],
      ['', '他弯腰去捡杯子。黑线的另一头，穿过了脚下的大理石。'],
      ['空椅', '他们拿你的记忆抵押，说要救你的命。我替你担了债。'],
      ['空椅', '你一死，地狱赌场就来找我收债了。'],
      ['我', '所以你给我留座，给我钱，教我换牌……'],
      ['空椅', '我得让你有本事把这张牌弄到手。我的手快保不住了。'],
      ['我', '拿去。'],
      ['空椅', '我拿去没用。得你亲自去地狱赌场，认回那段记忆。'],
      ['空椅', '只要你能证明他们押的是偷来的东西，这根线就能解开。'],
      ['', '他试了两次，都没能把杯子捡起来。'],
      ['我', '走吧。我得看看我出生那天，到底是谁把我押上了桌。'],
      ['我', '手给我。咱俩拉过钩的。'],
    ],
    below: [
      ['', '地狱赌场里，铁算盘正低头一针针地缝自己的影子。'],
      ['', '空椅手上的线，一路牵到他针眼里。'],
      ['铁算盘', '来还债？'],
      ['我', '来认领失物。'],
      ['', '我把第24张生日牌推了过去。针停了。'],
      ['铁算盘', '那你可得听仔细了。头一声哭，很容易认错。'],
    ],
    truth: [
      ['', '我沿着折痕把生日牌揭开。两层纸之间，传出一声啼哭。'],
      ['白鸦', '你抱稳点儿，雾手。头一回当爸爸，手抖成这样。'],
      ['', '哭声断了。桌对面，雾手的无名指悬在牌角，迟迟没压下去。'],
      ['我', '那天抱着我的……是你们俩？'],
      ['雾手', '嗯。'],
      ['白鸦', '那晚出了车祸。你刚出生，护士让你爸抱了你一下。天没亮，我们俩就都走了。'],
      ['白鸦', '你还在抢救。我偷了你出生时的记忆，他把哭声藏进了折缝里。'],
      ['雾手', '我们骗他们，说你没活下来。'],
      ['白鸦', '地狱只收死人的记忆。我们拿它换了两张往返阳间的船票。'],
      ['雾手', '头一趟回去，我俩凑齐了你的手术费。'],
      ['我', '既然能回去，为什么把我留给那两个人？'],
      ['白鸦', '他们为了那笔抚养费才肯收你。可我们一认你，地狱就知道你还活着。'],
      ['我', '他们把我锁在门外的那些晚上，你们来过吗？'],
      ['雾手', '来过。'],
      ['白鸦', '那时候，好多人肯花大价钱，让我们替他们回去见家里人。'],
      ['雾手', '我怕丢了船票。'],
      ['', '门口的灯要跺一下脚才会亮。我记得有一晚，它自己亮过一次。'],
    ],
    final: [
      ['我', '那声哭是我的。我活了二十四年。谁也没问过我肯不肯押。'],
      ['', '铁算盘剪断了黑线。我把生日牌收回口袋，折痕贴着手心。'],
      ['空椅', '我都想好了，这桌咱们四个正好……'],
      ['', '他拉开半把椅子，又停住了。'],
      ['空椅', '算了。你想跟谁坐？'],
      ['白鸦', '我能不能再陪你过一次生日？'],
      ['我', '你知道我上一个生日，许的什么愿吗？'],
      ['', '她摇了摇头。'],
      ['我', '我一个也没许。蜡烛都没点。'],
    ],
    forgive: [
      ['我', '那就从这回开始吧。我愿意原谅你们。'],
      ['我', '下次再来，先敲门。等我说进来。'],
      ['', '雾手在桌边敲了两下。'],
      ['', '白鸦刚要坐下，他伸手拉住了她的袖口。'],
      ['我', '进来吧。'],
    ],
    refuse: [
      ['我', '我今天不想原谅你们。也不想跟你们过生日。'],
      ['', '白鸦张了张嘴。雾手把两把椅子轻轻推回桌底。'],
      ['空椅', '那我呢？'],
      ['我', '你先坐。我还有笔账要跟你算。'],
      ['', '我把外套从旁边的椅背上拿了下来。'],
    ],
  };

  // 每条线索是一次性的剧情事件，沿用委托的「事件名 → 第几晚」标记。
  // 只凭公开牌面和动静判断；不保存暗牌，也不从最近 16 手里推算永久进度。
  const leads = {
    story01: ['bj', '牌角的指印', '再遇雾手，看看他擦过牌角后，哪根手指跟着落下来。'],
    story02: ['bj', '多出来的一点', '去打 21 点。记住庄家的两张起手牌，收牌时对一遍点数。'],
    story03: ['bac', '椅子底下的回声', '去打百家乐。听完那句「我看好」，先猜他心里选了哪边。'],
    story04: ['tx', '椅背里的纸条', '去打德州。底注不算，谁先往池里多推了筹码？'],
    story05: ['', '替我答话的椅子', '任选一桌。听见第二声，先按住它，再出牌。'],
  };
  const routes = {
    story01: ['finger', 'recall'],
    story02: ['call', 'count'],
    story03: ['ear', 'light'],
    story04: ['read', 'bet', 'quiet'],
    story05: ['hold', 'replay'],
    final: ['stop', 'wait'],
  };
  const routeFor = (r, id) => routes[id]?.find((key) => r.claimed['route:' + key]);
  const found = (r, id) => !!routeFor(r, id);
  const pending = (r) => Object.keys(leads).find((id) => !r.claimed[id]);
  function active(s, game) {
    const r = s.realm,
      id = pending(r);
    if (
      !id ||
      !r.learned ||
      r.truth ||
      (id === 'story01' ? !r.fog || window.Realms.isHell(s) : !window.Realms.isHell(s))
    )
      return;
    if (game && leads[id][0] && game !== leads[id][0]) return;
    return id;
  }
  const notes = {
    finger: '我没看那张红六。他的无名指压下来，指甲恰好嵌进了旧折痕。',
    recall: '我在黑蜡的旧牌上按了一下。指甲印合上了。原来那张红六只是让我分心的。',
    call: '我当场叫穿了那一手。记分灯退回去，旧桌上的刻痕却没退。',
    count: '我把庄家的头两张牌推回刻痕里。牌没变，木头上却多刻了一点。',
    ear: '我听出了他话里的意思。庄闲两边都收了牌，我身下又响了一声。',
    light: '我把起手牌摆回两盏灯下。灯都灭了，椅子底下还有回声。',
    read: '我盯着他落注的手。筹码还没停，纸条就从椅背里探出了一角。',
    bet: '我顺着第一笔开注去摸，指尖碰到了一张纸。上头的字迹跟我一模一样。',
    quiet: '没人开注。纸条没动，我顺着露出来的一角摸到了椅背里的缝。',
    hold: '第二声刚响，我就按住了椅底。那句「我愿意」只说出了一个「我」。',
    replay: '我把这一手倒回去听。我的嘴还没张开，椅子就用我的声音答应了。',
    stop: '我在那根无名指落下以前按住了牌角。雾手把手收了回去。',
    wait: '我把手摊开，等他自己松手。雾手慢慢把那道折痕留给了我。',
  };
  function mark(s, id, route) {
    const r = s.realm;
    if (found(r, id)) return;

    r.claimed['route:' + route] = s.day;
    if (s.match?.settled && r.record[0]) r.record[0].log.push(notes[route]);
    else if (s.match) s.match.hand.log.push(notes[route]);
    return notes[route];
  }
  const point = (c) => (c[0] === 'A' ? 1 : Math.min(10, parseInt(c, 10) || 10));
  const pairSum = (cards) => point(cards[0]) + point(cards[1]);
  const predicted = (v) =>
    v.log.find((x) => x.startsWith('复盘：') && x.includes('锁定'))?.match(/锁定(庄|闲)/)?.[1];
  function stage(s) {
    const m = s.match,
      r = s.realm;
    if (!m) {
      if (!r.scene && r.fog >= 3 && s.day >= 3 && active(s) === 'story01') return 'story01';
      return;
    }
    if (!m.paid || m.kind === 'first') return;
    if (m.kind === 'final') return 'final';
    const id = active(s, m.games[0]);
    if (id === 'story01' && m.npc !== '雾手') return;
    return id;
  }
  // 识局或叫穿确实成功才跳过手动核对。下注的真假不等同于出千。
  function onResult(s, v) {
    const id = stage(s),
      r = s.realm;
    if (!id || found(r, id) || !v.done) return;
    if (id === 'story02' && v.npcReveal?.via === 'call') mark(s, id, 'call');
    if (id === 'story03') {
      const guess = r.claimed['listen:庄'] ? '庄' : r.claimed['listen:闲'] ? '闲' : '';
      if (
        (guess && predicted(v) === guess) ||
        v.log.some((line) => line.startsWith('识局成立：刚才那句话'))
      )
        mark(s, id, 'ear');
      delete r.claimed['listen:庄'];
      delete r.claimed['listen:闲'];
    }
    if (id === 'story04' && v.log.some((line) => line.startsWith('识局成立：这笔下注')))
      mark(s, id, 'read');
  }
  // 题面和可选动作始终由当前一手重建。关掉窗口或读档不重掷、不再结算。
  function inquiry(s) {
    const r = s.realm,
      m = s.match,
      id = stage(s);
    if (!id || found(r, id)) return;
    const v = m && window.Cards.view(m.hand);
    if (id === 'final') {
      if (v.done) return;
      return {
        id,
        title: '雾手的手又伸了过来',
        ask: '拇指擦过牌角。那根无名指还悬着。',
        options: ['按住牌角，让他住手', '摊开手，等他自己松开'],
        routes: ['stop', 'wait'],
      };
    }
    const title = leads[id][1];
    if (id === 'story01')
      return {
        id,
        title,
        ask: m ? '拇指擦过去了。这次，你盯哪儿？' : '黑蜡把旧牌摊开。雾手擦过牌角，接下来呢？',
        options: ['去找那半张红六', '看无名指落在哪儿', '看他收了几枚筹码'],
        answer: 1,
        route: m ? 'finger' : 'recall',
        help: '红六只出现过一回。每回收牌，他都用无名指压住拇指擦过的地方。',
      };
    if (id === 'story05')
      return {
        id,
        title,
        ask: v.done
          ? '把刚才那一手倒回去听。对面先敲了一下，接着，谁替我说了「我愿意」？'
          : '桌对面一声轻响。第二声紧跟上来。我的嘴还没动，已经有个声音在说「我……」',
        options: ['捂住对面的手', '压住桌上的筹码', '按住自己的椅子底下'],
        answer: 2,
        route: v.done ? 'replay' : 'hold',
        help: '想想庄闲灯灭后，那声回音从哪儿传来。我的椅子在震。',
      };
    if (!v.done) {
      if (
        id === 'story03' &&
        !r.claimed['listen:庄'] &&
        !r.claimed['listen:闲'] &&
        v.actions.some((a) => a.id === 'pick0')
      )
        return {
          id,
          title: '听听口风',
          ask:
            (v.log.find((x) => x.includes('我看好')) || '') +
            ' 他自己会选哪边？猜完照常下注，不必跟他。',
          options: ['他选庄', '他选闲'],
          routes: ['庄', '闲'],
        };
      return;
    }
    if (id === 'story02') {
      const pair = v.top.slice(0, 2),
        sum = pairSum(pair),
        total = sum + (sum <= 11 && pair.some((c) => c[0] === 'A') ? 10 : 0);
      const low = Math.max(4, Math.min(19, total - (point(pair[0]) % 3)));
      return {
        id,
        title,
        ask: '旧桌把点数刻在了木头上。只算庄家头两张牌，不算点片和补牌。该刻几点？',
        piles: [['庄家起手', pair]],
        options: [low, low + 1, low + 2].map((n) => n + ' 点'),
        answer: total - low,
        route: 'count',
        help: 'J、Q、K 算 10。A 能算 11 就算 11，超过 21 再改成 1。两张牌合计 ' + total + ' 点。',
      };
    }
    if (id === 'story03') {
      const a = pairSum(v.top) % 10,
        b = pairSum(v.bottom) % 10;
      return {
        id,
        title,
        ask:
          (predicted(v) ? '收牌时，他锁的是' + predicted(v) + '。' : '') +
          '把拦牌和第三张都撤掉。只看起手，哪边的补牌灯该亮？',
        piles: [
          ['庄', v.top.slice(0, 2)],
          ['闲', v.bottom.slice(0, 2)],
        ],
        options: ['都不亮', '只亮庄', '只亮闲', '两边都亮'],
        answer: Number(a <= 5) + 2 * Number(b <= 5),
        route: 'light',
        help: `只看个位，0 到 5 点亮灯。庄 ${a} 点，闲 ${b} 点。`,
      };
    }
    const moves = v.log.filter((line) =>
      ['你', m.npc].some(
        (name) =>
          line.startsWith(name) &&
          /^(过牌。|跟注 \d+ 枚。|开注 \d+ 枚|跟上再加 \d+ 枚)/.test(line.slice(name.length)),
      ),
    );
    const first = moves.find((line) => /开注|跟上再加/.test(line));
    return {
      id,
      title,
      ask: '金喉说这张纸跟着赢家走。我只信桌上的筹码。底注不算，这手谁先开注？',
      options: ['我先开注', m.npc + '先开注', '没人开注'],
      answer: first ? Number(!first.startsWith('你')) : 2,
      route: first ? 'bet' : 'quiet',
      review: moves,
      help: first ? '跟注和过牌都不算。第一笔是：' + first : '双方都只下了底注。没有人开注。',
    };
  }
  function investigate(s, id, index) {
    const q = inquiry(s);
    if (!q || q.id !== id || !Number.isInteger(index) || !q.options[index]) return;
    if (q.answer !== undefined && q.answer !== index) return { help: q.help };
    const route = q.routes?.[index] || q.route;
    if (id === 'story03' && !s.match.settled) {
      s.realm.claimed['listen:' + route] = s.day;
      return { note: '我猜他会选' + route + '。等他亮出选择，再听椅子底下的动静。' };
    }
    return { note: mark(s, id, route) };
  }
  function cue(s, v) {
    const id = stage(s);
    if (!id) return '';
    const r = s.realm,
      route = routeFor(r, id);
    if (route) {
      const log = s.match.settled ? r.record[0]?.log : v.log;
      return log?.includes(notes[route]) ? notes[route] : '';
    }
    if (id === 'story02' && v.actions.some((a) => a.id === 'object'))
      return '留心他的动作。可以当场叫穿，也可以等收牌时再对点数。';
    if (id === 'story02' && v.actions.some((a) => a.id === 'accusepoint'))
      return '灯闪了一下。要叫穿吗？没把握的话，收牌时再对点数。';
    if (id === 'story03') {
      const side = r.claimed['listen:庄'] ? '庄' : r.claimed['listen:闲'] ? '闲' : '';
      if (v.done) return '灯灭了。把起手牌摆回去，看看哪盏灯本来该亮。';
      if (side) return '我猜他选了' + side + '。这手我押哪边，另算。';
      if (!v.actions.some((a) => a.id === 'pick0'))
        return '留意两边的补牌灯。收牌时，听听椅子底下。';
    }
    if (id === 'story04' && v.actions.some((a) => a.id === 'readbet'))
      return '椅背里有张纸在响。读读这笔下注，或者记住谁先开注。';
    return leads[id]?.[2] || '';
  }
  // 保持原场景与行号，旧断点接着原来那句话往下读。
  function lineFor(s) {
    const r = s.realm;
    if (r.scene === 'relic' && r.line === 0 && found(r, 'story01'))
      return r.claimed['route:finger']
        ? '黑蜡把生日牌递给我。雾手指甲压过的那道月牙，正好扣住折缝。'
        : '我照着黑蜡给的旧牌把折角一掀，里面还夹着一张生日牌。';
    if (r.scene === 'truth' && r.line === 0 && found(r, 'story05'))
      return (
        (r.claimed['route:hold']
          ? '我松开椅底。纸上那个「我」也消失了。'
          : '我把纸条翻到背面。椅子又替我说了一遍「我愿意」。') +
        '我揭开生日牌，折缝里传出一声啼哭。'
      );
    if (r.scene === 'final' && r.line === 0 && found(r, 'story05'))
      return '你听见了吧？那时候我只会哭。说「我愿意」的是这把椅子。';
    if (r.scene !== 'final' || r.line !== 1) return scenes[r.scene][r.line][1];
    const net = r.record[0]?.net;
    const result =
      net > 0
        ? '雾手把输掉的筹码推给我。'
        : net < 0
          ? '我把输掉的筹码数给他。'
          : '和局。我们各自收回了底注。';
    return (
      result +
      (r.claimed['route:stop']
        ? '他绕开我的手，把生日牌留在原地。'
        : r.claimed['route:wait']
          ? '他摊开掌心，跟我刚才一样。'
          : '这次，他连那道折痕都没碰。') +
      '铁算盘剪断了黑线。'
    );
  }
  window.RealmStory = {
    scenes,
    leads,
    routes,
    found,
    active,
    notes,
    routeFor,
    stage,
    onResult,
    inquiry,
    investigate,
    cue,
    lineFor,
  };
})(window);
