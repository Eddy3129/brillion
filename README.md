# Brillion

A pixel-art revision game for Malaysian SPM students. Read a definition, type the term, and boost your ride down the road from toy bike to spaceship.

- **Modes:** Latih Tubi (practice with spaced repetition), Cabaran Harian (same 7 questions for everyone each day), Ujian Gaya SPM (objective test with estimated grade), Parti Kelas (2–6 players online: share a 4-letter room code, pass the turn before a hidden fuse runs out).
- **Bilingual:** BM and English (Sejarah is BM only). Answers are accepted in either language, with tight typo tolerance and hints for near-miss terms.
- **Saves:** progress stays in the browser (localStorage). No import, so players can't edit their own XP.

## Run

Open `index.html` in a browser. No build step. GSAP and Google Fonts load from CDNs; the game still runs without them.

Parti Kelas needs the room server in `server/` (Cloudflare Worker + Durable Objects via PartyServer). One Durable Object per room code is the referee: it holds the hidden fuse, picks definitions and checks answers, so browsers never see the answer.

```sh
cd server && npm install
npm run dev                      # room server on :8787
python3 -m http.server 8000      # in the repo root; open http://localhost:8000
npm test                         # room logic check, no Cloudflare needed
```

Deploy: `npx wrangler login`, add the site's URL to `ORIGINS` in `server/wrangler.jsonc`, `npm run deploy`, then put the worker URL in `PARTY_URL` in `game.js`.

## Files

| File | What it does |
|---|---|
| `index.html` | Page layout and styles |
| `game.js` | Screens, rounds, scoring, saves |
| `data.js` | Question bank (terms + MCQs) |
| `match.js` | Answer matcher (normalise, aliases, fuzzy) |
| `scene.js` | Road scene: zones, vehicles, effects |
| `classroom.js` | Classroom scene for Parti Kelas |
| `audio.js` | Synthesised sound effects |
| `test-match.js` | Matcher check: `node test-match.js` |
| `server/` | Parti Kelas room server (`src/room.js` game rules, `src/index.js` Worker) |

## Content

Definitions are written in our own words from the KSSM DSKP learning standards, not copied from textbooks or past papers. They still need checking by a subject teacher.
