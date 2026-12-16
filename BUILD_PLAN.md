# Build plan & resume notes: Fanout (system design course)

Static site, no build step, no backend. Intended for GitHub Pages from `main` (root), behind the shared hub sign-in.
Preview locally: `node tools/serve.mjs 5190` → http://localhost:5190/dev.html (dev.html = no sign-in gate, git-ignored).
Validate: `node tools/check.mjs` (lessons) and `node tools/checktests.mjs [m01 …]` (question banks).

## User requirements (2026-12-02)
- “Build the same [as the REST course] for system design, full length, better than the original” — the original being the external site designed-to-scale.vercel.app (40 lessons, Practice, Design Lab, Cheatsheets).
- Must have playgrounds, questions, and an **infinite design board with download**.
- Use **Designing Data-Intensive Applications** and **Alex Xu’s System Design Interview (Vol. 1 & 2)** as references. Syllabus follows DDIA’s arc and covers every Xu design problem; text is original, books are cited per module/lesson (`r` on modules, optional `ref` on lessons). Never copy text from the books.
- User chose “core first, then expand”: modules 01–03 complete now, others marked coming soon (`READY` in js/course.js).
- Same family features as Dunder/Joinery: Test yourself with 45 questions per lesson (20 m / 12 o / 10 t / 3 c).

## Architecture
- `index.html` (gate) / `dev.html` (no gate, local only), `css/style.css` (shared engine styles), `css/board.css` (board, simulators, test additions).
- `js/course.js`: 22 modules, 130 lessons, `READY` set (all 22 since 2026-12-03). `js/lessons/mXX.js`: lesson content (same schema as learn-sql/learn-rest-api; see their BUILD_PLAN). Optional node field `t2` = Design Board type used by “Open on board”.
- `js/app.js`: router (`#/<lesson>/<step>`, `#/playground/<tool>`, `#/board`, `#/cheatsheets/<mid|guide-*>`, `#/test/<lesson>`), lesson player, “Open on board” button, reading reference badge, coming-soon stubs.
- `js/scene.js`: SVG lesson diagrams (exports `ICONS`, reused by the board).
- `js/board.js` + `js/board-data.js`: Design Board. Data model per board: `{id, name, nodes[{id,type,x,y,w?,h?,label,sub,notes?,color?,props{qps,replicas,cap,hit}}], edges[{id,from,to,label,style:'sync'|'async'|'data',dir?,share?}], notes, view, challenge}`.
  - Storage: `fanout:boards` (index + current), `fanout:board:<id>`, `fanout:clip`.
  - `TYPES` (component catalogue: label, category, icon, shape, capacity/instance, flow behaviour, help). Flow behaviours: source (generates `qps`), split (LB/gateway divide evenly), cache (passes 1 − hit), pass (100% to each request edge unless `share`), sink/none. `data` edges carry no traffic.
  - `review()` rules and score; `helpers()` for challenge checks (`has, count, link, reach, rep, noOverload`).
  - Templates and challenges in board-data.js. **Every reference template must pass its own challenge with review ≥ 94** (verified 2026-12-02 in the browser; re-run after editing templates).
  - Export: PNG via SVG → canvas (2×/4×), SVG, JSON (`app: 'fanout-board'`), Mermaid. Import validates and sanitises JSON.
- `js/playground.js`: 8 simulators (estimator, lb, cache, ring, limiter, quorum, queue, tail). LB and queue sims are event-exact (consumers hand off at completion time, not at frame boundaries).
- `js/test.js`: Test yourself. Kinds: `['m', q, opts, ans, why]`, `['o', q, opts, ans, why, calc, tol?]` (estimate; calc is a JS arithmetic string shown prettified as “10⁸ ÷ 86,400 = 1,157”), `['t', q, model]`, `['c', title, brief, rubric[], model]` (design task with “Sketch it on the Design Board”). Options shuffled per question with a stable seed.
- `tools/checktests.mjs`: counts per lesson, answer ranges, duplicate options, and **recomputes every estimate**: calc must match the marked option within 25% (or `tol`), and no other option may also match. Values 90–100 are compared as 100 − x (availability nines).
- `js/guides.js`: board and simulator guides.

