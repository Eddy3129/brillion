// Answer matcher: normalise -> exact/alias -> related-term hint -> tight fuzzy (OSA distance).
// Works in the browser (window.KKMatch) and in Node (module.exports) for test-match.js.
(function (root) {
  function norm(s) {
    s = String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[’'`.]/g, '')            // "e.m.f." -> "emf", "archimedes'" -> "archimedes"
      .replace(/[^a-z0-9]+/g, ' ').trim();
    return s.replace(/\b(\w+) \1\b/g, '$1'); // BM plural by reduplication: "isotop-isotop" -> "isotop"
  }
  // English plurals; applied to both sides, so odd stems ("osmosi") still compare equal.
  function stem(s) {
    return s.split(' ').map(w => w.length <= 3 ? w : w
      .replace(/ies$/, 'y').replace(/(ss|x|ch|sh)es$/, '$1').replace(/([^s])s$/, '$1')).join(' ');
  }
  const key = s => stem(norm(s));

  // Optimal string alignment distance (Levenshtein + adjacent swaps: "isotpoe" is 1 edit).
  function dist(a, b) {
    const d = [];
    for (let i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (let j = 0; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  // Tight on purpose: loose autocorrect lets players spam junk strings into right answers.
  const allowed = t => { const n = t.replace(/ /g, '').length; return n < 5 ? 0 : n <= 8 ? 1 : 2; };

  // Distance on both stemmed and plain forms: stemming "mitosis" -> "mitosi" must not punish "mitosiss".
  function best(g, n, list) {
    let top = { d: Infinity, word: null };
    for (const w of list) { const d = Math.min(dist(g, key(w)), dist(n, norm(w))); if (d < top.d) top = { d, word: w }; }
    return top;
  }

  // Same word family: shared root of 5+ letters covering 60%+ of the shorter word
  // ("immune" ~ "immunity", "diffuse" ~ "diffusion"). Used for a "close, try again" nudge, never a free point.
  function family(g, list) {
    for (const w of list) for (const a of norm(w).split(' ')) for (const b of g.split(' ')) {
      let k = 0; while (k < a.length && a[k] === b[k]) k++;
      if (k >= 5 && k >= Math.ceil(.6 * Math.min(a.length, b.length)) && a !== b) return a.slice(0, k);
    }
    return null;
  }

  // -> {kind:'exact'|'fuzzy'|'hint'|'close'|'miss', word}
  function check(guess, accepts, related = []) {
    const g = key(guess);
    if (!g) return { kind: 'miss' };
    const a = accepts.find(w => key(w) === g);
    if (a) return { kind: 'exact', word: a };
    const r = related.find(w => key(w) === g);
    if (r) return { kind: 'hint', word: r };
    const n = norm(guess), fa = best(g, n, accepts), fr = best(g, n, related);
    if (fr.word && fr.d <= allowed(key(fr.word)) && fr.d <= fa.d) return { kind: 'hint', word: fr.word };
    if (fa.word && fa.d <= allowed(key(fa.word))) return { kind: 'fuzzy', word: fa.word };
    const r2 = family(n, accepts);
    if (r2) return { kind: 'close', word: r2 };
    return { kind: 'miss' };
  }

  const api = { check, norm, dist };
  if (typeof module !== 'undefined') module.exports = api; else root.KKMatch = api;
})(this);
