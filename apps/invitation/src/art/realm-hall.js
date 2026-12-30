// Original, self-contained scenery. The playable tables and actors are a separate layer.
(() => {
  'use strict';
  const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
  const use = (id, x, y, scale = 1, flip = false) =>
    `<use href="#rh-${id}" transform="translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})"/>`;
  const oval = (x, y, rx, ry, fill, attrs = '') =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${attrs}/>`;
  const gradient = (name, colors, direction = 'y') => {
    const radial = direction === 'r';
    const tag = radial ? 'radialGradient' : 'linearGradient';
    const axes = direction === 'y' ? ' x2="0" y2="1"' : '';
    return `<${tag} id="rh-${name}"${axes}>${colors
      .map((stop, i) => {
        const [color, opacity = 1] = stop.split('/');
        return `<stop offset="${i / (colors.length - 1)}" stop-color="${color}" stop-opacity="${opacity}"/>`;
      })
      .join('')}</${tag}>`;
  };

  function materials(hell) {
    const g = (name, light, dark, dir) => gradient(name, (hell ? dark : light).split(' '), dir);
    return (
      g(
        'sky',
        '#165284 #49a6cd #a7e8f4 #fff7dc #ffce8e',
        '#170b26 #610e30 #e63c23 #ff9232 #ffdf83',
      ) +
      g(
        'stone',
        '#675565 #e1b57e #fff5cd #f6dfbc #bd9e88 #706077 #fff1c3',
        '#120b1e #602039 #963336 #36132a #1a0e23 #090719 #e96732',
        'x',
      ) +
      g(
        'metal',
        '#56332a #c28540 #ffe590 #fffbd2 #c68438 #7e4922 #ffdb83',
        '#2e101c #883323 #ff813b #ffcf72 #b6361d #52101e #fa722d',
        'x',
      ) +
      g(
        'rim',
        '#fff8cf #e9b15d #845028 #392531 #f5c271',
        '#ffdb81 #e26124 #772419 #28091d #e7532c',
      ) +
      g(
        'floor',
        '#eed4a5 #637f88 #34556c #203d51 #132638 #081521',
        '#bb5833 #72333b #492132 #341828 #210f20 #110b19',
      ) +
      g('shaft', '#fffdcf/.68 #fff6b8/.24 #fffbc5/0', '#ffaf52/.76 #ff692d/.28 #ff4314/0') +
      g(
        'shine',
        '#ffffe1 #ffda83/.56 #ffd778/.16 #ffdc86/0',
        '#ffeb96 #ff7428/.67 #ff4415/.2 #ea1510/0',
        'r',
      ) +
      g('rug', '#438780 #1b5860 #123a4b #092637', '#8c3040 #6c1832 #380c26 #22091c', 'r') +
      g(
        'velvet',
        '#071328 #275367 #10293f #1a465d #071225',
        '#23071a #ae1632 #570a21 #891137 #19081e',
        'x',
      ) +
      g('cushion', '#4b7784 #1b3d52 #0d2033', '#aa3041 #681530 #270c22') +
      g('mist', '#fffefd #fff7df #ffd7b9 #c496b5', '#460c28 #81122c #d82b1d #ffad41') +
      gradient('shade', ['#080716/0', '#080716/.02', '#040517/.26', '#020413/.9'], 'r') +
      gradient('pearl', ['#ffffff', '#e5f8ff', '#a4d2e7', '#6189b0', '#ffefd6']) +
      gradient('drop', ['#060514/.9', '#080716/.45', '#080716/0'], 'r')
    );
  }

  function heaven() {
    return `<defs>
      <g id="rh-cloud">
        <path d="M-180 8Q-175-18-131-15Q-112-47-85-32C-84-79-28-86-11-65C3-113 96-100 103-35Q130-48 152-9Q185-8 195 10Z" fill="url(#rh-mist)"/>
        <path d="M-92-40Q-77-92-11-65C8-119 102-93 103-35Q78-81 37-58Q36-46 10-43Q-41-66-92-40" fill="#fff" opacity=".55"/>
      </g>
      <g id="rh-whale" class="rh-whale-art">
        <path fill="url(#rh-pearl)" stroke="#fffdeb" stroke-width="2" d="M-171 4C-152-37-71-49-31-35Q-5-48 20-44L8-33C82-24 122 3 161-30C164-50 199-64 228-60Q212-54 206-39Q195-25 171-24Q197-18 208 9Q168 3 157-19C69 26-53 70-146 32Q-178 22-171 4Z"/>
        <path d="M-168 15Q-95 38-49 21C18 16 68 21 137-7Q-104 98-168 15" fill="#fff7de"/>
        <path d="M-169 10Q-133 21-97 15M-157 22Q-132 36-81 32M-149 27Q-110 46-61 36M-120 39Q-93 46-58 41" fill="none" stroke="#728eb3" stroke-width="1.6"/>
        <path d="M-53 10C-70 34-5 74 28 75C10 60-8 25-11 13" fill="url(#rh-pearl)" stroke="#edfaff" stroke-width="2"/>
        <circle cx="-94" cy="8" r="3.5" fill="#173451"/><circle cx="-95" cy="7" r="1.4" fill="#fff"/>
        <path d="M-55-18Q16 1 126-10M-61-11Q27 6 81-1" stroke="#fff9d7" fill="none"/>
        ${repeat(13, (i) => oval(i * 10 - 49, -6 - Math.round(Math.sin(i * 1.2) * 6), (i % 3) + 0.6, 1.5, '#fff'))}
      </g>
      <g id="rh-spire"><path d="M-19 0V-82L-12-88V-121L0-182L12-121V-88L19-82V0" fill="#fff7d6"/><path d="M0-182L12-121V-88L19-82V0H0Z" fill="#acbbcf"/><path d="M-12-121L0-182L12-121ZM-20-85H20V-80H-20Z" fill="#ffc77b"/></g>
    </defs>
    ${oval(1025, 127, 395, 330, 'url(#rh-shine)')}${oval(1025, 127, 53, 53, '#fffee5')}
    <g opacity=".74">${repeat(9, (i) => use('cloud', i * 220, 189 + (i % 3) * 15, 0.78 + (i % 4) * 0.27))}</g>
    <g opacity=".78">${[131, 190, 215, 368, 1170, 1203, 1240, 1290, 1350, 1378, 1489].map((x, i) => use('spire', x, 232, [0.48, 0.75, 0.54, 0.34, 0.58, 0.73, 1.1, 0.68][i % 8])).join('')}</g>
    ${repeat(10, (i) => use('cloud', i * 182, 278 - (i % 2) * 28, 0.85 + (i % 3) * 0.33, i % 2))}
    <g transform="translate(752 125) rotate(-8)"><g class="rh-drift">${use('whale', 0, 0, 0.87)}</g></g>
    <g opacity=".86">${use('whale', 454, 141, 0.21)}${use('whale', 389, 121, 0.12)}</g>`;
  }

  function inferno() {
    return `<defs>
      <g id="rh-crag">
        <path d="M-92 0L-65-48L-57-109L-41-73L-19-127L-14-210L0-166L34-219L23-142L47-94L52-150L71-124L96 0" fill="#3a0b20"/>
        <path d="M-57-109L-41-73L-65-48ZM34-219L23-142L47-94L14-117ZM52-150L71-124L96 0L65-112Z" fill="#9e1e27"/>
        <path d="M-42-70L-20-94L-15-79L-6-82L-4 0H-45Z" fill="#ff5e17"/><path d="M-39-70L-32-76L-35 0H-41ZM-21-80H-17V0H-23Z" fill="#ffdb68"/>
      </g>
      <g id="rh-link" fill="none" stroke="#200e1b" stroke-width="6"><rect x="-14" y="-7" width="28" height="14" rx="7"/><path d="M7 0H27"/><path d="M-12 5H10" stroke="#fe722e" stroke-width="1.4"/></g>
    </defs>
    ${oval(800, 136, 375, 305, 'url(#rh-shine)')}
    <g transform="translate(800 136)"><g class="rh-eclipse">
      ${repeat(40, (i) => `<path transform="rotate(${i * 9})" d="M-4-78L0-${i % 5 ? 97 : 130}L4-78" fill="#ffb844" opacity=".7"/>`)}
      ${oval(0, 0, 103, 103, 'none', 'stroke="#ff9f43" stroke-width="2"')}
      ${oval(0, 0, 75, 75, '#260b20', 'stroke="#ffeb96" stroke-width="5"')}
      <path d="M-50-51Q-58-7-9 0L0-52L9 0Q58-7 50-51Q66 4 13 19L0 61L-13 19Q-66 4-50-51" fill="#d34922"/>
    </g></g>
    ${repeat(13, (i) => use('crag', i * 132, 260, 0.36 + (0.72 * Math.abs(6 - i)) / 6 + (i % 2) * 0.22))}
    ${repeat(2, (side) => `<g transform="translate(${side * 1600} 0) scale(${side ? -1 : 1} 1)">${repeat(22, (i) => `<g transform="translate(${i * 32} ${Math.round(174 - 0.00136 * (32 * i - 336) ** 2)}) rotate(${42 - i * 4.1})">${use('link', 0, 0)}</g>`)}</g>`)}
    ${oval(800, 263, 710, 77, 'url(#rh-shine)')}`;
  }
  // Paired angel caryatids or horned sentries stand in the gallery, not at the playable seats.
  function gallery(hell) {
    const wing = hell
      ? `<path d="M-10 8Q-53 3-71-94Q-135-51-118 44Q-106 1-86 44Q-75 7-57 53Q-39 21-19 52Z" fill="url(#rh-velvet)" stroke="#f27439" stroke-width="2"/>
      <path d="M-11 15Q-68-14-71-94Q-106-37-118 44M-71-80L-86 44M-68-65L-57 53" stroke="url(#rh-rim)" stroke-width="4" fill="none"/>`
      : `<path d="M-9 28C-19-23-65-12-88-97Q-119 3-38 55Z" fill="url(#rh-pearl)" stroke="#e6ad55"/>
       ${repeat(9, (i) => `<path transform="rotate(${-i * 8} -15 20)" d="M-16 21Q-63 28-80-80Q-98-2-16 21" fill="url(#rh-pearl)" stroke="#bf905a" stroke-width="1.3"/>`)}
       <path d="M-17 18Q-67 0-81-58Q-64-23-44-24Q-23-22-17 18Z" fill="url(#rh-metal)"/>`;
    return `<defs>
      <g id="rh-lantern" class="rh-lantern-art">
        ${oval(0, 1, 77, 81, 'url(#rh-shine)')}
        <path d="M0-43L20-9L13 18L0 36L-13 18L-20-9Z" stroke="url(#rh-rim)" stroke-width="4" fill="url(#rh-rim)"/>
        <path d="M0-35L15-8L10 16L0 27L-10 16L-15-8Z" fill="${hell ? '#ff7524' : '#fff2b2'}"/>
        <path d="M0-33L6-8L4 12L0 26L-4 12L-6-8Z" fill="#ffffdf"/><path d="M-21-9H21M-15 17H15M0 34V46" stroke="#91522b" stroke-width="3"/>
        <circle cy="48" r="3.5" fill="#ffce74"/>
      </g>
      <g id="rh-pillar">
        <path d="M-21-365H21L28-39H-28Z" fill="url(#rh-stone)"/>
        ${repeat(6, (i) => `<path d="M${-16 + i * 6.4}-291L${-21 + i * 8.4}-57" stroke="#451b29" stroke-width="2" opacity=".23"/>`)}
        <path d="M-26-310H26V-295H-26ZM-28-68H28V-51H-28ZM-34-52H34V-41H-34Z" fill="url(#rh-metal)"/>
        <path d="M-28-39H28L46-12V0H-46V-12Z" fill="url(#rh-stone)"/>
        <path d="M-46-12H46V0H-46Z" fill="url(#rh-rim)"/>
        <path d="M-22-265L0-186L22-265L0-215Z" fill="url(#rh-metal)"/>
      </g>
      <g id="rh-wing">${wing}</g>
      <g id="rh-statue" class="rh-statue-art">
        ${use('wing', 0, 0)}${use('wing', 0, 0, 1, true)}
        ${
          hell
            ? '<path d="M-13-16Q-39-26-28-65Q-24-37-4-35H4Q24-37 28-65Q39-26 13-16Z" fill="url(#rh-metal)"/>'
            : oval(0, -46, 30, 9, 'none', 'stroke="#fff7b8" stroke-width="5"')
        }
        <path d="M-12-2L-20-19Q0-57 20-19L12-2L27 9L14 43Q15 81 33 102H-33Q-17 78-14 43L-27 9Z" fill="url(#rh-stone)" stroke="url(#rh-rim)" stroke-width="3"/>
        <path d="M-11-21L0-29L11-21L6-9L0-4L-6-9ZM0 9L10 91L0 78L-10 91ZM-27 8L-7 30L0 19L7 30L27 8L17 38H-17Z" fill="url(#rh-metal)"/>
        ${use('lantern', 0, 26, 0.34)}
      </g>
      <g id="rh-gallery-side">
        <path d="M0-9H628V0Q464 10 400 143Q262 18 0 266" fill="url(#rh-velvet)" stroke="url(#rh-metal)" stroke-width="12"/>
        <path d="M12 244Q198 27 398 127Q453 39 573 0M10 213Q183 36 396 113" fill="none" stroke="url(#rh-rim)" stroke-width="4"/>
        ${use('pillar', 540, 266, 0.82)}${use('pillar', 300, 293, 1.05)}${use('pillar', 92, 332, 1.46)}
        ${hell ? '<path fill="url(#rh-metal)" d="M269 44L212 4L249 79L227 67L267 145L300 167L333 145L373 67L351 79L388 4L331 44L300 99Z"/>' : '<circle cx="300" cy="155" r="90" stroke="url(#rh-metal)" stroke-width="4" fill="none"/><circle cx="300" cy="155" r="96" stroke="#fff1b3" stroke-width="2" fill="none"/>'}
        ${use('statue', 300, 176, 0.78)}
        <path d="M0 0H247C232 76 145 146 96 159Q122 222 110 320L0 380Z" fill="url(#rh-velvet)"/>
        <path d="M244-5Q197 124 96 159Q124 224 110 320M205-2Q171 98 87 145L62 152L20 360" fill="none" stroke="url(#rh-rim)" stroke-width="5"/>
        <path d="M164 0Q143 83 63 135Q80 85 84 0M31 335L69 149Q43 216 0 238V364Z" fill="#04091a" opacity=".48"/>
        ${[
          [165, 187, 0.98],
          [436, 132, 0.69],
          [613, 74, 0.44],
        ]
          .map(
            ([x, y, s]) =>
              `<path d="M${x} 0V${y}" stroke="#653a2b" stroke-width="3"/>${use('lantern', x, y, s)}`,
          )
          .join('')}
      </g>
    </defs>
    <path d="M0 290Q800 213 1600 290V390H0Z" fill="url(#rh-rim)"/>
    <path d="M0 301Q800 223 1600 301V390H0Z" fill="url(#rh-stone)"/>
    <path d="M0 246Q800 181 1600 246M0 254Q800 189 1600 254" stroke="url(#rh-rim)" stroke-width="4" fill="none"/>
    ${repeat(35, (i) => `<path d="M${35 + i * 45} ${Math.round(214 + 0.1 * (i - 17) ** 2)}v47" stroke="#9e6032" stroke-width="4"/>`)}
    ${use('gallery-side', 0, 0)}${use('gallery-side', 1600, 0, 1, true)}
    <path d="M538 126Q568 34 674-3H926Q1032 34 1062 126V-14H538Z" fill="url(#rh-stone)" stroke="url(#rh-metal)" stroke-width="10"/>
    <path d="M539 159Q578 39 702 0M1061 159Q1022 39 898 0" fill="none" stroke="url(#rh-metal)" stroke-width="3"/>`;
  }

  // The floor shares a single perspective. Local contact shadows move with each live seat.
  function parquet(hell) {
    const brass = hell ? '#f28c4d' : '#ffe3a3';
    const joint = hell ? '#120919' : '#112538';
    const rays = repeat(19, (i) => {
      const x = (i - 9) * 246;
      return `<path d="M${800 + x * 0.113} 265L${800 + x} 915"/>`;
    });
    const seams = [303, 331, 369, 422, 498, 610, 782]
      .map((y) => `<path d="M0 ${y + 24}Q800 ${y - 24} 1600 ${y + 24}"/>`)
      .join('');
    const reflections = [90, 297, 531, 1035, 1300, 1510]
      .map((x, i) => {
        const w = 54 + (i % 3) * 18;
        return `<g transform="translate(${x} 288) skewX(${(x - 800) / 27})">
        <path d="M${-w / 2} 0H${w / 2}L${w * 1.4} 419H${-w * 1.4}Z" fill="url(#rh-shaft)" opacity=".44"/>
        ${oval(0, 21, w * 1.9, 232, 'url(#rh-shine)', 'opacity=".58"')}
        ${repeat(16, (k) => oval(Math.round(Math.sin(k * 2 + i) * w * 0.45), k * k + 35, 5 + ((k * 31) % 38), 0.8 + (k % 3) * 0.5, brass, `opacity="${0.24 - k * 0.012}"`))}
        </g>`;
      })
      .join('');
    return `<defs><clipPath id="rh-terrace"><path d="M0 343Q800 203 1600 343V900H0Z"/></clipPath></defs>
     <g clip-path="url(#rh-terrace)"><rect y="240" width="1600" height="672" fill="url(#rh-floor)"/>
       ${reflections}
       <g fill="none" stroke="${joint}" stroke-width="3" opacity=".46">${rays}${seams}</g>
       <g transform="translate(0 2)" fill="none" stroke="${brass}" stroke-width="1.1" opacity=".27">${rays}${seams}</g>
       <g fill="none" stroke="${brass}">
         ${[350, 365, 371].map((y, i) => `<path d="M0 ${y}Q800 ${y - 140} 1600 ${y}" stroke-width="${i === 1 ? 5 : 2}" opacity=".6"/>`).join('')}
       </g>
       <path d="M762 283H838L1060 913H540Z" fill="${hell ? '#340d21' : '#112d40'}" opacity=".67"/>
       <g stroke="${brass}" fill="none" opacity=".4"><path d="M762 283L540 913M838 283L1060 913" stroke-width="4"/><path d="M766 283L558 913M834 283L1042 913" stroke-width="1.5"/></g>
       ${oval(800, 560, 692, 188, 'none', `stroke="${brass}" stroke-width="1.8" opacity=".28"`)}
       ${oval(800, 560, 710, 195, 'none', `stroke="${brass}" stroke-width="4" opacity=".23"`)}
       <g transform="translate(800 560) scale(1 .274)" fill="${brass}" opacity=".28">${repeat(48, (i) => `<path transform="rotate(${i * 7.5})" d="M0-694l6-8-6-8-6 8Z"/>`)}</g>
       ${oval(800, 397, 414, 152, 'url(#rh-shine)', 'opacity=".16"')}
       ${oval(800, 850, 1050, 420, 'url(#rh-drop)', 'opacity=".76"')}
     </g>`;
  }
  function seating(hell) {
    return `<defs>
      <g id="rh-chair">
        <path d="M-32-40L-41 0M32-40L41 0M-26-44L-18-8M26-44L18-8" fill="none" stroke="url(#rh-metal)" stroke-width="7"/>
        <path d="M-33-36Q-44-43-38-59L-44-108C-46-151 46-151 44-108L38-59Q43-39 33-36Z" fill="url(#rh-cushion)" stroke="url(#rh-metal)" stroke-width="5"/>
        <path d="M-31-63L-35-109C-35-136 35-136 35-109L31-63M-28-103L28-58M-15-121L31-84M-30-81L-8-61M28-103L-28-58M15-121L-31-84M30-81L8-61" fill="none" stroke="#0b081b" stroke-width="2" opacity=".46"/>
        ${[-23, 0, 23].map((x) => oval(x, x ? -96 : -79, 2.5, 2.5, '#edb25e')).join('')}
        ${oval(0, -55, 43, 12, 'url(#rh-velvet)', 'stroke="url(#rh-rim)" stroke-width="3"')}
      </g>
      <g id="rh-guest">
        <path d="M-18 6L-16-25Q-14-32-6-33L-5-42C-19-56-6-72 6-63Q14-56 6-42V-36Q18-34 20-13L37 0Z" fill="#130f21"/>
        <path d="M9-40Q19-32 20-13L37 0M-11-56Q-9-68 3-64M-9-33L-2-26L-5-17M6-34L2-26L5-18" fill="none" stroke="#ffbe75" stroke-width="2"/>
      </g>
      <g id="rh-booth" class="rh-booth-art">
        ${oval(0, -3, 240, 67, 'url(#rh-drop)')}
        ${use('chair', -74, -46, 0.83)}${use('chair', 46, -51, 0.8)}
        ${use('guest', -74, -98, 1.33)}${use('guest', 46, -98, 1.24, true)}
        <path d="M-78-86L-69-15H69L78-86Z" fill="url(#rh-velvet)" stroke="url(#rh-rim)" stroke-width="5"/>
        ${oval(0, -87, 144, 44, 'url(#rh-rim)')}${oval(0, -98, 144, 42, 'url(#rh-rug)', 'stroke="url(#rh-metal)" stroke-width="7"')}
        <path d="M-55-111L-35-104L-47-96L-67-103ZM-30-99L-12-92L-26-85L-44-92Z" fill="#fff2cb"/>
        <path d="M13-94H35V-100H13ZM38-95H50V-110H38Z" fill="#fb934b"/>
        <path d="M-95-101L-103-125H-87L-93-101V-96H-84H-104H-95Z" fill="#fffbda" opacity=".81"/><path d="M-100-119H-90L-95-108Z" fill="#bf4264"/>
        ${use('chair', -142, 2, 0.91)}${use('chair', 127, 11)}${use('guest', 126, -62, 1.32, true)}${use('chair', -12, 31, 0.82)}
      </g>
      <g id="rh-lampstand" class="rh-lampstand-art">
        ${oval(0, 0, 81, 18, 'url(#rh-drop)')}
        <path d="M-50-7L-29-28L-16-38L-9-174L-33-198H33L9-174L16-38L29-28L50-7V0H-50Z" fill="url(#rh-metal)"/>
        <path d="M-35-193H35V-204H-35ZM-22-153H22V-139H-22ZM-20-60H20V-48H-20ZM-33-29H33V-20H-33Z" fill="url(#rh-rim)"/>
        ${use('lantern', 0, -258, 1.65)}
        ${
          hell
            ? '<path d="M-12-197Q-90-244-44-325Q-53-249-12-221M12-197Q90-244 44-325Q53-249 12-221" fill="url(#rh-metal)"/>'
            : oval(0, -258, 56, 68, 'none', 'stroke="url(#rh-metal)" stroke-width="5"')
        }
      </g>
    </defs>
    <g opacity=".91">
      ${use('booth', 164, 348, 0.56)}${use('booth', 502, 310, 0.43, true)}${use('booth', 1186, 320, 0.49)}${use('booth', 1460, 361, 0.65, true)}
      ${use('booth', 1543, 464, 0.74)}${use('booth', 7, 511, 0.88, true)}
    </g>
    ${use('lampstand', 79, 380, 0.49)}${use('lampstand', 1343, 354, 0.42)}
    ${use('lampstand', 564, 313, 0.33)}${use('lampstand', 1095, 313, 0.33)}`;
  }

  function foreground(hell) {
    return `<defs><g id="rh-rail">
      <path d="M-8 588Q158 809 617 908H-8Z" fill="url(#rh-velvet)"/>
      ${repeat(6, (i) => `<path d="M${i * 54} ${623 + 62 * i - 5 * i * i}v265" stroke="#855439" stroke-width="8"/>`)}
      <path d="M-8 587Q158 808 617 907M-8 609Q158 830 617 929M-8 615Q158 836 617 935" fill="none" stroke="url(#rh-metal)" stroke-width="12"/>
      <path d="M0 807H88L112 909H0Z" fill="url(#rh-stone)"/>
      <path d="M0 802H94V824H0ZM0 867H106V882H0Z" fill="url(#rh-rim)"/>
    </g></defs>
    ${use('booth', 118, 1008, 1.49)}${use('booth', 1504, 1030, 1.46, true)}
    ${use('rail', 0, 0)}${use('rail', 1600, 0, 1, true)}
    ${use('lampstand', 10, 826, 0.93)}${use('lampstand', 1590, 826, 0.93)}
    <g fill="${hell ? '#ff7534' : '#fff9cd'}" class="rh-dust">
      ${repeat(56, (i) => oval(34 + ((i * 547) % 1540), 71 + ((i * i * 29 + 61 * i) % 618), 1 + (i % 3) * 0.58, hell ? 4 : 1.7, 'inherit', `opacity=".${2 + (i % 7)}"`))}
    </g>
    <path d="M0 900V655Q211 900 800 863Q1389 900 1600 655V900Z" fill="#070b1a" opacity=".16"/>
    ${oval(800, 410, 1140, 740, 'url(#rh-shade)')}`;
  }

  // No game RNG, viewport reads, network loads or animation timers on redraw.
  const cache = new Map();
  let serial = 0;
  function scene(hell = false, playing = false) {
    const realm = hell ? 'inferno' : 'heaven';
    if (!cache.has(realm)) {
      cache.set(
        realm,
        `<defs>${materials(hell)}</defs>
        <rect width="1600" height="900" fill="url(#rh-floor)"/>
        <g class="rh-distance"><rect width="1600" height="319" fill="url(#rh-sky)"/>
        ${hell ? inferno() : heaven()}
        ${gallery(hell)}</g>${parquet(hell)}<g class="rh-gallery">${seating(hell)}</g>
        <g fill="url(#rh-shaft)" opacity="${hell ? 0.36 : 0.4}">
          <path d="M950 50H1002L337 738H63Z"/><path d="M936 50H944L0 692V623Z"/>
          <path d="M1050 132H1100L972 705H608Z"/><path d="M1274 90H1324L1510 789H1192Z"/>
        </g><g class="rh-balcony">${foreground(hell)}</g>`,
      );
    }
    // Crossfading halls can coexist; their paint servers must not share fragment IDs.
    const prefix = `rh${++serial}-`;
    const art = cache.get(realm).replace(/(id="|#)rh-/g, `$1${prefix}`);
    return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" class="realm-hall realm-hall--${realm}${playing ? ' realm-hall--playing' : ''}" viewBox="0 0 1600 900" preserveAspectRatio="none"><g class="rh-painted">${art}</g></svg>`;
  }
  (typeof window === 'undefined' ? globalThis : window).RealmHall = { scene };
})();