## Gotchas
- Lesson text is in single-quoted JS strings: use ’ instead of raw apostrophes. Code tabs are template strings: escape backticks and `${`.
- Git Bash heredocs collapse backslashes (`\b` became a backspace character once). Patch regex-containing JS with the Edit tool or a Python script file, never inline heredocs. Long inline Python with many quotes can also break the shell: write the script to the scratchpad and run it.
- Leaving `#/board` saves the current board and resets the “current board” pointer; when injecting boards in tests, navigate away first, then write localStorage, then open `#/board`.
- In lesson text, write UML multiplicities with ∗ (U+2217), not *: md() treats * as italics/bold markers (`**has 0..***` broke rendering).
- Lesson canvas is 1000×520; keep nodes inside (a quick node-overflow scan is in the 2026-12-02 session; text nodes ≤ x+w/2 ≤ 1000).

## Guided projects (Projects tab, added 2026-12-04)
User request (2026-12-04): guided full-length projects, unique (not 10-step lessons): 40, 50 or 60 steps each; start as if the learner knows nothing; explain theoretically and visually with proper diagrams and connection flows; each problem step links to lessons (learning hub first, outside links if the hub has none); the learner tries, then a hint, then the answer. User chose: inside Fanout; **8 HLD + 8 LLD** (all the listed options); checking “both” = auto-checked where possible plus self-check notes.
- Catalogue `js/projects/index.js` (`ready: true` once checked). Content `js/projects/<id>.js`, default export `{ min, ref, brief, met[], nodes{}, steps[] }`. Engine `js/projects.js` (route `#/projects[/<id>/<step>]`, progress in `fanout:proj:<id>`).
- Step: `{ ph (phase label), n, h, p[], tag?, table?, code?{title,src}, c?, learn?[], show/add/hide/o/f/fa/m, task? }` (`fa` appends flows). Flows `[from, to, kind, label, 'both'?]`; kinds good (sync) · acc2 (async/event/implements) · warn (hot path) · bad · dim (dependency/UML). Project scenes draw arrowheads; parallel flows between two nodes bow apart.
- Task: `{ k, q, learn[], hint, answer, sol? }` where `sol` holds diagram changes applied once solved or revealed (always for earlier steps). Kinds: `mcq {opts, ans, why?{i: reason}}` · `multi {opts, ans[]}` · `num {calc|ans, tol, unit}` · `order {items in the correct order}` · `board {board:{start:'blank'|'current', qps, checks:[[text, h => bool]]}}` (needs `sol`; checks run live on the Design Board and must pass on the reference) · `code {code:{starter, tests, solution}}` (Pyodide worker `js/pyworker.js`; no threads in the browser, so concurrency tests use recording locks) · `text` (self-check). Hint unlocks after one try (text: after writing ≥ 15 chars); answer after the hint and a second try (text/board: after the hint).
- Learning links: `['h', course, lessonId]` hub course (`js/hub.js`, regenerate with `node tools/hub-index.mjs` when other courses change) · `['f', lessonId]` Fanout · `['r', n]` resources.js entry (article + video) · `['x', title, https-url, source?]`. Shown hub → Fanout → resources → outside.
- Board helpers for checks: has, count, link, reach, rep, noOverload, named(re), linkN(reA, reB), async(a, b). Node `t2` sets the board type; `props` (e.g. replicas) are copied to the board.
- Validate: `node tools/checkprojects.mjs [ids] --py <dir>` (structure, 40–60 steps, links, answers, board checks on the reference, node bounds), then run every `<dir>/*.py`; walk in the browser: `(await import('/tools/walkprojects.js?'+Date.now())).walk('<id>')` (empty steps, overlapping nodes, JS errors). Code tasks: write solutions + tests in Python first, generate starters, verify starters fail and solutions pass, splice JSON-encoded objects into `__CODE_X__` markers (scratchpad `pl/gen.py` pattern).
- Status: [x] hld-url-shortener (56 steps, 30 tasks) · [x] lld-parking-lot (54 steps, 26 tasks, 7 Python tasks) · [x] hld-news-feed (55 steps, 32 tasks, 1 Python task) · [x] hld-chat (51 steps, 31 tasks, 1 Python task) · [x] hld-ride-hailing (54 steps, 31 tasks, 1 Python task) · [x] hld-ticket-booking (52 steps, 29 tasks, 1 Python task) · [x] hld-video-streaming (55 steps, 32 tasks, 1 Python task) · [x] hld-payments (50 steps, 29 tasks, 2 Python tasks) · [x] hld-search-autocomplete (50 steps, 30 tasks, 1 Python task) · [x] lld-elevator (53 steps, 28 tasks, 7 Python tasks) · [x] lld-splitwise (53 steps, 28 tasks, 7 Python tasks) · [x] lld-bookmyshow (50 steps, 27 tasks, 7 Python tasks) · [x] lld-library (52 steps, 28 tasks, 7 Python tasks) · [x] lld-rate-limiter-cache (55 steps, 31 tasks, 8 Python tasks) · [x] lld-chess (52 steps, 27 tasks, 7 Python tasks) · [x] lld-ride-sharing (52 steps, 28 tasks, 7 Python tasks)

