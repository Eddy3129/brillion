{
const $ = s => document.querySelector(s);
const app = $('#app'), topbar = $('#topbar');
const G = window.gsap; // optional: UI tweens. Page works without it (offline).
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tw = (fn) => { if (G && !calm) try { fn(G); } catch { /* animation only */ } };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = (a, rnd = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayNo = () => Math.floor((new Date(today()) - new Date('2026-12-01')) / 864e5) + 1;
function seeded(str) { // deterministic RNG so every player gets the same daily set
  let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}

// Seconds to answer come from each question's difficulty (Ilmu.DIFFICULTY: easy 10, medium 15, hard 20).
// NEXT = seconds before the next question (Settings).
const DIFF = Ilmu.DIFFICULTY, DIFFS = Object.keys(DIFF);
const DEFAULT_SET = { next: 3, party: 12, strict: true };
let NEXT = DEFAULT_SET.next;

// ---------- Save: one versioned localStorage key ----------
const KEY = 'maustudy.save', OLD_KEY = 'brillion.save', VER = 1, memStore = {};
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return memStore[k] ?? null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { memStore[k] = v; } },
};
const newProfile = name => ({ name, xp: 0, best: 0, bestAlt: 0, daily: {}, q: {} });
const fresh = () => ({ v: VER, lang: 'ms', sub: 'kimia', diff: 'easy', cur: 'p1', profiles: { p1: newProfile('Murid 1') }, party: [], mute: false, set: { ...DEFAULT_SET }, bag: {} });
function migrate(d) {
  if (!d || typeof d !== 'object' || !d.profiles || typeof d.profiles !== 'object' || !Object.keys(d.profiles).length) throw new Error('bad save');
  if (d.v > VER) throw new Error('newer save');
  // ponytail: v1 is the only format. When VER bumps, add steps here: if (d.v === 1) { ...; d.v = 2 }
  const f = fresh();
  for (const k of ['lang', 'sub', 'diff', 'party', 'mute', 'set', 'bag']) d[k] ??= f[k];
  for (const k in DEFAULT_SET) d.set[k] ??= DEFAULT_SET[k];
  delete d.set.think; // answer time now comes from question difficulty
  if (!DIFF[d.diff]) d.diff = f.diff;
  for (const p of Object.values(d.profiles)) { const n = newProfile(String(p.name || 'Murid')); for (const k in n) p[k] ??= n[k]; }
  if (!d.profiles[d.cur]) d.cur = Object.keys(d.profiles)[0];
  d.v = VER; return d;
}
let S; try { S = migrate(JSON.parse(store.get(KEY) ?? store.get(OLD_KEY))); } catch { S = fresh(); } // keeps saves from the Brillion days
const save = () => store.set(KEY, JSON.stringify(S));
const applySettings = () => { NEXT = S.set.next; };
applySettings();
const P = () => S.profiles[S.cur];

// ---------- Language + content helpers ----------
const L = (ms, en) => S.lang === 'en' ? en : ms;
const SUB = Object.fromEntries(BANK.subjects.map(s => [s.id, s]));
const subName = s => s[S.lang] || s.ms;
// Questions come from the pipeline in questions.js (sources -> ilmu -> normalise); see Q below.
const side = q => q[S.lang] || q.ms;                    // { prompt, answer, options?, explain? }; BM-only subjects fall back to BM
const accepts = q => q.accept;                          // either language is accepted
const related = q => Object.keys(q.related);
const hintFor = (q, w) => q.related[w][S.lang === 'en' ? 0 : 1];
const typed = q => q.type !== 'mcq';
const DIFF_NAME = { easy: ['Mudah', 'Easy'], medium: ['Sederhana', 'Medium'], hard: ['Sukar', 'Hard'] };
const diffName = d => L(...DIFF_NAME[d]);
const TYPE_NAME = { term: ['Istilah', 'Term'], fill: ['Isi tempat kosong', 'Fill in the blank'], mcq: ['Objektif', 'Objective'] };
let Q = [];                                             // every playable question, loaded at boot
const closeMsg = rt => L(`Hampir! Keluarga perkataan betul (${esc(rt)}…), tapi istilah tepat lain sikit.`, `Close! Right word family (${esc(rt)}…), but not the exact term.`);
const inSub = list => S.sub === 'all' ? list : list.filter(q => q.subject === S.sub);
const count = id => Q.filter(q => q.subject === id).length;
const RANKS = [[0, 'Murid Baru', 'New Student'], [500, 'Pengawas', 'Prefect'], [1500, 'Ketua Kelas', 'Class Monitor'], [3500, 'Pelajar Cemerlang', 'Top Student'], [7000, 'Straight A+', 'Straight A+']];
const rank = xp => { const r = RANKS.filter(r => xp >= r[0]).pop(); return L(r[1], r[2]); };
const GRADES = [[90, 'A+'], [80, 'A'], [70, 'A-'], [65, 'B+'], [60, 'B'], [55, 'C+'], [50, 'C'], [45, 'D'], [40, 'E'], [0, 'G']];

