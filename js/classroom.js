// MauStudy party classroom: drawn into the Scene canvas while Paper Bomb Party runs.
// Malaysian classroom: cream walls, louvre (nako) windows, ceiling fans, notice board,
// wall clock, Jalur Gemilang, wooden desks. The cikgu gets angrier as the turn clock runs
// down and, when a student fails, dashes over and gives a cartoon rotan swat on the palm.
const Classroom = (() => {
  let st = null;
  const parts = [];
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
  let cx;
  const rect = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  function text(s, x, y, col, size = 7, align = 'center') {
    cx.font = `700 ${size}px Silkscreen, monospace`; cx.textAlign = align;
    cx.fillStyle = '#10131c'; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) cx.fillText(s, x + a, y + b);
    cx.fillStyle = col; cx.fillText(s, x, y);
  }
  const HEART = ['.RR.RR.', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'];
  const heart = (x, y, c, s = 1) => HEART.forEach((r, j) => [...r].forEach((ch, i) => ch === 'R' && rect(x + i * s, y + j * s, s, s, c)));
  const P = (x, y, vx, vy, life, col, s = 1, g = 0) => parts.length < 300 && parts.push({ x, y, vx, vy, life, max: life, col, s, g });

  function layout(W, H, PX) {
    const b = document.getElementById('board')?.getBoundingClientRect(), d = document.getElementById('dock')?.getBoundingClientRect();
    const bt = b ? { l: b.left / PX, r: b.right / PX, t: b.top / PX, b: b.bottom / PX } : { l: W * .2, r: W * .8, t: 24, b: H * .35 };
    const dockTop = d ? d.top / PX : H * .86, floorY = Math.round(bt.b + 12);
    // cikgu stands beside the board when there is room, otherwise in front of it
    const n = st.players.length;
    // biggest zoom (2, 1.5, 1), then 2 rows before 1, where the cikgu fits and desk rows don't overlap
    let z, side, home, y0, y1, rows, perRow, ok = false;
    // cap: the cikgu (48 sprite px) never taller than ~22% of the screen
    const zs = [2.25, 1.8, 1.575, 1.35, 1.125, .9, .675].filter(v => v * 48 * PX <= H * PX * .2 + 1); // 10% smaller than the first pass // bigger on roomy screens: less empty floor
    fit: for (z of (zs.length ? zs : [.75])) for (rows of (n > 3 ? [2, 1] : [1])) {
      perRow = Math.ceil(n / rows);
      side = bt.l >= 48 * z + 4;
      home = side ? { x: Math.round(bt.l - 24 * z - 2), y: floorY + 8 } : { x: Math.round(Math.max(26 * z, bt.l + 26 * z)), y: Math.round(bt.b + 46 * z) };
      y0 = side ? floorY + 46 * z : home.y + 44 * z; y1 = Math.max(y0, dockTop - 26 * z);
      ok = perRow * 62 * z <= W - 16 && y0 + 24 * z <= dockTop - 2 && (rows === 1 || y1 - y0 >= 64 * z);
      if (ok) break fit;
    }
    if (!ok) { // squeeze (short phones): smallest zoom, desks sit just above the dock so students stay visible
      z = zs.at(-1) || .75; rows = n > 3 && W < 6 * 62 ? 2 : 1; perRow = Math.ceil(n / rows);
      y1 = dockTop - 26 * z; y0 = rows === 1 ? y1 : y1 - 54 * z; // rows far enough apart that names and hearts never overlap
    }
    // squeezed desks share the cikgu's height, so keep them to the right of the cikgu
    const xl = ok || side ? 8 : home.x + 26 * z, xr = W > 200 ? W - 54 : W - 8, mid = (xl + xr) / 2; // keep clear of the cupboard corner
    const gap = Math.min(110 * z, (xr - xl) / perRow);
    const desks = st.players.map((_, i) => {
      const r = Math.floor(i / perRow), c = i % perRow, inRow = r === rows - 1 ? n - perRow * (rows - 1) : perRow;
      return { x: Math.round(mid + (c - (inRow - 1) / 2) * gap + (r % 2 ? gap * .25 : 0)), y: Math.round(rows === 1 ? lerp(y0, y1, .45) : lerp(y0, y1, r)) };
    });
    return { bt, floorY, desks, home, side, z };
  }

  // ---------- the room: a cosy 3/4 top-down interior ----------
  // Warm pixel palette, light from the windows, and small living details (dust in sunbeams, swaying
  // plants and curtains, a spinning globe, a breathing cat, drifting clouds outside).
  const hsh = (a, b) => (((a * 73856093) ^ (b * 19349663)) >>> 0) % 1000 / 1000;
  const mixc = (a, b, k) => { const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const disc = (x, y, r, c) => { for (let dy = -r; dy <= r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); rect(x - w, y + dy, w * 2, 1, c); } };
  const box = (x, y, w, h, c) => { rect(x, y, w, h, c); rect(x, y, w, 1, mixc(c, '#fff4d6', .35)); rect(x, y, 1, h, mixc(c, '#fff4d6', .2)); rect(x + w - 1, y, 1, h, mixc(c, '#1a0f08', .3)); rect(x, y + h - 1, w, 1, mixc(c, '#1a0f08', .4)); };

  // Glass-louvre (nako) window behind a steel grille (teralis): the standard JKR classroom window.
  function windowAt(x, y, w, h, t) {
    box(x - 3, y - 3, w + 6, h + 6, '#e8e2cf'); // painted frame
    const g = cx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#8fd0f2'); g.addColorStop(1, '#d8f1ff'); cx.fillStyle = g; cx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    for (let k = 0; k < 2; k++) { const cxp = x + ((t * 3 + k * w * .6) % (w + 30)) - 15, cy = y + 4 + k * h * .25; rect(cxp, cy, 14, 4, '#ffffff'); rect(cxp + 3, cy - 2, 7, 2, '#ffffff'); }
    for (let i = 0; i < w; i += 7) { const th = 7 + hsh(i, 7) * 7; rect(x + i, y + h - th, 8, th, i % 14 ? '#4f9a52' : '#3f8a46'); } // trees outside
    for (let ly = y + 2; ly < y + h; ly += 5) { rect(x, ly, w, 1, 'rgba(255,255,255,.65)'); rect(x, ly + 1, w, 1, 'rgba(70,110,140,.28)'); } // louvre blades
    for (const gx of [x + w / 3, x + w * 2 / 3]) rect(gx, y, 2, h, '#cfc8b2'); // louvre frames
    cx.strokeStyle = 'rgba(46,90,62,.85)'; cx.lineWidth = 1; cx.beginPath(); // teralis diamond grille
    for (let k = -h; k < w + h; k += 10) { cx.moveTo(x + k, y); cx.lineTo(x + k + h, y + h); cx.moveTo(x + k + h, y); cx.lineTo(x + k, y + h); }
    cx.save(); cx.beginPath(); cx.rect(x, y, w, h); cx.clip(); cx.beginPath(); for (let k = -h; k < w + h; k += 10) { cx.moveTo(x + k, y); cx.lineTo(x + k + h, y + h); cx.moveTo(x + k + h, y); cx.lineTo(x + k, y + h); } cx.stroke(); cx.restore();
    rect(x - 1, y - 1, w + 2, 1, '#2e5a3e'); rect(x - 1, y + h, w + 2, 1, '#2e5a3e'); rect(x - 1, y, 1, h, '#2e5a3e'); rect(x + w, y, 1, h, '#2e5a3e');
    box(x - 4, y + h + 2, w + 8, 3, '#d9d2bc'); // sill
  }
  function fan(x, y, t) { // ceiling fan hanging from the top edge
    rect(x, 0, 1, y, '#6a7080'); rect(x - 3, y - 2, 7, 4, '#e8ecf1'); rect(x - 3, y - 2, 7, 1, '#ffffff');
    for (let k = 0; k < 3; k++) { const a = t * 10 + k * 2.094, len = Math.cos(a) * 16; rect(Math.min(x, x + len), y + 1, Math.abs(len) + 1, 2, k ? '#c9cfd8' : '#e8ecf1'); }
  }

  const small = (ax, ay, f, k = .9) => { cx.save(); cx.translate(ax, ay); cx.scale(k, k); cx.translate(-ax, -ay); f(); cx.restore(); };
  function room(W, H, t, L) {
    const { bt, floorY } = L, band = Math.max(12, Math.min(30, Math.round(floorY * .26)));
    // two-tone painted wall (cream over a pale blue dado band), as in standard JKR classrooms
    rect(0, 0, W, floorY, '#f3ecd2');
    for (let i = 0; i < 90; i++) rect(hsh(i, 1) * W, hsh(i, 2) * (floorY - band), 1, 1, '#e8e0c2'); // paint texture
    const by = floorY - band; rect(0, by, W, band, '#9cc6dc'); rect(0, by, W, 2, '#2e5a7a'); rect(0, by + 2, W, 1, '#c4e0ee');
    for (let i = 0; i < 40; i++) rect(hsh(i, 3) * W, by + 4 + hsh(i, 4) * (band - 6), 2, 1, '#8ab6cc'); // scuffs
    rect(0, floorY - 3, W, 3, '#5a6478');
    // wall zones either side of the board: windows, flags, Rukun Negara, timetable, clock, notice board
    const ceil = bt.t > 36 ? Math.round(Math.min(22, Math.max(10, bt.t * .3))) : 0, top = ceil > 8 ? ceil + 12 : Math.max(10, bt.t + 4), wh = Math.max(16, Math.min(by - top - 10, 81)); // windows run from below the ceiling toward the band, never giant
    [[4, bt.l - 6], [bt.r + 6, W - 4]].forEach(([a, b], side) => {
      const zw = b - a; if (zw < 34) return;
      const ww = Math.min(zw - 26, 59), wx = side ? b - ww - 8 : a + 8;
      windowAt(wx, top, ww, wh, t + side * 3);
      const free = side ? [a + 4, wx - 6] : [wx + ww + 6, b - 4]; // wall left over next to the window
      if (free[1] - free[0] >= 26) {
        const fx = free[0] + 2, fy = top;
        small(fx, fy, () => { if (side === 0) { // Jalur Gemilang + Rukun Negara frame
          rect(fx - 1, fy, 1, 26, '#6a4426'); for (let i = 0; i < 14; i++) rect(fx, fy + i, 22 + Math.round(Math.sin(t * 3 + i * .4)), 1, i % 2 ? '#ffffff' : '#cc0001'); rect(fx, fy, 11, 8, '#010066'); rect(fx + 3, fy + 2, 3, 4, '#ffcc00'); rect(fx + 4, fy + 2, 2, 4, '#010066'); rect(fx + 7, fy + 3, 2, 2, '#ffcc00');
          if (fy + 46 < by) { box(fx, fy + 22, 22, 22, '#8a5a2e'); rect(fx + 2, fy + 24, 18, 18, '#fffdf3'); rect(fx + 8, fy + 25, 6, 4, '#ffcc00'); rect(fx + 10, fy + 26, 2, 2, '#cc0001'); for (let l = 0; l < 5; l++) rect(fx + 4, fy + 31 + l * 2, 14 - (l % 2) * 3, 1, '#59607a'); }
        } else { // wall clock (red hand = turn timer) and the class timetable
          const ckx = fx + 9, cky = fy + 9; disc(ckx, cky, 9, '#2b2d42'); disc(ckx, cky, 7, '#ffffff'); for (let h = 0; h < 12; h++) rect(ckx + Math.cos(h * .524) * 5.5, cky + Math.sin(h * .524) * 5.5, 1, 1, '#2b2d42');
          const a = st.timeFrac * 6.283 - 1.571, now = new Date(), ha = (now.getHours() % 12 + now.getMinutes() / 60) * .524 - 1.571;
          cx.strokeStyle = '#2b2d42'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(ckx, cky); cx.lineTo(ckx + Math.cos(ha) * 3.5, cky + Math.sin(ha) * 3.5); cx.stroke(); cx.strokeStyle = '#e63946'; cx.beginPath(); cx.moveTo(ckx, cky); cx.lineTo(ckx + Math.cos(a) * 6, cky + Math.sin(a) * 6); cx.stroke();
          if (fy + 48 < by) { box(fx, fy + 22, 24, 22, '#ffffff'); rect(fx + 2, fy + 24, 20, 3, '#2a5ab8'); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) rect(fx + 2 + c * 5, fy + 28 + r * 4, 4, 3, ['#ffe066', '#9fe1ff', '#ffb3c7', '#b8f0b0'][(r + c) % 4]); }
        } });
      }
    });
    // white ceiling with tube lights above the wall when the room sits low on a tall screen
    if (ceil > 8) { rect(0, 0, W, ceil, '#f4f4ee'); rect(0, ceil - 2, W, 2, '#d9d6c8'); rect(0, ceil, W, 2, '#c9c5b2');
      for (const lx of [W * .2, W * .5, W * .8]) { rect(lx - 16, ceil * .45, 32, 3, '#ffffff'); rect(lx - 16, ceil * .45 + 3, 32, 1, '#c9cfd8'); } }
    fan(Math.round(W * .3), Math.max(8, Math.round(ceil + (top - ceil) * .5)), t); fan(Math.round(W * .7), Math.max(8, Math.round(ceil + (top - ceil) * .5)), t + .5);
    // floor: grey cement, trowel texture, slab joints, worn path between the desks
    rect(0, floorY, W, H - floorY, '#b4b2a9');
    for (let i = 0; i < 260; i++) { const k = hsh(i, 9); rect(hsh(i, 5) * W, floorY + hsh(i, 6) * (H - floorY), k > .5 ? 2 : 1, 1, k > .7 ? '#a6a49b' : '#c2c0b7'); }
    for (let i = 0; i < 18; i++) { const x0 = hsh(i, 11) * W, y0 = floorY + hsh(i, 12) * (H - floorY); for (let k = 0; k < 10; k++) rect(x0 + k * 2, y0 + Math.sin(k * .7 + i) * 2, 2, 1, 'rgba(255,255,255,.18)'); } // trowel swirls
    for (let y = floorY + 46; y < H; y += 46) rect(0, y, W, 1, '#9a988f'); for (let x = 40; x < W; x += 64) rect(x, floorY, 1, H - floorY, '#a3a198'); // slab joints
    for (let k = 0; k < 6; k++) rect(0, floorY + k, W, 1, `rgba(40,40,30,${.22 - k * .035})`);
    // teacher's table (right of the board)
    const tdx = bt.r + 10, tdy = floorY + 10;
    const tableFree = !L.desks.some(d => d.x + 26 * L.z > tdx - 4 && d.y - 44 * L.z < tdy + 18); // skip it when desks reach there
    if (tdx + 60 < W - 44 && tableFree) small(tdx, tdy + 16, () => {
      box(tdx, tdy - 7, 60, 7, '#c8a878'); rect(tdx + 3, tdy, 2, 16, '#3a5a8a'); rect(tdx + 55, tdy, 2, 16, '#3a5a8a'); box(tdx + 8, tdy, 44, 9, '#a8885a');
      disc(tdx + 8, tdy - 10, 3, '#e63946'); rect(tdx + 8, tdy - 14, 1, 2, '#5c4033'); box(tdx + 16, tdy - 11, 14, 4, '#3a86ff'); box(tdx + 17, tdy - 14, 12, 3, '#e9c46a'); box(tdx + 34, tdy - 13, 5, 6, '#59607a'); rect(tdx + 35, tdy - 16, 1, 3, '#e63946');
      box(tdx + 44, tdy - 12, 12, 5, '#ffffff'); rect(tdx + 45, tdy - 11, 10, 1, '#2a5ab8'); // buku kehadiran
    });
    // right corner: grey steel cupboard, blue dustbin, penyapu lidi leaning on the wall
    if (W > 200) small(W - 4, floorY + 22, () => {
      const sx = W - 38, sy = floorY - 18; box(sx, sy, 30, 40, '#8d99ae'); rect(sx + 15, sy + 2, 1, 36, '#6a7080'); rect(sx + 12, sy + 16, 2, 5, '#e8ecf1'); rect(sx + 17, sy + 16, 2, 5, '#e8ecf1'); for (let k = 0; k < 3; k++) rect(sx + 3, sy + 4 + k * 3, 9, 1, '#6a7080');
      const dx = W - 30, dy = floorY + 30; box(dx, dy, 14, 14, '#2a6ab8'); rect(dx - 1, dy, 16, 2, '#3a86ff'); rect(dx + 3, dy - 2, 3, 2, '#e8ecf1');
      const lx = W - 46; rect(lx, floorY - 10, 1, 30, '#c9a060'); for (let k = 0; k < 9; k++) rect(lx - 4 + k, floorY + 20, 1, 10 + (k % 3), '#d8b478'); rect(lx - 4, floorY + 20, 9, 2, '#8a5a2e');
    });
    // the school cat, asleep near the back desks
    if (L.desks.length && !calmCat) {
      const d = L.desks.reduce((a, b) => b.x < a.x || (b.x === a.x && b.y > a.y) ? b : a), z = L.z, cxp = Math.max(18, d.x - 52 * z), cyp = d.y + 24 * z, br = Math.sin(t * 2) * .6; // beside the front-left desk
      small(cxp, cyp, () => {
      cx.fillStyle = 'rgba(40,40,30,.22)'; cx.fillRect(Math.round(cxp - 11), Math.round(cyp + 4), 22, 2);
      for (let dy = -4; dy <= 4; dy++) { const w = Math.round(Math.sqrt(16 - dy * dy * .9) * 2.6 + br); rect(cxp - w, cyp + dy * .8, w * 2, 1, dy % 2 ? '#f4f1e8' : '#e9e4d6'); }
      rect(cxp - 4, cyp - 3, 6, 3, '#e08a3a'); rect(cxp + 3, cyp, 4, 2, '#2b2d42'); // calico patches
      disc(cxp - 9, cyp - 2, 4, '#f4f1e8'); rect(cxp - 12, cyp - 6, 2, 2, '#e08a3a'); rect(cxp - 7, cyp - 6, 2, 2, '#2b2d42'); rect(cxp - 11, cyp - 2, 2, 1, '#5a3a1e'); rect(cxp - 8, cyp - 2, 2, 1, '#5a3a1e');
      const ta = Math.sin(t * 1.7) * .5; for (let i = 0; i < 8; i++) rect(cxp + 9 + Math.cos(ta + i * .15) * i, cyp + 1 - Math.sin(ta + i * .15) * i * .5, 2, 2, '#e08a3a');
      for (let k = 0; k < 2; k++) { const ph = (t * .4 + k * .5) % 1; text('z', cxp - 6 + ph * 8, cyp - 10 - ph * 14, `rgba(255,255,255,${1 - ph})`, 6 + k); }
      });
    }
  }
  const calmCat = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function desk(x, y, z) { // Malaysian school desk: laminated top, blue steel tube frame, book tray
    const r = (a, b, w, h, c) => rect(x + a * z, y + b * z, w * z, h * z, c);
    r(-22, 5, 2, 18, '#2a5a9a'); r(20, 5, 2, 18, '#2a5a9a'); r(-22, 5, 2, 1, '#5a8acf'); r(20, 5, 2, 1, '#5a8acf'); r(-22, 18, 44, 1, '#2a5a9a');
    r(-25, 0, 50, 5, '#e4cfa0'); r(-25, 0, 50, 1, '#f6e8c4'); r(-25, 4, 50, 1, '#b89a68');
    r(-21, 5, 42, 5, '#3a6aaa'); r(-21, 9, 42, 1, '#24467a'); // tray under the top
    r(10, -2, 8, 2, '#f4f1e8'); r(10, -2, 8, 1, '#ffffff'); r(12, -3, 1, 1, '#2a5ab8');
  }

  function rotan(hx, hy, ang, len = 30, th = 2) {
    for (let i = 0; i < len; i++) rect(hx + Math.cos(ang) * i, hy + Math.sin(ang) * i, th, th, i > len - 4 ? '#d9a466' : i % 6 < 1 ? '#7a4a22' : '#a0703a');
  }

  const CROWN = ['g...g...g', 'gg.ggg.gg', 'ggggggggg', 'grgggbggr', 'ggggggggg', 'ddddddddd'];
  const CROWN_COL = { g: '#ffd23f', d: '#e08a00', r: '#ff4d5e', b: '#5ad0ff' };
  function draw(c, W, H, dt, t, PX) {
    cx = c; if (!st) return;
    st.clock += dt;
    const L = layout(W, H, PX), z = L.z;
    room(W, H, t, L);
    // swat animation drives the teacher position + rotan angle
    let tp = { ...L.home }, ang = st.anger > .45 ? -1.15 + Math.sin(t * 7) * .2 * st.anger : 1.2, carry = st.anger > .2 || st.swat;
    const sw = st.swat;
    if (sw) {
      sw.t += dt;
      const d = L.desks[sw.i], spot = { x: d.x - 34 * z, y: d.y + 8 * z };
      if (sw.t < .35) { const k = ease(sw.t / .35); tp = { x: lerp(L.home.x, spot.x, k), y: lerp(L.home.y, spot.y, k) - Math.sin(k * 3.14) * 8 }; ang = -1.2; }
      else if (sw.t < 1.25) { tp = spot; ang = sw.t < .55 ? lerp(-1.2, -2.6, (sw.t - .35) / .2) : sw.t < .65 ? lerp(-2.6, .35, (sw.t - .55) / .1) : .35; }
      else { const k = ease(Math.min(1, (sw.t - 1.25) / .45)); tp = { x: lerp(spot.x, L.home.x, k), y: lerp(spot.y, L.home.y, k) - Math.sin(k * 3.14) * 6 }; ang = 1.2; }
      if (sw.t >= .62 && !sw.hit) {
        sw.hit = true; sw.onHit?.();
        for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, v = (30 + Math.random() * 70) * z; P(d.x + 12 * z, d.y - 2 * z, Math.cos(a) * v, Math.sin(a) * v, .5 + Math.random() * .4, ['#ffd23f', '#ffffff', '#ff9f1c'][i % 3], 2, 60); }
      }
      if (sw.t >= 1.75) { st.swat = null; sw.onDone?.(); }
    }
    // students at desks, back row first
    const order = st.players.map((p, i) => i).sort((a, b) => L.desks[a].y - L.desks[b].y);
    for (const i of order) {
      const p = st.players[i], d = L.desks[i], active = i === st.cur && !st.over, out = p.hp <= 0;
      const hitNow = sw && sw.i === i && sw.hit && sw.t < 1.3;
      const won = st.over && i === st.winner;
      const jx = hitNow ? Math.round(Math.sin(t * 60) * 2 * z) : 0, jy = p.cheer > 0 ? -Math.round(Math.sin(p.cheer * 9.4) * 5 * z) : won ? -Math.round(Math.max(0, Math.sin(t * 5)) * 4 * z) : 0;
      if (p.cheer > 0) p.cheer = Math.max(0, p.cheer - dt);
      if (active) { cx.fillStyle = 'rgba(255,210,63,.25)'; cx.beginPath(); cx.ellipse(d.x, d.y + 20 * z, 30 * z, 6 * z, 0, 0, 7); cx.fill(); }
      cx.globalAlpha = out ? .35 : 1;
      const bob = active ? Math.round(Math.sin(t * 8)) : 0;
      const sz = Math.round(34 * z);
      cx.drawImage(p.img, d.x - sz / 2 + jx, d.y - 27 * z + (out ? 8 * z : 0) + bob + jy, sz, sz);
      cx.globalAlpha = 1;
      desk(d.x, d.y, z);
      if (sw && sw.i === i && sw.t > .4 && sw.t < 1.3) rect(d.x + 8 * z, d.y - 3 * z, 6 * z, 3 * z, '#c68863'); // palm out on the desk
      // name, hearts, merit pips
      const ny = d.y - 34 * z, hs = Math.round(z);
      text(p.name.slice(0, 10), d.x, ny, active ? '#ffd23f' : out ? '#9fb0c3' : '#ffffff', Math.max(7, Math.round(7 * z)));
      if (st.lives) { // hearts and merit pips only once class has started
        for (let h = 0; h < st.lives; h++) heart(d.x - (st.lives - 1) * 4.5 * hs - 3 * hs + h * 9 * hs, ny + 3, h < p.hp ? '#ff4d5e' : '#59607a', hs);
        for (let m = 0; m < 3; m++) rect(d.x - 7 * z + m * 5 * z, ny + 3 + 7 * hs, 4 * z, 2 * z, m < p.merit ? '#6ee7a0' : 'rgba(16,19,28,.4)');
      }
      if (won) { // gold pixel crown over the winner's name, with the odd sparkle
        const u = Math.max(2, Math.round(2 * z)), cy = ny - 9 * z - 6 * u + Math.round(Math.sin(t * 3) * 1.5 * z), x0 = Math.round(d.x - 4.5 * u);
        CROWN.forEach((row, r) => [...row].forEach((ch, k) => ch !== '.' && rect(x0 + k * u, cy + r * u, u, u, CROWN_COL[ch])));
        if (Math.random() < .08) P(d.x + (Math.random() - .5) * 22 * z, cy + Math.random() * 8 * u, 0, -14, .7, Math.random() < .5 ? '#ffd23f' : '#ffffff', 2, 0);
      }
      if (out) text(st.outLabel, d.x, d.y + 10 * z, '#ff4d5e', Math.max(7, Math.round(7 * z)));
      if (active) {
        const ay = ny - 14 * z + Math.round(Math.sin(t * 6) * 2);
        rect(d.x - 3 * z, ay, 7 * z, 2 * z, '#ffd23f'); rect(d.x - 2 * z, ay + 2 * z, 5 * z, 2 * z, '#ffd23f'); rect(d.x - z, ay + 4 * z, 3 * z, 2 * z, '#ffd23f');
        if (st.typing) { rect(d.x + 16 * z, d.y - 30 * z, 16 * z, 9 * z, '#ffffff'); for (let k = 0; k < 3; k++) if ((t * 4 + k) % 3 < 2) rect(d.x + (19 + k * 4) * z, d.y - 27 * z, 2 * z, 2 * z, '#10131c'); }
      }
      if (hitNow) text('ADUH!', d.x + 24 * z, d.y - 36 * z, '#ff4d5e', Math.max(9, Math.round(9 * z)), 'left');
    }
    // teacher: redder face + rotan as the clock runs out
    const lvl = sw ? 3 : Math.min(3, Math.floor(st.anger * 3.99));
    const tj = st.anger > .6 && !sw ? Math.round(Math.sin(t * 50) * st.anger) : 0;
    const tw = Math.round(48 * z), img = st.teacher[lvl];
    cx.drawImage(img, tp.x - tw / 2 + tj, tp.y - tw, tw, tw);
    if (carry) rotan(tp.x + 16 * z + tj, tp.y - 22 * z, ang, Math.round(30 * z), Math.round(2 * z));
    if (lvl >= 2) { const vx = tp.x + 10 * z, vy = tp.y - 50 * z; for (const [a, b] of [[0, 0], [4, 0], [0, 4], [4, 4]]) { rect(vx + a, vy + b, 3, 1, '#e63946'); rect(vx + a + (a ? 0 : 2), vy + b + (b ? -1 : 1), 1, 2, '#e63946'); } }
    if (st.anger > .82 || sw) if (Math.random() < .4) P(tp.x + (Math.random() - .5) * 16 * z, tp.y - 46 * z, (Math.random() - .5) * 10, -20 - Math.random() * 15, .8, '#ffffff', 2);
    if (st.say && st.say.until > st.clock) {
      cx.font = '700 7px Silkscreen, monospace'; const w = cx.measureText(st.say.text).width + 10;
      // beside the board when it fits there; otherwise just under the board, to the cikgu's right (the board is a DOM layer on top)
      const fitsLeft = L.side && !sw && w <= L.bt.l - 5;
      const bx = fitsLeft ? Math.max(2, Math.min(L.bt.l - w - 3, tp.x - w / 2)) : Math.max(2, Math.min(W - w - 2, tp.x + 18));
      const by = fitsLeft ? tp.y - 50 * z - 14 : sw ? tp.y - 54 * z : Math.max(tp.y - 54 * z, L.bt.b + 8);
      rect(bx, by, w, 12, '#ffffff'); rect(bx, by + 12, w, 1, '#10131c'); rect(bx + 2, by + 12, 4, 3, '#ffffff');
      cx.fillStyle = '#10131c'; cx.textAlign = 'left'; cx.fillText(st.say.text, bx + 5, by + 9);
    }
    if (sw && sw.hit && sw.t < 1.2) { const d = L.desks[sw.i], k = Math.min(1, (sw.t - .62) * 6); text('PAP!', d.x + 6 * z, d.y - (8 + k * 6) * z, '#ffd23f', Math.round((10 + k * 8) * z)); }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; cx.globalAlpha = Math.min(1, p.life / p.max * 1.5); rect(p.x, p.y, p.s, p.s, p.col);
    }
    cx.globalAlpha = 1;
  }

  return {
    draw,
    start(cfg) { st = { clock: 0, anger: 0, timeFrac: 0, cur: 0, typing: false, swat: null, say: null, over: false, outLabel: 'KELUAR', cls: '5 SAINS 1', ...cfg }; parts.length = 0; },
    set(patch) { if (st) Object.assign(st, patch); },
    say(text, secs = 1.6) { if (st) st.say = { text, until: st.clock + secs }; },
    cheer(i) { if (st) st.players[i].cheer = .35; },
    swat(i, onHit, onDone) { if (st) st.swat = { i, t: 0, hit: false, onHit, onDone }; },
  };
})();
