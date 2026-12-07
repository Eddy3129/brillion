// ilmu client: the API between the source papers and the questions the game shows.
//
//   Sources (past-year papers)  ->  Ilmu.retrieve()  ->  Ilmu.generate()  ->  Questions.normalise()  ->  game
//   missed questions after a match  ->  Ilmu.explain()  ->  tutor notes on the summary screen
//   one missed question + follow-up  ->  Ilmu.ask()      ->  'Tanya lagi' chat under that note
//   notes the player saved           ->  Ilmu.sheet()    ->  revision sheet in the notebook
//
// Until the real API is connected, every call falls back to a local adapter that turns the seed bank
// (data.js) into the same JSON the LLM will return, so the whole pipeline runs today.
//
// Connect it by defining window.ILMU_CONFIG before this script loads:
//   <script>window.ILMU_CONFIG = { endpoint: 'https://…/v1', tutor: 'https://…/ilmu' }</script>
// `endpoint` serves /retrieve and /generate; `tutor` serves /explain, /ask and /sheet (server/src/tutor.js), so the
// tutor can go live before the question pipeline does.
// The browser must never hold the API key: point both at a proxy that adds it.
// Add ?ilmu=mock to the URL to tag seed questions with placeholder papers (to preview the audit trail).
(function (root) {
  // Seconds to answer, by difficulty. The LLM tags each question; the player picks which tier to play.
  const DIFFICULTY = { easy: 10, medium: 15, hard: 20 };
  const TYPES = ['term', 'fill', 'mcq'];      // term: definition -> type term · fill: sentence with ___ · mcq: 4 options

  const side = { type: 'object', required: ['prompt', 'answer'], properties: {
    prompt: { type: 'string', description: 'term: the definition · fill: sentence with exactly one ___ · mcq: the stem' },
    answer: { type: 'string', description: 'canonical answer (mcq: text of the correct option)' },
    options: { type: 'array', items: { type: 'string' }, minItems: 4, maxItems: 4, description: 'mcq only' },
    explanation: { type: 'string', description: 'one or two sentences on why the answer is right' },
  } };
  // JSON Schema the LLM must return from /generate.
  const QUESTION_SCHEMA = {
    type: 'object', required: ['questions'],
    properties: { questions: { type: 'array', items: {
      type: 'object', required: ['id', 'subject', 'type', 'difficulty', 'lang', 'source'],
      properties: {
        id: { type: 'string', description: 'stable id, e.g. <paper_id>-q12' },
        subject: { type: 'string', enum: ['kimia', 'biologi', 'fizik', 'sains', 'sejarah'] },
        type: { type: 'string', enum: TYPES },
        difficulty: { type: 'string', enum: Object.keys(DIFFICULTY) },
        lang: { type: 'object', required: ['ms'], properties: { ms: side, en: side } },
        accept: { type: 'array', items: { type: 'string' }, description: 'extra accepted answers / spellings (typed types)' },
        related: { type: 'array', items: { type: 'object', required: ['term', 'hint_en', 'hint_ms'], properties: { term: { type: 'string' }, hint_en: { type: 'string' }, hint_ms: { type: 'string' } } }, description: 'near-miss terms that get a hint instead of a wrong' },
        answer_index: { type: 'integer', minimum: 0, maximum: 3, description: 'mcq only' },
        source: { type: 'object', required: ['paper_id'], properties: { paper_id: { type: 'string' }, question_no: { type: 'string' } } },
      },
    } } },
  };
  // JSON Schema the LLM must return from /explain.
  const EXPLAIN_SCHEMA = {
    type: 'object', required: ['explanations'],
    properties: { explanations: { type: 'array', items: {
      type: 'object', required: ['id', 'explanation'],
      properties: {
        id: { type: 'string' },
        explanation: { type: 'string', description: 'why the correct answer is right, in the player\'s language' },
        mistake: { type: 'string', description: 'what the player\'s answer got wrong, if they gave one' },
        tip: { type: 'string', description: 'a short memory aid' },
      },
    } } },
  };

  const href = root.location ? String(root.location.search) : '';
  const config = Object.assign({ endpoint: '', mock: /[?&]ilmu=mock\b/.test(href), timeoutMs: 15000 }, root.ILMU_CONFIG || {});
  const online = () => !!config.endpoint;

  async function post(path, body, base = config.endpoint) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), config.timeoutMs);
    try {
      const r = await fetch(base.replace(/\/$/, '') + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
      if (!r.ok) throw new Error(`ilmu ${path}: HTTP ${r.status}`);
      return await r.json();
    } finally { clearTimeout(t); }
  }

  // Read a plain-text stream, calling onText with everything so far. The timeout is per chunk, so a long
  // answer that keeps arriving is never cut off, but a stalled one is.
  async function stream(path, body, base, onText = () => {}) {
    const ctl = new AbortController(); let t;
    const idle = () => { clearTimeout(t); t = setTimeout(() => ctl.abort(), config.timeoutMs); };
    idle();
    try {
      const r = await fetch(base.replace(/\/$/, '') + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
      if (!r.ok) throw new Error(`ilmu ${path}: HTTP ${r.status}`);
      const rd = r.body.getReader(), dec = new TextDecoder(); let text = '';
      for (;;) { idle(); const { done, value } = await rd.read(); if (done) break; text += dec.decode(value, { stream: true }); onText(text); }
      return text;
    } finally { clearTimeout(t); }
  }

  // Revision sheet lines -> { title, sections }. Safe on a half-written stream; unknown lines are skipped.
  //   # title   ## topic   - point   TIP: memory aid
  function parseSheet(text) {
    const out = { title: '', sections: [] }; let cur = null, m;
    for (const raw of String(text).split('\n')) {
      const l = raw.replace(/\*\*/g, '').trim();
      if ((m = l.match(/^#\s+(.+)/))) out.title = m[1].slice(0, 80);
      else if ((m = l.match(/^##+\s*(.+)/))) { if (out.sections.length < 12) out.sections.push(cur = { topic: m[1].slice(0, 60), points: [] }); else cur = null; }
      else if (!cur) continue;
      else if ((m = l.match(/^tip\s*:\s*(.+)/i))) cur.tip = m[1].slice(0, 160);
      else if ((m = l.match(/^[-*•]\s*(.+)/)) && cur.points.length < 5) cur.points.push(m[1].slice(0, 240));
    }
    return out;
  }

  // ---------- Local adapter: seed bank -> passages -> LLM-shaped JSON ----------
  // Rough difficulty until ilmu tags it: multi-word answers, several near-miss terms, long text and
  // calculations make a question harder.
  function seedDifficulty(e, type) {
    if (type === 'fill') return 'easy';
    const txt = e.ms[0] + (e.en ? e.en[0] : '');
    if (type === 'mcq') return /\d.*[=÷×]|[÷×]|\d+\s*(g|s|N|Pa|m)\b/.test(txt) ? 'hard' : 'medium';
    const score = (e.ms[1].trim().split(/\s+/).length > 1) + (Object.keys(e.rel || {}).length >= 2) + (e.ms[0].length > 95);
    return ['easy', 'medium', 'hard'][Math.min(score, 2)];
  }
  function seedPassages(bank) {
    const out = [];
    for (const [type, list] of [['term', bank.terms], ['fill', bank.fill || []], ['mcq', bank.mcq]]) for (const e of list) out.push({ paper_id: 'seed-dskp', question_no: e.id, type, raw: e });
    return out;
  }
  function seedToLLM(p, mockPaper) {
    const e = p.raw, type = p.type;
    const lang = l => {
      const v = e[l]; if (!v) return undefined;
      return type === 'mcq' ? { prompt: v[0], answer: v[1][e.a], options: v[1], explanation: v[2] } : { prompt: v[0], answer: v[1] };
    };
    return {
      id: e.id, subject: e.s, type, difficulty: seedDifficulty(e, type),
      lang: { ms: lang('ms'), en: lang('en') },
      accept: e.alt || [],
      related: Object.entries(e.rel || {}).map(([term, [hint_en, hint_ms]]) => ({ term, hint_en, hint_ms })),
      answer_index: type === 'mcq' ? e.a : undefined,
      source: mockPaper ? { paper_id: mockPaper.id, question_no: String(p.n) } : { paper_id: p.paper_id, question_no: p.question_no },
    };
  }

  const Ilmu = {
    DIFFICULTY, TYPES, QUESTION_SCHEMA, EXPLAIN_SCHEMA, config,
    get online() { return online(); },

    // Step 2: fetch the raw question passages (OCR'd text) for these papers.
    async retrieve({ papers, bank }) {
      if (online()) return (await post('/retrieve', { paper_ids: papers.map(p => p.id) })).passages;
      return seedPassages(bank);
    },

    // Step 3: turn passages into questions matching QUESTION_SCHEMA.
    async generate(passages, { samples = [] } = {}) {
      if (online()) return post('/generate', { passages, schema: QUESTION_SCHEMA });
      const n = {};
      return { questions: passages.map(p => {
        if (!config.mock) return seedToLLM(p);
        const pool = samples.filter(s => s.subject === p.raw.s);
        const paper = pool[(n[p.raw.s] = (n[p.raw.s] || 0) + 1) % pool.length];
        return seedToLLM({ ...p, n: n[p.raw.s] }, paper);
      }) };
    },

    // After a match: explain the questions the player missed. Resolves to EXPLAIN_SCHEMA plus
    // `offline: true` when it fell back to the explanations already in the bank.
    async explain({ lang, items }) {
      const base = config.tutor || config.endpoint;
      if (base) return post('/explain', { lang, items, schema: EXPLAIN_SCHEMA }, base);
      return { offline: true, explanations: items.map(it => ({ id: it.id, explanation: it.fallback })) };
    },

    // Follow-up chat on one missed question. history: [{role:'user'|'assistant', content}], last turn the user's.
    // Streams: onText(textSoFar) on every chunk. Resolves to { reply } or { offline: true } with no tutor.
    async ask({ lang, item, note, history, onText }) {
      const base = config.tutor || config.endpoint;
      if (!base) return { offline: true };
      return { reply: (await stream('/ask', { lang, item, note, history }, base, onText)).trim() };
    },

    // One revision sheet from saved notes, streamed: onSheet(partialSheet) as topics arrive.
    // Resolves to { title, sections: [{ topic, points, tip? }] }; offline it groups the notes as they are.
    async sheet({ lang, notes, onSheet = () => {} }) {
      const base = config.tutor || config.endpoint;
      if (base) { const s = parseSheet(await stream('/sheet', { lang, notes }, base, t => onSheet(parseSheet(t)))); s.sections = s.sections.filter(x => x.points.length); return s; }
      const by = {};
      for (const n of notes) (by[n.topic || n.subject] ||= []).push(n.explanation || `${n.question} → ${n.answer}`);
      return { offline: true, title: '', sections: Object.entries(by).map(([topic, points]) => ({ topic, points: points.slice(0, 5) })) };
    },
    parseSheet,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Ilmu;
  else root.Ilmu = Ilmu;
})(this);