// ---------- Character sprites (auto-shaded + outlined by Scene.sprite) ----------
const MAPS = {
  teacherM: ['................', '.....HHHHHH.....', '....HHHHHHHH....', '....HSSSSSSH....', '....SGGSSGGS....', '....SGESSEGS....', '....SSSSSSSS....', '.....SSMMSS.....', '......SSSS......', '....CCCWWCCC....', '...CCCCWWCCCC...', '...CCCCWWCCCC...', '...SS.CWWC.SS...', '....PPPPPPPP....', '....PP....PP....', '...KKK....KKK...'],
  teacherF: ['................', '.....TTTTTT.....', '....TTTTTTTT....', '...TTSSSSSSTT...', '...TTSESSESTT...', '...TTSSSSSSTT...', '...TTTSMMSTTT...', '...TTTTTTTTTT...', '..TTTTTTTTTTTT..', '...CCCCCCCCCC...', '...CCCCCCCCCC...', '...SCCCCCCCCS...', '....PPPPPPPP....', '....PPPPPPPP....', '....PPPPPPPP....', '....KK....KK....'],
  boy: ['................', '....HHHHHHHH....', '...HHHHHHHHHH...', '...HSSSSSSSSH...', '....SESSSSES....', '....SSSSSSSS....', '.....SSMMSS.....', '......SSSS......', '....WWWNNWWW....', '...WWWWNNWWWW...', '...WWWWNNWWWW...', '...SS.WNNW.SS...', '....PPPPPPPP....', '....PP....PP....', '....PP....PP....', '...KKK....KKK...'],
  girl: ['................', '....HHHHHHHH....', '...HHHHHHHHHHH..', '...HSSSSSSSSHHH.', '...HSESSSSESHHH.', '...HSSSSSSSSH.H.', '....SSSMMSSS..H.', '......SSSS......', '....WWWWWWWW....', '...WWWWWWWWWW...', '...WWWWWWWWWW...', '...SWWWWWWWWS...', '....PPPPPPPP....', '...PPPPPPPPPP...', '...PPPPPPPPPP...', '....KK....KK....'],
  bomb: ['..........Y.....', '.........YOY....', '..........F.....', '.........F......', '....WWWWWF......', '...WWWWWWWWW....', '...WLLLLLLLW....', '...WWWWWWWWW....', '...WLLLLLLWW....', '...WWWWWWWWW....', '...WLLLLLLLW....', '...WWWWWWWWW....', '...WLLLLWWWW....', '...WWWWWWWWW....', '...WWWWWRRRW....'],
  calendar: ['..K.......K...', '.RRRRRRRRRRRR.', '.RRRRRRRRRRRR.', '.WWWWWWWWWWWW.', '.WGGWGGWGGWGG.', '.WWWWWWWWWWWW.', '.WGGWGGWYYWGG.', '.WWWWWWWYYWWW.', '.WGGWGGWGGWGG.', '.WWWWWWWWWWWW.', '.WGGWGGWWWWWW.', '.WWWWWWWWWWWW.'],
  paper: ['.WWWWWWWWWWW..', '.WWRRWWWWWWW..', '.WRWWRWWRWWW..', '.WRRRRWRRRWW..', '.WRWWRWWRWWW..', '.WRWWRWWWWWW..', '.WWWWWWWWWWW..', '.WLLLLLLLLWW..', '.WWWWWWWWWWW..', '.WLLLLLLLWWW..', '.WWWWWWWWWWW..', '.WLLLLLWWWWW..', '.WWWWWWWWWWW..'],
  heart: ['.RR.RR.', 'RRRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'],
};
const BASE = { H: '#2b1d14', E: '#141414', M: '#a8473f', G: '#1d1d1d', W: '#f6f5ef', N: '#1f5c3a', P: '#24543b', K: '#ededed', T: '#f7f7f7', L: '#8ea3c4', F: '#7a4a22', Y: '#ffd23f', O: '#ff9f1c', R: '#e63946', S: '#c68863', C: '#d1495b' };
const spriteCache = {};
function sprite(name, pal = {}) {
  const k = name + JSON.stringify(pal);
  return spriteCache[k] ??= Scene.sprite(MAPS[name], { ...BASE, ...pal }).toDataURL();
}
const teacher = s => sprite(s.kind === 'f' ? 'teacherF' : 'teacherM', { C: s.shirt, S: s.skin, P: '#2e2e48', K: '#3a2a1a', T: '#f3d9e4' });
// Secondary uniform: boys white shirt + olive-green trousers; girls white baju kurung + turquoise kain, often a white tudung.
const OLIVE = '#4b5d2a', TURQ = '#2fb5b8';
const AVATARS = [['boy', { S: '#e0ac7e', P: OLIVE }], ['teacherF', { C: '#f6f5ef', P: TURQ, S: '#c68863', T: '#ffffff' }], ['girl', { S: '#f1c9a0', P: TURQ }], ['boy', { S: '#8d5a3b', P: OLIVE }], ['teacherF', { C: '#f6f5ef', P: TURQ, S: '#8d5a3b', T: '#ffffff' }], ['girl', { S: '#c68863', P: TURQ, H: '#4a2a14' }]];
const avatarC = i => Scene.sprite(MAPS[AVATARS[i % AVATARS.length][0]], { ...BASE, ...AVATARS[i % AVATARS.length][1] });
// Four moods for the party cikgu: calm -> annoyed -> angry (frown, shouting) -> red-faced.
function teacherFrames(s) {
  const f = s.kind === 'f', base = MAPS[f ? 'teacherF' : 'teacherM'], angry = base.slice();
  if (f) { angry[3] = '...TTEESSEETT...'; angry[6] = '...TTTMMMMTTT...'; } else { angry[3] = '....HEESSEEH....'; angry[7] = '.....SMMMMS.....'; }
  return [0, .3, .6, 1].map(k => Scene.sprite(k >= .6 ? angry : base, { ...BASE, C: s.shirt, S: Scene.mix(s.skin, '#e0302a', k * .75), M: k >= .6 ? '#4a0d0d' : BASE.M, P: '#2e2e48', K: '#3a2a1a', T: '#f3d9e4' }));
}
const avatar = i => sprite(...AVATARS[i % AVATARS.length]);

// ---------- Sound + scene wiring ----------
Sound.muted = S.mute;
Scene.lang = S.lang;
const vehName = m => Scene.name(Scene.VEH[Scene.tierAt(m)]);
function banner(big, small) {
  const b = document.createElement('div'); b.className = 'banner';
  b.innerHTML = `<b>${esc(big)}</b><span>${esc(small)}</span>`;
  document.body.append(b);
  if (G && !calm) G.timeline({ onComplete: () => b.remove() })
    .from(b, { scale: .2, opacity: 0, duration: .5, ease: 'back.out(3)' })
    .to(b, { y: -30, opacity: 0, duration: .5, delay: 1.2, ease: 'power2.in' });
  else setTimeout(() => b.remove(), 1800);
}
Scene.onUpgrade = (tier, v) => { Sound.upgrade(); banner(L('NAIK TARAF!', 'UPGRADE!'), Scene.name(v)); };
Scene.onDowngrade = (tier, v) => { Sound.downgrade(); banner(L('TURUN TARAF!', 'DOWNGRADE!'), Scene.name(v)); };
const PENALTY = { wrong: 40, time: 40, gave: 20 }; // points lost (x10 = metres) per miss
addEventListener('pointerdown', () => Sound.unlock());
addEventListener('keydown', () => Sound.unlock());
// HUD strip: the sky above the road. Home shows the hero; play shows distance + countdown.
function sky(mode, html = '') {
  const h = $('#hud');
  if (h.className !== mode || mode !== 'play') scrollTo(0, 0);
  h.className = mode;
  $('#mini').classList.toggle('on', mode === 'play');
  document.body.classList.toggle('inparty', mode === 'party');
  h.innerHTML = mode === 'party' ? '' : mode === 'play'
    ? `<div class="meter"><b id="dist">0 m</b><span id="veh"></span><div class="next"><i id="nextbar"></i></div><small id="nexttxt"></small></div><div class="cd off" id="cd"></div>`
    : html;
}
function calmScene(d) { Scene.reset(d); Scene.tension(0); }
function setCount(left, on, T = 10) {
  const tb = $('#tb'); if (tb) { tb.style.width = Math.max(0, left / T * 100) + '%'; tb.parentNode.classList.toggle('hot', on && left <= 2); }
  const c = $('#cd'); if (!c) return;
  const n = Math.max(0, Math.ceil(left));
  c.classList.toggle('off', !on); c.classList.toggle('hot', on && left <= 2);
  if (c.textContent !== String(n)) { c.textContent = n; if (on) tw(g => g.fromTo(c, { scale: 1.35 }, { scale: 1, duration: .35, ease: 'back.out(3)' })); }
}

// ---------- Screen plumbing ----------
let tick = null, later = null, redraw = () => {};
const stop = () => { clearInterval(tick); clearTimeout(later); tick = later = null; document.onkeydown = null; Scene.tension(0); Scene.custom = null; $('#ov').innerHTML = ''; };
function top() {
  topbar.innerHTML = `${['ms', 'en'].map(l => `<button class="ib ${S.lang === l ? 'on' : ''}" data-lang="${l}" aria-pressed="${S.lang === l}">${l === 'ms' ? 'BM' : 'EN'}</button>`).join('')}
    <button class="ib icon" id="help" aria-label="${L('Cara bermain', 'How to play')}" title="${L('Cara bermain', 'How to play')}">${pix(HELP)}</button>
    <button class="ib icon" id="gear" aria-label="${L('Tetapan', 'Settings')}" title="${L('Tetapan', 'Settings')}">${pix(GEAR)}</button>`;
  topbar.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { S.lang = b.dataset.lang; Scene.lang = S.lang; document.documentElement.lang = S.lang; save(); redraw(); });
  $('#help').onclick = () => settings('how');
  $('#gear').onclick = settings;
}
// Pixel icons as crisp SVG rects (no icon font, no emoji)
const GEAR = ['....XXXX....', '....XXXX....', '.XX.XXXX.XX.', '.XXXXXXXXXX.', '..XXXXXXXX..', 'XXXXX..XXXXX', 'XXXXX..XXXXX', '..XXXXXXXX..', '.XXXXXXXXXX.', '.XX.XXXX.XX.', '....XXXX....', '....XXXX....'];
const HELP = ['...XXXXXX...', '..XXXXXXXX..', '.XXX....XXX.', '.XXX....XXX.', '........XXX.', '......XXXX..', '.....XXXX...', '.....XXX....', '.....XXX....', '............', '.....XXX....', '.....XXX....'];
const pix = rows => `<svg viewBox="0 0 12 12" width="20" height="20" shape-rendering="crispEdges" aria-hidden="true" fill="currentColor">${rows.flatMap((r, y) => [...r].map((c, x) => c === 'X' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : '')).join('')}</svg>`;
const shake = el => { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); };
async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); btn.textContent = L('Disalin!', 'Copied!'); }
  catch { btn.textContent = L('Salin teks di atas', 'Copy the text above'); }
}
// 3-second auto-advance after each answer, with Pause / Next. Space pauses, Enter skips.
function advancer(go) {
  let left = NEXT, paused = false;
  const paint = () => {
    const a = $('#adv'); if (!a) return;
    a.classList.toggle('paused', paused);
    a.querySelector('i').style.width = Math.max(0, left / NEXT * 100) + '%';
    a.querySelector('[data-pause]').textContent = paused ? L('Teruskan', 'Resume') : L('Jeda', 'Pause');
    a.querySelector('[data-next]').textContent = `${L('Seterusnya', 'Next')} · ${Math.ceil(left)}`;
  };
  const done = () => { clearInterval(tick); go(); };
  clearInterval(tick);
  tick = setInterval(() => { if (paused) return; left -= .1; paint(); if (left <= 0) done(); }, 100);
  document.onkeydown = e => {
    if (e.key === ' ') { e.preventDefault(); paused = !paused; paint(); }
    else if (e.key === 'Enter') { e.preventDefault(); done(); }
  };
  return {
    html: () => `<div class="adv" id="adv"><div class="advbar"><i></i></div><button class="btn ghost small" data-pause></button><button class="btn small" data-next></button></div>`,
    bind() { $('#adv [data-pause]').onclick = () => { paused = !paused; paint(); }; $('#adv [data-next]').onclick = done; paint(); document.activeElement?.blur(); },
  };
}

