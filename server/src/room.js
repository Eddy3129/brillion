// Parti Kelas online: one Room per 4-letter code. The room is the only referee:
// it holds the hidden fuse, picks definitions, checks answers. Browsers only render.
// Pure JS (no Cloudflare APIs) so test.js can drive it in Node.
import BANK from '../../data/data.js';
import KKMatch from '../../js/match.js';

const MAX = 6, COUNT_MS = 3000;
// Every turn gets at least TURN_MIN s (the hidden fuse is pushed out if it would pop sooner). Wrong answers
// burn 1 s but never below TURN_FLOOR s of that turn. A right answer earns +BONUS s on your next turn.
const TURN_MIN = 10, TURN_FLOOR = 7, BONUS = 1;
const accepts = q => [q.en?.[1], q.ms[1], ...(q.alt || [])].filter(Boolean);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Class settings the monitor can change in the lobby. qs = questions before the bell (0 = until one student is left).
const DIFFS = ['all', 'easy', 'medium', 'hard'], QS = [0, 10, 20, 30];
export function normSet(m = {}, prev = { sub: 'all', diff: 'all', qs: 0, base: 12, strict: true, lives: 3 }) {
  const v = { ...prev, ...(m && typeof m === 'object' ? m : {}) };
  return { sub: BANK.subjects.some(s => s.id === v.sub) ? v.sub : 'all', diff: DIFFS.includes(v.diff) ? v.diff : 'all',
    qs: QS.includes(+v.qs) ? +v.qs : 0, base: Math.min(20, Math.max(8, Math.round(+v.base) || 12)), strict: !!v.strict,
    lives: Math.min(5, Math.max(1, Math.round(+v.lives) || 3)) };
}
// Same rule as ilmu.js seedDifficulty for term questions: longer answers, several near-miss terms and long
// definitions make a question harder.
const diffOf = q => ['easy', 'medium', 'hard'][Math.min(2, (q.ms[1].trim().split(/\s+/).length > 1) + (Object.keys(q.rel || {}).length >= 2) + (q.ms[0].length > 95))];
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, n);

export class Game {
  // send(connId, msg) and broadcast(msg) are supplied by the transport.
  constructor({ send, broadcast, swatMs = 2600, countMs = COUNT_MS }) {
    Object.assign(this, { send, broadcast, swatMs, countMs });
    this.players = [];        // {pid (public), token (secret), name, av, hp, merit, on, ready, cfg}
    this.conns = new Map();   // connId -> pid
    this.phase = 'lobby'; this.host = null; this.set = normSet(); this.asked = 0;
    this.cur = 0; this.round = 0; this.q = null; this.deck = []; this.turnAt = 0;
    this.fuseEnd = 0; this.timer = null; this.ev = null; this.n = 0; this.countEnd = 0;
  }

  // ---- connections ----
  hello(connId, m) {
    let p = this.players.find(p => p.token === m.token && m.token);
    if (!p) {
      if (!this.waiting()) return this.send(connId, { t: 'no', why: 'started' });
      if (!this.players.length) this.set = normSet(m.cfg); // the first student in brings their usual settings
      if (this.players.length >= MAX) return this.send(connId, { t: 'no', why: 'full' });
      p = { pid: crypto.randomUUID().slice(0, 8), token: clean(m.token, 64) || crypto.randomUUID(), hp: this.set.lives, merit: 0, ready: false };
      this.players.push(p);
    }
    Object.assign(p, { name: clean(m.name, 12) || 'Murid', av: Math.abs(m.av | 0) % 6, on: true, cfg: m.cfg });
    this.conns.set(connId, p.pid);
    if (!this.online(this.host)) this.host = p.pid;
    this.send(connId, { t: 'you', pid: p.pid, token: p.token });
    this.count(); this.push();
  }
  close(connId) {
    const pid = this.conns.get(connId); this.conns.delete(connId);
    if (!pid || [...this.conns.values()].includes(pid)) return; // another tab of the same player is still here
    const p = this.byPid(pid);
    if (this.waiting()) this.players = this.players.filter(x => x !== p); else p.on = false;
    if (this.host === pid) this.host = this.players.find(x => x.on)?.pid ?? null;
    if (!this.players.some(x => x.on)) { clearTimeout(this.timer); this.phase = 'lobby'; this.players = []; this.countEnd = 0; }
    this.count(); this.push();
  }
  message(connId, m) {
    const pid = this.conns.get(connId);
    if (m.t === 'hello') return this.hello(connId, m);
    if (!pid) return;
    if (m.t === 'ready' && this.waiting()) { const p = this.byPid(pid); p.ready = !!m.on; this.event({ k: 'ready', seat: this.players.indexOf(p), on: p.ready }); this.count(); return this.push(); }
    if (m.t === 'set' && this.waiting() && pid === this.host) { this.set = normSet(m.set, this.set); return this.push(); } // monitor only
    if (m.t === 'answer') return this.answer(pid, clean(m.text, 60));
    if (m.t === 'typing' && this.phase === 'play' && this.players[this.cur].pid === pid) this.broadcast({ t: 'typing', on: !!m.on });
  }

