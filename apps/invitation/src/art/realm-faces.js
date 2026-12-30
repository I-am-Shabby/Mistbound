// 饰件沿用原画的头部、衣身变换。转身时随人物一起翻转。
(function (w) {
  'use strict';
  const ink = '#211829',
    light = '#fff9df',
    gold = 'url(#rfGold)',
    gem = 'url(#rfGem)',
    silk = 'url(#rfSilk)',
    pearl = 'url(#rfPearl)',
    fire = 'url(#rfLight)';
  const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
  const group = (transform, body, opacity = 1) =>
    `<g transform="${transform}" opacity="${opacity}">${body}</g>`;
  const at = (x, y, body, angle = 0, size = 1) =>
    group(`translate(${x} ${y}) rotate(${angle}) scale(${size})`, body);
  const pair = (body) => body + group('translate(360 0) scale(-1 1)', body);
  const path = (d, fill, stroke = 'none', width = 1, opacity = 1) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" opacity="${opacity}"/>`;
  const line = (d, c = gold, width = 1.6, opacity = 1) => path(d, 'none', c, width, opacity);
  const dot = (x, y, r, c = light, opacity = 1) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${opacity}"/>`;
  const ring = (x, y, r, c = gold, width = 2) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${width}"/>`;
  const glow = (x, y, r) => dot(x, y, r, 'url(#rfGlow)');
  const spark = (x, y, r) =>
    at(x, y, path('M0-10Q1-1 7 0Q1 1 0 10Q-1 1-7 0Q-1-1 0-10', light), 0, r / 10);
  function materials(hell, hue) {
    const grad = (id, ...colors) =>
      `<linearGradient id="rf${id}" x2="72%" y2="90%">` +
      colors
        .map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`)
        .join('') +
      '</linearGradient>';
    const edge = hell ? '#ff8050' : '#8df9ed';
    return (
      grad('Gold', '#915135', '#f4c071', '#fff6c1', '#cd8540', '#743237', '#ffce77') +
      grad('Silk', hue, '#42334d', '#211c32', '#100f20') +
      grad('Gem', light, hue, '#533451', '#1f172d') +
      grad('Pearl', light, '#ffe9c9', '#cac7da', '#707499') +
      grad('Light', light, hue, edge) +
      `<radialGradient id="rfGlow"><stop stop-color="${edge}" stop-opacity=".77"/><stop offset="1" stop-color="${edge}" stop-opacity="0"/></radialGradient>`
    );
  }
  function stud(x, y, r = 7, c = gem) {
    return (
      dot(x, y, r + 2, ink) +
      dot(x, y, r + 1, gold) +
      dot(x, y, r - 1, c) +
      dot(x - r * 0.3, y - r * 0.36, r * 0.23)
    );
  }
  function drop(x, y, size = 1, c = gem) {
    return at(
      x,
      y,
      path('M0 0C-3 10-12 18-10 26Q-9 33 0 36Q11 32 10 22C10 16 3 8 0 0Z', c, gold, 2) +
        line('M-6 26Q-8 21-2 13', light, 1.8) +
        dot(4, 29, 1.5),
      0,
      size,
    );
  }
  // 羽轴以根部为原点，羽尖朝上。两侧缺口错开，只勾亮迎光的一边。
  function plume(x, y, angle, size, c = pearl) {
    return at(
      x,
      y,
      path(
        'M0 0C-24-18-30-42-21-66L-13-60Q-23-72-12-91L-8-83Q-11-108 22-139C17-99 42-83 17-55L27-61Q25-36 8-25L16-26Q11-10 0 0Z',
        c,
        ink,
        2,
      ) +
        path('M0-3Q-6-78 21-135C15-99 41-76 14-52L25-57Q22-40 7-26Z', '#403250', 'none', 0, 0.28) +
        line('M-2 10Q-7-63 21-135', gold, 2.8) +
        line('M-20-69Q-14-107 21-136M-21-59Q-28-27-4-5', light, 1.3, 0.8) +
        line(
          'M-2-20Q-10-26-18-41M-1-31Q9-39 17-51M0-43Q-9-53-12-64M4-64Q15-74 20-88M6-76L-2-93M12-96L18-106',
          light,
          1.2,
          0.69,
        ),
      angle,
      size,
    );
  }
  function flame(x, y, size = 1) {
    return at(
      x,
      y,
      glow(0, -24, 52) +
        path(
          'M0 0C-35-13-6-38-11-54Q1-49 0-35C12-46 13-61 9-72C43-35 19-7 0 0Z',
          fire,
          light,
          1.3,
        ) +
        path('M0-1Q-15-9 3-34Q3-22 10-20Q12-8 0-1', light) +
        spark(23, -57, 5) +
        dot(-14, -65, 2),
      0,
      size,
    );
  }
  function bell(x, y, size = 1) {
    return at(
      x,
      y,
      ring(0, -2, 5) +
        dot(0, 31, 6, gold) +
        path('M-19 27C-6 17-18 1 0 1C18 1 6 17 19 27Q0 35-19 27Z', gold, ink, 2) +
        line('M-14 22Q0 27 14 22', ink, 1.8) +
        line('M-7 17Q-7 8-3 7M-12 27L-5 28', light, 2),
      0,
      size,
    );
  }
  const crescent =
    path('M8-24A25 25 0 1 0 22 13C-4 24-18-10 8-24Z', gold, ink, 1.5) + spark(10, -4, 9);
  const hourglass =
    path('M-16-24C-16 1 11-4 15 24H-15C-13 1 15 4 16-24Z', silk, gold, 2.5) +
    path('M-10-16H10L0-3ZM-12 21L0 12L12 21Z', fire) +
    line('M-18-25H18M-18 25H18', '#f3cc88', 5) +
    line('M0-2V7', light, 1.3) +
    dot(0, 10, 1.2);
  const spade = path(
    'M0-20C-5-9-25-3-17 10Q-11 18-2 9L-7 21H7L2 9Q15 18 18 6C20-4 6-9 0-20Z',
    silk,
    gold,
    1.8,
  );
  function eyeTrace(c) {
    return (
      path('M214 187Q229 185 235 174Q236 190 216 190Z', c) +
      dot(224, 195, 2.2, c) +
      dot(218, 198, 1.2, c)
    );
  }
  function snow(x, y, size) {
    return at(
      x,
      y,
      repeat(6, (i) =>
        group(`rotate(${60 * i})`, line('M0 0V-24M-6-17L0-11L6-17', fire, 2.4) + dot(0, -24, 2)),
      ) + stud(0, 0, 5, pearl),
      0,
      size,
    );
  }
  function horn(x, y, angle, size) {
    return at(
      x,
      y,
      path('M0 0C-42-10-66-55-32-111C-41-74-20-52 11-42Q40-27 0 0Z', silk, ink, 3) +
        path('M-33-107Q-61-40-7-11Q-72-33-33-107Z', gold) +
        line('M-38-69L-48-63M-31-57L-45-44M-19-48L-37-31M-3-42L-22-19', gold, 2) +
        line('M-6-7Q-3-31 12-40', gold, 6) +
        line('M-3-12Q0-28 11-37', light, 1.6),
      angle,
      size,
    );
  }
  const hues = new Map(
    Object.entries({
      空椅: '#64f1c2',
      雾手: '#aecbd4',
      听雪: '#70e4ff',
      白鸦: '#fce5be',
      月食: '#ff864e',
      典梦人: '#c39bff',
      黑蜡: '#64e5c6',
      一刻钟: '#ffb54a',
      金喉: '#ff9a32',
      铁算盘: '#a9e8ee',
      红隼: '#f85b40',
      红背: '#e8454c',
      铁嘴鹦鹉: '#3bf5bc',
      咸柠七: '#fbf57b',
      余烬: '#ff6245',
      守炉人: '#ff8a42',
    }),
  );
  // 幻象、颈饰、头饰分开画，不在图内写入名字和剧情身份。
  function costume(n, variant) {
    let back = '',
      head,
      coat;
    switch (n) {
      case '空椅':
        head =
          path(
            'M79 114C37 80 47 18 2 60C13-11 89-17 142 56Q195 14 278 74Q177 56 79 114Z',
            silk,
            ink,
            3,
          ) +
          line('M5 55Q34-5 93 40M72 98Q156 33 268 73', gold, 4) +
          path('M74 99Q154 28 276 71Q162 52 78 120Z', gem, gold, 2) +
          at(99, 88, spade, 26, 0.83) +
          bell(3, 60, 0.86) +
          eyeTrace('#309986') +
          path('M110 188Q111 200 121 204Q110 207 108 216Q105 204 98 202Q108 200 110 188', silk) +
          spark(110, 202, 6);
        coat =
          line('M113 265Q165 397 253 273M124 288Q166 360 239 289', gold) +
          stud(172, 334, 10) +
          path('M172 342Q123 383 165 412Q160 381 179 357L184 392Q198 377 172 342', gem, gold);
        break;
      case '雾手':
        head =
          path('M277 93Q306 111 265 161C278 133 265 116 277 93', pearl, 'none', 0, 0.76) +
          line('M274 101Q256 135 262 164M251 140L253 159', light, 1.5, 0.61);
        coat = at(
          165,
          369,
          path('M-15-4H13L17 4H-15Z', gold, ink, 1.4) + path('M9-4L7 4L16 4Z', pearl),
          -13,
        );
        break;
      case '听雪':
        back = pair(
          plume(268, 147, 18, 0.96, gem) + plume(269, 158, 42, 0.78) + plume(273, 164, 66, 0.52),
        );
        head =
          at(257, 134, crescent, 32, 0.86) +
          line('M254 153Q282 178 259 214M260 213V257M275 200V237', pearl, 2) +
          stud(259, 214, 7) +
          snow(259, 255, 1) +
          drop(259, 278, 0.68, fire) +
          drop(275, 236, 0.45, pearl) +
          line('M93 108Q171 46 249 116M110 96Q171 75 228 98', pearl, 2, 0.86) +
          snow(165, 80, 0.56) +
          eyeTrace('#bdfcff') +
          snow(76, 249, 0.43) +
          spark(96, 210, 5) +
          spark(327, 156, 9);
        coat = at(249, 346, crescent, 11, 0.81) + drop(249, 363, 0.78, pearl);
        break;
      case '白鸦':
        back = pair(
          plume(258, 126, 18, 1.17) + plume(269, 140, 40, 1.04) + plume(270, 168, 59, 0.8, silk),
        );
        head =
          plume(251, 117, 43, 0.87) +
          plume(259, 124, 68, 0.65) +
          path(
            'M85 92Q137 105 178 69Q216 97 260 113Q204 114 177 91Q143 113 85 92Z',
            gold,
            ink,
            1.6,
          ) +
          at(178, 81, spade, 180, 0.7) +
          stud(254, 116, 10, silk) +
          eyeTrace(ink) +
          line('M257 128Q284 164 262 214M268 137Q296 178 266 232', gold, 1.6) +
          drop(266, 230, 0.87, silk);
        coat =
          pair(
            plume(181, 353, 131, 0.73) +
              plume(181, 349, 115, 0.66, silk) +
              plume(181, 344, 93, 0.5),
          ) + stud(180, 351, 13, silk);
        break;
      case '月食':
        back = group(
          'translate(0 8)',
          glow(173, 86, 158) +
            dot(176, 88, 130, '#180e24', 0.94) +
            ring(176, 88, 130, gold, 4) +
            path('M48 88A128 128 0 0 1 304 88C265-46 97-37 48 88Z', fire) +
            repeat(19, (i) =>
              group(
                `rotate(${(i - 9) * 9} 176 88)`,
                line(`M176-46v-${i % 3 ? 4 : 8}`, '#ffd698', 2),
              ),
            ),
        );
        head =
          pair(
            path('M182 93Q241 91 284 37Q283 99 230 110L181 114Z', silk, gold, 3) +
              line('M197 101Q242 98 275 61', gold) +
              drop(277, 92, 0.74),
          ) +
          dot(180, 102, 21, ink) +
          ring(180, 102, 21, gold, 2) +
          at(180, 102, crescent, -18, 0.64) +
          eyeTrace(gold);
        coat = path('M124 288Q153 334 227 278Q173 375 124 288Z', silk, gold, 2) + stud(171, 319, 9);
        break;
      case '典梦人':
        // 一条小鲸游过头顶，尾鳍消失在书页卷起的云里。
        back = group(
          'rotate(-12 176 50)',
          line('M26 85C-95-25 443-54 335 60M32 92C-53 8 352-61 353 39', fire, 2, 0.68) +
            spark(57, 15, 10) +
            spark(302, 1, 8) +
            dot(272, -6, 3),
        );
        head =
          at(
            227,
            24,
            path(
              'M-93 3Q-85-34-37-28C6-24 29 23 74-6Q73-25 99-29Q99-12 88-4Q102-3 109 12Q85 14 77 4Q45 32-4 25C-32 24-89 32-93 3Z',
              pearl,
              ink,
              2,
            ) +
              path('M-91 3Q-49 17 12 14Q-19 36-75 19Z', gem) +
              path('M-28 6Q-7 36 21 30L-3 9', pearl, ink, 1.4) +
              dot(-61, -3, 3, ink) +
              dot(-62, -4, 1) +
              line('M-91 5Q-77 10-67 8', ink) +
              line('M-58-32Q-68-51-87-43M-55-32Q-50-51-36-49', fire, 2) +
              spark(-88, -44, 6),
            -12,
            0.84,
          ) +
          line('M76 100Q149 153 264 92M99 111Q170 135 250 99', gold, 1.8) +
          drop(165, 122, 0.65) +
          spark(262, 92, 10);
        coat =
          path(
            'M151 360Q127 341 97 346L96 313Q126 311 151 330Q169 311 206 307L206 344Q178 344 151 360Z',
            pearl,
            gold,
            2,
          ) +
          line(
            'M151 330V359M104 323Q131 325 144 336M161 333Q178 322 201 318M163 339Q184 328 196 327',
            ink,
            1,
            0.65,
          ) +
          stud(151, 358, 8);
        break;
      case '黑蜡':
        back = path(
          'M48 288C-27 132 43 21 151 8Q274-19 318 106Q331 244 372 320Q280 284 270 133L94 93Q50 181 106 290Z',
          silk,
          ink,
          4,
        );
        head =
          path(
            'M44 276C-21 103 49 11 182 1C300-8 332 119 301 226Q294 194 278 192Q294 57 169 40Q31 65 62 247Z',
            silk,
            ink,
            3,
          ) +
          line('M40 243Q-8 55 163 25Q305 33 292 183M56 233Q25 87 140 48', gold, 2) +
          path(
            'M208 51Q271 40 298 97C278 83 309 160 290 149C276 145 293 107 275 111C262 114 272 142 260 136Q252 132 255 112C251 72 216 105 208 51Z',
            ink,
            gold,
            1.7,
          ) +
          line('M262 72L260 43', ink, 3) +
          flame(261, 51, 1.08) +
          line('M183 164L211 194M198 164L220 184', fire, 2, 0.48);
        coat =
          stud(116, 292, 10, silk) +
          line('M116 292Q163 369 245 283M116 292Q173 394 245 283', gold, 1.4) +
          stud(245, 283, 10, silk);
        break;
      case '一刻钟':
        back =
          ring(177, 124, 148, gold, 4) +
          ring(177, 124, 139, pearl, 1.5) +
          repeat(60, (i) =>
            group(
              `rotate(${i * 6} 177 124)`,
              line(`M177-16v${i % 5 ? 7 : 22}`, i % 5 ? '#f9c882' : light, i % 5 ? 1.6 : 4),
            ),
          ) +
          path('M177 124L295 8L238 94Z', gold, ink, 1.5);
        head =
          at(270, 107, hourglass, 20, 1.3) +
          line('M265 137Q292 179 259 216V269', gold, 2) +
          repeat(6, (i) => dot(259, 258 - i * 8, 1.3 + i * 0.34, light)) +
          spark(259, 269, 9) +
          ring(205, 181, 29, gold, 3) +
          line('M205 154V164M232 181H223M205 208V198M177 181H186', gold, 2);
        coat = at(165, 392, hourglass, 90, 0.84);
        break;
      case '金喉':
        head =
          pair(horn(112, 96, -14, 1.33) + stud(105, 90, 10)) +
          eyeTrace(gold) +
          line('M187 244Q214 240 227 218M214 236L230 225', gold, 2.7) +
          dot(227, 218, 3, gold);
        coat =
          path('M122 265Q156 319 232 254L228 283Q156 347 124 291Z', silk, gold, 3) +
          line('M117 274Q171 373 239 261M121 274Q168 394 244 271', gold, 2.5) +
          glow(166, 339, 66) +
          bell(165, 318, 1.43) +
          bell(129, 301, 0.55) +
          bell(214, 305, 0.55);
        break;
      case '铁算盘':
        back = pair(
          path('M95 183C15 153 40 71 7 24Q85 55 114 133Z', silk, pearl, 2) +
            line('M22 45Q60 84 72 148', gold, 3),
        );
        head =
          path('M79 104Q170 24 271 101L276 125Q167 65 74 126Z', silk, gold, 2) +
          repeat(7, (i) =>
            at(174 + (i - 3) * 25, 79 + (i - 3) ** 2 * 3, stud(0, 0, 8, i === 6 ? gold : pearl)),
          ) +
          ring(122, 178, 26, gold, 2) +
          ring(205, 181, 30, gold, 2) +
          line('M236 179Q281 166 281 213V258', gold, 2) +
          repeat(4, (i) => stud(281, 211 + i * 13, 5, i === 3 ? gold : silk));
        coat =
          path('M98 332L124 284L164 379L235 284L245 317L165 413Z', silk, pearl, 2) +
          line('M120 315L165 395L227 312', gold, 2) +
          stud(165, 391, 11, pearl);
        break;
      default:
        return guest(n, variant);
    }
    return { back, head, coat };
  }
  // 常客的小物件与入座时的动作对应。新名字也能分到固定的耳饰或发饰。
  function guest(n, variant) {
    let head,
      coat = '',
      back = '';
    const fin =
      path('M253 173Q299 162 321 120Q323 175 271 200L259 201Z', gem, ink, 2) +
      line('M267 190Q304 165 312 141M272 183L289 178M285 169L304 166', pearl, 1.8);
    switch (n) {
      case '天使':
        back = pair(
          plume(248, 187, 44, 1.13) + plume(246, 204, 71, 0.87) + plume(253, 219, 86, 0.6),
        );
        head =
          group(
            'translate(173 8) rotate(-8) scale(1 .2)',
            ring(0, 0, 101, gold, 13) + ring(0, 0, 96, light, 5),
          ) + spark(265, -7, 12);
        break;
      case '铁嘴鹦鹉':
      case '红隼':
      case '红背':
        head =
          plume(255, 127, n === '红隼' ? 5 : 24, 0.92, gem) +
          plume(258, 137, 51, 0.58, n === '红背' ? gem : gold) +
          stud(255, 130, 8);
        if (n === '红背')
          back = pair(plume(291, 366, 18, 1.1, gem) + plume(298, 374, 36, 0.9, gem));
        break;
      case '瘦鲨':
      case '深礁':
      case '碎潮':
      case '白锚':
        head = fin + line('M217 194L233 186M218 200L232 193M220 205L231 200', pearl, 2.4);
        coat =
          line('M129 294Q171 384 229 291', gold, 2) +
          (n === '瘦鲨'
            ? path('M154 335Q169 351 183 334L160 375Z', pearl, ink, 2)
            : drop(174, 335, 0.86));
        break;
      case '催钟使':
      case '断钟人':
      case '借命郎':
        head =
          line('M266 130Q303 164 285 206V233', gold, 2) +
          stud(266, 130, 8) +
          (n === '催钟使'
            ? bell(285, 234, 0.9)
            : at(
                285,
                234,
                dot(0, 0, 20, silk) +
                  ring(0, 0, 20, gold, 3) +
                  line(n === '断钟人' ? 'M-5-18L3-4L-4 5L7 17' : 'M0-14V0L11 4', light, 2),
                0,
                0.93,
              ));
        break;
      case '夜猫子':
      case '九命半':
        back = pair(
          path('M68 116Q43 78 64-7Q126 27 148 64Z', silk, ink, 3) +
            path('M70 86Q63 51 71 14L109 64Z', gem, gold, 2),
        );
        head =
          eyeTrace(gold) +
          (n === '九命半' ? bell(259, 217, 0.64) : at(261, 106, crescent, 18, 0.72));
        break;
      case '守炉人':
      case '余烬':
        head =
          flame(257, 89, 0.86) +
          path('M242 76Q259 101 279 82L259 110Z', silk, gold, 2) +
          line('M217 185L229 193L223 198L231 210', fire, 2.5) +
          spark(224, 198, 4);
        break;
      case '黑桃七':
      case '半副牌':
        head = at(
          256,
          103,
          path('M-21-30H21V15L5 20L-1 15L-21 19Z', pearl, ink, 2) + at(0, -5, spade, 0, 0.8),
          19,
          0.9,
        );
        coat = at(236, 325, spade, 17, 0.75);
        break;
      case '纸月亮':
      case '咸柠七':
        head =
          at(
            254,
            108,
            n === '纸月亮'
              ? crescent
              : dot(0, 0, 21, '#f3e355') +
                  ring(0, 0, 20, light, 2) +
                  repeat(6, (i) => group(`rotate(${i * 60})`, line('M0 0V18', light, 2))),
            18,
            1.14,
          ) + drop(255, 130, 0.55);
        break;
      case '失声演员':
      case '食言者':
        head =
          eyeTrace(silk) + drop(221, 194, 0.54, silk) + line('M100 147Q116 126 141 151', gold, 2.4);
        if (n === '食言者') head += line('M174 237L175 247M182 235L184 244', gold, 2);
        break;
      case '万花筒':
      case '折扇头':
        head = at(
          264,
          124,
          repeat(7, (i) => plume(0, 0, -30 + i * 19, 0.49, i % 2 ? gem : pearl)) + stud(0, 0, 9),
        );
        break;
      case '一根弦':
      case '收声婆':
      case '雾笛':
        head =
          line(
            'M253 107Q303 157 270 214M253 107Q322 176 285 236M253 107Q339 149 301 199',
            gold,
            2,
          ) +
          stud(253, 107, 7) +
          drop(270, 213, 0.65) +
          drop(285, 236, 0.72, pearl) +
          drop(301, 199, 0.54);
        break;
      default:
        head =
          [
            horn(263, 104, 37, 0.79),
            plume(268, 123, 38, 0.73, gem),
            fin,
            at(257, 117, crescent, 26, 0.84),
          ][variant % 4] + stud(257, 120, 6);
        coat = stud(236, 325, 9) + line('M236 325Q251 387 291 342', gold, 2) + stud(291, 342, 6);
    }
    return { back, head, coat };
  }

  // 保留原来的明暗块，沿着各款发流添几缕受光的细发。
  const strands = {
    back: 'M57 84Q65 61 81 74M81 94C75 66 101 38 124 72M105 100Q93 79 114 68M139 92C189 62 114 45 140 32M170 41Q182 7 209 40M217 48Q243 75 225 96M251 102Q290 108 280 78',
    side: 'M61 92Q104 93 187 43M83 97Q119 98 183 57M82 107Q153 110 204 56M212 54Q222 100 281 120M220 54Q248 102 279 106',
    updo: 'M86 123Q153 122 202 55M83 111Q174 106 194 47M110 140Q173 124 207 72M216 58Q268 96 257 154M232 59Q284 99 267 165',
    braid:
      'M92 149Q98 100 166 54M109 130Q137 109 174 65M152 141Q184 108 180 64M194 50Q226 127 244 133M211 58C262 106 269 150 253 202M266 231Q276 166 266 139',
    bob: 'M72 209Q70 71 124 51M89 246Q77 79 132 52M148 45Q126 73 129 120M177 39Q165 94 177 133M221 39Q245 86 214 142M252 84Q277 172 268 266M277 86L289 268',
    crop: 'M170 47Q101 82 99 132M187 55Q175 111 139 148M193 69Q192 123 175 156M209 52Q218 92 250 161M235 66Q271 113 269 156',
    short: 'M90 115L154 57M141 93L203 46M190 95L229 59M233 89L268 136',
    wave: 'M75 130Q74 58 157 37M87 118Q93 54 151 49M109 128Q167 105 186 49M214 65Q220 125 238 136M246 68Q298 109 285 186',
  };

  function uri(profile, n, hell = false) {
    const art = w.NPCArt;
    const svg = art.svg(profile);
    // 取原画的首个头部组、袖口组与最后的头部组。原画换了结构时宁可用原图。
    const hair =
      /<g transform="translate\([\d.]+ 196\) rotate\([^)]+\) scale\([^)]+\) translate\(-180 -214\)">/;
    const sleeve = /<\/g>\s*<g transform="translate\(180 0\) scale\(/;
    const end = /<\/g>\s*<\/g>\s*<\/svg>\s*$/;
    if (!hair.test(svg) || !sleeve.test(svg) || !end.test(svg) || !svg.includes('id="locks"'))
      return art.dataUri(profile);
    const name = String(n || '');
    const variant = Array.from(name).reduce((v, c) => (v * 31 + c.codePointAt(0)) >>> 0, 0);
    const hue =
      hues.get(name) || ['#8cfff1', '#fbaf76', '#e4b8ff', '#a0dafa', '#f3929b'][variant % 5];
    const { back, head, coat } = costume(name, variant);
    const rim = hell ? '#ff8856' : '#8cf6ff';
    const glints = Object.hasOwn(strands, profile.hair) ? strands[profile.hair] : '';
    const tint =
      '<g clip-path="url(#locks)">' +
      glow(297, 123, 87) +
      (glints
        ? line(glints, light, 1.35, 0.44) + group('translate(3 2)', line(glints, ink, 1.1, 0.28))
        : '') +
      '</g>';
    const result = svg
      .replace(/<title>.*?<\/desc>/, '<title>牌客</title><desc>牌桌旁的客人</desc>')
      .replace(/#(?:79ede6|4ddcdf|86d8d8|89e4e6|87eae6|7eecf9|86e5ed|72d6ea|94e2df)\b/gi, rim)
      .replaceAll('fill="url(#iris)"', `fill="${gem}"`)
      .replace('</defs>', () => materials(hell, hue) + '</defs>')
      .replace(hair, (match) => match + back)
      .replace(sleeve, (match) => coat + match)
      .replace(end, (match) => tint + head + match);
    return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(result)));
  }
  w.RealmFaces = { uri };
})(window);