// ---------- Home ----------
function home() {
  stop(); redraw = home; top();
  const p = P(), done = p.daily[today()], ba = p.bestAlt;
  if (home.fresh !== false) calmScene(ba); home.fresh = false;
  sky('home', `<div class="hero"><h1 class="logo">MAU<span>STUDY</span></h1>
    <div class="tag1">${L('ULANG KAJI SPM · PECUT KE A+', 'SPM REVISION · RACE TO A+')}</div>
    <div class="tag2">${L(`${DIFF[S.diff]} saat setiap soalan · jawapan betul = pecutan nitro`, `${DIFF[S.diff]} seconds a question · right answer = nitro boost`)}</div></div>`);
  app.innerHTML = `
    <div class="label">${L('PILIH CIKGU', 'PICK YOUR CIKGU')}</div>
    <div class="cikgus">
      ${BANK.subjects.map(s => `<button class="cikgu ${S.sub === s.id ? 'on' : ''}" data-sub="${s.id}" aria-pressed="${S.sub === s.id}"><img class="px" src="${teacher(s)}" alt=""><b>${subName(s)}</b><small>${s.langs.length > 1 ? 'BM · EN' : 'BM'} · ${count(s.id)}</small></button>`).join('')}
      <button class="cikgu ${S.sub === 'all' ? 'on' : ''}" data-sub="all" aria-pressed="${S.sub === 'all'}"><img class="px" src="${avatar(0)}" alt=""><b>${L('Semua', 'All')}</b><small>${L('CAMPUR', 'MIXED')}</small></button>
    </div>
    <div class="label">${L('TAHAP KESUKARAN', 'DIFFICULTY')}</div>
    <div class="diffs" role="group" aria-label="${L('Tahap kesukaran', 'Difficulty')}">${DIFFS.map((d, k) => `<button class="diff ${S.diff === d ? 'on' : ''}" data-diff="${d}" aria-pressed="${S.diff === d}"><span class="pips" aria-hidden="true">${'<i class="f"></i>'.repeat(k + 1)}${'<i></i>'.repeat(2 - k)}</span><b>${diffName(d)}</b><small>${DIFF[d]} s ${L('setiap soalan', 'a question')}</small></button>`).join('')}</div>
    <button class="feat" data-m="party"><span class="t">${L('BARU · RAMAI PEMAIN', 'NEW · MULTIPLAYER')}</span><img class="px" src="${teacherFrames(SUB[S.sub] || BANK.subjects[0])[3].toDataURL()}" alt=""><span><b>${L('PARTI KELAS', 'CLASS PARTY')}</b><small>${L('2–6 pemain · satu peranti · jawab sebelum cikgu ambil rotan', '2–6 players · one device · answer before cikgu grabs the rotan')}</small></span><span class="n cap">▶</span></button>
    <button class="btn big" data-m="practice"><i>▶</i> ${L('MULA PECUT', 'START RACE')} <i>▶</i></button>
    <div class="modes2">
      <button class="mcard" data-m="daily"><img class="px" src="${sprite('calendar', { G: '#c9d1dc', Y: '#ffcc29', K: '#59607a' })}" alt=""><span><b>${L('Cabaran Harian', 'Daily Challenge')}</b><small>${L('Hari', 'Day')} #${dayNo()} · ${done != null ? `<em class="ok">✓ ${Scene.fmt(done * 10)}</em>` : L('7 soalan, sama untuk semua', '7 questions, same for everyone')}</small></span><i>▶</i></button>
      <button class="mcard" data-m="exam"><img class="px" src="${sprite('paper', { L: '#8ea3c4' })}" alt=""><span><b>${L('Ujian SPM', 'SPM Test')}</b><small>${L('10 objektif · gred anggaran', '10 objective · estimated grade')}</small></span><i>▶</i></button>
    </div>
    <p class="dim cap foot">${ba ? L('Rekod terjauh', 'Best distance') + ': ' + Scene.fmt(ba) + ' · ' + vehName(ba) : L('Tiada rekod lagi', 'No record yet')}</p>`;
  app.querySelectorAll('[data-sub]').forEach(b => b.onclick = () => { S.sub = b.dataset.sub; save(); Sound.click(); home(); });
  app.querySelectorAll('[data-diff]').forEach(b => b.onclick = () => { S.diff = b.dataset.diff; save(); Sound.click(); home(); });
  const go = { practice: () => runRace('practice', pickPractice()), daily: () => runRace('daily', pickDaily()), exam: () => runExam(pickExam()), party: partySetup };
  app.querySelectorAll('[data-m]').forEach(b => b.onclick = go[b.dataset.m]);
  if (!home.animated) { home.animated = true; tw(g => { g.from('.logo', { y: -80, opacity: 0, duration: .9, ease: 'bounce.out' }); g.from('.tag1,.tag2', { opacity: 0, y: 10, duration: .5, delay: .5, stagger: .12 }); g.from('#app > *', { opacity: 0, y: 24, duration: .45, delay: .3, stagger: .07, ease: 'back.out(1.6)' }); }); }
}

// ---------- Question selection (randomiser lives in questions.js) ----------
// The chosen difficulty tier first; if that tier is too small, top up from the other tiers
// (each question still keeps its own time). Bags are saved so repeats wait until the pool is used up.
function pickFrom(list, n, key, prefer = []) {
  const tier = list.filter(q => q.difficulty === S.diff);
  let out = Questions.draw(tier, n, { seen: S.bag[`${key}|${S.sub}|${S.diff}`] ??= [], prefer });
  if (out.length < n) {
    const rest = list.filter(q => q.difficulty !== S.diff);
    out = Questions.spread([...out, ...Questions.draw(rest, n - out.length, { seen: S.bag[`${key}|${S.sub}|rest`] ??= [] })]);
  }
  save(); return out;
}
const pickPractice = () => pickFrom(inSub(Q), 10, 'race', Object.keys(P().q).filter(id => P().q[id].b === 0)); // missed ones come back
const pickDaily = () => shuffle(Q.slice().sort((a, b) => a.id < b.id ? -1 : 1), seeded('maustudy' + today())).slice(0, 7); // same for everyone, mixed difficulty
const head = (title, i, n, extra) => `<div class="ph"><span>${title} · ${i + 1}/${n}</span><span>${extra}</span><button class="btn ghost small" id="quit">Menu</button></div><div class="tbar"><i id="tb"></i></div>`;

