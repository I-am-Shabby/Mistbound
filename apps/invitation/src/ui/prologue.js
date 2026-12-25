// 独立的序幕与试牌。只持有一手 Cards，不接触大厅状态和存档。
(function (window) {
  'use strict';
  const duration = 12000;
  const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');

  // 远岸、航道、窗框分层运动。碎光按固定序列排布，不消耗游戏随机数。
  function harbor() {
    const skyline = [180, 210, 156, 193, 132, 254, 197, 125, 168, 208, 102, 135, 78, 110, 66];
    const towers = skyline
      .map(
        (h, i) => `<g transform="translate(${i * 41} ${450 - h})">
      <path fill="${i % 3 ? '#292643' : '#3b3156'}" d="M0 0h43v${h}H0z"/>
      <path fill="#b56969" d="M34 0h9v${h}h-9z" opacity=".55"/>
      <path fill="url(#iv-windows)" d="M4 5h26v${h - 5}H4z"/>
      <path stroke="#382842" stroke-width="3" d="M8 0v-4h21v4M22 -4v-${i % 3 ? 6 : 32}"/>
    </g>`,
      )
      .join('');
    const cables = repeat(16, (i) => {
      const t = (i + 1) / 17;
      const x = 553 + 192 * t + 18 * t * t;
      const y = 310 + 344 * t - 336 * t * t;
      return `<path d="M${Math.round(x)} 415V${Math.round(y)}"/>`;
    });
    const ripples = repeat(160, (i) => {
      const y = (i * 71) % 347;
      const x = 1010 + (((i * 47) % 101) - 50) * (2 + y / 140);
      return `<path d="M${Math.round(x)} ${450 + y}l${10 + ((i * 13) % 72)} 1 -${16 + (i % 54)} ${1 + (i % 4)}z"/>`;
    });
    return `<svg class="iv-harbor" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="iv-sky" x2="0" y2="1">
          <stop stop-color="#151b3f"/><stop offset=".4" stop-color="#74476c"/>
          <stop offset=".77" stop-color="#f38370"/><stop offset="1" stop-color="#ffd794"/>
        </linearGradient>
        <linearGradient id="iv-bay" x2="0" y2="1">
          <stop stop-color="#ce777b"/><stop offset=".36" stop-color="#664467"/><stop offset="1" stop-color="#101631"/>
        </linearGradient>
        <radialGradient id="iv-halo"><stop stop-color="#fff6b5"/><stop offset="1" stop-color="#ff9752" stop-opacity="0"/></radialGradient>
        <pattern id="iv-windows" width="24" height="38" patternUnits="userSpaceOnUse">
          <path fill="#ffc987" d="M1 4h4v2H1zM9 12h4v3H9zM17 12h4v3h-4zM9 29h4v3H9z"/>
          <path fill="#916076" d="M1 21h12v2H1zM17 4h4v2h-4zM17 29h4v3h-4z"/>
        </pattern>
        <pattern id="iv-wave" width="410" height="76" patternUnits="userSpaceOnUse" patternTransform="skewX(-22)">
          <path fill="#231f49" d="M0 9l130 -2 23 2 90 1 -155 4zM133 55l77 -4 10 2 190 1 -147 5zM33 24h36l-47 2z"/>
          <path fill="#ffae8e" d="M15 39l43 -3 118 2 -59 3zM290 21l77 1 -108 2zM100 68h21l-36 2z"/>
        </pattern>
      </defs>
      <path fill="url(#iv-sky)" d="M0 0H1600V452H0z"/>
      <g class="iv-coast">
        <circle cx="1040" cy="399" r="375" fill="url(#iv-halo)"/>
        <circle cx="1040" cy="399" r="118" fill="#fff2bb"/>
        <g class="iv-clouds" fill="#ffb792" opacity=".52">
          <path d="M480 264l130 -11 64 4 94 -9 26 6 148 6zM890 335l160 -3 -94 7zM1060 310l220 -9 84 -13 177 8 -115 16zM685 207l155 -5 85 5z"/>
        </g>
        <path fill="#97546a" d="M0 268l300 -25 195 102 58 -24 56 3 46 -24 126 79 50 -11 104 80H0zM1137 450l105 -76 28 3 89 -74 34 14 124 -119 120 46v213z"/>
        <path fill="#584064" d="M0 388l438 -58 134 48 28 -15 97 47 45 -7 99 51H0zM1189 450l88 -38 52 -41 40 -4 29 -33 58 -19 155 -72v228z"/>
        <path fill="url(#iv-bay)" d="M-200 446h2000v500H-200z"/>
        <path fill="url(#iv-wave)" opacity=".41" d="M-200 446h2000v500H-200z"/>
        <ellipse cx="1040" cy="463" rx="227" ry="340" fill="url(#iv-halo)" opacity=".36"/>
        <g class="iv-glints" fill="#ffe7a6">${ripples}</g>
        <g fill="none" stroke="#3b2e4e">
          <path stroke-width="6" d="M449 418H891M553 448V300M763 448V310M842 446V418M879 446V418"/>
          <path stroke-width="2" d="M417 417Q510 407 553 310Q649 482 763 318Q821 404 884 418"/>
          <path stroke="#ffc588" stroke-width="3" stroke-dasharray="3 10" d="M419 413H887"/>
          ${cables}
        </g>
        <path fill="#49304d" d="M791 447l58 -14 23 -20 15 -2 28 17 34 19z"/>
        <path fill="#efa070" d="M866 415v-9h12v9zM883 415v-9h10v9z"/>
        ${towers}
        <path d="M0 436l501 4 164 11 -292 9 -373 14zM1137 453l68 -16 20 -26 37 -8 50 16 178 -95 170 5v158z" fill="#262340"/>
        <g transform="translate(1245 401)">
          <path fill="#ffe0a2" d="M-15 7l7 -66H8l14 66z"/><path fill="#653c52" d="M-12 -25h28l-2 -15H-10z"/>
          <path fill="#25203d" d="M-15 -57v-5h30v5zM-12 -76L0 -90l12 14zM-4 -57H9L21 7H1z"/>
          <path fill="#ffe995" d="M-9 -75H9v13H-9z"/><circle cy="-68" r="49" fill="url(#iv-halo)"/>
        </g>
        <g class="iv-gulls" fill="none" stroke="#402943" stroke-width="3" stroke-linecap="round">
          <path d="M918 240q13 -3 22 11 7 -14 20 -13M978 208q9 -2 15 7 6 -10 17 -10M882 217q8 -1 14 6 4 -8 13 -8"/>
        </g>
        <g class="iv-ferry">
          <path fill="#ffcf98" opacity=".75" d="M-136 9L320 1 214 9l40 2 -227 4zM96 19l140 -4 -100 7z"/>
          <path fill="#161831" opacity=".6" d="M-99 14H105L45 23l53 5 -150 3 86 -5z"/>
          <path stroke="#221e38" stroke-width="4" d="M9 -59v-74M-13 -115h47M-60 -63v-28h110v27"/>
          <path fill="#d85348" d="M10 -130l45 6 -45 8z"/>
          <path fill="#30253c" d="M-120 -24v-37H93v37zM-69 -62v-29H5v29zM29 -61l8 -37h23l-7 37z"/>
          <path fill="#ed9660" d="M-133 -62h235v5h-235zM-78 -94h94v4h-94zM34 -88h24v7H33z"/>
          <path stroke="#ffe199" stroke-width="16" stroke-dasharray="12 5" d="M-111 -43H80M-62 -77H0"/>
          <path fill="#161930" d="M-167 -36l54 7h249l-25 36h-224l-29 -14z"/>
          <path fill="#c65847" d="M-144 -10h266l-6 10H-128z"/>
          <path stroke="#ffd18a" stroke-width="3" fill="none" d="M-167 -36l54 7h249"/>
          <path stroke="#c9855d" fill="none" stroke-width="2" d="M-154 -34v-13l34 9M86 -29v-12h40v11M98 -40v10m15 -10v10M-91 -63L9 -113l94 69"/>
          <path stroke="#ffdf92" stroke-width="4" stroke-dasharray="3 10" d="M-106 -20H69"/>
          <circle cx="101" cy="-20" r="7" fill="none" stroke="#d17250" stroke-width="4"/>
          <circle cy="-133" cx="9" r="4" fill="#fff8c0"/>
        </g>
      </g>
    </svg>`;
  }

  function titles() {
    return `<div class="iv-film" aria-hidden="true">
      <div class="iv-frame">
        <svg viewBox="0 0 120 228" class="iv-lamp">
          <path stroke="#271c2d" stroke-width="5" d="M60 0V92"/>
          <g stroke="#342035" stroke-width="3" stroke-linejoin="round">
            <path fill="#b67345" d="M45 93l15 -24 15 24 36 22 -51 100 -51 -100z"/>
            <path fill="#ffcc76" d="M10 115l50 -27 50 27 -17 61 -33 27 -33 -27z"/>
            <path fill="#fff4bf" d="M31 120l29 -32 29 32 -18 66H49z"/>
            <path fill="none" d="M10 115l50 17 50 -17M27 176l33 16 33 -16"/>
            <path fill="#e5a34b" d="M60 119l9 13 -9 15 -9 -15z"/>
          </g>
        </svg>
      </div>
      <div class="iv-title"><small>港 湾 牌 厅</small>${[...'老对手的邀约'].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('')}</div>
      <div class="iv-caption">离末班船还有一刻钟，港湾起了风。</div>
      <div class="iv-caption">你推开牌厅的门，有人拉开一把椅子。</div>
      <div class="iv-caption">「等船？坐吧。我教你打一手。」</div>
    </div>`;
  }

  function button(action, text, cls = '') {
    return `<button type="button" class="${cls}" data-act="${action}">${text}</button>`;
  }

  function start({ portrait, card, done }) {
    if (document.querySelector('dialog.iv-prologue')) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const layer = document.createElement('dialog');
    layer.className = 'iv-prologue';
    layer.setAttribute('aria-label', '老对手的邀约 · 等末班船时，邱工邀你进港湾牌厅试一手');
    layer.innerHTML = harbor() + titles() + button('skip-intro', '跳过开场', 'iv-skip');
    let timer, hand;
    let phase = 'intro';

    function teach() {
      if (phase !== 'intro') return;
      phase = 'tutorial';
      clearTimeout(timer);
      motion.removeEventListener('change', teach);
      layer.classList.add('iv-teaching');
      layer.setAttribute('aria-label', '港湾牌厅 · 21 点教学');
      layer.querySelector('.iv-film').remove();
      layer.querySelector('.iv-skip').remove();
      layer.insertAdjacentHTML(
        'beforeend',
        `<div class="iv-seat">
        <div class="iv-heading"><strong>港湾 · 21 点</strong>教学局 · 不扣筹码和体力</div>
        ${button('skip-tutorial', '跳过教程', 'iv-skip')}
        <div class="iv-dealer">${portrait('邱工')}</div>
        <div class="iv-felt"></div>
        <div class="iv-round"></div>
      </div>`,
      );
      deal();
    }

    function deal() {
      // 同一副练习牌可反复试走：11 → 20，再要会爆；早停则下一张归庄家。
      hand = window.Cards.start({
        game: 'bj',
        npc: '邱工',
        variant: 'normal',
        stake: window.Balance.economy.minStake,
        ordinary: true,
        seed: 71663,
      });
      render();
    }

    function guidance(v) {
      if (!v.done)
        return v.bottom.length === 2
          ? '比谁更接近 21，超过就输。你才 11，再要一张，最多也就加 10。'
          : '这张 9 让你到了 20。再要，只有 A 不会爆。停牌就轮到我翻底牌。';
      if (v.delta > 0) return '我翻出 4，凑成 10。不足 17 必须补。瞧，就差你一点。';
      if (v.bottom.length === 2)
        return '你停在 11，那张 9 就归我了。庄家不足 17 必须补，我从 10 补到了 19。';
      return '过了 21 就爆牌，我连补牌都省了。要是停在 20 呢？';
    }

    function render() {
      const v = window.Cards.view(hand);
      const first = v.bottom.length === 2;
      const row = (
        label,
        cards,
      ) => `<div class="iv-row" role="group" aria-label="${label}：${cards.map((c) => (c === '?' ? '暗牌' : c)).join('、')}">
        <div aria-hidden="true">${label}</div><div class="hand" aria-hidden="true">${cards.map(card).join('')}</div></div>`;
      const actions = v.done
        ? button('prologue-retry', '重试这手') + button('prologue-done', '进入牌厅', 'primary')
        : v.actions
            .map((a) =>
              button(
                `prologue-${a.id}`,
                a.label,
                a.id === (first ? 'hit' : 'stand') ? 'primary' : '',
              ),
            )
            .join('');
      const round = layer.querySelector('.iv-round');
      round.innerHTML = `${row(v.topLabel, v.top)}${row(v.bottomLabel, v.bottom)}
        <div class="iv-words" id="iv-words">
          <strong>${v.done ? v.result : '邱工 · 等船的空当'}</strong>
          <div>「${guidance(v)}」</div>
          ${v.done ? `<div class="iv-next">到邱工的 21 点桌选「常规」 · ${window.Balance.energy.regular} 体力 · ${hand.stake} 枚起</div>` : ''}
        </div><div class="iv-actions">${actions}</div>`;
      const next = round.querySelector('.primary');
      next.setAttribute('aria-describedby', 'iv-words');
      next.focus();
    }

    function skip() {
      if (phase === 'intro') teach();
      else if (phase === 'tutorial') {
        phase = 'closed';
        layer.close();
        layer.remove();
        done();
      }
    }

    layer.addEventListener('click', (event) => {
      event.stopPropagation();
      const act = event.target.closest('button')?.dataset.act;
      if (phase === 'intro') {
        if (act === 'skip-intro') teach();
      } else if (phase === 'tutorial') {
        if (act === 'skip-tutorial' || act === 'prologue-done') skip();
        else if (act === 'prologue-retry') deal();
        else if (act === 'prologue-hit' || act === 'prologue-stand') {
          window.Cards.act(hand, act.slice('prologue-'.length));
          render();
        }
      }
    });
    layer.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!event.repeat) skip();
      }
    });
    layer.addEventListener('cancel', (event) => {
      event.preventDefault();
      skip();
    });
    document.body.append(layer);
    layer.showModal();
    if (motion.matches) teach();
    else {
      motion.addEventListener('change', teach);
      timer = setTimeout(teach, duration);
    }
  }
  window.Prologue = { start };
})(window);
