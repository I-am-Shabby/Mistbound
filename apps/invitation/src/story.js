// 大厅重复读取 next / objective 不推进剧情。只在 choose、finish 中提交一次转场。
// 体力、正式手数、钱包与长单归大厅。fog.play / sky.note 是另收费的 1 / 2 点试打。
(function (window) {
  'use strict';

  const names = { bj: '21 点', tx: '德州', bac: '百家乐' };
  const memory = { bj: '要不要再拿一张', tx: '跟不跟那一注', bac: '选庄还是选闲' };
  const tokens = {
    white: '白色练习筹码',
    chip: '缺角点片',
    seat: '双面座牌',
    note: '折角手记',
    signed: '约战座牌',
  };
  const B = window.Balance || { energy: { regular: 1, focused: 2 }, unlocks: { skyPortHands: 10 } };

  function init() {
    return {
      node: 'first',
      firstDay: 0,
      firstGame: null,
      fogMove: null,
      known: false,
      roster: null,
      repaired: false,
      check: null,
      replyDay: 0,
      practiced: false,
      practiceGames: [],
      unlocked: false,
      items: [],
      stroll: null,
      demo: [],
      asked: false,
      farewell: null,
      showPoint: null,
      score: null,
      rematch: null,
      ended: false,
      finalAudit: null,
      tablePact: null,
      pactSeen: 0,
      techniqueLessonSeen: false,
      fanConsent: null,
      fanResult: null,
      progressMarks: [],
      midbeatSeen: false,
    };
  }

  function bond(s, person, delta) {
    s.affinity[person] = Math.max(0, Math.min(100, (s.affinity[person] || 0) + delta));
  }

  function keep(s, item) {
    if (!s.story.items.includes(item)) s.story.items.push(item);
  }

  // 选项以「节点.动作」为稳定 ID；条件只管显示，副作用只在确认时执行。
  const option = (id, label, to, apply, when) => ({ id, label, to, apply, when });
  const go = (label, to, apply) => option('go', label, to, apply);
  const talk = (title, person, body, ...choices) => ({
    type: 'talk',
    title,
    person,
    body,
    choices,
  });
  const match = (kind, title, body, to, hands, apply) => ({
    type: 'match',
    person: '陈遇',
    kind,
    title,
    body,
    to,
    hands,
    apply,
  });
  // 只供更新前已坐下的牌局结算，不能重开或覆盖那一手的真实结果。
  const legacyFan = {
    type: 'match',
    person: '范叔',
    kind: 'fan',
    title: '先等一句话 · 范叔的一手',
    body: '范叔把缺角点片推到桌心：「这手真要借一点，我先问你。」',
    to: 'chip',
    hands: 1,
    apply(s, games, results) {
      s.story.fanResult = { game: games[0], delta: results[0], consent: s.story.fanConsent };
      bond(s, '范叔', 10);
      markProgress(s, '和范叔把“借一点”说清楚');
    },
  };

  // 新局只记玩家的回答，不伪造牌桌结算。旧局的点数和牌型不一定相同。
  function fanAnswer(s) {
    return s.story.fanResult ? null : s.story.fanConsent;
  }

  function answerFan(consent) {
    return (s) => {
      s.story.fanConsent = consent;
      markProgress(s, consent === 'allow' ? '允许范叔借点' : '拒绝范叔借点');
    };
  }

  function signUp(roster, chen, qi) {
    return (s) => {
      s.story.roster = roster;
      bond(s, '陈遇', chen);
      bond(s, '阿绮', qi);
    };
  }

  function odds(s, advantage) {
    const bonus = s.skills.交涉;
    const need = 10 - bonus;
    const chance = 1 - ((need - 1) / 16) ** (advantage ? 2 : 1);
    return `交涉 +${bonus}，DC 10，${advantage ? '优势取高，' : ''}需 ${need}+（${+(chance * 100).toFixed(2)}%）。不耗充能，没谈妥明天再确认，不耽误陪练。`;
  }

  function negotiate(advantage) {
    return (s) => {
      const die = () => 1 + Math.floor(Math.random() * 16);
      const dice = advantage ? [die(), die()] : [die()];
      const bonus = s.skills.交涉;
      const total = Math.max(...dice) + bonus;
      s.story.check = { dice, bonus, total, passed: total >= 10 };
      if (total < 10) s.story.replyDay = s.day + 1;
    };
  }

  const port = {
    first: match(
      'first',
      '常客',
      '他把外套往椅背上拢了拢。「这儿空着。你平常打什么？」',
      'again',
      1,
      (s, games) => {
        s.story.firstDay = s.day;
        s.story.firstGame = games[0];
      },
    ),
    again: talk(
      '收筹码时',
      '陈遇',
      '「我叫陈遇。你那边有枚筹码滚到杯子底下了。」他把空杯子摞起来，朝门口扬了扬下巴。「后面还有人等呢。」',
      go('给后面的人腾个座', 'fog'),
    ),
    fog: talk(
      '等雾',
      '陈遇',
      '末班船晚点。一个抱着围裙的年轻人挤进门，陈遇从椅子上拿起外套。「给你留着呢。」\n年轻人刚坐下，他就跟邱工说：「这手他不跟。」年轻人捏住牌角：「等会儿，我还在算。」',
      option('watch', '站在旁边看', 'white', (s) => {
        s.story.fogMove = '旁观';
      }),
      option('play', `坐下试一手德州 · ${B.energy.regular} 体力`, 'river'),
    ),
    river: talk(
      '靠窗练习桌',
      '陈遇',
      '河牌发完了。你拿着 K、Q，桌上是 K、9、7、4、2，凑不成同花。陈遇推来两枚白筹码：「我有两对。信吗？」',
      option('call', '跟注，看他的牌', 'white', (s) => {
        s.story.fogMove = '跟注';
      }),
      option('fold', '弃牌，把筹码留着', 'white', (s) => {
        s.story.fogMove = '弃牌';
      }),
    ),
    white: talk(
      '练习盒里的白筹码',
      '陈遇',
      (s) => {
        const t = s.story;
        const line = {
          旁观: '那年轻人想了好半天，自己跟了注。',
          跟注: '他摊开一对 8，你的 K 赢了。',
          弃牌: '他收走底池，笑着亮出一对 8。',
        }[t.fogMove];
        return `${line}「上回打${names[t.firstGame]}，你也是在想${memory[t.firstGame]}吧？」\n年轻人赶船去了。陈遇从练习盒里摸出一枚白筹码：「想试别的，下回带来。」`;
      },
      go('收好白色练习筹码', 'oldHand', (s) => keep(s, tokens.white)),
    ),
    oldHand: talk(
      '长凳那头',
      '范叔',
      '「陈遇，今天不讲戴诚赢的那手 21 点了？」\n「都讲多少回了。」陈遇起身去收杯子。范叔笑了：「那家伙，赢一手能笑一路。输急了的样子，你们怎么就不讲？」',
      go('听见末班船的汽笛', 'closing'),
    ),
    closing: talk(
      '最后一手谁陪他打',
      '邱工',
      '港湾要提前打烊了。邱工把钟往前拨了一格，陆小满抱起练习盒，盒盖上多了张新签：城里 · 天幕牌厅。\n「你们搬走以后，最后一手谁陪他打？」老客指的是邱工，大家却都看向陈遇。',
      go('听听陈遇怎么答', 'bench'),
    ),
    bench: talk(
      '留给对面的人',
      '阿绮',
      '「都去城里呗。我给大伙儿留位。」陈遇说。小满问：「那收了班只剩五分钟的人呢？」\n阿绮说，那年停航，陈遇天天等到最后一班工人下班。有人只打得完一手，他也给人留张桌。',
      go('和阿绮摊开两份班表', 'roster', (s) => {
        s.story.known = true;
        bond(s, '陈遇', 15); // 《等雾》到第三次见面才补记。
        bond(s, '阿绮', 15);
      }),
    ),
    roster: talk(
      '灯牌多了一个名字',
      '陈遇',
      '阿绮同一晚得跑两家店。城里那张开场名单上，你名字后面还有个勾。\n「不报齐人，他们就把桌给别家了。我说你会来。」陈遇按住那张纸。「我都给你留了靠窗的位子。」',
      option('remove', '请先撤下我的名字，两边都别排我', 'shifts', signUp('撤名', 15, 10)),
      option('wait', '港湾我能来，城里那场先空着', 'shifts', signUp('留空', 10, 15)),
      option('replace', '嘴上说留空，私下填上许算盘', 'shifts', signUp('代填', -8, -8)),
    ),
    shifts: talk(
      '同一晚的两个位置',
      '阿绮',
      (s) => {
        const answer = {
          撤名: '「好，划掉。两边都等你亲口答应。」',
          留空: '「记下了，港湾有你。那边只留椅子。」',
          代填: '「许算盘没答应啊。你也要替人做主？」',
        };
        return `${answer[s.story.roster]}要帮她对一下两张班表吗？\n${odds(s, false)}`;
      },
      option('skip', '让她按原来的班次排', 'boxes'),
      option('roll', '现在交涉 · D16', 'shiftResult', negotiate(false)),
      option('ask', '先问邱工和陆小满', 'confirm'),
    ),
    confirm: talk(
      '各问一句',
      '陆小满',
      (s) =>
        `「我进城做新玩法。可我愿意去，跟别人该不该去是两回事。」邱工只肯留港湾周末那一晚。\n${odds(s, true)}`,
      option('roll', '带着两人的答复交涉 · 双骰', 'shiftResult', negotiate(true)),
      option('skip', '把答复留给阿绮', 'boxes'),
    ),
    shiftResult: talk(
      '阿绮的两份班表',
      '阿绮',
      (s) => {
        const r = s.story.check;
        const roll = r.dice.length === 1 ? r.dice[0] : `取高（${r.dice.join('、')}）`;
        const response = r.passed
          ? '「说定了，周末留港湾，开场另排一晚。我不用跑两头了。」'
          : '「我先圈出港湾这晚。城里那场，明天我再回你。陪练桌照开。」';
        return `D16 ${roll} + 交涉 ${r.bonus} = ${r.total}，${r.passed ? '通过' : '未通过'}。\n${response}`;
      },
      go('把班表还给她', 'boxes'),
    ),
    boxes: talk(
      '门边的练习盒',
      '邱工',
      '「你是舍不得这张桌，还是受不了这张桌没有你也能开？」\n「反正我知道你们会来。」陈遇这才看见你没点头。「阿绮，另一个名字拿掉。我只答应了我这边。」邱工还是答应明天帮他搬练习盒。',
      go('看看陈遇留下的桌', 'practice'),
    ),
    practice: match(
      'practice',
      '留给对面的人 · 两手陪练',
      '「开业那天来不来，到时再说。今晚陪我试两手？」你先挑，他再换一种。输赢都算练完。',
      'fan',
      2,
      (s, games) => {
        s.story.practiced = true;
        s.story.practiceGames = games.slice();
        bond(s, '陈遇', 20);
      },
    ),
    fan: talk(
      '先等一句话',
      '范叔',
      (s) => {
        const [a, b] = s.story.practiceGames || [];
        const intro =
          names[a] && names[b] ? `${names[a]}换到${names[b]}，两手收了桌，` : '收了桌，';
        return `${intro}范叔才来。病后他只挑有精神的日子来坐。\n「你们是不是看我今天没力气，就把我的牌打好一点？」邱工说没人替他拿牌。他这才拉开椅子：「陪我打一手？不押筹码。」`;
      },
      go('坐下，陪范叔打一手 21 点', 'fanHand'),
    ),
    fanHand: talk(
      '缺角朝着谁',
      '范叔',
      '你在 19 点停牌。范叔摊开一张 10、一张 8，也停了。\n他把点片推到桌心，缺角朝着你。「我想借一点，凑个十九。行不行？」他的手还按在点片上。',
      option('allow', '行，借你一点', 'chip', answerFan('allow')),
      option('refuse', '这手照牌面算', 'chip', answerFan('refuse')),
    ),
    chip: talk(
      '留在桌上的点数',
      '范叔',
      (s) => {
        const { fanResult, fanConsent } = s.story;
        let line;
        if (fanResult) {
          const result =
            fanResult.delta > 0 ? '你赢了这手' : fanResult.delta < 0 ? '范叔赢了这手' : '这手打和';
          const reply = {
            allow: '他动点片前，先看了你一眼。',
            refuse: '他把点片一直压在指下，没有再动。',
            verify: '他把点片翻过来，和你核对了一遍。',
          };
          line = result + '。' + (reply[fanConsent] || '范叔收起牌。');
        } else if (fanAnswer(s) === 'allow') {
          line =
            '你点了头，他才把点片翻到「＋1」那面。「十九对十九，平了。」他把两张记分纸并排放好。';
        } else if (fanAnswer(s) === 'refuse') {
          line = '范叔把点片收回去。「行，十八就是十八。你赢了。」他在自己的十八下面画了条横线。';
        } else {
          line = '「我想用，得先问你。行不行？」等对面点了头，范叔才借了一点。';
        }
        return `${line}\n散场他把缺角点片塞给你：「带去城里。那里灯亮，看得清我缺哪个角。等我有力气再去拿。」`;
      },
      go('翻过来，收好缺角点片', 'program', (s) => keep(s, tokens.chip)),
    ),
    program: talk(
      '谁填第一格',
      '陆小满',
      '陆小满拿着节目单来找你，一眼认出了缺角点片。「背面那个＋1是我画的。旁边那道歪线，戴诚划的。」\n她往开场第一格填了「德州」：「陈遇打这个最稳，省得冷场。」',
      option('try', '对面能自己挑吗？另一手我陪你试', 'blank', (s) => bond(s, '陆小满', 15)),
      option('tell', '我想自己挑第一手，今晚不再试了', 'blank', (s) => bond(s, '陆小满', 10)),
    ),
    blank: talk(
      '一面是窗，一面是灯',
      '陈遇',
      '陈遇带着节目单来找你。「小满把你的话告诉我了。」他划掉「德州」。「上回我替你答应了。这回你想来，第一格你填。」\n新桌规写在背面：你先挑，陈遇挑第二手，剩下的最后打。他把座牌掰成两半。',
      go('把第一格留空', 'ticket'),
    ),
    ticket: talk(
      '下一手，由你先挑',
      '阿绮',
      `「这回，名字得你自己填。」阿绮把双面座牌的窗面交给你。陈遇已经带着灯面去了城里。\n「天幕三手桌备好了。陈遇在，第一手空着。想去的时候再去。」`,
      go('接过双面座牌 · 开放天幕', 'sky', (s) => {
        keep(s, tokens.seat);
        s.story.unlocked = true;
      }),
    ),
  };

  function markProgress(s, label) {
    const list = s.story.progressMarks || (s.story.progressMarks = []);
    if (label && !list.includes(label)) list.push(label);
    if (list.length > 5) list.shift();
  }

  function fanCheckpoint(s, match) {
    if (match?.kind !== 'fan' || match.fanConsent || s.story.fanConsent) return null;
    return {
      id: 'fan-consent',
      title: '范叔把缺角点片推到桌心',
      person: '范叔',
      body: '「这点你同不同意我借？你说不行，我就照牌面打；你要核对，我每次先把点数报出来。」',
      choices: [
        { id: 'allow', label: '可以借，但先问我' },
        { id: 'refuse', label: '不借，照牌面打' },
        { id: 'verify', label: '可以，但每次公开核对' },
      ],
    };
  }

  function chooseFanCheckpoint(s, match, id) {
    const cp = fanCheckpoint(s, match);
    if (!cp || !cp.choices.some((c) => c.id === id)) return false;
    match.fanConsent = id;
    s.story.fanConsent = id;
    markProgress(
      s,
      id === 'allow' ? '允许范叔借点' : id === 'refuse' ? '拒绝范叔借点' : '要求范叔公开核对',
    );
    return true;
  }

  const pactDefs = {
    announce: {
      name: '改动先说',
      short: '碰牌、点片、牌窗前先说清要改什么，等对面应声再动。',
      effect: '复战手法改明招',
    },
    verify: {
      name: '收牌前核对',
      short: '每手结算后先把关键牌、点数或记分位置留在桌上，对完再收。',
      effect: '复战每手亮核对单，叫穿次数按手刷新',
    },
    consent: {
      name: '对面先答',
      short: '替对方碰牌、报点、挪牌窗以前，必须等对方亲口答应。',
      effect: '复战首手陈遇不出招',
    },
  };
  const auditByGame = {
    bj: {
      title: '点数还在灯上',
      body: '陈遇伸手去熄记分灯。「点数我替你报了？」',
      announce: '把两边点数念给台下听',
      verify: '先核对牌面和记分灯',
      consent: '先别熄灯，我自己报点',
    },
    bac: {
      title: '牌窗先别合上',
      body: '陈遇要合上牌窗，顺手把你们两张选边签叠到了一起。',
      announce: '摊开两张签，公开各自选边',
      verify: '分开选边签，核对庄闲点数',
      consent: '等一下，我自己交签',
    },
    tx: {
      title: '底池边的记分笔',
      body: '陈遇把筹码拢到一起，笔尖已经搁在你那一栏。',
      announce: '公开报出这一手的输赢',
      verify: '把筹码分两摞，核对投入',
      consent: '按住笔，这一格我自己写',
    },
  };

  function checkpoint(s, match) {
    if (match?.kind !== 'final' || match.results?.length !== 1 || s.story.finalAudit) return null;
    const game = match.games?.[0],
      spec = auditByGame[game];
    if (!spec) return null;
    const memory = {
      撤名: '你想起那张划过名字的灯牌。',
      留空: '上回说好了，留座，不代签。',
      代填: '你想起自己也替许算盘填过名字。',
    }[s.story.roster];
    const result =
      match.firstResult ||
      (match.results[0] > 0 ? '你赢' : match.results[0] < 0 ? '陈遇赢' : '和局');
    return {
      id: 'chen-audit',
      title: `第二手前 · ${spec.title}`,
      person: '陈遇',
      body: `${spec.body}${memory || ''}`,
      record: `${names[game]} · ${result}`,
      choices: Object.keys(pactDefs).map((id) => ({
        id,
        label: spec[id],
        rule: pactDefs[id].name,
      })),
    };
  }

  function setPact(s, id) {
    const { name, short, effect } = pactDefs[id];
    s.story.tablePact = { id, name, text: short, effect, setDay: s.day };
  }

  function chooseCheckpoint(s, match, id) {
    const event = checkpoint(s, match);
    const choice = event?.choices.find((c) => c.id === id);
    if (!choice) return false;
    const reply = {
      announce: '陈遇把话筒转过来：「这回你报，我听。」',
      verify: '陈遇把记分纸推回桌心：「一人看一边，对上再收。」',
      consent: '他松开手：「我又抢先了。等你说好了再发。」',
    }[id];
    s.story.finalAudit = {
      game: match.games[0],
      choice: id,
      rule: choice.rule,
      record: event.record,
      reply,
    };
    setPact(s, id);
    return true;
  }

  function chenRule(s, match, handIndex = 0) {
    const pact = s.story.tablePact;
    if (!pact || match?.npc !== '陈遇' || !['rematch', 'replay'].includes(match.kind)) return null;
    switch (pact.id) {
      case 'announce':
        return {
          pact: pact.name,
          forceOpen: true,
          note: '约桌习惯 · 改动先说。陈遇亮出了手法卡。',
        };
      case 'verify':
        return {
          pact: pact.name,
          refreshCall: true,
          note: '约桌习惯 · 收牌前核对。陈遇把记分纸留在桌心。',
        };
      case 'consent':
        return {
          pact: pact.name,
          suppressNpcMove: handIndex === 0,
          note:
            handIndex === 0
              ? '约桌习惯 · 对面先答。陈遇把手法卡扣下：「头一手我不用。」'
              : '约桌习惯 · 对面先答。陈遇等你开口才摸牌。',
        };
      default:
        return null;
    }
  }
  function markPactSeen(s) {
    if (s.story.tablePact) s.story.pactSeen = (s.story.pactSeen || 0) + 1;
  }
  function pactText(s) {
    const pact = s.story.tablePact;
    return pact ? `${pact.name}：${pact.text}` : '';
  }

  function recordScore(s, games, results) {
    // 只比手数，不把净额相加；第三手前由牌桌单独写入 showPoint。
    const player = results.filter((n) => n > 0).length;
    const chen = results.filter((n) => n < 0).length;
    const outcome = player > chen ? '你赢' : player < chen ? '陈遇赢' : '和局';
    s.story.score = {
      games: games.slice(),
      results: results.slice(),
      player,
      chen,
      ties: 3 - player - chen,
      outcome,
    };
  }

  function scoreboard(s) {
    const { player, chen, ties } = s.story.score;
    const point = s.story.showPoint;
    const extra =
      point === '自己'
        ? '表演分另列：你 +1'
        : point === '陈遇'
          ? '表演分另列：陈遇 +1'
          : '节目点片已收回';
    const pact = s.story.tablePact;
    const trace = pact ? '\n约桌规矩已记下：' + pact.name + '。' : '';
    const outcome =
      s.story.score.outcome || (player > chen ? '你赢' : player < chen ? '陈遇赢' : '和局');
    const line =
      player > chen
        ? '他翻过座牌：「下次我得重新认识你。」'
        : player < chen
          ? '「我赢了。」他把笔帽扣上。「有哪手想再试试吗？你挑。」'
          : '他递来记分笔：「那就谁想打，谁再来写一手。」';
    return `赴约成功 · ${outcome}\u3000实分\u3000你 ${player} : ${chen} 陈遇（${ties} 手平）\n${extra}。\n${line}${trace}`;
  }

  // 复盘只插话，不吞掉节目单，也不让已到领牌节点的旧档回退。
  const midbeat = talk(
    '牌桌复盘 · 记得哪一手',
    '阿绮',
    (s) => {
      const marks = (s.story.progressMarks || []).slice(-2);
      const seen = marks.length
        ? `你翻了翻手记：${marks.join('、')}。`
        : '你翻到手记里空着的那一页。';
      return `${seen}\n阿绮把笔递给你：「这几手里，有哪一手你还记得，自己当时为什么那么选？」`;
    },
    go('把那一手记下来', null, (s) => {
      s.story.midbeatSeen = true;
      markProgress(s, '写下第一段牌桌复盘');
    }),
  );

  const sky = {
    sky: talk(
      '第一格还空着',
      '阿绮',
      (s) =>
        s.story.stroll
          ? '「回来啦？」阿绮顺着灯光指过去。桌边又换了一拨人。三张牌型卡还搁在你那边，原样没动。'
          : '陈遇把牌盒转了两次，才问对面：「明天见？」那人笑了：「我就路过换个车。」\n阿绮认出了你的半块座牌。三盏灯都亮着。「先转转？小满那儿有陈遇的折角手记。」',
      option('sit', '去找陈遇', 'seat'),
      option('note', `替他接一手 · 陆小满 · ${B.energy.focused} 体力`, 'demoOne'),
      option('later', '先逛逛，打完一手常规或明天再来', 'sky', (s) => {
        s.story.stroll = { day: s.day, regular: s.regular };
      }),
    ),
    demoOne: talk(
      '替他接一手 · 第一手',
      '陆小满',
      '墙上第一次挂了陆小满自己的名字。「上回陈遇试桌，差点让我把他的牌也翻了。来，庄亮 4，闲亮 5，揭——」\n她的手已经搭上了灯。',
      option('bank', '等一下，我选庄', 'demoTwo', (s) => s.story.demo.push('庄')),
      option('side', '我看好了，选闲', 'demoTwo', (s) => s.story.demo.push('闲')),
    ),
    demoTwo: talk(
      '替他接一手 · 第二手',
      '陆小满',
      (s) =>
        `庄 4＋3，闲 5＋4。你选${s.story.demo[0]}，${s.story.demo[0] === '闲' ? '猜对了' : '这回是闲赢'}。\n第二手，庄亮 6，闲亮 7。她的手放回了膝上。灯停在等候色，直到你开口。`,
      option('bank', '准备好了，选庄', 'note', (s) => s.story.demo.push('庄')),
      option('side', '准备好了，选闲', 'note', (s) => s.story.demo.push('闲')),
    ),
    note: talk(
      '等对面先',
      '陆小满',
      (s) =>
        `庄 6＋2，闲 7＋K。${s.story.demo[1] === '庄' ? '你猜中了。' : '你选了闲，庄多一点。'}\n「我们俩在这点上半斤八两。」她递来陈遇的折角手记。他在新店头一回忍住没抢先下注，末尾只写了四个字：等对面先。`,
      go('收好折角手记', 'seat', (s) => {
        keep(s, tokens.note);
        bond(s, '陆小满', 20);
      }),
    ),
    seat: talk(
      '周五的班',
      '陆小满',
      '陆小满又点开港湾的班表。邱工来试过新桌，留了句「放慢半拍，比老桌好懂」。她问周五要不要回去代班。\n「你有空就回来打。排班是我的事。」她笑了，把「代班」改成「来玩」。',
      go('把两半座牌摆在一起', 'alone'),
    ),
    alone: talk(
      '早到半小时',
      '陈遇',
      '「以前我给晚班的人留座。有天我发烧没去，他们给我留了张椅子，外套都搭好了。」\n「到天幕头一个星期，我天天早到半小时。一个人坐着，真想把你们的名字全填上去。」',
      option('deal', '把三张牌型卡接过来', 'phone'),
      option(
        'ask',
        '翻开手记：你这次也准备等我吗？',
        'wait',
        (s) => {
          s.story.asked = true;
        },
        (s) => s.story.items.includes(tokens.note),
      ),
    ),
    wait: talk(
      '手记的下一行',
      '陈遇',
      '「准备好了。要是打德州，我想试试先过牌。真到跟前，还得看你怎么下。」\n他把三张牌型卡推到你面前，手收了回去。「这回我等你选。」',
      go('看向桌边的灯', 'phone'),
    ),
    phone: talk(
      '没来取点片的人',
      '阿绮',
      '港湾来了电话。范叔今晚病逝了。\n「他打电话说今晚不来。邱工还给他留着椅子，以为……下周来得及。」陆小满关了灯。过了一会儿，阿绮问：「要不要给港湾回个电话？」',
      option('call', '打回港湾，问他们缺不缺人', 'chipBack', (s) => {
        s.story.farewell = '回电';
      }),
      option('outside', '陪陈遇出去坐一会儿', 'chipBack', (s) => {
        s.story.farewell = '静坐';
      }),
    ),
    chipBack: talk(
      '灯暗下来的时候',
      '陈遇',
      (s) => {
        const scene =
          s.story.farewell === '回电'
            ? '邱工说人够。电话没挂，听得见他把杯子一只一只收起来。'
            : '你们在站台外坐了很久。车来了一班，又走了一班。回去时，桌子还在。';
        return `${scene}\n你把缺角点片放在桌上。陈遇摸了摸那道歪线：「戴诚那手 21 点……其实他没赢。」`;
      },
      go('听他把那手讲完', 'eighteen'),
    ),
    eighteen: talk(
      '十八对十九',
      '陈遇',
      '「戴诚停在 18，对面 19。我偷偷拿这枚点片给他加了一点。那也只是平，我却抢着报了他赢。」\n「我想让他高兴。那晚要是热闹点，就不像送他走了。」',
      go('戴诚当时怎么说？', 'answer'),
    ),
    answer: talk(
      '「我那个十八，真能赢吗？」',
      '陈遇',
      '「他回头这么问我。我说，能。」\n后来大家只记得那声欢呼。戴诚也已经去世了。那晚他更想痛快地笑一次，还是想知道自己输得明明白白？再没人能问他了。',
      go('把点片翻到有字的那面', 'witness'),
    ),
    witness: talk(
      '他等到有人回答',
      '陆小满',
      '「我看见点片动了。我也鼓了掌。他笑得那么开心，我就愿意信这是好事。」邱工第二天才知道，也没纠正过。\n陈遇说：「范叔知道后还跟我打。可他每次都先把点片推出来，等对面开口。」',
      go('想起范叔的那一问', 'ready'),
    ),
    ready: talk(
      '靠灯的桌还留着',
      '陈遇',
      (s) => {
        const memory =
          {
            allow: '「那天你点了头，范叔才把十八改成十九。你们俩的记分纸，我还收着呢。」',
            refuse: '「那天你摇了头，他就把十八原样留在纸上。底下那条横线，还是他自己画的。」',
          }[fanAnswer(s)] ||
          '「那天他问，谁把他的牌打好了一点。我还当他逗我呢。邱工没答，他就一直没摸牌。」';
        return `${memory}\n缺角点片留在桌边。小满把灯调回等候色。约战还在，什么时候坐下都行。`;
      },
      go('留好这张桌', 'final'),
    ),
    final: match(
      'final',
      '陈遇已赴约 · 三手桌',
      '「第一手你挑。收牌前，咱俩对一下记分纸。」他挑第二手，最后用剩下的牌型开明牌变体。每赢一手记 1 分，平手不加分。打完就算赴约，不动本金。',
      'score',
      3,
      recordScore,
    ),
    score: talk('三手约战 · 记分牌', '陈遇', scoreboard, go('看下一场的节目单', 'nextGuest')),
    nextGuest: talk(
      '下一位',
      '陈遇',
      (s) => {
        const pact = s.story.tablePact;
        const mark = pact ? `他又补了一句：「还有一条，${pact.name}。先照这个来。」` : '';
        return `陆小满把节目单翻到下一场，第一格还是空的。有人问：「我第一次来，也能先挑吗？」\n陈遇把三张牌型卡推过去。这一次，他没替人选。${mark}`;
      },
      go('散场后，拼起两半座牌', 'pact'),
    ),
    pact: talk(
      '座牌背面只够写一行',
      '陈遇',
      (s) => {
        const rule = s.story.finalAudit?.rule;
        return (
          (rule
            ? `「刚才那手，咱们试了『${rule}』。下回还照这个来吗？」`
            : '「以后咱俩约桌，想定条什么规矩？」') +
          '陈遇擦掉铅笔印，把笔递给你。' +
          (s.story.tablePact
            ? `\n保留『${s.story.tablePact.name}』：${s.story.tablePact.effect}。`
            : '')
        );
      },
      option('keep', '就留刚才那条', 'rematch', null, (s) => !!s.story.tablePact),
      ...Object.entries(pactDefs).map(([id, def]) =>
        option(
          id,
          def.name + ' · ' + def.effect,
          'rematch',
          (s) => setPact(s, id),
          (s) => s.story.tablePact?.id !== id,
        ),
      ),
    ),
    rematch: talk(
      '下一手还坐对面',
      '陈遇',
      '「下回在哪儿见？」\n窗面是港湾，得赶在周末末班船前，收班太晚的两位可能还是赶不上。灯面是天幕，下一场轮换表演，路过的人也能来挑牌。',
      option('window', '窗面朝上 · 港湾熟人复战', 'sign', (s) => {
        s.story.rematch = '港湾';
      }),
      option('light', '灯面朝上 · 天幕轮换表演', 'sign', (s) => {
        s.story.rematch = '天幕';
      }),
    ),
    sign: talk(
      '约战座牌',
      '阿绮',
      (s) => {
        const line =
          s.story.rematch === '港湾'
            ? '「周末，船开以前。我得早点儿来。」'
            : '「下回天幕见。第一格，谁坐下来谁填。」';
        const pact = s.story.tablePact;
        const rule = pact ? `座牌背面又添了一行：${pact.name}。` : '';
        return `${line}陈遇先签了自己的名字，才把笔递给你。${rule}\n港湾照新时间打烊，熟客仍只留一晚一桌，小满继续试她的新玩法。`;
      },
      go('签下名字，让阿绮挂好约战座牌', 'chair', (s) => keep(s, tokens.signed)),
    ),
    chair: talk(
      '港湾 · 末班船已开走',
      '陈遇',
      '范叔的椅子上放着缺角点片。陈遇又说起戴诚：「那晚他停在十八。知道自己可能输的时候，他还是停了。」\n邱工接着讲他有回连输三手还死不肯走。两人讲着讲着都笑了。',
      go('有人问：「窗边还能坐吗？」', 'window'),
    ),
    window: talk(
      '窗边',
      '陆小满',
      '陆小满把点片从椅子上拿下来，往旁边挪了挪。\n「能。你坐。」',
      go('给新来的人让个座', 'end', (s) => {
        s.story.ended = true;
      }),
    ),
  };

  const scenes = { ...port, ...sky };
  // 排班回信是插话，不覆盖当前节点，也不会把已完成的桌再排一次。
  const reply = talk(
    '阿绮的回信',
    '阿绮',
    '「两边都回话了。周末那晚留港湾，城里另排。两张桌都有人接，不用谁赶两头了。」',
    go('收起班表', null, (s) => {
      s.story.replyDay = 0;
    }),
  );

  // 新班表从第三天起才出现。旧档不退节点、不重放决策，也不能卡住已付费的牌局。
  const early = ['first', 'again', 'fog', 'river', 'white', 'oldHand'];
  function beforeSchedule(s) {
    return s.day < 3 && !s.story.unlocked && !early.includes(s.story.node);
  }

  function waiting(s) {
    const t = s.story;
    if (beforeSchedule(s)) {
      if (s.day === 1) return '收摊时，听听邱工的嘱托';
      if (s.econ?.active?.kind === 'ferry') return '委托簿 · 接着照看靠窗桌';
      if (window.Econ?.ferryReady?.(s)) return '委托簿 · 邱工托你照看靠窗桌';
      return s.port < 5 ? `港湾常规 ${s.port}/5` : '明天回港湾看看';
    }
    // 只有 ticket.go 交牌后才能展示赴约；旧存档里的厅名或节点本身不算门票。
    if (!port[t.node] && (!sky[t.node] || !t.unlocked)) return '回港湾，看看靠窗桌';
    const hall = port[t.node] ? '港湾' : '天幕';
    if (s.hall !== hall) return hall === '港湾' ? '回港湾，看看靠窗桌' : '带双面座牌去天幕赴约';
    switch (t.node) {
      case 'first':
        if (s.port < 1) return '在港湾和邱工打一手常规牌';
        break;
      case 'fog':
        if (s.port < 3) return `港湾常规 ${s.port}/3 · 等末班船`;
        break;
      case 'closing':
        if (s.port < 5) return `港湾常规 ${s.port}/5`;
        if (s.day <= t.firstDay) return '明天回港湾看看';
        break;
      case 'program':
        if (s.port < 7) return `陆小满在试开场牌型 · 港湾常规 ${s.port}/7`;
        break;
      case 'blank':
        if (s.port < 9) return `等陈遇带回节目单 · 港湾常规 ${s.port}/9`;
        break;
      case 'ticket':
        if (!Number.isFinite(s.port) || s.port < B.unlocks.skyPortHands)
          return '在港湾打常规牌，等阿绮回来';
        break;
      case 'sky':
        if (t.stroll && s.regular <= t.stroll.regular && s.day <= t.stroll.day)
          return '再打一手常规牌或明天回天幕';
        break;
    }
    return '';
  }

  function current(s) {
    const t = s.story;
    if (t.ended) return null;
    // 旧档已入座的牌局先结算；回信留在队列里，不能替掉桌上的那一手。
    if (t.node === 'fan' && s.match?.kind === 'fan') return legacyFan;
    if (t.node === 'practice' && s.match?.kind === 'practice') return port.practice;
    if (beforeSchedule(s)) return null;
    if (
      t.replyDay &&
      s.day >= t.replyDay &&
      !early.includes(t.node) &&
      !['closing', 'bench', 'roster'].includes(t.node)
    )
      return reply;
    if (
      s.hall === '港湾' &&
      (t.node === 'program' || t.node === 'ticket') &&
      s.port >= 7 &&
      s.port < B.unlocks.skyPortHands &&
      !t.midbeatSeen
    )
      return midbeat;
    return waiting(s) ? null : scenes[t.node];
  }

  function choicesFor(s, scene) {
    const key = scene === reply ? 'reply' : scene === midbeat ? 'midbeat' : s.story.node;
    return scene.choices
      .filter((c) => !c.when || c.when(s))
      .map((c) => ({ ...c, id: `${key}.${c.id}` }));
  }

  function next(s) {
    const scene = current(s);
    if (!scene) return null;
    const { type, title, person, body } = scene;
    const event = { type, title, person, body: typeof body === 'function' ? body(s) : body };
    if (type === 'match') {
      event.kind = scene.kind;
      event.hands = scene.hands;
    } else event.choices = choicesFor(s, scene).map(({ id, label }) => ({ id, label }));
    return event;
  }

  function choose(s, id) {
    const scene = current(s);
    if (!scene || scene.type !== 'talk') return false;
    const choice = choicesFor(s, scene).find((c) => c.id === id);
    if (!choice) return false;
    if (choice.apply) choice.apply(s);
    if (choice.to) s.story.node = choice.to;
    return true;
  }

  function finish(s, kind, games, results) {
    const scene = current(s);
    if (!scene || scene.type !== 'match' || kind !== scene.kind) return false;
    if (
      !Array.isArray(games) ||
      !Array.isArray(results) ||
      games.length !== scene.hands ||
      results.length !== scene.hands ||
      !games.every((g) => ['bj', 'bac', 'tx'].includes(g)) ||
      !results.every(Number.isFinite)
    )
      return false;
    scene.apply(s, games, results);
    s.story.node = scene.to;
    return true;
  }

  function objective(s) {
    if (s.story.ended) {
      if (!s.story.unlocked) return '回港湾，看看靠窗桌';
      const pact = s.story.tablePact;
      return `主线已完成 · 下次约在${s.story.rematch}${pact ? ` · ${pact.name}` : ''}`;
    }
    const scene = current(s);
    if (!scene) return waiting(s);
    if (scene.type === 'talk') return `${scene.person} · ${scene.title}`;
    if (scene.kind === 'first') return '港湾 · 找常客陈遇打一手';
    if (scene.kind === 'practice') return `港湾 · 陪陈遇试两手（${B.energy.focused} 体力）`;
    if (scene.kind === 'fan')
      return `港湾 · 和范叔打一手，把借点规矩说清楚（${B.energy.regular} 体力）`;
    return `天幕 · 和陈遇打三手约战（${B.energy.focused} 体力）`;
  }

  window.Story = {
    init,
    next,
    choose,
    finish,
    objective,
    checkpoint,
    chooseCheckpoint,
    fanCheckpoint,
    chooseFanCheckpoint,
    markProgress,
    chenRule,
    markPactSeen,
    pactText,
    pactDefs,
  };
})(window);