## Status
- [x] Engine, branding (Fanout, `fanout:` keys), gate copied from learn-sql (shared hub login)
- [x] Design Board (infinite canvas, simulate, review, challenges, templates, export/import)
- [x] 8 simulators
- [x] Test yourself engine + checker
- [x] m01 Foundations (6 lessons, 270 questions)
- [x] m02 Scaling from Zero to Millions (6 lessons, 270 questions)
- [x] m03 Caching & CDNs (6 lessons, 270 questions)
- [x] m04 Data Models & Encoding (DDIA 2, 4)
- [x] m05 Storage Engines & Indexes (DDIA 3)
- [x] m06 Replication (DDIA 5)
- [x] m07 Partitioning (DDIA 6, SDI1 5)
- [x] m08 Transactions (DDIA 7)
- [x] m09 Distributed Systems & Consensus (DDIA 8–9, SDI1 7)
- [x] m10 APIs, Messaging & Real Time
- [x] m11 Batch & Stream (DDIA 10–12)
- [x] m12 Reliability Patterns
- [x] m13 Operations & Architecture
- [x] m14–m17 Interview designs (all SDI Vol. 1 & 2 problems; m17 money/data/scale done 2026-12-03)
- [x] m18 Designing AI Systems (2026-12-03: LLM serving, RAG, vector search, feature store, LLM gateway; 12 steps each, runnable Python)
- [ ] More simulators for later modules (replication lag, partitions/hot spots, Raft election, 2PC, LSM compaction, stream windows)
- [ ] (optional) More board templates/challenges for m17–m22 designs (payment, RAG, LLM serving…); every template must pass its own challenge with review 94–100 (KV store, crawler, video already exist as templates)
- [x] Published 2026-12-02: https://github.com/Pranav-Sri-Vasthav-Tenali-Gnana/learn-system-design → https://pranav-sri-vasthav-tenali-gnana.github.io/learn-system-design/ (Pages from main /). Hub card ‘sys’ now points here (replaced the external designed-to-scale link); update lessons/modules counts on the hub card as modules land.
- Note: `gh` CLI token on this machine is invalid; `git push` works via Git Credential Manager. The repo was created through the user’s Chrome (Claude in Chrome).

When adding a module: write `js/lessons/mXX.js` (≥10 steps per lesson), `js/tests/mXX.js` (45 per lesson), add the id to `READY`, run both checkers, step through every lesson in the browser, then update this file.

## Workflow notes for long content runs (2026-12-03)
- Lesson/test fragments were written per lesson in the session scratchpad and concatenated into `js/lessons/mXX.js` / `js/tests/mXX.js`; edit the module files directly now.
- Every lesson’s `code` block was extracted and executed with `python -I` (all run on Windows cp1252 consoles: keep print output ASCII). Template-literal gotcha: a Python f-string containing `${` must be written `\${` in the JS source.