// ---------- Shared question pieces ----------
function countdown(T, onEnd) { // ticking clock for one question; returns a reader for the time left
  let left = T; setCount(left, true, T); clearInterval(tick);
  tick = setInterval(() => {
    const before = Math.ceil(left); left -= .1; setCount(left, true, T);
    Scene.tension(left < 3 ? (3 - left) / 3 : 0);
    if (Math.ceil(left) < before && left > 0) { Sound.tick((T - left) / T); if (left < 2) Sound.heart(); }
    if (left <= 0) onEnd();
  }, 100);
  return () => left;
}
// Fill-in-the-blank: the ___ becomes a pixel gap, filled with the answer once the question is over.
const promptHtml = (q, reveal) => {
  const p = esc(side(q).prompt);
  return q.type !== 'fill' ? p : p.replace(/_{3,}/, reveal ? `<span class="blank on">${esc(side(q).answer)}</span>` : '<span class="blank" aria-label="___"></span>');
};
const optsHtml = (opts, a, picked) => `<div class="opts">${opts.map((o, k) => `<button class="opt ${picked == null ? '' : k === a ? 'right' : k === picked ? 'wrong' : ''}" data-k="${k}" ${picked == null ? '' : 'disabled'}><b>${'ABCD'[k]}</b>${esc(o)}</button>`).join('')}</div>`;
function bindOpts(choose) { // click, 1-4 or A-D
  app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => choose(+b.dataset.k));
  document.onkeydown = e => {
    const k = '1234'.includes(e.key) ? +e.key - 1 : 'abcd'.indexOf(e.key.toLowerCase());
    if (e.key.length === 1 && k >= 0) choose(k);
  };
}
// Audit trail: the paper this question came from, pinned next to it (drops in when the question appears).
function paperHtml(q, anim) {
  const s = q.source, seed = s.kind === 'seed';
  const kind = s.kind === 'spm' ? 'SPM' : L('PERCUBAAN', 'TRIAL');
  const label = seed ? side(s.note) : `${kind} ${s.year} · ${s.school || L('Kertas negeri', 'State paper')} · ${s.state || L('Kebangsaan', 'National')}${s.paper ? ' · ' + s.paper : ''}${s.no ? ' · S' + s.no : ''}`;
  const lines = seed ? ['MAUSTUDY', 'BANK', 'KSSM DSKP', L('Ditulis sendiri', 'Own words'), '']
    : [kind, s.year, s.school || L('Kertas negeri', 'State paper'), s.state || L('Kebangsaan', 'National'), [s.paper, s.no && 'S' + s.no].filter(Boolean).join(' · ')];
  return `<figure class="paper${anim ? ' drop' : ''}${seed ? ' seed' : ''}" title="${esc(label)}" aria-label="${L('Sumber', 'Source')}: ${esc(label)}">
    <div class="sheet"><i class="clip"></i>
      <span class="pk">${esc(lines[0])}</span><b class="py">${esc(lines[1])}</b><span class="ps">${esc(lines[2])}</span><span class="pst">${esc(lines[3])}</span><span class="pq">${esc(lines[4])}</span>
      <i class="pl"></i>${s.kind === 'sample' ? `<em class="stamp">${L('CONTOH', 'SAMPLE')}</em>` : ''}</div>
    <figcaption>${L('SUMBER', 'SOURCE')}</figcaption></figure>`;
}

// ---------- After-match tutor: ilmu explains each missed question ----------
// One request per language per summary; the answer is cached so redraws (e.g. BM/EN toggle) don't re-ask.
function tutor(missed) {
  const cache = {};
  const fallback = r => { // the explanation we already have, used offline or if ilmu skips one
    const v = side(r.q);
    return r.q.type === 'mcq' ? (v.explain || v.answer) : r.q.type === 'fill' ? v.prompt.replace(/_{3,}/, v.answer) : `${v.answer}: ${v.prompt}`;
  };
  const item = r => {
    const v = side(r.q);
    return { id: r.q.id, subject: r.q.subject, type: r.q.type, difficulty: r.q.difficulty, prompt: r.prompt ?? v.prompt, options: r.options ?? v.options ?? null,
      correct: r.correct ?? v.answer, given: r.given || null, source: { paper_id: r.q.source.id, question_no: r.q.source.no }, fallback: fallback(r) };
  };
  const fmt = e => `${esc(e.explanation)}${e.mistake ? `<br><span class="dim">${L('Silap', 'Mistake')}:</span> ${esc(e.mistake)}` : ''}${e.tip ? `<br><span class="tip">${L('TIP', 'TIP')}</span> ${esc(e.tip)}` : ''}`;
  async function fill() {
    if (!missed.length) return;
    const lang = S.lang;
    cache[lang] ??= Ilmu.explain({ lang, items: missed.map(item) }).catch(error => ({ error }));
    const out = await cache[lang], box = $('#tutor');
    if (S.lang !== lang || !box) return; // player moved on
    if (out.error) {
      console.warn('[ilmu] explain failed', out.error);
      $('#tutornote').innerHTML = `${L('Ilmu tidak dapat dihubungi.', 'Could not reach ilmu.')} <button class="btn ghost small" id="retry">${L('Cuba lagi', 'Retry')}</button>`;
      box.querySelectorAll('[data-tx]').forEach((el, k) => el.textContent = fallback(missed[k]));
      $('#retry').onclick = () => { delete cache[lang]; $('#tutornote').textContent = ''; box.querySelectorAll('[data-tx]').forEach(el => { el.className = 'tx wait'; el.textContent = L('Ilmu sedang menulis…', 'ilmu is writing…'); }); fill(); };
      return;
    }
    const by = Object.fromEntries((out.explanations || []).map(e => [e.id, e]));
    box.querySelectorAll('[data-tx]').forEach((el, k) => { const e = by[missed[k].q.id]; el.className = 'tx'; el.innerHTML = e ? fmt(e) : esc(fallback(missed[k])); });
    $('#tutornote').textContent = out.offline ? L('Ilmu belum disambung: nota asas daripada bank soalan.', 'ilmu is not connected yet: basic notes from the question bank.') : '';
  }
  return {
    html: () => `<div class="label">${L('BELAJAR DARI KESILAPAN', 'LEARN FROM YOUR MISTAKES')} · ILMU</div>
      ${missed.length ? `<ul class="list tutor" id="tutor">${missed.map(r => { const v = side(r.q); return `<li>
        <div class="tsrc">${esc(r.q.source.kind === 'seed' ? side(r.q.source.label) : `${r.q.source.year} · ${r.q.source.school || r.q.source.state || 'SPM'}`)}</div>
        <p class="tq">${esc(r.prompt ?? v.prompt)}</p>
        <p class="ta">${r.given ? `<span class="dim">${L('Jawapan anda', 'You said')}:</span> <s>${esc(r.given)}</s> · ` : ''}<span class="dim">${L('Betul', 'Correct')}:</span> <b>${esc(r.correct ?? v.answer)}</b></p>
        <p class="tx wait" data-tx>${L('Ilmu sedang menulis…', 'ilmu is writing…')}</p></li>`; }).join('')}</ul><p class="dim" id="tutornote" aria-live="polite"></p>`
      : `<ul class="list"><li>${L('Semua betul. Hebat!', 'All correct. Great work!')}</li></ul>`}`,
    fill,
  };
}

