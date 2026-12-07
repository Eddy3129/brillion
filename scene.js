// MauStudy road scene: a pixel-art side-scroller on a fixed canvas behind the UI.
// Score = distance. The vehicle stays on the road; right answers fire a boost that
// throws the world past, km posts tick by, the scenery changes zone, and the ride upgrades.
const Scene = (() => {
  const cv = document.getElementById('sky'), cx = cv.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- colour + sprite helpers ----------
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const OUT = '#10131c';
  // Auto-shaded sprite: lit top edges, shadowed bottom edges, dark 1px outline.
  function sprite(map, pal, { shade = true, outline = true } = {}) {
    const w = Math.max(...map.map(r => r.length)), h = map.length, c = document.createElement('canvas'), x = c.getContext('2d');
    const o = outline ? 1 : 0;
    c.width = w + o * 2; c.height = h + o * 2;
    const at = (i, y) => (map[y] || '')[i] || '.';
    if (outline) for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (at(i, y) !== '.') { x.fillStyle = OUT; x.fillRect(i, y + 1, 3, 1); x.fillRect(i + 1, y, 1, 3); }
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
      const ch = at(i, y); if (ch === '.' || !pal[ch]) continue;
      let col = pal[ch];
      if (shade) { if (at(i, y - 1) === '.') col = mix(col, '#ffffff', .32); else if (at(i, y + 1) === '.') col = mix(col, '#000000', .3); else if (at(i - 1, y) === '.') col = mix(col, '#ffffff', .12); }
      x.fillStyle = col; x.fillRect(i + o, y + o, 1, 1);
    }
    return c;
  }

  // ---------- vehicles (face right; wheels are drawn live so they spin) ----------
  const BASEPAL = { T: '#2b2d42', L: '#a8e6ff', W: '#f4f4f0', Y: '#fff3a3', R: '#e63946', G: '#8d99ae', S: '#c68863', N: '#3b2a1e', E: '#141414', K: '#1b1b22', P: '#ff6bcb', F: '#ffb703' };
  const RIDE = { P: '#4b5d2a' }; // rider: white school shirt, olive trousers
  const VEH = [
    { ms: 'Basikal Mainan', spd: 12, en: 'Toy Bike', at: 0, A: '#ff4d6d', H: '#ffd23f', pal: RIDE, map: ['........................', '......HHHH..............', '......HHHHH.............', '.....HHHHHH.............', '.....HHHHHLL............', '......SSSE..............', '......SSSS..............', '......WWWW..............', '......WWWWWSS...........', '.....WWWW....SSSSG......', '.....WWWW.......G.......', '.....WWWW........GGGGG..', '....NNPPPPPP.....GYYYY..', '......PPPPPP.AAAAAYYYY..', '.......AAAAPA..AA.A.....', '.......AA.PP..A...A.....', '......A..AP..A....A.....', '......A..APAA.....A.....', '......A..KKK......A.....', '.....A.AA..........A....', '.....AA............A....', '........................'], wheels: [[5, 20, 4], [19, 20, 4]] },
    { ms: 'Basikal', spd: 20, en: 'Bicycle', at: 600, A: '#3a86ff', H: '#ff5d73', pal: RIDE, map: ['..............................', '..............................', '..........HHHH................', '..........HHHHH...............', '.........HHHHHH...............', '.........HHHHHLL..............', '..........SSSE................', '..........SSSS................', '.........WWWW.................', '.........WWWWWWSSS............', '........WWWW......SSSSSGG.....', '.......WWWW..........G...G....', '......NNPPPPPPP.......G.......', '........PPPPPPP.......G.......', '.........GAAAAPAAAAAAAA.......', '.........AA...P.....AAA.......', '........A.A..PP....A...A......', '........A..A.P...AA....A......', '........A...AP..A......A......', '.......A....APAA.......A......', '.......A....KKK.........A.....', '......A.AAAA............A.....', '......AA................A.....', '..............................'], wheels: [[6, 22, 5], [24, 22, 5]] },
    { ms: 'Skuter', art: ['Cars/scooter.png', 'Characters/woman_cycle.png'], spd: 30, en: 'Scooter', at: 1500, A: '#ffb000', H: '#3a86ff', pal: RIDE, map: ['..............................', '.........HHHH.................', '.........HHHHH................', '........HHHHHH................', '........HHHHHLL...............', '.........SSSE.................', '.........SSSS.................', '.........WWWW.....SSSSSSGG....', '.........WWWWWSSSS....AA.Y....', '........WWWW..........AA......', '.......WWWW...........AA......', '.......WWWW...........AA......', '....NNNNPPPPPPPPP.....AA......', '...AAAAAPPPPPPPPP......AA.....', '..AAAAAAAAAAAAAPP......AA.....', '.RAAAAAAAAAAAAKKK....AAAA.....', '..AAAAAAAAAAAAAAAAAAAAAAA.....', '....TTTTTTTTTAAAAAAAAAAAA.....', '..............................', '..............................', '..............................', '..............................'], wheels: [[6, 19, 4], [22, 19, 4]] },
    { ms: 'Motosikal', art: ['Cars/cycle.png', 'Characters/man_cycle.png'], spd: 42, en: 'Motorbike', at: 2600, A: '#e63946', H: '#f4f4f0', pal: RIDE, map: ['..................................', '..................................', '.............HHHH.................', '.............HHHHH................', '............HHHHHH................', '............HHHHHLL...............', '.............SSSE.................', '............WSSSS.................', '..........WWWW....................', '.........WWWW...WWSS..............', '........WWWW........SSSSSAAA......', '.....NNNNPPPPPPPP...AAAAAAALL.....', '....AAAAAPPPPPPPP...AAAAAAALL.....', '...RAAAAAAWWWWWPPWWWWWAAAAALL.....', '........AAAAAAAPAAAAAAAA..G.Y.....', '........AAAAGGKKKGAAAAAA..G.......', '.........GTTTTTTTTTT.......G......', '........G.TTTTTTTTTT.......G......', '.......G..TTTTTTTTTT.......G......', '......G.....................G.....', '.....G......................G.....', '..................................'], wheels: [[6, 20, 5], [28, 20, 5]] },
    { ms: 'Kereta', art: ['Cars/sedan.png'], spd: 58, en: 'Car', at: 3800, A: '#2ec4b6', map: ['..........AAAAAAAAAAAA..........', '.........ALLLLLLATLLLLLA........', '........ALLLLLLLATLLLLLLA.......', '.......ALLLLLLLLATLLLLLLLA......', '..AAAAAAAAAAAAAAAAAAAAAAAAAAAA..', '.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAY.', 'RAAAAAAAAAAAAATAAAAAAAAAAAAAAAA.', '.AAAAAAAAAAAAATAAAAAAAAAAAAAAAA.', '.TTTTT.........TT.........TTTTT.'], wheels: [[7, 9, 4], [25, 9, 4]] },
    { ms: 'Kereta Lumba', art: ['Cars/formula.png'], spd: 80, en: 'Race Car', at: 5200, A: '#d62828', H: '#ffd23f', map: ['......................HH............', '....AA...............HHH............', '....AAA.............AAAAA...........', '....AAAAAAAAAAAAAAAAAAAAAAAAAAA.....', '...AAWWWWWWWWWWWWWWWWWWWWWWWWAAAAAA.', '...AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', '....TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT..'], wheels: [[8, 7, 4], [28, 7, 4]] },
    { ms: 'Kapal Terbang', en: 'Plane', at: 6800, A: '#3a86ff', spd: 120, fly: .4, map: ['...AA...................................', '...AAA..................................', '...AAAA.................................', '...AAAAA................................', '...WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW....', '..WWWWWLWWLWWLWWLWWLWWLWWLWWLWWWWWWWLL..', '..WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW.', '...WWWWWWWWWWWWAAAAAAAAAAWWWWWWWWWWWWW..', '..................AAAAAA................', '....................AA..................'], wheels: [[12, 11, 2], [30, 11, 2]], exhaust: 'jet' },
    { ms: 'Roket', en: 'Rocket', at: 8500, A: '#e63946', spd: 160, fly: .55, map: ['....AA..............................', '....AAA.............................', '....AAAWWWWWWWWWWWWWWWWWWWWWWWWAA...', '....AAWWWWWWLLLWWWWWWWWWWWWWWWWAAAA.', '....AWWWWWWLLLLLWWWWWWAWWWWWWWWAAAAA', '....AAWWWWWWLLLWWWWWWWWWWWWWWWWAAAA.', '....AAAWWWWWWWWWWWWWWWWWWWWWWWWAA...', '....AAA.............................', '....AA..............................', '......GGGGGGGGGGGGGGGGGGGGGGGG......'], wheels: [[10, 11, 2], [26, 11, 2]], exhaust: 'rocket' },
    { ms: 'Kapal Angkasa', en: 'Spaceship', at: 10500, A: '#8b5cf6', spd: 220, fly: .7, map: ['..............LLLLLL..................', '............LLWWLLLLLL................', '...........LLLLLLLLLLLLL..............', '..PP....AAAAAAAAAAAAAAAAAAAAAA........', '..PPPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA...', '..PPAAAYAAAAAYAAAAAYAAAAAYAAAAAAAAAAAA', '..PPPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA...', '..PP....TTTTTTTTTTTTTTTTTTTTTT........'], wheels: [], exhaust: 'rocket' },
  ];
  VEH.forEach(v => {
    v.img = sprite(v.map, { ...BASEPAL, A: v.A, H: v.H || '#ffd23f', ...(v.pal || {}) });
    v.foot = Math.max(v.img.height, ...v.wheels.map(([, wy, wr]) => wy + wr + 2)); // lowest pixel incl. wheels
  });
  // Kenney Pixel Vehicle Pack (CC0) for tiers with `art`: [vehicle, rider?]. The hand-drawn map
  // shows until the PNGs load (or if they fail). Kenney wheels are baked in, so they don't spin.
  const KEN = 'assets/kenney/pixel-vehicle-pack/PNG/';
  const png = f => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.src = KEN + f; });
  VEH.forEach(v => v.art && Promise.all(v.art.map(png)).then(([b, r]) => {
    const c = document.createElement('canvas'), x = c.getContext('2d'), top = r ? 9 : 0; // rider sits 9px above the bike
    c.width = b.width; c.height = b.height + top;
    x.drawImage(b, 0, top); if (r) x.drawImage(r, 4, 0);
    v.img = c; v.wheels = []; v.foot = c.height;
  }));
  const tierAt = m => { let i = 0; while (i + 1 < VEH.length && m >= VEH[i + 1].at) i++; return i; };

  // ---------- zones along the road ----------
  const ZONES = [
    { at: 0, ms: 'Kampung', en: 'Village', top: '#7ec8f0', bot: '#ffe2b0', tint: null },
    { at: 2000, ms: 'Bandar', en: 'City', top: '#5fb4ec', bot: '#d2f0ff', tint: null },
    { at: 5000, ms: 'Pantai', en: 'Coast', top: '#49a6e0', bot: '#c4ecf7', tint: null },
    { at: 8000, ms: 'Tanah Tinggi', en: 'Highlands', top: '#3c3f8f', bot: '#ff9a62', tint: 'rgba(255,120,60,.10)', dusk: true },
    { at: 10500, ms: 'Tapak Pelancaran', en: 'Launch Site', top: '#05061a', bot: '#26306e', tint: 'rgba(10,20,70,.30)', night: true },
  ];
  const XF = 700; // crossfade length in metres
  function zoneWeights(d, Z = ZONES) {
    let i = 0; while (i + 1 < Z.length && d >= Z[i + 1].at) i++;
    const n = Z[i + 1], k = n ? Math.max(0, (d - (n.at - XF)) / XF) : 0;
    return k > 0 ? [[i, 1 - k], [i + 1, k]] : [[i, 1]];
  }

  // ---------- deterministic scenery ----------
  let sd = 11; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const TILE = 640;
  const ridge = (x, a, b, c) => Math.sin(x * a) * 1 + Math.sin(x * b + 1.7) * .6 + Math.sin(x * c + 4.1) * .35;
  const cloudShapes = Array.from({ length: 7 }, () => { // puffy clouds built from circles, pre-rendered
    const w = 30 + (rnd() * 40 | 0), h = 16, c = document.createElement('canvas'), x = c.getContext('2d'), blobs = [];
    c.width = w + 4; c.height = h + 4;
    for (let i = 0; i < 5; i++) blobs.push([4 + rnd() * (w - 8), 8 + rnd() * 4, 4 + rnd() * 6]);
    for (let py = 0; py < c.height; py++) for (let px = 0; px < c.width; px++) {
      const inB = blobs.some(([bx, by, r]) => (px - bx) ** 2 + (py - by) ** 2 <= r * r);
      if (!inB || py > 15) continue;
      const above = blobs.some(([bx, by, r]) => (px - bx) ** 2 + (py - 2 - by) ** 2 <= r * r);
      x.fillStyle = py > 12 ? '#d5e6f2' : above ? '#ffffff' : '#fdfdfd'; x.fillRect(px, py, 1, 1);
      if (!above && py < 9) { x.fillStyle = '#ffffff'; x.fillRect(px, py, 1, 1); }
    }
    return c;
  });
  const clouds = Array.from({ length: 12 }, () => ({ x: rnd() * TILE, y: rnd(), s: cloudShapes[rnd() * 7 | 0], f: .04 + rnd() * .08 }));
  const stars = Array.from({ length: 140 }, () => ({ x: rnd() * TILE, y: rnd(), b: rnd() }));
  const city = []; for (let x = 0; x < TILE;) { const w = 12 + (rnd() * 20 | 0), h = 16 + (rnd() * 46 | 0); city.push({ x, w, h, c: rnd() }); x += w + 1 + (rnd() * 3 | 0); }
  const props = Array.from({ length: 14 }, (_, i) => ({ x: i * TILE / 14 + rnd() * 20, k: rnd() }));

  // ---------- state ----------
  let W = 0, H = 0, PX = 3, Vx = 0, Vy = 0, t = 0, last = 0, cruise = 0, wheelA = 0;
  let Z = ZONES, alt = 0, subCur = null, subPrev = null, subK = 1;
  let dist = 0, target = 0, shown = 0, pop = 0, shakeP = 0, tens = 0, flash = 0, flashCol = '255,255,255', lunge = 0, slide = 0, emitAcc = 0, stalled = 0;
  const parts = [], texts = [];
  const api = { lang: 'ms', onUpgrade: null, custom: null, VEH, ZONES, tierAt, sprite, mix };
  const name = v => v[api.lang] || v.ms;
  const fmt = m => m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(2) + ' km';
  const PXM = .55; // world px per metre (used for km posts and boost scroll)

  function resize() {
    PX = innerWidth < 520 ? 2 : innerWidth < 1300 ? 3 : 4;
    W = cv.width = Math.ceil(innerWidth / PX); H = cv.height = Math.ceil(innerHeight / PX);
    cx.imageSmoothingEnabled = false;
    document.documentElement.style.setProperty('--road', (21 * PX + 6) + 'px'); // page content starts below the road
  }
  addEventListener('resize', resize); resize();
  const P = (x, y, vx, vy, life, col, s = 1, g = 0, wdt = 0) => parts.length < 600 && parts.push({ x, y, vx, vy, life, max: life, col, s, g, wdt });
  const rect = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  function eachX(x, scroll, w, fn) { let s = ((x - scroll) % TILE + TILE) % TILE - TILE; for (; s < W + w; s += TILE) if (s + w > -2) fn(Math.round(s)); }
  function wheel(x, y, r, a, sc) { // spinning pixel wheel drawn at scale sc
    for (let dy = -r - 1; dy <= r + 1; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) {
      const d = Math.hypot(dx, dy); if (d > r + .5) continue;
      let c;
      if (d > r - .8) c = '#1b1b22';                       // tyre
      else if (r <= 3) c = d < .9 ? '#c9d1dc' : '#4a4f5e'; // small wheel: plain hub
      else {
        const ang = Math.atan2(dy, dx) - a, spoke = Math.abs(Math.sin(ang * 2)) < .3;
        c = d > r - 1.8 ? '#8d95a5' : spoke ? '#c9d1dc' : '#3a3d4a';
        if (d < 1.1) c = '#f4f4f0';
      }
      rect(x + dx * sc, y + dy * sc, sc, sc, c);
    }
  }

  // ---------- background layers per zone ----------
  function drawFar(z, a, hy, sc) {
    cx.globalAlpha = a;
    if (z === 0) { // kampung: misty hills + padi
      for (const [k, col, amp, off, f] of [[0, '#9fc9b5', 16, 30, .15], [1, '#6fae7c', 12, 16, .3]]) for (let x = 0; x < W; x++) { const wx = x + sc * f; const y = hy - off - ridge(wx, .011 + k * .007, .027, .061) * amp; rect(x, y, 1, hy - y, col); rect(x, y, 1, 1, mix(col, '#ffffff', .3)); }
      rect(0, hy - 8, W, 8, '#9ccc4f'); cx.fillStyle = '#7fb33d'; for (let x = -((sc * .5) % 6); x < W; x += 6) cx.fillRect(Math.round(x), hy - 6, 3, 1), cx.fillRect(Math.round(x + 3), hy - 3, 3, 1);
    } else if (z === 1) { // bandar: two skyline rows + twin towers
      eachX(0, sc * .15, TILE, ox => { for (const b of city) rect(ox + b.x * .9, hy - b.h * .7 - 10, b.w * .9, b.h * .7 + 10, '#a9c6e0'); });
      eachX(300, sc * .15, 40, x => { for (const tx of [x, x + 18]) { rect(tx, hy - 96, 10, 96, '#c3d6e8'); rect(tx + 3, hy - 108, 4, 12, '#c3d6e8'); rect(tx + 4, hy - 118, 2, 10, '#c3d6e8'); rect(tx, hy - 96, 2, 96, '#e3edf6'); } rect(x + 10, hy - 60, 8, 3, '#c3d6e8'); });
      eachX(0, sc * .3, TILE, ox => { for (const b of city) { const x = ox + b.x; rect(x, hy - b.h, b.w, b.h, b.c > .5 ? '#56708e' : '#45607e'); rect(x, hy - b.h, 1, b.h, '#7b95b2'); cx.fillStyle = '#ffe9a8'; for (let wy = hy - b.h + 3; wy < hy - 3; wy += 4) for (let wx = x + 3; wx < x + b.w - 2; wx += 3) if ((wx * 7 + wy * 3) % 5 < 2) cx.fillRect(Math.round(wx), wy, 1, 2); } });
    } else if (z === 2) { // pantai: sea, islands, bridge
      rect(0, hy - 26, W, 26, '#2f8fc9'); cx.fillStyle = '#bfe9ff';
      for (let i = 0; i < 40; i++) { const x = ((i * 53 - sc * .2 + Math.sin(t + i) * 3) % W + W) % W; cx.fillRect(Math.round(x), hy - 24 + (i * 7) % 22, 3 + i % 3, 1); }
      for (let x = 0; x < W; x++) { const wx = x + sc * .1, h = ridge(wx, .02, .05, .09) * 10 - 4; if (h > 0) rect(x, hy - 26 - h, 1, h, '#5d8f6e'); }
      const deck = hy - 34; rect(0, deck, W, 3, '#d9dde3'); rect(0, deck + 3, W, 1, '#8d99ae');
      eachX(100, sc * .35, 10, x => { rect(x, deck - 40, 4, 66, '#e8ecf1'); rect(x + 4, deck - 40, 1, 66, '#aab4c2'); cx.strokeStyle = 'rgba(240,240,240,.8)'; cx.lineWidth = 1; for (let k = 1; k < 6; k++) { cx.beginPath(); cx.moveTo(x + 2, deck - 38); cx.lineTo(x + 2 - k * 14, deck); cx.moveTo(x + 2, deck - 38); cx.lineTo(x + 2 + k * 14, deck); cx.stroke(); } });
      eachX(420, sc * .35, 10, x => { rect(x, deck - 40, 4, 66, '#e8ecf1'); });
    } else if (z === 3) { // highlands: layered mountains + tea terraces
      for (const [k, col, amp, off, f] of [[0, '#7a5c8e', 30, 44, .08], [1, '#4f6e5a', 22, 26, .18]]) for (let x = 0; x < W; x++) { const wx = x + sc * f, y = hy - off - ridge(wx, .008 + k * .006, .021, .05) * amp; rect(x, y, 1, hy - y, col); rect(x, y, 1, 1, mix(col, '#ffc59a', .5)); }
      for (let x = 0; x < W; x++) { const wx = x + sc * .35, y = hy - 14 - ridge(wx, .03, .07, .11) * 6; for (let yy = Math.round(y); yy < hy; yy++) rect(x, yy, 1, 1, ((yy + Math.round(Math.sin(wx * .05) * 3)) % 3) ? '#3f8f4a' : '#2f6e3a'); }
    } else { // launch site: flat pad, gantry, rocket, searchlights
      rect(0, hy - 6, W, 6, '#2a2f45');
      eachX(250, sc * .25, 50, x => {
        for (let y = hy - 120; y < hy; y += 6) { rect(x, y, 14, 1, '#59607a'); rect(x + ((y / 6) % 2 ? 0 : 7), y, 7, 6, 'rgba(89,96,122,.35)'); }
        rect(x, hy - 120, 1, 120, '#7c86a6'); rect(x + 13, hy - 120, 1, 120, '#59607a');
        rect(x + 22, hy - 104, 12, 104, '#e9edf3'); rect(x + 22, hy - 104, 2, 104, '#ffffff'); rect(x + 24, hy - 116, 8, 12, '#e63946'); rect(x + 26, hy - 122, 4, 6, '#e63946');
        rect(x + 18, hy - 12, 20, 12, '#8d99ae');
      });
      cx.globalAlpha = a * .18; cx.fillStyle = '#fff6c2';
      for (const [ox, ang] of [[W * .2, -.4], [W * .7, .35]]) { cx.beginPath(); cx.moveTo(ox, hy); cx.lineTo(ox + Math.sin(ang + Math.sin(t * .5) * .2) * H - 30, 0); cx.lineTo(ox + Math.sin(ang + Math.sin(t * .5) * .2) * H + 30, 0); cx.fill(); }
    }
    cx.globalAlpha = 1;
  }
  // ---------- subject landmarks: a mid layer between the far zone and the roadside ----------
  const line = (x0, y0, x1, y1, c, w = 1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0; for (let k = 0; k <= n; k++) rect(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, w, w, c); };
  const disc = (x, y, r, c) => { for (let dy = -r; dy <= r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); rect(x - w, y + dy, w * 2, 1, c); } };
  const SUBJ = {
    biologi(hy, sc) { // rainforest: buttressed giants, hanging vines, butterflies
      eachX(0, sc * .45, TILE, ox => {
        for (const [tx, h, r] of [[40, 70, 16], [210, 90, 20], [400, 64, 14], [540, 82, 18]]) {
          const x = ox + tx;
          rect(x - 3, hy - h, 6, h, '#5b4130'); rect(x - 3, hy - h, 2, h, '#7a5a40'); rect(x - 7, hy - 8, 14, 8, '#5b4130');
          for (const [dx, dy, k] of [[-r * .7, 4, .8], [r * .7, 4, .8], [0, -2, 1]]) disc(x + dx, hy - h + dy, Math.round(r * k), '#1f6b3a');
          for (const [dx, dy, k] of [[-r * .5, 0, .5], [r * .4, -1, .5], [0, -6, .55]]) disc(x + dx, hy - h + dy, Math.round(r * k), '#2f8a4e');
          for (let v = -1; v <= 1; v += 2) line(x + v * r * .6, hy - h + 6, x + v * r * .6 + Math.sin(t + tx) * 2, hy - h + 30, '#3fae62');
        }
      });
      for (let i = 0; i < 4; i++) { const bx = ((i * 157 - sc * .3 + t * 14) % W + W) % W, by = hy - 40 - (i * 13) % 30 + Math.sin(t * 3 + i) * 5, f = Math.sin(t * 14 + i) > 0; rect(bx, by, 1, 2, '#2b2d42'); rect(bx - 2, by - (f ? 1 : 0), 2, f ? 2 : 1, ['#ffb703', '#ff6bcb', '#a8e6ff', '#ffd23f'][i]); rect(bx + 1, by - (f ? 1 : 0), 2, f ? 2 : 1, ['#ffb703', '#ff6bcb', '#a8e6ff', '#ffd23f'][i]); }
    },
    kimia(hy, sc) { // chemical plant: tanks, chimneys venting coloured smoke, pipes
      eachX(60, sc * .45, 260, x => {
        rect(x, hy - 40, 90, 40, '#7f8a9e'); rect(x, hy - 40, 90, 2, '#a9b3c4'); for (let wx = x + 6; wx < x + 84; wx += 12) rect(wx, hy - 30, 6, 5, '#ffe9a8');
        for (const [cxp, ch, col] of [[x + 14, 74, '#8be08e'], [x + 34, 62, '#c69cff']]) {
          rect(cxp, hy - ch, 7, ch - 40, '#5d6678'); rect(cxp, hy - ch, 7, 3, '#e63946');
          for (let k = 0; k < 6; k++) { const age = (t * .6 + k / 6) % 1; disc(cxp + 3 + age * 22 + Math.sin(age * 6 + k) * 3, hy - ch - 4 - age * 34, 2 + Math.round(age * 5), mix(col, '#ffffff', age * .6)); }
        }
        disc(x + 130, hy - 18, 18, '#d9dde3'); rect(x + 112, hy - 18, 36, 18, '#d9dde3'); disc(x + 124, hy - 26, 4, '#ffffff');
        disc(x + 180, hy - 14, 14, '#c3cad6'); rect(x + 166, hy - 14, 28, 14, '#c3cad6');
        rect(x + 90, hy - 22, 76, 3, '#59607a'); rect(x + 146, hy - 12, 20, 2, '#59607a');
      });
    },
    fizik(hy, sc) { // wind farm + power pylons with sagging cables
      eachX(30, sc * .45, 200, x => {
        for (const [tx, h] of [[0, 80], [70, 66], [130, 74]]) {
          const px = x + tx, py = hy - h;
          rect(px - 1, py, 3, h, '#eef1f5'); rect(px - 1, py, 1, h, '#ffffff');
          for (let b = 0; b < 3; b++) { const an = t * 2.2 + tx + b * 2.094; line(px, py, px + Math.cos(an) * 20, py + Math.sin(an) * 20, '#f4f4f0'); }
          disc(px, py, 2, '#c9d1dc');
        }
      });
      eachX(0, sc * .55, 160, x => {
        line(x + 4, hy, x + 10, hy - 44, '#59607a'); line(x + 16, hy, x + 10, hy - 44, '#59607a'); rect(x + 2, hy - 36, 16, 2, '#59607a'); rect(x + 4, hy - 26, 12, 1, '#59607a');
        for (let k = 0; k <= 20; k++) { const u = k / 20; rect(x + 18 + u * 142, hy - 35 + Math.sin(u * Math.PI) * 9, 1, 1, '#2b2d42'); }
      });
    },
    sains(hy, sc) { // observatory, radio dish, ringed planet in the sky
      const px = W * .22, py = hy * .35; disc(px, py, 9, '#e9c46a'); rect(px - 9, py - 1, 18, 2, '#d4a94f'); line(px - 18, py + 4, px + 18, py - 4, '#f4e3b2');
      eachX(120, sc * .45, 240, x => {
        rect(x, hy - 30, 50, 30, '#d9dde3'); rect(x, hy - 30, 50, 2, '#ffffff'); disc(x + 25, hy - 30, 22, '#eef1f5'); rect(x + 3, hy - 30, 44, 22, '#d9dde3');
        rect(x + 22, hy - 52, 6, 24, '#2b2d42'); rect(x + 20, hy - 8, 10, 8, '#59607a');
        const dx = x + 140; line(dx, hy, dx + 8, hy - 26, '#8d99ae', 2); for (let k = -14; k <= 14; k++) rect(dx + 8 + k, hy - 30 - Math.round(k * k / 22) - k * .4, 1, 3, '#eef1f5'); line(dx + 8, hy - 30, dx + 18, hy - 44, '#8d99ae');
        if ((t * 1.5) % 2 < 1) rect(dx + 17, hy - 46, 3, 3, '#ff4d5e');
      });
    },
    sejarah(hy, sc) { // Melaka: red Stadthuys with clock tower, A Famosa gate, istana roofs
      eachX(40, sc * .45, 320, x => {
        rect(x, hy - 34, 80, 34, '#a8322d'); rect(x, hy - 34, 80, 2, '#c4473f'); for (let wx = x + 5; wx < x + 76; wx += 10) rect(wx, hy - 26, 5, 8, '#f4e3c8');
        rect(x + 90, hy - 50, 18, 50, '#a8322d'); rect(x + 88, hy - 54, 22, 4, '#7a2420'); disc(x + 99, hy - 42, 4, '#f4f4f0'); rect(x + 99, hy - 45, 1, 3, '#2b2d42'); rect(x + 99, hy - 42, 3, 1, '#2b2d42');
        rect(x + 140, hy - 30, 36, 30, '#9a9488'); rect(x + 140, hy - 30, 36, 2, '#bdb6a8'); disc(x + 158, hy - 10, 8, '#3b2a1e'); rect(x + 150, hy - 10, 16, 10, '#3b2a1e');
        for (let k = 0; k < 4; k++) rect(x + 141 + k * 9, hy - 34, 5, 4, '#9a9488');
        for (const [ix, w, h] of [[210, 70, 22], [222, 46, 16]]) { for (let k = 0; k < h; k++) rect(x + ix + k * .9, hy - 24 - h + k, w - k * 1.8, 1, k % 3 ? '#6b3a1e' : '#4a2814'); }
        rect(x + 214, hy - 24, 62, 24, '#c08a52'); for (let k = 0; k < 6; k++) rect(x + 218 + k * 10, hy - 20, 4, 8, '#3b2a1e');
      });
    },
  };
  function drawSubject(id, a, hy, sc) { cx.globalAlpha = a; SUBJ[id](hy, sc); cx.globalAlpha = 1; }

  // ---------- themed worlds: a subject can replace the road's zones with its own eras ----------
  // Pixel-art rules used here: hue-shifted ramps (light warms toward yellow, shadow cools toward blue),
  // atmospheric perspective (far layers fade toward the horizon colour, less contrast), silhouettes first,
  // detail only on near layers, checker dither for soft transitions.
  let HZ = '#ffe2b0'; // horizon colour this frame, set in frame()
  const lite = (c, k) => mix(mix(c, '#fff1b8', k * .5), '#ffffff', k * .2);
  const dark = (c, k) => mix(mix(c, '#232a5c', k * .55), '#000000', k * .2);
  const fogc = (c, d) => mix(c, HZ, d);
  function dith(x, y, w, h, c, phase = 0) { cx.fillStyle = c; for (let j = 0; j < h; j++) for (let i = (j + phase) & 1; i < w; i += 2) cx.fillRect(Math.round(x + i), Math.round(y + j), 1, 1); }
  // Shaded sphere, Kenney-style: outline, shadow crescent lower right, highlight upper left.
  function ball(x, y, r, c, ol = OUT) {
    r = Math.max(2, Math.round(r));
    if (ol) disc(x, y, r + 1, ol);
    disc(x, y, r, dark(c, .35)); disc(x - 1, y - 1, r - 1, c); disc(x - Math.round(r * .4), y - Math.round(r * .4), Math.max(1, Math.round(r * .28)), lite(c, .55));
  }
  // Shaded horizontal capsule (mitochondria, bacteria, chloroplasts): lit top rows, shaded bottom rows.
  function pill(x, y, w, h, c, ol = OUT) {
    const r = h / 2, inset = (j, R) => { const d = j + .5 - r; return Math.round(R - Math.sqrt(Math.max(0, R * R - d * d))); };
    if (ol) for (let j = -1; j <= h; j++) { const i = inset(j, r + 1); rect(x - 1 + i, y + j, w + 2 - 2 * i, 1, ol); }
    for (let j = 0; j < h; j++) { const i = inset(j, r); rect(x + i, y + j, w - 2 * i, 1, j < h * .34 ? lite(c, .4) : j >= h * .67 ? dark(c, .3) : c); }
  }
  const hs = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5; return v - Math.floor(v); }; // stable 0..1 per index
  const wrapX = (v, m) => { const span = W + 2 * m; return ((v % span) + span) % span - m; }; // drift off one side, return on the other
  function glow(x, y, r, c, a) { const g = cx.globalAlpha; cx.globalAlpha = g * a; disc(x, y, Math.round(r), c); cx.globalAlpha = g * a * .7; disc(x, y, Math.round(r * .65), c); cx.globalAlpha = g; }
  function blob(x, y, r, s, c) { // wobbly cell outline: same seed + smaller r draws a matching inner fill
    const R = Math.ceil(r * 1.15);
    for (let dy = -R; dy <= R; dy++) { const rr = r * (1 + .08 * Math.sin(s * 3 + dy * .35) + .05 * Math.sin(s + dy * .9)); if (Math.abs(dy) > rr) continue;
      const w = Math.sqrt(rr * rr - dy * dy); rect(x - w, y + dy, w * 2, 1, c); }
  }
  function flCell(x, y, r, s) { // fluorescent cell: halo, magenta membrane, dark cytoplasm, green actin, blue nucleus
    glow(x, y, r + 5, '#ff4fd8', .1); blob(x, y, r + 1, s, '#ff6fe0'); blob(x, y, r, s, '#241042');
    for (let k = 0; k < 9; k++) { const a = k * .7 + s; for (let q = .5; q < .9; q += .07) rect(x + Math.cos(a + q * .5) * r * q, y + Math.sin(a + q * .5) * r * q, 1, 1, '#4fe08a'); }
    glow(x - 1, y, r * .45 + 2, '#4f8aff', .25); ball(x - 1, y, r * .38, '#3a6cff', '#141c5a');
    rect(x - 2, y - 1, 1, 1, '#a8c4ff'); rect(x + 1, y + 1, 1, 1, '#a8c4ff');
  }
  function rays(hy, sc, c, a, sway) { // soft diagonal light shafts from above
    const g = cx.globalAlpha; cx.globalAlpha = g * a; cx.fillStyle = c;
    for (let k = 0; k < 4; k++) { const x0 = wrapX(k * 150 - sc * .02 + (sway ? Math.sin(t * .5 + k) * 12 : 0), 70); cx.beginPath(); cx.moveTo(x0, 0); cx.lineTo(x0 + 16, 0); cx.lineTo(x0 + 66, hy); cx.lineTo(x0 + 38, hy); cx.fill(); }
    cx.globalAlpha = g;
  }
  function rbc(x, y, r, rot, c) { // red blood cell tumbling: squashes edge-on, shows its dimple face-on
    const sq = Math.max(.3, Math.abs(Math.cos(rot)));
    for (let dy = -r - 1; dy <= r + 1; dy++) { const R = r + 1, w = Math.sqrt(Math.max(0, R * R - dy * dy)) * sq; if (w > 0) rect(x - w, y + dy, w * 2, 1, dark(c, .55)); }
    for (let dy = -r; dy <= r; dy++) { const w = Math.sqrt(Math.max(0, r * r - dy * dy)) * sq; rect(x - w, y + dy, w * 2, 1, dy < -r * .4 ? lite(c, .3) : c); }
    if (sq > .6) disc(x, y + 1, Math.max(1, Math.round(r * .4)), dark(c, .25));
  }
  const heartBeat = () => { const ph = (t * 70) % 110 / 110; return Math.max(0, 1 - Math.abs(ph - .4) * 10); }; // 0..1 pulse, ~38 bpm on screen
  function hand(x, y, c) { // ochre hand stencil: sprayed halo, the hand left in rock colour
    glow(x + 2, y + 2, 5, c, .55); const r = '#a49c8e'; rect(x, y + 2, 4, 4, r); for (let k = 0; k < 4; k++) rect(x + k, y - (k === 1 || k === 2 ? 2 : 1), 1, 3, r); rect(x - 1, y + 3, 1, 2, r);
  }
  function bigFlag(x, y) { // Jalur Gemilang 28x14, waving
    const wv = i => Math.round(Math.sin(t * 4 - i * .35) * 2);
    for (let i = 0; i < 28; i++) for (let j = 0; j < 14; j++) rect(x + i, y + j + wv(i), 1, 1, i < 14 && j < 8 ? '#1d3a8a' : j % 2 ? '#f4f4f0' : '#d62828');
    const w = wv(6); disc(x + 5, y + 4 + w, 3, '#ffd23f'); disc(x + 6, y + 4 + w, 3, '#1d3a8a'); rect(x + 10, y + 2 + wv(10), 1, 5, '#ffd23f'); rect(x + 8, y + 4 + wv(10), 5, 1, '#ffd23f'); rect(x + 9, y + 3 + wv(10), 3, 3, '#ffd23f');
  }
  // A lit block: highlight on the left edge and top, shadow on the right edge (light from the upper left).
  function blk(x, y, w, h, c) { rect(x, y, w, h, c); rect(x, y, Math.max(1, w * .18), h, lite(c, .35)); rect(x + w - Math.max(1, w * .22), y, Math.max(1, w * .22), h, dark(c, .3)); rect(x, y, w, 1, lite(c, .55)); }
  const ridgeFill = (hy, sc, f, amp, off, col, a = .011, top) => { for (let x = 0; x < W; x++) { const y = hy - off - ridge(x + sc * f, a, a * 2.4, a * 5.6) * amp; rect(x, y, 1, hy - y, col); if (top) rect(x, y, 1, 1, top); } };
  function tri(cxp, base, h, w, c) { for (let k = 0; k < h; k++) { const half = (w / 2) * (1 - k / h); rect(cxp - half, base - k, half, 1, lite(c, .25)); rect(cxp, base - k, half, 1, dark(c, .25)); } } // lit left face, shaded right face
  function flag(x, y, sc) { // Jalur Gemilang, waving
    for (let i = 0; i < 16; i++) { const wv = Math.round(Math.sin(t * 6 + i * .5) * 1.2);
      for (let j = 0; j < 10; j++) rect(x + i, y + j + wv, 1, 1, i < 7 && j < 5 ? (Math.hypot(i - 3, j - 2.2) < 2 && i < 4 ? '#ffd23f' : '#1d3a8a') : j % 2 ? '#f4f4f0' : '#d62828'); }
    rect(x - 1, y, 1, 26, '#c9d1dc');
  }

  const THEMES = {
    sejarah: [
      { at: 0, ms: 'Zaman Prasejarah', en: 'Prehistoric Age', top: '#6f86c0', bot: '#ffcf9e', dusk: true,
        // Dawn over limestone karst (Gua Niah, Lenggong): towers fading into mist, a firelit cave with hand stencils.
        far(hy, sc) {
          for (const [f, off, col, fog, step] of [[.03, 26, '#8a90b0', .55, 44], [.07, 12, '#6a7a8a', .32, 36], [.13, 2, '#4a6a5a', .12, 30]]) {
            const s = sc * f, i0 = Math.floor(s / step) - 1;
            for (let i = i0; i * step - s < W + step; i++) { const h = hs(i * 5 + off); if (h < .18) continue;
              const x = Math.round(i * step - s), w = 14 + Math.round(h * 12), th = Math.min(hy - 8, 26 + Math.round(h * 40) + off), y = hy - th;
              for (let j = 0; j < th; j++) { const ww = Math.round(w * (.55 + .45 * Math.sin(Math.min(1, j / th * 4) * 1.57)) + Math.sin(j * .3 + i)); // rounded top, steep sides
                rect(x - ww / 2, y + j, ww, 1, fogc(col, fog)); rect(x - ww / 2, y + j, 2, 1, fogc(lite(col, .35), fog)); rect(x + ww / 2 - 3, y + j, 3, 1, fogc(dark(col, .3), fog)); if ((j + i) % 9 === 0) rect(x - 2 + (i % 3), y + j, 1, 4, fogc(dark(col, .2), fog)); }
              for (let k = 0; k < 4; k++) disc(x - w * .3 + k * w * .2, y + 2, 3 + (k & 1), fogc('#4a8a4a', fog + .05)); }
            { const g = cx.globalAlpha; cx.globalAlpha = g * .22; rect(-10, hy - off - 6, W + 20, 5, '#fff4e0'); cx.globalAlpha = g; } // soft mist band
          }
        },
        mid(hy, sc) {
          eachX(200, sc * .38, 130, x => { const c0 = x + 65, b = hy - 1, ch = Math.min(70, hy - 12), fl = .5 + .5 * Math.sin(t * 9) * Math.sin(t * 13);
            for (let j = 0; j < ch; j++) { const w = Math.round(58 * (.55 + .45 * Math.min(1, j / ch * 2)) + Math.sin(j * .4) * 2); rect(c0 - w, b - ch + j, w * 2, 1, '#a49c8e'); rect(c0 - w, b - ch + j, 4, 1, '#c8c0ae'); rect(c0 + w - 6, b - ch + j, 6, 1, '#7a7268'); if (j % 7 === 3) rect(c0 - w + 8 + (j * 13) % 40, b - ch + j, 1, 5, '#8a8276'); }
            for (let k = 0; k < 7; k++) ball(c0 - 30 + k * 10, b - ch + 1 + (k & 1), 4 + (k % 3), '#4f8a3e', '#1f3a18'); // jungle on the cliff top
            glow(c0, b - 12, 22, '#ff9a3a', .18 + fl * .12);
            disc(c0, b - 16, 16, '#2a1a12'); rect(c0 - 16, b - 16, 32, 16, '#2a1a12'); disc(c0, b - 14, 13, '#4a2a18'); rect(c0 - 13, b - 14, 26, 14, '#4a2a18'); disc(c0, b - 12, 10, '#24140c'); rect(c0 - 10, b - 12, 20, 12, '#24140c'); // cave mouth, firelit rim
            for (let k = 0; k < 7; k++) rect(c0 - 12 + k * 4, b - 30 + (k % 2), 2, 3 + (k * 5) % 4, '#8a8276'); // stalactites
            disc(c0, b - 3, 3 + Math.round(fl), '#ff9f1c'); disc(c0, b - 4, 2, '#ffd23f'); rect(c0, b - 8 - Math.round(fl * 2), 1, 2, '#fff3a3'); // fire
            for (const s of [-1, 1]) { rect(c0 + s * 7 - 1, b - 6, 3, 5, '#1b1008'); disc(c0 + s * 7, b - 8, 2, '#1b1008'); } // people by the fire
            for (const [hx, hy2, c] of [[-40, 26, '#c8603a'], [-28, 34, '#b84a30'], [30, 30, '#c8603a'], [42, 22, '#d8804a']]) hand(c0 + hx, b - ch + hy2, c); // hand stencils
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .3) { for (let i = 0; i < 5; i++) rect(x + 2 + i * 3, ry - 3 + (i % 2), 4, 2, i % 2 ? '#5c4033' : '#7a5838'); // campfire, sparks rising
            const f = Math.sin(t * 14 + p.k * 9); glow(x + 9, ry - 6, 8, '#ff9a3a', .2); disc(x + 9, ry - 6, 3 + (f > 0 ? 1 : 0), '#ff7a1c'); disc(x + 9, ry - 7, 2, '#ffd23f'); rect(x + 9, ry - 11 - (f > 0 ? 1 : 0), 1, 2, '#fff3a3');
            for (let k = 0; k < 5; k++) { const age = (t * .7 + k / 5) % 1; rect(x + 9 + Math.sin(age * 9 + k) * 3, ry - 10 - age * 24, 1, 1, mix('#ffd23f', '#ff5a1c', age)); } }
          else if (p.k < .6) { for (const [dx, h] of [[0, 18], [9, 26], [18, 14]]) { blk(x + dx, ry - h, 7, h, '#8d8f86'); rect(x + dx + 1, ry - h - 1, 5, 1, '#b4b6aa'); dith(x + dx, ry - 6, 7, 6, '#5f7a4a', dx & 1); } } // batu hidup with moss
          else if (p.k < .8) { blk(x + 3, ry - 6, 14, 6, '#7a7468'); pill(x + 6, ry - 11, 8, 5, '#a89a86', '#3a342c'); rect(x + 8, ry - 10, 1, 3, '#d8ccb8'); } // stone hand-axe on a rock
          else { rect(x + 9, ry - 20, 2, 20, '#5c4033'); for (const s of [-1, 1]) for (let k = 0; k < 10; k++) rect(x + 10 + s * k, ry - 20 + (k * k) / 12, 1, 2, k % 2 ? '#2f8a4e' : '#4fbe72'); } // tree fern
        } },
      { at: 2000, ms: 'Tamadun Awal', en: 'Early Civilisations', top: '#2f7fd0', bot: '#ffe2a6',
        // Bronze Age noon: the Giza pyramids in heat haze, a ziggurat of Ur, palms, camels, an obelisk.
        far(hy, sc) {
          rays(hy, sc, '#fff6d8', .08);
          eachX(60, sc * .08, 240, x => { for (const [px, h, fog] of [[60, 64, .5], [150, 50, .42], [208, 30, .34]]) { const H = Math.min(h, hy - 22), sh = Math.round(Math.sin(t * 3 + px) * .6);
            for (let k = 0; k < H; k++) { const half = H - k, y = hy - 10 - k; rect(x + px - half + sh, y, half, 1, fogc(k % 4 ? '#f2c47a' : '#e0ac66', fog)); rect(x + px + sh, y, half, 1, fogc(k % 4 ? '#b07a52' : '#9a6a46', fog)); }
            rect(x + px - 1, hy - 10 - H, 3, 2, fogc('#fff6c8', fog * .6)); } });
          ridgeFill(hy, sc, .15, 6, 6, '#e8b870', .02, '#ffe2a8');
        },
        mid(hy, sc) {
          eachX(380, sc * .3, 130, x => { const b = hy - 2, th = Math.round(Math.min(60, hy - 24) / 4);
            for (let k = 0; k < 3; k++) { const w = 120 - k * 32, x0 = x + 5 + k * 16, y0 = b - th * (k + 1);
              rect(x0, y0, w, th, '#c8884a'); for (let r = 3; r < th; r += 3) rect(x0, y0 + r, w, 1, '#b47642'); for (let q = x0 + 6; q < x0 + w - 6; q += 8) rect(q, y0 + 1, 2, th - 1, '#a8683a');
              rect(x0, y0, w, 1, '#f6cc8a'); rect(x0, y0, 3, th, '#e8b070'); rect(x0 + w - 4, y0, 4, th, '#7a4a2a'); }
            const sy = b - th * 3; blk(x + 52, sy - th, 18, th, '#ecc898'); rect(x + 52, sy - th + 2, 18, 2, '#2a6ad0'); rect(x + 58, sy - 5, 6, 5, '#3a2416'); // blue-glazed shrine
            for (let k = 0; k < th * 3; k++) rect(x + 58, b - k, 6, 1, k % 2 ? '#f6d8a8' : '#c89860'); // great stair
            line(x + 24, b, x + 56, b - th * 2, '#e8c090', 2); line(x + 98, b, x + 66, b - th * 2, '#e8c090', 2);
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .35) { const h = 26 + Math.round(p.k * 30); for (let i = 0; i < h; i++) rect(x + 9 + Math.round(Math.sin(i / h * 1.4) * 2), ry - i, 3, 1, i % 3 ? '#9a6a3a' : '#6a4626'); // date palm
            const tx = x + 10 + Math.round(Math.sin(1.4) * 2); for (const [dx, dy] of [[-11, 5], [-8, 8], [10, 5], [12, 8], [-5, -3], [5, -3], [0, -4]]) for (let k = 0; k < 10; k++) rect(tx + dx * k / 10, ry - h + dy * k / 10 + k * k / 18, 2, 1, k > 6 ? '#5a9a3a' : '#3a7a2a');
            for (const dx of [-1, 2]) ball(tx + dx, ry - h + 4, 1, '#c8603a', '#5a2010'); }
          else if (p.k < .6) { const ph = t * 3 + p.k * 9, b = Math.round(Math.sin(ph) * .6); // camel, legs walking in place
            for (const [lx, o] of [[5, 0], [8, 2], [14, 1], [17, 3]]) rect(x + lx + Math.round(Math.sin(ph + o) * 1.5), ry - 8, 1, 8, '#9a6a3a');
            pill(x + 3, ry - 14 + b, 17, 7, '#d8a060', '#5a3a1a'); ball(x + 11, ry - 15 + b, 3, '#d8a060', '#5a3a1a'); line(x + 19, ry - 11 + b, x + 22, ry - 18 + b, '#c8904e', 2); pill(x + 20, ry - 20 + b, 6, 3, '#d8a060', '#5a3a1a'); rect(x + 24, ry - 19 + b, 1, 1, '#1b1b22'); }
          else if (p.k < .8) { const h = 34; for (let i = 0; i < h; i++) { const w = Math.round(8 - i * .08); rect(x + 10 - w / 2, ry - i, w / 2, 1, '#f0cf8f'); rect(x + 10, ry - i, w / 2, 1, '#b8905a'); } // obelisk
            tri(x + 10, ry - h, 5, 6, '#ffd860'); for (let k = 0; k < 6; k++) rect(x + 8 + (k & 1) * 2, ry - 29 + k * 5, 2, 2, '#7a5a30'); }
          else { ball(x + 6, ry - 5, 5, '#c06a3a', '#4a1a08'); rect(x + 4, ry - 12, 4, 3, '#c06a3a'); rect(x + 1, ry - 6, 10, 1, '#1b1b22'); ball(x + 15, ry - 4, 4, '#a85a30', '#4a1a08'); } // clay jars
        } },
      { at: 5000, ms: 'Yunani & Rom', en: 'Greece & Rome', top: '#2a78d8', bot: '#e6f4ff',
        // Aegean blue: the Acropolis on its rock across the water, a trireme rowing, the Colosseum ahead.
        far(hy, sc) {
          const sy = hy - 30;
          eachX(100, sc * .05, 150, x => { const c0 = x + 70; for (let j = 0; j < 22; j++) { const w = Math.round(46 + j * 1.6 - (j < 4 ? (4 - j) * 6 : 0)); rect(c0 - w, sy - 22 + j, w * 2, 1, fogc(j < 3 ? '#c8b89a' : '#a89a80', .4)); } // the rock
            rect(c0 - 22, sy - 26, 44, 4, fogc('#f4efe2', .35)); for (let k = 0; k < 9; k++) rect(c0 - 20 + k * 5, sy - 36, 2, 10, fogc('#fffaf0', .3)); rect(c0 - 22, sy - 38, 44, 2, fogc('#f4efe2', .35)); tri(c0, sy - 38, 5, 46, fogc('#fffaf0', .3)); }); // Parthenon
          rect(-10, sy, W + 20, hy - sy, '#1e64b0'); for (let j = 0; j < 4; j++) dith(-10, sy + 2 + j * 7, W + 20, 2, j < 2 ? '#3a86d0' : '#1a56a0', j & 1);
          for (let i = 0; i < 34; i++) { const x = wrapX(i * 61 - sc * .1 + Math.sin(t + i) * 2, 3); if (Math.sin(t * 3 + i * 1.7) > .3) rect(x, sy + 2 + (i * 7) % (hy - sy - 4), 2, 1, '#e6f6ff'); } // sparkle
          const bx = wrapX(60 - sc * .07 + t * 6, 40), by = sy + 8 + Math.round(Math.sin(t * 1.5)); // trireme
          for (let k = 0; k < 4; k++) rect(bx + k * 2, by + k, 40 - k * 4, 1, k < 1 ? '#a86a3a' : '#5a3418'); rect(bx + 38, by - 3, 3, 4, '#5a3418'); rect(bx + 4, by + 1, 2, 1, '#ffffff');
          rect(bx + 19, by - 20, 1, 20, '#3a2414'); for (let j = 0; j < 12; j++) rect(bx + 12 + Math.round(Math.sin(t * 2 + j * .2) * .5), by - 19 + j, 15, 1, (j >> 1) % 2 ? '#f4efe2' : '#c83a2a'); // striped sail
          for (let k = 0; k < 7; k++) { const a = Math.sin(t * 4 + k * .2) * .5; line(bx + 6 + k * 4, by + 2, bx + 4 + k * 4 + Math.sin(a) * 4, by + 7, '#3a2414'); } // oars sweeping
        },
        mid(hy, sc) {
          eachX(300, sc * .34, 170, x => { const b = hy - 1, tH = Math.round(Math.max(7, Math.min(12, (hy - 20) / 6.5))), w = 130;
            for (let xi = 0; xi < w; xi++) { const k = xi / w, broken = xi > 84 ? Math.min(3, Math.floor((xi - 84) / 14) + 1) : 0, tiers = 4 - broken - (xi > 120 ? 1 : 0); // ruined east end
              const curve = Math.round(Math.sin(k * Math.PI) * 3), base = mix('#f2d6a6', '#a8784e', k * .9), top = b - tiers * tH - curve;
              rect(x + xi, top, 1, b - top, base);
              for (let tr = 0; tr < tiers; tr++) { const y0 = b - (tr + 1) * tH - curve; rect(x + xi, y0, 1, 1, lite(base, .4)); const m = xi % 10; if (tr < 3 && m >= 2 && m < 9) { const ay = y0 + 2, aw = m - 2; rect(x + xi, ay + (aw === 0 || aw === 6 ? 2 : aw === 1 || aw === 5 ? 1 : 0), 1, tH - 3, dark(base, aw === 0 ? .35 : .6)); } else if (tr === 3 && m === 5) rect(x + xi, y0 + 3, 1, 2, dark(base, .4)); }
              if (tiers > 0) rect(x + xi, top, 1, 1, lite(base, .5)); }
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .35) { const h = 30 + Math.round(p.k * 30); for (let i = 0; i < h; i++) { const w = Math.round(Math.sin(Math.min(1, i / h * 1.25) * 3.1) * 4) + 1; rect(x + 10 - w, ry - i, w, 1, '#3a6a3e'); rect(x + 10, ry - i, w, 1, '#1e4a28'); } rect(x + 9, ry - 3, 2, 3, '#5c4033'); } // cypress
          else if (p.k < .55) { line(x + 10, ry, x + 8, ry - 8, '#6a5a48', 2); line(x + 8, ry - 8, x + 11, ry - 12, '#6a5a48', 2); for (const [dx, dy, r] of [[-5, -14, 5], [5, -15, 5], [0, -18, 6]]) ball(x + 10 + dx, ry + dy, r, '#8aa878', '#2a3a24'); } // olive tree
          else if (p.k < .8) { const h = 14 + Math.round(p.k * 20) % 10; rect(x + 2, ry - 3, 15, 3, '#d8d2c4'); for (let i = 0; i < 11; i++) rect(x + 4 + i, ry - 3 - h, 1, h, i < 3 ? '#ffffff' : i > 8 ? '#b8b0a0' : i % 2 ? '#e4ded0' : '#f4f0e6'); for (let i = 0; i < 11; i += 3) rect(x + 4 + i, ry - 4 - h - (i % 2), 3, 1, '#c8c0b0'); } // broken fluted column
          else { ball(x + 9, ry - 8, 6, '#d0763a', '#3a1404'); rect(x + 7, ry - 18, 5, 5, '#d0763a'); rect(x + 5, ry - 18, 1, 4, '#1b1b22'); rect(x + 13, ry - 18, 1, 4, '#1b1b22'); rect(x + 4, ry - 9, 11, 2, '#1b1b22'); rect(x + 7, ry - 6, 1, 3, '#1b1b22'); rect(x + 10, ry - 6, 2, 2, '#1b1b22'); } // red-figure amphora
        } },
      { at: 8000, ms: 'Kesultanan Melayu Melaka', en: 'Melaka Sultanate', top: '#a8507a', bot: '#ffd890', dusk: true,
        // Golden hour on the Straits: junks, dhows and jong at anchor; the Istana with tiered roofs and lit windows.
        far(hy, sc) {
          const sy = hy - 28;
          ridgeFill(sy, sc, .04, 12, 0, fogc('#7a5a7a', .35), .012);
          rect(-10, sy, W + 20, hy - sy, '#e0906a'); for (let j = 0; j < 4; j++) dith(-10, sy + 3 + j * 6, W + 20, 2, j < 2 ? '#e8a070' : '#c8706a', j & 1);
          const sx = W * .78; for (let j = 0; j < 12; j++) { const w = 18 - j + Math.sin(t * 3 + j) * 4; rect(sx - w / 2 + Math.sin(t * 2 + j * 1.7) * 3, sy + 1 + j * 2, w, 1, '#ffe6a8'); }
          const bob = k => Math.round(Math.sin(t * 1.4 + k) * 1);
          { const x = wrapX(40 - sc * .06 + t * 2, 50), y = sy + 10 + bob(0); // Chinese junk: high stern, battened red sails
            for (let k = 0; k < 6; k++) rect(x + k, y + k, 46 - k * 2, 1, k < 1 ? '#a86a3a' : '#4a2c18'); rect(x - 2, y - 5, 8, 5, '#4a2c18'); rect(x + 40, y - 3, 5, 3, '#4a2c18');
            for (const [mx, h, sw] of [[12, 30, 14], [26, 36, 16], [38, 20, 9]]) { rect(x + mx, y - h, 1, h, '#2a1a10'); for (let j = 0; j < h - 4; j++) rect(x + mx - sw / 2, y - h + 2 + j, sw, 1, j % 4 === 0 ? '#5a1a10' : '#b8402a'); } }
          { const x = wrapX(260 - sc * .06 + t * 2, 40), y = sy + 6 + bob(2); // Arab dhow: lateen sail
            for (let k = 0; k < 4; k++) rect(x + k * 2, y + k, 30 - k * 4, 1, '#5a3418'); rect(x + 14, y - 18, 1, 18, '#2a1a10'); line(x + 2, y - 4, x + 28, y - 22, '#3a2414');
            for (let j = 0; j < 17; j++) rect(x + 4 + j * 1.4, y - 5 - j, Math.max(1, 14 - j * .7), 1, '#f6ead0'); }
          { const x = wrapX(400 - sc * .06 + t * 2, 40), y = sy + 13 + bob(4); // Malay jong: tilted tanja sails
            for (let k = 0; k < 4; k++) rect(x + k, y + k, 34 - k * 2, 1, '#6a3e1e'); for (const mx of [10, 22]) { rect(x + mx, y - 16, 1, 16, '#2a1a10'); for (let j = 0; j < 12; j++) rect(x + mx - 6 + j * .4, y - 15 + j, 10, 1, j % 3 ? '#e8c890' : '#c8a060'); } }
        },
        mid(hy, sc) {
          eachX(320, sc * .38, 150, x => { const b = hy - 2, S = Math.min(1, (hy - 14) / 80), c0 = x + 70, wy = b - Math.round(14 * S) - Math.round(22 * S);
            for (let k = 0; k < 9; k++) rect(x + 8 + k * 15, b - Math.round(14 * S), 3, Math.round(14 * S), '#3a2212'); // stilts
            const wallH = Math.round(22 * S); rect(x, wy, 140, wallH, '#a86a38'); rect(x, wy, 140, 1, '#e0a868'); rect(x, wy + wallH - 2, 140, 2, '#6a3e1e');
            for (let k = 0; k < 10; k++) { const wx = x + 6 + k * 13; rect(wx, wy + 4, 6, wallH - 8, '#ffcc6a'); glow(wx + 3, wy + wallH / 2, 5, '#ffb84a', .2); rect(wx + 2, wy + 4, 1, wallH - 8, '#a86a38'); } // lit windows
            for (let k = 0; k < Math.round(14 * S); k++) rect(c0 - 8 + 0, b - k, 16, 1, k % 2 ? '#8a5a2e' : '#c08a50'); // stair
            const roof = (cx1, y, w, h) => { for (let k = 0; k < h; k++) { const ww = w - k * (w / h) * .55; rect(cx1 - ww / 2, y - k, ww / 2, 1, k % 3 ? '#7a3a1e' : '#5a2812'); rect(cx1, y - k, ww / 2, 1, k % 3 ? '#4a2010' : '#3a180a'); } rect(cx1 - 1, y - h - 4, 2, 4, '#ffd23f'); rect(cx1 - w * .22, y - h + 1, 2, 3, '#ffd23f'); rect(cx1 + w * .22, y - h + 1, 2, 3, '#ffd23f'); }; // tiered roof, gold finials
            roof(x + 22, wy, 50, Math.round(16 * S)); roof(x + 118, wy, 50, Math.round(16 * S)); roof(c0, wy, 84, Math.round(18 * S)); roof(c0, wy - Math.round(14 * S), 58, Math.round(14 * S)); roof(c0, wy - Math.round(26 * S), 34, Math.round(12 * S));
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .45) { const h = 26 + Math.round(p.k * 24), lean = p.k > .22 ? 1 : -1; for (let i = 0; i < h; i++) rect(x + 6 + Math.round(Math.sin(i / h * 1.6) * 4 * lean), ry - i, 3, 1, i % 4 ? '#9a7a52' : '#6f5236'); // coconut palm
            const tx = x + 7 + Math.round(Math.sin(1.6) * 4 * lean), ty = ry - h; for (const [dx, dy] of [[-11, 4], [-7, 7], [9, 4], [12, 7], [-4, -3], [5, -3]]) for (let k = 0; k < 10; k++) rect(tx + dx * k / 10, ty + dy * k / 10 + k * k / 16, 2, 1, k > 6 ? '#4aa84a' : '#2f8a3a');
            for (const dx of [-2, 1]) ball(tx + dx, ty + 3, 1, '#7a5a2a', '#3a2410'); }
          else if (p.k < .7) { rect(x + 9, ry - 22, 2, 22, '#4a2c16'); rect(x + 6, ry - 24, 8, 2, '#4a2c16'); const f = .6 + .4 * Math.sin(t * 10 + p.k * 5); glow(x + 10, ry - 27, 8, '#ffb703', .25 * f); ball(x + 10, ry - 27, 2, '#ffd23f', '#5a3a10'); rect(x + 10, ry - 31, 1, 2, '#fff3a3'); } // pelita
          else { pill(x + 1, ry - 7, 10, 7, '#c8a868', '#4a3818'); rect(x + 5, ry - 9, 2, 2, '#8a6a3a'); blk(x + 11, ry - 9, 9, 9, '#8a5a2e'); rect(x + 11, ry - 5, 9, 1, '#5a3418'); ball(x + 6, ry - 12, 2, '#c83a2a', '#4a0a08'); } // spice sacks and crates
        } },
      { at: 10500, ms: 'Merdeka & Malaysia', en: 'Merdeka & Malaysia', top: '#0c1446', bot: '#7a3a6a', night: true,
        // 31 August, night: fireworks over the Twin Towers and KL Tower, Sultan Abdul Samad, a giant Jalur Gemilang.
        far(hy, sc) {
          if (!calm) for (let k = 0; k < 3; k++) { const ph = (t * .3 + k / 3) % 1, n = Math.floor(t * .3 + k / 3), fx = 30 + hs(n * 3 + k) * (W - 60), fy = 18 + hs(n * 7 + k) * Math.max(10, hy * .3), col = ['#ffd23f', '#ff6bcb', '#6fd8ff', '#ff5a5a', '#8aff8a'][(n + k) % 5];
            if (ph < .22) rect(fx, hy - ph / .22 * (hy - fy), 1, 3, '#fff3a3');
            else { const q = (ph - .22) / .78, r = q * 34; glow(fx, fy, 10 + r * .4, col, .18 * (1 - q)); const g = cx.globalAlpha; cx.globalAlpha = g * (1 - q * q);
              for (let a = 0; a < 16; a++) { const ang = a * .3927, px = fx + Math.cos(ang) * r, py = fy + Math.sin(ang) * r + q * q * 14; rect(px, py, 2, 2, col); rect(px - Math.cos(ang) * 3, py - Math.sin(ang) * 3, 1, 1, lite(col, .5)); } cx.globalAlpha = g; } }
          eachX(40, sc * .06, 280, x => {
            for (let bx = x - 20; bx < x + 280; bx += 20) { const h = 18 + Math.round(hs(bx) * 34); rect(bx, hy - h, 17, h, '#1a1f48'); for (let wy = hy - h + 3; wy < hy - 2; wy += 4) for (let wx = bx + 2; wx < bx + 15; wx += 3) if (hs(wx * 3 + wy) > .55) rect(wx, wy, 1, 2, '#ffd98a'); } // city
            const TH = Math.min(120, hy - 14);
            for (const tx of [x + 70, x + 100]) { for (let k = 0; k < 7; k++) { const w = 16 - k * 2, y0 = hy - TH + k * TH * .09, ww = Math.max(4, w); rect(tx - ww / 2, y0, ww / 2, hy - y0, '#b8c4e0'); rect(tx, y0, ww / 2, hy - y0, '#5a6890'); } // Petronas: stepped silver towers
              for (let wy = hy - TH + 10; wy < hy; wy += 3) rect(tx - 6, wy, 12, 1, (wy >> 1) % 3 ? '#8a98c0' : '#ffe8b0'); rect(tx - 1, hy - TH - 18, 2, 18, '#e8eef8'); rect(tx, hy - TH - 20, 1, 3, '#ffffff'); glow(tx, hy - TH, 10, '#a8c8ff', .12); }
            rect(x + 84, hy - TH * .58, 12, 3, '#c8d4f0'); rect(x + 86, hy - TH * .58 + 3, 2, 6, '#8a98c0'); rect(x + 92, hy - TH * .58 + 3, 2, 6, '#8a98c0'); // skybridge
            const KT = Math.min(105, hy - 16); rect(x + 200, hy - KT, 4, KT, '#6a78a8'); rect(x + 200, hy - KT, 1, KT, '#a8b8e0'); ball(x + 202, hy - KT, 6, '#8a98c8', '#1a1f48'); rect(x + 196, hy - KT + 1, 13, 1, '#ffe8b0'); rect(x + 201, hy - KT - 18, 2, 14, '#e8eef8'); if ((t * 2) % 2 < 1) rect(x + 201, hy - KT - 19, 2, 2, '#ff4d5e'); // KL Tower
          });
        },
        mid(hy, sc) {
          eachX(300, sc * .34, 170, x => { const b = hy - 2, S = Math.min(1, (hy - 14) / 90);
            const bh = Math.round(30 * S); blk(x, b - bh, 140, bh, '#b5502f'); for (let k = 0; k < 140; k += 4) rect(x + k, b - bh, 2, 1, '#f4f1e8'); rect(x, b - Math.round(bh * .6), 140, 2, '#f4f1e8');
            for (let k = 6; k < 134; k += 10) { disc(x + k + 3, b - Math.round(bh * .35), 3, '#ffcc6a'); rect(x + k, b - Math.round(bh * .35), 7, Math.round(bh * .35) - 1, '#ffcc6a'); rect(x + k + 3, b - Math.round(bh * .35) - 2, 1, Math.round(bh * .35) + 1, '#b5502f'); } // lit arches
            for (const dx of [10, 126]) { blk(x + dx - 6, b - bh - 14, 12, 14, '#b5502f'); ball(x + dx, b - bh - 16, 6, '#3fa37e', '#123a2a'); rect(x + dx, b - bh - 27, 1, 5, '#ffd23f'); }
            const ct = Math.round(48 * S); blk(x + 62, b - bh - ct, 16, ct, '#b5502f'); rect(x + 62, b - bh - ct + 22, 16, 2, '#f4f1e8'); glow(x + 70, b - bh - ct + 10, 7, '#fff4c0', .3); disc(x + 70, b - bh - ct + 10, 4, '#fff8e0'); rect(x + 70, b - bh - ct + 7, 1, 3, '#1b1b22'); rect(x + 70, b - bh - ct + 10, 2, 1, '#1b1b22'); // clock
            ball(x + 70, b - bh - ct - 4, 8, '#3fa37e', '#123a2a'); rect(x + 70, b - bh - ct - 18, 1, 6, '#ffd23f');
            const ph = Math.min(hy - 12, 96), px = x + 158; rect(px, b - ph, 2, ph, '#c9d1dc'); rect(px, b - ph, 1, ph, '#ffffff'); bigFlag(px + 2, b - ph + 1); // Dataran flagpole
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .55) { for (let k = 0; k < 3; k++) { const px = x + 2 + k * 7, jump = Math.round(Math.max(0, Math.sin(t * 6 + k * 2 + p.k * 9)) * 2); // crowd cheering, waving flags
              rect(px, ry - 8 - jump, 5, 8, ['#2a2a5a', '#5a2a3a', '#2a4a3a'][k]); disc(px + 2, ry - 10 - jump, 2, '#c8906a'); rect(px + 1, ry - 12 - jump, 3, 1, '#1b1b22');
              if (k !== 1) { rect(px + 5, ry - 17 - jump, 1, 8, '#c9d1dc'); for (let i = 0; i < 5; i++) rect(px + 6 + i, ry - 17 - jump + Math.round(Math.sin(t * 8 + i) * .6), 1, 3, i < 2 ? '#1d3a8a' : i % 2 ? '#d62828' : '#f4f4f0'); } else rect(px + 2, ry - 16 - jump, 1, 4, '#c8906a'); } }
          else { rect(x + 8, ry - 30, 2, 30, '#59607a'); rect(x + 8, ry - 30, 8, 2, '#59607a'); glow(x + 14, ry - 27, 8, '#ffe9a8', .25); rect(x + 13, ry - 29, 4, 2, '#fff3a3'); } // street lamp
        } },
    ],
    biologi: [
      { at: 0, ms: 'Dunia Sel', en: 'Cell World', top: '#0e0824', bot: '#36184e', noSky: true,
        // Fluorescence microscopy: dark field, magenta membranes, blue nuclei, green actin.
        far(hy, sc) {
          for (let k = 0; k < 5; k++) { const R = 24 + (k * 13) % 20, x = wrapX(k * 211 - sc * .03 + t * 2, R), y = 8 + (k * 53) % Math.max(20, hy - 50); // out-of-focus cells deep behind
            glow(x, y, R, k % 2 ? '#6a2a8a' : '#2a3a8a', .3); glow(x + 3, y + 2, R * .38, '#4a5ac0', .3); }
          for (let k = 0; k < 26; k++) { const x = wrapX(k * 37 - sc * .12, 2), y = ((k * 61 - t * (3 + k % 5)) % hy + hy) % hy; rect(x, y, 1, 1, k % 3 ? '#6fd8ff' : '#ff7ae0'); } // vesicles rising
          for (let k = 0; k < 4; k++) { const r = 12 + (k * 5) % 8, x = wrapX(k * 170 + 60 - sc * .08 + t * 3, r + 8), y = 16 + (k * 37) % Math.max(20, hy - 90) + Math.sin(t * .6 + k) * 2; flCell(x, y, r, k + 1); }
          const step = 20, s = sc * .25, i0 = Math.floor(s / step) - 1; // epithelium: two rows of cobblestone cells along the horizon
          for (const row of [1, 0]) for (let i = i0; i * step - s < W + step; i++) { const h = hs(i * 7 + row * 31), x = Math.round(i * step - s + row * 10), y = hy - 10 - row * 9 - Math.round(h * 5), r = 11 + Math.round(h * 3);
            blob(x, y, r + 1, i, row ? '#a8389c' : '#e05ac8'); blob(x, y, r, i, row ? '#2a1244' : '#3a1858'); dith(x - r + 3, y + r * .3, r * 2 - 6, 3, row ? '#22103a' : '#2e1248', i & 1);
            ball(x - 2 + Math.round(h * 4), y - 2, 3 + Math.round(h * 2), row ? '#3a58c8' : '#4a78ff', '#14204a'); }
          rect(-10, hy - 6, W + 20, 6, '#2a1244');
        },
        mid(hy, sc) { // landmark: a giant glowing neuron, dendrites branching, axon down into the tissue
          eachX(420, sc * .2, 120, x => { const cx0 = x + 60, cy0 = hy - 62, pulse = .5 + .5 * Math.sin(t * 2);
            const fibre = (x0, y0, a, len, d) => { let px = x0, py = y0; for (let q = 0; q < len; q++) { a += Math.sin(q * .7 + d * 3) * .18; px += Math.cos(a); py += Math.sin(a); rect(px, py, d > 1 ? 2 : 1, d > 1 ? 2 : 1, '#ff7ae0'); }
              if (d > 0) { fibre(px, py, a - .5, len * .6, d - 1); fibre(px, py, a + .45, len * .55, d - 1); } };
            glow(cx0, cy0, 26, '#ff4fd8', .12 + pulse * .06);
            for (let k = 0; k < 5; k++) fibre(cx0, cy0, -2.6 + k * .55, 14, 2);
            for (let q = 0; q < 50; q++) { const ax = cx0 + Math.sin(q * .15) * 3, ay = cy0 + q; rect(ax, ay, 2, 1, '#ff7ae0'); if (q % 6 === 3) rect(ax - 1, ay, 4, 2, '#ffd0f4'); } // myelinated axon
            const sig = (t * 30) % 60; rect(cx0 + Math.sin(sig * .15) * 3, cy0 + sig, 2, 2, '#ffffff'); // impulse travelling down
            blob(cx0, cy0, 9, 3, '#ff7ae0'); blob(cx0, cy0, 8, 3, '#5a1a6a'); ball(cx0 - 1, cy0, 4, '#4a78ff', '#14204a'); });
        },
        props(ry, sc, p, x) {
          if (p.k < .33) { const vx = x + 9, vy = ry - 10; for (let k = 0; k < 8; k++) { const a = k * .785 + t * .8, c = Math.cos(a), s = Math.sin(a); rect(vx + c * 6, vy + s * 6, 1, 1, '#b8ff8a'); rect(vx + c * 8 - .5, vy + s * 8 - .5, 2, 2, '#e8ffb0'); } // virus: spiked capsid
            glow(vx, vy, 9, '#7aff8a', .15); ball(vx, vy, 5, '#4fd86a', '#123a1e'); }
          else if (p.k < .6) { for (let j = 0; j < 30; j++) { const ph = j * .42 + t * 2, a = Math.sin(ph) * 5, front = Math.cos(ph) > 0, y = ry - 2 - j; // DNA double helix, twisting
              if (j % 3 === 0) rect(x + 9 - Math.abs(a), y, Math.abs(a) * 2, 1, ['#ffd23f', '#4fe08a', '#ff7ae0', '#6fd8ff'][(j / 3) % 4]);
              rect(x + 9 + (front ? a : -a), y, 2, 1, '#6fd8ff'); rect(x + 9 + (front ? -a : a), y, 2, 1, '#ff7ae0'); } }
          else if (p.k < .8) { pill(x + 1, ry - 9, 17, 7, '#ff8a3a', '#5a2208'); for (let i = 3; i < 15; i += 3) rect(x + 1 + i, ry - 7 + (i % 2), 1, 3, '#ffd08a'); } // mitochondrion with cristae
        } },
      { at: 2000, ms: 'Hutan Hujan Tropika', en: 'Tropical Rainforest', top: '#7ec8c0', bot: '#fbe6b0',
        // Misty golden-hour jungle: light rays, three canopy layers, the tualang (bee tree), hornbills.
        far(hy, sc) {
          rays(hy, sc, '#fff6c8', .14);
          for (const [f, off, col, fog, r0] of [[.05, 46, '#4f8a78', .55, 12], [.1, 30, '#3f7a5a', .35, 14], [.18, 14, '#2f6a44', .12, 16]]) {
            const step = r0 * 1.5, s = sc * f, i0 = Math.floor(s / step) - 1;
            for (let i = i0; i * step - s < W + step; i++) { const h = hs(i * 3 + off), x = Math.round(i * step - s), y = hy - off - Math.round(h * 10), r = r0 + Math.round(h * 5);
              rect(x - r, y, r * 2, hy - y, fogc(col, fog)); disc(x, y, r, fogc(col, fog)); disc(x - 2, y - 2, r - 3, fogc(lite(col, .22), fog)); }
          }
          for (let k = 0; k < 2; k++) { const bx = wrapX(t * 18 + k * 230 - sc * .05, 30), by = 20 + k * 16 + Math.sin(t * 2 + k) * 4, up = Math.sin(t * 8 + k) > 0; // rhinoceros hornbills
            rect(bx - 4, by + 1, 4, 2, '#f4f4f0'); rect(bx, by, 11, 4, '#1b1b22'); rect(bx + 3, by + 3, 6, 1, '#f4f4f0'); rect(bx + 11, by, 2, 3, '#1b1b22');
            rect(bx + 13, by + 1, 5, 2, '#ffcc29'); rect(bx + 12, by - 2, 6, 2, '#ff8a1a'); rect(bx + 12, by, 1, 1, '#ffffff');
            if (up) rect(bx + 2, by - 5, 8, 5, '#1b1b22'); else rect(bx + 2, by + 4, 8, 2, '#1b1b22'); }
        },
        mid(hy, sc) {
          eachX(320, sc * .38, 130, x => { const tx = x + 60, top = hy - Math.max(30, Math.min(90, hy - 48)); // crown reaches ~40px above top: keep it in the sky
            for (const s of [-1, 1]) for (let k = 0; k < 16; k++) { const w = Math.round((16 - k) * .9); rect(s < 0 ? tx - 6 - w : tx + 6, hy - 16 + k, w, 1, k < 2 ? '#efe0be' : '#b8a07a'); } // buttress roots
            blk(tx - 6, top, 12, hy - top, '#dccca8'); for (let k = 0; k < 9; k++) rect(tx - 3 + (k % 3) * 3, top + 10 + k * 10, 1, 5, '#a8946e'); // pale bark
            line(tx, top + 10, tx - 26, top - 4, '#c8b490', 2); line(tx, top + 12, tx + 28, top - 2, '#c8b490', 2);
            for (const [dx, dy, r] of [[-44, 0, 9], [44, 2, 9], [-30, -10, 14], [30, -8, 14], [-12, -22, 16], [14, -24, 16], [0, -10, 15]]) ball(tx + dx, top + dy, r, '#3f9a4a', '#173f20'); // crown
            for (const [bx, by] of [[-20, 0], [22, 2], [-9, 5]]) { disc(tx + bx, top + by + 4, 3, '#5a3a10'); disc(tx + bx, top + by + 4, 2, '#e0a030'); rect(tx + bx - 1, top + by + 3, 1, 1, '#ffe08a'); // honeycombs
              for (let q = 0; q < 3; q++) rect(tx + bx + Math.sin(t * 9 + q * 2) * 5, top + by + 6 + Math.cos(t * 7 + q) * 3, 1, 1, '#1b1b22'); } // bees
            for (let k = 0; k < 4; k++) { const lx = tx - 34 + k * 20; for (let q = 0; q < 26 + k * 6; q++) rect(lx + Math.sin(q * .2 + t + k) * 2, top + 4 + q, 1, 1, '#2f7a3a'); } // lianas
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .25) { for (let k = 0; k < 5; k++) { const a = k * 1.256 - 1.57; ball(x + 10 + Math.cos(a) * 6, ry - 5 + Math.sin(a) * 3, 4, '#c8303a', '#3a0810'); } // rafflesia
            disc(x + 10, ry - 5, 3, '#3a0810'); disc(x + 10, ry - 5, 2, '#7a1a1a'); for (const [dx, dy] of [[4, -7], [15, -6], [8, -2], [13, -3]]) rect(x + dx, ry + dy, 1, 1, '#ffe0d8'); }
          else if (p.k < .5) { line(x + 4, ry, x + 8, ry - 12, '#4f8a30'); for (let k = 0; k < 10; k++) { const w = Math.round(2 + Math.sin(k / 9 * 2.6) * 3); rect(x + 12 - w, ry - 12 + k, w * 2, 1, k < 2 ? '#c0402a' : k < 5 ? '#9ab84a' : '#7a9a3a'); } // pitcher plant
            rect(x + 10, ry - 15, 6, 2, '#8a2a20'); rect(x + 9, ry - 11, 1, 6, '#c8e070'); }
          else if (p.k < .72) { const fl = Math.abs(Math.sin(t * 9 + p.k * 20)), bx = x + 10, by = ry - 18 + Math.sin(t * 2 + p.k * 9) * 3, w = Math.max(1, Math.round(6 * fl)); // Rajah Brooke birdwing
            for (const sd of [-1, 1]) { const ex = sd < 0 ? bx - w : bx + 1; rect(ex, by - 4, w, 3, '#1b1b22'); rect(sd < 0 ? bx - w + 1 : bx + 1, by - 1, Math.max(1, w - 2), 3, '#1b1b22'); // forewing, hindwing
              if (w > 2) for (let q = 0; q < w - 1; q++) rect(sd < 0 ? bx - 1 - q : bx + 1 + q, by - 3 + (q & 1), 1, 1, '#3aff8a'); } // emerald band
            rect(bx, by - 4, 1, 6, '#3a2a1a'); rect(bx - 1, by - 6, 1, 2, '#3a2a1a'); rect(bx + 1, by - 6, 1, 2, '#3a2a1a');
            for (let k = 0; k < 8; k++) { rect(x + 4 + k, ry - k * .6, 1, 1, '#3f8a46'); rect(x + 16 - k, ry - k * .6, 1, 1, '#3f8a46'); } }
          else { for (const s of [-1, 1]) for (let k = 0; k < 9; k++) rect(x + 10 + s * k, ry - 16 + k * k / 6, 1, 2, k % 2 ? '#2f8a4e' : '#4fbe72'); rect(x + 9, ry - 16, 2, 16, '#5c4033'); } // fern
        } },
      { at: 5000, ms: 'Paya Bakau', en: 'Mangrove Swamp', top: '#5a4a9a', bot: '#ffb07a', dusk: true,
        // Sunset over still water: sun glitter, a perahu, back-lit mangroves full of fireflies (kelip-kelip).
        far(hy, sc) {
          const wy = hy - 26;
          for (let x = 0; x < W; x += 2) { const wx = x + sc * .06, h = 5 + Math.abs(Math.sin(wx * .07)) * 6 + Math.abs(Math.sin(wx * .23)) * 3; rect(x, wy - h, 2, h, '#5a3060'); }
          rect(-10, wy, W + 20, hy - wy, '#e8906a'); for (let j = 0; j < 5; j++) dith(-10, wy + 4 + j * 5, W + 20, 2, j < 2 ? '#d87a6a' : '#b8606a', j & 1);
          const sx = W * .78; for (let j = 0; j < 11; j++) { const w = 16 - j + Math.sin(t * 3 + j) * 4; rect(sx - w / 2 + Math.sin(t * 2 + j * 1.7) * 3, wy + 1 + j * 2, w, 1, '#ffe6a8'); } // sun glitter
          const bx = wrapX(140 - sc * .04 + t * 2, 30), by = wy + 3 + Math.round(Math.sin(t * 1.5)); // perahu + fisherman
          rect(bx, by, 16, 2, '#3a1e3a'); rect(bx + 2, by + 2, 12, 1, '#3a1e3a'); rect(bx + 4, by - 5, 2, 5, '#3a1e3a'); rect(bx + 3, by - 7, 4, 2, '#3a1e3a'); line(bx + 6, by - 4, bx + 14, by - 12, '#3a1e3a'); line(bx + 14, by - 12, bx + 15, by + 1, 'rgba(58,30,58,.5)');
          for (let k = 0; k < 4; k++) { const bx2 = wrapX(k * 90 + t * 10 - sc * .03, 10), by2 = 16 + k * 7 + Math.sin(t + k) * 2, f = Math.sin(t * 6 + k) > 0 ? 1 : 0; rect(bx2 - 3, by2 - f, 3, 1, '#4a2a5a'); rect(bx2, by2, 1, 1, '#4a2a5a'); rect(bx2 + 1, by2 - f, 3, 1, '#4a2a5a'); } // birds
        },
        mid(hy, sc) {
          eachX(260, sc * .38, 150, x => { for (let k = 0; k < 3; k++) { const tx = x + 20 + k * 48, base = hy - 1, top = base - 26 - k * 5;
            for (let r = -3; r <= 3; r++) { const ex = tx + r * 6; for (let s = 0; s <= 12; s++) { const u = s / 12; rect(tx + (ex - tx) * u, top + 10 + (base - top - 10) * u - Math.sin(u * Math.PI) * 4, 2, 1, '#3a2238'); } } // prop roots
            rect(tx - 1, top - 6, 3, 18, '#3a2238');
            for (const [dx, dy, r] of [[-11, -9, 10], [11, -9, 10], [0, -16, 12]]) { disc(tx + dx + 1, top + dy - 1, r, '#ff9a6a'); disc(tx + dx + 2, top + dy, r, '#3a2238'); } // rim-lit crown
            for (let l = 0; l < 7; l++) { const a = .5 + .5 * Math.sin(t * 3 + l * 2.3 + k); if (a > .35) { const fx = tx - 14 + hs(l + k * 9) * 28 + Math.sin(t + l) * 2, fy = top - 22 + hs(l * 5 + k) * 22; glow(fx, fy, 2, '#fff6a0', a * .4); rect(fx, fy, 1, 1, '#fffbd0'); } } } }); // fireflies
        },
        props(ry, sc, p, x) {
          if (p.k < .35) { const wave = Math.round(Math.sin(t * 4 + p.k * 8) * 2); pill(x + 5, ry - 6, 10, 5, '#3a6ad0', '#14204a'); rect(x + 7, ry - 8, 1, 2, '#1b1b22'); rect(x + 11, ry - 8, 1, 2, '#1b1b22'); // fiddler crab
            ball(x + 18, ry - 9 + wave, 3, '#ff7a2a', '#5a1a08'); rect(x + 15, ry - 6 + Math.round(wave / 2), 2, 1, '#ff7a2a'); for (let k = 0; k < 3; k++) rect(x + 5 + k * 3, ry - 1, 1, 1, '#14204a'); }
          else if (p.k < .65) { const hop = Math.round(Math.max(0, Math.sin(t * 2 + p.k * 6)) * 5); pill(x + 5, ry - 5 - hop, 13, 4, '#8a8a62', '#2a2a1a'); ball(x + 8, ry - 7 - hop, 2, '#a8a87a', '#2a2a1a'); rect(x + 8, ry - 8 - hop, 1, 1, '#1b1b22'); rect(x + 12, ry - 8 - hop, 3, 2, '#5a8ae0'); } // mudskipper
          else if (p.k < .85) { const peck = Math.sin(t * .8 + p.k * 9) > .8 ? 3 : 0; rect(x + 9, ry - 8, 1, 8, '#2a2a2a'); rect(x + 11, ry - 8, 1, 5, '#2a2a2a'); pill(x + 5, ry - 13, 10, 5, '#f8f4ee', '#5a5a6a'); // egret
            line(x + 13, ry - 12, x + 15, ry - 19 + peck, '#f8f4ee', 2); rect(x + 15, ry - 21 + peck, 3, 2, '#f8f4ee'); rect(x + 18, ry - 20 + peck, 3, 1, '#ffcc29'); }
        } },
      { at: 8000, ms: 'Terumbu Karang', en: 'Coral Reef', top: '#062a5a', bot: '#1a8ab8', noSky: true,
        // Sunlit reef: swaying light shafts, a manta gliding over, a living reef wall with a bait ball circling.
        far(hy, sc) {
          rays(hy, sc, '#e8fbff', .16, true);
          ridgeFill(hy, sc, .05, 10, 24, '#155a8a', .02); ridgeFill(hy, sc, .1, 8, 10, '#11507a', .03, '#2a78a8');
          const mx = wrapX(t * 9 - sc * .03, 30), my = 28 + Math.sin(t * .7) * 6; // manta ray
          for (let i = -15; i <= 15; i++) { const a = Math.abs(i), h = Math.max(1, Math.round((15 - a) * .3 + 1)), off = Math.round(Math.sin(t * 2 - a * .15) * a * .14); rect(mx + i, my - h / 2 + off, 1, h, '#1e3e5e'); if (a < 9) rect(mx + i, my + h / 2 + off - 1, 1, 1, '#9ab8d0'); }
          line(mx - 2, my + 2, mx - 14, my + 6, '#1e3e5e');
          for (let k = 0; k < 16; k++) { const age = (t * .25 + k / 16) % 1, x = wrapX(k * 53 - sc * .1, 2) + Math.sin(t * 3 + k) * 2; disc(x, hy - age * hy, k % 3 ? 1 : 2, 'rgba(220,250,255,.6)'); } // bubbles
        },
        mid(hy, sc) {
          eachX(280, sc * .38, 160, x => { const b = hy - 1;
            blob(x + 80, b, 46, 2, '#2a3e52'); blob(x + 80, b + 1, 44, 2, '#3a5468'); // reef rock
            for (let k = 0; k < 9; k++) { const a = -2.6 + k * .2 + Math.sin(t * 1.2) * .06; line(x + 22, b - 4, x + 22 + Math.cos(a) * 22, b - 4 + Math.sin(a) * 26, '#c05aa8'); } // sea fan
            const stag = (x0, y0, a, len, d) => { const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len; line(x0, y0, x1, y1, '#ffb347', 2); rect(x1, y1, 2, 2, '#ffe0a0'); if (d) { stag(x1, y1, a - .5, len * .7, d - 1); stag(x1, y1, a + .45, len * .7, d - 1); } };
            stag(x + 62, b - 14, -1.57, 10, 3); // staghorn
            ball(x + 104, b - 16, 11, '#e0a868', '#5a3010'); for (let k = -7; k <= 7; k += 3) for (let i = -8; i < 8; i += 2) rect(x + 104 + i, b - 16 + k + Math.round(Math.sin(i * .9 + k) * 1), 1, 1, '#a8703a'); // brain coral
            for (let k = 0; k < 3; k++) { const h = 14 + k * 5; rect(x + 128 + k * 5, b - 10 - h, 4, h, '#ff7a3a'); rect(x + 128 + k * 5, b - 10 - h, 1, h, '#ffb07a'); rect(x + 129 + k * 5, b - 10 - h, 2, 2, '#5a1a08'); } // tube sponges
            for (let k = 0; k < 18; k++) { const a = t * 1.4 + k * .35, fx = x + 80 + Math.cos(a) * (18 + (k % 3) * 4), fy = b - 62 + Math.sin(a) * 8 + (k % 3) * 2, dir = Math.sin(a) > 0 ? -1 : 1; // bait ball
              rect(fx, fy, 3, 1, '#d8f0ff'); rect(fx + (dir > 0 ? 3 : -1), fy, 1, 1, '#7ab8d8'); }
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .3) { for (let k = 0; k < 9; k++) { const a = (k - 4) * .22 + Math.sin(t * 2 + k) * .18; const ex = x + 10 + Math.sin(a) * 11, ey = ry - 2 - Math.cos(a) * 11; line(x + 10, ry - 2, ex, ey, '#ff8fb0'); rect(ex, ey, 2, 2, '#ffd0e0'); } // anemone
            const cf = Math.round(Math.sin(t * 2 + p.k * 5) * 4); pill(x + 7 + cf, ry - 17, 8, 5, '#ff7a1a', '#3a1404'); rect(x + 9 + cf, ry - 17, 1, 5, '#ffffff'); rect(x + 12 + cf, ry - 17, 1, 5, '#ffffff'); rect(x + 13 + cf, ry - 16, 1, 1, '#1b1b22'); }
          else if (p.k < .5) { const o = Math.round(1 + Math.sin(t * 1.5 + p.k * 9)); ball(x + 10, ry - 4, 6, '#b8c0c8', '#2a3038'); for (let i = -4; i < 5; i++) rect(x + 10 + i, ry - 5 + (i & 1), 1, o + 1, '#2aa0ff'); } // giant clam
          else if (p.k < .68) { for (let k = 0; k < 5; k++) { const a = k * 1.256 - 1.57; line(x + 10, ry - 5, x + 10 + Math.cos(a) * 6, ry - 5 + Math.sin(a) * 5, '#ff6a2a', 2); } ball(x + 10, ry - 5, 2, '#ff8a4a', '#5a1a08'); } // starfish
          else for (let k = 0; k < 4; k++) for (let i = 0; i < 16; i++) rect(x + 3 + k * 5 + Math.round(Math.sin(i * .35 + t * 2 + k) * 2), ry - i, 2, 1, k % 2 ? '#3a9a5a' : '#2f7a46'); // seagrass
        } },
      { at: 10500, ms: 'Tubuh Manusia', en: 'Human Body', top: '#1a0410', bot: '#6a1424', noSky: true,
        // Inside an artery: heartbeat trace, a beating heart ahead, red cells tumbling past, immune cells on patrol.
        far(hy, sc) {
          for (let x = 0; x < W; x += 2) { const wx = x + sc * .08, y = 8 + Math.sin(wx * .03) * 3 + Math.sin(wx * .09) * 1.5; rect(x, 0, 2, y, '#4a0a18'); rect(x, y, 2, 2, '#8a2234'); } // vessel wall above
          const ey = Math.max(30, hy * .32); // ECG trace
          for (let x = 0; x < W; x++) { const ph = (x + t * 70) % 110, y = ey - (ph > 40 && ph < 46 ? (ph < 43 ? -3 : 14 - (ph - 43) * 6) : ph > 60 && ph < 72 ? Math.sin((ph - 60) / 12 * Math.PI) * 3 : ph > 28 && ph < 36 ? Math.sin((ph - 28) / 8 * Math.PI) * 2 : 0); glow(x, y, 1, '#3aff8a', .12); rect(x, y, 1, 1, '#6affa8'); }
          for (const [n, f, r, c, sp] of [[10, .05, 3, '#7a1a2a', 25], [8, .1, 4, '#a8202e', 45]]) for (let k = 0; k < n; k++) { const x = wrapX(k * 71 - t * sp - sc * f, 10), y = ey + 10 + (k * 23) % Math.max(20, hy - ey - 30); rbc(x, y, r, t * 1.5 + k, c); }
          ridgeFill(hy, sc, .2, 4, 3, '#4a0a18', .03, '#8a2234'); // vessel floor
        },
        mid(hy, sc) {
          eachX(300, sc * .3, 70, x => { const s = 1 + heartBeat() * .1, hx = x + 35, hy0 = hy - 50;
            glow(hx, hy0, 26 * s, '#ff3a5a', .1 + heartBeat() * .12);
            rect(hx - 6, hy0 - 30 * s, 5, 16 * s, '#c8283a'); rect(hx - 6, hy0 - 30 * s, 1, 16 * s, '#ff7a8a'); rect(hx + 2, hy0 - 28 * s, 5, 14 * s, '#3a5ad0'); rect(hx + 2, hy0 - 28 * s, 1, 14 * s, '#7a9aff'); // aorta, vena cava
            for (let v = -15; v <= 15; v++) for (let u = -16; u <= 16; u++) { const X = u / (14 * s), Y = -v / (14 * s) + .25, f = (X * X + Y * Y - 1) ** 3 - X * X * Y ** 3; if (f > 0) continue;
              const X2 = (u + 1) / (14 * s), Y2 = -(v - 1) / (14 * s) + .25, edge = (X2 * X2 + Y2 * Y2 - 1) ** 3 - X2 * X2 * Y2 ** 3 > 0;
              rect(hx + u, hy0 + v, 1, 1, edge ? '#4a0812' : u + v < -12 ? '#ff6a7a' : u - v > 10 ? '#8a1424' : '#d02a3e'); }
            line(hx - 4, hy0 - 6, hx + 2, hy0 + 8, '#ffb0a0'); line(hx + 2, hy0 + 8, hx + 1, hy0 + 12, '#ffb0a0'); // coronary artery
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .3) { for (const [dx, dy, k] of [[0, 0, 0], [8, -5, 1], [4, -10, 2]]) rbc(x + 6 + dx, ry - 6 + dy, 5, t + p.k * 9 + k, '#c8283a'); } // red cells
          else if (p.k < .55) { const wob = Math.sin(t * 2 + p.k * 7); blob(x + 10, ry - 9, 8 + wob * .5, p.k * 9 + t * .5, '#6a5a8a'); blob(x + 10, ry - 9, 7 + wob * .5, p.k * 9 + t * .5, '#e8e0f4'); // white blood cell
            for (const [dx, dy] of [[-3, -1], [1, -3], [3, 1]]) ball(x + 10 + dx, ry - 9 + dy, 2, '#8a5ac0', '#3a1a5a'); }
          else if (p.k < .75) { const bx = x + 10, by = ry - 14 + Math.sin(t * 2 + p.k * 5) * 3, a = t + p.k * 6; // antibody (Y)
            for (const s of [-1, 1]) line(bx, by, bx + s * 4 + Math.sin(a) , by - 5, '#ffd23f'); line(bx, by, bx, by + 6, '#ffd23f'); rect(bx - 5 + Math.sin(a), by - 6, 2, 2, '#fff2a0'); rect(bx + 4 + Math.sin(a), by - 6, 2, 2, '#fff2a0'); }
          else { for (let k = 0; k < 4; k++) ball(x + 6 + k * 3, ry - 3 - (k % 2) * 2, 1, '#e8a8c8', '#5a1a3a'); } // platelets
        } },
    ],
    kimia: [
      { at: 0, ms: 'Zaman Alkimia', en: 'Age of Alchemy', top: '#1c1440', bot: '#7a4a7a', night: true,
        // Moonlit alchemy: a stone tower with a glowing alembic in its window, coloured smoke, drifting gold sigils.
        far(hy, sc) {
          for (let k = 0; k < 6; k++) { const x = wrapX(k * 97 - sc * .02 + t * 3, 10), y = 14 + (k * 29) % Math.max(20, hy * .45) + Math.sin(t + k) * 3, a = .25 + .2 * Math.sin(t * 1.5 + k), c = '#ffd86a'; // alchemical sigils
            const g = cx.globalAlpha; cx.globalAlpha = g * a;
            if (k % 3 === 0) { disc(x, y, 4, c); disc(x, y, 3, '#2a1a4a'); rect(x, y, 1, 1, c); } // sun / gold
            else if (k % 3 === 1) { for (let j = 0; j < 7; j++) { rect(x - j / 2, y + j - 3, 1, 1, c); rect(x + j / 2, y + j - 3, 1, 1, c); } rect(x - 3, y + 3, 7, 1, c); } // fire triangle
            else { disc(x, y, 3, c); disc(x, y, 2, '#2a1a4a'); rect(x, y + 3, 1, 4, c); rect(x - 2, y + 5, 5, 1, c); rect(x - 2, y - 5, 1, 2, c); rect(x + 2, y - 5, 1, 2, c); } // mercury
            cx.globalAlpha = g; }
          for (let x = 0; x < W; x += 2) { const wx = x + sc * .05, h = 10 + Math.abs(Math.sin(wx * .04)) * 8 + ((wx * .2 | 0) % 5 === 0 ? 8 : 0); rect(x, hy - h, 2, h, '#2a1e44'); if (((wx * .5) | 0) % 13 === 0) rect(x, hy - h + 3, 1, 2, '#ffc86a'); } // old town, lit windows
        },
        mid(hy, sc) {
          eachX(300, sc * .34, 110, x => { const c0 = x + 50, b = hy - 1, th = Math.min(84, hy - 16), w = 34;
            for (let j = 0; j < th; j++) { const y = b - th + j; rect(c0 - w / 2, y, w, 1, '#5a5070'); rect(c0 - w / 2, y, 3, 1, '#7a7090'); rect(c0 + w / 2 - 5, y, 5, 1, '#3a3050'); if (j % 6 === 0) for (let q = c0 - w / 2 + ((j / 6) % 2) * 4; q < c0 + w / 2; q += 8) rect(q, y, 1, 6, '#4a4060'); } // stone courses
            for (let k = 0; k < 14; k++) rect(c0 - w / 2 - 3 + k, b - th - 12 + Math.abs(k - 7) * 1.6, w + 6 - k * 2, 1, k % 3 ? '#3a2a5a' : '#2a1e44'); // conical roof
            for (let k = 0; k < 5; k++) rect(c0 - 22 + k * 11, b - th - 2, 6, 4, '#5a5070'); // crenels
            const wy = b - th + 22, fl = .6 + .4 * Math.sin(t * 7); glow(c0, wy, 16, '#7aff9a', .12 + fl * .08);
            disc(c0, wy, 9, '#1a1030'); disc(c0, wy, 8, '#ffcc6a'); rect(c0 - 8, wy, 16, 1, '#3a2a1a'); rect(c0, wy - 8, 1, 16, '#3a2a1a'); // round window
            ball(c0 - 2, wy + 3, 3, '#4aff8a', '#0a3a1a'); rect(c0 - 2, wy - 3, 1, 3, '#a8e8c0'); line(c0 - 2, wy - 3, c0 + 5, wy - 1, '#a8e8c0'); // alembic
            rect(c0 + 10, b - th - 22, 5, 14, '#4a4060'); for (let k = 0; k < 6; k++) { const age = (t * .4 + k / 6) % 1; const g = cx.globalAlpha; cx.globalAlpha = g * (1 - age) * .6; disc(c0 + 12 + Math.sin(age * 6 + k) * 4 + age * 10, b - th - 24 - age * 30, 2 + age * 4, ['#8a5aff', '#4aff9a', '#ff6ad8'][k % 3]); cx.globalAlpha = g; } // coloured smoke
            for (let k = 0; k < 3; k++) { const dy = b - th + 44 + k * 14; if (dy < b - 6) { rect(c0 - 4 + (k % 2) * 8, dy, 4, 6, '#ffc86a'); rect(c0 - 4 + (k % 2) * 8, dy, 4, 1, '#3a2a1a'); } } // slit windows
            rect(c0 - 5, b - 12, 10, 12, '#2a1a10'); disc(c0, b - 12, 5, '#2a1a10'); rect(c0 - 4, b - 11, 8, 11, '#5a3a20'); // door
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .3) { glow(x + 10, ry - 8, 10, '#4aff8a', .15); ball(x + 10, ry - 5, 6, '#3a3a48', '#0a0a10'); rect(x + 4, ry - 10, 13, 2, '#5a5a6a'); rect(x + 5, ry - 11, 11, 1, '#4aff8a'); // cauldron
            for (let k = 0; k < 4; k++) { const age = (t * .8 + k / 4) % 1; rect(x + 6 + k * 3 + Math.sin(age * 8) * 1.5, ry - 12 - age * 12, age > .7 ? 2 : 1, age > .7 ? 2 : 1, '#8affb0'); } for (const dx of [5, 14]) rect(x + dx, ry - 1, 2, 1, '#ff7a1c'); }
          else if (p.k < .55) { for (const [dx, h, c] of [[4, 10, '#b88aff'], [9, 15, '#d0a8ff'], [14, 8, '#9a6aff']]) { for (let i = 0; i < h; i++) { const w = Math.max(1, Math.round(3 - Math.max(0, i - h + 3))); rect(x + dx - w / 2, ry - i, w / 2 + .5, 1, lite(c, .2)); rect(x + dx, ry - i, w / 2, 1, dark(c, .2)); } glow(x + dx, ry - h / 2, 4, c, .2); } } // amethyst crystals
          else if (p.k < .78) { blk(x + 2, ry - 4, 16, 4, '#7a3a2a'); blk(x + 3, ry - 8, 14, 4, '#2a4a7a'); blk(x + 4, ry - 11, 12, 3, '#3a6a3a'); rect(x + 12, ry - 17, 2, 6, '#f4ecd8'); const f = Math.sin(t * 12 + p.k * 9) > 0; glow(x + 13, ry - 19, 5, '#ffc86a', .3); rect(x + 13, ry - 19 - (f ? 1 : 0), 1, 2, '#ffd23f'); } // books + candle
          else { ball(x + 10, ry - 4, 5, '#8a8a92', '#2a2a30'); rect(x + 6, ry - 6, 9, 1, '#4a4a52'); line(x + 12, ry - 5, x + 17, ry - 13, '#b8a080', 2); } // mortar & pestle
        } },
      { at: 2000, ms: 'Makmal Sekolah', en: 'School Lab', top: '#d8ecf4', bot: '#f4f6f0', noSky: true,
        // Bright school lab: tiled wall, a periodic-table poster, sunlit windows, reagent shelves, a titration in progress.
        far(hy, sc) {
          for (let y = 4; y < hy; y += 6) rect(-10, y, W + 20, 1, '#c8dce6'); // tile lines
          eachX(0, sc * .12, 260, x => { const S = Math.max(.6, Math.min(1, (hy - 30) / 80));
            for (const wx of [x + 10, x + 190]) { const ww = 46, wh = Math.round(40 * S); rect(wx - 2, 10, ww + 4, wh + 4, '#6a8aa8'); rect(wx, 12, ww, wh, '#a8e0ff'); rect(wx, 12 + wh * .6, ww, wh * .4, '#c8f0d0'); for (let k = 0; k < 3; k++) ball(wx + 8 + k * 15, 12 + wh * .62, 6, '#4aa84a', '#1f5a24'); rect(wx + ww / 2 - 1, 12, 2, wh, '#6a8aa8'); rect(wx, 12 + wh / 2, ww, 2, '#6a8aa8'); }
            const px = x + 72, py = 12; rect(px - 2, py - 2, 104, 52 * S + 4, '#2a3a5a'); rect(px, py, 100, 52 * S, '#f8f8f4'); // periodic table
            const cols = ['#ff8a8a', '#ffc06a', '#ffe86a', '#8ae08a', '#6ad8e8', '#8aa8ff', '#c88aff'];
            for (let r = 0; r < 7; r++) for (let c = 0; c < 18; c++) { if (r === 0 && c > 0 && c < 17) continue; if ((r === 1 || r === 2) && c > 1 && c < 12) continue; const cs = Math.max(3, Math.round(5 * S)); rect(px + 2 + c * 5.4, py + 2 + r * (cs + 1), 4, cs, cols[c < 2 ? 0 : c < 12 ? 1 + (c % 2) : c < 17 ? 3 + (c - 12) % 3 : 6]); } });
          eachX(400, sc * .2, 130, x => { const sy = hy - 44; for (const yy of [sy, sy + 20]) { rect(x, yy + 14, 120, 3, '#8a6a4a'); rect(x, yy + 14, 120, 1, '#c8a078'); // reagent shelves
            for (let k = 0; k < 9; k++) { const c = ['#e83a3a', '#3a8ae8', '#ffd23f', '#4ac86a', '#b86aff', '#ff8a3a'][(k + yy) % 6], h = 8 + (k * 3) % 5; rect(x + 4 + k * 13, yy + 14 - h, 8, h, '#e8f0f4'); rect(x + 5 + k * 13, yy + 14 - h + 3, 6, h - 3, c); rect(x + 5 + k * 13, yy + 14 - h + 3, 1, h - 3, lite(c, .5)); rect(x + 6 + k * 13, yy + 12 - h, 4, 2, '#4a4a52'); } } });
          rect(-10, hy - 8, W + 20, 8, '#4a6a7a'); rect(-10, hy - 8, W + 20, 1, '#8aaaba'); // bench edge
        },
        mid(hy, sc) {
          eachX(300, sc * .38, 130, x => { const b = hy - 2;
            rect(x, b - 30, 1, 30, '#5a5a62'); rect(x - 6, b - 2, 14, 2, '#3a3a42'); rect(x, b - 26, 18, 1, '#8a8a92'); // retort stand + clamp
            rect(x + 16, b - 56, 3, 30, '#eef6fa'); rect(x + 17, b - 50, 1, 22, '#c8e8ff'); for (let k = 0; k < 6; k++) rect(x + 15, b - 54 + k * 5, 1, 1, '#4a4a52'); rect(x + 17, b - 26, 1, 3, '#4a4a52'); // burette
            const drip = (t * 1.2) % 1; rect(x + 17, b - 22 + drip * 8, 1, 1, '#c8e8ff');
            const pink = .5 + .5 * Math.sin(t * .8); for (let i = 0; i < 14; i++) { const w = Math.round(2 + i * .7); rect(x + 18 - w, b - 14 + i, w * 2, 1, i < 4 ? '#eef6fa' : mix('#f4f8ff', '#ff6ad0', pink * .8)); } rect(x + 16, b - 18, 4, 4, '#eef6fa'); // conical flask turning pink
            rect(x + 38, b - 14, 8, 14, '#3a3a42'); const f = Math.sin(t * 20) > 0; glow(x + 42, b - 18, 6, '#6aa8ff', .25); for (let i = 0; i < 8; i++) rect(x + 40 + (i % 2) * (f ? 1 : 0), b - 15 - i, 4 - i * .4, 1, i < 3 ? '#3a6aff' : '#a8d0ff'); // Bunsen burner
            rect(x + 32, b - 26, 20, 2, '#8a8a92'); rect(x + 36, b - 36, 12, 10, '#eef6fa'); rect(x + 37, b - 32, 10, 6, '#ffb84a'); for (let k = 0; k < 3; k++) { const age = (t + k / 3) % 1; rect(x + 38 + k * 3, b - 32 - age * 6, 1, 1, '#ffe8b0'); } // beaker heating on gauze
            rect(x + 62, b - 10, 30, 10, '#c8a078'); rect(x + 62, b - 10, 30, 1, '#e8c098'); for (let k = 0; k < 6; k++) { const c = ['#e83a3a', '#3a8ae8', '#ffd23f', '#4ac86a', '#b86aff', '#ff8a3a'][k]; rect(x + 64 + k * 5, b - 22, 3, 14, '#eef6fa'); rect(x + 64 + k * 5, b - 14 + (k % 3), 3, 6 - (k % 3), c); } // test-tube rack
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .3) { pill(x + 6, ry - 18, 7, 18, '#e83a3a', '#5a0a0a'); rect(x + 7, ry - 21, 5, 3, '#2a2a32'); line(x + 11, ry - 20, x + 16, ry - 14, '#2a2a32'); rect(x + 7, ry - 12, 5, 3, '#f4f4f0'); } // fire extinguisher
          else if (p.k < .55) { rect(x + 5, ry - 8, 10, 2, '#3a3a42'); rect(x + 6, ry - 6, 1, 6, '#5a5a62'); rect(x + 13, ry - 6, 1, 6, '#5a5a62'); pill(x + 3, ry - 11, 14, 3, '#3a8ae8', '#14305a'); } // lab stool
          else if (p.k < .78) { rect(x + 3, ry - 14, 14, 14, '#2aa84a'); rect(x + 4, ry - 13, 12, 12, '#3ac85a'); rect(x + 9, ry - 11, 2, 8, '#ffffff'); rect(x + 6, ry - 8, 8, 2, '#ffffff'); } // first-aid sign
          else { rect(x + 8, ry - 10, 4, 10, '#8a8a92'); rect(x + 8, ry - 10, 8, 2, '#8a8a92'); rect(x + 14, ry - 9, 2, 3, '#ffd23f'); } // gas tap
        } },
      { at: 5000, ms: 'Industri Kimia', en: 'Chemical Industry', top: '#2a2a5a', bot: '#ff9a5a', dusk: true,
        // Refinery at twilight: towers glittering with work lights, a flare stack burning, spheres and a steaming cooling tower.
        far(hy, sc) {
          eachX(0, sc * .1, 300, x => { const S = Math.min(1, (hy - 14) / 90);
            for (const [cx1, w, h] of [[30, 10, 70], [52, 8, 56], [70, 12, 80], [96, 7, 48], [240, 9, 64]]) { const H = Math.round(h * S); rect(x + cx1, hy - H, w, H, '#3a3a6a'); rect(x + cx1, hy - H, 1, H, '#6a6a9a');
              for (let j = 6; j < H; j += 8) { rect(x + cx1 - 2, hy - H + j, w + 4, 1, '#2a2a4a'); if (hs(cx1 + j) > .3) rect(x + cx1 + (j % 3), hy - H + j - 1, 1, 1, '#ffe8a0'); } rect(x + cx1 + w / 2, hy - H - 6, 1, 6, '#2a2a4a'); }
            const fx = x + 150, fh = Math.round(96 * S); rect(fx, hy - fh, 3, fh, '#3a3a6a'); const fl = Math.sin(t * 11) * Math.sin(t * 17); glow(fx + 1, hy - fh - 6, 14, '#ff8a2a', .25 + fl * .08); // flare stack
            for (let i = 0; i < 9; i++) rect(fx + 1 - (4 - i / 2) / 2 + Math.sin(t * 9 + i) * (i / 4), hy - fh - 2 - i, Math.max(1, 4 - i / 2.5), 1, i < 3 ? '#fff6c8' : i < 6 ? '#ffc84a' : '#ff6a2a');
            for (let i = 0; i < 26; i++) rect(x + 20 + i * 11, hy - 26 * S, 1, 26 * S, '#2a2a4a'); rect(x + 20, hy - 26 * S, 290, 2, '#2a2a4a'); // pipe rack
          });
        },
        mid(hy, sc) {
          eachX(300, sc * .38, 170, x => { const b = hy - 1, S = Math.min(1, (hy - 14) / 90);
            for (const [sx, r] of [[22, 16], [60, 13]]) { const R = Math.round(r * S + 4); for (const lx of [-R * .6, R * .6]) rect(x + sx + lx, b - R, 2, R, '#5a5a7a'); ball(x + sx, b - R - R * .6, R, '#e8e8f0', '#2a2a4a'); rect(x + sx - 1, b - R * 2.6 - 3, 2, 3, '#ff4d5e'); } // storage spheres
            const tx = x + 120, tw = Math.round(44 * S), tH = Math.round(58 * S); for (let j = 0; j < tH; j++) { const u = j / tH, w = Math.round(tw * (.27 + .5 * (u - .3) ** 2)) /* hyperboloid: waist high, flared base */; rect(tx - w, b - tH + j, w * 2, 1, j % 9 ? '#b8b8c8' : '#9898a8'); rect(tx - w, b - tH + j, 2, 1, '#e8e8f4'); rect(tx + w - 4, b - tH + j, 4, 1, '#7a7a90'); } // cooling tower
            for (let k = 0; k < 7; k++) { const age = (t * .2 + k / 7) % 1, g = cx.globalAlpha; cx.globalAlpha = g * (1 - age) * .55; disc(tx + Math.sin(age * 4 + k) * 4 + age * 14, b - tH - 4 - age * 40, 6 + age * 12, '#f4eef0'); cx.globalAlpha = g; } // steam
            for (let k = 0; k < 4; k++) { rect(x + 30 + k * 4, b - 6 - k * 3, 60, 2, ['#c8a040', '#4a8ac8', '#c84a4a', '#8a8a9a'][k]); } // coloured pipes
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .35) { pill(x + 1, ry - 14, 9, 14, '#3a6ac8', '#0a1a3a'); pill(x + 11, ry - 14, 9, 14, '#e8c040', '#3a2a08'); rect(x + 3, ry - 9, 5, 3, '#f4f4f0'); rect(x + 13, ry - 9, 5, 3, '#1b1b22'); } // drums
          else if (p.k < .6) { rect(x + 2, ry - 10, 20, 3, '#8d99ae'); rect(x + 2, ry - 10, 20, 1, '#c8d0dc'); rect(x + 10, ry - 16, 3, 6, '#8d99ae'); disc(x + 11, ry - 18, 3, '#e63946'); rect(x + 9, ry - 18, 5, 1, '#ff8a8a'); } // valve wheel
          else if (p.k < .8) { for (let k = 0; k < 6; k++) rect(x + 4 + k * 2, ry - 14 + k * 2, 2, 14 - k * 2, k % 2 ? '#ffd23f' : '#1b1b22'); rect(x + 3, ry - 1, 14, 1, '#3a3a42'); } // hazard barrier
          else { tri(x + 10, ry, 12, 16, '#ffd23f'); rect(x + 9, ry - 8, 2, 5, '#1b1b22'); rect(x + 9, ry - 2, 2, 1, '#1b1b22'); } // warning sign
        } },
      { at: 8000, ms: 'Elektrokimia', en: 'Electrochemistry', top: '#060a24', bot: '#1a2a6a', night: true,
        // Neon night: pylons crackling, a Daniell cell with electrons racing through the wire, an electrolysis tank fizzing 2:1.
        far(hy, sc) {
          eachX(0, sc * .08, 200, x => { const S = Math.min(1, (hy - 14) / 90), ph = Math.round(70 * S);
            for (const px of [x + 30, x + 150]) { line(px - 10, hy, px - 2, hy - ph, '#2a3a6a'); line(px + 10, hy, px + 2, hy - ph, '#2a3a6a'); for (let j = 10; j < ph; j += 10) line(px - 10 + j / ph * 8, hy - j, px + 10 - j / ph * 8, hy - j - 8, '#22305a'); rect(px - 14, hy - ph + 8, 28, 2, '#2a3a6a'); rect(px - 10, hy - ph, 20, 2, '#2a3a6a'); } // pylons
            for (const dy of [8, 0]) for (let k = 0; k <= 30; k++) { const u = k / 30; rect(x + 30 + u * 120, hy - ph + dy + 2 + Math.sin(u * Math.PI) * 10, 1, 1, '#3a5aa8'); } // sagging cables
            if (Math.sin(t * 3 + x) > .92) { let px = x + 30 + 14, py = hy - ph + 9; for (let k = 0; k < 8; k++) { const nx = px + 3 + Math.random() * 3, ny = py + (Math.random() - .5) * 5; line(px, py, nx, ny, '#c8f0ff'); px = nx; py = ny; } glow(x + 44, hy - ph + 9, 8, '#6ad8ff', .3); } // arc
          });
        },
        mid(hy, sc) {
          eachX(300, sc * .38, 170, x => { const b = hy - 1, S = Math.min(1, (hy - 14) / 90), bh = Math.round(30 * S);
            for (const [bx, c, metal] of [[0, '#3a7aff', '#d89050'], [44, '#8aa8c8', '#a8a8b0']]) { glow(x + bx + 15, b - bh / 2, 16, c, .12); rect(x + bx, b - bh, 30, bh, '#9ab8d8'); rect(x + bx + 1, b - bh + 6, 28, bh - 7, c); rect(x + bx + 1, b - bh + 6, 28, 1, lite(c, .5)); rect(x + bx + 1, b - bh, 1, bh, '#e8f6ff'); rect(x + bx + 12, b - bh - 10, 6, bh + 4, metal); rect(x + bx + 12, b - bh - 10, 1, bh + 4, lite(metal, .5)); } // Daniell cell: Zn | Cu
            for (let k = 0; k < 18; k++) rect(x + 18 + k, b - bh + 2 - Math.sin(k / 17 * Math.PI) * 6, 1, 3, '#e8e8f0'); // salt bridge
            const wy = b - bh - 22; line(x + 15, b - bh - 10, x + 15, wy, '#ffb84a'); line(x + 15, wy, x + 59, wy, '#ffb84a'); line(x + 59, wy, x + 59, b - bh - 10, '#ffb84a');
            glow(x + 37, wy, 6, '#fff4a0', .35); ball(x + 37, wy - 3, 3, '#fff8c0', '#8a6a10'); // bulb lit
            for (let k = 0; k < 6; k++) { const u = ((t * .5 + k / 6) % 1) * 88; const ex = u < 12 ? x + 15 : u < 56 ? x + 15 + (u - 12) : x + 59, ey = u < 12 ? b - bh - 10 - u : u < 56 ? wy : wy + (u - 56); rect(ex - 1, ey - 1, 2, 2, '#6affff'); } // electrons, Zn to Cu
            const ex = x + 100, ew = 56; glow(ex + ew / 2, b - bh / 2, 22, '#6a8aff', .1); rect(ex, b - bh, ew, bh, '#9ab8d8'); rect(ex + 1, b - bh + 4, ew - 2, bh - 5, '#2a4aa8'); rect(ex + 1, b - bh, 1, bh, '#e8f6ff'); // electrolysis tank
            for (const [dx, n] of [[14, 6], [40, 3]]) { rect(ex + dx, b - bh - 8, 3, bh + 4, '#c8c8d0'); for (let k = 0; k < n; k++) { const age = (t * .9 + k / n) % 1; disc(ex + dx + 1 + Math.sin(age * 9 + k) * 2, b - 4 - age * (bh - 8), 1, '#e8f6ff'); } } // H2 : O2 = 2 : 1
            rect(ex + 6, b - bh - 16, 6, 5, '#3a3a42'); rect(ex + 6, b - bh - 16, 6, 1, '#e63946'); line(ex + 9, b - bh - 11, ex + 15, b - bh - 8, '#ff5a5a'); line(ex + 11, b - bh - 13, ex + 41, b - bh - 8, '#1b1b22'); // battery
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .35) { pill(x + 3, ry - 6, 16, 6, '#3a3a42', '#0a0a10'); rect(x + 3, ry - 6, 5, 6, '#e8c040'); rect(x + 19, ry - 4, 2, 2, '#c8c8d0'); rect(x + 11, ry - 5, 3, 1, '#e8e8f0'); } // AA battery
          else if (p.k < .6) { const on = Math.sin(t * 2 + p.k * 9) > -.5; rect(x + 8, ry - 6, 5, 6, '#8a8a92'); if (on) glow(x + 10, ry - 11, 8, '#fff4a0', .3); ball(x + 10, ry - 11, 4, on ? '#fff8c0' : '#c8c8d0', '#4a4a32'); rect(x + 9, ry - 11, 1, 3, '#ffb84a'); } // bulb
          else if (p.k < .82) { for (let k = 0; k < 6; k++) { disc(x + 5 + k * 2, ry - 8, 5, '#c87a3a'); disc(x + 5 + k * 2, ry - 8, 4, '#2a1a10'); } rect(x + 3, ry - 2, 16, 2, '#5a5a62'); } // copper coil
          else { rect(x + 4, ry - 12, 12, 12, '#ffd23f'); rect(x + 4, ry - 12, 12, 1, '#fff6a0'); line(x + 11, ry - 11, x + 8, ry - 6, '#1b1b22'); line(x + 8, ry - 6, x + 12, ry - 6, '#1b1b22'); line(x + 12, ry - 6, x + 9, ry - 1, '#1b1b22'); } // high-voltage sign
        } },
      { at: 10500, ms: 'Polimer & Bahan', en: 'Polymers & Materials', top: '#140a32', bot: '#ff5aa8', night: true, noSky: true,
        // Synthwave materials lab: a glowing graphene floor, a rotating ball-and-stick molecule, a polymer chain rippling.
        far(hy, sc) {
          const hz = hy - 30, sr = Math.min(34, hz * .55), sx = W * .7; glow(sx, hz - 4, sr + 10, '#ff8ad8', .15); // striped synthwave sun
          for (let dy = -sr; dy <= 0; dy++) { const y = hz - 2 + dy, gap = dy > -sr * .55 && ((dy + 99) % 5) < 1 + (dy + sr) / sr * 2; if (gap) continue; const w = Math.sqrt(sr * sr - dy * dy); rect(sx - w, y, w * 2, 1, mix('#ffe86a', '#ff4aa8', (dy + sr) / sr)); }
          for (let j = 0; j < 10; j++) { const y = hz + Math.round((j / 10) ** 2 * 30); rect(-10, y, W + 20, 1, j < 3 ? '#8a3aa8' : '#ff6ad8'); } // perspective floor lines
          for (let k = -16; k <= 16; k++) { const x0 = W / 2 + k * 14 - ((sc * .3) % 14); line(W / 2 + (x0 - W / 2) * .25, hz, x0 + (x0 - W / 2) * 1.6, hy, '#8a3aa8'); }
          for (let r = 0; r < 4; r++) for (let q = 0; q < Math.ceil(W / 18) + 2; q++) { const hxp = q * 18 + (r % 2) * 9 - ((sc * .05) % 18), hyp = 14 + r * 15; const g = cx.globalAlpha; cx.globalAlpha = g * .25; // graphene lattice in the sky
            for (let a = 0; a < 6; a++) line(hxp + Math.cos(a * 1.047) * 6, hyp + Math.sin(a * 1.047) * 6, hxp + Math.cos((a + 1) * 1.047) * 6, hyp + Math.sin((a + 1) * 1.047) * 6, '#6ad8ff'); cx.globalAlpha = g; }
        },
        mid(hy, sc) {
          eachX(260, sc * .34, 180, x => { const c0 = x + 50, cy0 = hy - Math.min(56, hy * .5), R = Math.min(18, hy * .2), ay = t * .8, ax = .4; // rotating molecule (methane-ish + chain)
            const atoms = [[0, 0, 0, 1], [1, 1, 1, 0], [-1, -1, 1, 0], [-1, 1, -1, 0], [1, -1, -1, 0]].map(([X, Y, Z, big]) => { const x1 = X * Math.cos(ay) - Z * Math.sin(ay), z1 = X * Math.sin(ay) + Z * Math.cos(ay), y1 = Y * Math.cos(ax) - z1 * Math.sin(ax), z2 = Y * Math.sin(ax) + z1 * Math.cos(ax); return { x: c0 + x1 * R * .7, y: cy0 + y1 * R * .7, z: z2, big }; });
            glow(c0, cy0, R * 1.6, '#ff6ad8', .1);
            for (const a of atoms.slice(1)) line(atoms[0].x, atoms[0].y, a.x, a.y, '#e8e8f0', 2);
            for (const a of [...atoms].sort((p, q) => p.z - q.z)) ball(a.x, a.y, a.big ? 6 : 3 + a.z * .5, a.big ? '#3a3a48' : '#f4f4f8', '#140a32');
            for (let k = 0; k < 14; k++) { const px = x + 90 + k * 6, py = hy - 22 + Math.sin(k * .9 + t * 2) * 5, py2 = hy - 22 + Math.sin((k + 1) * .9 + t * 2) * 5; if (k < 13) line(px, py, px + 6, py2, '#c8c8e0'); ball(px, py, k % 4 === 0 ? 3 : 2, k % 4 === 0 ? '#ff4a5a' : '#3a3a48', '#140a32'); } // polymer chain
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .3) { pill(x + 6, ry - 18, 8, 18, '#6ad8ff', '#0a3a5a'); rect(x + 8, ry - 21, 4, 3, '#3a8ae8'); for (let k = 0; k < 3; k++) { const a = k * 2.09 + t; rect(x + 9 + Math.cos(a) * 2, ry - 10 + Math.sin(a) * 2, 1, 1, '#ffffff'); } } // recycled bottle
          else if (p.k < .55) { for (let k = 0; k < 6; k++) { const r = 6 - k; for (let a = 0; a < 6.28; a += .5) rect(x + 10 + Math.cos(a) * r * 1.4, ry - 4 + Math.sin(a) * r * .5 - k, 1, 1, k % 2 ? '#ffd23f' : '#e8a020'); } } // nylon rope coil
          else if (p.k < .8) { const h = 14; for (let i = 0; i < h; i++) { const w = i < h / 2 ? i : h - i; rect(x + 10 - w * .6, ry - i - 2, w * .6, 1, '#c8f4ff'); rect(x + 10, ry - i - 2, w * .6, 1, '#6ac8e8'); } glow(x + 10, ry - 9, 6, '#a8f0ff', .3); rect(x + 8, ry - 12, 1, 2, '#ffffff'); } // diamond
          else { for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) { ball(x + 4 + k * 6, ry - 3 - j * 6, 2, (k + j) % 2 ? '#ff6ad8' : '#6ad8ff', '#140a32'); if (k < 2) rect(x + 6 + k * 6, ry - 3 - j * 6, 4, 1, '#c8c8e0'); if (j < 2) rect(x + 4 + k * 6, ry - 7 - j * 6, 1, 4, '#c8c8e0'); } } // crystal lattice
        } },
    ],
    fizik: [
      { at: 0, ms: 'Mekanik Newton', en: "Newton's Mechanics", top: '#86c4ec', bot: '#f6e8b6',
        far(hy, sc) { ridgeFill(hy, sc, .08, 16, 26, fogc('#7aa87a', .4), .012); ridgeFill(hy, sc, .18, 10, 10, '#6a9a4a', .02, '#8aba5a'); },
        mid(hy, sc) { eachX(300, sc * .38, 140, x => { // apple tree with apples falling at g
          rect(x + 40, hy - 50, 8, 50, '#6a4a2a'); for (const [dx, dy, r] of [[-16, -54, 18], [20, -56, 18], [4, -70, 20]]) disc(x + 44 + dx, hy + dy, r, '#3a8a3a');
          for (const [dx, dy] of [[-20, -50], [10, -66], [26, -48], [0, -44]]) disc(x + 44 + dx, hy + dy, 2, '#e63946');
          const ph = (t * .6) % 1, fy = hy - 44 + 40 * ph * ph; disc(x + 60, fy, 3, '#e63946'); rect(x + 60, fy - 4, 1, 2, '#5c4033'); // s = ½gt²
          rect(x + 90, hy - 60, 2, 60, '#59607a'); rect(x + 80, hy - 60, 22, 2, '#59607a'); const a = Math.sin(t * 2.2) * .6; line(x + 91, hy - 58, x + 91 + Math.sin(a) * 30, hy - 58 + Math.cos(a) * 30, '#c9d1dc'); disc(x + 91 + Math.sin(a) * 30, hy - 58 + Math.cos(a) * 30, 4, '#ffd23f'); }); }, // pendulum
        props(ry, sc, p, x) {
          if (p.k < .5) { for (let k = 0; k < 20; k++) rect(x + k, ry - k * .6, 1, k * .6, '#b08a5a'); const u = (t * .5 + p.k) % 1; disc(x + 18 - u * 16, ry - 12 + u * 10, 2, '#e63946'); } // ball on an inclined plane
          else { rect(x + 10, ry - 22, 2, 22, '#59607a'); disc(x + 11, ry - 22, 3, '#8d99ae'); const h = Math.sin(t * 2 + p.k * 5) * 4; line(x + 8, ry - 22, x + 8, ry - 12 + h, '#c9d1dc'); rect(x + 5, ry - 12 + h, 6, 5, '#e63946'); line(x + 14, ry - 22, x + 14, ry - 8 - h, '#c9d1dc'); rect(x + 12, ry - 8 - h, 5, 4, '#3a86ff'); } // pulley
        } },
      { at: 2000, ms: 'Gelombang', en: 'Waves', top: '#4f9ed8', bot: '#d6f0ff',
        far(hy, sc) { rect(0, hy - 34, W, 34, fogc('#2f7fc0', .15)); for (let x = 0; x < W; x++) { const y1 = hy - 30 + Math.sin(x * .08 - t * 3) * 3, y2 = hy - 20 + Math.sin(x * .05 + t * 2) * 2; rect(x, y1, 1, 1, '#e8f8ff'); rect(x, y2, 1, 1, '#bfe2ff'); } },
        mid(hy, sc) { eachX(300, sc * .38, 140, x => { // ripple tank: two sources interfering
          rect(x, hy - 50, 120, 48, '#1f5f8f'); rect(x, hy - 50, 120, 2, '#8fc6ee');
          for (let yy = 0; yy < 46; yy += 2) for (let xx = 0; xx < 120; xx += 2) { const d1 = Math.hypot(xx - 30, yy), d2 = Math.hypot(xx - 90, yy), v = Math.sin(d1 * .5 - t * 5) + Math.sin(d2 * .5 - t * 5); if (v > 1.2) rect(x + xx, hy - 48 + yy, 2, 2, '#bfe9ff'); else if (v < -1.2) rect(x + xx, hy - 48 + yy, 2, 2, '#16466e'); }
          rect(x + 29, hy - 52, 3, 4, '#ffd23f'); rect(x + 89, hy - 52, 3, 4, '#ffd23f'); }); },
        props(ry, sc, p, x) { const b = Math.sin(t * 2.5 + p.k * 7) * 2; blk(x + 6, ry - 10 + b, 9, 10, '#e63946'); rect(x + 6, ry - 6 + b, 9, 2, '#f4f4f0'); rect(x + 10, ry - 16 + b, 1, 6, '#59607a'); if ((t + p.k) % 1 < .5) rect(x + 9, ry - 18 + b, 3, 2, '#ffd23f'); } }, // buoy
      { at: 5000, ms: 'Elektrik & Magnet', en: 'Electricity & Magnetism', top: '#3a4a8a', bot: '#ffb27a', dusk: true,
        far(hy, sc) { SUBJ.fizik(hy, sc); },
        mid(hy, sc) { eachX(320, sc * .38, 90, x => { // Tesla coil with arcs
          blk(x + 20, hy - 70, 10, 70, '#8a5a3a'); for (let k = hy - 68; k < hy; k += 2) rect(x + 20, k, 10, 1, '#c97a3a'); disc(x + 25, hy - 76, 10, '#c9d1dc'); disc(x + 22, hy - 79, 3, '#ffffff');
          if (!calm) for (let a = 0; a < 3; a++) { let lx = x + 25, ly = hy - 76; const dir = rnd() * 6.28; for (let k = 0; k < 6; k++) { const nx = lx + Math.cos(dir) * 5 + (rnd() - .5) * 6, ny = ly + Math.sin(dir) * 5 + (rnd() - .5) * 6; line(lx, ly, nx, ny, '#d8b8ff'); lx = nx; ly = ny; } } }); },
        props(ry, sc, p, x) { if (p.k < .5) { blk(x + 2, ry - 8, 18, 8, '#e63946'); rect(x + 11, ry - 8, 9, 8, '#3a86ff'); rect(x + 2, ry - 8, 18, 1, '#ffffff'); } else { rect(x + 4, ry - 30, 2, 30, '#59607a'); rect(x + 4, ry - 30, 8, 2, '#59607a'); rect(x + 10, ry - 29, 4, 2, '#fff3a3'); } } },
      { at: 8000, ms: 'Cahaya & Optik', en: 'Light & Optics', top: '#10183a', bot: '#5a3a7a', night: true,
        far(hy, sc) { eachX(60, sc * .1, 200, x => { // prism splitting white light into a spectrum
          line(x - 60, hy - 90, x + 40, hy - 70, '#f4f4f0', 2); tri(x + 50, hy - 50, 36, 40, 'rgba(200,230,255,.5)');
          ['#ff4d5e', '#ff9f1c', '#ffd23f', '#8be08e', '#5ad0ff', '#3a6aff', '#b07cff'].forEach((c, k) => line(x + 58, hy - 70, x + 220, hy - 80 + k * 6, c, 2)); }); },
        mid(hy, sc) { eachX(320, sc * .38, 80, x => { // lighthouse with sweeping beam
          for (let k = 0; k < 70; k++) rect(x + 20 + k * .1, hy - k, 20 - k * .2, 1, (k / 10 | 0) % 2 ? '#e63946' : '#f4f4f0');
          rect(x + 22, hy - 84, 16, 14, '#2b2d42'); rect(x + 24, hy - 82, 12, 10, '#fff3a3'); tri(x + 30, hy - 84, 8, 20, '#e63946');
          const a = Math.sin(t * 1.2) * .5; cx.globalAlpha *= .25; cx.fillStyle = '#fff3a3'; cx.beginPath(); cx.moveTo(x + 30, hy - 77); cx.lineTo(x + 30 + Math.cos(a) * 200, hy - 77 + Math.sin(a) * 200 - 20); cx.lineTo(x + 30 + Math.cos(a) * 200, hy - 77 + Math.sin(a) * 200 + 20); cx.fill(); cx.globalAlpha /= .25; }); },
        props(ry, sc, p, x) { rect(x + 9, ry - 6, 2, 6, '#59607a'); disc(x + 10, ry - 14, 7, '#a8e6ff'); disc(x + 10, ry - 14, 5, '#d8f4ff'); rect(x + 7, ry - 17, 2, 2, '#ffffff'); } }, // lens on stand
      { at: 10500, ms: 'Angkasa & Kuantum', en: 'Space & Quantum', top: '#04051a', bot: '#1c2250', night: true, noSky: true,
        far(hy, sc) { disc(W * .2, hy * .35, 14, '#e9c46a'); rect(W * .2 - 22, hy * .35 - 1, 44, 2, '#f4e3b2'); disc(W * .55, hy * .2, 6, '#c0583a'); disc(W * .55 - 2, hy * .2 - 2, 2, '#e88a6a');
          cx.globalAlpha *= .15; disc(W * .8, hy * .4, 40, '#b07cff'); disc(W * .75, hy * .45, 30, '#5ad0ff'); cx.globalAlpha /= .15; },
        mid(hy, sc) { eachX(300, sc * .38, 120, x => { // Bohr atom: nucleus and orbiting electrons
          const cx0 = x + 60, cy0 = hy - 56; for (let k = 0; k < 3; k++) for (let a = 0; a < 6.28; a += .08) rect(cx0 + Math.cos(a) * (18 + k * 12), cy0 + Math.sin(a) * (8 + k * 6), 1, 1, 'rgba(168,230,255,.5)');
          for (const [dx, dy, c] of [[-2, -2, '#e63946'], [2, 0, '#8d99ae'], [-1, 2, '#e63946'], [2, -3, '#8d99ae']]) disc(cx0 + dx, cy0 + dy, 3, c);
          for (let k = 0; k < 3; k++) { const a = t * (2.5 - k * .6) + k * 2; disc(cx0 + Math.cos(a) * (18 + k * 12), cy0 + Math.sin(a) * (8 + k * 6), 2, '#5ad0ff'); } }); },
        props(ry, sc, p, x) { rect(x + 9, ry - 10, 3, 10, '#8d99ae'); for (let k = -10; k <= 10; k++) rect(x + 10 + k, ry - 16 - Math.round(k * k / 12) - k * .3, 1, 2, '#eef1f5'); if ((t * 1.5 + p.k) % 2 < 1) rect(x + 16, ry - 26, 2, 2, '#ff4d5e'); } }, // radio dish
    ],
    sains: [
      { at: 0, ms: 'Ladang & Tanaman', en: 'Farm & Crops', top: '#86c8ec', bot: '#f6eab6',
        far(hy, sc) { for (let k = 0; k < 4; k++) for (let x = 0; x < W; x++) { const y = hy - 40 + k * 9 + Math.sin((x + sc * (.08 + k * .04)) * .02 + k) * 3; rect(x, y, 1, 9, fogc(k % 2 ? '#8ac04a' : '#a6d45a', .4 - k * .08)); if (x % 6 === 0) rect(x, y, 1, 2, fogc('#c6e88a', .3)); } }, // padi terraces
        mid(hy, sc) { eachX(300, sc * .38, 110, x => { // greenhouse
          rect(x, hy - 34, 90, 34, 'rgba(200,240,255,.45)'); for (let k = 0; k <= 90; k += 15) rect(x + k, hy - 34, 2, 34, '#e8f4ff'); for (let k = 0; k < 16; k++) rect(x + k * 2.8, hy - 34 - k, 90 - k * 5.6, 1, 'rgba(220,245,255,.5)');
          for (let k = 0; k < 6; k++) { rect(x + 8 + k * 14, hy - 10, 2, 8, '#3f7a2e'); disc(x + 9 + k * 14, hy - 12, 3, '#5aa040'); } }); },
        props(ry, sc, p, x) { if (p.k < .4) { rect(x + 9, ry - 26, 2, 26, '#8a6a45'); rect(x + 2, ry - 20, 16, 2, '#8a6a45'); disc(x + 10, ry - 28, 3, '#e9c46a'); rect(x + 6, ry - 32, 8, 2, '#c97a3a'); rect(x + 6, ry - 18, 8, 6, '#e63946'); } // scarecrow
          else for (let k = 0; k < 4; k++) { rect(x + 3 + k * 5, ry - 10, 1, 10, '#5aa040'); disc(x + 3 + k * 5, ry - 11, 2, k % 2 ? '#e9c46a' : '#ffd23f'); } } }, // padi stalks
      { at: 2500, ms: 'Kesihatan', en: 'Health', top: '#9ad4ee', bot: '#f2f8fb',
        far(hy, sc) { eachX(0, sc * .12, 240, x => { for (let bx = 0; bx < 220; bx += 30) { const h = 30 + (bx * 7) % 40; rect(x + bx, hy - h, 26, h, fogc('#b8c8d8', .3)); for (let wy = hy - h + 4; wy < hy - 2; wy += 6) rect(x + bx + 4, wy, 18, 2, fogc('#e8f4ff', .3)); } }); },
        mid(hy, sc) { eachX(300, sc * .38, 140, x => { // clinic with green cross, ambulance
          blk(x, hy - 50, 90, 50, '#f4f6f8'); for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) rect(x + 8 + c * 16, hy - 44 + r * 14, 10, 8, '#7ac8ff');
          rect(x + 36, hy - 66, 18, 16, '#f4f6f8'); rect(x + 43, hy - 64, 4, 12, '#2a9d5a'); rect(x + 39, hy - 60, 12, 4, '#2a9d5a');
          const ax = x + 100; blk(ax, hy - 18, 34, 14, '#f4f6f8'); rect(ax + 24, hy - 16, 9, 6, '#7ac8ff'); rect(ax + 8, hy - 15, 8, 2, '#e63946'); rect(ax + 11, hy - 18, 2, 8, '#e63946'); disc(ax + 7, hy - 3, 3, '#1b1b22'); disc(ax + 27, hy - 3, 3, '#1b1b22'); if ((t * 3) % 2 < 1) rect(ax + 14, hy - 21, 5, 3, '#3a86ff'); }); },
        props(ry, sc, p, x) { if (p.k < .5) { blk(x + 4, ry - 16, 12, 16, '#e8ecf1'); rect(x + 4, ry - 16, 12, 4, '#2a9d5a'); rect(x + 9, ry - 11, 2, 6, '#e63946'); rect(x + 7, ry - 9, 6, 2, '#e63946'); } // first-aid kit
          else { const h = Math.sin(t * 6 + p.k * 4); rect(x + 2, ry - 8, 18, 1, '#2b2d42'); for (let k = 0; k < 18; k++) { const y = k === 8 ? -6 * h : k === 9 ? 5 * h : 0; rect(x + 2 + k, ry - 12 + y, 1, 1, '#8be08e'); } } } }, // heartbeat monitor line
      { at: 5000, ms: 'Teknologi Hijau', en: 'Green Technology', top: '#78c0e8', bot: '#e6f6d0',
        far(hy, sc) { SUBJ.fizik(hy, sc); },
        mid(hy, sc) { eachX(300, sc * .38, 150, x => { // solar farm
          for (let k = 0; k < 5; k++) { const px = x + k * 26; rect(px + 10, hy - 14, 2, 14, '#59607a'); for (let r = 0; r < 8; r++) rect(px + r * .6, hy - 24 + r, 22, 1, r % 2 ? '#1d3a8a' : '#2a5ab8'); rect(px, hy - 24, 22, 1, '#a8c8ff'); }
          blk(x + 136, hy - 22, 10, 22, '#2a9d5a'); rect(x + 138, hy - 18, 6, 4, (t * 2) % 2 < 1 ? '#8be08e' : '#2f6e3a'); }); }, // EV charger
        props(ry, sc, p, x) { if (p.k < .5) { for (let k = 0; k < 3; k++) blk(x + 2 + k * 7, ry - 10, 6, 10, ['#3a86ff', '#ffd23f', '#e63946'][k]); rect(x + 2, ry - 12, 20, 2, '#2a9d5a'); } // recycling bins
          else { rect(x + 9, ry - 16, 2, 16, '#5c4033'); disc(x + 10, ry - 20, 6, '#3fae62'); disc(x + 8, ry - 22, 2, '#6fcf72'); } } },
      { at: 8000, ms: 'Angkasa Lepas', en: 'Outer Space', top: '#05061a', bot: '#26306e', night: true, noSky: true,
        far(hy, sc) { disc(W * .25, hy * .3, 12, '#e9c46a'); rect(W * .25 - 20, hy * .3 - 1, 40, 2, '#f4e3b2'); disc(W * .6, hy * .22, 18, '#d8dde6'); for (const [dx, dy, r] of [[-6, -4, 3], [5, 3, 4], [-2, 7, 2]]) disc(W * .6 + dx, hy * .22 + dy, r, '#aab2c0'); },
        mid(hy, sc) { eachX(300, sc * .38, 120, x => { // rocket on the pad, ISS overhead
          const RH = Math.min(90, hy * .55); // scale to the sky so the rocket never leaves the screen
          for (let y = hy - RH - 10; y < hy; y += 6) rect(x, y, 12, 1, '#59607a'); rect(x, hy - RH - 10, 1, RH + 10, '#7c86a6'); blk(x + 20, hy - RH, 14, RH, '#e9edf3'); tri(x + 27, hy - RH, 14, 14, '#e63946'); rect(x + 16, hy - 20, 22, 6, '#e63946');
          const ix = x + 70 + Math.sin(t * .3) * 20, iy = Math.max(14, hy * .2); rect(ix, iy, 30, 3, '#c9d1dc'); rect(ix - 8, iy - 4, 6, 11, '#2a5ab8'); rect(ix + 32, iy - 4, 6, 11, '#2a5ab8'); rect(ix + 12, iy - 3, 6, 9, '#e8ecf1'); }); },
        props(ry, sc, p, x) { rect(x + 2, ry - 14, 16, 14, '#cfd6e0'); rect(x + 2, ry - 14, 16, 2, '#ffffff'); if ((t * 2 + p.k * 3) % 2 < 1) rect(x + 9, ry - 17, 2, 2, '#ff4d5e'); } },
    ],
  };

  function drawProps(z, a, ry, sc) { // roadside objects, full speed
    cx.globalAlpha = a;
    for (const p of props) eachX(p.x, sc, 30, x => {
      if (z === 0 || z === 2) { // coconut tree / kampung house
        if (z === 0 && p.k > .66) {
          rect(x, ry - 22, 26, 3, '#b5502f'); rect(x + 2, ry - 25, 22, 3, '#c65f38'); rect(x + 5, ry - 28, 16, 3, '#d46b40');
          rect(x + 3, ry - 19, 20, 11, '#c08a52'); rect(x + 3, ry - 19, 20, 1, '#dba56b'); rect(x + 6, ry - 16, 4, 4, '#3b2a1e'); rect(x + 15, ry - 16, 5, 8, '#5c4033');
          for (const sx of [4, 12, 21]) rect(x + sx, ry - 8, 2, 8, '#7a5a3a');
        } else {
          const h = 26 + p.k * 14, lean = p.k > .5 ? 1 : -1;
          for (let i = 0; i < h; i++) rect(x + 6 + Math.round(Math.sin(i / h * 1.6) * 4 * lean), ry - i, 3, 1, i % 4 ? '#8a6a45' : '#6f5236');
          const tx = x + 6 + Math.round(Math.sin(1.6) * 4 * lean), ty = ry - h, sw = Math.sin(t * 1.5 + p.k * 6);
          cx.fillStyle = '#2f9e4f';
          for (const [dx, dy] of [[-9, 3], [-6, 5], [7, 3], [10, 5], [-3, -2], [4, -2]]) for (let k = 0; k < 8; k++) cx.fillRect(Math.round(tx + 1 + dx * k / 8 + sw * k / 8), Math.round(ty + dy * k / 8 + (k * k) / 14), 2, 1);
          rect(tx - 1, ty, 4, 3, '#6b4a2a');
        }
      } else if (z === 1) { // street lamp + shrub
        rect(x + 4, ry - 30, 2, 30, '#59607a'); rect(x + 4, ry - 30, 8, 2, '#59607a'); rect(x + 10, ry - 29, 4, 2, '#fff3a3');
        rect(x + 14, ry - 6, 10, 6, '#2f8a4e'); rect(x + 15, ry - 8, 8, 2, '#3fae62');
      } else if (z === 3) { // pine
        const h = 22 + p.k * 12;
        for (let i = 0; i < h; i++) { const w2 = Math.round((i / h) * 7) + 1; rect(x + 10 - w2, ry - h + i, w2 * 2, 1, i % 5 === 0 ? '#2f6e3a' : '#235a30'); }
        rect(x + 9, ry - 3, 2, 3, '#5c4033');
      } else { // fuel tanks + blinking light
        rect(x + 2, ry - 14, 16, 14, '#cfd6e0'); rect(x + 2, ry - 14, 16, 2, '#ffffff'); rect(x + 2, ry - 2, 16, 2, '#8d99ae');
        if ((t * 2 + p.k * 3) % 2 < 1) rect(x + 9, ry - 17, 2, 2, '#ff4d5e');
      }
    });
    cx.globalAlpha = 1;
  }

  // Cruising altitude: a share of the sky (plane < rocket < spaceship), never above the distance meter.
  function flyTarget(v) {
    if (!v.fly) return 0;
    const m = document.querySelector('#hud .meter'), mr = m && m.getBoundingClientRect();
    const clear = !mr || mr.right / PX + 6 < Vx - v.img.width; // past the meter's right edge: only the top bar above
    const top = clear ? 30 : Math.max(22, mr.bottom / PX + 6);
    const tilt = v.img.width * Math.sin(15 * Math.PI / 180); // nose rises this much when pitched up
    return Math.max(0, Math.min(v.fly * Vy, Vy + 13 - v.foot * 2 - top - tilt));
  }
  function frame(ms) {
    const dt = Math.min(.05, (ms - last) / 1000 || 0); last = ms; t += dt;
    const hud = document.getElementById('hud');
    const r = hud ? hud.getBoundingClientRect() : { left: 0, width: innerWidth, bottom: innerHeight * .5 };
    Vy = Math.round((r.bottom - 4) / PX); // road top sits at the bottom of the HUD strip
    const prev = dist; dist += (target - dist) * Math.min(1, dt * 1.9); if (Math.abs(target - dist) < .5) dist = target;
    const boostV = (dist - prev) * PXM / Math.max(dt, .001);
    stalled = Math.max(0, stalled - dt);
    const tier = tierAt(dist);
    if (tier !== shown) {
      const up = tier > shown; shown = tier;
      if (!up) { shakeP = Math.max(shakeP, 7); flash = .5; flashCol = '120,120,140'; for (let i = 0; i < 30; i++) P(Vx + (rnd() - .5) * 40, Vy - rnd() * 30, (rnd() - .5) * 40, -10 - rnd() * 30, 1.2, '#4a4e69', 3, -8); api.onDowngrade?.(tier, VEH[tier]); }
      if (up) { pop = 1; flash = .8; flashCol = '255,255,255'; shakeP = Math.max(shakeP, 6); for (let i = 0; i < 50; i++) { const ang = rnd() * 6.28, v = 40 + rnd() * 90; P(Vx, Vy - 12, Math.cos(ang) * v, Math.sin(ang) * v, .6 + rnd() * .5, ['#ffffff', '#ffd23f', '#a8e6ff'][i % 3], 2, 0, 1); } api.onUpgrade?.(tier, VEH[tier]); }
    }
    const v = VEH[shown], sc = 2;
    const base = (stalled > 0 ? 4 : v.spd) * (calm ? .4 : 1);
    const flyAlt = flyTarget(v);
    alt += (Math.min(flyAlt, api.home ? 12 : 1e9) - alt) * Math.min(1, dt * 1.2); // take off / land smoothly
    if (v.fly) alt = Math.min(alt, flyAlt); // the sky can shrink (race HUD): never poke above it
    subK = Math.min(1, subK + dt * 1.2);
    cruise += (base + boostV) * dt;
    wheelA += (base + boostV) * dt / 6;
    lunge += (Math.max(-34, Math.min(46, (target - dist) * PXM * .25)) - lunge) * Math.min(1, dt * 6);
    slide *= Math.exp(-dt * 3);
    const air = v.fly ? Math.min(1, alt / Math.max(1, Vy * .25)) : 0; // airborne rides drift right, clear of the distance meter
    Vx = Math.round((r.left + r.width * (.3 + .3 * air)) / PX + lunge - slide);

    shakeP *= Math.exp(-dt * 5); flash *= Math.exp(-dt * 4); pop *= Math.exp(-dt * 4);
    const amp = calm ? 0 : shakeP + tens * 1.8;
    const ox = (rnd() - .5) * 2 * amp, oy = (rnd() - .5) * 2 * amp;
    const wrap = document.querySelector('.wrap');
    const tf = amp > .2 ? `translate(${Math.round(ox * PX * .6)}px,${Math.round(oy * PX * .6)}px)` : '';
    if (wrap) wrap.style.transform = tf;
    const ov = document.getElementById('ov'); if (ov) ov.style.transform = tf;
    cx.save(); cx.translate(Math.round(ox), Math.round(oy));
    let zw = [[0, 1]];
    if (api.custom) { cx.fillStyle = '#10131c'; cx.fillRect(-10, -10, W + 20, H + 20); api.custom(cx, W, H, dt, t, PX); } else {

    // sky: blend zone gradients
    Z = (subCur && THEMES[subCur]) || ZONES; // a themed subject brings its own eras
    zw = zoneWeights(dist, Z);
    const top = zw.reduce((c, [i, w], k) => k ? mix(c, Z[i].top, w) : Z[i].top, ''), bot = zw.reduce((c, [i, w], k) => k ? mix(c, Z[i].bot, w) : Z[i].bot, '');
    HZ = bot;
    const g = cx.createLinearGradient(0, 0, 0, Vy); g.addColorStop(0, top); g.addColorStop(1, bot);
    cx.fillStyle = g; cx.fillRect(-10, -10, W + 20, Vy + 20);
    const night = zw.reduce((s, [i, w]) => s + (Z[i].night ? w : 0), 0), dusk = zw.reduce((s, [i, w]) => s + (Z[i].dusk ? w : 0), 0);
    if (night > 0) for (const s of stars) eachX(s.x, cruise * .01, 2, x => { cx.globalAlpha = night * (.4 + .6 * Math.abs(Math.sin(t * 2 + s.b * 9))); rect(x, s.y * (Vy - 40), s.b > .85 ? 2 : 1, s.b > .85 ? 2 : 1, '#ffffff'); });
    cx.globalAlpha = 1;
    // sun / moon with glow (hidden where there is no sky: inside a cell, underwater, inside the body)
    const skyA = zw.reduce((a, [i, w]) => a + (Z[i].noSky ? 0 : w), 0); cx.globalAlpha = skyA;
    const sunX = W * .78, sunY = Vy * (.25 + dusk * .45), sunC = night > .5 ? '#f1efe4' : dusk > .3 ? '#ffb46b' : '#fff1a8';
    const sg = cx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 46); sg.addColorStop(0, sunC + 'cc'); sg.addColorStop(1, sunC + '00');
    cx.fillStyle = sg; cx.fillRect(sunX - 50, sunY - 50, 100, 100);
    for (let dy = -10; dy <= 10; dy++) { const w2 = Math.round(Math.sqrt(100 - dy * dy)); rect(sunX - w2, sunY + dy, w2 * 2, 1, dy < -4 ? mix(sunC, '#ffffff', .4) : sunC); }
    // clouds
    for (const c of clouds) eachX(c.x, cruise * c.f + t * 3, c.s.width, x => { cx.globalAlpha = (1 - night * .7 - dusk * .4) * skyA; cx.drawImage(c.s, x, Math.round(8 + c.y * (Vy * .5))); });
    cx.globalAlpha = 1;
    // far + props, cross-faded between zones
    for (const [i, w] of zw) { const z = Z[i]; if (z.far) { cx.globalAlpha = w; z.far(Vy - 2, cruise); if (z.mid) { z.mid(Vy - 2, cruise); z.mid(Vy - 2, cruise + 840); /* twice per tile so a landmark is usually on screen */ } cx.globalAlpha = 1; } else drawFar(i, w, Vy - 2, cruise); }
    if (Z === ZONES) { // landmark layer only on the default road; themed subjects draw their own
      if (subPrev && subK < 1 && !THEMES[subPrev]) drawSubject(subPrev, 1 - subK, Vy - 2, cruise);
      if (subCur && !THEMES[subCur]) drawSubject(subCur, subK, Vy - 2, cruise);
    }
    for (const [i, w] of zw) { const tz = Z[i].tint; if (tz) { cx.globalAlpha = w; rect(-10, 0, W + 20, Vy, tz); cx.globalAlpha = 1; } }
    for (const [i, w] of zw) { const z = Z[i]; if (z.props) { cx.globalAlpha = w; for (const p of props) eachX(p.x, cruise, 30, x => z.props(Vy, cruise, p, x)); cx.globalAlpha = 1; } else drawProps(i, w, Vy, cruise); }

    // road, kerb and the deep ground the UI sits on
    rect(-10, Vy, W + 20, 18, '#3b3e48');
    cx.fillStyle = '#464a56'; for (let i = 0; i < 70; i++) cx.fillRect(Math.round(((i * 37 - cruise) % W + W) % W), Vy + 2 + (i * 5) % 15, 1, 1);
    rect(-10, Vy, W + 20, 1, '#f4f4f0'); rect(-10, Vy + 17, W + 20, 1, '#f4f4f0');
    cx.fillStyle = '#f4f4f0'; for (let x = -(cruise % 24); x < W; x += 24) cx.fillRect(Math.round(x), Vy + 9, 12, 1);
    for (let x = -(cruise % 8); x < W + 8; x += 8) { rect(x, Vy + 18, 4, 3, '#ffd23f'); rect(x + 4, Vy + 18, 4, 3, '#1b1b22'); }
    const dg = cx.createLinearGradient(0, Vy + 21, 0, H); dg.addColorStop(0, '#1f2a3a'); dg.addColorStop(1, '#080b12');
    cx.fillStyle = dg; cx.fillRect(-10, Vy + 21, W + 20, H);
    cx.fillStyle = 'rgba(255,255,255,.04)'; for (let i = 0; i < 90; i++) cx.fillRect(((i * 71 - cruise * .5) % W + W) % W | 0, Vy + 26 + (i * 53) % Math.max(1, H - Vy - 26), 2, 1);
    // km posts: placed by real distance, so they only move when you earn metres
    for (let k = Math.max(1, Math.floor((dist - 1200) / 1000)); k < dist / 1000 + 3; k++) {
      const x = Math.round(Vx + (k * 1000 - dist) * PXM);
      if (x < -20 || x > W + 20) continue;
      rect(x, Vy - 14, 3, 14, '#f4f4f0'); rect(x, Vy - 14, 3, 3, '#e63946');
      rect(x - 5, Vy - 24, 13, 9, '#0d7a43'); rect(x - 5, Vy - 24, 13, 1, '#ffffff');
      cx.font = '7px Silkscreen, monospace'; cx.textAlign = 'center'; cx.fillStyle = '#ffffff'; cx.fillText(k, x + 1.5, Vy - 17);
    }

    // exhaust, dust, boost flames, speed streaks
    const iw = v.img.width * sc, ih = v.img.height * sc, flying = alt > 6, hover = alt + (flying ? Math.sin(t * 2.2) * (2 + alt * .03) : 0); // higher = lazier, wider drift
    const vy0 = Vy + 13 - v.foot * sc - hover; // body top so wheels sit in the road
    emitAcc += dt * (calm ? 12 : 45);
    const boosting = target - dist > 30;
    while (emitAcc > 1) {
      emitAcc--;
      const tdy = flying && v.fly ? Math.sin(15 * Math.PI / 180 * Math.min(1, alt / Math.max(1, flyAlt * .6))) * iw / 2 : 0; // tail drops when the nose is up
      const rx = Vx - iw / 2, ey = vy0 + ih * .7 + tdy;
      if (v.exhaust === 'rocket' || boosting) { const c = boosting ? ['#a8e6ff', '#ffffff', '#ffd23f', '#ff9f1c'][rnd() * 4 | 0] : ['#ffb703', '#ff9f1c', '#e63946'][rnd() * 3 | 0]; P(rx + 2, ey + (rnd() - .5) * 6, -60 - rnd() * 80 - boostV * .3, (rnd() - .5) * 14, .35, c, 2); }
      if (v.exhaust === 'jet') P(rx + 4, vy0 + ih * .5 + tdy, -50 - boostV * .3, 0, .7, '#ffffff', 1);
      if (!flying) P(rx + 4, Vy + 12, -base - boostV * .2 - rnd() * 20, -rnd() * 10, .5, stalled > 0 ? '#4a4e69' : '#9a9aa8', 1 + (rnd() * 2 | 0), -8);
    }
    if (boosting && !calm) for (let i = 0; i < 2; i++) P(W + 5, Vy - rnd() * Vy * .9, -500 - rnd() * 300, 0, .6, 'rgba(255,255,255,.75)', 1, 0, 2);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      cx.globalAlpha = Math.min(1, p.life / p.max * 1.5);
      if (p.wdt === 2) rect(p.x, p.y, 10 + (p.vx < -650 ? 10 : 0), 1, p.col); else rect(p.x, p.y, p.s, p.s, p.col);
    }
    cx.globalAlpha = 1;

    // vehicle: body bobs on suspension, wheels stay planted and spin
    const s = sc * (1 + pop * .45), bw = Math.round(v.img.width * s), bh = Math.round(v.img.height * s);
    const bob = flying ? 0 : stalled > 0 ? Math.round(Math.sin(t * 40)) : Math.round(Math.sin(t * (14 + shown * 2)) * .6);
    const bx = Math.round(Vx - bw / 2), by = Math.round(Vy + 13 - v.foot * s - hover + bob - pop * 6);
    const shw = Math.max(6, (iw - 8) * (1 - Math.min(.85, alt / Math.max(1, Vy)))); rect(Vx - shw / 2, Vy + 13, shw, 2, `rgba(0,0,0,${Math.max(.08, .35 - alt / Math.max(1, Vy) * .4)})`); // shadow shrinks as it climbs
    if (flying && v.fly) { // nose up ~15° once airborne, easing in with altitude
      const tilt = -15 * Math.PI / 180 * Math.min(1, alt / Math.max(1, flyAlt * .6));
      cx.save(); cx.translate(bx + bw / 2, by + bh / 2); cx.rotate(tilt); cx.drawImage(v.img, -bw / 2, -bh / 2, bw, bh); cx.restore();
    } else cx.drawImage(v.img, bx, by, bw, bh);
    if (alt < 10) for (const [wx, wy, wr] of v.wheels) wheel(bx + (wx + 1) * s, by + (wy + 1) * s - bob, wr, wheelA, Math.round(s));
    // floating "+1.10 km"
    cx.textAlign = 'center'; cx.font = '700 11px Silkscreen, monospace';
    for (let i = texts.length - 1; i >= 0; i--) {
      const x = texts[i]; x.life -= dt; if (x.life <= 0) { texts.splice(i, 1); continue; }
      x.y -= 16 * dt; cx.globalAlpha = Math.min(1, x.life * 2);
      cx.fillStyle = OUT; cx.fillText(x.txt, x.x + 1, x.y + 1); cx.fillStyle = x.col; cx.fillText(x.txt, x.x, x.y);
    }
    cx.globalAlpha = 1;
    }
    cx.restore();
    // tension vignette + flash
    if (tens > .02) {
      const pulse = .55 + .35 * Math.sin(t * (8 + tens * 12));
      const rg = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .25, W / 2, H / 2, Math.max(W, H) * .7);
      rg.addColorStop(0, 'rgba(255,40,60,0)'); rg.addColorStop(1, `rgba(255,40,60,${Math.min(.85, tens * pulse * 1.3)})`);
      cx.fillStyle = rg; cx.fillRect(0, 0, W, H);
    }
    if (flash > .02) { cx.fillStyle = `rgba(${flashCol},${flash * .6})`; cx.fillRect(0, 0, W, H); }
    // live HUD
    const ea = document.getElementById('dist');
    if (ea) {
      ea.textContent = fmt(dist);
      const ev = document.getElementById('veh'), nb = document.getElementById('nextbar'), nt = document.getElementById('nexttxt'), n = VEH[shown + 1];
      if (ev) ev.textContent = name(v) + ' · ' + name(Z[zw[zw.length - 1][0]]);
      if (nb) nb.style.width = (n ? Math.min(100, (dist - v.at) / (n.at - v.at) * 100) : 100) + '%';
      if (nt) nt.textContent = n ? `${api.lang === 'en' ? 'Next' : 'Seterusnya'}: ${name(n)} · ${fmt(n.at - dist)}` : (api.lang === 'en' ? 'Top speed!' : 'Laju maksimum!');
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  Object.defineProperty(api, 'dist', { get: () => target }); // a real getter (Object.assign would freeze the value)
  Object.defineProperty(api, 'subject', { get: () => subCur, set: id => { id = SUBJ[id] ? id : null; if (id !== subCur) { subPrev = subCur; subCur = id; subK = subPrev ? 0 : 1; } } });
  return Object.assign(api, {
    fmt, name,
    reset(d = 0) { dist = target = d; shown = tierAt(d); alt = flyTarget(VEH[shown]); pop = tens = lunge = slide = stalled = 0; parts.length = texts.length = 0; },
    boost(m) {
      target += m; shakeP = Math.max(shakeP, 2); flash = Math.max(flash, .2); flashCol = '255,240,180';
      texts.push({ txt: '+' + fmt(m), x: Vx + 10, y: Vy - 40, life: 1.4, col: '#ffd23f' });
      for (let i = 0; i < 24; i++) P(Vx - 20, Vy + 4, -80 - rnd() * 120, -rnd() * 60, .6, ['#ffd23f', '#ffffff', '#8be08e'][i % 3], 2, 120);
    },
    // wrong answer: lose distance (can drop you a vehicle tier), knocked backwards
    setback(m) {
      if (m <= 0) return;
      target = Math.max(0, target - m); shakeP = Math.max(shakeP, 5); flash = .35; flashCol = '255,77,94';
      texts.push({ txt: '-' + fmt(m), x: Vx, y: Vy - 40, life: 1.4, col: '#ff4d5e' });
    },
    brake() { shakeP = Math.max(shakeP, 3.5); slide = 14; for (let i = 0; i < 10; i++) P(Vx - 10 + rnd() * 30, Vy + 10, (rnd() - .2) * 40, -10 - rnd() * 20, .9, '#4a4e69', 3, -10); },
    stall() { shakeP = Math.max(shakeP, 8); slide = 24; stalled = 1.6; flash = .6; flashCol = '230,57,70'; for (let i = 0; i < 20; i++) P(Vx - 16 + rnd() * 32, Vy - 10, (rnd() - .5) * 50, -20 - rnd() * 30, 1.3, '#2b2d42', 3, -6); },
    boom() { shakeP = Math.max(shakeP, 14); flash = 1; flashCol = '255,159,28'; for (let i = 0; i < 100; i++) { const a = rnd() * 6.283, v = 40 + rnd() * 160; P(W / 2, Vy * .6, Math.cos(a) * v, Math.sin(a) * v, .6 + rnd() * .8, ['#ffd23f', '#ff9f1c', '#e63946', '#ffffff', '#4a4e69'][i % 5], 1 + (rnd() * 3 | 0), 50); } },
    shake(p) { shakeP = Math.max(shakeP, p); },
    tension(x) { tens = Math.max(0, Math.min(1, x)); },
  });
})();
