// POST /ilmu/explain: the browser sends the questions a player missed, the Worker adds the key and asks ILMU.
// The key lives only in the ILMU_API_KEY secret; the browser never sees it.
const MODEL = 'ilmu-v3.1';
const MAX_ITEMS = 20, MAX_BODY = 48000;

const SCHEMA = {
  type: 'object', required: ['explanations'],
  properties: { explanations: { type: 'array', items: {
    type: 'object', required: ['id', 'explanation'],
    properties: { id: { type: 'string' }, topic: { type: 'string' }, explanation: { type: 'string' }, mistake: { type: 'string' }, tip: { type: 'string' }, search: { type: 'string' } },
  } } },
};

const SYSTEM = lang => `You are ilmu, a patient SPM revision tutor for Malaysian Form 4-5 students (KSSM syllabus).
For each question the student missed, write in ${lang === 'en' ? 'English' : 'Bahasa Melayu'}:
- topic: the KSSM topic name and form, max 6 words (e.g. "Kadar Tindak Balas · T5"). No chapter numbers.
- explanation: the concept behind the correct answer, max 2 short sentences. Do not restate the topic or the question.
- mistake: ONLY when "given" is not null: why that answer is wrong or tempting, one sentence. Omit the field otherwise.
- tip: a memory aid, max 12 words.
- search: a YouTube search phrase a student would type to learn this concept for SPM, max 8 words, in the same language.
Use SPM marking-scheme keywords. Stay within the KSSM syllabus; if unsure, say what to check in the textbook rather than guessing.
Reply with JSON only: {"explanations":[{"id","topic","explanation","mistake","tip","search"}]}, one entry per question id.`;

const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';

// Trust nothing from the browser: keep only the fields the prompt needs, capped.
export function cleanItems(items) {
  if (!Array.isArray(items)) return [];
  return items.filter(i => i && typeof i.id === 'string').slice(0, MAX_ITEMS).map(i => ({
    id: str(i.id, 60), subject: str(i.subject, 30), type: str(i.type, 10),
    prompt: str(i.prompt, 600), options: Array.isArray(i.options) ? i.options.slice(0, 4).map(o => str(o, 200)) : null,
    correct: str(i.correct, 200), given: str(i.given, 200) || null,
  }));
}

// Trust nothing from the model either: only known ids, only string fields.
export function cleanExplanations(raw, items) {
  const want = new Set(items.map(i => i.id)), gave = new Set(items.filter(i => i.given).map(i => i.id)), seen = new Set();
  const list = raw && Array.isArray(raw.explanations) ? raw.explanations : [];
  return list.filter(e => e && want.has(e.id) && typeof e.explanation === 'string' && e.explanation.trim() && !seen.has(e.id) && seen.add(e.id))
    .map(e => {
      const o = { id: e.id, explanation: str(e.explanation, 600) };
      for (const [k, n] of [['topic', 60], ['tip', 160], ['search', 80]]) if (str(e[k], n).trim()) o[k] = str(e[k], n).trim();
      if (gave.has(e.id) && str(e.mistake, 300).trim()) o.mistake = str(e.mistake, 300).trim(); // no "you gave no answer" filler
      return o;
    });
}

// One ILMU chat call that must return JSON matching `schema`. Throws a Response on failure.
async function ilmu(env, messages, { schema, name, max_tokens = 1200, json }) {
  const r = await fetch('https://api.ilmu.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.ILMU_API_KEY}` },
    body: JSON.stringify({
      model: MODEL, temperature: 0.3, max_tokens, messages,
      response_format: { type: 'json_schema', json_schema: { name, schema } },
    }),
  });
  if (!r.ok) { console.log('ilmu', r.status, (await r.text()).slice(0, 300)); throw json({ error: 'ilmu ' + r.status }, 502); }
  const content = ((await r.json()).choices?.[0]?.message?.content || '').trim();
  try { return JSON.parse(content.replace(/^\s*```(json)?|```\s*$/g, '')); } catch { throw json({ error: 'ilmu returned non-json' }, 502); }
}

// Shared request plumbing: size cap, JSON parse, and turning a thrown Response into the reply.
function handler(run) {
  return async (req, env, cors) => {
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors } });
    const text = await req.text();
    if (text.length > MAX_BODY) return json({ error: 'too large' }, 413);
    let body; try { body = JSON.parse(text); } catch { return json({ error: 'bad json' }, 400); }
    try { return await run(body, env, json, body.lang === 'en' ? 'en' : 'ms', cors); } catch (e) { if (e instanceof Response) return e; throw e; }
  };
}

export const explain = handler(async (body, env, json, lang) => {
  const items = cleanItems(body.items);
  if (!items.length) return json({ error: 'no items' }, 400);
  const parsed = await ilmu(env, [{ role: 'system', content: SYSTEM(lang) }, { role: 'user', content: JSON.stringify(items) }], { schema: SCHEMA, name: 'explanations', json });
  return json({ explanations: cleanExplanations(parsed, items) });
});

