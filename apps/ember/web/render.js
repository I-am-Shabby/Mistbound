"use strict";

const drawTower = (() => {
  const width = 960;
  const height = 480;
  const floor = 420;
  const edge = "#101925";
  const palettes = [
    { sky: "#294a59", haze: "#856976", glow: "#ffd5a5", stone: "#2d434a", trim: "#718485", floor: "#293642" },
    { sky: "#274748", haze: "#677569", glow: "#f1bb79", stone: "#2a433f", trim: "#677d72", floor: "#293c3a" },
    { sky: "#343f63", haze: "#767095", glow: "#f7bfaf", stone: "#333e58", trim: "#73798e", floor: "#2c3247" },
    { sky: "#4b3b4d", haze: "#986b7a", glow: "#edab88", stone: "#443441", trim: "#80646f", floor: "#38323e" },
    { sky: "#4d323a", haze: "#a4685d", glow: "#ffbc7c", stone: "#493338", trim: "#956d63", floor: "#423039" },
  ];
  const windowsByRoom = [
    [[44, 47, 131, 322], [217, 64, 125, 298], [411, 30, 135, 332], [615, 51, 134, 318], [795, 61, 129, 301]],
    [[53, 59, 125, 270], [252, 24, 121, 286], [612, 28, 128, 282], [817, 53, 96, 290]],
    [[38, 63, 158, 279], [316, 26, 129, 304], [518, 37, 129, 292], [757, 53, 158, 278]],
    [[81, 45, 119, 285], [269, 76, 91, 247], [606, 76, 91, 247], [762, 45, 119, 285]],
    [[51, 43, 150, 292], [383, 11, 192, 307], [759, 43, 150, 292]],
  ];
  const backdrops = new Map();

  function rectangle(ctx, fill, x, y, w, h) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }

  function polygon(ctx, fill, points) {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function line(ctx, color, thickness, points) {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.stroke();
  }

  function ring(ctx, color, thickness, x, y, radius, start = 0, end = Math.PI * 2) {
    ctx.beginPath();
    ctx.arc(x, y, radius, start, end);
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.stroke();
  }

  function glow(ctx, x, y, radius, color) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color);
    light.addColorStop(1, "#ffae6400");
    rectangle(ctx, light, x - radius, y - radius, radius * 2, radius * 2);
  }

  function arch(ctx, x, top, w, h) {
    ctx.beginPath();
    ctx.moveTo(x, top + h);
    ctx.lineTo(x, top + w * 0.53);
    ctx.quadraticCurveTo(x, top + w * 0.23, x + w * 0.5, top);
    ctx.quadraticCurveTo(x + w, top + w * 0.23, x + w, top + w * 0.53);
    ctx.lineTo(x + w, top + h);
    ctx.closePath();
  }

  function makeBackdrop(room) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    const palette = palettes[room];
    paintStonework(ctx, room, palette);
    for (const window of windowsByRoom[room]) paintWindow(ctx, window, room, palette);
    paintVault(ctx, room, palette);
    machinery(ctx, room, palette);
    if (room === 0 || room === 2) {
      clock(ctx, room === 0 ? 479 : 468, room === 0 ? 160 : 168, room === 0 ? 111 : 88, palette);
    }
    if (room === 1) workshop(ctx, palette);
    if (room === 3) furnaceGate(ctx, palette);
    if (room === 4) coreFurnace(ctx, palette);
    const dim = ctx.createLinearGradient(0, 0, 0, floor);
    dim.addColorStop(0.0, "#0b111a2d");
    dim.addColorStop(0.49, "#10151e06");
    dim.addColorStop(0.73, "#10151e35");
    dim.addColorStop(1.0, "#0b1116c9");
    rectangle(ctx, dim, 0, 0, width, floor);
    const vignette = ctx.createRadialGradient(493, 212, 222, 493, 212, 580);
    vignette.addColorStop(0, "#0a111700");
    vignette.addColorStop(1, "#080e16bd");
    rectangle(ctx, vignette, 0, 0, width, floor);
    const sconces = [[195, 379, 575, 776], [197, 521, 768], [234, 691], [228, 466, 729], [247, 711]];
    for (const x of sconces[room]) lantern(ctx, x, 331, palette);
    struts(ctx, palette);
    return canvas;
  }

  function paintStonework(ctx, room, palette) {
    rectangle(ctx, "#101a24", 0, 0, width, height);
    const tiles = [palette.stone, "#22313d", "#283642", "#202c35"];
    for (let row = 0; row < 15; row++) {
      const y = row * 31 - 7;
      for (let col = -1; col < 15; col++) {
        const x = col * 77 + row % 2 * 38;
        const pattern = (row * 11 + (col + 1) * 13 + room) % 4;
        rectangle(ctx, tiles[pattern], x + 1, y, 74, 28);
        rectangle(ctx, "#e5bfaa18", x + 2, y + 1, 71, 1);
        rectangle(ctx, "#050e1860", x + 2, y + 26, 70, 2);
        if ((row + col * 3) % 4 === 1) {
          line(ctx, "#081c255e", 1, [x + 22, y + 13, x + 33, y + 13, x + 38, y + 18, x + 51, y + 18]);
        }
      }
    }
    for (const y of [37, 286, 388]) {
      rectangle(ctx, "#13202a", 0, y, width, 7);
      rectangle(ctx, "#c9ab9f16", 0, y + 1, width, 2);
    }
  }

  function paintWindow(ctx, [x, top, w, h], room, palette) {
    ctx.save();
    arch(ctx, x, top, w, h);
    ctx.strokeStyle = "#101823";
    ctx.lineWidth = 21;
    ctx.stroke();
    ctx.strokeStyle = palette.trim;
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = "#172632";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.clip();
    const sky = ctx.createLinearGradient(0, 18, 0, floor - 73);
    sky.addColorStop(0, "#111e36");
    sky.addColorStop(0.45, palette.sky);
    sky.addColorStop(0.79, palette.haze);
    sky.addColorStop(1, "#aaa282");
    rectangle(ctx, sky, x, top, w, h);

    const moonX = room === 3 ? 652 : 691;
    const moonY = 111 + room * 8;
    if (moonX + 142 > x && moonX - 142 < x + w) {
      glow(ctx, moonX, moonY, 142, "#e6b39e5c");
      ctx.beginPath();
      ctx.arc(moonX, moonY, 23, 0, Math.PI * 2);
      ctx.fillStyle = palette.glow;
      ctx.fill();
      rectangle(ctx, "#ddae9580", moonX - 21, moonY - 7, 17, 2);
      rectangle(ctx, "#b98b8280", moonX + 2, moonY + 7, 17, 3);
    }
    for (let i = 0; i < 8; i++) {
      const y = 132 + (i * 37 + room * 17) % 120;
      const start = (i * 211 + 73 * room) % 740;
      rectangle(ctx, "#b8a0b345", start, y, 180 + i * 17, 2);
      rectangle(ctx, "#c8acac25", start + 32, y + 3, 106 + i * 12, 3);
    }
    const mountains = [0, 273, 47, 259, 87, 260, 146, 221, 188, 251, 233, 240, 287, 273, 439, 259, 541, 217, 580, 245,
      625, 239, 655, 265, 773, 237, 837, 236, 901, 212, 960, 243, 960, 421, 0, 421];
    polygon(ctx, "#293748a2", mountains);
    for (let i = 0; i < 24; i++) {
      const bx = i * 43 - 27;
      if (bx > x + w || bx + 48 < x) continue;
      const by = 257 + ((i * 19 + room * 13) % 52);
      silhouette(ctx, bx, by, 32 + i % 3 * 3, 0);
    }
    for (let i = 0; i < 15; i++) {
      const bx = i * 72 - 20 + room * 13;
      if (bx > x + w || bx + 62 < x) continue;
      const by = 294 + ((i * 23 + room * 7) % 22);
      silhouette(ctx, bx, by, 47 + i % 3 * 5, 1);
    }
    const midpoint = x + w * 0.5;
    const shoulder = top + w * 0.57;
    line(ctx, "#15212f", 6, [midpoint, top + 18, midpoint, top + h]);
    line(ctx, "#2b3945", 1, [midpoint - 3, top + 29, midpoint - 3, top + h]);
    line(ctx, "#172633", 4, [x - 1, shoulder - 18, midpoint, shoulder + 15, x + w + 1, shoulder - 18]);
    for (const bar of [0.48, 0.73]) {
      const y = top + h * bar;
      line(ctx, "#182532", 5, [x, y, x + w, y]);
      line(ctx, "#809d941e", 1, [x, y - 2, x + w, y - 2]);
    }
    ctx.restore();
    const tip = top + 7;
    polygon(ctx, "#151d28", [midpoint - 10, tip + 7, midpoint - 8, tip - 8, midpoint + 8, tip - 8,
      midpoint + 10, tip + 7, midpoint, tip + 13]);
    polygon(ctx, palette.trim, [midpoint - 6, tip + 5, midpoint - 5, tip - 5, midpoint + 5, tip - 5,
      midpoint + 6, tip + 5, midpoint, tip + 9]);
    rectangle(ctx, "#131d27", x - 13, top + h - 2, w + 26, 12);
    rectangle(ctx, palette.trim, x - 10, top + h - 2, w + 20, 2);
  }

  function silhouette(ctx, x, y, w, near) {
    const color = near ? "#172633" : "#374459";
    const mid = x + w / 2;
    rectangle(ctx, color, x, y, w, 134);
    polygon(ctx, color, [x - 3, y + 4, x + 3, y - 5, mid, y - (near ? 29 : 17),
      x + w - 3, y - 5, x + w + 3, y + 4]);
    if (near) {
      line(ctx, "#213447", 1, [x + 3, y + 9, x + 3, y + 54]);
      rectangle(ctx, "#ba947160", mid - 1, y + 12, 3, 6);
      rectangle(ctx, "#cf9b6358", mid + 10, y + 22, 3, 5);
      line(ctx, color, 2, [mid, y - 38, mid, y - 20]);
    } else {
      rectangle(ctx, "#baa0824c", x + 5, y + 8, 2, 4);
    }
  }

  function paintVault(ctx, room, palette) {
    const pillars = [[14, 196, 381, 575, 775, 943], [15, 215, 486, 773, 945],
      [14, 232, 482, 692, 944], [14, 228, 468, 729, 945], [14, 251, 708, 946]];
    const columns = pillars[room];
    for (let i = 0; i < columns.length; i++) {
      const x = columns[i];
      const weight = i === 0 || i === columns.length - 1 ? 28 : 24;
      rectangle(ctx, "#0f1822", x - weight / 2 - 5, 0, weight + 12, floor);
      rectangle(ctx, palette.stone, x - weight / 2, 0, weight, floor);
      rectangle(ctx, "#ced8c52a", x - weight / 2 + 2, 0, 2, floor);
      rectangle(ctx, "#14212a", x + weight / 2 - 5, 0, 5, floor);
      for (const y of [31, 86, 291, 370]) {
        rectangle(ctx, "#0c1922", x - 17, y + 3, 34, 9);
        rectangle(ctx, palette.trim, x - 17, y, 34, 3);
        rectangle(ctx, "#adaab04d", x - 16, y, 28, 1);
      }
      if (i < columns.length - 1) {
        const right = columns[i + 1];
        const mid = (x + right) / 2;
        const vault = [x, 99, x + 30, 70, x + 66, 43, mid, 28, right - 66, 43, right - 30, 70, right, 99];
        line(ctx, "#111b26", 13, vault);
        line(ctx, palette.stone, 6, vault);
        for (const point of [[x + 30, 70], [mid, 28], [right - 30, 70]]) {
          rectangle(ctx, palette.trim, point[0] - 2, point[1] - 3, 4, 3);
        }
      }
    }
    rectangle(ctx, "#0e1720", 0, 0, width, 14);
    rectangle(ctx, "#756a61", 0, 14, width, 2);
    rectangle(ctx, "#172630", 0, 16, width, 7);
    for (let x = 9; x < width; x += 29) rectangle(ctx, "#776d6759", x, 19, 10, 2);
  }

  function coreFurnace(ctx, palette) {
    const x = 480;
    const y = 165;
    glow(ctx, x, y, 186, "#e17d534c");
    for (const side of [-1, 1]) {
      line(ctx, "#151e28", 32, [x + side * 86, y + 8, x + side * 127, y + 8, x + side * 154, y + 35,
        x + side * 154, y + 130]);
      line(ctx, "#6b4b49", 16, [x + side * 86, y + 8, x + side * 127, y + 8, x + side * 154, y + 35,
        x + side * 154, y + 130]);
      rectangle(ctx, "#1b242c", x + side * 154 - 20, y + 99, 40, 10);
      rectangle(ctx, "#a2725e", x + side * 154 - 20, y + 99, 40, 2);
    }
    const housing = [x - 108, y - 46, x - 58, y - 91, x + 58, y - 91, x + 108, y - 46,
      x + 108, y + 60, x + 55, y + 101, x - 55, y + 101, x - 108, y + 60];
    polygon(ctx, "#161d28", housing);
    ring(ctx, "#9f6e57", 8, x, y, 83);
    ring(ctx, "#483a41", 15, x, y, 74);
    ring(ctx, "#d28b62", 2, x, y, 62);
    glow(ctx, x, y, 58, "#ff9e59ad");
    for (let i = -3; i <= 3; i++) {
      const h = 85 - Math.abs(i) * 7;
      const slot = x + i * 13;
      rectangle(ctx, "#271f28", slot - 6, y - h / 2, 11, h);
      rectangle(ctx, palette.glow, slot - 3, y - h / 2 + 5, 3, h - 10);
      rectangle(ctx, "#fa885c", slot, y - h / 2 + 9, 2, h - 18);
    }
    for (const [dx, dy] of [[-83, -55], [0, -89], [83, -55], [83, 55], [0, 89], [-83, 55]]) {
      ring(ctx, "#c99b78", 2, x + dx, y + dy, 4);
    }
  }

  function workshop(ctx, palette) {
    const x = 482;
    const y = 178;
    for (const side of [-1, 1]) {
      const pipe = [x + side * 76, y + 13, x + side * 94, y + 13, x + side * 103, y + 25, x + side * 103, y + 96];
      line(ctx, "#13232a", 13, pipe);
      line(ctx, "#697871", 4, pipe);
      rectangle(ctx, "#14242b", x + side * 103 - 9, y + 77, 18, 7);
    }
    rectangle(ctx, "#101a24", x - 87, y - 40, 174, 119);
    rectangle(ctx, "#465a54", x - 82, y - 36, 162, 108);
    rectangle(ctx, "#182b32", x - 75, y - 29, 148, 94);
    for (const offset of [-46, 0, 46]) {
      ring(ctx, "#09151d", 8, x + offset, y - 1, 15);
      ring(ctx, palette.trim, 2, x + offset, y - 1, 15);
      ring(ctx, "#d2a77a", 2, x + offset, y - 1, 11, Math.PI, Math.PI * 2);
      line(ctx, "#ffcfa1", 2, [x + offset, y + 3, x + offset + 6, y - 8]);
      rectangle(ctx, "#435b57", x + offset - 12, y + 22, 24, 26);
      rectangle(ctx, "#0e1b24", x + offset - 10, y + 25, 20, 20);
      polygon(ctx, "#96877a", [x + offset - 5, y + 39, x + offset - 4, y + 33,
        x + offset + 3, y + 28, x + offset + 5, y + 34, x + offset + 1, y + 39]);
    }
    rectangle(ctx, "#102129", x - 82, y + 57, 162, 18);
    rectangle(ctx, "#988372", x - 75, y + 57, 148, 2);
  }

  function furnaceGate(ctx, palette) {
    ctx.save();
    arch(ctx, 378, 113, 200, 255);
    ctx.fillStyle = "#171c27";
    ctx.strokeStyle = "#101820";
    ctx.lineWidth = 22;
    ctx.stroke();
    ctx.fill();
    ctx.strokeStyle = "#705258";
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.clip();
    glow(ctx, 477, 313, 139, "#bb644659");
    for (let i = -3; i <= 3; i++) {
      const x = 478 + i * 24;
      line(ctx, "#50383d", 7, [x, 116, x, 368]);
      line(ctx, "#a0715d", 1, [x - 3, 116, x - 3, 368]);
    }
    for (const y of [236, 283, 322]) {
      rectangle(ctx, "#22222b", 373, y, 211, 10);
      rectangle(ctx, palette.trim, 373, y, 211, 2);
      for (let x = 406; x <= 550; x += 24) rectangle(ctx, "#d1a284", x - 2, y + 4, 3, 3);
    }
    ctx.restore();
    const latch = [454, 249, 477, 230, 501, 249, 477, 270];
    polygon(ctx, "#896951", latch);
    polygon(ctx, "#261f27", [459, 249, 477, 236, 495, 249, 477, 264]);
    rectangle(ctx, palette.glow, 476, 246, 3, 7);
  }

  function machinery(ctx, room, palette) {
    if (room === 0) return;
    const centers = room === 1 ? [[147, 212, 46]] :
      room === 2 ? [[273, 163, 61], [345, 228, 39], [710, 249, 48]] :
      room === 3 ? [[170, 282, 55], [742, 261, 39]] :
      [[184, 272, 76], [765, 260, 83]];
    for (const [x, y, r] of centers) {
      line(ctx, "#17222d", 11, [x - 5, y - r, x - 5, 0]);
      line(ctx, palette.stone, 3, [x - 7, y - r, x - 7, 0]);
      for (let link = y - r - 13; link > 0; link -= 17) {
        ring(ctx, palette.trim, 2, x - 5, link, 4);
      }
      ctx.save();
      ctx.translate(x, y);
      for (let spoke = 0; spoke < 12; spoke++) {
        ctx.rotate(Math.PI / 6);
        rectangle(ctx, "#17222e", r - 4, -7, 12, 14);
        rectangle(ctx, palette.stone, r + 2, -7, 5, 14);
        if (spoke % 2 === 0) line(ctx, "#4c4248", 7, [9, 0, r, 0]);
      }
      ring(ctx, "#17222d", 14, 0, 0, r);
      ring(ctx, palette.trim, 2, 0, 0, r - 3);
      ring(ctx, "#343842", 6, 0, 0, 14);
      if (room >= 3) glow(ctx, 0, 0, r * 1.4, room === 4 ? "#f39e6377" : "#f39e633c");
      ctx.restore();
    }
  }

  function clock(ctx, x, y, radius, palette) {
    ctx.save();
    ctx.translate(x, y);
    for (let cog = 0; cog < 24; cog++) {
      ctx.rotate(Math.PI / 12);
      rectangle(ctx, "#1b2631", radius - 3, -10, 17, 20);
      rectangle(ctx, "#6f635e", radius + 8, -10, 4, 20);
    }
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = "#192531e5";
    ctx.fill();
    ring(ctx, "#18212a", 17, 0, 0, radius);
    ring(ctx, "#83706b", 3, 0, 0, radius - 4);
    ring(ctx, "#514f59", 2, 0, 0, radius - 16);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      rectangle(ctx, i % 3 ? "#8f7569" : palette.glow, -1, 23 - radius, i % 3 ? 2 : 4, i % 3 ? 8 : 12);
    }
    line(ctx, "#7c6c64", 5, [-4, 9, 2, -4, 45, -29]);
    line(ctx, "#af8a70", 4, [-7, 4, 2, -4, -23, -66]);
    ring(ctx, palette.trim, 4, 0, 0, 7);
    ctx.restore();
  }

  function lantern(ctx, x, y, palette) {
    glow(ctx, x, y, 74, "#ff94554c");
    rectangle(ctx, "#111922", x - 9, y - 12, 18, 26);
    rectangle(ctx, palette.trim, x - 9, y - 7, 18, 17);
    rectangle(ctx, "#ba7354", x - 5, y - 6, 10, 14);
    rectangle(ctx, palette.glow, x - 3, y - 5, 6, 12);
    rectangle(ctx, "#222634", x, y - 9, 2, 22);
  }

  function struts(ctx, palette) {
    rectangle(ctx, "#101923", 0, floor - 4, width, 64);
    rectangle(ctx, "#c9865a", 0, floor, width, 2);
    rectangle(ctx, "#836c63", 0, floor + 2, width, 4);
    rectangle(ctx, palette.floor, 0, floor + 6, width, 28);
    for (let x = 0; x < width; x += 76) {
      polygon(ctx, "#19232e", [x, floor + 8, x + 7, floor + 8, x + 26, floor + 32, x + 20, floor + 32]);
      rectangle(ctx, "#121c28", x, floor + 36, 75, 2);
      rectangle(ctx, "#a27c60", x + 40, floor + 13, 3, 3);
      rectangle(ctx, "#4c4749", x + 43, floor + 15, 3, 2);
    }
    line(ctx, "#41414a", 3, [0, 474, width, 474]);
  }

  function drawPlatforms(ctx, platforms) {
    for (const { x, y, w, h } of platforms) {
      rectangle(ctx, "#141e2a", x - 1, y, w + 2, h + 3);
      rectangle(ctx, "#373e49", x, y + 2, w, Math.max(h, 9));
      rectangle(ctx, "#ce956f", x, y, w, 2);
      for (let i = x + 9; i < x + w - 5; i += 25) {
        rectangle(ctx, "#79726b", i, y + 5, 3, 3);
      }
    }
  }

  function drawDoor(ctx, open, room, t) {
    if (room === 4) return;
    const color = open ? "#a6dbbd" : "#916e64";
    ctx.save();
    arch(ctx, 889, 316, 61, 104);
    ctx.fillStyle = open ? "#193d3d" : "#131d27";
    ctx.fill();
    ctx.strokeStyle = "#121b26";
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    if (open) {
      glow(ctx, 919, 374, 72, "#9edcba42");
      const dx = Math.sin(t * 5) * 3;
      line(ctx, color, 3, [911 + dx, 359, 927 + dx, 370, 911 + dx, 381]);
    } else {
      for (let x = 899; x <= 940; x += 11) rectangle(ctx, "#463d45", x, 352, 3, 67);
      line(ctx, color, 3, [914, 367, 925, 378, 914, 389, 903, 378, 914, 367]);
    }
  }

  function shadow(ctx, x, y, size) {
    ctx.beginPath();
    ctx.ellipse(x, y - 1, size * 0.5, size * 0.105, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#080c145e";
    ctx.fill();
  }

  function enemyWarning(ctx, actor, t, still) {
    const windup = ["windup", "telegraph", "warning", "prep", "tell", "aim"].includes(actor.mode);
    if (!windup) return;
    const y = actor.y - (actor.kind === "boss" ? 100 : 61);
    const f = still ? 1 : Math.sin(t * 26) * 0.14 + 0.86;
    ctx.save();
    ctx.globalAlpha = f;
    glow(ctx, actor.x, y, 25, "#ffb36888");
    polygon(ctx, "#ffb368", [actor.x, y - 10, actor.x + 8, y, actor.x, y + 8, actor.x - 8, y]);
    rectangle(ctx, "#443040", actor.x - 1, y - 5, 3, 6);
    rectangle(ctx, "#443040", actor.x - 1, y + 3, 3, 2);
    ctx.restore();
  }

  function drawEnemy(ctx, enemy, t, still) {
    const mode = enemy.mode;
    const type = enemy.kind;
    const attack = ["active", "attack", "strike", "sweep", "charge", "lunge"].includes(mode);
    const hit = Math.min(1, (enemy.flash || 0) / 0.12);
    const guarded = Math.min(1, (enemy.guardFlash || 0) / 0.16);
    const light = hit ? "#ffebda" : "#f6a57d";
    if (type !== "flyer") shadow(ctx, enemy.x, enemy.y, type === "boss" ? 89 : 40);
    ctx.save();
    ctx.translate(Math.round(enemy.x), Math.round(enemy.y));
    if (hit > 0) {
      if (!still) {
        const recoil = Math.sign(enemy.impulse || -enemy.face);
        ctx.rotate(recoil * hit * (type === "boss" ? 0.06 : 0.17));
        ctx.scale(1 + hit * 0.05, 1 - hit * 0.06);
      }
      ctx.shadowColor = type === "boss" ? "#ffe4c2" : "#ffd0a1";
      ctx.shadowBlur = (still ? 2 : 8) * hit;
      ctx.filter = `brightness(${1 + hit * (still ? 0.22 : 0.60)})`;
    }
    ctx.scale(enemy.face < 0 ? -1 : 1, 1);
    if (type === "boss") {
      bossArt(ctx, enemy, light, attack);
    } else if (type === "flyer") {
      const flap = Math.sin(t * (attack ? 23 : 12)) * 7;
      polygon(ctx, edge, [-10, -26, -30, -30 - flap, -22, -6, -8, -11, 0, -3, 19, -15, 31, -31 - flap, 10, -28]);
      polygon(ctx, "#586c90", [-10, -24, -27, -27 - flap, -21, -9, -6, -14, 8, -12, 27, -26 - flap, 11, -24]);
      polygon(ctx, "#34465e", [-14, -20, -6, -33, 9, -33, 17, -19, 11, -9, -7, -9]);
      rectangle(ctx, light, 3, -24, 9, 3);
      line(ctx, "#e5a68b", 2, [0, -10, 8, -3, 14, -6]);
    } else {
      const shield = type === "shield";
      const stride = Math.sin(t * 18) * (mode === "patrol" || mode === "approach" ? 3 : 0.8);
      rectangle(ctx, edge, -13 - stride, -13, 10, 13);
      rectangle(ctx, edge, 5 + stride, -13, 10, 13);
      rectangle(ctx, "#827480", -13 - stride, -7, 10, 3);
      rectangle(ctx, "#827480", 5 + stride, -7, 10, 3);
      polygon(ctx, edge, [-14, -38, 3, -41, 15, -35, 14, -9, -13, -8, -19, -23]);
      polygon(ctx, shield ? "#777165" : "#6f5063", [-12, -34, 3, -38, 11, -32, 11, -13, -11, -12, -15, -25]);
      line(ctx, "#a08782", 2, [-11, -33, 0, -26, 10, -33]);
      polygon(ctx, edge, [-11, -46, -3, -51, 9, -50, 14, -43, 10, -34, -9, -34]);
      rectangle(ctx, "#91858a", -6, -47, 14, 10);
      rectangle(ctx, light, 1, -43, 11, 2);
      if (shield) {
        polygon(ctx, edge, [10, -36, 30, -40, 38, -28, 35, -12, 23, -4, 10, -10]);
        polygon(ctx, "#aa886c", [13, -34, 29, -37, 35, -28, 32, -13, 23, -8, 13, -12]);
        polygon(ctx, "#5d5563", [17, -29, 28, -32, 30, -19, 23, -12, 17, -15]);
        line(ctx, "#f4ba8b", 2, [16, -33, 27, -35, 34, -27]);
        rectangle(ctx, "#d0ad80", 22, -26, 4, 5);
        if (guarded > 0) {
          ctx.save();
          ctx.globalAlpha = guarded;
          line(ctx, "#bcf2ff", 3, [12, -35, 29, -38, 36, -28, 33, -12, 23, -7]);
          ctx.restore();
        }
      } else {
        const blade = attack ? [7, -24, 25, -22, 51, -34] : [7, -26, 20, -18, 32, -8];
        line(ctx, "#c9a69e", 4, blade);
        if (attack) ring(ctx, "#f5a280", 4, 17, -26, 35, -1.08, 0.74);
      }
    }
    ctx.restore();
    enemyWarning(ctx, enemy, t, still);
    if (enemy.hp < enemy.maxHp && type !== "boss") {
      const y = enemy.y - (type === "flyer" ? 42 : 57);
      rectangle(ctx, "#141a25", enemy.x - 14, y, 28, 4);
      rectangle(ctx, "#e39679", enemy.x - 13, y + 1, 26 * Math.max(0, enemy.hp / enemy.maxHp), 2);
    }
  }

  function bossArt(ctx, actor, light, attack) {
    const phase = actor.hp * 2 <= actor.maxHp;
    const resting = ["recover", "recovery"].includes(actor.mode);
    const torso = resting ? 10 : 0;
    const armor = phase ? "#ba6d56" : "#987665";
    glow(ctx, 0, -53 + torso, 48, phase ? "#ff895f55" : "#ffb26e38");
    polygon(ctx, edge, [-37, -28, -10, -31, -7, -3, -41, -3, -41, -12]);
    polygon(ctx, edge, [11, -31, 34, -29, 43, -10, 41, -3, 8, -3]);
    rectangle(ctx, armor, -36, -20, 25, 10);
    rectangle(ctx, armor, 13, -20, 25, 10);
    ctx.translate(0, torso);
    polygon(ctx, edge, [-48, -62, -31, -74, -20, -71, -12, -89, 14, -90, 24, -72, 36, -76, 49, -61, 44, -37, 27, -34, 21, -20, -27, -20, -37, -36, -51, -43]);
    polygon(ctx, armor, [-45, -62, -30, -70, -23, -63, -13, -81, 12, -83, 23, -62, 36, -71, 44, -61, 42, -44, 25, -40, 18, -29, -24, -29, -33, -40, -45, -47]);
    polygon(ctx, "#62505c", [-27, -64, -14, -71, 17, -71, 28, -59, 20, -34, -23, -34]);
    polygon(ctx, "#d1a085", [-14, -82, -8, -86, 9, -86, 16, -76, 10, -65, -13, -65]);
    rectangle(ctx, edge, -9, -78, 21, 7);
    rectangle(ctx, light, -2, -76, 13, 3);
    ring(ctx, "#222634", 6, 0, -49, 13);
    ring(ctx, armor, 3, 0, -49, 13);
    glow(ctx, 0, -49, 28, phase ? "#ffa057b0" : "#ffc48e88");
    polygon(ctx, light, [0, -58, 8, -49, 0, -41, -8, -49]);
    ctx.save();
    ctx.translate(37, -49);
    ctx.rotate(attack ? 0.92 : -0.37);
    line(ctx, "#211d28", 9, [0, -32, 0, 26]);
    line(ctx, "#91807a", 3, [0, -32, 0, 26]);
    polygon(ctx, edge, [-19, -46, 19, -46, 24, -33, 18, -22, -19, -22, -24, -34]);
    rectangle(ctx, armor, -18, -42, 36, 16);
    rectangle(ctx, light, 12, -41, 4, 14);
    ctx.restore();
  }

  function drawHazards(ctx, state) {
    const t = state.reduceMotion ? 0 : state.t || 0;
    if (state.marker) {
      const { x, y = floor, radius = 79 } = state.marker;
      const fy = y >= floor - 26 ? y : floor;
      rectangle(ctx, "#fa725e35", x - radius, fy - 96, radius * 2, 95);
      line(ctx, "#ff9576", 3, [x - radius, fy - 20, x - radius, fy - 3, x + radius, fy - 3, x + radius, fy - 20]);
      for (let i = -2; i < 3; i++) {
        const mx = x + i * 22;
        const yy = fy - 33 - (1 + Math.sin(t * 15)) * 5;
        line(ctx, "#ffad8f", 2, [mx - 7, yy - 4, mx, yy + 4, mx + 7, yy - 4]);
      }
    }
    if (state.wave) {
      const { x, y = floor, dir = 1 } = state.wave;
      polygon(ctx, "#ff835d66", [x - 28 * dir, y - 3, x, y - 29, x + 19 * dir, y - 3]);
      line(ctx, "#ffd093", 3, [x - 25 * dir, y - 3, x - 2 * dir, y - 23, x + 12 * dir, y - 12]);
    }
  }

  function drawEffects(ctx, state) {
    if (!Array.isArray(state.fx)) return;
    for (const fx of state.fx) {
      const { x, y } = fx;
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      const age = fx.age ?? fx.t ?? 0;
      const duration = fx.duration ?? 0.23;
      const progress = Math.max(0, Math.min(1, age / Math.max(duration, 0.01)));
      const style = fx.kind || fx.type;
      const blocked = style === "block";
      const large = ["finisher", "dive", "charge", "slam"].includes(style);
      const strength = Math.max(0, Math.min(1, fx.strength ?? (large ? 0.9 : 0.58)));
      const direction = (fx.dir ?? 1) < 0 ? -1 : 1;
      const color = blocked ? "#9ed8ec" : style === "hurt" ? "#f39b84" : "#ffbc70";
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(direction, 1);
      if (progress < 0.38) {
        const core = (large ? 18 : 12) * (1 - progress * 1.35);
        ctx.globalAlpha = (1 - progress / 0.38) * (state.reduceMotion ? 0.6 : 1);
        if (blocked) {
          polygon(ctx, "#d9f7ff", [-2, -core, core * 0.78, -1, 0, core, -core * 0.53, 0]);
        } else {
          polygon(ctx, color, [-core * 1.48, 3, -3, -4, 2, -core, 6, -4, core * 1.75, -5,
            8, 2, 1, core * 0.87, -4, 6]);
          polygon(ctx, "#fff2d8", [-core * 0.75, 2, 0, -2, 3, -core * 0.62, 5, -2,
            core, -3, 5, 1, 1, core * 0.45]);
        }
      }
      const travel = state.reduceMotion ? 0.42 : 1 - (1 - progress) ** 2;
      const rays = state.reduceMotion ? 4 : large ? 13 : blocked ? 6 : 9;
      for (let i = 0; i < rays; i++) {
        const fan = (i / Math.max(1, rays - 1)) * 2 - 1;
        const angle = blocked ? 2 + i * 1.2 : fan * 1.55 - 0.31;
        const distance = 6 + travel * (10 + (i * 17) % 24 + strength * 24);
        const dx = Math.cos(angle) * distance;
        const dy = Math.sin(angle) * distance + progress * progress * 8;
        const tail = (i % 3 + 3 + strength * 5) * (1 - progress * 0.6);
        ctx.globalAlpha = (1 - progress) ** 1.45;
        line(ctx, i % 3 ? color : "#fbe1b7", i % 3 ? 2 : 1,
          [dx, dy, dx - Math.cos(angle) * tail, dy - Math.sin(angle) * tail]);
        if (!state.reduceMotion && i % 4 === 0) rectangle(ctx, color, dx + 5, dy + 3, 2, 2);
      }
      if (large || blocked) {
        ctx.globalAlpha = (1 - progress) * (blocked ? 0.8 : 0.47);
        const radius = 8 + travel * (blocked ? 12 : 28);
        ring(ctx, color, 2, 0, 0, radius, blocked ? 2.1 : -1.1, blocked ? 4.2 : 1.05);
      }
      ctx.restore();
    }
  }

  return function drawTowerFrame(ctx, state) {
    const room = Math.max(0, Math.min(state.room || 0, palettes.length - 1));
    if (!backdrops.has(room)) backdrops.set(room, makeBackdrop(room));
    const t = state.t || 0;
    const still = state.reduceMotion;
    let force = 0;
    if (!still && Array.isArray(state.fx)) {
      for (const effect of state.fx) {
        const style = effect.kind || effect.type;
        const large = ["finisher", "dive", "charge", "slam"].includes(style);
        if (!large && style !== "hit") continue;
        const amount = large ? 3.6 : 1.5;
        const strength = effect.strength ?? (large ? 0.9 : 0.6);
        const decay = Math.max(0, 1 - (effect.age ?? effect.t ?? 0) * 8.5) ** 2;
        force = Math.max(force, decay * amount * strength);
      }
    }
    ctx.save();
    if (force > 0) {
      rectangle(ctx, palettes[room].stone, 0, 0, width, height);
      ctx.translate(Math.sin(t * 111) * force, Math.cos(t * 135) * force);
    }
    ctx.drawImage(backdrops.get(room), 0, 0);
    const drift = still ? 0 : t;
    for (let i = 0; i < 29; i++) {
      const x = ((i * 107 + drift * (4 + i % 7)) % width + width) % width;
      const y = (((i * 61 - drift * (5 + i % 4)) % 390) + 390) % 390 + 10;
      rectangle(ctx, i % 4 === 0 ? "#f2b18b83" : "#c2ac8b40", x, y, i % 3 === 0 ? 2 : 1, 1);
    }
    drawDoor(ctx, state.doorOpen, room, still ? 0 : t);
    drawPlatforms(ctx, state.platforms || []);
    drawHazards(ctx, state);
    for (const enemy of state.enemies || []) {
      if (enemy.hp > 0) drawEnemy(ctx, enemy, t, still);
    }
    if (state.player) drawTowerPlayer(ctx, state.player, still);
    drawEffects(ctx, state);
    ctx.restore();
  };
})();