// ---------- Race rounds (practice + daily): any question type; right answers boost the ride ----------
function runRace(mode, qs) {
  stop(); home.fresh = true; calmScene(0); sky('play');
  const res = [];
  let i = 0, pts = 0, streak = 0, T = 10, timeLeft = () => 0, phase = 'ask', hint = '', verdict = null, adv = null, picked = null, anim = false;
  function draw() {
    redraw = draw; top();
    const q = qs[i], sub = SUB[q.subject], v = side(q), done = phase !== 'ask';
    app.innerHTML = `<section class="panel">
      ${head((mode === 'daily' ? L('Harian', 'Daily') + ' · ' : '') + subName(sub), i, qs.length, `${diffName(q.difficulty)} · ${q.time} s · ${L('Rentetan', 'Streak')} ${streak}`)}
      <div class="pb stage"><img class="px" src="${teacher(sub)}" alt="">
        <div class="qbody">
          ${S.lang === 'en' && !q.en ? '<p class="dim">This subject is in BM only. Answer in BM.</p>' : ''}
          <p class="qtype">${L(...TYPE_NAME[q.type])}</p>
          <p class="def">${promptHtml(q, done)}</p>
          ${typed(q) ? `<form class="ans" id="f"><input id="in" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${q.type === 'fill' ? L('Isi tempat kosong…', 'Fill the blank…') : L('Taip istilah…', 'Type the term…')}" aria-label="${L('Jawapan', 'Answer')}" ${done ? 'disabled' : ''}>${done ? '' : `<button class="btn">${L('Hantar', 'Go')}</button><button type="button" class="btn ghost" id="skip">${L('Lepas', 'Skip')}</button>`}</form>`
            : optsHtml(v.options, q.answerIndex, done ? picked : null)}
          <div class="fb hint" id="fb" aria-live="polite">${hint}</div>
          ${verdict ? `<div class="verdict ${verdict.ok ? 'ok' : 'bad'}" id="vd"><b>${verdict.title}</b><p>${verdict.html}</p></div>${adv.html()}` : ''}
        </div>${paperHtml(q, anim)}</div></section>`;
    anim = false;
    $('#quit').onclick = home;
    if (done) return adv.bind();
    if (!typed(q)) return bindOpts(k => { picked = k; finish(k === q.answerIndex ? 'exact' : 'wrong', v.options[k]); });
    $('#f').onsubmit = e => { e.preventDefault(); submit(); };
    $('#skip').onclick = () => finish('gave');
    $('#in').focus();
  }
  function start() {
    const q = qs[i];
    T = q.time; phase = 'ask'; hint = ''; verdict = null; picked = null; anim = true; document.onkeydown = null; draw();
    tw(g => g.from('.def', { opacity: 0, x: 30, duration: .3, ease: 'power2.out' }));
    timeLeft = countdown(T, () => { picked = -1; finish('time'); });
  }
  function submit() {
    const q = qs[i], inp = $('#in'); if (!inp.value.trim()) return;
    const r = KKMatch.check(inp.value, accepts(q), related(q));
    if (r.kind === 'hint' || r.kind === 'close') { // near-miss: show the hint, keep the clock running
      Sound.hint(); Scene.shake(1.5); hint = r.kind === 'close' ? closeMsg(r.word) : esc(hintFor(q, r.word)); $('#fb').innerHTML = hint; shake(inp); inp.select();
      tw(g => g.fromTo('#fb', { scale: 1.15 }, { scale: 1, duration: .3, ease: 'back.out(3)' }));
      return;
    }
    finish(r.kind, inp.value.trim());
  }
  function finish(how, given = '') {
    if (phase !== 'ask') return;
    const left = timeLeft();
    clearInterval(tick); phase = 'done'; Scene.tension(0); setCount(0, false);
    const q = qs[i], right = how === 'exact' || how === 'fuzzy', ans = esc(side(q).answer);
    const st = P().q[q.id] ??= { b: 1, n: 0, r: 0 };
    st.n++;
    if (right) {
      const gain = 50 + Math.round(50 * Math.max(0, left) / T) + Math.min(streak, 5) * 10;
      pts += gain; streak++; st.r++; st.b = Math.min(5, st.b + 1);
      Sound.correct(streak); Scene.boost(gain * 10);
      verdict = { ok: true, title: L('BETUL!', 'CORRECT!') + ` +${Scene.fmt(gain * 10)}`, html: how === 'fuzzy' ? `${L('Ejaan tepat', 'Exact spelling')}: <b>${ans}</b>` : `<b>${ans}</b>` };
    } else {
      streak = 0; st.b = 0;
      const lost = Math.min(pts, PENALTY[how] ?? PENALTY.wrong); pts -= lost;
      if (how === 'time') { Sound.stall(); Scene.stall(); } else { Sound.wrong(); Scene.brake(); }
      Scene.setback(lost * 10);
      verdict = { ok: false, title: (how === 'time' ? L('MASA TAMAT', 'TIME UP') : how === 'gave' ? L('DILEPAS', 'SKIPPED') : L('SALAH', 'WRONG')) + (lost ? ` -${Scene.fmt(lost * 10)}` : ''), html: `${L('Jawapan', 'Answer')}: <b>${ans}</b>` };
    }
    res.push({ q, right, given }); save();
    adv = advancer(next); draw();
    tw(g => g.from('#vd', { scale: .6, opacity: 0, duration: .4, ease: 'back.out(2.5)' }));
  }
  function next() { i++; i < qs.length ? start() : end(); }
  function end() {
    stop(); setCount(0, false);
    const p = P(), first = mode === 'daily' && p.daily[today()] == null, m = pts * 10;
    p.xp += pts; p.best = Math.max(p.best, pts);
    const record = m > p.bestAlt; p.bestAlt = Math.max(p.bestAlt, m);
    if (first) p.daily[today()] = pts;
    save(); if (pts) Sound.win();
    const share = `MauStudy SPM · ${L('Hari', 'Day')} #${dayNo()}\n${res.map(r => r.right ? '■' : '□').join('')}\n${Scene.fmt(m)} · ${vehName(m)}`;
    const missed = res.filter(r => !r.right), tut = tutor(missed);
    const sum = () => {
      redraw = sum; top();
      app.innerHTML = `<section class="panel"><div class="ph"><span>${record ? L('REKOD BARU!', 'NEW RECORD!') : L('TAMAT', 'FINISH')}</span><span>${res.length - missed.length}/${res.length} ${L('betul', 'correct')}</span></div>
        <div class="pb">
        <p class="score" id="sc">${Scene.fmt(m)}</p>
        <p>${L('Kenderaan', 'Ride')}: <b>${vehName(m)}</b> · +${pts} XP · ${rank(p.xp)}</p>
        ${mode === 'daily' ? `${first ? '' : `<p class="dim">${L('Markah harian sudah direkod; percubaan ini tidak dikira.', 'Today\'s score was already recorded; this run does not count.')}</p>`}
          <pre class="list" style="padding:10px;background:rgba(0,0,0,.3)">${esc(share)}</pre><button class="btn small" id="cp">${L('Salin keputusan', 'Copy result')}</button>` : ''}
        ${tut.html()}
        <div class="row"><button class="btn" id="again">${L('Main lagi', 'Race again')}</button><button class="btn ghost" id="menu">Menu</button></div></div></section>`;
      $('#cp') && ($('#cp').onclick = e => copy(share, e.target));
      $('#again').onclick = () => runRace(mode, mode === 'daily' ? pickDaily() : pickPractice());
      $('#menu').onclick = home;
      $('#again').focus();
      tut.fill();
    };
    sum();
    tw(g => { const o = { v: 0 }; g.to(o, { v: m, duration: 1.2, ease: 'power2.out', onUpdate() { const el = $('#sc'); if (el) el.textContent = Scene.fmt(o.v); } }); });
  }
  start();
}