## External resources (Read & watch)
`js/resources.js` holds 162 concepts (article + video each) from Jam with AI's “System Design for Engineers: All concepts in One Place” (credited on every card; URL stored without any tracking token). `LESSONS` maps concept → Fanout lesson ids; each lesson page shows a READ & WATCH card, and Cheatsheets → “Read & watch: 162 concepts” lists all 17 parts, the ⭐ essentials, follow-up questions and start-here videos. When adding lessons, extend `LESSONS` if a concept fits better.

## Low-Level Design modules (m19–m22) — planned 2026-12-02
All 28 lessons written and in READY (2026-12-03); course total 130 lessons / 22 modules, 5,850 questions.
- [x] m19 LLD Foundations (7, live 2026-12-03): lld-interview-framework, oop-principles, solid-principles, uml-modelling, creational-patterns, structural-patterns, behavioral-patterns
- [x] m20 Concurrency & Core Components (8, live 2026-12-03): concurrency-primitives, producer-consumer, lld-thread-pool, lld-lru-cache, lld-rate-limiter, lld-kv-store, lld-logger, lld-pubsub
- [x] m21 LLD Classics I (6, live 2026-12-03): lld-parking-lot, lld-elevator, lld-vending-machine, lld-library, lld-snake-ladder, lld-chess
- [x] m22 LLD Classics II (7, live 2026-12-03): lld-splitwise, lld-movie-booking, lld-atm, lld-ride-sharing, lld-shopping-cart, lld-file-system, lld-notification-lld

Conventions for LLD lessons:
- Same schema and depth as other lessons (≥ 10 steps, 45 questions: 20 m / 12 o / 10 t / 3 c, checker rules unchanged).
- Step tags: REQUIREMENTS · ENTITIES · RELATIONSHIPS · CLASS DIAGRAM · SEQUENCE · PATTERN · CONCURRENCY · CODE · EXTENSIONS · RECAP (foundation lessons may use CONCEPT/PROBLEM/SOLUTION/TRADE-OFF).
- Diagram nodes = classes/interfaces: use `k: 'doc'` (or plain boxes) with `l` = class name, `sub` = key fields/methods (`«interface»` prefix for interfaces); flows show relationships (labels: 'has 1..*', 'implements', 'extends', 'uses', 'creates') and, in SEQUENCE steps, numbered calls.
- Code: Python 3.11 with type hints, dataclasses, ABCs and enums; complete and runnable (≈ 60–150 lines in the lesson `code` block) with a small `if __name__ == "__main__":` demo; thread-safe where the lesson involves concurrency (threading.Lock/Condition, concurrent.futures). Mention the Java equivalent in prose where it differs (interfaces, synchronized, ConcurrentHashMap).
- 'o' questions for LLD: complexity counts, state counts, lock/thread sizing, change-making/fare/split arithmetic, capacity of pools and caches.
- Patterns are explained once in m19 and referenced afterwards; Dunder (Python course) Module 09 covers all 23 GoF patterns, so link to it rather than repeat Python-idiom detail.
- Add every lesson to `js/resources.js` LESSONS where an existing concept fits (e.g. #6 monolith vs microservices, #22, #37 locks, #53 scheduler); optionally add new curated LLD links in a separate list.
- DONE 2026-12-03: `k: 'class'` node kind in scene.js (fields `l`, `sub` = «stereotype» when it starts with «, `fs` = fields[], `ms` = methods[]; height is computed) and a `class` board type (category Code; `fields`/`methods` newline strings, editable in the inspector, kept by JSON import; Open on board converts lesson class nodes).
- Lesson text supports `[label](https://…)` links (md() in app.js) — used for Dunder Module 09 links (`https://pranav-sri-vasthav-tenali-gnana.github.io/learn-python/#/dp-<pattern>/1`).

## Class recordings (LogicMojo, added 2026-12-16)
User request: link every class recording from their Drive folder “LogicMojo-SD” next to the matching topics. `js/recordings.js` holds the 23 classes (recording, notes, diagram, folder; Drive file ids) and maps each to 1–6 Fanout lessons; lessons show a CLASS RECORDINGS card above READ & WATCH, and Cheatsheets → “Class recordings (LogicMojo)” lists them all. The links only open for the Drive owner (files are not shared publicly).