  // ---- game ----
  start() {
    this.players = this.players.filter(p => p.on);
    for (const p of this.players) Object.assign(p, { hp: this.set.lives, merit: 0, ready: false, bonus: 0, right: 0, wrong: 0, outN: 0 });
    this.outs = 0; this.startedAt = Date.now(); this.deck = []; this.cur = 0; this.round = 0; this.asked = 0; this.phase = 'play'; this.countEnd = 0;
    this.event({ k: 'start' }); this.fuse(); this.turn();
  }
  // "Selamat pagi, cikgu!": more than half of the class greets -> 3 s countdown -> start. Drops to half or less -> cancel.
  waiting() { return this.phase === 'lobby' || this.phase === 'over'; }
  enough() { const on = this.players.filter(p => p.on); return on.length >= 2 && on.filter(p => p.ready).length * 2 > on.length; }
  count() {
    if (!this.waiting()) return;
    if (this.enough() && !this.countEnd) {
      this.countEnd = Date.now() + this.countMs; this.event({ k: 'count' });
      clearTimeout(this.timer); this.timer = setTimeout(() => { if (this.enough()) this.start(); else { this.countEnd = 0; this.push(); } }, this.countMs);
    } else if (!this.enough() && this.countEnd) { clearTimeout(this.timer); this.countEnd = 0; this.event({ k: 'cancel' }); }
  }
  fuse() { // hidden: base..2x base seconds, shorter each round when strict
    const base = this.set.strict ? Math.max(6, this.set.base - this.round * .75) : this.set.base;
    this.fuseEnd = Date.now() + base * (1 + Math.random()) * 1000; this.arm();
  }
  arm() { clearTimeout(this.timer); this.timer = setTimeout(() => this.pop(), Math.max(0, this.fuseEnd - Date.now())); }
  turn() {
    if (!this.deck.length) {
      const pool = BANK.terms.filter(q => this.set.sub === 'all' || q.s === this.set.sub), tier = pool.filter(q => this.set.diff === 'all' || diffOf(q) === this.set.diff);
      this.deck = shuffle(tier.length >= 4 ? tier : pool); // too few at that level: use the whole subject
    }
    this.q = this.deck.pop(); this.turnAt = Date.now(); this.asked++;
    const p = this.players[this.cur], min = this.turnAt + (TURN_MIN + (p.bonus || 0)) * 1000; p.bonus = 0;
    if (this.fuseEnd < min) { this.fuseEnd = min; this.arm(); }
    this.push();
  }
  pass() { do { this.cur = (this.cur + 1) % this.players.length; if (this.cur === 0) this.round++; } while (this.players[this.cur].hp <= 0); }
  answer(pid, text) {
    const p = this.players[this.cur];
    if (this.phase !== 'play' || p.pid !== pid || !text) return;
    const q = this.q, r = KKMatch.check(text, accepts(q), Object.keys(q.rel || {}));
    if (r.kind === 'exact' || r.kind === 'fuzzy') {
      p.merit++; p.right++; p.bonus = BONUS; let life = false;
      if (p.merit >= 3) { p.merit = 0; if (p.hp < this.set.lives) { p.hp++; life = true; } }
      this.event({ k: 'right', seat: this.cur, ans: this.reveal(), life });
      if (this.limit()) return this.bell();
      this.pass(); this.turn();
    } else if (r.kind === 'hint') this.event({ k: 'hint', seat: this.cur, hint: q.rel[r.word] }, true);
    else if (r.kind === 'close') this.event({ k: 'close', seat: this.cur, word: r.word }, true);
    else { // wrong: demerit, and the hidden fuse burns 1 s faster
      p.merit = Math.max(0, p.merit - 1); p.wrong++; this.fuseEnd = Math.max(this.fuseEnd - 1000, this.turnAt + TURN_FLOOR * 1000); this.arm();
      this.event({ k: 'wrong', seat: this.cur }, true);
    }
  }
  pop() {
    if (this.phase !== 'play') return;
    const p = this.players[this.cur]; p.hp--; p.merit = 0; p.wrong++; if (p.hp <= 0) p.outN = ++this.outs;
    this.phase = 'swat'; this.event({ k: 'pop', seat: this.cur, ans: this.reveal(), out: p.hp <= 0 }); this.push();
    this.timer = setTimeout(() => {
      if (this.players.filter(x => x.hp > 0).length <= 1 || this.limit()) return this.bell();
      this.phase = 'play'; this.pass(); this.fuse(); this.turn();
    }, this.swatMs);
  }
  limit() { return this.set.qs > 0 && this.asked >= this.set.qs; }
  bell() { // class over: last student standing, or after the question limit the most lives (then merit) wins
    clearTimeout(this.timer); this.phase = 'over';
    // standings: still in (most lives, then merit, then right answers), then the last out before the first out
    const rank = this.players.map((p, i) => ({ p, i })).sort((a, b) => (b.p.hp > 0) - (a.p.hp > 0) || b.p.hp - a.p.hp || b.p.outN - a.p.outN || b.p.merit - a.p.merit || b.p.right - a.p.right).map(x => x.i);
    const alive = this.players.filter(p => p.hp > 0).length;
    this.result = { win: alive ? this.players[rank[0]].pid : null, rank: rank.map(i => this.players[i].pid), why: alive <= 1 ? 'last' : 'limit', secs: Math.round((Date.now() - this.startedAt) / 1000), asked: this.asked };
    this.event({ k: 'win', seat: alive ? rank[0] : -1, ...this.result }); this.push();
  }
  reveal() { return { ms: this.q.ms[1], en: this.q.en?.[1] }; }
  event(e, now) { this.ev = { n: ++this.n, ...e }; if (now) this.push(); }

  // ---- state ----
  byPid(pid) { return this.players.find(p => p.pid === pid); }
  online(pid) { return !!pid && !!this.byPid(pid)?.on; }
  view() { // everything a browser needs, nothing it shouldn't see (no tokens, no answer, no fuse)
    return {
      t: 's', phase: this.phase, host: this.host, result: this.phase === 'over' ? this.result : null, // kept after the win event, for greets and rejoins
      set: this.set, asked: this.asked, cur: this.cur, round: this.round, turnAt: this.turnAt, ev: this.ev,
      startIn: this.countEnd ? Math.max(0, this.countEnd - Date.now()) : 0,
      q: this.q && (this.phase === 'play' || this.phase === 'swat') ? { ms: this.q.ms[0], en: this.q.en?.[0] } : null,
      players: this.players.map(({ pid, name, av, hp, merit, on, ready, right = 0, wrong = 0 }) => ({ pid, name, av, hp, merit, on, ready, right, wrong })),
    };
  }
  push() { this.broadcast(this.view()); }
}
