// 只负责演出。Story / Game 持有分支和结算；只有原选项会冒泡给 app.js。
(function (window) {
  'use strict';

  const games = { bj: '21 点', tx: '德州', bac: '百家乐' };
  const line = (speaker, text, prop) => ({ speaker, text, prop });
  const chen = (text, prop) => line('陈遇', text, prop);
  const qi = (text, prop) => line('阿绮', text, prop);
  const lu = (text, prop) => line('陆小满', text, prop);
  const qiu = (text, prop) => line('邱工', text, prop);
  const fan = (text, prop) => line('范叔', text, prop);
  const me = (text, prop) => line('你', text, prop);
  const narrate = (text, prop) => line('旁白', text, prop);
  const slip = (label) => ({ label });
  const chip = (label) => ({ label, kind: 'chip' });
  const white = { label: '白色练习筹码', kind: 'white' };
  const nick = chip('缺角点片');
  const seat = { label: '窗 · 港湾　／　灯 · 天幕', kind: 'seat' };
  const types = { kind: 'types', label: '牌型卡' };
  const note = slip('折角手记 · 等对面先');
  const shifts = slip('港湾　／　城里 · 班表');
  const blank = slip('开场第一格　＿＿＿＿');
  const river = (open) => ({
    label: '德州 · 河牌',
    groups: [
      ['公共牌', ['K♦', '9♣', '7♥', '4♠', '2♦']],
      ['你', ['K♠', 'Q♥']],
      ['陈遇', open ? ['8♣', '8♦'] : ['?', '?']],
    ],
  });
  // 回忆中只给出总点数的牌，用示意牌组；点片不改变纸牌本身。
  const blackjack = (name, label) => ({
    label: '21 点 · 牌面示意',
    groups: [
      [`${name} · 18`, ['10♠', '8♥']],
      [name === '范叔' ? '你 · 19' : '对面 · 19', ['10♦', '9♣']],
    ],
    token: label,
  });
  const bac = (second, open) => ({
    label: `百家乐 · 第${second ? '二' : '一'}手`,
    groups: [
      [
        open ? (second ? '庄 · 8' : '庄 · 7') : '庄',
        [second ? '6♠' : '4♠', open ? (second ? '2♥' : '3♥') : '?'],
      ],
      [
        open ? (second ? '闲 · 7' : '闲 · 9') : '闲',
        [second ? '7♦' : '5♦', open ? (second ? 'K♣' : '4♣') : '?'],
      ],
    ],
  });

  // 只读刚结算的公开快照。旧存档没有快照时保留文字，不根据输赢猜底牌。
  function lastHand(s, game, label) {
    const entry = s.history?.[0];
    const snap = entry?.snapshot;
    if (
      !snap ||
      entry.npc !== '陈遇' ||
      entry.game !== game ||
      (s.match && entry.delta !== s.match.results.at(-1))
    )
      return slip(label);
    const groups = ['board', 'bottom', 'top']
      .filter((zone) => Array.isArray(snap[zone]) && snap[zone].length)
      .map((zone) => [snap[zone + 'Label'] || '', snap[zone]]);
    if (
      !groups.length ||
      groups.some(([, cards]) => cards.some((c) => !/^(?:[2-9JQKA]|10)[♠♥♦♣]$|^\?$/u.test(c)))
    )
      return slip(label);
    return { label, groups };
  }

  function checkpoint(s) {
    const m = s.match;
    if (!m || m.hand || m.settled) return null;
    const consent = window.Story.fanCheckpoint?.(s, m);
    if (consent) return { ...consent, action: 'fan' };
    const audit = window.Story.checkpoint(s, m);
    if (audit) return { ...audit, action: 'audit' };
    if (!['final', 'replay'].includes(m.kind) || m.results.length !== 2 || m.showPoint) return null;
    return {
      id: 'chen-show',
      action: 'show',
      person: '陈遇',
      title: '第三手 · 开场之前',
      body: m.review || '',
      choices: [
        { id: '收回', label: '收回点片' },
        { id: '自己', label: '说明后给自己一分' },
        { id: '陈遇', label: '说明后给陈遇一分' },
      ],
    };
  }

  // 用于局中实际产生的复盘文案和未来的新节点；保留引号外的动作。
  function split(body, speaker, prop) {
    const lines = [];
    for (const part of body.match(/「[^」]*」|[^「。！？\n]+[。！？]?/gu) || []) {
      if (part.startsWith('「')) lines.push(line(speaker, part.slice(1, -1), prop));
      else if (part.trim()) lines.push(narrate(part.trim().replace(/：$/u, '。'), prop));
    }
    return lines;
  }

  // 插话 reply / midbeat 不改 story.node；选择 ID 才是当前实际演出的节点。
  function keyOf(ev) {
    return ev.id || ev.choices[0]?.id.split('.')[0];
  }
  function script(ev, s) {
    const t = s.story;
    const [first, second] = ev.body.split('\n');
    const pact = t.tablePact;
    switch (keyOf(ev)) {
      case 'again':
        return [
          chen(
            '我叫陈遇。你那边有枚筹码滚到杯子底下了。',
            t.firstGame && lastHand(s, t.firstGame, games[t.firstGame] + ' · 收桌'),
          ),
          me('还真有。谢谢。'),
          chen('我来收杯子。咱们挪一挪？后面还有人等呢。'),
        ];
      case 'fog':
        return [
          narrate('末班船晚点了。一个抱着围裙的年轻人挤进门。'),
          chen('来，坐这儿。外套我拿走，位子给你留着呢。'),
          chen('邱工，这手他不跟。'),
          line('年轻人', '等会儿，我还在算。'),
        ];
      case 'river':
        return [
          me('河牌是张 2。凑不成同花，我手里这张 K 倒是配上了。', river(false)),
          narrate('陈遇往前推了两枚白筹码。', river(false)),
          chen('我有两对。信吗？', river(false)),
        ];
      case 'white': {
        const reveal =
          t.fogMove === '旁观'
            ? [line('年轻人', '算好了。这一手，我跟。')]
            : t.fogMove === '跟注'
              ? [chen('给你看。就一对 8。', river(true)), me('那我这对 K 赢了。', river(true))]
              : [
                  narrate('陈遇收走底池，笑着把牌翻过来。', river(true)),
                  chen('一对 8。没想到你真弃了。', river(true)),
                ];
        return [
          ...reveal,
          chen(first.match(/「(.+?)」/)?.[1] || '你刚才在想什么？'),
          narrate('年轻人赶船去了。陈遇从练习盒里摸出一枚白筹码。', white),
          chen('想试别的，下回带来。', white),
        ];
      }
      case 'oldHand':
        return [
          fan('陈遇，今天不讲戴诚赢的那手 21 点了？'),
          chen('都讲多少回了。'),
          fan('那家伙，赢一手能笑一路。'),
          fan('输急了的样子，你们怎么就不讲？'),
        ];
      case 'closing':
        return [
          qiu('港湾以后要提前打烊了。钟得往前拨一格。'),
          lu('邱工，这盒写着「天幕牌厅」。我进城的时候捎过去吧。', slip('城里 · 天幕牌厅')),
          line('老客', '你们搬走以后，最后一手谁陪他打？'),
          narrate('老客指的是邱工。大家却都看向陈遇。'),
        ];
      case 'bench':
        return [
          chen('都去城里呗。我给大伙儿留位。'),
          lu('那收了班只剩五分钟的人呢？'),
          qi('那年停航，陈遇天天等到最后一班工人下班。'),
          qi('有人只打得完一手，他也给人留张桌。'),
        ];
      case 'roster':
        return [
          qi('你看这两份班表。同一晚，我得跑两家店。', shifts),
          me('等等。城里的开场名单上，我名字后面怎么还有个勾？', slip('城里 · 开场名单　你 ✓')),
          chen('不报齐人，他们就把桌给别家了。我说你会来。'),
          chen('我都给你留了靠窗的位子。'),
        ];
      case 'shifts':
        return [
          qi(first.slice(1, first.indexOf('」')), shifts),
          qi('能帮我对一下两张班表吗？', shifts),
          narrate(second, shifts),
        ];
      case 'confirm':
        return [
          lu('我进城做新玩法。可我愿意去，跟别人该不该去是两回事。'),
          qiu('我只留港湾周末那一晚。', shifts),
          narrate(second, shifts),
        ];
      case 'shiftResult':
        return [narrate(first, shifts), qi(second.slice(1, -1), shifts)];
      case 'reply':
        return [
          qi('两边都回话了。周末那晚留港湾，城里另排。', shifts),
          qi('两张桌都有人接，不用谁赶两头了。', shifts),
        ];
      case 'boxes':
        return [
          qiu('你是舍不得这张桌，还是受不了这张桌没有你也能开？'),
          chen('反正我知道你们会来。'),
          narrate('陈遇这才看见你没点头。'),
          chen('阿绮，另一个名字拿掉。我只答应了我这边。'),
          qiu('明天搬练习盒的时候，叫上我。'),
        ];
      case 'fan':
        return [
          narrate(first),
          fan('你们是不是看我今天没力气，就把我的牌打好一点？'),
          qiu('没人替你拿牌。'),
          fan('那……陪我打一手？不押筹码。'),
        ];
      case 'fanHand': {
        const hand = blackjack('范叔', '缺角点片 · 待确认');
        return [
          me('19 点。我停。', { label: '21 点 · 牌面示意', groups: [['你 · 19', ['10♦', '9♣']]] }),
          fan('10，8。十八，我也停。', hand),
          narrate('范叔把点片推到桌心，缺角朝着你。他的手还按在上面。', hand),
          fan('我想借一点，凑个十九。行不行？', hand),
        ];
      }
      case 'chip': {
        const result =
          t.fanResult || !['allow', 'refuse'].includes(t.fanConsent)
            ? split(first, '范叔', nick)
            : t.fanConsent === 'allow'
              ? [
                  narrate('你点了头，他才把点片翻到「＋1」那面。', nick),
                  fan('十九对十九，平了。', blackjack('范叔', '＋1 · 19 对 19')),
                ]
              : [
                  fan('行，十八就是十八。你赢了。', blackjack('范叔', '收回 · 18 对 19')),
                  narrate('他在自己的十八下面画了条横线。'),
                ];
        return [
          ...result,
          fan('这枚缺角点片，带去城里吧。那里灯亮，看得清我缺哪个角。', nick),
          fan('等我有力气再去拿。', nick),
        ];
      }
      case 'midbeat':
        return [
          narrate(first, slip('随身手记')),
          qi('笔给你。这几手里，有哪一手你还记得，自己当时为什么那么选？', slip('牌桌复盘')),
        ];
      case 'program':
        return [
          lu('这不是范叔的缺角点片吗？', nick),
          lu('背面那个＋1是我画的。旁边那道歪线，戴诚划的。', nick),
          lu('开场第一格，我填德州。陈遇打这个最稳，省得冷场。', slip('开场第一格　德州')),
        ];
      case 'blank':
        return [
          chen('小满把你的话告诉我了。', slip('开场第一格　德州')),
          narrate('陈遇划掉了「德州」。', blank),
          chen('上回我替你答应了。这回你想来，第一格你填。', blank),
          chen('你先挑，我挑第二手，剩下的最后打。', types),
          narrate('新桌规就写在背面。陈遇把座牌掰成两半。', slip('双面座牌 · 窗与灯')),
        ];
      case 'ticket':
        return [
          qi(first.slice(1, first.indexOf('」')), slip('双面座牌 · 窗面')),
          qi('窗面给你。陈遇已经带着灯面去了城里。'),
          qi(second.slice(1, -1), seat),
        ];
      case 'sky':
        return t.stroll
          ? [
              qi('回来啦？', seat),
              narrate('桌边又换了一拨人。三张牌型卡还搁在你那边，原样没动。', types),
            ]
          : [
              narrate('陈遇把牌盒转了两次，才问对面。'),
              chen('明天见？'),
              line('过路客', '我就路过换个车。'),
              qi('这半块座牌……是你呀。三盏灯都亮着呢。', seat),
              qi('先转转？小满那儿有陈遇的折角手记。', types),
            ];
      case 'demoOne':
        return [
          narrate('墙上第一次挂了陆小满自己的名字。'),
          lu('上回陈遇试桌，差点让我把他的牌也翻了。'),
          lu('来，庄亮 4，闲亮 5，揭——', bac(false, false)),
          narrate('她的手已经搭上了灯。', bac(false, false)),
        ];
      case 'demoTwo':
        return [
          lu(first, bac(false, true)),
          lu('第二手，庄亮 6，闲亮 7。', bac(true, false)),
          narrate('她的手放回了膝上。灯停在等候色，直到你开口。', bac(true, false)),
        ];
      case 'note':
        return [
          lu(first, bac(true, true)),
          lu('我跟陈遇，在这点上半斤八两。', bac(true, true)),
          lu('你看他的折角手记。这是他来新店，头一回忍住没抢先下注。'),
          me('末尾只写了四个字。等对面先。', note),
        ];
      case 'seat':
        return [
          lu('邱工来试过新桌。他说，放慢半拍，比老桌好懂。'),
          lu('周五……要不要回港湾代班？', shifts),
          lu('算了。你有空就回来打。排班是我的事。', shifts),
          narrate('她笑了，把「代班」改成「来玩」。', slip('周五 · 来玩')),
        ];
      case 'alone':
        return [
          chen('以前我给晚班的人留座。有天我发烧没去。', seat),
          chen('他们给我留了张椅子，外套都搭好了。'),
          chen('到天幕头一个星期，我天天早到半小时。'),
          chen('一个人坐着，真想把你们的名字全填上去。', blank),
        ];
      case 'wait':
        return [
          me('你这次也准备等我吗？', note),
          chen('准备好了。要是打德州，我想试试先过牌。'),
          chen('真到跟前，还得看你怎么下。'),
          narrate('他把三张牌型卡推到你面前，手收了回去。', types),
          chen('这回我等你选。', types),
        ];
      case 'phone':
        return [
          narrate('港湾来了电话。范叔今晚病逝了。'),
          lu('他打电话说今晚不来。'),
          lu('邱工还给他留着椅子，以为……下周来得及。'),
          narrate('陆小满关了灯。过了一会儿，阿绮才开口。'),
          qi('要不要给港湾回个电话？'),
        ];
      case 'chipBack':
        return [
          ...(t.farewell === '回电'
            ? [qiu('人够了。'), narrate('电话没挂，听得见他把杯子一只一只收起来。')]
            : [
                narrate('你们在站台外坐了很久。车来了一班，又走了一班。'),
                narrate('回去时，桌子还在。'),
              ]),
          narrate('你把缺角点片放在桌上。陈遇摸了摸那道歪线。', nick),
          chen('戴诚那手 21 点……其实他没赢。', nick),
        ];
      case 'eighteen':
        return [
          chen('戴诚停在 18，对面 19。', blackjack('戴诚')),
          chen('我偷偷拿这枚点片给他加了一点。', blackjack('戴诚', '＋1 · 19 对 19')),
          chen('那也只是平，我却抢着报了他赢。', blackjack('戴诚', '＋1 · 和局')),
          chen('我想让他高兴。', nick),
          chen('那晚要是热闹点，就不像送他走了。', nick),
        ];
      case 'answer':
        return [
          me('戴诚当时怎么说？'),
          chen('他回头问我：「我那个十八，真能赢吗？」', blackjack('戴诚')),
          chen('我说，能。'),
          narrate('后来大家只记得那声欢呼。戴诚也已经去世了。'),
          me('那晚他更想痛快地笑一次，还是想知道自己输得明明白白？'),
          narrate('再没人能问他了。', nick),
        ];
      case 'witness':
        return [
          lu('我看见点片动了。我也鼓了掌。', nick),
          lu('他笑得那么开心，我就愿意信这是好事。'),
          narrate('邱工第二天才知道，也没纠正过。'),
          chen('范叔知道后还跟我打。'),
          chen('可他每次都先把点片推出来，等对面开口。', nick),
        ];
      case 'ready':
        return [
          chen(
            first.slice(1, -1),
            !t.fanResult && ['allow', 'refuse'].includes(t.fanConsent)
              ? blackjack('范叔', t.fanConsent === 'allow' ? '＋1 · 19 对 19' : '收回 · 18 对 19')
              : nick,
          ),
          narrate('缺角点片留在桌边。小满把灯调回等候色。', nick),
          lu('约战还在，什么时候坐下都行。', types),
        ];
      case 'score': {
        const board = slip(first);
        return [
          narrate(first),
          narrate(second, board),
          ...split(ev.body.split('\n')[2], '陈遇', board),
          ...(pact ? [narrate('约桌规矩已记下：' + pact.name + '。', board)] : []),
        ];
      }
      case 'nextGuest':
        return [
          narrate('陆小满把节目单翻到下一场，第一格还是空的。', blank),
          line('新客', '我第一次来，也能先挑吗？'),
          narrate('陈遇把三张牌型卡推过去。这一次，他没替人选。', types),
          ...(pact ? [chen(`还有一条，${pact.name}。先照这个来。`, types)] : []),
        ];
      case 'pact':
        return [
          chen(first.slice(1, first.indexOf('」')), seat),
          narrate('陈遇擦掉铅笔印，把笔递给你。', seat),
          ...(second ? [narrate(second, seat)] : []),
        ];
      case 'rematch':
        return [
          chen('下回在哪儿见？', seat),
          chen('港湾得赶在周末末班船前。收班太晚的两位，可能还是赶不上。', seat),
          lu('天幕下一场轮换表演，路过的人也能来挑牌。', seat),
        ];
      case 'sign':
        return [
          qi(first.slice(1, first.indexOf('」')), seat),
          narrate(
            '陈遇先签了自己的名字，才把笔递给你。',
            pact ? slip('座牌背面 · ' + pact.name) : seat,
          ),
          qi('港湾照新时间打烊。熟客还是一晚一桌，小满继续试她的新玩法。', seat),
        ];
      case 'chair':
        return [
          narrate('范叔的椅子上放着缺角点片。', nick),
          chen('戴诚那晚停在十八。知道自己可能输的时候，他还是停了。', blackjack('戴诚')),
          qiu('你怎么不讲他有回连输三手，还死不肯走？'),
          narrate('两人讲着讲着都笑了。'),
        ];
      case 'window':
        return [
          line('新客', '窗边还能坐吗？'),
          narrate('陆小满把点片从椅子上拿下来，往旁边挪了挪。', nick),
          lu('能。你坐。'),
        ];
      case 'fan-consent':
        return [
          fan('这点你同不同意我借？', nick),
          fan('你说不行，我就照牌面打；你要核对，我每次先把点数报出来。', nick),
        ];
      case 'chen-audit': {
        const record = lastHand(s, s.match.games[0], ev.record);
        return [...split(ev.body, '陈遇', record), chen('这一格，谁来填？', record)];
      }
      case 'chen-show': {
        const token = chip('节目点片 · 表演分');
        return [
          ...split(
            ev.body,
            '陈遇',
            lastHand(s, s.match.games[1], '第二手 · ' + games[s.match.games[1]]),
          ),
          chen('这枚节目点片，给台下一个痛快结局吗？', token),
          lu('我会先向观众说明。节目分单列，双方确认后使用，不改实分。', token),
        ];
      }
      default:
        return split(ev.body, ev.person);
    }
  }

  const escape = (text) =>
    String(text)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');

  function actor(speaker, portrait) {
    if (speaker === '旁白' || speaker === '你') return '';
    return portrait(speaker, `story|${speaker}`, 'story');
  }

  function display(prop, card) {
    if (!prop) return '';
    if (prop.kind === 'types')
      return `<div class="vn-types" aria-label="牌型卡">${Object.values(games)
        .map((game) => `<span>${game}</span>`)
        .join('')}</div>`;
    if (!prop.groups)
      return `<div class="vn-object vn-${prop.kind || 'slip'}">${escape(prop.label)}</div>`;
    const groups = prop.groups
      .map(
        ([label, cards]) =>
          `<div class="vn-group" role="img" aria-label="${escape(label)}：${cards.map((c) => (c === '?' ? '暗牌' : c)).join('、')}">
        <div aria-hidden="true">${cards.map((c) => card(c)).join('')}</div>${escape(label)}</div>`,
      )
      .join('');
    return `<div class="vn-cards"><div>${groups}</div><div class="vn-caption">${escape(prop.label)}${prop.token ? `<span class="vn-chip">${prop.token}</span>` : ''}</div></div>`;
  }

  const role = (speaker) => (speaker === '你' ? 'player' : speaker === '旁白' ? 'narrator' : 'npc');
  const views = new WeakMap();
  const mounted = new WeakMap();

  function html(ev, s, helpers) {
    if (!ev) return '';
    const lines = script(ev, s);
    if (!lines.length) lines.push(narrate(ev.body));
    const key = keyOf(ev);
    // app 可在渲染和挂载时分别读取 Story.next；不依赖事件对象的引用相等。
    views.set(s, { lines, key, helpers });
    const { speaker, prop } = lines[0];
    return `<section class="vn${ev.action ? ' vn-checkpoint' : ''}" data-vn="${escape(key)}" data-role="${role(speaker)}" aria-label="${escape(ev.title)}">
      <div class="vn-actor" aria-hidden="true">${actor(speaker, helpers.portrait)}</div>
      <div class="vn-script">
        <div class="vn-heading"><span>${escape(s.hall)} · ${escape(ev.title)}</span><span class="vn-count">1 / ${lines.length}</span></div>
        <div class="vn-prop">${display(prop, helpers.card)}</div>
        <h2 class="vn-name">${escape(speaker)}</h2>
        <div class="sr vn-live" role="status" aria-atomic="true">${escape(speaker)}：${escape(lines[0].text)}</div>
        <p class="vn-text" aria-hidden="true"></p>
        <button class="vn-next" type="button" data-vn-next></button>
        <div class="vn-choices choices" hidden></div>
      </div>
    </section>`;
  }

  function choices(ev, s, btn) {
    const costs = {
      'fog.play': window.Balance?.energy.regular ?? 1,
      'sky.note': window.Balance?.energy.focused ?? 2,
    };
    return ev.choices
      .map(({ id, label }) =>
        btn(`${ev.action || 'say'}:${escape(id)}`, escape(label), '', s.energy < (costs[id] || 0)),
      )
      .join('');
  }

  function mount(panel, ev, s) {
    const previous = mounted.get(panel);
    const root = panel.querySelector('.vn');
    const view = views.get(s);
    if (previous && previous.root === root && previous.view === view && ev) return previous.dispose;
    previous?.dispose();
    if (!root || !ev || !view || view.key !== keyOf(ev)) return;
    const { lines, helpers } = view;
    const find = (name) => root.querySelector('.vn-' + name);
    const text = find('text'),
      next = find('next'),
      menu = find('choices');
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    // 断点切换会重建整个 panel；只在同一段对话内保留读到的位置，不写存档。
    const resume = previous?.s === s && previous.view.key === view.key && previous.body === ev.body;
    const completed = resume && previous.ready;
    const state = { root, view, s, body: ev.body, index: resume ? previous.index : 0, dispose };
    mounted.set(panel, state);
    let timer, letters, offset;

    function finish() {
      clearTimeout(timer);
      text.textContent = lines[state.index].text;
      state.ready = true;
      if (state.index + 1 < lines.length) {
        next.textContent = '下一句';
        if (!panel.inert) next.focus({ preventScroll: true });
        return;
      }
      next.hidden = true;
      menu.innerHTML = choices(ev, s, helpers.btn);
      menu.hidden = false;
      if (!panel.inert) menu.querySelector('button:enabled')?.focus();
    }
    function type() {
      if (!root.isConnected || mounted.get(panel) !== state) return;
      if (motion?.matches || ++offset >= letters.length) return finish();
      text.textContent = letters.slice(0, offset).join('');
      timer = setTimeout(type, /[，。！？…]/u.test(letters[offset - 1]) ? 105 : 32);
    }
    function show(initial) {
      const { speaker, text: sentence, prop } = lines[state.index];
      const last = lines[initial ? 0 : state.index - 1];
      if (last.speaker !== speaker) find('actor').innerHTML = actor(speaker, helpers.portrait);
      if (prop !== last.prop) find('prop').innerHTML = display(prop, helpers.card);
      root.dataset.role = role(speaker);
      find('name').textContent = speaker;
      find('count').textContent = `${state.index + 1} / ${lines.length}`;
      find('live').textContent = `${speaker}：${sentence}`;
      state.ready = false;
      letters = Array.from(sentence);
      offset = 0;
      next.textContent = '显示整句';
      if (!panel.inert) next.focus({ preventScroll: true });
      if (initial && completed) finish();
      else type();
    }
    function advance() {
      if (!state.ready) finish();
      else if (state.index + 1 < lines.length) {
        state.index++;
        show(false);
      }
    }
    function click(event) {
      if (menu.contains(event.target)) {
        // 保留原按钮及冒泡路径，由 app 统一校验、消费体力和提交存档。
        if (event.target.closest('button:enabled')) dispose();
        return;
      }
      event.stopPropagation();
      advance();
    }
    function keydown(event) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      if (menu.contains(event.target)) {
        if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
        if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
        event.preventDefault();
        const options = Array.from(menu.querySelectorAll('button:enabled'));
        const direction = event.key === 'ArrowUp' ? -1 : 1;
        options[
          (options.indexOf(event.target) + direction + options.length) % options.length
        ]?.focus();
      } else if (['Enter', ' ', 'ArrowRight'].includes(event.key)) {
        event.preventDefault();
        if (!event.repeat) advance();
      }
    }
    function dispose() {
      clearTimeout(timer);
      root.removeEventListener('click', click);
      root.removeEventListener('keydown', keydown);
      if (mounted.get(panel) === state) mounted.delete(panel);
    }
    root.addEventListener('click', click);
    root.addEventListener('keydown', keydown);
    show(true);
    return dispose;
  }

  window.Dialogue = { html, mount, checkpoint };
})(window);
