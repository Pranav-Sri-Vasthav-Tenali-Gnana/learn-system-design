# Fanout: learn system design, one bottleneck at a time

An interactive system design course built on the ideas in *Designing Data-Intensive Applications* (Kleppmann) and *System Design Interview* Vol. 1 & 2 (Xu): animated lessons, simulators, an infinite design board that understands your diagrams, and a large bank of practice questions. All text, diagrams and questions are original; each lesson names the book chapters to read next.

## What's inside
- **130 lessons in 22 modules** (01–16 written, the rest marked *coming soon*): Foundations · Scaling · Caching & CDNs · Data models & encoding · Storage engines · Replication · Partitioning · Transactions · Distributed systems & consensus · Messaging · Batch & stream · Reliability · Operations · every SDI Vol. 1 & 2 design problem · AI systems (LLM serving, RAG, vector search, feature stores, LLM gateways) · Low-level design: OOP, SOLID, UML, design patterns, concurrency components and machine-coding classics (parking lot, elevator, Splitwise, BookMyShow…) with runnable code.
- Each lesson is an animated step-by-step story (10+ steps: setup → problem → solution → theory → trade-off → case → recap) with live metrics, “what changed”, a recap table, a “Build it” code tab and a quiz. **⧉ Open on board** copies the lesson’s diagram into the Design Board.
- **Design Board**: an infinite canvas with ~35 system components, connectors, zones, sticky notes, undo/redo, copy/paste, alignment, minimap and multiple boards saved in the browser. It also *understands* the design:
  - **Simulate traffic**: requests/s flow from client nodes through load balancers (split), caches/CDNs (only misses continue) and services, showing load and utilisation on every component.
  - **Review**: scores the design and flags overloaded components, single points of failure, clients talking to databases, queues without consumers, missing caches and monitoring.
  - **Challenges**: design briefs (scale to 1M users, URL shortener, rate limiter, news feed, chat, notifications, RAG) whose requirements tick themselves as you build; compare with reference designs.
  - **Export**: PNG (2× / 4×), SVG, re-importable JSON, and Mermaid. **Import** JSON.
- **Simulators**: back-of-envelope estimator, load-balancer algorithms, cache eviction (LRU/LFU/FIFO/random with scans and popularity shifts), consistent-hashing ring, rate limiters, quorum replication, queue backpressure, tail latency and hedging.
- **Test yourself**: 45 questions per lesson (20 multiple choice, 12 back-of-envelope estimates whose arithmetic is shown and machine-checked, 10 theory with model answers, 3 design tasks with rubrics that open on the Design Board). 810 questions so far.
- **Cheatsheets** generated from the lessons, plus guides for the board and simulators.

## Run locally
```
node tools/serve.mjs 5190     # then open http://localhost:5190
node tools/check.mjs          # validate lesson data
node tools/checktests.mjs     # validate question banks and recompute every estimate
```
The site is behind the shared Learning Hub sign-in (`js/gate.js`). For local development, `dev.html` (git-ignored) loads the app without the gate.

Sister projects: learn-rest-api (Endpoint), learn-sql (Joinery), learn-python (Dunder).