// Streaming ILMU call: the Worker turns ILMU's SSE into a plain text stream of the reply, capped at `cap`
// characters, so the browser can show it as it is written. The browser checks and escapes what it shows.
export function sseToText(body, cap) {
  const dec = new TextDecoder(), enc = new TextEncoder();
  let buf = '', sent = 0;
  return body.pipeThrough(new TransformStream({
    transform(chunk, ctl) {
      buf += dec.decode(chunk, { stream: true });
      const lines = buf.split('\n'); buf = lines.pop();
      for (const l of lines) {
        if (!l.startsWith('data:') || sent >= cap) continue;
        let t; try { t = JSON.parse(l.slice(5)).choices?.[0]?.delta?.content; } catch { continue; } // [DONE] and keep-alives
        if (typeof t === 'string' && t) { const out = t.slice(0, cap - sent); sent += out.length; ctl.enqueue(enc.encode(out)); }
      }
    },
  }));
}

async function streamed(env, messages, { max_tokens, cap, json, cors }) {
  const r = await fetch('https://api.ilmu.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.ILMU_API_KEY}` },
    body: JSON.stringify({ model: MODEL, temperature: 0.3, max_tokens, stream: true, messages }),
  });
  if (!r.ok) { console.log('ilmu', r.status, (await r.text()).slice(0, 300)); return json({ error: 'ilmu ' + r.status }, 502); }
  return new Response(sseToText(r.body, cap), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...cors } });
}

// ---------- POST /ilmu/ask: follow-up chat about ONE missed question (streams text) ----------
// Grounded in that question, its answer and ilmu's note; no textbook, no open-ended chat.
const ASK = lang => `You are ilmu, a patient SPM revision tutor for Malaysian Form 4-5 students (KSSM syllabus).
The student just missed the question below and is asking a follow-up about it. Reply in ${lang === 'en' ? 'English' : 'Bahasa Melayu'}.
- Answer only about this question, its concept and closely linked SPM syllabus ideas. Max 3 short sentences, plain text, no markdown.
- If asked something unrelated to this question or SPM revision, say kindly that you can only help with this question.
- Stay within the KSSM syllabus; if unsure, say what to check in the textbook rather than guessing.
- Never ask for or repeat personal details.`;

export function cleanHistory(h) {
  if (!Array.isArray(h)) return [];
  const out = h.filter(m => m && (m.role === 'user' || m.role === 'assistant') && str(m.content, 500).trim())
    .slice(-8).map(m => ({ role: m.role, content: str(m.content, 500).trim() }));
  return out.at(-1)?.role === 'user' ? out : [];
}

export const ask = handler(async (body, env, json, lang, cors) => {
  const [item] = cleanItems([body.item]), history = cleanHistory(body.history);
  if (!item || !history.length) return json({ error: 'need item and a question' }, 400);
  const ctx = { ...item, note: str(body.note, 800) || null };
  return streamed(env, [{ role: 'system', content: ASK(lang) + '\n\nQuestion: ' + JSON.stringify(ctx) }, ...history], { max_tokens: 300, cap: 1200, json, cors });
});

// ---------- POST /ilmu/sheet: one revision sheet from the player's saved notes (streams text) ----------
// Line format, not JSON, so the browser can draw each topic as it arrives (Ilmu.parseSheet reads it).
const SHEET = lang => `You are ilmu, an SPM revision tutor (KSSM). The student saved notes on questions they got wrong.
Write ONE revision sheet in ${lang === 'en' ? 'English' : 'Bahasa Melayu'} from them, in exactly this plain-text format:
# <title, max 8 words>
## <KSSM topic, max 6 words, e.g. Kadar Tindak Balas · T5>
- <one short point with the SPM marking-scheme keyword>
TIP: <one memory aid, max 12 words>
Rules: group the notes by topic and merge notes on the same concept; 2-5 points per topic; use only what the notes cover,
do not add new topics; no other text, no bold, no numbering.`;

export function cleanNotes(notes) {
  if (!Array.isArray(notes)) return [];
  return notes.filter(n => n && typeof n === 'object').slice(0, 30).map(n => ({
    subject: str(n.subject, 30), topic: str(n.topic, 60), question: str(n.question, 300),
    answer: str(n.answer, 200), explanation: str(n.explanation, 600), tip: str(n.tip, 160),
  })).filter(n => n.question || n.explanation);
}

export const sheet = handler(async (body, env, json, lang, cors) => {
  const notes = cleanNotes(body.notes);
  if (!notes.length) return json({ error: 'no notes' }, 400);
  return streamed(env, [{ role: 'system', content: SHEET(lang) }, { role: 'user', content: JSON.stringify(notes) }], { max_tokens: 1500, cap: 6000, json, cors });
});
