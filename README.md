# MauStudy

A pixel-art revision game for Malaysian SPM students. Read a definition, type the term, and boost your ride down the road from toy bike to spaceship.

<p align="center">
  <img src="assets/readme/maustudy.gif" width="100%" alt="MauStudy title screen cycling through each subject's pixel-art world" />
</p>

- **Modes:** Latih Tubi (practice with spaced repetition), Cabaran Harian (same 7 questions for everyone each day), Ujian Gaya SPM (objective test with estimated grade), Parti Kelas (2–6 players online: share a 4-letter room code, pass the turn before a hidden fuse runs out).
- **Bilingual:** BM and English (Sejarah is BM only). Answers are accepted in either language, with tight typo tolerance and hints for near-miss terms.
- **Difficulty:** Easy 10 s, Medium 15 s, Hard 20 s a question. Each question carries its own difficulty tag.
- **Question types:** term (definition → type the term), fill in the blank, and MCQ.
- **Source trail:** a pixel paper next to each question shows the paper it came from (year, school, state).
- **Tutor:** after a round, ilmu explains each missed question (falls back to the bank's own notes offline).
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

Deploy: `npx wrangler login`, add the site's URL to `ORIGINS` in `server/wrangler.jsonc`, `npm run deploy`, then put the worker URL in `PARTY_URL` in `js/game.js`.

## Files

| File | What it does |
|---|---|
| `index.html` | Page layout and styles |
| `js/game.js` | Screens, rounds, scoring, saves |
| `data/data.js` | Seed question bank (terms, fill-in-the-blank, MCQs): the offline fallback |
| `data/sources.js` | Catalogue of source papers (year, school, state, paper) |
| `js/ilmu.js` | ilmu client: tutor calls (explain, ask, sheet) through the Worker, question schema, local fallback |
| `js/questions.js` | Validates ilmu output into game questions; random picker (crypto RNG, no repeats until the pool is used up) |
| `js/match.js` | Answer matcher (normalise, aliases, fuzzy) |
| `js/scene.js` | Road scene: zones, vehicles, effects |
| `js/classroom.js` | Classroom scene for Parti Kelas |
| `js/audio.js` | Synthesised sound effects |
| `tests/test-match.js` | Matcher, bank, pipeline and picker checks: `node tests/test-match.js` |
| `server/` | Cloudflare Worker: Parti Kelas rooms (`src/room.js` rules, `src/index.js` router) and the ILMU tutor proxy (`src/tutor.js`) |
| `tools/` | Offline bank builder: `ingest.mjs` (OCR + ILMU to questions), `ocr.swift`, `qb.mjs` + `bank/` for hand-written rows |
| `data/bank-papers.js` | Generated questions from trial papers (`node tools/ingest.mjs --bank`) |

## Architecture

A static site with no backend of its own. A single Cloudflare Worker runs Parti Kelas rooms and keeps the ILMU key away from the browser.

```mermaid
flowchart LR
  subgraph Browser["Player's browser"]
    direction TB
    UI["index.html + game.js<br/>scene · classroom · audio"]
    Bank["Question bank<br/>data.js + bank-papers.js"]
    LS[("localStorage<br/>maustudy.save")]
  end
  Vercel["Vercel<br/>static site, no build"]
  subgraph CF["Cloudflare Worker · maustudy-party"]
    direction TB
    Router["Router<br/>Origin allowlist"]
    Tutor["tutor.js<br/>explain · ask · sheet"]
    Room["Room Durable Object<br/>one per class code<br/>referee: fuse, answers, lives"]
    Key[["ILMU_API_KEY"]]
  end
  ILMU["ILMU API<br/>ilmu-v3.1"]

  Vercel -->|HTTPS| UI
  UI --- Bank
  UI <-->|save / load| LS
  UI -->|"POST · streamed replies"| Router
  UI <-->|"WebSocket · /parties/room/CODE"| Router
  Router --> Tutor & Room
  Key -.-> Tutor
  Tutor -->|Bearer key| ILMU
```

### Where data lives

| Data | Stored in | Lifetime |
|---|---|---|
| Profile, XP, streaks, spaced-repetition state, settings, saved ILMU notes (up to 200) | Browser `localStorage`, one versioned key `maustudy.save` | Until the player clears site data. No accounts, no server copy, no import, so XP can't be edited |
| Question bank and source-paper catalogue | `data/` (`data.js`, `bank-papers.js`, `sources.js`), shipped as static files | Changes only with a redeploy |
| Parti Kelas room: players, turn order, hidden fuse, answers, lives | Memory of that room's Durable Object | While anyone is connected. Never sent to browsers |
| ILMU API key | Worker secret `ILMU_API_KEY` (and `.env` for the local ingest tool) | Never in the repo or the browser |
| Past-paper PDFs, OCR cache, generated JSON | `papers/` on the maintainer's machine | Local only (gitignored) |

### Deploy

```mermaid
flowchart LR
  Push["git push main"] --> GH["GitHub"]
  GH --> CI["GitHub Actions<br/>syntax · matcher · room tests"]
  GH --> Site["Vercel<br/>redeploys the site"]
  Wr["server/ · npm run deploy"] --> Worker["Cloudflare<br/>Worker + Durable Object"]
  Sec["wrangler secret put<br/>ILMU_API_KEY"] --> Worker
```

The site and the Worker deploy separately. When a change touches both (e.g. a new room message), deploy the Worker first, then push the site.

## Question pipeline

Questions are built offline from SPM trial papers and their marking schemes, then shipped as a static bank. At play time ILMU is used only as the tutor.

```mermaid
flowchart TB
  subgraph Offline["Offline · build the bank (tools/)"]
    direction LR
    PDF["Trial paper<br/>+ marking scheme"] --> OCR["pdftoppm +<br/>Apple Vision OCR<br/>cached"]
    OCR --> Gen["ILMU ilmu-v3.1<br/>writes questions"]
    Gen --> Norm["Questions.normalise<br/>validate · difficulty"]
    Norm --> Out["papers/_out<br/>JSON"]
    Hand["Hand-written rows<br/>tools/bank"] --> Out
    Out --> BankJS["bank-papers.js"]
  end
  subgraph Play["In the game"]
    direction LR
    Load["data.js +<br/>bank-papers.js"] --> Pick["Picker<br/>no repeats"]
    Pick --> Round["Round"]
    Round --> Match["match.js<br/>BM/EN · typos · hints"]
    Round -->|missed| Explain["ILMU explain<br/>tutor notes"]
    Explain -->|follow-up| Ask["ILMU ask<br/>streamed chat"]
    Explain -->|saved notes| Sheet["ILMU sheet<br/>revision sheet"]
  end
  Offline ==>|ships with the site| Play
```

Without a tutor URL, or if the Worker can't be reached, the summary falls back to the bank's own explanations. `ilmu.js` can also fetch questions live from an ILMU proxy (`/retrieve`, `/generate`, set as `endpoint` in `window.ILMU_CONFIG`), but none is deployed, so the game serves the static bank through the same JSON shape. Open the game with `?ilmu=mock` to tag questions with placeholder papers and preview the source trail.

## Content

Definitions are written in our own words from the KSSM DSKP learning standards, not copied from textbooks or past papers. They still need checking by a subject teacher.