// ---------- SPM-style objective test: MCQs + MCQs built from term questions ----------
function pickExam() {
  const here = inSub(Q);
  const hand = pickFrom(here.filter(q => q.type === 'mcq'), 5, 'exam').map(q => ({ q }));
  const auto = pickFrom(here.filter(q => q.type === 'term'), 10 - hand.length, 'examterm').map(q => {
    const same = Q.filter(t => t.type === 'term' && t.subject === q.subject && t !== q);
    return { q, opts: shuffle([q, ...shuffle(same).slice(0, 3)]) };
  });
  return shuffle([...hand, ...auto]);
}
function runExam(qs) {
  stop(); home.fresh = true; calmScene(0); sky('play');
  const log = [];
  let i = 0, right = 0, picked = null, adv = null, dist = 0, anim = false;
  const view = it => {
    const v = side(it.q);
    return it.opts
      ? { lead: L('Istilah manakah sepadan dengan takrifan ini?', 'Which term matches this definition?'), q: v.prompt, o: it.opts.map(o => side(o).answer), a: it.opts.indexOf(it.q), why: '' }
      : { lead: '', q: v.prompt, o: v.options, a: it.q.answerIndex, why: v.explain };
  };
  function draw() {
    redraw = draw; top();
    const it = qs[i], v = view(it), sub = SUB[it.q.subject], done = picked != null;
    app.innerHTML = `<section class="panel">
      ${head(L('Ujian SPM', 'SPM Test') + ' · ' + subName(sub), i, qs.length, `${diffName(it.q.difficulty)} · ${it.q.time} s · ${L('Betul', 'Correct')} ${right}`)}
      <div class="pb stage"><img class="px" src="${teacher(sub)}" alt="">
        <div class="qbody">
          ${v.lead ? `<p class="dim">${v.lead}</p>` : ''}
          <p class="def">${esc(v.q)}</p>
          ${optsHtml(v.o, v.a, done ? picked : null)}
          ${done ? `<div class="verdict ${picked === v.a ? 'ok' : 'bad'}" id="vd"><b>${picked === v.a ? L('BETUL!', 'CORRECT!') : picked < 0 ? L('MASA TAMAT', 'TIME UP') : L('SALAH', 'WRONG')}</b><p>${esc(v.why || v.o[v.a])}</p></div>${adv.html()}` : ''}
        </div>${paperHtml(it.q, anim)}</div></section>`;
    anim = false;
    $('#quit').onclick = home;
    if (done) { adv.bind(); return; }
    bindOpts(choose);
  }
  function start() {
    picked = null; anim = true; draw();
    tw(g => g.from('.opt', { opacity: 0, x: 24, duration: .25, stagger: .05 }));
    countdown(qs[i].q.time, () => choose(-1));
  }
  function choose(k) {
    if (picked != null) return;
    clearInterval(tick); picked = k; Scene.tension(0); setCount(0, false);
    const v = view(qs[i]), ok = k === v.a;
    if (ok) { right++; dist += 1000; Sound.correct(right); Scene.boost(1000); }
    else { const lost = Math.min(dist, 500); dist -= lost; Scene.setback(lost); if (k < 0) { Sound.stall(); Scene.stall(); } else { Sound.wrong(); Scene.brake(); } }
    log.push({ q: qs[i].q, right: ok, given: k >= 0 ? v.o[k] : '', correct: v.o[v.a], prompt: v.q, options: v.o });
    adv = advancer(next); draw();
    tw(g => g.from('#vd', { scale: .6, opacity: 0, duration: .4, ease: 'back.out(2.5)' }));
  }
  function next() { i++; i < qs.length ? start() : end(); }
  function end() {
    stop();
    const pct = Math.round(right / qs.length * 100), grade = GRADES.find(g => pct >= g[0])[1], p = P(), m = dist;
    p.xp += right * 30; p.bestAlt = Math.max(p.bestAlt, m); save();
    if (right) Sound.win();
    const tut = tutor(log.filter(r => !r.right));
    const sum = () => {
      redraw = sum; top();
      app.innerHTML = `<section class="panel"><div class="ph"><span>${L('KEPUTUSAN UJIAN', 'TEST RESULT')}</span><span>${right}/${qs.length} (${pct}%)</span></div><div class="pb">
        <p class="score">${grade}</p>
        <p>${Scene.fmt(m)} · ${vehName(m)} · +${right * 30} XP</p>
        <p class="dim">${L('Gred anggaran sahaja. Sempadan gred SPM sebenar berbeza mengikut subjek dan tahun.', 'Estimated grade only. Real SPM grade boundaries vary by subject and year.')}</p>
        ${tut.html()}
        <div class="row"><button class="btn" id="again">${L('Ujian baru', 'New test')}</button><button class="btn ghost" id="menu">Menu</button></div></div></section>`;
      $('#again').onclick = () => runExam(pickExam());
      $('#menu').onclick = home;
      $('#again').focus();
      tut.fill();
    };
    sum();
    tw(g => g.from('.score', { scale: 3, opacity: 0, duration: .6, ease: 'bounce.out' }));
  }
  start();
}

