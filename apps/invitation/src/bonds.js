// 十人关系簿。对白、委托与牌局分开；存档只记选择和已结算的节点。
(function (window) {
  'use strict';
  const B = window.Balance || { energy: { focused: 2, commission: 2 } };

  // 只有入座面板能装备的档位才附带帮助。其余数字只是好感里程碑。
  const aid = {
    陈遇: [
      [25, '看平常怎么下', '对手开注后，比较这笔注和他平时的出价，不判断牌力。'],
      [50],
      [75],
      [100],
    ],
    邱工: [
      [20],
      [
        40,
        '盯住那一格',
        '仅限有暗招的 21 点桌，季禾除外。叫穿改点时，若只有模糊痕迹，本次识局 +1。',
      ],
      [100],
    ],
    陆小满: [
      [25, '问一条补牌线', '选边前问庄或闲会不会补牌。'],
      [50],
      [75],
      [100, '一面完整的窗', '选边前翻开一侧的起手暗牌。已有暗牌翻开时不能用。'],
    ],
    许算盘: [
      [20],
      [
        40,
        '先说今晚打多大',
        '第一手自动生效。双方投入上限从 5 枚降到 4 枚，或从 10 枚降到 7 枚。入座本金要求不变。',
      ],
    ],
    阿绮: [
      [25],
      [50],
      [75, '这一手先讲明', '仅限暗招桌。第一手自动改用公开手法，对手仍能出招，但必须亮明。'],
      [100],
    ],
    叶岚: [
      [50, '验大牌', '第一次行动前，查荷官暗牌是不是 10 点牌。'],
      [100, '借一点', '停在 18 或 19 时公开加 1 点，不能再用自己的改点手法。'],
    ],
    季禾: [
      [25, '看一次退路', '硬 12–16 点、还没补牌时，查下一张到手会不会爆牌。'],
      [50],
      [75],
      [100],
    ],
    梁祺: [[20, '找错位', '选边前查一侧是否挪过展示位置，不翻暗牌。'], [40]],
    程夏: [[20, '有看过，还是只说过', '选边前查对手是否看过暗牌，不透露看的是哪边。'], [40], [100]],
    周岑: [
      [50, '放出一张', '翻牌下注前，随机亮出自己一张底牌给对手看。'],
      [100, '只亮想说的', '翻牌下注前，自己挑一张底牌亮给对手看。'],
    ],
  };

  // 台词索引 = 姓名 / 幕 / 选项。委托每手有独立的题面、两种操作、正确下标与重试提示。
  const cast = {
    陈遇: {
      game: 'tx',
      intro: [
        '等雾',
        '雾压住了渡口。他一边挪椅子，一边替误班的客人保证下一班肯定赶得上。',
        '跟他一起把牌推回客人手边',
        '我又差点把人家的牌弃了。',
      ],
      brief: '他想试一种轮流选牌的规矩。陪他走两手，再核对停牌记录。',
      job: [
        '留给对面的人',
        [
          '陈遇推来三张牌型卡。「一人挑一手，你先。想打什么？」',
          '我挑德州，留下一手给他',
          '替两边都挑好',
          0,
          '你挑自己的。还给对面留一手。',
        ],
        [
          '第二手是 21 点。他喊了停，手里还捏着点片。要记下最后的点数，怎么核实？',
          '凭那句话断定没动点',
          '等收牌，对照停牌记录',
          1,
          '他说的和做的，得分开看。',
        ],
        '头一手你挑，下一手换我。输赢不算，坐满两手就好。',
      ],
      choice: [
        '灯牌少一个名字',
        '你的名字已经亮了。他握着笔，第一次没接着往下填。「那这格……？」',
        ['请先撤下我的名字，等我点头', '好。下次我问完再动笔。'],
        ['我还没想好，先空着吧', '空着也行。想到哪天算哪天。'],
        ['说好留空，私下填上另一位客人', '他刚来问我，什么时候答应过要坐这儿？'],
      ],
      repair: ['是我替别人签了名', '当面撤名，向那位客人解释', '这次咱俩都等人点头。'],
      end: [
        '说给你听的十八',
        '你把椅子拉到他对面。「那晚，戴诚到底停在几点？」',
        '十八。好几回我都差点又讲成他赢的那手了。',
      ],
      drills: ['等他的小注', '换你先试探', '静默一街', '重打雾夜那手'],
    },
    邱工: {
      game: 'bj',
      hall: '港湾',
      intro: [
        '两只杯子',
        '靠窗桌只坐了一个人。邱工把第二只杯子的把手转向空椅。',
        '留下问问那只杯子',
        '给等船的人。……先搁我手边，免得碰翻。',
      ],
      brief: '新客总按错键。邱工想请你演示一次停牌，再看看他自己按时卡在哪儿。',
      job: [
        '让新客先按',
        [
          '你先示范。桌上 10 和 9，约好在 19 点亮停牌灯。',
          '停牌，指给他看灯',
          '再补一张',
          0,
          '两张已经是 19。先让他认清这盏灯。',
        ],
        [
          '新客想停牌，手却伸向了补牌键。邱工想弄清他为什么会认错。',
          '替他按停牌',
          '请他读出键名，自己按停牌',
          1,
          '让他指一指，咱们才知道哪儿看不清。',
        ],
        '原来是牌架挡住了字。我把它挪低点。',
      ],
      choice: [
        '剩下的椅子',
        '邱工抬起靠窗的折凳。「晚班的客人也想打牌，可常客已经坐满一桌。怎么安排？」',
        ['先问常客愿不愿意拼桌', '行，凳子搁这儿，我挨个去问。'],
        ['给等船的人添把凳子，不动原来的座位', '也成。等船的人总有个坐处。'],
        ['答应先问，却直接写上常客的名字', '人家说来等船，没说来打牌。'],
      ],
      repair: ['我没问就排了座', '擦掉名字，逐个去问要不要拼桌', '椅子能并，人得自己过来。'],
      end: [
        '不用习惯我们',
        '新桌的灯闪得太快。邱工站起来，把最顺手的座位让给刚进门的新客。',
        '你来挑。我也是头一回来学。',
      ],
      drills: ['看停牌灯', '换你发停牌提示', '不用点片', '重回靠窗桌'],
    },
    陆小满: {
      game: 'bac',
      intro: [
        '看不懂的灯',
        '试玩客还盯着左窗，右边的灯先闪了一下。「是不是我画的箭头太小了？」',
        '坐到客人的位置，指给她看闪灯的顺序',
        '哎，真是灯抢跑！我还催人家快点看。',
      ],
      brief: '她想试试翻牌灯该等多久。你坐客席，看清两边再给她信号。',
      job: [
        '替他接一手',
        [
          '她一口气念完两边的明牌，手已经搭在翻牌灯上。你还没看清左窗。',
          '跟着喊揭晓',
          '请她等一拍，看完左窗',
          1,
          '是我又抢了！你刚才看到哪儿？',
        ],
        [
          '这次她手停在灯旁，两边都看完了。她在等你的信号。',
          '告诉她「准备好了」',
          '替她按下灯',
          0,
          '你出声，我来翻。试一次两边都点头。',
        ],
        '我们俩在这点上半斤八两。喏，折角的那页给你。',
      ],
      choice: [
        '谁填第一格',
        '她把两版试玩意见摊平。「第一格写先看哪边，你来填好不好？」',
        ['让客人自己填，我再试你设计的另一手', '那我等他填。另一手可说好啦！'],
        ['照实写下感受，今晚不再试了', '那就到这儿。你说灯太快那句我圈了。'],
        ['答应两版都留，偷偷藏掉不喜欢的那份', '少了一张。那位客人写了好久的。'],
      ],
      repair: [
        '那张差评是我藏的',
        '找回原稿，和另一版并排贴好',
        '先别擦，让我再看一遍他卡在哪儿。',
      ],
      end: [
        '她回来看灯',
        '港湾的新灯停在等候色。板上有人写了「玩不惯」。她拔下笔帽，又扣回去。',
        '就留在这儿吧。下一位想怎么填都行。',
      ],
      drills: ['顺着灯找补牌线', '换你喊准备', '先看另一扇窗', '再试第一盏灯'],
    },
    许算盘: {
      game: 'tx',
      hall: '港湾',
      intro: [
        '不接的那一口',
        '小底池收走了。他把刚弃的一对好牌翻过来，等着你笑。',
        '这么好的牌，怎么肯放？',
        '我舍得出两枚看下一张。三枚？那我不看。',
      ],
      brief: '他要教新客算看下一张牌的价钱。请你用一小一大两个底池做示范。',
      job: [
        '两种大小的底池',
        [
          '小池里有 2 枚。对面过了，这一轮你想不加钱看下一张。',
          '过牌',
          '开注 1 枚',
          0,
          '对面没开价，这张可以白看。',
        ],
        [
          '换到大池。对面开了 2 枚，你还肯花 2 枚看下张，不多花。',
          '加到 4 枚',
          '只跟 2 枚',
          1,
          '跟齐就够了。算自己愿意付的，不算池子里旧的。',
        ],
        '两手都算清楚了。你看，没问你赢了几枚。',
      ],
      choice: [
        '只借空椅',
        '一位客人来借椅子。他把账本翻到昨晚那页。「我替他算算，还是……」',
        ['先问想不想坐，再谈筹码', '哦，人家就来坐坐。算盘白拿了。'],
        ['留张练习桌，不问余额', '白筹码一盒。这笔不用算。'],
        ['答应保密，却拿他昨晚输的数目说笑', '那是他托我们记的，不是给人听的。'],
      ],
      repair: [
        '昨晚的账是我说出去的',
        '向客人赔礼，请听过的人别再传',
        '把这页封上。以后只给本人看。',
      ],
      end: [
        '让他下一次',
        '新客头一回打德州，想多跟一注。许算盘嘴里冒出半个「不」字，又端起茶杯。',
        '……不烫了。你接着打，打多大自己定。',
      ],
      drills: ['小池算一口', '换你来开价', '压低投入上限', '再看那手弃牌'],
    },
    阿绮: {
      game: 'bj',
      games: ['bj', 'bac', 'tx', 'bj'],
      intro: [
        '同一晚的两个位置',
        '她刚在一张班表上写完「我来」，另一张同一时间的空格里又落下半个「我」。',
        '把两张班表并到一起',
        '呀。就算一路跑过去，我也只有一个人。',
      ],
      brief: '你八点收班，交接还要五分钟。阿绮缺人发牌，请你只签赶得上的那桌。',
      job: [
        '替一班，不是替两班',
        [
          '你八点才收班。第一桌七点五十就得发牌，阿绮问你能不能接。',
          '我能接',
          '标记撞班，先找候补',
          1,
          '差十分钟也不能让第一桌干等。',
        ],
        [
          '你八点收班，交接要五分钟。第一桌七点五十开始，第二桌八点十分开始。你能签哪桌？',
          '只接第二桌',
          '两场都签',
          0,
          '第一桌早开了，看看第二桌来不来得及。',
        ],
        '八点十分那桌给你。第一桌我另问，没往自己那栏填。',
      ],
      choice: [
        '把空格留着',
        '她把一张新班表递过来。「这两班能到哪一班？我得回个准信。」',
        ['只签能准时到的，指出哪班还缺人', '缺一班。我现在就能去找人了。'],
        ['两班都赶不上，提前撤名', '谢谢你早说，还来得及改。'],
        ['为了凑齐班表，填上没答应的人', '电话打通了。他连这张表都没见过。'],
      ],
      repair: [
        '是我填了没同意的人',
        '联系本人撤名，再把缺班通知两边',
        '现在这张表，我敢照着发了。',
      ],
      end: [
        '她也坐一手',
        '按她挑的时间，港湾留了一桌。她没带排班终端，摸了摸客人这边的椅背。',
        '原来这边能看见船。今晚关灯的事，交给别人啦。',
      ],
      drills: ['试坐候补桌', '换你报场次', '先讲明桌规', '回到空下的那班'],
    },
    叶岚: {
      game: 'bj',
      guest: true,
      intro: [
        '差一点',
        '散场她还在黑板边。左边写着 18，右边写着 19，中间摆了一枚点片。',
        '把两个数分开抄下来',
        '对，十八是我停的，十九是算上它的。差一点也得分两栏。',
      ],
      brief: '新来的学徒分不清停牌点数和加点后的分数。她请你把两手分别记给他看。',
      job: [
        '教他在十八停',
        [
          '第一手你教。手上 A 和 7，按约定在软 18 收手。',
          '把 A 算 1，再要一张',
          '把 A 算 11，停牌',
          1,
          '七加十一。先让他看见那个十八。',
        ],
        [
          '第二手她停在 18，亮出点片。你们约好这手双方确认后才加点。',
          '双方确认，再记 18 → 19',
          '先把 18 擦掉',
          0,
          '点片得两边先说好。原点也留着。',
        ],
        '你停一次，我停一次。两手都记清楚了。',
      ],
      choice: [
        '黑板上写几个数',
        '她用粉笔点了点最后那一格。「加完还是输了一点。黑板上留什么？」',
        ['并列写明原点、有效点和输赢', '行。差的那一点也算数。'],
        ['撤下黑板，双方各留明细', '也好。咱俩手里都有一份。'],
        ['答应照实写，却只留有利的那个数', '只写这个，谁还看得出我是怎么停的？'],
      ],
      repair: ['我只留了好看的数', '补齐两栏，向围观的人说明胜负', '这回从头看到尾，不用猜了。'],
      end: [
        '那一点这次不用',
        '她把点片攥到收牌，手心里压出一个圈。黑板右栏始终空着。',
        '我想看一眼，不加那一点，这手原来长什么样。',
      ],
      drills: ['软十八停牌', '换你报原点', '不借那一点', '再记十八和十九'],
    },
    季禾: {
      game: 'bj',
      guest: true,
      hall: '港湾',
      intro: [
        '走到门边',
        '说好只打一手。她走到门边又回头：「我伞呢？」伞柄正挂在她臂弯里。',
        '指指伞，陪她走到门外',
        '啊。在这儿呢。还好你没替我留位。',
      ],
      brief: '她想试试自己能不能按时收手。说好第一手只换一次牌，第二手不换，打完就走。',
      job: [
        '两手就是两手',
        [
          '第一手试换牌。旧牌已移出，新牌到了手，事先说好只换一次。',
          '留下新牌',
          '把旧牌捡回来',
          0,
          '先前那张已经放下了。这手就用新的。',
        ],
        [
          '说好第二手不换牌，打完就走。收牌时她却摸了摸开关：「再开一手试试？」',
          '再开一手试',
          '放弃换牌，两手收桌',
          1,
          '这手练的是不用。两手就走，输赢都走。',
        ],
        '走吧。今天不用再找伞了。',
      ],
      choice: [
        '第三手',
        '她穿好外套，指尖却还按着椅背。「刚才那手不算，再来一次？」',
        ['问她想改安排还是改输赢，和她按约离桌', '……输赢。走吧，门还开着。'],
        ['我先走，你明天可以来找我', '行，你不用替我选。明天见。'],
        ['答应陪她收手，又端来筹码劝她翻本', '我刚才请你陪我走来着。'],
      ],
      repair: [
        '说好离桌，是我又端回筹码',
        '退还那盘筹码，和她一起走出门',
        '这段路不长。今天一起走完。',
      ],
      end: [
        '最后一手是昨天的事',
        '新练习桌上没有旧分数。她把上一班的记分牌装进伞袋，拉好拉链。',
        '从零开始吧。昨天那格不用补。',
      ],
      drills: ['看一眼退路', '换你决定收手', '先约好才换', '重走到门边'],
    },
    梁祺: {
      game: 'bac',
      guest: true,
      intro: [
        '灯的另一面',
        '他在控台比了个向左的手势。你站到客席，他指的窗分明在右边。',
        '请他过来，从这边指一次',
        '……我画了三遍箭头，居然没下来坐过。',
      ],
      brief: '第一次来的客人看不懂换窗演示。他想让你坐到客席，帮他追踪最先发的牌。',
      job: [
        '给第一次来的看',
        [
          '原窗。站在客席看，第一张 3 在左，第二张 7 在右。第一张在哪儿？',
          '客席右窗',
          '客席左窗',
          1,
          '别看我站哪边。就看你面前的 3。',
        ],
        [
          '原来先发的 3 在客席左窗，后发的 7 在右窗。现在两扇展示窗互换了，第一张在哪儿？',
          '客席右窗，仍先发 3',
          '客席左窗，先发 7',
          0,
          '挪的是展示位置。最早发的还是那张 3。',
        ],
        '你看见的位置，跟我图上标的正相反。得改。',
      ],
      choice: [
        '好懂还是好看',
        '他把切换灯调得像舞台追光。「好看吧？就是第一排有人以为发牌顺序也换了。」',
        ['保留演出，先标明展示位置会变', '先亮箭头，再开灯。还挺好看。'],
        ['今晚只用传统窗', '那我先关灯，给你们看原来的。'],
        ['答应会提示，却让新人误以为这是基本规则', '他回去教别人也这么发，怎么办？'],
      ],
      repair: ['我省掉了换窗提示', '召回试玩客，关灯重演原来的顺序', '这回他能指对第一张了。'],
      end: [
        '第一排以外',
        '港湾最边上有只矮凳。他坐下去，只看得见自己的演示牌背面。',
        '这回不动箭头。我往旁边站两步。',
      ],
      drills: ['找回第一张', '换你指窗', '锁住一侧', '从客席看灯'],
    },
    程夏: {
      game: 'bac',
      guest: true,
      intro: [
        '她看的是另一边',
        '「我看过了。我倾向押庄。」收牌后她摊开记录，查看那栏写的却是闲。',
        '问她刚才到底看了哪边',
        '我看了。可我没说我看的是我押的那边。',
      ],
      brief: '播报常把她的猜测说成结论。帮她把看到的、说过的和开牌结果分开记。',
      job: [
        '原话留一张',
        [
          '第一手她先看闲，随后报「我倾向庄」。记录上先放什么？',
          '先记查看闲，再记推荐庄',
          '只写她看过庄',
          0,
          '推荐是后说的。先抄她看了哪里。',
        ],
        [
          '第二手她看庄、说「也许是庄」，开出来闲赢了。原话怎么留？',
          '改写成「她说庄一定赢」',
          '保留「也许」，结果另记',
          1,
          '谁赢了都不能倒过来改她先前说的话。',
        ],
        '两个字的限定条件，你也肯给我留一行。',
      ],
      choice: [
        '别替我把话说漂亮',
        '她发现播报把「看过」说成了「看好」。「能把字幕条再打开一下吗？」',
        ['把话筒还给她，请她自己更正', '更正一下，我只看过。谢谢你肯等。'],
        ['只改桌面信息，不评她是真是假', '嗯，就写发生过的事。'],
        ['答应留原话，却剪掉前提让她出丑', '这样剪，谁还听得到那个「如果」？'],
      ],
      repair: [
        '那句前提是我剪掉的',
        '恢复完整原话，重新播一次更正',
        '这版可以。请把更正也留在回放里。',
      ],
      end: [
        '还没想好就说没想好',
        '她摸到提示，没急着播报。字幕行里光标一闪一闪，你把话筒留给她。',
        '我看过了，但我还没想好押哪边。',
      ],
      drills: ['听清推荐侧', '换你报一句', '只记查看顺序', '重听那半句'],
    },
    周岑: {
      game: 'tx',
      guest: true,
      hall: '天幕',
      intro: [
        '一张实牌',
        '翻牌时他把一张底牌转过来。散场的换乘广播响了，另一张还扣着。',
        '只问为什么亮这一张',
        '因为这张是真的。剩下的，你不必告诉我怎么猜。',
      ],
      brief: '他想知道一张明牌会让人猜出多少故事。轮流亮一张，分清哪句是猜的。',
      job: [
        '各亮各的',
        [
          '他先亮一张 K。有人说他手里肯定是一对。你能确认什么？',
          '他有一对 K',
          '只能确认亮出的 K',
          1,
          '你只看见一张。另一张还扣着。',
        ],
        [
          '你亮出一张 8。周岑笑说：「那另一张也是 8 吧？」复盘时，这句话怎么记？',
          '一张 8 是明牌，另一张是他猜的',
          '他看到了我手里的一对 8',
          0,
          '另一张还扣着。他只能猜，不能确定。',
        ],
        '你看，一张真牌，够人编两种故事。',
      ],
      choice: [
        '能不能替我把另一张亮了',
        '他离桌接电话，请你看着牌。旁边的人凑过来：「就看一眼？」',
        ['盖好那张，回来让他自己决定', '谢了。我今天就想亮一张。'],
        ['收手后只聊公开的那张', '好。聊到这张为止。'],
        ['说好替他看牌，却翻给旁人看', '你答应替我看着。不是替我亮。'],
      ],
      repair: [
        '没经你同意，是我翻了那张牌',
        '向同桌说明这手作废，收牌交还',
        '下一手，我自己来翻。',
      ],
      end: [
        '他不是路过',
        '离换乘还早，他先到了。重打完那手，他把车票翻过来，上面印着另一条线。',
        '上次也不是顺路。为赶你的约，我绕了一趟车。',
      ],
      drills: ['看一张明底', '换你决定亮哪张', '亮牌前先过牌', '重打换乘那手'],
    },
  };

  const names = Object.keys(cast);
  const games = { bj: '21 点', bac: '简化百家乐', tx: '德州' };
  const practicePoints = [5, 10, 10, 10];
  const choicePoints = [15, 10, -8];
  const count = (flags) => flags.filter(Boolean).length;
  const gold = (text) => `<span class="gold">${text}</span>`;
  const points = (n) => `${n > 0 ? '+' : ''}${n}`;
  const row = (html) => `<div class="row">${html}</div>`;
  const box = (html) => `<div class="box">${html}</div>`;

  function init() {
    const people = {};
    for (const name of names) {
      people[name] = {
        intro: false,
        job: false,
        choice: null,
        end: false,
        repaired: false,
        step: 0,
        lastAct: 0,
        drills: [false, false, false, false],
        lastDrill: 0,
        lastTopic: null,
        bookings: {},
        confessed: false,
      };
    }
    return { people, focus: '', scene: '', pending: null };
  }

  // 主线拥有的幕只读投影：不能在打开熟人录时再加分或预先替玩家作答。
  function known(s, name) {
    const t = s.story;
    const third =
      t.unlocked ||
      t.ended ||
      (s.day >= 3 && (t.known || t.practiced || t.items.includes('缺角点片')));
    if (name === '陈遇' || name === '阿绮') return !!third;
    if (name === '陆小满' && third) return true;
    if (name === '周岑' && !t.unlocked) return false;
    return s.met.includes(name);
  }

  function progress(s, name) {
    const t = s.story,
      p = s.bonds.people[name];
    const a = { ...p, choiceHint: '', jobHint: '' };
    if (t.node && (name === '陈遇' || name === '阿绮')) {
      a.intro = true;
      const order = name === '陈遇' ? ['撤名', '留空', '代填'] : ['留空', '撤名', '代填'];
      if (t.roster) a.choice = order.indexOf(t.roster);
      else a.choiceHint = '回港湾，先把班表说清楚。';
      if (name === '陈遇') {
        a.job = t.practiced;
        if (!a.job) a.jobHint = '到港湾当班牌桌完成两手陪练，熟人录会自动记下。';
      }
      a.repaired = t.repaired;
    }
    if (name === '陆小满') {
      const note = t.items.includes('折角手记');
      if (note) a.job = true;
      if (t.node) {
        // 节目单的两种答复都把决定权还给了客人，具体分数已由主线记入。
        if (t.unlocked || t.ended || ['blank', 'ticket'].includes(t.node)) a.choice = 'program';
        else a.choiceHint = '她还在调试翻牌灯。';
      }
      if (!t.unlocked) a.jobHint = a.choiceHint || '她还在调试翻牌灯。';
      else if (s.hall !== '天幕') a.jobHint = '去天幕找她试桌。';
      else if (['sky', 'demoOne', 'demoTwo', 'note'].includes(t.node)) {
        a.jobHint = '在天幕的当班剧情里和她试两手，结单后自动记下。';
      }
    }
    return a;
  }

  function onDuty(s, name, a) {
    const c = cast[name];
    return (
      (!c.hall || c.hall === s.hall) &&
      (!c.guest || s.visitor === name || a.bookings[s.day] === s.hall)
    );
  }

  function location(s, name, a) {
    const c = cast[name];
    if (a.step) return '委托进行中 · 已付体力';
    if (!onDuty(s, name, a)) return c.hall && c.hall !== s.hall ? `在${c.hall}` : '不在班';
    if (!c.guest) return '在班';
    return a.bookings[s.day] ? '今天有约' : '今晚来访';
  }

  function appointments(s, a) {
    return [s.day, s.day + 1]
      .filter((day) => a.bookings[day] && (s.story.unlocked || a.bookings[day] === '港湾'))
      .map((day) => `<p>${gold(`约在第 ${day} 天 · ${a.bookings[day]}`)}</p>`)
      .join('');
  }

  function followUp(s, name, a) {
    if (a.lastAct === s.day) return '下个营业日再来聊聊。';
    const t = s.story;
    if (name === '陈遇' || name === '陆小满' || name === '阿绮') {
      if (!t.ended || !t.unlocked) return '还有些话，等你们的约定告一段落再聊。';
      const hall = name === '陈遇' ? t.rematch : '港湾';
      if (hall && hall !== s.hall) return `下次在${hall}碰面。`;
    }
    if (name === '邱工' && !t.unlocked) return '邱工正忙着收桌，等他忙完再来。';
    if (['叶岚', '梁祺'].includes(name) && s.hall !== '港湾') return '下次在港湾见。';
    return '';
  }

  function gain(s, name, amount) {
    const before = s.affinity[name] || 0;
    return Math.min(100, Math.max(0, before + amount)) - before;
  }

  function grant(s, name, amount) {
    const before = s.affinity[name] || 0;
    const after = before + gain(s, name, amount);
    s.affinity[name] = after;
    const tier = aid[name].find(([n, title]) => title && before < n && n <= after);
    return `${name}好感 ${points(after - before)}${tier ? ` · 学会「${tier[1]}」` : ''}`;
  }

  function complete(s, name, key, gain, reply) {
    const p = s.bonds.people[name];
    p[key] = true;
    p.lastAct = s.day;
    s.bonds.scene = '';
    return `「${reply}」${grant(s, name, gain)}`;
  }

  function portrait(s, name, a) {
    const score = s.affinity[name] || 0,
      c = cast[name];
    const tiers = aid[name].map(([n]) => (score >= n ? gold(`✓ ${n}`) : n)).join(' ／ ');
    const next = aid[name].find(([n, title]) => title && n > score);
    const acts = count([a.intro, a.job, a.choice !== null, a.end]);
    const head = `<img src="${globalThis.portraits?.[name] || `assets/portraits/${name}.svg`}" alt="" width="62" height="72">
      <div><h3>${name}\u3000${gold(`${score} / 100`)}</h3><small>${c.games ? '跨牌型' : games[c.game]} · ${location(s, name, a)}</small></div>`;
    return (
      row(head) +
      `<p>好感档位\u3000${tiers}</p><small>来往 ${acts}/4 幕 · 约练 ${count(a.drills)}/4 场</small>
      <p>${next ? `好感到 ${next[0]} 可用「${next[1]}」` : '已学会全部牌桌帮助。'}</p>`
    );
  }

  const describe = (title) =>
    Object.values(aid)
      .flat()
      .find((row) => row[1] === title)?.[2] || '';
  function preview(s, name) {
    const list = aid[name]
      .filter(([, title]) => title)
      .map(([n, title, body]) => {
        const left = n - (s.affinity[name] || 0);
        const status =
          left > 0 ? `还差 ${left} 好感` : s.helpWait ? `充能还差 ${s.helpWait} 手` : '已学会';
        return `<p>${n} · ${title} · ${gold(status)}<br><small>${body}</small></p>`;
      });
    return `<details><summary>牌桌帮助 · ${cast[name].games ? '各牌型' : games[cast[name].game]}</summary><small>在 5／10 枚手法桌入座前选一项，不能请对手本人帮忙。用后再打 4 手手法牌，所有帮助一起恢复。</small>${list.join('')}</details>`;
  }

  function memories(s, name, a) {
    const c = cast[name],
      lines = [];
    if (a.intro) lines.push(`《${c.intro[0]}》${c.intro[1]}`);
    if (a.job) lines.push(`《${c.job[0]}》「${c.job[3]}」`);
    if (s.story.roster && (name === '陈遇' || name === '阿绮')) {
      const record = {
        撤名: '你请陈遇撤下自己的名字。',
        留空: '你答应来港湾，城里那场先留空。',
        代填: '你没问过许算盘，就填上了他的名字。',
      }[s.story.roster];
      if (record) lines.push('《班表》' + record);
    } else if (a.choice !== null) {
      const decision = a.choice === 'program' ? null : c.choice[a.choice + 2];
      const record = decision ? `${decision[0]}。「${decision[1]}」` : '你让对面自己选第一手。';
      lines.push(`《${c.choice[0]}》${record}`);
    }
    if (a.repaired) lines.push(`补救 · ${c.repair[1]}。「${c.repair[2]}」`);
    if (a.end) lines.push(`《${c.end[0]}》${c.end[1]}「${c.end[2]}」`);
    const played = c.drills.filter((_, i) => a.drills[i]);
    if (played.length) lines.push(`一起练过：${played.join('、')}`);
    return lines.length
      ? `<details><summary>来往记录</summary>${lines.map((line) => `<p>${line}</p>`).join('')}</details>`
      : '';
  }

  // 同一组条件既决定按钮是否出现，也决定 click 能否执行（含过期按钮和重复点击）。
  function page(s, actions) {
    const b = s.bonds;
    function button(id, text, run, primary = false, disabled = false) {
      if (actions && !disabled) actions.set(id, run);
      return `<button type="button" data-bond="${id}"${primary ? ' class="primary"' : ''}${disabled ? ' disabled' : ''}>${text}</button>`;
    }
    const visible = names.filter((n) => known(s, n));
    if (!visible.length) return box('<h3>还没有熟人</h3><p>和当班牌客打完一手，再来这里坐坐。</p>');
    if (b.pending) return box('<p>约练还没打完，回到牌桌接着打。</p>');
    if (!visible.includes(b.focus)) {
      const cards = visible.map((n) => {
        const a = progress(s, n);
        const open = button(
          `open:${n}`,
          a.step ? '继续委托' : a.intro ? '查看来往' : onDuty(s, n, a) ? '认识一下' : '查看行程',
          () => {
            b.focus = n;
            b.scene = '';
            return '';
          },
          !a.intro || !!a.step,
        );
        return box(portrait(s, n, a) + appointments(s, a) + row(open) + preview(s, n));
      });
      return (
        `<p>聊天免费，委托 ${B.energy.commission} 体力，约练 ${B.energy.focused} 体力。牌局输赢不影响好感。</p>` +
        `<div class="grid">${cards.join('')}</div>`
      );
    }

    const name = b.focus,
      c = cast[name],
      p = b.people[name],
      a = progress(s, name);
    const effect = (amount, who = name) => {
      const delta = gain(s, who, amount);
      return delta ? `好感 ${points(delta)}` : amount > 0 ? '好感已满' : '好感不变';
    };
    const act = (id, ...args) => button(`${id}:${name}`, ...args);
    const back = act('back', '返回熟人录', () => {
      b.focus = b.scene = '';
      return '';
    });
    const header = row(back) + portrait(s, name, a);
    const archive = memories(s, name, a) + preview(s, name);
    const jobCost = B.energy.commission,
      drillCost = B.energy.focused;
    const cannotPayJob = s.energy < jobCost,
      cannotPayDrill = s.energy < drillCost;
    const jobCostText = cannotPayJob ? `需 ${jobCost} 体力 · 体力不足` : `${jobCost} 体力`;
    const drillCostText = cannotPayDrill ? `需 ${drillCost} 体力 · 体力不足` : `${drillCost} 体力`;

    // 已付费委托锁住两手题面；换厅、来客轮换、存读档后仍可接着答。
    if (p.step) {
      const [question, first, second, answer, hint] = c.job[p.step];
      const options = [first, second].map((text, i) =>
        act(`step${p.step}.${i}`, text, () => {
          if (i !== answer) return hint;
          if (p.step === 1) {
            p.step = 2;
            return '第一手收好，换下一手。';
          }
          p.step = 0;
          if (name === '陆小满' && !s.story.items.includes('折角手记'))
            s.story.items.push('折角手记');
          return complete(s, name, 'job', 20, c.job[3]);
        }),
      );
      return (
        header +
        box(
          `<h3>《${c.job[0]}》 · ${p.step}/2 步</h3><p>${question}</p>` +
            row(options.join('')) +
            `<small>已扣 ${jobCost} 体力 · 可免费重试或稍后继续 · 完成后${effect(20)}</small>`,
        )
      );
    }

    let booking = appointments(s, a);
    if (c.guest && (b.scene !== 'choice' || !onDuty(s, name, a))) {
      const hall =
        c.hall || (!s.story.unlocked || name === '叶岚' || name === '梁祺' ? '港湾' : s.hall);
      if (!a.bookings[s.day + 1] && (count(a.drills) < 4 || (a.choice === 2 && !a.repaired))) {
        booking += row(
          act('book', `免费约第 ${s.day + 1} 天 · ${hall}熟人录见`, () => {
            p.bookings = { [s.day]: a.bookings[s.day] || '', [s.day + 1]: hall };
            return `和${name}约在第 ${s.day + 1} 天 · ${hall}，到熟人录赴约。`;
          }),
        );
      }
    }
    if (!onDuty(s, name, a))
      return (
        header +
        box(
          `<p>${c.hall && c.hall !== s.hall ? `去${c.hall}的熟人录找${name}。` : '等下次来访，或提前约好在熟人录见面。'}</p>` +
            booking,
        ) +
        archive
      );
    if (!a.intro) {
      const [title, line, text, reply] = c.intro;
      return (
        header +
        box(
          `<h3>相识 · ${title}</h3><p>${line}</p>` +
            row(
              act(
                'intro',
                `${text} · ${effect(15)}`,
                () => complete(s, name, 'intro', 15, reply),
                true,
              ),
            ),
        ) +
        booking +
        archive
      );
    }

    const [title, line, ...choices] = c.choice;
    if (b.scene === 'choice' && a.choice === null && !a.choiceHint) {
      const cancel = act('later', '暂不回答 · 好感不变', () => {
        b.scene = '';
        return '';
      });
      const options = choices.map(([text, reply], i) =>
        act(`pick${i}`, `${text} · ${effect(choicePoints[i])}`, () => {
          p.choice = i;
          p.lastAct = s.day;
          b.scene = '';
          return `「${reply}」${grant(s, name, choicePoints[i])}`;
        }),
      );
      return (
        header +
        box(
          `<h3>${title}</h3><p>${line}</p><small>不花体力，回答后不能重选。失信后可以当面补救。</small>` +
            row(options.join('')) +
            row(cancel),
        )
      );
    }

    let events = '';
    if (!a.job) {
      events += a.jobHint
        ? `<p><small>委托 · ${a.jobHint}</small></p>`
        : `<p>${c.brief}</p><small>两步练习，不动本金。答错可重试，完成后${effect(20)}。</small>` +
          row(
            act(
              'job',
              `委托 · ${c.job[0]} · ${jobCostText}`,
              () => {
                s.energy -= jobCost;
                p.step = 1;
                return '已接下委托，离开后可在熟人录继续。';
              },
              true,
              cannotPayJob,
            ),
          );
    }
    if (a.choice === null) {
      events += a.choiceHint
        ? !a.job && a.choiceHint === a.jobHint
          ? ''
          : `<p><small>${a.choiceHint}</small></p>`
        : row(
            act('choice', `聊聊 · ${title} · 免费`, () => {
              b.scene = 'choice';
              return '';
            }),
          );
    }
    if (a.choice === 2 && !a.repaired) {
      const joint = s.story.roster === '代填' && (name === '陈遇' || name === '阿绮');
      const [confess, fix, reply] = c.repair;
      const reward = joint ? `陈遇${effect(18, '陈遇')}，阿绮${effect(18, '阿绮')}` : effect(18);
      if (a.lastAct === s.day || (joint && !s.story.practiced)) {
        events +=
          joint && !s.story.practiced
            ? '<p>先陪陈遇练完牌，再来当面撤名。</p>'
            : '<p>明天起再来见面，可以当面补救。</p>';
      } else if (!a.confessed) {
        events +=
          `<p>道歉后还要兑现承诺，完成后${reward}。</p>` +
          row(
            act('confess', `先道歉 · ${confess} · 免费`, () => {
              p.confessed = true;
              return '「那现在，怎么把这事办妥？」';
            }),
          );
      } else {
        events +=
          `<p>你说：「${confess}。」</p>` +
          row(
            act(
              'repair',
              `${fix} · ${reward}`,
              () => {
                if (joint) {
                  // 同一张班表、同一次代填，撤名后双边只结算一次。
                  s.story.repaired = true;
                  return `已当面撤名。${grant(s, '陈遇', 18)}，${grant(s, '阿绮', 18)}`;
                }
                return complete(s, name, 'repaired', 18, reply);
              },
              true,
            ),
          );
      }
    }
    if (a.job && a.choice !== null && !a.end) {
      const wait = followUp(s, name, a);
      events += wait
        ? `<p><small>${wait}</small></p>`
        : row(
            act(
              'end',
              `再见面 · ${c.end[0]} · 免费 · ${effect(20)}`,
              () => {
                return complete(s, name, 'end', 20, c.end[2]);
              },
              true,
            ),
          );
    }
    if (a.end) events += `<p>${c.end[1]}「${c.end[2]}」</p>`;

    const unlocked = [a.intro, a.job, a.job && a.choice !== null, a.end];
    let drills = '';
    if (count(a.drills) === 4) drills = '四次约练都已完成。';
    else if (a.lastDrill === s.day) drills = `今天练过「${c.drills[a.lastTopic]}」，明天再约。`;
    else {
      c.drills.forEach((text, i) => {
        if (!unlocked[i] || a.drills[i]) return;
        const game = c.games ? c.games[i] : c.game;
        drills += act(
          `drill${i}`,
          `${text} · ${games[game]} · ${effect(practicePoints[i])}`,
          () => {
            b.pending = { npc: name, index: i, day: s.day };
            return { npc: name, game };
          },
          false,
          cannotPayDrill,
        );
      });
      drills = drills
        ? `<p>${drillCostText} · 每人每天一场。打完两手就算完成，不动本金。</p>` + row(drills)
        : '完成更多来往后再约。';
    }
    return (
      header +
      booking +
      `<div class="grid">${box('<h3>近况</h3>' + events)}${box('<h3>约练</h3>' + drills)}</div>` +
      archive
    );
  }

  function render(s) {
    return page(s);
  }

  function click(s, id) {
    if (s.match || s.bonds.pending) return '先打完手上的牌。';
    const actions = new Map();
    page(s, actions);
    const run = actions.get(id);
    return run ? run() : '这项互动现在不可用。';
  }

  // 牌桌负责扣体力和完成两手；不从胜负、手数或重绘推测结算。
  function finish(s, npc) {
    const pending = s.bonds.pending;
    if (!pending || pending.npc !== npc) return '';
    s.bonds.pending = null;
    const p = s.bonds.people[npc],
      i = pending.index;
    if (p.drills[i] || p.lastDrill === pending.day) return '';
    p.drills[i] = true;
    p.lastDrill = pending.day;
    p.lastTopic = i;
    return `约练完成 · ${grant(s, npc, practicePoints[i])}`;
  }

  window.Bonds = { init, render, click, finish, describe };
})(window);
