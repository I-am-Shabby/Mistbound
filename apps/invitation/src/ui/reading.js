// 只读终局的公开快照；手记不访问发牌堆，也不替对手断言动机。
(function (w) {
  'use strict';
  const games = { bj: '21 点', bac: '百家乐', tx: '德州' };
  const safe = (text) =>
    String(text ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');
  const fan = (a, card) =>
    `<div class="paper-cards" style="--count:${a.length}">${a.map(card).join('')}</div>`;
  function rules(copy, id, btn, card) {
    const [hand, heading, body] = {
      bj: [
        ['A♠', '6♥', '8♦'],
        '同一张 A，两种点数',
        '起手 17，再拿一张 8，A 改按 1 算，这手是 15。',
      ],
      bac: [
        ['9♣', '7♦'],
        '十位留在桌上',
        '9 加 7 是 16，只看个位，就是 6。按本桌规则，这一侧不再补牌。',
      ],
      tx: [
        ['9♥', '10♥', 'J♥', 'Q♥', 'K♥'],
        '桌上的五张，谁都能用',
        '公共牌已经是同花顺。手里没有红桃 A，就得考虑那张 A 会不会在对面。',
      ],
    }[id];
    return `<div class="ribbon">${Object.entries(games)
      .map(([k, v]) => btn('rule:' + k, v, k === id ? 'selected' : ''))
      .join(
        '',
      )}</div><article class="lesson">${fan(hand, card)}<h3>${heading}</h3><p>${body}</p></article><h3>入座前</h3><p>${copy[id]}</p><h3>手法桌</h3><p>有疑点时先看记分灯。有确证再叫穿，可以直接撤招；只有模糊痕迹时，识局检定要达到 12。说大话和虚张声势本身不算出千。</p>`;
  }
  function trace(log) {
    const lines = (log || []).filter((x) => !/^复盘[：:]|^手法复盘|故意说了另一边/.test(x));
    return lines.length
      ? `<ol class="trail">${lines.map((x) => `<li>${safe(x)}</li>`).join('')}</ol>`
      : '<p>牌刚发下来，还没人开口。</p>';
  }
  function thought(h) {
    const shot = h.snapshot,
      clue = shot?.npcReveal;
    if (!shot) return '只记下了当晚的几句话。那手牌，已经想不起全貌了。';
    if (clue?.via === 'call') return `「${clue.move}」被当场叫停。要是我没开口，接下来会怎样？`;
    if (clue?.via === 'proof') return `「${clue.move}」的痕迹对上了。对面当时也在等我开口吗？`;
    if (h.game === 'bac')
      return (h.log || []).some((x) => /口风|报|倾向|建议|说了/.test(x))
        ? '那句话是故意报反的，还是对面也看走了眼？'
        : '只看当时翻开的那张牌，我还会选同一边吗？';
    if (h.game === 'tx')
      return shot.top?.includes('?')
        ? '那两张底牌没看全。刚才那口价，是在等我弃牌吗？'
        : '把底牌再扣回去，只看下注的先后，哪一步最像在试探？';
    if (clue?.via === 'review' || shot.called)
      return '停牌和记分之间的那一拍，刚才是不是漏看了什么？';
    return (shot.bottom?.length || 0) > 2
      ? '要是停在上一张，我会更满意吗？'
      : '要是再坐回去，看到那张明牌，我还会在这里停吗？';
  }
  function txReceipt(r, sign) {
    const rows = [
      ['累计投入', r.invested],
      ['未跟注退款', r.refund],
      ['匹配底池返还', r.potReturn],
      ['实际发回', r.returned],
    ];
    if (r.adjustment) rows.splice(3, 0, ['千术与契约', sign(r.adjustment)]);
    if (r.penalty) rows.push(['暗招实扣', r.penalty]);
    rows.push(['净收益', sign(r.net)]);
    return rows.map(([label, n]) => `<span>${label}&nbsp;<b>${safe(n)}</b></span>`).join('　');
  }
  function recap(h, { card, portrait, btn, sign }) {
    if (!h) return '<p>还没记下这一手。</p>';
    const q = h.snapshot;
    let r = h.receipt;
    // 港湾旧手记没有完整手牌，旧账单的 invested 正是匹配额。
    if (h.game === 'tx' && r?.paid && r.potReturn === undefined)
      r = w.Game.settlementBreakdown(r, { ...h, mine: r.invested, txRefund: r.refund }, h);
    const bill = !r?.paid
      ? ''
      : h.game === 'tx'
        ? `<p>${txReceipt(r, sign)}</p>`
        : `<p>投入 ${r.invested}\u3000发回 ${r.returned}（含退款 ${r.refund}）\u3000净变动 ${sign(r.net)}</p>`;
    const rows = q
      ? ['top', 'board', 'bottom']
          .map((k) =>
            q[k]?.length
              ? `<div><small>${safe(q[k + 'Label'])}</small>${fan(q[k], card)}</div>`
              : '',
          )
          .join('')
      : '';
    return `<div class="memory">${portrait(h.npc, h.npcSeed)}<div><small>第 ${h.day} 天\u3000/\u3000${h.hall}\u3000·\u3000${games[h.game]}</small><h3>${h.npc}</h3><p>${safe(h.result)}\u3000${h.paid ? sign(h.delta) + ' 枚' : '练习'}</p></div></div><div class="spread">${rows}</div><blockquote class="thought">${thought(h)}</blockquote>${bill}<details class="steps"><summary>按顺序回看桌上的动作</summary>${trace(h.log)}</details>${btn('back-note', '合上这一页', 'wide')}`;
  }
  function journal(s, index, { portrait, sign, btn }) {
    const h = s.history[index];
    const keepsakes = {
      白色练习筹码: '那晚只计手数，谁也没掏钱。',
      缺角点片: '边上磕掉一角。用它之前，得先问一句。',
      双面座牌: '一面刻着窗，一面刻着灯。',
      折角手记: '纸页折过太多次，怎么抚也抚不平。',
      约战座牌: '这一回，名字是亲手写的。',
    };
    const items = s.story.items
      .map((x) => `<li><b>${x}</b><span>${keepsakes[x] || ''}</span></li>`)
      .join('');
    return `<section class="folio"><article class="leaf"><small>第 ${s.day} 天\u3000/\u3000${s.hall}牌厅</small><h3>${Story.objective(s)}</h3><p>港湾 ${s.port} 手\u3000${s.story.unlocked ? '天幕 ' + (s.regular - s.port) + ' 手\u3000' : ''}钱匣 ${s.reserve} 枚</p><hr><h4>夹在书里的东西</h4>${items ? `<ul>${items}</ul>` : '<p>空出半页，留给往后值得记的事。</p>'}</article><article class="photo">${h ? `<small>第 ${h.day} 天 · ${h.hall}\u3000/\u3000${games[h.game]}</small>${portrait(h.npc, h.npcSeed)}<h3>${h.npc}</h3><p>${safe(h.result)}\u3000${h.paid ? sign(h.delta) + ' 枚' : '练习'}</p>${btn('recap:' + index, '回想这一手', 'primary')}<div class="ribbon">${btn('leaf:' + (index + 1), '更早', '', index + 1 >= s.history.length)}<small>${index + 1} / ${s.history.length}</small>${btn('leaf:' + (index - 1), '更新', '', index === 0)}</div>` : '<div class="ink-suit">♠</div><p>等第一手牌打完，再把对面那个人画下来。</p>'}</article></section>`;
  }
  let previous = '';
  function mount(panel, screen, keep) {
    const text = panel.querySelector('.opening,.bond-response');
    if (
      text &&
      text.textContent !== previous &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const line = text.textContent;
      let i = 0;
      const ink = document.createElement('span');
      ink.className = 'faint-ink';
      ink.ariaHidden = 'true';
      const run = () => {
        if (!text.isConnected) return;
        i += 1;
        ink.textContent = line.slice(i);
        text.replaceChildren(line.slice(0, i), ink);
        if (i < line.length) setTimeout(run, 30);
      };
      text.addEventListener(
        'click',
        () => {
          i = line.length;
          text.textContent = line;
        },
        { once: true },
      );
      run();
      previous = line;
    } else if (!text) previous = '';
    if (!['jobs', 'shop'].includes(screen)) return;
    const headings = [...panel.querySelectorAll(':scope > h3')];
    if (headings.length < 2) return;
    const tabs = document.createElement('div');
    tabs.className = 'ribbon tabs';
    const groups = headings.map((heading) => {
      const part = document.createElement('section');
      part.className = 'chapter';
      heading.before(part);
      while (
        part.nextElementSibling &&
        (part.nextElementSibling === heading || part.nextElementSibling.tagName !== 'H3')
      )
        part.append(part.nextElementSibling);
      return part;
    });
    const select = (i) => {
      groups.forEach((el, j) => {
        el.hidden = i !== j;
        tabs.children[j].classList.toggle('selected', i === j);
      });
      panel.dataset.chapter = headings[i].textContent.split(' · ')[0];
    };
    headings.forEach((h, i) => {
      const b = document.createElement('button');
      b.textContent = h.textContent.split(' · ')[0];
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        select(i);
      });
      tabs.append(b);
    });
    groups[0].before(tabs);
    select(
      keep
        ? Math.max(
            0,
            headings.findIndex((h) => h.textContent.startsWith(panel.dataset.chapter)),
          )
        : 0,
    );
  }
  w.Reading = { journal, rules, trace, recap, mount, txReceipt };
})(window);