// ---------- Paper Bomb Party: hot-seat on one device ----------
function partySetup() {
  stop(); redraw = partySetup; top(); home.fresh = true; calmScene(0); sky('party'); app.innerHTML = '';
  if (S.party.length < 2) S.party = [{ name: P().name, av: 0 }, { name: L('Kawan', 'Friend'), av: 1 }];
  const tsub = SUB[S.sub] || BANK.subjects[0];
  // live preview: the desks behind the roll call update as names and avatars change
  const pl = S.party.map(p => ({ name: p.name || '?', av: p.av, hp: 3, merit: 0, cheer: 0, img: avatarC(p.av) }));
  Classroom.start({ players: pl, teacher: teacherFrames(tsub), cur: -1, outLabel: '' });
  Scene.custom = Classroom.draw;
  Classroom.say(L('Semua hadir?', 'All here?'), 3);
  const n = S.party.length;
  $('#ov').innerHTML = `
    <div class="cboard" id="board"><div class="cbh"><span>5 AMANAH · ${S.sub === 'all' ? L('Semua subjek', 'All subjects') : esc(subName(tsub))}</span><span>${L('PARTI KELAS', 'CLASS PARTY')}</span></div>
      <ul class="chalk rules">
        <li>${L('Cikgu panggil murid satu demi satu. Jawab sebelum masa tamat.', 'The cikgu calls students one by one. Answer before time runs out.')}</li>
        <li>${L('Lambat? Cikgu makin marah. Gagal = rotan, hilang 1 nyawa.', 'Too slow? The cikgu gets angrier. Fail = rotan, lose 1 life.')}</li>
        <li>${L('3 betul = 3 merit = +1 nyawa. Murid terakhir menang.', '3 right = 3 merits = +1 life. Last student standing wins.')}</li></ul></div>
    <div class="dock lobby" id="dock">
      <div class="row" style="justify-content:space-between"><span class="who">${L('SENARAI KEHADIRAN', 'ROLL CALL')} · ${n}/6</span><button class="btn ghost small" id="menu">Menu</button></div>
      <div class="seats">${S.party.map((p, k) => `
        <div class="seat"><button class="x" data-rm="${k}" ${n <= 2 ? 'disabled' : ''} aria-label="${L('Buang murid', 'Remove student')} ${k + 1}">×</button>
          <div class="avs"><button class="arr" data-step="-1" data-k="${k}" aria-label="${L('Watak sebelum', 'Previous character')}">&lt;</button><img class="px" id="av${k}" src="${avatar(p.av)}" alt=""><button class="arr" data-step="1" data-k="${k}" aria-label="${L('Watak seterusnya', 'Next character')}">&gt;</button></div>
          <input data-name="${k}" value="${esc(p.name)}" maxlength="12" placeholder="${L('Nama', 'Name')}" aria-label="${L('Nama murid', 'Student name')} ${k + 1}"></div>`).join('')}
        ${n < 6 ? `<button class="seat add" id="add"><span>+</span>${L('Tambah murid', 'Add student')}</button>` : ''}
      </div>
      <button class="btn big" id="go"><i>▶</i> ${L('MULA KELAS', 'START CLASS')} <i>▶</i></button>
    </div>`;
  $('#ov').querySelectorAll('[data-name]').forEach(inp => inp.oninput = () => { const k = +inp.dataset.name; S.party[k].name = inp.value; pl[k].name = inp.value || '?'; save(); });
  $('#ov').querySelectorAll('[data-step]').forEach(b => b.onclick = () => {
    const k = +b.dataset.k, p = S.party[k];
    p.av = (p.av + +b.dataset.step + AVATARS.length) % AVATARS.length; save();
    $('#av' + k).src = avatar(p.av); pl[k].img = avatarC(p.av); Classroom.cheer(k); Sound.click();
  });
  $('#ov').querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { S.party.splice(+b.dataset.rm, 1); save(); partySetup(); });
  $('#add') && ($('#add').onclick = () => { S.party.push({ name: `${L('Murid', 'Student')} ${n + 1}`, av: n % AVATARS.length }); save(); partySetup(); });
  $('#go').onclick = partyPlay;
  $('#menu').onclick = home;
  tw(g => g.from('.seat', { y: 20, opacity: 0, duration: .35, stagger: .05, ease: 'back.out(2)' }));
}
function partyPlay() {
  stop(); calmScene(0); sky('party'); app.innerHTML = '';
  const ov = $('#ov');
  const pl = S.party.map((p, k) => ({ name: p.name.trim() || `P${k + 1}`, av: p.av, hp: 3, merit: 0, cheer: 0, img: avatarC(p.av) }));
  const tsub = SUB[S.sub] || BANK.subjects[0];
  let deck = [], cur = 0, round = 0, q, T = 12, left = 12, busy = false, msg = '', growled = false;
  const turnTime = () => S.set.strict ? Math.max(Math.min(6, S.set.party), S.set.party - round * .75) : S.set.party; // optionally stricter every round
  const alive = () => pl.filter(p => p.hp > 0);
  const nextQ = () => { if (!deck.length) deck = Questions.shuffle(inSub(Q).filter(typed)); q = deck.pop(); };
  const pass = () => { do { cur = (cur + 1) % pl.length; if (cur === 0) round++; } while (pl[cur].hp <= 0); };
  Classroom.start({ players: pl, teacher: teacherFrames(tsub), cls: '5 AMANAH', outLabel: L('KELUAR', 'OUT') });
  Scene.custom = Classroom.draw;
  const paintTimer = () => { const i = $('#pt'); if (i) { i.style.width = Math.max(0, left / T * 100) + '%'; $('#ptw').classList.toggle('hot', left / T < .3); } };
  function draw() {
    redraw = draw; top();
    ov.innerHTML = `<div class="cboard" id="board"><div class="cbh"><span>5 AMANAH · ${S.sub === 'all' ? L('Semua subjek', 'All subjects') : esc(subName(tsub))} · ${L('Pusingan', 'Round')} ${round + 1}</span><span>${L('Giliran', 'Turn')}: <b>${esc(pl[cur].name)}</b></span></div><p class="chalk" id="cq">${esc(side(q).prompt)}</p></div>
      <div class="dock" id="dock"><div class="row" style="justify-content:space-between"><span class="who">${esc(pl[cur].name)} · ${L('jawab!', 'your turn!')}</span><button class="btn ghost small" id="quit">Menu</button></div>
        <form class="ans" id="f" style="margin-top:6px"><input id="in" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${L('Taip istilah…', 'Type the term…')}" aria-label="${L('Jawapan', 'Answer')}" ${busy ? 'disabled' : ''}><button class="btn">${L('Hantar', 'Send')}</button></form>
        <div class="ptime" id="ptw"><i id="pt"></i></div><div class="fb" id="fb" aria-live="polite">${msg}</div></div>`;
    $('#quit').onclick = home;
    $('#f').onsubmit = e => { e.preventDefault(); if (!busy) submit(); };
    const inp = $('#in'); inp.oninput = () => Classroom.set({ typing: !!inp.value });
    if (!busy) inp.focus();
    paintTimer();
  }
  function turn(m = '') {
    nextQ(); T = left = turnTime(); busy = false; msg = m; growled = false;
    Classroom.set({ cur, anger: 0, typing: false, timeFrac: 0 });
    Classroom.say(`${pl[cur].name}, ${L('jawab!', 'answer!')}`);
    Sound.chalk(); draw();
    tw(g => g.from('#cq', { opacity: 0, duration: .5, ease: 'steps(6)' }));
  }
  function submit() {
    const inp = $('#in'); if (!inp.value.trim()) return;
    const r = KKMatch.check(inp.value, accepts(q), related(q)), p = pl[cur];
    if (r.kind === 'exact' || r.kind === 'fuzzy') {
      Sound.correct(); Classroom.cheer(cur); p.merit++;
      let m = `<span style="color:var(--ok)">${esc(p.name)}: ${L('Betul!', 'Correct!')} <b>${esc(side(q).answer)}</b></span>`;
      if (p.merit >= 3) { p.merit = 0; if (p.hp < 3) { p.hp++; setTimeout(Sound.merit, 250); m += ` · <span style="color:var(--yel)">${L('3 merit = +1 nyawa!', '3 merits = +1 life!')}</span>`; } }
      pass(); turn(m); Classroom.say(L('Bagus!', 'Good!'), 1);
    } else if (r.kind === 'hint' || r.kind === 'close') { Sound.hint(); $('#fb').innerHTML = `<span style="color:var(--yel)">${r.kind === 'close' ? closeMsg(r.word) : esc(hintFor(q, r.word))}</span>`; inp.select(); }
    else {
      Sound.wrong(); shake(inp); inp.select(); Scene.shake(4);
      const had = p.merit; p.merit = Math.max(0, p.merit - 1); left = Math.max(.1, left - 1);
      $('#fb').innerHTML = `<span style="color:var(--red)">${L('Salah!', 'Wrong!')} ${had ? 'Demerit −1 · ' : ''}${L('masa −1 s', 'time −1 s')}</span>`;
      Classroom.say(L('Salah!', 'Wrong!'), .8);
    }
  }
  function fail() {
    busy = true; Scene.tension(0);
    const p = pl[cur];
    msg = `<span style="color:var(--red)">${L('Masa tamat!', 'Time up!')} ${L('Jawapan', 'Answer')}: <b>${esc(side(q).answer)}</b></span>`;
    draw(); Classroom.set({ anger: 1, typing: false }); Classroom.say(L('Hulur tangan!', 'Hand out!'), 1);
    // write the answer on the board in yellow chalk while the cikgu walks over
    $('#board').insertAdjacentHTML('beforeend', `<p class="chalk anschalk">${L('Jawapan', 'Answer')}: <b>${esc(side(q).answer)}</b></p>`);
    tw(g => g.from('.anschalk', { opacity: 0, duration: .5, ease: 'steps(8)' }));
    Classroom.swat(cur, () => { Sound.swat(); setTimeout(Sound.ouch, 140); Scene.shake(10); p.hp--; p.merit = 0; },
      () => { if (alive().length <= 1) return win(); const keep = msg + (p.hp <= 0 ? ` · ${esc(p.name)} ${L('keluar kelas!', 'is out!')}` : ''); pass(); turn(keep); });
  }
  function win() {
    clearInterval(tick); busy = true; Scene.tension(0); Sound.bell();
    const w = alive()[0] || pl[cur];
    Classroom.set({ over: true, anger: 0, typing: false }); Classroom.say(L('Tahniah!', 'Well done!'), 99);
    const sum = () => {
      redraw = sum; top();
      ov.innerHTML = `<div class="cboard winbox"><div class="cbh"><span>${L('KELAS TAMAT', 'CLASS DISMISSED')}</span></div>
        <div class="row" style="justify-content:center;margin:10px 0"><img class="px" style="width:96px;height:96px" src="${avatar(w.av)}" alt=""><p class="score">${esc(w.name)}</p></div>
        <p class="chalk">${L('Murid terakhir yang tinggal. Tahniah!', 'Last student standing. Well done!')}</p>
        <div class="row" style="justify-content:center;margin-top:14px"><button class="btn" id="again">${L('Main lagi', 'Play again')}</button><button class="btn ghost" id="setup">${L('Tukar pemain', 'Change players')}</button><button class="btn ghost" id="menu">Menu</button></div></div>`;
      $('#again').onclick = partyPlay; $('#setup').onclick = partySetup; $('#menu').onclick = home;
    };
    sum();
    tw(g => g.from('.winbox', { scale: .4, opacity: 0, duration: .6, ease: 'back.out(2)' }));
  }
  Sound.bell(); turn();
  tick = setInterval(() => {
    if (busy) return;
    const before = Math.ceil(left); left -= .1;
    const k = 1 - left / T, anger = Math.max(0, (k - .35) / .65);
    Classroom.set({ anger, timeFrac: k });
    if (anger > .66 && !growled) { growled = true; Sound.growl(); Classroom.say(L('Cepat!', 'Hurry up!'), 1); }
    Scene.tension(k > .7 ? (k - .7) / .3 * .5 : 0);
    paintTimer();
    if (Math.ceil(left) < before && left < 4 && left > 0) { Sound.tick(k); if (left < 2) Sound.heart(); }
    if (left <= 0) fail();
  }, 100);
}

