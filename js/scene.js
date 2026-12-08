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
    { ms: 'Basikal Mainan', size: [16, 10], spinW: [[2, 7, 2], [5, 7, 2], [12, 6, 3]], art: ['Characters/woman_cycle.png'], paint: p => { // kid's trike: big front wheel, two small rear wheels, streamers
      p(2, 7, 4, 1, '#b8203a'); p(4, 5, 8, 2, '#ff4d6d'); p(4, 5, 8, 1, '#ff8a9a'); p(5, 3, 1, 2, '#b8203a'); p(4, 2, 3, 1, '#ffd23f'); p(11, 2, 1, 4, '#b8203a'); p(10, 1, 3, 1, '#2a2a32'); p(13, 1, 2, 1, '#6ad8ff'); p(14, 2, 2, 1, '#ff6ad8'); }, spd: 12, en: 'Toy Bike', at: 0, A: '#ff4d6d', H: '#ffd23f', pal: RIDE, map: ['........................', '......HHHH..............', '......HHHHH.............', '.....HHHHHH.............', '.....HHHHHLL............', '......SSSE..............', '......SSSS..............', '......WWWW..............', '......WWWWWSS...........', '.....WWWW....SSSSG......', '.....WWWW.......G.......', '.....WWWW........GGGGG..', '....NNPPPPPP.....GYYYY..', '......PPPPPP.AAAAAYYYY..', '.......AAAAPA..AA.A.....', '.......AA.PP..A...A.....', '......A..AP..A....A.....', '......A..APAA.....A.....', '......A..KKK......A.....', '.....A.AA..........A....', '.....AA............A....', '........................'], wheels: [[5, 20, 4], [19, 20, 4]] },
    { ms: 'Basikal', size: [16, 10], spinW: [[3, 6, 3], [12, 6, 3]], art: ['Characters/man_cycle.png'], paint: p => { // road bicycle: spoked wheels, blue diamond frame
      p(4, 7, 3, 1, '#1a4a9a'); p(6, 3, 1, 4, '#3a8ae8'); p(6, 3, 5, 1, '#7ab8ff'); p(9, 4, 1, 1, '#3a8ae8'); p(8, 5, 1, 1, '#3a8ae8'); p(7, 6, 1, 1, '#3a8ae8'); p(5, 4, 1, 1, '#1a4a9a'); p(4, 5, 1, 1, '#1a4a9a'); p(11, 4, 1, 2, '#1a4a9a'); p(10, 3, 1, 1, '#1a4a9a');
      p(5, 2, 3, 1, '#2a2a32'); p(10, 1, 1, 2, '#2a2a32'); p(11, 1, 2, 1, '#2a2a32'); p(7, 7, 1, 1, '#5a5a62'); p(8, 8, 2, 1, '#2a2a32'); }, spd: 20, en: 'Bicycle', at: 600, A: '#3a86ff', H: '#ff5d73', pal: RIDE, map: ['..............................', '..............................', '..........HHHH................', '..........HHHHH...............', '.........HHHHHH...............', '.........HHHHHLL..............', '..........SSSE................', '..........SSSS................', '.........WWWW.................', '.........WWWWWWSSS............', '........WWWW......SSSSSGG.....', '.......WWWW..........G...G....', '......NNPPPPPPP.......G.......', '........PPPPPPP.......G.......', '.........GAAAAPAAAAAAAA.......', '.........AA...P.....AAA.......', '........A.A..PP....A...A......', '........A..A.P...AA....A......', '........A...AP..A......A......', '.......A....APAA.......A......', '.......A....KKK.........A.....', '......A.AAAA............A.....', '......AA................A.....', '..............................'], wheels: [[6, 22, 5], [24, 22, 5]] },
    { ms: 'Skuter', hubs: [[3, 6.5], [11.5, 6.5]], art: ['Cars/scooter.png', 'Characters/woman_cycle.png'], spd: 30, en: 'Scooter', at: 1500, A: '#ffb000', H: '#3a86ff', pal: RIDE, map: ['..............................', '.........HHHH.................', '.........HHHHH................', '........HHHHHH................', '........HHHHHLL...............', '.........SSSE.................', '.........SSSS.................', '.........WWWW.....SSSSSSGG....', '.........WWWWWSSSS....AA.Y....', '........WWWW..........AA......', '.......WWWW...........AA......', '.......WWWW...........AA......', '....NNNNPPPPPPPPP.....AA......', '...AAAAAPPPPPPPPP......AA.....', '..AAAAAAAAAAAAAPP......AA.....', '.RAAAAAAAAAAAAKKK....AAAA.....', '..AAAAAAAAAAAAAAAAAAAAAAA.....', '....TTTTTTTTTAAAAAAAAAAAA.....', '..............................', '..............................', '..............................', '..............................'], wheels: [[6, 19, 4], [22, 19, 4]] },
    { ms: 'Motosikal', hubs: [[2.5, 6.5], [11.5, 7]], art: ['Cars/cycle.png', 'Characters/man_cycle.png'], spd: 42, en: 'Motorbike', at: 2600, A: '#e63946', H: '#f4f4f0', pal: RIDE, map: ['..................................', '..................................', '.............HHHH.................', '.............HHHHH................', '............HHHHHH................', '............HHHHHLL...............', '.............SSSE.................', '............WSSSS.................', '..........WWWW....................', '.........WWWW...WWSS..............', '........WWWW........SSSSSAAA......', '.....NNNNPPPPPPPP...AAAAAAALL.....', '....AAAAAPPPPPPPP...AAAAAAALL.....', '...RAAAAAAWWWWWPPWWWWWAAAAALL.....', '........AAAAAAAPAAAAAAAA..G.Y.....', '........AAAAGGKKKGAAAAAA..G.......', '.........GTTTTTTTTTT.......G......', '........G.TTTTTTTTTT.......G......', '.......G..TTTTTTTTTT.......G......', '......G.....................G.....', '.....G......................G.....', '..................................'], wheels: [[6, 20, 5], [28, 20, 5]] },
    { ms: 'Kereta', hubs: [[3.5, 9.5], [17.5, 9.5]], art: ['Cars/sedan.png'], spd: 58, en: 'Car', at: 3800, A: '#2ec4b6', map: ['..........AAAAAAAAAAAA..........', '.........ALLLLLLATLLLLLA........', '........ALLLLLLLATLLLLLLA.......', '.......ALLLLLLLLATLLLLLLLA......', '..AAAAAAAAAAAAAAAAAAAAAAAAAAAA..', '.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAY.', 'RAAAAAAAAAAAAATAAAAAAAAAAAAAAAA.', '.AAAAAAAAAAAAATAAAAAAAAAAAAAAAA.', '.TTTTT.........TT.........TTTTT.'], wheels: [[7, 9, 4], [25, 9, 4]] },
    { ms: 'Kereta Lumba', hubs: [[3.5, 5.5], [19.5, 5.5]], art: ['Cars/formula.png'], spd: 80, en: 'Race Car', at: 5200, A: '#d62828', H: '#ffd23f', map: ['......................HH............', '....AA...............HHH............', '....AAA.............AAAAA...........', '....AAAAAAAAAAAAAAAAAAAAAAAAAAA.....', '...AAWWWWWWWWWWWWWWWWWWWWWWWWAAAAAA.', '...AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', '....TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT..'], wheels: [[8, 7, 4], [28, 7, 4]] },
    { ms: 'Kapal Terbang', size: [34, 14], paint: p => { // high-wing prop plane, white with a red stripe
      for (let x = 3; x < 30; x++) { const top = x < 8 ? 6 - Math.round((8 - x) * .3) : 5; p(x, top, 1, 10 - top, '#f4f4f0'); p(x, top, 1, 1, '#ffffff'); p(x, 9, 1, 1, '#c8ccd4'); }
      p(30, 5, 2, 5, '#e8e8ea'); p(32, 6, 1, 3, '#e63946'); p(33, 1, 1, 12, 'rgba(210,214,222,.55)'); p(3, 7, 27, 1, '#e63946'); p(3, 8, 27, 1, '#b8202e');
      for (let k = 0; k < 6; k++) p(2 + k * .4, k, 5 - k * .5, 1, '#e63946'); p(0, 6, 7, 2, '#d8d8dc'); p(0, 6, 7, 1, '#ffffff');
      p(21, 3, 6, 2, '#6ac8ff'); p(21, 3, 2, 1, '#c8f0ff'); p(11, 2, 16, 2, '#e8e8ea'); p(11, 2, 16, 1, '#ffffff'); p(25, 2, 2, 2, '#e63946'); for (let k = 0; k < 4; k++) p(16 - k * .5, 4 + k, 1, 1, '#8a8a92');
      p(24, 10, 1, 2, '#5a5a62'); p(23, 12, 3, 2, '#2a2a32'); p(9, 10, 1, 2, '#5a5a62'); p(8, 12, 3, 2, '#2a2a32'); }, en: 'Plane', at: 6800, A: '#3a86ff', spd: 120, fly: .4, map: ['...AA...................................', '...AAA..................................', '...AAAA.................................', '...AAAAA................................', '...WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW....', '..WWWWWLWWLWWLWWLWWLWWLWWLWWLWWWWWWWLL..', '..WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW.', '...WWWWWWWWWWWWAAAAAAAAAAWWWWWWWWWWWWW..', '..................AAAAAA................', '....................AA..................'], wheels: [[12, 11, 2], [30, 11, 2]], exhaust: 'jet' },
    { ms: 'Roket', size: [34, 12], paint: p => { // white rocket, red nose and fins, porthole
      for (let x = 6; x < 26; x++) { p(x, 2, 1, 8, '#e8eaee'); p(x, 2, 1, 2, '#ffffff'); p(x, 8, 1, 2, '#b8bcc6'); }
      for (let k = 0; k < 8; k++) { const h = Math.round(8 * (1 - (k / 8) ** 1.6)); p(26 + k, 6 - h / 2, 1, h, k < 6 ? '#e63946' : '#b8202e'); p(26 + k, 6 - h / 2, 1, 1, '#ff7a86'); }
      p(10, 2, 3, 8, '#e63946'); p(10, 2, 3, 1, '#ff7a86'); for (let k = 0; k < 3; k++) { p(3 + k, 2 - k, 6 - k, 1, '#e63946'); p(3 + k, 9 + k, 6 - k, 1, '#b8202e'); } p(3, 5, 6, 2, '#b8202e');
      p(2, 3, 4, 6, '#5a5a62'); p(2, 3, 4, 1, '#8a8a92'); p(1, 4, 1, 4, '#3a3a42');
      p(19, 4, 4, 4, '#8a8a92'); p(20, 4, 2, 4, '#3a8ae8'); p(19, 5, 4, 2, '#3a8ae8'); p(20, 5, 1, 1, '#c8f0ff'); }, en: 'Rocket', at: 8500, A: '#e63946', spd: 160, fly: .55, map: ['....AA..............................', '....AAA.............................', '....AAAWWWWWWWWWWWWWWWWWWWWWWWWAA...', '....AAWWWWWWLLLWWWWWWWWWWWWWWWWAAAA.', '....AWWWWWWLLLLLWWWWWWAWWWWWWWWAAAAA', '....AAWWWWWWLLLWWWWWWWWWWWWWWWWAAAA.', '....AAAWWWWWWWWWWWWWWWWWWWWWWWWAA...', '....AAA.............................', '....AA..............................', '......GGGGGGGGGGGGGGGGGGGGGGGG......'], wheels: [[10, 11, 2], [26, 11, 2]], exhaust: 'rocket' },
    { ms: 'Kapal Angkasa', size: [34, 13], paint: p => { // purple starfighter: swept hull, glass canopy, glowing engine
      for (let x = 4; x < 33; x++) { const u = (x - 4) / 29, top = Math.round(4 + u * u * 3), bot = Math.round(10 - u * 2.5); p(x, top, 1, bot - top, '#8b5cf6'); p(x, top, 1, 1, '#c8b0ff'); p(x, bot - 1, 1, 1, '#4a2ab0'); }
      p(8, 7, 20, 1, '#ffd23f'); for (let k = 0; k < 4; k++) p(6 + k * 3, 9 + k * .8, 12 - k * 2, 1, k ? '#5a3ac0' : '#6a4ad0'); p(5, 12, 8, 1, '#3a2a80');
      for (let k = 0; k < 4; k++) p(6 + k, 1 + k, 3, 1, '#6a4ad0'); p(16, 2, 8, 3, '#6affff'); p(17, 1, 6, 1, '#6affff'); p(17, 2, 2, 1, '#e8ffff'); p(16, 4, 8, 1, '#3ab8c8');
      p(1, 5, 3, 4, '#ff6ad8'); p(0, 6, 2, 2, '#ffd0f4'); p(4, 5, 1, 4, '#3a2a80'); }, en: 'Spaceship', at: 10500, A: '#8b5cf6', spd: 220, fly: .7, map: ['..............LLLLLL..................', '............LLWWLLLLLL................', '...........LLLLLLLLLLLLL..............', '..PP....AAAAAAAAAAAAAAAAAAAAAA........', '..PPPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA...', '..PPAAAYAAAAAYAAAAAYAAAAAYAAAAAAAAAAAA', '..PPPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA...', '..PP....TTTTTTTTTTTTTTTTTTTTTT........'], wheels: [], exhaust: 'rocket' },
  ];
  VEH.forEach(v => {
    v.img = sprite(v.map, { ...BASEPAL, A: v.A, H: v.H || '#ffd23f', ...(v.pal || {}) });
    v.foot = Math.max(v.img.height, ...v.wheels.map(([, wy, wr]) => wy + wr + 2)); // lowest pixel incl. wheels
  });
  // Kenney Pixel Vehicle Pack (CC0) for tiers with `art`: [vehicle, rider?]. The hand-drawn map
  // shows until the PNGs load (or if they fail). Kenney wheels are baked in, so they don't spin.
  const KEN = 'assets/kenney/pixel-vehicle-pack/PNG/';
  const png = f => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.src = KEN + f; });
  // Tiers with `paint` draw their own vehicle in code (Kenney-matched: flat shading, no black outline); art[0] is then the rider.
  VEH.forEach(v => (v.art || v.paint) && Promise.all((v.art || []).map(png)).then(imgs => {
    let [b, r] = imgs;
    if (v.paint) { r = imgs[0]; b = document.createElement('canvas'); [b.width, b.height] = v.size; const g = b.getContext('2d'); v.paint((x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }); }
    const c = document.createElement('canvas'), x = c.getContext('2d'), top = r ? 9 : 0; // rider sits 9px above the bike
    c.width = b.width; c.height = b.height + top;
    x.drawImage(b, 0, top); if (r) x.drawImage(r, 4, 0);
    v.img = c; v.wheels = (v.spinW || []).map(([x, y, r]) => [x - 1, y + top - 1, r]); v.hubs = (v.hubs || []).map(([x, y]) => [x, y + top]); // wheel() adds 1 for the old outline
    v.foot = Math.max(c.height, ...v.wheels.map(([, wy, wr]) => wy + wr + 2));
  }));
  const tierAt = m => { let i = 0; while (i + 1 < VEH.length && m >= VEH[i + 1].at) i++; return i; };

  // ---------- zones along the road ----------
  const ZONES = [
    { at: 0, ms: 'Kampung', en: 'Village', top: '#7ec8f0', bot: '#ffe8b8', road: { base: '#4a4c54', tex: 'asphalt', a: '#5a5c64', dash: '#f4f4f0', k1: '#6ab84a', k2: '#4a9a3a' },
      // Morning kampung: misty hills, a masjid with a golden dome, wau kites; rumah kampung, coconut palms, chickens, a warung.
      far(hy, sc) {
        for (const [f, off, col, fog] of [[.04, 28, '#8ab8a8', .45], [.09, 14, '#5aa86a', .2]]) for (let x = 0; x < W; x += 2) { const wx = x + sc * f, y = hy - off - Math.abs(Math.sin(wx * .015)) * 14 - Math.sin(wx * .043) * 4; rect(x, y, 2, hy - y, fogc(col, fog)); rect(x, y, 2, 1, fogc(lite(col, .3), fog)); }
        eachX(120, sc * .09, 80, x => { const b = hy - 16; blk(x, b - 18, 40, 18, fogc('#f4f0e6', .25)); for (let k = 0; k < 4; k++) rect(x + 5 + k * 9, b - 12, 4, 8, fogc('#3a8a6a', .3)); // masjid
          ball(x + 20, b - 24, 9, fogc('#ffd23f', .15), fogc('#8a6a10', .2)); rect(x + 20, b - 38, 1, 5, fogc('#ffd23f', .2)); rect(x + 50, b - 44, 6, 44, fogc('#f4f0e6', .25)); ball(x + 53, b - 46, 3, fogc('#ffd23f', .15), fogc('#8a6a10', .2)); rect(x + 49, b - 30, 8, 2, fogc('#c8c0b0', .25)); });
        for (let k = 0; k < 2; k++) { const kx = wrapX(k * 210 + 90 - sc * .02 + Math.sin(t * .6 + k) * 8, 20), ky = 18 + k * 12 + Math.sin(t * 1.3 + k) * 3, c = k ? '#e83a3a' : '#3a6ae8'; // wau bulan kites
          for (let j = 0; j < 7; j++) rect(kx - 6 + Math.abs(j - 3) * .8, ky + j, 12 - Math.abs(j - 3) * 1.6, 1, j === 3 ? '#ffd23f' : c); for (let j = 0; j < 5; j++) rect(kx - 4 + j * 2, ky + 8 + Math.abs(j - 2), 2, 1, c); rect(kx - 9, ky + 2, 3, 1, '#ffd23f'); rect(kx + 7, ky + 2, 3, 1, '#ffd23f');
          for (let j = 0; j < 20; j++) rect(kx + j * 1.5, ky + 10 + j * 2.4 + Math.sin(j * .5 + t) * 1, 1, 1, 'rgba(255,255,255,.6)'); }
      },
      mid(hy, sc) {
        eachX(300, sc * .38, 130, x => { const b = hy - 1, S = Math.min(1, (hy - 14) / 80), fl = b - Math.round(10 * S), hh = Math.round(20 * S), hx = x + 20;
          for (let k = 0; k < 6; k++) rect(hx + 2 + k * 9, fl, 2, b - fl, '#4a2c16');
          rect(hx, fl - hh, 50, hh, '#c89a5a'); for (let k = 0; k < 50; k += 3) rect(hx + k, fl - hh, 1, hh, '#a87a44'); rect(hx + 8, fl - hh + 5, 8, 8, '#3a2414'); rect(hx + 30, fl - hh + 5, 8, 8, '#3a2414'); rect(hx + 8, fl - hh + 5, 8, 1, '#ffcc6a'); rect(hx + 30, fl - hh + 5, 8, 1, '#ffcc6a');
          for (let k = 0; k < 16; k++) rect(hx - 6 + k * 1.6, fl - hh - k, 62 - k * 3.2, 1, k % 3 ? '#a8402a' : '#7a2a1a'); rect(hx + 22, fl - 1, 10, 2, '#6a4426'); for (let k = 0; k < 4; k++) rect(hx + 24, fl + k * 3, 6, 1, '#6a4426');
          for (let k = 0; k < 5; k++) rect(hx + 60 + k * 6, fl - 6 + Math.sin(k) * 1, 4, 5, ['#e83a3a', '#3a8ae8', '#ffd23f', '#f4f4f0', '#6ac84a'][k]); line(hx + 58, fl - 7, hx + 92, fl - 7, '#5a4a3a'); // kain on the clothesline
          rect(hx + 58, fl - 8, 1, b - fl + 8, '#6a4426'); rect(hx + 92, fl - 8, 1, b - fl + 8, '#6a4426');
        });
      },
      props(ry, sc, p, x) {
        if (p.k < .4) palm(x, ry, p.k);
        else if (p.k < .6) { const peck = Math.sin(t * 5 + p.k * 20) > .5 ? 2 : 0; pill(x + 6, ry - 8, 9, 6, '#f4f0e6', '#5a4a3a'); ball(x + 14, ry - 10 + peck, 2, '#f4f0e6', '#5a4a3a'); rect(x + 14, ry - 13 + peck, 2, 1, '#e83a3a'); rect(x + 16, ry - 10 + peck, 2, 1, '#ffb000'); rect(x + 4, ry - 10, 3, 3, '#3a3a42'); rect(x + 9, ry - 2, 1, 2, '#ffb000'); rect(x + 12, ry - 2, 1, 2, '#ffb000'); } // ayam
        else if (p.k < .8) { rect(x + 2, ry - 10, 20, 10, '#c89a5a'); rect(x + 2, ry - 10, 20, 1, '#e8c088'); for (const [dx, c] of [[4, '#ff8a2a'], [9, '#6ac84a'], [14, '#e83a3a']]) ball(x + dx + 1, ry - 12, 2, c, '#3a1a08'); rect(x + 11, ry - 26, 1, 16, '#6a4426'); for (let k = 0; k < 13; k++) rect(x + 5 + k * .5, ry - 26 + k * .4, 13 - k, 1, k % 2 ? '#e83a3a' : '#f4f4f0'); } // warung + umbrella
        else { rect(x + 9, ry - 16, 3, 16, '#8aa848'); for (const [dy, s] of [[-18, -1], [-18, 1], [-12, -1], [-12, 1]]) for (let k = 0; k < 8; k++) rect(x + 10 + s * k, ry + dy + k * .5 + (k > 5 ? k - 5 : 0), 1, 3, k % 3 ? '#5ab84a' : '#3a9a3a'); } // banana tree
      } },
    { at: 2000, ms: 'Bandar', en: 'City', top: '#5ab4ee', bot: '#dff4ff', road: { base: '#3a3c46', tex: 'asphalt', a: '#464854', edge: '#f4f4f0', dash: '#ffd23f', k1: '#f4f4f0', k2: '#1b1b22' },
      // Bright city: glass towers mirroring the sky, cranes, an LRT gliding along its viaduct; bus stop, lights, planters.
      far(hy, sc) {
        eachX(0, sc * .06, 300, x => { for (let k = 0; k < 10; k++) { const h = 30 + Math.round(hs(k + 40) * 50), bx = x + k * 30; rect(bx, hy - h, 26, h, fogc('#9ab8d8', .45)); } });
        eachX(0, sc * .14, 320, x => { for (let k = 0; k < 8; k++) { const h = 36 + Math.round(hs(k + 7) * 56), w = 18 + Math.round(hs(k + 13) * 14), bx = x + k * 40, H = Math.min(h, hy - 20); // glass towers
          for (let j = 0; j < H; j++) rect(bx, hy - H + j, w, 1, mix('#8ac8f0', '#3a6aa8', j / H)); rect(bx, hy - H, 2, H, '#c8e8ff'); rect(bx + w - 3, hy - H, 3, H, '#2a4a78');
          for (let j = 4; j < H; j += 5) rect(bx + 2, hy - H + j, w - 5, 1, 'rgba(255,255,255,.18)'); if (k % 3 === 0) rect(bx + w / 2, hy - H - 6, 1, 6, '#c8d0dc'); } });
        eachX(200, sc * .1, 60, x => { const H = Math.min(80, hy - 20); rect(x + 10, hy - H, 3, H, '#ffb000'); rect(x - 10, hy - H, 50, 2, '#ffb000'); line(x + 11, hy - H, x + 36, hy - H + 2, '#2a2a32'); rect(x + 34, hy - H + 2, 1, 14, '#2a2a32'); rect(x + 32, hy - H + 16, 5, 3, '#5a5a62'); }); // crane
      },
      mid(hy, sc) {
        const deck = hy - Math.min(34, hy * .35); for (let x = -((sc * .38) % 40); x < W + 40; x += 40) { rect(x, deck + 4, 6, hy - deck - 4, '#c8d0dc'); rect(x, deck + 4, 2, hy - deck - 4, '#e8eef4'); } rect(-10, deck, W + 20, 5, '#d8dee8'); rect(-10, deck + 5, W + 20, 1, '#8a94a8'); // LRT viaduct
        const tx = ((t * 40) % (W + 260)) - 130; for (let c = 0; c < 3; c++) { const cx1 = tx + c * 42; rect(cx1, deck - 11, 40, 11, '#f4f4f0'); rect(cx1, deck - 11, 40, 1, '#ffffff'); rect(cx1, deck - 4, 40, 2, '#2a8ae8'); for (let w = 0; w < 5; w++) rect(cx1 + 3 + w * 7, deck - 9, 5, 4, '#2a3a5a'); if (c === 2) rect(cx1 + 36, deck - 9, 4, 4, '#ffd23f'); } // train
      },
      props(ry, sc, p, x) {
        if (p.k < .3) { rect(x + 4, ry - 30, 2, 30, '#59607a'); rect(x + 4, ry - 30, 8, 2, '#59607a'); rect(x + 10, ry - 29, 4, 2, '#fff3a3'); rect(x + 14, ry - 6, 10, 6, '#8a8a92'); ball(x + 19, ry - 9, 4, '#4aa84a', '#1a4a1a'); } // lamp + planter
        else if (p.k < .55) { rect(x, ry - 18, 24, 2, '#2a8ae8'); rect(x + 1, ry - 16, 1, 16, '#8a8a92'); rect(x + 22, ry - 16, 1, 16, '#8a8a92'); rect(x + 2, ry - 15, 20, 10, 'rgba(180,220,255,.45)'); rect(x + 4, ry - 6, 16, 2, '#6a4a3a'); rect(x + 10, ry - 24, 4, 6, '#2a8ae8'); rect(x + 11, ry - 23, 2, 1, '#ffffff'); } // bus stop
        else if (p.k < .75) { rect(x + 9, ry - 26, 2, 26, '#3a3a42'); rect(x + 6, ry - 34, 8, 14, '#2a2a32'); const ph = Math.floor((t + p.k * 9) / 3) % 3; for (let k = 0; k < 3; k++) { const c = ['#ff3a3a', '#ffd23f', '#3aff6a'][k]; disc(x + 10, ry - 31 + k * 4, 1, k === ph ? c : dark(c, .7)); if (k === ph) glow(x + 10, ry - 31 + k * 4, 4, c, .3); } } // traffic light
        else { rect(x + 9, ry - 14, 2, 14, '#6a4a30'); ball(x + 10, ry - 18, 6, '#3aa84a', '#14401a'); ball(x + 7, ry - 15, 4, '#4ab85a', '#14401a'); } // street tree
      } },
    { at: 5000, ms: 'Pantai', en: 'Coast', top: '#3aa6e8', bot: '#d4f2fb', road: { base: '#4a4c56', tex: 'asphalt', a: '#c8b88a', edge: '#f4f4f0', dash: '#f4f4f0', k1: '#f4f4f0', k2: '#2a8ae8' },
      // Coast road: sea glittering, islands, a cable-stayed bridge; a lighthouse sweeping its beam, palms, umbrellas.
      far(hy, sc) {
        const sy = hy - 28; ridgeFill(sy, sc, .04, 8, 0, fogc('#4a8a6a', .45), .02);
        eachX(80, sc * .06, 260, x => { const deck = sy - 10; rect(x - 40, deck, 340, 2, fogc('#e8ecf1', .3)); for (const px of [60, 200]) { rect(px + x - 2, deck - 36, 4, 46, fogc('#f4f6f8', .3)); for (let k = 0; k < 7; k++) { line(x + px, deck - 34 + k * 2, x + px - 12 - k * 8, deck, fogc('#d8e0e8', .4)); line(x + px, deck - 34 + k * 2, x + px + 12 + k * 8, deck, fogc('#d8e0e8', .4)); } } }); // cable-stayed bridge
        rect(-10, sy, W + 20, hy - sy, '#2a8ad0'); for (let j = 0; j < 4; j++) dith(-10, sy + 2 + j * 6, W + 20, 2, j < 2 ? '#4aa8e8' : '#1a6ab0', j & 1);
        for (let i = 0; i < 40; i++) { const x = wrapX(i * 53 - sc * .15 + Math.sin(t + i) * 3, 3); if (Math.sin(t * 3 + i * 1.7) > .2) rect(x, sy + 2 + (i * 7) % (hy - sy - 6), 3, 1, '#e8f8ff'); }
        rect(-10, hy - 4, W + 20, 4, '#f0dca8'); rect(-10, hy - 5, W + 20, 1, '#ffffff'); // beach line + surf
      },
      mid(hy, sc) {
        eachX(260, sc * .38, 90, x => { const b = hy - 1, H = Math.min(64, hy - 24), c0 = x + 30;
          for (let j = 0; j < H; j++) { const w = Math.round(7 - j / H * 2.5); rect(c0 - w, b - j, w, 1, ((j / 8) | 0) % 2 ? '#f4f4f0' : '#e83a3a'); rect(c0, b - j, w, 1, ((j / 8) | 0) % 2 ? '#c8ccd4' : '#b8202e'); } // lighthouse
          rect(c0 - 6, b - H - 8, 12, 8, '#2a2a32'); rect(c0 - 4, b - H - 7, 8, 5, '#fff6b0'); tri(c0, b - H - 8, 4, 14, '#e83a3a'); glow(c0, b - H - 5, 8, '#fff6b0', .35);
          const a = t * 1.2, d = Math.cos(a); if (d > -.2) { const g = cx.globalAlpha; cx.globalAlpha = g * .2 * (d + .2); cx.fillStyle = '#fff6c8'; cx.beginPath(); cx.moveTo(c0, b - H - 5); cx.lineTo(c0 + Math.sin(a) * 160, b - H - 20); cx.lineTo(c0 + Math.sin(a) * 160, b - H + 10); cx.fill(); cx.globalAlpha = g; } // sweeping beam
          rect(c0 - 14, b - 4, 28, 4, '#8a8a92');
        });
      },
      props(ry, sc, p, x) {
        if (p.k < .45) palm(x, ry, p.k);
        else if (p.k < .65) { rect(x + 10, ry - 22, 1, 22, '#f4f4f0'); for (let k = 0; k < 12; k++) rect(x + 4 + k * .5, ry - 22 + k * .3, 13 - k, 1, k % 2 ? '#ff6a3a' : '#ffd23f'); pill(x + 2, ry - 4, 14, 3, '#3a8ae8', '#0a2a5a'); } // umbrella + towel
        else if (p.k < .82) { for (let k = 0; k < 4; k++) blk(x + 3 + k * 2, ry - 4 - k * 3, 12 - k * 4, 3, '#e8c890'); rect(x + 8, ry - 17, 1, 4, '#6a4426'); rect(x + 9, ry - 17, 3, 2, '#e83a3a'); } // sandcastle
        else { pill(x + 3, ry - 5, 16, 5, '#f4f4f0', '#5a5a62'); rect(x + 3, ry - 3, 16, 1, '#e83a3a'); rect(x + 10, ry - 14, 1, 9, '#6a4426'); } // perahu pulled up
      } },
    { at: 8000, ms: 'Tanah Tinggi', en: 'Highlands', top: '#4a3a8f', bot: '#ffa06a', tint: 'rgba(255,120,60,.06)', dusk: true, road: { base: '#3e3a48', tex: 'asphalt', a: '#4a4656', dash: '#ffd23f', k1: '#f4f4f0', k2: '#8a8a96' },
      // Highland sunset: mountains in layers of mist, tea terraces combed across the slope, a Tudor bungalow with chimney smoke.
      far(hy, sc) {
        for (const [f, off, col, fog, a] of [[.02, 44, '#7a5a9a', .45, .008], [.05, 30, '#5a4a7a', .3, .012], [.1, 14, '#3a4a5a', .15, .018]]) { ridgeFill(hy, sc, f, 20, off, fogc(col, fog), a, fogc(lite(col, .25), fog)); const g = cx.globalAlpha; cx.globalAlpha = g * .25; rect(-10, hy - off + 4, W + 20, 4, '#ffd0b0'); cx.globalAlpha = g; }
      },
      mid(hy, sc) {
        for (let x = 0; x < W; x += 2) { const wx = x + sc * .3, top = hy - 18 - Math.sin(wx * .012) * 6; for (let y = Math.round(top); y < hy; y++) rect(x, y, 2, 1, (Math.round(y + Math.sin(wx * .05) * 3) % 4) < 2 ? '#3a8a4a' : '#2a6a3a'); rect(x, top, 2, 1, '#5aaa5a'); } // tea terraces
        eachX(320, sc * .38, 70, x => { const b = Math.round(hy - 18 - Math.sin((x + sc * .3) * .012) * 6) + 2, S = Math.min(1, (hy - 14) / 80), h = Math.round(18 * S);
          rect(x, b - h, 44, h, '#f4f0e6'); for (const dx of [4, 14, 26, 38]) rect(x + dx, b - h, 2, h, '#4a2c16'); rect(x, b - h / 2, 44, 1, '#4a2c16'); rect(x + 8, b - h + 4, 4, 5, '#ffcc6a'); rect(x + 30, b - h + 4, 4, 5, '#ffcc6a'); // Tudor bungalow
          for (let k = 0; k < 12; k++) rect(x - 3 + k * 2, b - h - k, 50 - k * 4, 1, k % 2 ? '#6a2a1a' : '#8a3a22'); rect(x + 34, b - h - 14, 4, 10, '#8a5a3a');
          for (let k = 0; k < 4; k++) { const age = (t * .3 + k / 4) % 1, g = cx.globalAlpha; cx.globalAlpha = g * (1 - age) * .5; disc(x + 36 + age * 8, b - h - 16 - age * 20, 2 + age * 3, '#e8e0f0'); cx.globalAlpha = g; } });
      },
      props(ry, sc, p, x) {
        if (p.k < .45) { const h = 22 + Math.round(p.k * 20); for (let i = 0; i < h; i++) { const w = Math.round((h - i) / h * 7) + (i % 4 === 0 ? 1 : 0); rect(x + 10 - w, ry - i - 3, w, 1, '#2a6a3a'); rect(x + 10, ry - i - 3, w, 1, '#1a4a2a'); } rect(x + 9, ry - 3, 2, 3, '#5c4033'); } // pine
        else if (p.k < .7) { for (let k = 0; k < 3; k++) { rect(x + k * 8, ry - 8, 2, 8, '#c8ccd4'); } rect(x - 2, ry - 7, 22, 2, '#e8ecf0'); rect(x - 2, ry - 7, 22, 1, '#ffffff'); } // guard rail
        else if (p.k < .85) { rect(x + 2, ry - 10, 18, 10, '#8a5a3a'); rect(x + 2, ry - 10, 18, 1, '#b07a4a'); for (let k = 0; k < 6; k++) ball(x + 4 + k * 3, ry - 12, 1, '#e83a3a', '#5a0a0a'); rect(x + 10, ry - 22, 1, 12, '#6a4426'); rect(x + 4, ry - 22, 14, 5, '#f4f4f0'); rect(x + 6, ry - 20, 10, 1, '#e83a3a'); } // strawberry stall
        else { rect(x + 9, ry - 18, 2, 18, '#8a8a96'); for (let k = 0; k < 8; k++) rect(x + 5 + k * .5 + (k > 3 ? 4 - (k - 4) : k) * .3, ry - 24 + k, 10 - k, 1, '#ffd23f'); rect(x + 8, ry - 22, 4, 1, '#1b1b22'); line(x + 8, ry - 21, x + 11, ry - 19, '#1b1b22'); } // winding-road sign
      } },
    { at: 10500, ms: 'Tapak Pelancaran', en: 'Launch Site', top: '#05061a', bot: '#26306e', tint: 'rgba(10,20,70,.2)', night: true, road: { base: '#5a5e6a', tex: 'tiles', a: '#4a4e5a', b: '#6a6e7a', edge: '#ffd23f', k1: '#ffd23f', k2: '#1b1b22' },
      // Launch night: searchlights, a gantry with a rocket that lifts off on a cycle, steam, a radar dish, fuel tanks.
      far(hy, sc) {
        const g = cx.globalAlpha; cx.globalAlpha = g * .16; cx.fillStyle = '#fff6c2';
        for (const [ox, ang] of [[W * .2, -.4], [W * .7, .35]]) { const a = ang + Math.sin(t * .5 + ox) * .25; cx.beginPath(); cx.moveTo(ox, hy); cx.lineTo(ox + Math.sin(a) * hy * 1.2 - 12, 0); cx.lineTo(ox + Math.sin(a) * hy * 1.2 + 12, 0); cx.fill(); } cx.globalAlpha = g;
        eachX(0, sc * .08, 240, x => { for (const [hx, w, h] of [[10, 50, 18], [150, 40, 14]]) { rect(x + hx, hy - h, w, h, '#2a2f45'); for (let k = 0; k < w; k += 6) rect(x + hx + k, hy - h, 1, h, '#22273a'); rect(x + hx, hy - h, w, 1, '#3a4058'); rect(x + hx + w / 2 - 4, hy - 6, 8, 6, '#ffd98a'); } }); // hangars
        rect(-10, hy - 4, W + 20, 4, '#2a2f45');
      },
      mid(hy, sc) {
        eachX(260, sc * .3, 90, x => { const b = hy - 1, H = Math.min(110, hy - 16), cyc = (t % 24) / 24, lift = cyc > .7 ? ((cyc - .7) / .3) ** 2 * (hy + 40) : 0; // launch every 24 s
          for (let y = b - H; y < b; y += 6) { rect(x, y, 14, 1, '#59607a'); line(x, y, x + 14, y + 6, '#3a4058'); } rect(x, b - H, 1, H, '#7c86a6'); rect(x + 13, b - H, 1, H, '#59607a'); rect(x + 14, b - H * .7, 10, 2, '#7c86a6'); // gantry
          const rx = x + 24, ry0 = b - H * .9 - lift, rh = Math.round(H * .85); // rocket
          for (let j = 0; j < rh; j++) { const w = j < 10 ? Math.round(2 + j * .5) : 7; rect(rx - w, ry0 + j, w, 1, j < 10 ? '#e63946' : '#f4f4f0'); rect(rx, ry0 + j, w, 1, j < 10 ? '#b8202e' : '#c8ccd4'); }
          rect(rx - 7, ry0 + rh * .45, 14, 2, '#e63946'); tri(rx - 7, ry0 + rh, 6, 6, '#e63946'); tri(rx + 7, ry0 + rh, 6, 6, '#b8202e');
          if (cyc > .62) { const fl = Math.sin(t * 30) > 0 ? 1 : 0; for (let k = 0; k < 10 + fl * 3; k++) rect(rx - 4 + k * .4, ry0 + rh + k, 8 - k * .8, 1, k < 3 ? '#ffffff' : k < 7 ? '#ffd23f' : '#ff6a2a'); glow(rx, ry0 + rh + 4, 16, '#ffb84a', .35);
            for (let k = 0; k < 10; k++) { const age = ((t * .8 + k / 10) % 1), gg = cx.globalAlpha; cx.globalAlpha = gg * (1 - age) * .6; disc(rx + (k % 2 ? 1 : -1) * age * 40, b - 4 - age * 10, 4 + age * 10, '#c8c8d8'); cx.globalAlpha = gg; } } // smoke billowing
          else for (let k = 0; k < 3; k++) { const age = (t * .5 + k / 3) % 1, gg = cx.globalAlpha; cx.globalAlpha = gg * (1 - age) * .4; disc(rx + 10 + age * 10, ry0 + rh * .6 - age * 8, 2 + age * 4, '#e8e8f0'); cx.globalAlpha = gg; } // venting
        });
      },
      props(ry, sc, p, x) {
        if (p.k < .4) { pill(x + 2, ry - 12, 18, 10, '#d8dce4', '#3a3e4e'); rect(x + 5, ry - 2, 2, 2, '#59607a'); rect(x + 15, ry - 2, 2, 2, '#59607a'); if ((t + p.k * 3) % 1.2 < .6) { rect(x + 10, ry - 14, 2, 2, '#ff4d5e'); glow(x + 11, ry - 13, 4, '#ff4d5e', .4); } } // fuel tank
        else if (p.k < .65) { rect(x + 9, ry - 10, 2, 10, '#8a8a92'); const a = Math.sin(t * .8 + p.k * 9); for (let k = 0; k < 7; k++) rect(x + 10 - 7 + k + a * (k - 3) * .3, ry - 18 + Math.abs(k - 3) * .8, 1, 2, '#e8ecf0'); rect(x + 10, ry - 16, 1, 4, '#8a8a92'); } // radar dish turning
        else { rect(x + 9, ry - 32, 2, 32, '#59607a'); for (let k = 0; k < 3; k++) { rect(x + 4 + k * 4, ry - 34, 3, 3, '#fff6c2'); glow(x + 5 + k * 4, ry - 33, 4, '#fff6c2', .25); } } // floodlight mast
      } },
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
  const props = Array.from({ length: 14 }, (_, i) => ({ x: i * TILE / 14 + rnd() * 20, k: rnd() }));

  // ---------- state ----------
  let W = 0, H = 0, PX = 3, Vx = 0, Vy = 0, t = 0, last = 0, cruise = 0, wheelA = 0;
  let Z = ZONES, alt = 0, subCur = null;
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
      const ang = Math.atan2(dy, dx) - a;
      if (d > r - .8) c = '#2a2a32';                                                  // tyre
      else if (r <= 3) c = d < .5 ? '#e8eef4' : Math.abs(Math.sin(ang)) < .5 ? '#c8ccd4' : '#4a4a56'; // small: a spoke pair turning
      else { c = d > r - 1.8 ? '#5a5a66' : Math.abs(Math.sin(ang * 2)) < .3 ? '#c8ccd4' : '#3a3a44'; if (d < 1.1) c = '#e8eef4'; }
      rect(x + dx * sc, y + dy * sc, sc, sc, c);
    }
  }

  // ---------- background layers per zone ----------
  // ---------- drawing helpers ----------
  const line = (x0, y0, x1, y1, c, w = 1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0; for (let k = 0; k <= n; k++) rect(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, w, w, c); };
  const disc = (x, y, r, c) => { for (let dy = -r; dy <= r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); rect(x - w, y + dy, w * 2, 1, c); } };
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
  // Road surface 18px + kerb 3px at y. R = { base, tex, a, b, c, edge, dash, k1, k2 }; null = the classic asphalt.
  function drawRoad(y, sc, R) {
    R = R || { base: '#3b3e48', tex: 'asphalt', a: '#464a56', edge: '#f4f4f0', dash: '#f4f4f0', k1: '#ffd23f', k2: '#1b1b22' };
    const off = n => -(((sc % n) + n) % n), sp = (i, m) => ((i * 37 - sc) % m + m) % m;
    rect(-10, y, W + 20, 18, R.base);
    if (R.tex === 'asphalt') for (let i = 0; i < 70; i++) rect(sp(i, W), y + 2 + (i * 5) % 15, 1, 1, R.a);
    else if (R.tex === 'dirt') { for (let i = 0; i < 90; i++) rect(sp(i, W), y + 1 + (i * 5) % 16, 1 + (i % 3 === 0), 1, i % 3 ? R.a : R.b); rect(-10, y + 5, W + 20, 1, R.c); rect(-10, y + 12, W + 20, 1, R.c); }
    else if (R.tex === 'cobble') for (let r = 0; r < 3; r++) for (let x = off(10) - (r % 2) * 5; x < W + 10; x += 10) { const yy = y + r * 6; rect(x + 1, yy + 1, 8, 5, R.a); rect(x + 1, yy + 1, 8, 1, R.b); rect(x + 1, yy + 5, 8, 1, R.c); rect(x + 8, yy + 1, 1, 5, R.c); }
    else if (R.tex === 'planks') for (let x = off(7); x < W + 7; x += 7) { rect(x, y, 6, 18, R.a); rect(x, y, 1, 18, R.b); rect(x + 6, y, 1, 18, R.c); rect(x + 3, y + 2, 1, 1, R.c); rect(x + 3, y + 15, 1, 1, R.c); }
    else if (R.tex === 'tiles') { for (let x = off(9); x < W + 9; x += 9) { rect(x, y, 1, 18, R.a); rect(x + 1, y + 1, 3, 1, R.b); } rect(-10, y + 9, W + 20, 1, R.a); }
    else if (R.tex === 'sand') { for (let r = 0; r < 4; r++) for (let x = off(14); x < W + 14; x += 14) rect(x + r * 3, y + 3 + r * 4 + (r % 2), 7, 1, r % 2 ? R.a : R.b); for (let i = 0; i < 30; i++) rect(sp(i * 3, W), y + 2 + (i * 7) % 14, 1, 1, R.c); }
    else if (R.tex === 'tissue') { for (let r = 0; r < 3; r++) for (let x = off(16) - r * 5; x < W + 16; x += 16) { rect(x + 1, y + 1 + r * 6, 14, 5, R.a); rect(x + 2, y + 1 + r * 6, 12, 1, R.b); rect(x + 6, y + 3 + r * 6, 2, 2, R.c); } }
    else if (R.tex === 'circuit') { for (const ty of [4, 13]) rect(-10, y + ty, W + 20, 1, R.a); for (let x = off(30); x < W + 30; x += 30) { rect(x + 8, y + 4, 1, 9, R.a); rect(x + 7, y + 3, 3, 3, R.b); rect(x + 7, y + 12, 3, 3, R.b); rect(x + 20, y + 7, 6, 4, '#1b1b22'); rect(x + 21, y + 6, 1, 1, R.b); rect(x + 24, y + 11, 1, 1, R.b); }
      for (let k = 0; k < 4; k++) { const px = ((t * 60 + k * 97 - sc) % (W + 20) + W + 20) % (W + 20) - 10; glow(px, y + (k % 2 ? 13 : 4), 3, R.c, .5); rect(px, y + (k % 2 ? 13 : 4), 2, 1, '#ffffff'); } }
    else if (R.tex === 'wet') { for (let i = 0; i < 50; i++) rect(sp(i, W), y + 2 + (i * 5) % 15, 1, 1, R.a); for (let k = 0; k < 9; k++) { const px = ((k * 53 - sc * 1.2) % (W + 30) + W + 30) % (W + 30) - 15, g = cx.globalAlpha; cx.globalAlpha = g * (.25 + .15 * Math.sin(t * 3 + k)); rect(px, y + 3 + (k * 4) % 12, 10 + (k % 3) * 5, 1, R.b); cx.globalAlpha = g; } } // reflections on wet tarmac
    else if (R.tex === 'neon') { for (let x = off(12); x < W + 12; x += 12) rect(x, y, 1, 18, R.a); for (const ty of [6, 12]) rect(-10, y + ty, W + 20, 1, R.a); }
    if (R.edge) { rect(-10, y, W + 20, 1, R.edge); rect(-10, y + 17, W + 20, 1, R.edge); }
    if (R.dash) for (let x = off(24); x < W; x += 24) rect(x, y + 9, 12, 1, R.dash);
    for (let x = off(8); x < W + 8; x += 8) { rect(x, y + 18, 4, 3, R.k1); rect(x + 4, y + 18, 4, 3, R.k2); }
  }
  function palm(x, ry, k) { // leaning coconut palm with coconuts
    const h = 26 + Math.round(k * 30), lean = k > .2 ? 1 : -1; for (let i = 0; i < h; i++) rect(x + 6 + Math.round(Math.sin(i / h * 1.6) * 4 * lean), ry - i, 3, 1, i % 4 ? '#9a7a52' : '#6f5236');
    const tx = x + 7 + Math.round(Math.sin(1.6) * 4 * lean), ty = ry - h, sw = Math.sin(t * 1.5 + k * 6) * .6; for (const [dx, dy] of [[-11, 4], [-7, 7], [9, 4], [12, 7], [-4, -3], [5, -3]]) for (let q = 0; q < 10; q++) rect(tx + dx * q / 10 + sw * q / 10, ty + dy * q / 10 + q * q / 16, 2, 1, q > 6 ? '#4aa84a' : '#2f8a3a');
    for (const dx of [-2, 1]) ball(tx + dx, ty + 3, 1, '#7a5a2a', '#3a2410');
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
      { at: 0, ms: 'Zaman Prasejarah', en: 'Prehistoric Age', road: { base: '#8a6a48', tex: 'dirt', a: '#a8865a', b: '#6a4e34', c: '#7a5c3e', k1: '#6a8a4a', k2: '#4f6e3a' }, top: '#6f86c0', bot: '#ffcf9e', dusk: true,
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
      { at: 2000, ms: 'Tamadun Awal', en: 'Early Civilisations', road: { base: '#c8a068', tex: 'cobble', a: '#e2be86', b: '#f6dcae', c: '#a87e4a', k1: '#e8c890', k2: '#b88a54' }, top: '#2f7fd0', bot: '#ffe2a6',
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
      { at: 5000, ms: 'Yunani & Rom', en: 'Greece & Rome', road: { base: '#9a9488', tex: 'cobble', a: '#d8d2c4', b: '#f4f0e6', c: '#8a8478', k1: '#f4f0e6', k2: '#b8b0a0' }, top: '#2a78d8', bot: '#e6f4ff',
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
      { at: 8000, ms: 'Kesultanan Melayu Melaka', en: 'Melaka Sultanate', road: { base: '#3a2414', tex: 'planks', a: '#a8784a', b: '#d0a070', c: '#6a4426', k1: '#5a3a1e', k2: '#3a2414' }, top: '#a8507a', bot: '#ffd890', dusk: true,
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
      { at: 10500, ms: 'Merdeka & Malaysia', en: 'Merdeka & Malaysia', road: { base: '#2e3140', tex: 'asphalt', a: '#3a3e4e', edge: '#ffd23f', dash: '#f4f4f0', k1: '#f4f4f0', k2: '#1b1b22' }, top: '#0c1446', bot: '#7a3a6a', night: true,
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
      { at: 0, ms: 'Dunia Sel', en: 'Cell World', road: { base: '#3a1858', tex: 'tissue', a: '#5a2a7a', b: '#ff7ae0', c: '#4a78ff', k1: '#ff6fe0', k2: '#a8389c' }, top: '#0e0824', bot: '#36184e', noSky: true,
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
      { at: 2000, ms: 'Hutan Hujan Tropika', en: 'Tropical Rainforest', road: { base: '#6a4a30', tex: 'dirt', a: '#8a6440', b: '#4a3220', c: '#5a3e28', k1: '#3f8a46', k2: '#2a6a34' }, top: '#7ec8c0', bot: '#fbe6b0',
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
      { at: 5000, ms: 'Paya Bakau', en: 'Mangrove Swamp', road: { base: '#2a1a14', tex: 'planks', a: '#8a6040', b: '#b88a5a', c: '#4a2e1c', k1: '#5a3a28', k2: '#2a1a14' }, top: '#5a4a9a', bot: '#ffb07a', dusk: true,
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
      { at: 8000, ms: 'Terumbu Karang', en: 'Coral Reef', road: { base: '#e8d4a0', tex: 'sand', a: '#f6e6bc', b: '#d4bc84', c: '#ff8fb0', k1: '#c8b078', k2: '#a8905a' }, top: '#062a5a', bot: '#1a8ab8', noSky: true,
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
      { at: 10500, ms: 'Tubuh Manusia', en: 'Human Body', road: { base: '#6a1424', tex: 'tissue', a: '#8a2234', b: '#c83a4e', c: '#4a0a18', k1: '#c8283a', k2: '#6a0f1c' }, top: '#1a0410', bot: '#6a1424', noSky: true,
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
      { at: 0, ms: 'Zaman Alkimia', en: 'Age of Alchemy', road: { base: '#2a2440', tex: 'cobble', a: '#4a4262', b: '#6a6282', c: '#1e1a30', k1: '#4a4262', k2: '#2a2440' }, top: '#1c1440', bot: '#7a4a7a', night: true,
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
      { at: 2000, ms: 'Makmal Sekolah', en: 'School Lab', road: { base: '#e8eef0', tex: 'tiles', a: '#b8c8d0', b: '#ffffff', k1: '#3a8ae8', k2: '#f4f4f0' }, top: '#d8ecf4', bot: '#f4f6f0', noSky: true,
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
      { at: 5000, ms: 'Industri Kimia', en: 'Chemical Industry', road: { base: '#6a6a72', tex: 'asphalt', a: '#7a7a84', edge: '#ffd23f', k1: '#ffd23f', k2: '#1b1b22' }, top: '#2a2a5a', bot: '#ff9a5a', dusk: true,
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
      { at: 8000, ms: 'Elektrokimia', en: 'Electrochemistry', road: { base: '#0a3a2a', tex: 'circuit', a: '#c8a040', b: '#e8c860', c: '#6affff', k1: '#c8a040', k2: '#0a2a1e' }, top: '#060a24', bot: '#1a2a6a', night: true,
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
      { at: 10500, ms: 'Polimer & Bahan', en: 'Polymers & Materials', road: { base: '#1a0a2e', tex: 'neon', a: '#5a2a8a', edge: '#ff6ad8', dash: '#6ad8ff', k1: '#ff6ad8', k2: '#1a0a2e' }, top: '#140a32', bot: '#ff5aa8', night: true, noSky: true,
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
      { at: 0, ms: 'Mekanik Newton', en: "Newton's Mechanics", road: { base: '#7a6242', tex: 'dirt', a: '#9a8058', b: '#5e4a30', c: '#6a5438', k1: '#5aa840', k2: '#3f8a30' }, top: '#7ac0f0', bot: '#f6f0c8',
        // Summer countryside: a trebuchet's stone flying a dotted parabola, a windmill, Newton's apple tree, a big pendulum.
        far(hy, sc) {
          for (const [f, off, col, fog] of [[.04, 24, '#8ac07a', .4], [.09, 12, '#6aac5a', .2]]) for (let x = 0; x < W; x += 2) { const wx = x + sc * f, y = hy - off - Math.sin(wx * .018) * 8 - Math.sin(wx * .041 + 1) * 4; rect(x, y, 2, hy - y, fogc(col, fog)); rect(x, y, 2, 1, fogc(lite(col, .35), fog)); }
          eachX(40, sc * .09, 200, x => { const b = hy - 18, mx = x + 150, a = t * 1.2; // windmill
            for (let j = 0; j < 26; j++) rect(mx - 4 + j * .12, b - j, 8 - j * .24, 1, j % 6 ? '#f0e8d8' : '#c8b8a0'); tri(mx, b - 26, 5, 12, '#a8503a');
            for (let k = 0; k < 4; k++) { const ang = a + k * 1.571; line(mx, b - 26, mx + Math.cos(ang) * 14, b - 26 + Math.sin(ang) * 14, '#6a4a30'); line(mx + Math.cos(ang) * 4 - Math.sin(ang) * 2, b - 26 + Math.sin(ang) * 4 + Math.cos(ang) * 2, mx + Math.cos(ang) * 14 - Math.sin(ang) * 2, b - 26 + Math.sin(ang) * 14 + Math.cos(ang) * 2, '#f4f0e6'); }
            const tx = x + 20; line(tx, b, tx + 6, b - 14, '#6a4a30', 2); line(tx + 12, b, tx + 6, b - 14, '#6a4a30', 2); const ph = (t * .4) % 1, arm = ph < .1 ? -2.4 + ph * 16 : -.8; line(tx + 6, b - 14, tx + 6 + Math.cos(arm) * 12, b - 14 + Math.sin(arm) * 12, '#4a3220', 2); // trebuchet
            const R = Math.min(110, W * .4), H2 = Math.min(50, hy * .45); for (let k = 0; k <= 20; k++) { const u = k / 20; if (k % 2 === 0) rect(tx + 12 + u * R, b - 20 - 4 * H2 * u * (1 - u) + u * 20, 1, 1, '#ffffff'); } // trajectory
            if (ph > .1) { const u = (ph - .1) / .9; ball(tx + 12 + u * R, b - 20 - 4 * H2 * u * (1 - u) + u * 20, 2, '#8a8a92', '#2a2a30'); } });
        },
        mid(hy, sc) {
          eachX(300, sc * .38, 150, x => { const tx = x + 40, b = hy - 1, top = b - Math.min(62, hy - 30);
            line(tx, b, tx - 2, top + 14, '#6a4a30', 4); line(tx - 1, top + 22, tx - 16, top + 10, '#6a4a30', 2); line(tx, top + 18, tx + 14, top + 8, '#6a4a30', 2);
            for (const [dx, dy, r] of [[-18, 6, 12], [16, 4, 12], [0, -6, 15], [-8, 10, 10], [10, 12, 10]]) ball(tx + dx, top + dy, r, '#4aa84a', '#1a4a1e');
            for (const [dx, dy] of [[-14, 8], [12, 2], [2, -4], [-4, 14], [16, 12]]) ball(tx + dx, top + dy, 2, '#e83a3a', '#5a0a0a');
            const ph = (t * .5) % 1.4, fy = Math.min(b - 4 - (top + 18), 9.8 * 12 * ph * ph / 2); if (ph < 1.2) ball(tx + 6, top + 18 + fy, 2, '#e83a3a', '#5a0a0a'); // falling apple: s = ½gt²
            rect(tx + 12, b - 9, 6, 9, '#3a3a6a'); disc(tx + 15, b - 12, 3, '#f0c8a0'); rect(tx + 12, b - 15, 6, 2, '#e8e8e8'); rect(tx + 18, b - 8, 4, 3, '#c83a2a'); // Newton reading under the tree
            const px = x + 110, ph2 = Math.sin(t * 1.6) * .6, L = Math.min(48, hy - 34); rect(px - 16, b - L - 6, 32, 2, '#6a4a30'); rect(px - 16, b - L - 6, 2, L + 6, '#6a4a30'); rect(px + 14, b - L - 6, 2, L + 6, '#6a4a30'); // pendulum frame
            const bx = px + Math.sin(ph2) * L * .8, by = b - L - 4 + Math.cos(ph2) * L * .8; line(px, b - L - 4, bx, by, '#2a2a30'); ball(bx, by, 4, '#c8a040', '#3a2a08');
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .3) { rect(x + 1, ry - 14, 20, 2, '#5a5a62'); rect(x + 1, ry - 14, 1, 14, '#5a5a62'); rect(x + 20, ry - 14, 1, 14, '#5a5a62'); rect(x, ry - 1, 22, 1, '#3a3a42'); // Newton's cradle
            const s = Math.sin(t * 5), aL = s < 0 ? s * .7 : 0, aR = s > 0 ? s * .7 : 0;
            for (let k = 0; k < 5; k++) { const a = k === 0 ? aL : k === 4 ? aR : 0, hx = x + 5 + k * 3, bx = hx + Math.sin(a) * 9, by = ry - 13 + Math.cos(a) * 9; line(hx, ry - 13, bx, by, '#8a8a92'); ball(bx, by, 1, '#c8c8d0', '#2a2a30'); } }
          else if (p.k < .55) { for (let i = 0; i < 18; i++) rect(x + 2 + i, ry - 1 - i * .7, 1, i * .7 + 1, '#a8885a'); const u = (t * .5 + p.k) % 1; blk(x + 14 - u * u * 12, ry - 16 + u * u * 8.4, 5, 4, '#3a8ae8'); } // block sliding down the incline, accelerating
          else if (p.k < .78) { rect(x + 2, ry - 24, 14, 2, '#5a5a62'); const ext = 8 + Math.sin(t * 4 + p.k * 9) * 4; for (let i = 0; i < ext; i++) rect(x + 8 + (i % 2 ? 2 : -2), ry - 22 + i, 1, 1, '#8a8a92'); blk(x + 5, ry - 22 + ext, 8, 5, '#e8c040'); } // spring + mass: SHM
          else { ball(x + 10, ry - 20, 3, '#8a8a92', '#2a2a30'); line(x + 7, ry - 20, x + 7, ry - 6, '#3a3a42'); line(x + 13, ry - 20, x + 13, ry - 12, '#3a3a42'); blk(x + 4, ry - 6, 6, 6, '#c83a2a'); blk(x + 11, ry - 12, 5, 4, '#3a8ae8'); } // pulley
        } },
      { at: 2000, ms: 'Gelombang', en: 'Waves', road: { base: '#c8a878', tex: 'planks', a: '#e0c494', b: '#f6dcaa', c: '#9a7a4e', k1: '#f4f4f0', k2: '#3aa8e8' }, top: '#3aa8e8', bot: '#e8f8ff',
        // Bright beach: rolling sine waves, a sailboat, a speaker stack pushing out sound fronts, a standing wave on a string.
        far(hy, sc) {
          const sy = hy - 34;
          for (const [k, col, amp, f, sp] of [[0, '#2a7ac8', 2, .05, 1], [1, '#3a98e0', 3, .07, 1.6], [2, '#5ab8f0', 4, .09, 2.3]]) for (let x = 0; x < W; x++) { const y = sy + k * 9 + Math.sin(x * f - t * sp + k) * amp; rect(x, y, 1, hy - y, col); if (Math.sin(x * f - t * sp + k) > .85) rect(x, y, 1, 1, '#ffffff'); }
          const bx = wrapX(80 - sc * .04 + t * 4, 20), by = sy + 3 + Math.sin(t * 2) * 2; for (let k = 0; k < 3; k++) rect(bx + k, by + k, 16 - k * 2, 1, '#f4f4f0'); rect(bx + 8, by - 14, 1, 14, '#3a2a1a'); for (let j = 0; j < 12; j++) rect(bx + 9, by - 13 + j, j * .7 + 1, 1, '#ff5a5a'); // sailboat
          for (let k = 0; k < 3; k++) { const gx = wrapX(k * 120 + t * 12 - sc * .02, 8), gy = 18 + k * 8 + Math.sin(t * 2 + k) * 3, f = Math.sin(t * 6 + k) > 0 ? 1 : 0; rect(gx - 3, gy - f, 3, 1, '#f4f4f0'); rect(gx, gy, 1, 1, '#f4f4f0'); rect(gx + 1, gy - f, 3, 1, '#f4f4f0'); } // gulls
        },
        mid(hy, sc) {
          eachX(300, sc * .38, 160, x => { const b = hy - 1, sh = Math.min(54, hy - 30), beat = Math.max(0, Math.sin(t * 8));
            blk(x + 10, b - sh, 22, sh, '#2a2a32'); for (const [dy, r] of [[10, 6], [sh * .5 + 2, 8], [sh - 10, 5]]) { if (dy > sh - 4) continue; disc(x + 21, b - sh + dy, r + 1, '#5a5a62'); disc(x + 21, b - sh + dy, r - Math.round(beat), '#1b1b22'); disc(x + 21, b - sh + dy, 2, '#8a8a92'); } // speaker stack
            for (let k = 0; k < 4; k++) { const r = ((t * 30 + k * 14) % 56) + 8, g = cx.globalAlpha; cx.globalAlpha = g * (1 - r / 64); for (let a = -.9; a <= .9; a += .08) rect(x + 32 + Math.cos(a) * r, b - sh / 2 + Math.sin(a) * r, 1, 1, '#ffffff'); cx.globalAlpha = g; } // sound fronts
            const x0 = x + 96, x1 = x + 150, sy2 = b - 20; rect(x0 - 1, sy2 - 14, 2, 34, '#6a4a30'); rect(x1, sy2 - 14, 2, 34, '#6a4a30'); // standing wave, 3 loops
            for (let i = 0; i <= x1 - x0; i++) { const y = Math.sin(i / (x1 - x0) * Math.PI * 3) * Math.cos(t * 9) * 8; rect(x0 + i, sy2 + y, 1, 1, '#ffd23f'); rect(x0 + i, sy2 - y, 1, 1, 'rgba(255,210,63,.35)'); }
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .3) { const v = Math.sin(t * 40) > 0 ? 1 : 0; rect(x + 9, ry - 6, 2, 6, '#8a8a92'); rect(x + 6 - v, ry - 18, 2, 12, '#c8c8d0'); rect(x + 12 + v, ry - 18, 2, 12, '#c8c8d0'); rect(x + 6, ry - 7, 8, 2, '#c8c8d0'); // tuning fork
            for (let k = 1; k < 3; k++) for (let a = -.7; a < .7; a += .2) rect(x + 15 + Math.cos(a) * k * 4, ry - 12 + Math.sin(a) * k * 4, 1, 1, '#ffffff'); }
          else if (p.k < .55) { const bob = Math.round(Math.sin(t * 2 + p.k * 9) * 2); pill(x + 4, ry - 9 + bob, 12, 6, '#ff5a3a', '#4a0a08'); rect(x + 4, ry - 7 + bob, 12, 1, '#f4f4f0'); rect(x + 9, ry - 16 + bob, 2, 7, '#5a5a62'); ball(x + 10, ry - 17 + bob, 2, '#ffd23f', '#5a3a08'); } // buoy
          else if (p.k < .8) { for (let i = 0; i < 22; i++) { const c = Math.sin(i * .6 - t * 6) * .5 + .5, xx = x + i * (.7 + c * .5); rect(xx, ry - 9, 1, 7, c > .7 ? '#ff6ad8' : '#c84aa8'); } } // slinky: compressions travelling
          else { line(x + 10, ry, x + 10, ry - 20, '#8a6a4a'); for (let k = -6; k <= 6; k++) rect(x + 10 + k, ry - 20 + Math.abs(k) * .5, 1, 1, k % 2 ? '#ff5a5a' : '#ffffff'); for (let k = -6; k <= 6; k++) rect(x + 10 + k, ry - 19 + Math.abs(k) * .5, 1, 1, k % 2 ? '#ff5a5a' : '#ffffff'); } // beach umbrella
        } },
      { at: 5000, ms: 'Elektrik & Magnet', en: 'Electricity & Magnetism', road: { base: '#1e2230', tex: 'wet', a: '#3a4a6a', b: '#8aa8d8', edge: '#c8d0dc', dash: '#c8d0dc', k1: '#c8d0dc', k2: '#2a2e3a' }, top: '#080c1c', bot: '#2a3050', noSky: true,
        // Thunderstorm: rain, lightning that lights the sky, a Tesla coil throwing arcs, a bar magnet's field lines in iron filings.
        far(hy, sc) {
          const lp = (t * .35) % 1, strike = lp < .06, bx0 = 40 + hs(Math.floor(t * .35)) * (W - 80);
          if (strike && !calm) { const g = cx.globalAlpha; cx.globalAlpha = g * (1 - lp / .06) * .45; rect(-10, 0, W + 20, hy, '#c8d8ff'); cx.globalAlpha = g; }
          for (let k = 0; k < 7; k++) { const x = wrapX(k * 70 - sc * .03 + t * 4, 40), y = 8 + (k % 3) * 8; blob(x, y, 22, k, '#1a2038'); blob(x - 4, y - 3, 18, k, '#262c48'); } // storm clouds
          for (let x = 0; x < W; x += 2) { const h = 8 + Math.round(hs(Math.floor((x + sc * .06) / 12)) * 22); rect(x, hy - h, 2, h, '#141828'); if (hs(x * 7 + h) > .93) rect(x, hy - h + 4, 1, 1, '#ffd98a'); } // city
          if (strike && !calm) { let px = bx0, py = 14; for (let k = 0; k < 14 && py < hy - 10; k++) { const nx = px + (hs(k + Math.floor(t * .35) * 31) - .5) * 14, ny = py + (hy - 20) / 12; line(px, py, nx, ny, '#ffffff', 2); if (k === 5) line(nx, ny, nx + 12, ny + 14, '#c8d8ff'); px = nx; py = ny; } } // bolt
          const g = cx.globalAlpha; cx.globalAlpha = g * .35; for (let k = 0; k < 60; k++) { const rx = wrapX(k * 23 - t * 60, 4), ry = ((k * 41 + t * 160) % (hy + 10)); line(rx, ry, rx - 2, ry + 5, '#8aa0c8'); } cx.globalAlpha = g; // rain
        },
        mid(hy, sc) {
          eachX(300, sc * .38, 170, x => { const b = hy - 1, ch = Math.min(56, hy - 30), c0 = x + 30;
            rect(c0 - 8, b - 6, 16, 6, '#3a3a42'); for (let j = 0; j < ch - 14; j++) rect(c0 - 4, b - 6 - j, 8, 1, j % 2 ? '#c87a3a' : '#e89a5a'); // secondary coil
            const ty = b - ch; ball(c0, ty, 7, '#c8c8d0', '#2a2a30'); rect(c0 - 11, ty + 1, 22, 3, '#a8a8b0'); // toroid
            if (!calm) for (let k = 0; k < 3; k++) if (Math.sin(t * 13 + k * 2.1) > .2) { let px = c0, py = ty, a = -2.6 + k * 1.1 + Math.sin(t * 7 + k) * .4; for (let s = 0; s < 7; s++) { const nx = px + Math.cos(a) * 4 + (Math.random() - .5) * 3, ny = py + Math.sin(a) * 4 + (Math.random() - .5) * 3; line(px, py, nx, ny, '#c8b8ff'); px = nx; py = ny; } glow(px, py, 4, '#a88aff', .4); }
            glow(c0, ty, 14, '#8a6aff', .15);
            const mx = x + 112, my = b - 22, ML = 36; // bar magnet with field lines
            for (let k = 1; k <= 4; k++) { const r = k * 6; for (let a = 0; a < 6.28; a += .12) { const fx = mx + Math.cos(a) * (ML / 2 + r * .9), fy = my + Math.sin(a) * r; if (Math.abs(fx - mx) < ML / 2 && Math.abs(fy - my) < 4) continue; if ((a * 10 + k) % 2 < 1.3) rect(fx, fy, 1, 1, '#9aa8c8'); } }
            rect(mx - ML / 2, my - 4, ML / 2, 8, '#e83a3a'); rect(mx, my - 4, ML / 2, 8, '#3a6ae8'); rect(mx - ML / 2, my - 4, ML, 1, '#ffffff'); rect(mx - ML / 2 + 3, my - 1, 2, 3, '#ffffff'); rect(mx + ML / 2 - 6, my - 1, 3, 3, '#ffffff'); // N / S
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .35) { ball(x + 10, ry - 7, 7, '#c8a040', '#3a2a08'); disc(x + 10, ry - 7, 5, '#f4f0e6'); const a = -1.57 + Math.sin(t * 3 + p.k * 9) * .3 * Math.exp(-((t + p.k * 5) % 4)); line(x + 10, ry - 7, x + 10 + Math.cos(a) * 4, ry - 7 + Math.sin(a) * 4, '#e83a3a'); line(x + 10, ry - 7, x + 10 - Math.cos(a) * 4, ry - 7 - Math.sin(a) * 4, '#3a3a42'); } // compass settling
          else if (p.k < .65) { for (let k = 0; k < 9; k++) { const a = Math.PI + k * Math.PI / 8; rect(x + 10 + Math.cos(a) * 7, ry - 10 + Math.sin(a) * 7, 3, 3, k < 2 || k > 6 ? (k < 2 ? '#e83a3a' : '#3a6ae8') : '#c83a3a'); } rect(x + 2, ry - 10, 3, 9, '#e8e8f0'); rect(x + 15, ry - 10, 3, 9, '#e8e8f0'); for (let k = 0; k < 3; k++) rect(x + 4 + k * 2, ry - 1 + k % 2, 4, 1, '#c8c8d0'); } // horseshoe magnet + paperclips
          else { rect(x + 3, ry - 8, 16, 8, '#3a3a42'); for (let k = 0; k < 7; k++) rect(x + 4 + k * 2, ry - 8, 1, 8, '#c87a3a'); const a = (t * 3) % 1; rect(x + 3 + a * 16, ry - 11, 2, 1, '#6affff'); rect(x + 19 - a * 16, ry + 0, 2, 1, '#6affff'); } // solenoid, current flowing
        } },
      { at: 8000, ms: 'Cahaya & Optik', en: 'Light & Optics', road: { base: '#10142a', tex: 'neon', a: '#22284a', edge: '#ffffff', dash: '#ffd23f', k1: '#ff4a5a', k2: '#4a8aff' }, top: '#040818', bot: '#1a2a4a', night: true, noSky: true,
        // Under the aurora: a prism fanning white light into a spectrum, a lens bringing rays to a focus, lasers off mirrors.
        far(hy, sc) {
          for (let b = 0; b < 3; b++) for (let x = 0; x < W; x += 2) { const wx = x + sc * .02 + b * 50, y0 = 12 + b * 8 + Math.sin(wx * .02 + t * .5 + b) * 8, h = 16 + Math.sin(wx * .05 + t) * 8, g = cx.globalAlpha; // aurora curtains
            cx.globalAlpha = g * (.12 + .1 * Math.sin(wx * .07 + t * 1.3)); rect(x, y0, 2, h, b === 1 ? '#a86aff' : '#4affa8'); cx.globalAlpha = g; }
          ridgeFill(hy, sc, .05, 10, 6, '#0a1024', .015, '#1a2a4a'); ridgeFill(hy, sc, .1, 6, 0, '#060a18', .025);
        },
        mid(hy, sc) {
          eachX(300, sc * .38, 180, x => { const b = hy - 1, py = b - 22, px = x + 50, ps = 16; // prism
            line(x - 40, py + 4, px - 6, py + 2, '#ffffff', 2); glow(px - 6, py + 2, 5, '#ffffff', .3);
            const spec = ['#ff3a3a', '#ff8a2a', '#ffe82a', '#4aff6a', '#3ab8ff', '#4a5aff', '#b04aff']; spec.forEach((c, k) => { const g = cx.globalAlpha; cx.globalAlpha = g * .85; line(px + 4, py + 2, px + 46, py - 10 + k * 4.5 + Math.sin(t * 2) * .5, c, 2); cx.globalAlpha = g; });
            for (let j = 0; j < ps; j++) { const w = j * .65; rect(px - w, py - ps / 2 + j, w * 2, 1, j < 3 ? '#e8f4ff' : 'rgba(200,230,255,.55)'); rect(px - w, py - ps / 2 + j, 1, 1, '#ffffff'); }
            const lx = x + 130, ly = b - 26; for (let j = -12; j <= 12; j++) { const w = Math.round(3 * Math.sqrt(1 - (j / 12) ** 2)); rect(lx - w, ly + j, w * 2, 1, 'rgba(180,230,255,.6)'); rect(lx - w, ly + j, 1, 1, '#e8f8ff'); } rect(lx - 1, ly + 12, 2, b - ly - 12, '#5a5a62'); // convex lens
            for (let k = -2; k <= 2; k++) { const yy = ly + k * 4; line(lx - 30, yy, lx, yy, '#ff5a5a'); line(lx, yy, lx + 24, ly, '#ff5a5a'); } glow(lx + 24, ly, 4, '#ff8a8a', .5); // rays to the focus
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .35) { rect(x + 2, ry - 4, 5, 4, '#3a3a42'); line(x + 7, ry - 3, x + 15, ry - 3, '#ff2a4a'); line(x + 15, ry - 3, x + 15, ry - 24, '#ff2a4a'); glow(x + 15, ry - 3, 3, '#ff2a4a', .5); line(x + 12, ry, x + 18, ry - 6, '#c8d8e8', 2); } // laser off a 45° mirror
          else if (p.k < .65) { rect(x + 7, ry - 6, 6, 6, '#3a3a42'); for (let k = 0; k < 9; k++) { const a = -2.6 + k * .14, len = 10 + (k % 3) * 2, ex = x + 10 + Math.cos(a) * len, ey = ry - 6 + Math.sin(a) * len, c = ['#ff6ad8', '#6ad8ff', '#ffd23f'][(k + Math.floor(t * 2)) % 3]; line(x + 10, ry - 6, ex, ey, 'rgba(200,220,255,.35)'); rect(ex, ey, 2, 2, c); glow(ex, ey, 2, c, .4); } } // fibre-optic lamp
          else { const on = .6 + .4 * Math.sin(t * 2 + p.k * 9); glow(x + 10, ry - 12, 10, '#fff4a0', .25 * on); ball(x + 10, ry - 12, 5, '#fff8c0', '#5a4a10'); rect(x + 8, ry - 7, 5, 4, '#8a8a92'); rect(x + 9, ry - 3, 3, 3, '#5a5a62'); } // bulb
        } },
      { at: 10500, ms: 'Angkasa & Kuantum', en: 'Space & Quantum', road: { base: '#0a0820', tex: 'neon', a: '#1e1a48', edge: '#8a6aff', dash: '#6ad8ff', k1: '#8a6aff', k2: '#0a0820' }, top: '#02030f', bot: '#140a3a', night: true, noSky: true,
        // Deep space: a turning spiral galaxy, nebula glow, a ringed planet, a giant Bohr atom, Schrodinger's box.
        far(hy, sc) {
          for (let j = 0; j < 7; j++) { glow(W * .3 + (hs(j) - .5) * 70, hy * .38 + (hs(j + 9) - .5) * 30, 8 + hs(j + 3) * 12, j % 2 ? '#8a3aff' : '#ff4ad8', .06); glow(W * .62 + (hs(j + 20) - .5) * 80, hy * .55 + (hs(j + 29) - .5) * 26, 8 + hs(j + 23) * 12, j % 2 ? '#2ac8ff' : '#3a6aff', .05); } // nebulae
          const gx = wrapX(W * .2 - sc * .01, 40), gy = hy * .3; for (let k = 0; k < 180; k++) { const arm = k % 2, u = k / 180, r = 2 + u * 30, a = arm * Math.PI + u * 5.2 + t * .1, j = (hs(k) - .5) * (2 + u * 4); rect(gx + Math.cos(a) * r * 1.4 + j, gy + Math.sin(a) * r * .55 + j * .4, 1, 1, u < .2 ? '#fff4d0' : k % 5 ? '#a8a8ff' : '#ff8ad8'); } glow(gx, gy, 6, '#fff4d0', .4); // galaxy
          const sx = wrapX(W * .78 - sc * .015, 30), sy = hy * .42; // ringed planet
          for (let a = Math.PI; a < Math.PI * 2; a += .03) rect(sx + Math.cos(a) * 22, sy + Math.sin(a) * 5, 2, 1, '#d8b878');
          ball(sx, sy, 11, '#e8a860', '#3a1a08'); rect(sx - 10, sy - 2, 20, 1, '#c88848'); rect(sx - 9, sy + 3, 18, 1, '#c88848');
          for (let a = 0; a < Math.PI; a += .03) rect(sx + Math.cos(a) * 22, sy + Math.sin(a) * 5, 2, 1, '#f4d898');
          const sp = (t * .5) % 1; if (sp < .3) { const u = sp / .3; line(W * .9 - u * 80, 10 + u * 30, W * .9 - u * 80 + 8, 10 + u * 30 - 3, '#ffffff'); } // shooting star
        },
        mid(hy, sc) {
          eachX(300, sc * .34, 120, x => { const c0 = x + 60, cy0 = hy - Math.min(50, hy * .45), R = Math.min(34, hy * .3);
            glow(c0, cy0, R * 1.2, '#6a4aff', .1);
            for (let o = 0; o < 3; o++) { const tilt = o * 1.047 + .3, ca = Math.cos(tilt), sa = Math.sin(tilt);
              for (let a = 0; a < 6.28; a += .06) { const ex = Math.cos(a) * R, ey = Math.sin(a) * R * .32; rect(c0 + ex * ca - ey * sa, cy0 + ex * sa + ey * ca, 1, 1, 'rgba(160,200,255,.55)'); }
              const a = t * (1.6 + o * .5) + o * 2, ex = Math.cos(a) * R, ey = Math.sin(a) * R * .32, px = c0 + ex * ca - ey * sa, py = cy0 + ex * sa + ey * ca; glow(px, py, 4, '#6ad8ff', .4); ball(px, py, 2, '#6ad8ff', '#0a2a4a'); } // electron orbits
            for (const [dx, dy, c] of [[-2, -2, '#ff4a5a'], [2, -1, '#9a9aa8'], [-1, 2, '#9a9aa8'], [2, 2, '#ff4a5a'], [0, 0, '#ff4a5a']]) ball(c0 + dx, cy0 + dy, 3, c, '#1a0a1a'); // nucleus
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .3) { const lid = Math.max(0, Math.sin(t * 1.5 + p.k * 9)) * 4; blk(x + 3, ry - 12, 15, 12, '#a8784a'); rect(x + 3, ry - 13 - lid, 15, 2, '#c8986a'); // Schrodinger's box: eyes peek when the lid lifts
            if (lid > 2) { rect(x + 7, ry - 12, 2, 1, '#ffd23f'); rect(x + 12, ry - 12, 2, 1, '#ffd23f'); } rect(x + 9, ry - 7, 3, 3, '#3a2414'); }
          else if (p.k < .55) { const fy = Math.sin(t * 1.4 + p.k * 7) * 3; rect(x + 8, ry - 18 + fy, 6, 5, '#c8c8d0'); rect(x, ry - 17 + fy, 7, 3, '#3a5ad0'); rect(x + 15, ry - 17 + fy, 7, 3, '#3a5ad0'); for (let k = 0; k < 3; k++) { rect(x + 1 + k * 2, ry - 17 + fy, 1, 3, '#6a8aff'); rect(x + 16 + k * 2, ry - 17 + fy, 1, 3, '#6a8aff'); } rect(x + 10, ry - 22 + fy, 1, 4, '#c8c8d0'); if ((t * 2) % 1 < .5) rect(x + 10, ry - 23 + fy, 1, 1, '#ff4a5a'); } // satellite
          else { for (let k = 0; k < 2; k++) { const px = ((t * 30 + k * 40 + p.k * 50) % 60) - 10; for (let i = 0; i < 10; i++) rect(x + px + i, ry - 10 - k * 8 + Math.sin(i * 1.2 + t * 12) * 2, 1, 1, k ? '#ffd23f' : '#6affa8'); glow(x + px + 10, ry - 10 - k * 8, 2, k ? '#ffd23f' : '#6affa8', .5); } } // photons
        } },
    ],
    sains: [
      { at: 0, ms: 'Ladang & Tanaman', en: 'Farm & Crops', road: { base: '#7a5a3a', tex: 'dirt', a: '#9a7a52', b: '#5a4028', c: '#6a4c30', k1: '#6ab84a', k2: '#4a9a3a' }, top: '#8ad0f0', bot: '#fff0c0',
        // Morning over the sawah: flooded padi plots mirroring the sky, misty hills, a kampung house, a kerbau, egrets.
        far(hy, sc) {
          for (const [f, off, col, fog] of [[.03, 30, '#6a9ab0', .5], [.07, 18, '#5a9a6a', .3]]) for (let x = 0; x < W; x += 2) { const wx = x + sc * f, y = hy - off - Math.abs(Math.sin(wx * .012)) * 16 - Math.sin(wx * .037) * 4; rect(x, y, 2, hy - y, fogc(col, fog)); }
          const fy = hy - 16; rect(-10, fy, W + 20, 16, '#a8dcec'); for (let r = 0; r < 4; r++) { const y0 = fy + r * 4, sp2 = 7 + r, o = ((sc * (.1 + r * .06)) % sp2 + sp2) % sp2; dith(-10, y0 + 3, W + 20, 1, '#88c4d8', r & 1); // flooded padi: sky-coloured water, seedling tufts
            for (let x = -o; x < W; x += sp2) { const c = r < 2 ? '#8ad06a' : '#5aa848'; rect(x, y0 + 1, 1, 2, c); rect(x - 1, y0 + 2, 1, 1, c); rect(x + 1, y0 + 1, 1, 1, lite(c, .3)); } }
          for (let x = 0; x < W; x += 2) { const wx = x + sc * .3; if (Math.sin(wx * .03) > .97) rect(x, fy, 2, 16, '#7a6a48'); } // bunds between plots
          for (let k = 0; k < 3; k++) { const ex = wrapX(k * 130 - sc * .1 + Math.sin(t * .3 + k) * 6, 10), ey = fy + 2 + k * 3; rect(ex, ey - 4, 3, 3, '#f8f8f4'); rect(ex + 2, ey - 6, 1, 3, '#f8f8f4'); rect(ex + 3, ey - 6, 2, 1, '#ffcc29'); rect(ex + 1, ey - 1, 1, 2, '#2a2a2a'); } // egrets
        },
        mid(hy, sc) {
          eachX(300, sc * .38, 150, x => { const b = hy - 1, S = Math.min(1, (hy - 14) / 80);
            const hx = x + 10, hh = Math.round(20 * S), fl = b - Math.round(10 * S); for (let k = 0; k < 6; k++) rect(hx + 2 + k * 9, fl, 2, b - fl, '#4a2c16'); // rumah kampung
            rect(hx, fl - hh, 50, hh, '#c89a5a'); for (let k = 0; k < 50; k += 3) rect(hx + k, fl - hh, 1, hh, '#a87a44'); rect(hx + 8, fl - hh + 5, 8, 8, '#3a2414'); rect(hx + 30, fl - hh + 5, 8, 8, '#3a2414'); rect(hx + 8, fl - hh + 5, 8, 1, '#ffcc6a');
            for (let k = 0; k < 16; k++) rect(hx - 6 + k * 1.6, fl - hh - k, 62 - k * 3.2, 1, k % 3 ? '#8a3a22' : '#6a2a16'); rect(hx + 22, fl - 1, 10, 2, '#6a4426'); for (let k = 0; k < 4; k++) rect(hx + 24, fl + k * 3, 6, 1, '#6a4426'); // roof + tangga
            const kx = x + 96, ky = b - 4, step = Math.sin(t * 1.2) * 1.2; // kerbau with an egret riding
            for (const [lx, o] of [[2, 0], [5, 1], [14, 1.5], [17, .5]]) rect(kx + lx + Math.sin(t * 1.2 + o) * 1, ky - 6, 2, 6, '#3a3a42');
            pill(kx, ky - 14, 22, 9, '#4a4a56', '#14141a'); ball(kx + 22, ky - 12, 4, '#4a4a56', '#14141a'); line(kx + 20, ky - 16, kx + 16, ky - 20, '#d8d0c0', 2); line(kx + 25, ky - 16, kx + 29, ky - 20, '#d8d0c0', 2); rect(kx + 24, ky - 13, 1, 1, '#1b1b22');
            rect(kx + 6, ky - 19 + Math.round(step), 3, 3, '#f8f8f4'); rect(kx + 8, ky - 21 + Math.round(step), 1, 2, '#f8f8f4'); rect(kx + 9, ky - 21 + Math.round(step), 2, 1, '#ffcc29');
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .35) { for (let k = 0; k < 6; k++) { const sw = Math.sin(t * 2 + k + p.k * 9) * 1.5, bx = x + 3 + k * 3; line(bx, ry, bx + sw, ry - 14 - (k % 2) * 3, '#5aa848'); for (let g = 0; g < 4; g++) rect(bx + sw + (g % 2 ? 1 : -1), ry - 13 - (k % 2) * 3 + g * 2, 1, 1, '#e8c040'); } } // ripening padi
          else if (p.k < .55) { rect(x + 10, ry - 24, 2, 24, '#6a4426'); rect(x + 3, ry - 18, 16, 2, '#6a4426'); rect(x + 6, ry - 18, 10, 9, '#3a6ac8'); ball(x + 11, ry - 21, 3, '#e8c890', '#5a4a28'); for (let k = 0; k < 9; k++) rect(x + 6 + k, ry - 25 + Math.abs(k - 4) * .6, 1, 1, '#e8c040'); const fl = Math.sin(t * 3 + p.k * 5) > 0; rect(x + 2, ry - 18 + (fl ? 1 : 0), 2, 4, '#e8c040'); rect(x + 18, ry - 18 + (fl ? 0 : 1), 2, 4, '#e8c040'); } // scarecrow with a terendak hat
          else if (p.k < .8) { rect(x + 9, ry - 20, 3, 20, '#8aa848'); for (const [dx, dy, s] of [[-8, -22, -1], [8, -22, 1], [-6, -14, -1], [7, -15, 1]]) { for (let k = 0; k < 9; k++) rect(x + 10 + s * k * .9, ry + dy + k * .4 * (dx > 0 ? 1 : 1) + (k > 6 ? k - 6 : 0), 1, 3, k % 3 ? '#5ab84a' : '#3a9a3a'); } for (let k = 0; k < 3; k++) rect(x + 12, ry - 13 + k * 2, 3, 2, '#e8d040'); } // banana tree with a bunch
          else { pill(x + 4, ry - 8, 10, 8, '#3a8ae8', '#0a2a5a'); line(x + 13, ry - 6, x + 19, ry - 10, '#3a8ae8', 2); rect(x + 7, ry - 11, 4, 3, '#3a8ae8'); } // watering can
        } },
      { at: 2500, ms: 'Kesihatan', en: 'Health', road: { base: '#c8503a', tex: 'asphalt', a: '#d8604a', edge: '#ffffff', dash: '#ffffff', k1: '#ffffff', k2: '#2aa84a' }, top: '#8ad8e8', bot: '#f2fbf8',
        // Clean and bright: a klinik with a green cross, an ambulance racing by with lights flashing, a jogger on the track.
        far(hy, sc) {
          eachX(0, sc * .08, 260, x => { for (let k = 0; k < 9; k++) { const h = 20 + Math.round(hs(k + 3) * 36), bx = x + k * 28; rect(bx, hy - h, 24, h, fogc(k % 2 ? '#b8d8e8' : '#a8c8e0', .35)); for (let wy = hy - h + 4; wy < hy - 4; wy += 5) for (let wx = bx + 3; wx < bx + 21; wx += 5) rect(wx, wy, 3, 2, fogc('#e8f6ff', .3)); } });
          for (let x = 0; x < W; x += 6) { const wx = x + sc * .2; ball(x, hy - 4 - Math.abs(Math.sin(wx * .1)) * 3, 4, '#6ac86a', '#2a6a2a'); } // hedge
        },
        mid(hy, sc) {
          eachX(300, sc * .38, 160, x => { const b = hy - 1, S = Math.min(1, (hy - 14) / 80), ch = Math.round(46 * S);
            blk(x, b - ch, 90, ch, '#f4f8fa'); rect(x, b - ch, 90, 3, '#2aa84a'); for (let r = 0; r < 2; r++) for (let k = 0; k < 6; k++) rect(x + 6 + k * 14, b - ch + 8 + r * Math.round(14 * S), 8, Math.round(8 * S), '#8ac8e8'); // klinik
            rect(x + 36, b - 14, 18, 14, '#6ab8d8'); rect(x + 44, b - 14, 1, 14, '#f4f8fa'); const cy0 = b - ch - 9; rect(x + 41, cy0 - 6, 8, 20, '#2aa84a'); rect(x + 35, cy0, 20, 8, '#2aa84a'); rect(x + 41, cy0 - 6, 8, 1, '#6ae87a'); glow(x + 45, cy0 + 4, 12, '#2aff6a', .15); // green cross
            const ax = x + 104 + Math.sin(t * .5) * 10, ay = b - 15, on = Math.sin(t * 14) > 0; // ambulance
            rect(ax, ay, 40, 12, '#f8f8f4'); rect(ax + 30, ay + 2, 10, 10, '#f8f8f4'); rect(ax + 31, ay + 3, 7, 4, '#8ac8e8'); rect(ax, ay + 7, 40, 2, '#e83a3a'); rect(ax + 12, ay + 2, 2, 6, '#e83a3a'); rect(ax + 10, ay + 4, 6, 2, '#e83a3a');
            rect(ax + 8, ay - 2, 4, 2, on ? '#ff3a3a' : '#7a1a1a'); rect(ax + 14, ay - 2, 4, 2, on ? '#3a6aff' : '#1a2a6a'); glow(ax + (on ? 10 : 16), ay - 1, 6, on ? '#ff3a3a' : '#3a6aff', .35);
            for (const wx of [8, 32]) ball(ax + wx, ay + 12, 3, '#2a2a32', '#0a0a10');
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .3) { const ph = t * 8 + p.k * 9, b = Math.abs(Math.sin(ph)) * 2; disc(x + 10, ry - 20 - b, 3, '#c8906a'); rect(x + 8, ry - 17 - b, 5, 7, '#ff5a3a'); line(x + 10, ry - 10 - b, x + 10 + Math.sin(ph) * 4, ry, '#2a2a5a', 2); line(x + 10, ry - 10 - b, x + 10 - Math.sin(ph) * 4, ry, '#2a2a5a', 2); line(x + 9, ry - 16 - b, x + 9 - Math.sin(ph) * 4, ry - 11 - b, '#c8906a'); } // jogger
          else if (p.k < .55) { pill(x + 2, ry - 7, 18, 7, '#c88a4a', '#4a2a10'); for (const [dx, c] of [[5, '#e83a3a'], [9, '#ffd23f'], [13, '#6ac84a'], [16, '#ff8a2a']]) ball(x + dx, ry - 9, 2, c, '#2a1a08'); } // fruit basket
          else if (p.k < .78) { blk(x + 3, ry - 11, 15, 11, '#f4f4f0'); rect(x + 9, ry - 9, 3, 7, '#e83a3a'); rect(x + 7, ry - 7, 7, 3, '#e83a3a'); rect(x + 8, ry - 13, 5, 2, '#5a5a62'); } // first-aid kit
          else { pill(x + 6, ry - 14, 6, 14, '#6ad8ff', '#0a3a5a'); rect(x + 7, ry - 16, 4, 2, '#2a8ae8'); rect(x + 7, ry - 8, 4, 3, '#ffffff'); } // water bottle
        } },
      { at: 5000, ms: 'Teknologi Hijau', en: 'Green Technology', road: { base: '#3a7a4a', tex: 'asphalt', a: '#4a8a5a', edge: '#ffffff', dash: '#ffffff', k1: '#ffffff', k2: '#2a6a3a' }, top: '#5ab8f0', bot: '#e6f8d8',
        // Fresh and bright: wind turbines turning on the ridge, a solar farm glinting, a biogas dome; EV charging, recycling.
        far(hy, sc) {
          ridgeFill(hy, sc, .05, 12, 14, fogc('#7ab86a', .35), .01, fogc('#a8d88a', .3));
          eachX(0, sc * .07, 240, x => { for (const [tx, h] of [[30, 64], [100, 52], [170, 72]]) { const H = Math.min(h, hy - 20), by = hy - 14, top = by - H, a = t * 1.5 + tx; // wind turbines
            for (let j = 0; j < H; j++) rect(x + tx - 1 + j / H * .5, top + j, 2 + j / H, 1, j % 2 ? '#f4f8fa' : '#e0e8ee');
            for (let k = 0; k < 3; k++) { const ang = a + k * 2.094; line(x + tx, top, x + tx + Math.cos(ang) * H * .38, top + Math.sin(ang) * H * .38, '#ffffff', 2); } ball(x + tx, top, 2, '#e8eef4', '#5a6a7a'); } });
        },
        mid(hy, sc) {
          eachX(300, sc * .38, 170, x => { const b = hy - 1;
            for (let r = 0; r < 2; r++) for (let k = 0; k < 6; k++) { const px = x + k * 15 + r * 6, py = b - 10 - r * 10; // solar panels
              for (let j = 0; j < 7; j++) rect(px + j * .6, py + j, 13, 1, j % 3 === 0 ? '#5a8ae8' : '#2a4aa8'); rect(px + 6, py + 7, 1, 10 - r * 2 + 3, '#8a8a92');
              if (((t * 1.5 + k * .3 + r * .5) % 3) < .15) glow(px + 6, py + 3, 5, '#ffffff', .6); }
            const dx = x + 130, dr = Math.min(22, hy * .2); for (let dy = 0; dy < dr; dy++) { const w = Math.sqrt(dr * dr - dy * dy); rect(dx - w, b - dy, w, 1, '#e8e8d8'); rect(dx, b - dy, w, 1, '#b8b8a8'); } rect(dx - 1, b - dr - 6, 2, 6, '#8a8a92'); const fl = Math.sin(t * 9) > 0; rect(dx - 1, b - dr - 8 - (fl ? 1 : 0), 2, 2, '#4a8aff'); // biogas dome + flare
            for (let k = 0; k < 4; k++) rect(dx - 18 + k * 9, b - 5, 6, 5, '#7a5a3a');
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .35) { for (const [dx, c] of [[1, '#2a6ae8'], [8, '#8a5a2a'], [15, '#ff8a2a']]) { blk(x + dx, ry - 11, 6, 11, c); rect(x + dx - 1, ry - 12, 8, 2, dark(c, .3)); rect(x + dx + 2, ry - 7, 2, 2, '#ffffff'); } } // recycling: paper / glass / plastic
          else if (p.k < .6) { blk(x + 4, ry - 20, 8, 20, '#e8f0f4'); rect(x + 5, ry - 18, 6, 5, '#2a3a4a'); const lv = (t * .4 + p.k) % 1; rect(x + 6, ry - 15, Math.round(4 * lv), 1, '#4aff8a'); line(x + 12, ry - 12, x + 16, ry - 8, '#2a2a32', 2); line(x + 16, ry - 8, x + 18, ry - 1, '#2a2a32', 2); glow(x + 8, ry - 16, 5, '#4aff8a', .2); } // EV charger
          else if (p.k < .8) { rect(x + 9, ry - 6, 2, 6, '#6a4426'); ball(x + 10, ry - 10, 5, '#5ac84a', '#1a4a1a'); rect(x + 4, ry - 2, 12, 2, '#7a5a3a'); } // sapling
          else { ball(x + 5, ry - 4, 4, '#2a2a32', '#0a0a10'); ball(x + 16, ry - 4, 4, '#2a2a32', '#0a0a10'); line(x + 5, ry - 4, x + 10, ry - 10, '#3aa84a', 2); line(x + 10, ry - 10, x + 16, ry - 4, '#3aa84a', 2); line(x + 10, ry - 10, x + 14, ry - 10, '#3aa84a', 2); rect(x + 8, ry - 12, 4, 1, '#2a2a32'); } // bicycle
        } },
      { at: 8000, ms: 'Angkasa Lepas', en: 'Outer Space', road: { base: '#8a8a90', tex: 'dirt', a: '#a8a8ae', b: '#6a6a72', c: '#7a7a82', k1: '#a8a8ae', k2: '#5a5a62' }, top: '#02030c', bot: '#14183a', night: true, noSky: true,
        // On the Moon: Earth rising, craters, a lander, a rover kicking up dust, an astronaut planting the Jalur Gemilang.
        far(hy, sc) {
          const ex = wrapX(W * .7 - sc * .005, 30), ey = Math.max(26, hy * .3), er = Math.min(24, hy * .2); glow(ex, ey, er + 8, '#6ab8ff', .12); // Earthrise
          disc(ex, ey, er, '#2a6ad0'); for (const [dx, dy, r] of [[-6, -4, 6], [4, 3, 7], [-2, 8, 4]]) disc(ex + dx, ey + dy, Math.round(r * er / 24), '#4aa84a'); for (let k = 0; k < 5; k++) rect(ex - er * .7 + k * 7, ey - er * .5 + (k % 3) * 7, 6, 2, '#f4f8fa');
          for (let dy = -er; dy <= er; dy++) { const w = Math.sqrt(er * er - dy * dy); rect(ex + w * .25, ey + dy, w * .75, 1, 'rgba(2,3,12,.55)'); } // night side
          const ix = wrapX(t * 20, 20); rect(ix, 18, 9, 1, '#c8c8d0'); rect(ix + 3, 16, 3, 5, '#5a6aa8'); // ISS
          for (let x = 0; x < W; x += 2) { const wx = x + sc * .06, y = hy - 14 - Math.abs(Math.sin(wx * .02)) * 12 - Math.sin(wx * .051) * 3; rect(x, y, 2, hy - y, '#5a5a66'); rect(x, y, 2, 1, '#8a8a96'); } // far lunar hills
          for (let k = 0; k < 6; k++) { const cxp = wrapX(k * 77 - sc * .12, 14), cyp = hy - 5 - (k % 2) * 3, r = 5 + (k * 3) % 6; rect(cxp - r, cyp, r * 2, 2, '#4a4a54'); rect(cxp - r + 1, cyp - 1, r * 2 - 2, 1, '#9a9aa4'); } // craters
        },
        mid(hy, sc) {
          eachX(300, sc * .38, 160, x => { const b = hy - 1;
            const lx = x + 30; for (const s of [-1, 1]) { line(lx + s * 8, b - 12, lx + s * 14, b, '#c8c8d0'); rect(lx + s * 14 - 2, b - 1, 4, 1, '#c8c8d0'); } // lunar lander
            rect(lx - 10, b - 16, 20, 6, '#d8b040'); for (let k = 0; k < 20; k += 3) rect(lx - 10 + k, b - 16, 1, 6, '#a88020'); blk(lx - 7, b - 28, 14, 12, '#c8c8d0'); rect(lx - 3, b - 25, 5, 4, '#2a2a3a'); rect(lx + 4, b - 32, 1, 4, '#c8c8d0'); rect(lx + 2, b - 33, 5, 1, '#c8c8d0');
            const rx = x + 90 + ((t * 8) % 50); for (const wx of [0, 8, 16]) ball(rx + wx, b - 3, 2, '#4a4a54', '#14141a'); rect(rx - 2, b - 9, 22, 4, '#e8e8f0'); rect(rx + 4, b - 13, 1, 4, '#8a8a92'); disc(rx + 4, b - 14, 2, '#c8c8d0'); // rover
            for (let k = 0; k < 4; k++) { const age = (t * 2 + k / 4) % 1, g = cx.globalAlpha; cx.globalAlpha = g * (1 - age) * .5; disc(rx - 3 - age * 10, b - 2 - age * 4, 1 + age * 2, '#a8a8ae'); cx.globalAlpha = g; } // dust
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .35) { const hop = Math.abs(Math.sin(t * 1.6 + p.k * 9)) * 6; ball(x + 9, ry - 16 - hop, 4, '#f4f4f8', '#4a4a54'); rect(x + 8, ry - 17 - hop, 4, 2, '#d8a040'); rect(x + 5, ry - 12 - hop, 8, 8, '#f4f4f8'); rect(x + 4, ry - 11 - hop, 2, 5, '#c8c8d0'); rect(x + 6, ry - 4 - hop, 2, 4, '#e8e8f0'); rect(x + 10, ry - 4 - hop, 2, 4, '#e8e8f0'); // astronaut
            rect(x + 15, ry - 22, 1, 22, '#c8c8d0'); for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) rect(x + 16 + i, ry - 22 + j, 1, 1, i < 4 && j < 3 ? '#1d3a8a' : j % 2 ? '#f4f4f0' : '#d62828'); rect(x + 17, ry - 21, 1, 1, '#ffd23f'); } // Jalur Gemilang
          else if (p.k < .65) { for (const [dx, r] of [[4, 4], [11, 3], [16, 2]]) ball(x + dx, ry - r, r, '#8a8a96', '#2a2a34'); } // moon rocks
          else if (p.k < .85) { rect(x + 9, ry - 8, 2, 8, '#8a8a92'); for (let k = 0; k < 6; k++) rect(x + 4 + k * .5, ry - 18 + k, 12 - k, 1, k ? '#c8c8d0' : '#f4f4f8'); rect(x + 10, ry - 16, 1, 4, '#8a8a92'); if ((t * 2) % 1 < .5) rect(x + 10, ry - 17, 1, 1, '#ff4a5a'); } // dish
          else { rect(x + 3, ry - 1, 14, 1, '#6a6a72'); for (let k = 0; k < 3; k++) rect(x + 4 + k * 5, ry - 2, 3, 1, '#4a4a54'); } // bootprints
        } },
    ],
  };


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
    cruise += (base + boostV) * dt;
    wheelA += (base + boostV) * dt / 6;
    lunge += (Math.max(-34, Math.min(46, (target - dist) * PXM * .25)) - lunge) * Math.min(1, dt * 6);
    slide *= Math.exp(-dt * 3);
    const air = v.fly ? Math.min(1, alt / Math.max(1, Vy * .25)) : 0; // airborne rides drift right, clear of the distance meter
    const gx = innerWidth * .1, ax = r.left + r.width * .6; // ground rides hug the screen's left; airborne ones drift right of the distance meter
    Vx = Math.max(v.img.width + 4, Math.round((gx + (ax - gx) * air) / PX + lunge - slide));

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
    for (const [i, w] of zw) { const z = Z[i]; if (z.far) { cx.globalAlpha = w; z.far(Vy - 2, cruise); if (z.mid) { z.mid(Vy - 2, cruise); z.mid(Vy - 2, cruise + 840); /* twice per tile so a landmark is usually on screen */ } cx.globalAlpha = 1; }  }
    for (const [i, w] of zw) { const tz = Z[i].tint; if (tz) { cx.globalAlpha = w; rect(-10, 0, W + 20, Vy, tz); cx.globalAlpha = 1; } }
    for (const [i, w] of zw) { const z = Z[i]; if (z.props) { cx.globalAlpha = w; for (const p of props) eachX(p.x, cruise, 30, x => z.props(Vy, cruise, p, x)); cx.globalAlpha = 1; }  }

    // road, kerb and the deep ground the UI sits on
    drawRoad(Vy, cruise, Z[zw[0][0]].road); // each era paves its own road; cross-fade into the next
    for (let k = 1; k < zw.length; k++) { const [i, w] = zw[k]; cx.globalAlpha = w; drawRoad(Vy, cruise, Z[i].road); cx.globalAlpha = 1; }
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
    if (alt < 10 && v.hubs) for (const [hx, hy] of v.hubs) for (const [k, c] of [[0, '#ffffff'], [Math.PI, '#ffffff'], [Math.PI / 2, '#2a2a32'], [-Math.PI / 2, '#2a2a32']]) rect(bx + Math.floor(hx + Math.cos(wheelA + k) * 1.2) * s, by + Math.floor(hy + Math.sin(wheelA + k) * 1.2) * s, s, s, c); // Kenney wheels: a spoke bar turning on the hub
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
  Object.defineProperty(api, 'subject', { get: () => subCur, set: id => { subCur = THEMES[id] ? id : null; } });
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
