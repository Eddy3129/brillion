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
    const zs = [2.5, 2, 1.75, 1.5, 1.25, 1, .75].filter(v => v * 48 * PX <= H * PX * .22 + 1); // bigger on roomy screens: less empty floor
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
      y1 = dockTop - 26 * z; y0 = rows === 1 ? y1 : y1 - 40 * z;
    }
    // squeezed desks share the cikgu's height, so keep them to the right of the cikgu
    const xl = ok || side ? 8 : home.x + 26 * z, mid = (xl + W - 8) / 2;
    const gap = Math.min(110 * z, (W - 8 - xl) / perRow);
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

  function windowAt(x, y, w, h, t) {
    box(x - 3, y - 3, w + 6, h + 6, '#7a4e2a'); // frame
    const g = cx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#7cc8f0'); g.addColorStop(1, '#cdeefe'); cx.fillStyle = g; cx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    for (let k = 0; k < 2; k++) { const cxp = x + ((t * 3 + k * w * .6) % (w + 30)) - 15, cy = y + 4 + k * h * .25; rect(cxp, cy, 14, 4, '#ffffff'); rect(cxp + 3, cy - 2, 7, 2, '#ffffff'); } // clouds drift by
    for (let i = 0; i < w; i += 6) { const th = 6 + hsh(i, 7) * 6; rect(x + i, y + h - th, 7, th, i % 12 ? '#4f9a52' : '#3f8a46'); } // treetops
    rect(x + w / 2 - 1, y, 2, h, '#7a4e2a'); rect(x, y + h / 2 - 1, w, 2, '#7a4e2a'); // mullions
    rect(x + 2, y + 2, 3, h * .4, 'rgba(255,255,255,.6)');
    box(x - 6, y + h + 2, w + 12, 4, '#9a6a3a'); // sill
    const sway = Math.sin(t * 1.3) * 1.5; // curtains
    for (const [cxp, dir] of [[x - 8, 1], [x + w + 2, -1]]) for (let k = 0; k < h + 8; k++) { const bulge = Math.sin(k / (h + 8) * 3.14) * (3 + sway * dir); rect(cxp + (dir > 0 ? 0 : -bulge), y - 4 + k, 6 + bulge, 1, k % 4 ? '#d8574f' : '#b8433c'); }
    rect(x - 10, y - 6, w + 20, 2, '#5a3a1e'); // rod
    disc(x + w - 8, y + h - 1, 3, '#c0583a'); rect(x + w - 10, y + h - 7, 1, 4, '#4f9a52'); rect(x + w - 7, y + h - 8, 1, 5, '#5aac5e'); // flower pot on the sill
  }

  function room(W, H, t, L) {
    const { bt, floorY } = L, ws = Math.max(10, Math.min(28, Math.round(floorY * .22))); // wainscot height
    // wall: striped wallpaper, crown moulding, wood wainscoting, skirting
    rect(0, 0, W, floorY, '#f1dfba');
    for (let x = 0; x < W; x += 8) rect(x, 0, 3, floorY - ws, '#ead3a6');
    for (let x = 4; x < W; x += 16) for (let y = 10; y < floorY - ws - 4; y += 16) rect(x, y + ((x / 16) % 2) * 8, 1, 1, '#d9b98a');
    rect(0, 0, W, 4, '#6a4426'); rect(0, 4, W, 1, '#a8703f');
    const wy = floorY - ws; rect(0, wy, W, ws, '#a8703f'); rect(0, wy, W, 2, '#c98d56'); rect(0, wy + 2, W, 1, '#6a4426');
    for (let x = 4; x < W - 10; x += 22) { rect(x, wy + 5, 18, ws - 9, '#9a6435'); rect(x, wy + 5, 18, 1, '#7a4e2a'); rect(x, wy + ws - 5, 18, 1, '#c98d56'); }
    rect(0, floorY - 3, W, 3, '#4a2e18');
    // windows, flag, clock, notice board in the wall space either side of the chalkboard
    const zones = [[4, bt.l - 6], [bt.r + 6, W - 4]], top = Math.max(10, bt.t + 2), wh = Math.max(16, wy - top - 12);
    zones.forEach(([a, b], side) => {
      const zw = b - a; if (zw < 34) return;
      const ww = Math.min(zw - 22, 72), wx = side ? a + 14 : b - ww - 14;
      windowAt(wx, top, ww, wh, t + side * 3);
      // sunbeam onto the floor, with dust drifting in it
      cx.save(); cx.globalAlpha = .1; cx.fillStyle = '#fff2b0'; cx.beginPath(); cx.moveTo(wx, top + wh); cx.lineTo(wx + ww, top + wh); cx.lineTo(wx + ww + 60 * (side ? -1 : 1) + (side ? 0 : 40), H); cx.lineTo(wx + 60 * (side ? -1 : 1) + (side ? -40 : 0), H); cx.fill(); cx.restore();
      for (let k = 0; k < 10; k++) { const ph = (t * .05 + hsh(k, side)) % 1, dx = wx + hsh(k, 3) * ww + ph * 40 * (side ? -1 : 1), dy = top + wh + ph * (H - top - wh) * .7; rect(dx + Math.sin(t + k) * 2, dy, 1, 1, `rgba(255,248,210,${.7 * Math.sin(ph * 3.14)})`); }
      if (side === 0 && wx - a > 30) { const fx = a + 4, fy = top + 2; rect(fx - 1, fy, 1, 24, '#6a4426'); for (let i = 0; i < 14; i++) rect(fx, fy + i, 24 + Math.round(Math.sin(t * 3 + i * .4)), 1, i % 2 ? '#ffffff' : '#cc0001'); rect(fx, fy, 12, 8, '#010066'); rect(fx + 3, fy + 2, 3, 4, '#ffcc00'); rect(fx + 4, fy + 2, 2, 4, '#010066'); rect(fx + 7, fy + 3, 2, 2, '#ffcc00'); }
      if (side === 1) {
        const ckx = wx + ww + 16, cky = top + 10;
        if (ckx + 10 < W) { disc(ckx, cky, 10, '#6a4426'); disc(ckx, cky, 8, '#fffaf0'); for (let h = 0; h < 12; h++) rect(ckx + Math.cos(h * .524) * 6, cky + Math.sin(h * .524) * 6, 1, 1, '#6a4426');
          const a = st.timeFrac * 6.283 - 1.571, now = new Date(), ha = (now.getHours() % 12 + now.getMinutes() / 60) * .524 - 1.571;
          cx.strokeStyle = '#2b2d42'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(ckx, cky); cx.lineTo(ckx + Math.cos(ha) * 4, cky + Math.sin(ha) * 4); cx.stroke();
          cx.strokeStyle = '#e63946'; cx.beginPath(); cx.moveTo(ckx, cky); cx.lineTo(ckx + Math.cos(a) * 7, cky + Math.sin(a) * 7); cx.stroke(); rect(ckx, cky, 1, 1, '#2b2d42');
          const pa = Math.sin(t * 3) * .5; cx.strokeStyle = '#c9a040'; cx.beginPath(); cx.moveTo(ckx, cky + 10); cx.lineTo(ckx + Math.sin(pa) * 8, cky + 10 + Math.cos(pa) * 8); cx.stroke(); disc(ckx + Math.sin(pa) * 8, cky + 18 + Math.cos(pa) * 0, 2, '#e9c46a'); }
        const nx = ckx - 8, ny = top + 34, nw = Math.min(46, W - nx - 4);
        if (nw > 24 && ny + 26 < wy) { box(nx, ny, nw, 26, '#b07a45'); for (const [px, py, c] of [[3, 3, '#ffffff'], [15, 5, '#ffe066'], [28, 3, '#9fe1ff'], [7, 14, '#ffb3c7'], [21, 15, '#ffffff']]) if (px + 11 < nw) { rect(nx + px, ny + py, 11, 8, c); rect(nx + px + 5, ny + py, 1, 1, '#e63946'); } }
      }
    });
    // floor: warm wooden planks, staggered seams, per-plank tone, a little grain; darker near the wall
    const ph = 7;
    for (let r = 0; (floorY + r * ph) < H; r++) {
      const y = floorY + r * ph, off = (r % 3) * 17;
      for (let x = -off; x < W; x += 52) {
        const k = hsh(r, x), base = k < .33 ? '#c48a52' : k < .66 ? '#b97f48' : '#cf9660';
        rect(x, y, 51, ph - 1, base); rect(x, y, 51, 1, mixc(base, '#ffe2b0', .25));
        if (k > .5) rect(x + 8 + k * 20, y + 3, 10, 1, mixc(base, '#7a4e2a', .35));
        if (k > .85) rect(x + 30, y + 2, 2, 2, mixc(base, '#5a3a1e', .5)); // knot
        rect(x + 51, y, 1, ph - 1, '#7a4e2a');
      }
      rect(0, y + ph - 1, W, 1, '#8a5a32');
    }
    for (let k = 0; k < 6; k++) rect(0, floorY + k, W, 1, `rgba(40,20,8,${.3 - k * .05})`);
    // rug under the desks
    if (L.desks.length) {
      const xs = L.desks.map(d => d.x), ys = L.desks.map(d => d.y), z = L.z;
      const rx = Math.min(...xs) - 44 * z, rw = Math.max(...xs) - Math.min(...xs) + 88 * z, ry = Math.min(...ys) - 6 * z, rh = Math.max(...ys) - Math.min(...ys) + 40 * z;
      rect(rx, ry, rw, rh, '#8a2f35'); rect(rx + 3, ry + 3, rw - 6, rh - 6, '#a83a42');
      rect(rx + 6, ry + 6, rw - 12, 2, '#e9c46a'); rect(rx + 6, ry + rh - 8, rw - 12, 2, '#e9c46a'); rect(rx + 6, ry + 6, 2, rh - 12, '#e9c46a'); rect(rx + rw - 8, ry + 6, 2, rh - 12, '#e9c46a');
      for (let x = rx + 14; x < rx + rw - 14; x += 12) for (let y = ry + 14; y < ry + rh - 14; y += 12) { rect(x, y + 2, 1, 1, '#e9c46a'); rect(x + 2, y, 1, 1, '#e9c46a'); rect(x + 4, y + 2, 1, 1, '#e9c46a'); rect(x + 2, y + 4, 1, 1, '#e9c46a'); }
      for (let x = rx; x < rx + rw; x += 3) { rect(x, ry - 2, 1, 2, '#e9c46a'); rect(x, ry + rh, 1, 2, '#e9c46a'); } // fringe
    }
    // teacher's desk (right of the board): drawers, apple, books, pen cup, desk lamp
    const tdx = bt.r + 10, tdy = floorY + 10;
    if (tdx + 60 < W - 46) { // only when it doesn't crowd the bookshelf
      box(tdx, tdy - 8, 60, 8, '#9a5f30'); box(tdx + 2, tdy, 56, 16, '#7a4a24'); box(tdx + 36, tdy + 3, 18, 5, '#8a5a2e'); box(tdx + 36, tdy + 9, 18, 5, '#8a5a2e'); rect(tdx + 44, tdy + 5, 3, 1, '#e9c46a'); rect(tdx + 44, tdy + 11, 3, 1, '#e9c46a');
      disc(tdx + 8, tdy - 11, 3, '#e63946'); rect(tdx + 8, tdy - 15, 1, 2, '#5c4033'); rect(tdx + 9, tdy - 15, 2, 1, '#5aac5e');
      box(tdx + 16, tdy - 12, 14, 4, '#3a86ff'); box(tdx + 17, tdy - 15, 12, 3, '#e9c46a'); box(tdx + 33, tdy - 14, 5, 6, '#59607a'); rect(tdx + 34, tdy - 17, 1, 3, '#e63946'); rect(tdx + 36, tdy - 16, 1, 2, '#2a5ab8');
      rect(tdx + 50, tdy - 20, 1, 12, '#2b2d42'); box(tdx + 46, tdy - 24, 9, 5, '#2a9d5a'); cx.save(); cx.globalAlpha = .15; cx.fillStyle = '#fff2b0'; cx.beginPath(); cx.moveTo(tdx + 47, tdy - 19); cx.lineTo(tdx + 54, tdy - 19); cx.lineTo(tdx + 60, tdy - 8); cx.lineTo(tdx + 41, tdy - 8); cx.fill(); cx.restore();
    }
    // bookshelf with a spinning globe and a big potted plant, in the right corner (the cikgu stands on the left)
    const bsx = W - 40, bsy = floorY + 2;
    if (W > 200) {
      box(bsx, bsy, 34, 34, '#7a4a24'); for (let s = 0; s < 3; s++) { rect(bsx + 2, bsy + 3 + s * 11, 30, 9, '#4a2e18'); for (let b = 0; b < 7; b++) { const hgt = 6 + hsh(s, b) * 3; rect(bsx + 3 + b * 4, bsy + 12 + s * 11 - hgt, 3, hgt, ['#e63946', '#3a86ff', '#ffd23f', '#2a9d5a', '#c49cff', '#ff9f1c', '#f4f4f0'][(b + s * 2) % 7]); } }
      const gx = bsx + 17, gy = bsy - 7; rect(gx - 1, gy + 5, 3, 3, '#c9a040'); disc(gx, gy, 6, '#3a86ff'); for (let k = 0; k < 3; k++) { const lx = ((t * 6 + k * 5) % 12) - 6; if (Math.abs(lx) < 6) rect(gx + lx, gy - 4 + k * 3, 3, 2, '#4f9a52'); } rect(gx - 2, gy - 4, 2, 1, 'rgba(255,255,255,.6)');
    }
    const px0 = W - 22, py0 = floorY + 52;
    if (W > 200 && py0 + 12 < H) {
      box(px0 - 8, py0, 16, 12, '#c0583a'); rect(px0 - 9, py0, 18, 2, '#d9714f');
      for (let k = 0; k < 7; k++) { const a = -2.6 + k * .55 + Math.sin(t * 1.4 + k) * .08, len = 14 + (k % 3) * 4; for (let i = 0; i < len; i++) rect(px0 + Math.cos(a) * i, py0 - 2 + Math.sin(a) * i, i > len * .4 ? 3 : 1, i > len * .4 ? 2 : 1, i > len * .4 ? (k % 2 ? '#3f8a46' : '#4f9a52') : '#3f7a2e'); }
    }
    // sleeping cat on the rug's corner: breathing body, flicking tail, floating z's
    if (L.desks.length && !calmCat) {
      const d = L.desks[L.desks.length - 1], z = L.z, cxp = Math.min(W - 26, d.x + 60 * z), cyp = d.y + 26 * z, br = Math.sin(t * 2) * .6;
      cx.fillStyle = 'rgba(40,20,8,.25)'; cx.fillRect(Math.round(cxp - 11), Math.round(cyp + 4), 22, 2);
      for (let dy = -4; dy <= 4; dy++) { const w = Math.round(Math.sqrt(16 - dy * dy * .9) * 2.6 + br); rect(cxp - w, cyp + dy * .8, w * 2, 1, dy % 2 ? '#f0a050' : '#e08a3a'); }
      disc(cxp - 9, cyp - 2, 4, '#f0a050'); rect(cxp - 12, cyp - 6, 2, 2, '#e08a3a'); rect(cxp - 7, cyp - 6, 2, 2, '#e08a3a'); rect(cxp - 11, cyp - 2, 2, 1, '#5a3a1e'); rect(cxp - 8, cyp - 2, 2, 1, '#5a3a1e');
      const ta = Math.sin(t * 1.7) * .5; for (let i = 0; i < 8; i++) rect(cxp + 9 + Math.cos(ta + i * .15) * i, cyp + 1 - Math.sin(ta + i * .15) * i * .5, 2, 2, '#e08a3a');
      for (let k = 0; k < 2; k++) { const ph = (t * .4 + k * .5) % 1; text('z', cxp - 6 + ph * 8, cyp - 10 - ph * 14, `rgba(255,255,255,${1 - ph})`, 6 + k); }
    }
  }
  const calmCat = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function desk(x, y, z) { // wooden school desk with a pencil groove, drawer front and metal legs
    const r = (a, b, w, h, c) => rect(x + a * z, y + b * z, w * z, h * z, c);
    r(-22, 6, 2, 17, '#6a7080'); r(20, 6, 2, 17, '#6a7080'); r(-22, 6, 2, 1, '#9aa2b0'); r(20, 6, 2, 1, '#9aa2b0');
    r(-25, 0, 50, 6, '#d39a5c'); r(-25, 0, 50, 1, '#f0c48a'); r(-25, 5, 50, 1, '#a8703f'); r(-18, 2, 14, 1, '#b57e46');
    r(-23, 6, 46, 8, '#a8703f'); r(-23, 13, 46, 1, '#7a4e2a'); r(-6, 8, 12, 3, '#8a5a32'); r(-2, 9, 4, 1, '#e9c46a');
    r(10, -2, 8, 2, '#f4f1e8'); r(10, -2, 8, 1, '#ffffff'); r(12, -3, 1, 1, '#2a5ab8');
  }

  function rotan(hx, hy, ang, len = 30, th = 2) {
    for (let i = 0; i < len; i++) rect(hx + Math.cos(ang) * i, hy + Math.sin(ang) * i, th, th, i > len - 4 ? '#d9a466' : i % 6 < 1 ? '#7a4a22' : '#a0703a');
  }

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
      const jx = hitNow ? Math.round(Math.sin(t * 60) * 2 * z) : 0, jy = p.cheer > 0 ? -Math.round(Math.sin(p.cheer * 9.4) * 5 * z) : 0;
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
      for (let h = 0; h < 3; h++) heart(d.x - 12 * hs + h * 9 * hs, ny + 3, h < p.hp ? '#ff4d5e' : '#59607a', hs);
      for (let m = 0; m < 3; m++) rect(d.x - 7 * z + m * 5 * z, ny + 3 + 7 * hs, 4 * z, 2 * z, m < p.merit ? '#6ee7a0' : 'rgba(16,19,28,.4)');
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