// ---------- Settings: sound, timing, profiles (read-only stats; no import, so no editing your own XP) ----------
// One screen: settings on the left, how-to-play + profiles on the right; short road strip so it fits without scrolling.
function settings(focus) {
  stop(); redraw = settings; top(); sky('short');
  if (home.fresh !== false) calmScene(P().bestAlt); home.fresh = false;
  const seg = (label, note, attr, opts) => `<div class="setrow"><div><b>${label}</b><small>${note}</small></div>
    <div class="seg2" role="group" aria-label="${label}">${opts.map(([v, txt, on]) => `<button class="${on ? 'on' : ''}" ${attr}="${v}" aria-pressed="${on}">${txt}</button>`).join('')}</div></div>`;
  const row = (key, label, note, opts, fmt = v => v + ' s') => seg(label, note, `data-key="${key}" data-v`, opts.map(v => [v, fmt(v), S.set[key] === v]));
  const ids = Object.keys(S.profiles);
  app.innerHTML = `<div class="setgrid"><section class="panel"><div class="ph"><span>${L('TETAPAN', 'SETTINGS')}</span><span>${L('Disimpan automatik', 'Saved automatically')}</span></div><div class="pb">
    ${seg(L('Bunyi', 'Sound'), L('Kesan bunyi', 'Sound effects'), 'data-mute', [[0, L('Buka', 'On'), !S.mute], [1, L('Tutup', 'Off'), S.mute]])}
    ${seg(L('Tahap kesukaran', 'Difficulty'), L('Masa menjawab: Mudah 10 s · Sederhana 15 s · Sukar 20 s', 'Answer time: Easy 10 s · Medium 15 s · Hard 20 s'), 'data-diff', DIFFS.map(d => [d, diffName(d), S.diff === d]))}
    ${row('next', L('Jeda sebelum soalan seterusnya', 'Gap before next question'), L('Selepas betul atau salah', 'After a right or wrong answer'), [2, 3, 5])}
    ${row('party', L('Masa giliran Parti Kelas', 'Parti Kelas turn time'), L('Masa permulaan untuk setiap murid', 'Starting time for each student'), [8, 10, 12, 15, 20])}
    ${row('strict', L('Makin ketat setiap pusingan', 'Stricter each round'), L('Parti Kelas: tolak 0.75 s setiap pusingan', 'Parti Kelas: 0.75 s less each round'), [true, false], v => v ? L('Ya', 'On') : L('Tidak', 'Off'))}
    <div class="row" style="margin-top:12px;justify-content:space-between"><button class="btn ghost small" id="reset">${L('Set semula masa', 'Reset timing')}</button><button class="btn" id="menu">${L('Siap', 'Done')}</button></div></div></section>
    <div class="setside"><section class="panel" id="howto"><div class="ph"><span>${L('CARA BERMAIN', 'HOW TO PLAY')}</span></div><div class="pb"><ol class="how">
      <li>${L('Pilih cikgu (subjek) dan bahasa BM atau EN.', 'Pick a cikgu (subject) and BM or EN.')}</li>
      <li>${L('Pilih tahap: Mudah 10 s, Sederhana 15 s, Sukar 20 s setiap soalan.', 'Pick a level: Easy 10 s, Medium 15 s, Hard 20 s a question.')}</li>
      <li>${L('Taip istilah, isi tempat kosong, atau pilih A–D sebelum masa tamat.', 'Type the term, fill the blank, or pick A–D before time runs out.')}</li>
      <li>${L('Betul = kenderaan memecut. Ejaan hampir diterima; istilah berkaitan beri petunjuk.', 'Right = your ride boosts. Near spellings count; related terms give a hint.')}</li>
      <li>${L('Pergi lebih jauh untuk naik taraf: basikal mainan hingga kapal angkasa.', 'Go further to upgrade: toy bike all the way to spaceship.')}</li>
      <li>${L('Kertas di sebelah soalan menunjukkan sumbernya: tahun, sekolah dan negeri.', 'The paper next to each question shows its source: year, school and state.')}</li>
      <li>${L('Selepas tamat, Ilmu terangkan soalan yang anda salah.', 'After the round, ilmu explains the questions you missed.')}</li></ol></div></section>
    <section class="panel"><div class="ph"><span>${L('PROFIL', 'PROFILES')}</span><span>${L('Dalam pelayar ini', 'This browser only')}</span></div><div class="pb">
    <ul class="list">${ids.map(id => { const p = S.profiles[id]; return `<li class="row" style="justify-content:space-between"><span><b>${esc(p.name)}</b> · ${rank(p.xp)} · ${p.xp} XP · ${L('Rekod', 'Best')} ${Scene.fmt(p.bestAlt)}</span><span class="row">${id === S.cur ? `<span class="dim">${L('Aktif', 'Active')}</span>` : `<button class="btn small" data-use="${id}">${L('Guna', 'Use')}</button>`}${ids.length > 1 ? `<button class="btn ghost small" data-del="${id}">${L('Padam', 'Delete')}</button>` : ''}</span></li>`; }).join('')}</ul>
    <form class="setup-row" id="nf"><input id="nn" maxlength="14" placeholder="${L('Nama profil baru', 'New profile name')}" aria-label="${L('Nama profil baru', 'New profile name')}"><button class="btn small">${L('Tambah', 'Add')}</button></form></div></section></div></div>`;
  if (focus === 'how') $('#howto').scrollIntoView({ block: 'nearest' });
  app.querySelectorAll('[data-key]').forEach(b => b.onclick = () => {
    const k = b.dataset.key; S.set[k] = k === 'strict' ? b.dataset.v === 'true' : +b.dataset.v;
    applySettings(); save(); Sound.click(); settings();
  });
  app.querySelectorAll('[data-diff]').forEach(b => b.onclick = () => { S.diff = b.dataset.diff; save(); Sound.click(); settings(); });
  app.querySelectorAll('[data-mute]').forEach(b => b.onclick = () => { S.mute = b.dataset.mute === '1'; Sound.muted = S.mute; save(); Sound.click(); settings(); });
  $('#reset').onclick = () => { S.set = { ...DEFAULT_SET }; S.diff = 'easy'; applySettings(); save(); settings(); };
  app.querySelectorAll('[data-use]').forEach(b => b.onclick = () => { S.cur = b.dataset.use; save(); home.fresh = true; settings(); });
  app.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = L('Tekan lagi untuk padam', 'Tap again to delete'); return; }
    delete S.profiles[b.dataset.del];
    if (!S.profiles[S.cur]) S.cur = Object.keys(S.profiles)[0];
    save(); settings();
  });
  $('#nf').onsubmit = e => {
    e.preventDefault();
    const name = $('#nn').value.trim(); if (!name) return;
    const id = 'p' + Date.now(); S.profiles[id] = newProfile(name); S.cur = id; save(); settings();
  };
  $('#menu').onclick = home;
}

document.documentElement.lang = S.lang;
// Boot: build the question pool through the pipeline, then show home. If ilmu is unreachable, fall back
// to the local seed bank so the game always plays.
const warn = w => console.warn('[questions]', w);
Questions.load(BANK, warn)
  .catch(e => { console.error('[ilmu] load failed, using the local bank', e); Ilmu.config.endpoint = ''; return Questions.load(BANK, warn); })
  .then(list => { Q = list; home(); });
}
