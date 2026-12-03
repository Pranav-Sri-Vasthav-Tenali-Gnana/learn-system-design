// Syllabus: tracks (g), modules and lesson outlines. Lesson content lives in js/lessons/<id>.js,
// question banks in js/tests/<id>.js. `r` = further reading (chapter references only; all text is original).
// DDIA = Designing Data-Intensive Applications (Kleppmann). SDI1 / SDI2 = System Design Interview Vol. 1 / Vol. 2 (Alex Xu).
export const MODULES = [
  { g: 'Foundations', id: 'm01', t: 'Foundations of System Design', c: '#fbbf24', lv: 'Beginner', r: 'DDIA ch.1 · SDI1 ch.2–3', d: 'What a system is made of, how to measure it, how to estimate it, and how to run a design interview.', ls: [
    ['request-journey', 'How a Request Travels', 'DNS, TCP and TLS, the load balancer, the app and the database: where the milliseconds go.'],
    ['reliability-scalability', 'Reliable, Scalable, Maintainable', 'Faults vs failures, describing load, and why operability is a design goal.'],
    ['latency-percentiles', 'Latency, Throughput & Percentiles', 'p50/p99, tail latency amplification, Little’s law and queueing.'],
    ['napkin-math', 'Back-of-the-Envelope Estimation', 'Powers of two, latency numbers, QPS, storage and bandwidth in minutes.'],
    ['availability-slos', 'Availability, SLIs, SLOs & SLAs', 'Nines, error budgets, serial vs parallel availability.'],
    ['interview-framework', 'The System Design Interview Framework', 'Scope, estimate, high-level design, deep dive, wrap up: a 45-minute plan.'] ] },
  { g: 'Foundations', id: 'm02', t: 'Scaling from Zero to Millions', c: '#2dd4bf', lv: 'Beginner', r: 'SDI1 ch.1', d: 'Grow one server into a multi-tier, multi-data-centre system, one bottleneck at a time.', ls: [
    ['single-server', 'One Server, Then Split the Tiers', 'Everything on one box, then web tier and data tier apart.'],
    ['vertical-horizontal', 'Vertical vs Horizontal Scaling', 'Bigger box or more boxes: limits, cost curves and failure domains.'],
    ['load-balancing', 'Load Balancers', 'L4 vs L7, health checks, TLS termination and the LB as a single point of failure.'],
    ['lb-algorithms', 'Load-Balancing Algorithms', 'Round robin, least connections, weighted, hashing and power of two choices.'],
    ['stateless-tier', 'Stateless Web Tier & Sessions', 'Sticky sessions vs shared session stores vs tokens.'],
    ['autoscaling-multi-dc', 'Autoscaling & Multiple Data Centres', 'Scaling policies, warm-up, geo-routing and data-centre failover.'] ] },
  { g: 'Foundations', id: 'm03', t: 'Caching & CDNs', c: '#60a5fa', lv: 'Intermediate', r: 'SDI1 ch.1 · DDIA ch.3, 11', d: 'Make reads cheap: cache layers, patterns, eviction, invalidation, stampedes and CDNs.', ls: [
    ['caching-basics', 'Why Caching Works', 'Locality, hit ratio, effective latency and where caches live.'],
    ['cache-patterns', 'Cache-Aside, Read/Write-Through & Write-Back', 'Who loads, who writes, and what happens on failure.'],
    ['eviction-policies', 'Eviction: LRU, LFU, FIFO & TTL', 'Choosing what to throw away, and the cost of getting it wrong.'],
    ['cache-invalidation', 'Cache Invalidation & Consistency', 'TTL, delete-on-write, versioned keys, CDC-driven invalidation and races.'],
    ['cache-stampede', 'Stampedes, Hot Keys & Penetration', 'Request coalescing, jittered TTLs, early refresh and negative caching.'],
    ['cdn', 'Content Delivery Networks', 'Edge caching, push vs pull, cache keys, invalidation and dynamic acceleration.'] ] },

  { g: 'Data Foundations', id: 'm04', t: 'Data Models & Encoding', c: '#f472b6', lv: 'Intermediate', r: 'DDIA ch.2, 4', d: 'Relational, document and graph models, and how data is encoded and evolved over time.', ls: [
    ['data-models', 'Relational, Document & Graph Models', 'Joins vs locality, schema-on-read vs schema-on-write, many-to-many.'],
    ['access-patterns', 'Modelling for Access Patterns', 'Start from the queries: denormalisation, wide rows and key design.'],
    ['encoding-formats', 'Encoding: JSON, Protobuf, Avro', 'Text vs binary, schemas, size and speed.'],
    ['schema-evolution', 'Schema Evolution & Compatibility', 'Forward and backward compatibility in rolling upgrades.'],
    ['dataflow-modes', 'Dataflow: Databases, Services, Messages', 'How encoded data moves between processes and lives on.'] ] },
  { g: 'Data Foundations', id: 'm05', t: 'Storage Engines & Indexes', c: '#a78bfa', lv: 'Intermediate', r: 'DDIA ch.3', d: 'What happens under a database: logs, hash indexes, LSM-trees, B-trees, columns and search.', ls: [
    ['log-hash-index', 'Append-Only Logs & Hash Indexes', 'The simplest database, compaction and segment merging.'],
    ['lsm-trees', 'SSTables & LSM-Trees', 'Memtables, flushes, compaction strategies and Bloom filters.'],
    ['b-trees', 'B-Trees', 'Pages, fan-out, the write-ahead log and crash safety.'],
    ['lsm-vs-btree', 'LSM vs B-Tree: Amplification Trade-offs', 'Write, read and space amplification, and choosing an engine.'],
    ['oltp-olap', 'OLTP vs OLAP & Column Stores', 'Warehouses, star schemas, columnar compression and vectorised scans.'],
    ['inverted-index', 'Search & Inverted Indexes', 'Tokenising, postings lists, ranking and full-text at scale.'] ] },

  { g: 'Distributed Data', id: 'm06', t: 'Replication', c: '#4ade80', lv: 'Advanced', r: 'DDIA ch.5', d: 'Keeping copies of data on several machines: leaders, followers, lag, quorums and conflicts.', ls: [
    ['leader-follower', 'Leader–Follower Replication', 'Sync vs async, adding followers, failover and its dangers.'],
    ['replication-lag', 'Replication Lag Anomalies', 'Read-your-writes, monotonic reads and consistent prefix reads.'],
    ['multi-leader', 'Multi-Leader Replication', 'Multi-region writes, offline clients and conflict handling.'],
    ['leaderless-quorums', 'Leaderless Replication & Quorums', 'N, R, W, sloppy quorums, hinted handoff and read repair.'],
    ['conflict-resolution', 'Conflict Resolution', 'Last-write-wins, version vectors and CRDTs.'] ] },
  { g: 'Distributed Data', id: 'm07', t: 'Partitioning & Sharding', c: '#fb923c', lv: 'Advanced', r: 'DDIA ch.6 · SDI1 ch.5', d: 'Splitting data across machines without creating hot spots.', ls: [
    ['partitioning-strategies', 'Key-Range vs Hash Partitioning', 'Range scans vs even spread, and skew.'],
    ['consistent-hashing', 'Consistent Hashing', 'The ring, virtual nodes and how few keys move.'],
    ['partitioned-indexes', 'Secondary Indexes Across Partitions', 'Local (scatter-gather) vs global (term-partitioned) indexes.'],
    ['rebalancing-hotspots', 'Rebalancing & Hot Spots', 'Fixed partitions, dynamic splitting and celebrity keys.'],
    ['request-routing', 'Request Routing', 'Smart clients, routing tiers and coordination services.'] ] },
  { g: 'Distributed Data', id: 'm08', t: 'Transactions', c: '#f87171', lv: 'Advanced', r: 'DDIA ch.7', d: 'What ACID really promises, and the race conditions each isolation level allows.', ls: [
    ['acid', 'ACID, Precisely', 'Atomicity, consistency, isolation and durability without the marketing.'],
    ['weak-isolation', 'Read Committed & Snapshot Isolation', 'Dirty reads and writes, MVCC and read skew.'],
    ['lost-updates-write-skew', 'Lost Updates, Write Skew & Phantoms', 'Atomic operations, explicit locks, compare-and-set and materialising conflicts.'],
    ['serializability', 'Serializability', 'Serial execution, two-phase locking and serializable snapshot isolation.'] ] },
  { g: 'Distributed Data', id: 'm09', t: 'Distributed Systems & Consensus', c: '#38bdf8', lv: 'Advanced', r: 'DDIA ch.8–9 · SDI1 ch.7', d: 'Partial failure, unreliable clocks, linearizability, CAP and how nodes agree.', ls: [
    ['partial-failure', 'Faults, Networks & Partial Failure', 'Timeouts, unbounded delays and detecting dead nodes.'],
    ['clocks-ordering', 'Clocks, Ordering & Fencing', 'Time-of-day vs monotonic clocks, Lamport timestamps and fencing tokens.'],
    ['linearizability-cap', 'Linearizability & CAP / PACELC', 'The strongest single-object guarantee and what it costs.'],
    ['consistency-models', 'Consistency Models', 'Linearizable, sequential, causal and eventual, side by side.'],
    ['consensus-raft', 'Consensus & Raft', 'Leader election, log replication, terms and quorums.'],
    ['distributed-transactions', 'Distributed Transactions & 2PC', 'Two-phase commit, coordinator failure and alternatives.'],
    ['unique-ids', 'Unique ID Generation', 'UUIDs, ticket servers, Snowflake IDs and ordering.'] ] },

  { g: 'Communication & Processing', id: 'm10', t: 'APIs, Messaging & Real Time', c: '#e879f9', lv: 'Intermediate', r: 'DDIA ch.4, 11 · SDI2 ch.4', d: 'How services talk: APIs, queues, logs, delivery guarantees and push to clients.', ls: [
    ['api-styles', 'REST, gRPC & GraphQL', 'Request/response styles and when to use each.'],
    ['realtime-push', 'Polling, Long Polling, SSE & WebSockets', 'Pushing updates to clients and holding millions of connections.'],
    ['message-queues', 'Message Queues', 'Decoupling, buffering, competing consumers and dead-letter queues.'],
    ['log-based-brokers', 'Pub/Sub & Log-Based Brokers', 'Kafka-style partitions, offsets, consumer groups and retention.'],
    ['delivery-semantics', 'Delivery Semantics & Idempotency', 'At-most-once, at-least-once and effectively-once.'],
    ['backpressure', 'Backpressure & Load Shedding', 'What to do when producers outrun consumers.'] ] },
  { g: 'Communication & Processing', id: 'm11', t: 'Batch & Stream Processing', c: '#facc15', lv: 'Advanced', r: 'DDIA ch.10–12', d: 'Derived data: batch jobs, stream processors, change data capture and event sourcing.', ls: [
    ['batch-mapreduce', 'Batch Processing & MapReduce', 'Unix philosophy at scale, map, shuffle, reduce and joins.'],
    ['dataflow-engines', 'Dataflow Engines', 'Spark-style DAGs, materialisation and fault tolerance.'],
    ['stream-processing', 'Stream Processing', 'Event time vs processing time, windows and watermarks.'],
    ['cdc-event-sourcing', 'Change Data Capture & Event Sourcing', 'The log as the source of truth.'],
    ['stream-joins-state', 'Stream Joins & State', 'Stream–stream, stream–table and exactly-once state.'],
    ['lambda-kappa', 'Lambda vs Kappa Architectures', 'Unifying batch and streaming, and unbundling the database.'] ] },

  { g: 'Production Systems', id: 'm12', t: 'Reliability Patterns', c: '#34d399', lv: 'Intermediate', r: 'SDI1 ch.4 · DDIA ch.8', d: 'Surviving failure: timeouts, retries, breakers, rate limits, redundancy and degradation.', ls: [
    ['timeouts-retries', 'Timeouts, Retries & Backoff', 'Exponential backoff, jitter, retry budgets and retry storms.'],
    ['circuit-breakers', 'Circuit Breakers & Bulkheads', 'Failing fast and isolating blast radius.'],
    ['rate-limiting', 'Rate-Limiting Algorithms', 'Token bucket, leaky bucket, fixed and sliding windows.'],
    ['redundancy-failover', 'Redundancy, Failover & DR', 'Active-passive vs active-active, RPO and RTO.'],
    ['graceful-degradation', 'Graceful Degradation', 'Feature flags, fallbacks and brownouts.'] ] },
  { g: 'Production Systems', id: 'm13', t: 'Operations & Architecture', c: '#94a3b8', lv: 'Intermediate', r: 'SDI2 ch.5 · DDIA ch.12', d: 'Running it: observability, deployments, microservices, sagas, multi-region and security.', ls: [
    ['observability', 'Logs, Metrics & Traces', 'RED/USE, cardinality, sampling and alerting on SLOs.'],
    ['deployments', 'Deployments: Blue-Green, Canary, Flags', 'Shipping safely and rolling back fast.'],
    ['microservices', 'Monolith vs Microservices', 'Boundaries, data ownership and service discovery.'],
    ['sagas-outbox', 'Sagas & the Outbox Pattern', 'Multi-service workflows without distributed transactions.'],
    ['multi-region', 'Multi-Region Architecture', 'Latency, data residency, active-active and failover.'],
    ['security-at-scale', 'Security at Scale', 'AuthN/AuthZ, encryption, secrets and abuse protection.'] ] },

  { g: 'Design Interviews', id: 'm14', t: 'Classic Designs I', c: '#fb7185', lv: 'Interview', r: 'SDI1 ch.4–9', d: 'Building blocks interviewers love: limiters, stores, IDs, short links and crawlers.', ls: [
    ['design-rate-limiter', 'Design a Rate Limiter', 'Distributed counters, Redis, rules and headers.'],
    ['design-kv-store', 'Design a Key-Value Store', 'Partitioning, replication, quorums, failure detection and repair.'],
    ['design-unique-id', 'Design a Unique ID Generator', 'Snowflake layout, clock skew and throughput.'],
    ['design-url-shortener', 'Design a URL Shortener', 'Base62, hash vs counter, redirects and analytics.'],
    ['design-web-crawler', 'Design a Web Crawler', 'Frontier, politeness, dedup and traps.'] ] },
  { g: 'Design Interviews', id: 'm15', t: 'Classic Designs II', c: '#c084fc', lv: 'Interview', r: 'SDI1 ch.10–15', d: 'User-facing systems: notifications, feeds, chat, autocomplete, video and file sync.', ls: [
    ['design-notifications', 'Design a Notification System', 'Push, SMS and email, queues, retries and preferences.'],
    ['design-news-feed', 'Design a News Feed', 'Fan-out on write vs read, ranking and celebrities.'],
    ['design-chat', 'Design a Chat System', 'WebSockets, presence, message ordering and storage.'],
    ['design-autocomplete', 'Design Search Autocomplete', 'Tries, top-k caching and data pipelines.'],
    ['design-video-platform', 'Design a Video Platform', 'Upload, transcoding DAGs, adaptive streaming and CDN cost.'],
    ['design-file-sync', 'Design Cloud File Sync', 'Block storage, delta sync, metadata and conflicts.'] ] },
  { g: 'Design Interviews', id: 'm16', t: 'Location & Infrastructure Designs', c: '#22d3ee', lv: 'Interview', r: 'SDI2 ch.1–5', d: 'Geospatial services and the infrastructure behind other systems.', ls: [
    ['design-proximity', 'Design a Proximity Service', 'Geohash, quadtrees and S2 for nearby search.'],
    ['design-nearby-friends', 'Design Nearby Friends', 'Location updates, pub/sub fan-out and WebSocket servers.'],
    ['design-maps', 'Design a Maps Service', 'Tiles, routing graphs and ETA.'],
    ['design-message-queue', 'Design a Distributed Message Queue', 'Partitions, replication, ISR and delivery guarantees.'],
    ['design-metrics', 'Design a Metrics & Alerting System', 'Time-series storage, downsampling and alert evaluation.'] ] },
  { g: 'Design Interviews', id: 'm17', t: 'Money, Data & Scale Designs', c: '#fde047', lv: 'Interview', r: 'SDI2 ch.6–13', d: 'Systems where correctness and scale both matter.', ls: [
    ['design-ad-click', 'Design Ad Click Aggregation', 'Streaming aggregation, windows and reconciliation.'],
    ['design-hotel-booking', 'Design a Hotel Reservation System', 'Inventory, double booking and idempotency.'],
    ['design-email', 'Design a Distributed Email Service', 'SMTP, storage, search and spam.'],
    ['design-object-storage', 'Design S3-like Object Storage', 'Metadata vs data, erasure coding and durability.'],
    ['design-leaderboard', 'Design a Real-Time Leaderboard', 'Sorted sets, sharding scores and ties.'],
    ['design-payment', 'Design a Payment System', 'Ledgers, PSPs, reconciliation and exactly-once money.'],
    ['design-wallet', 'Design a Digital Wallet', 'Balance transfers, event sourcing and auditability.'],
    ['design-stock-exchange', 'Design a Stock Exchange', 'Order books, matching engines and low latency.'] ] },

  { g: 'AI Systems', id: 'm18', t: 'Designing AI Systems', c: '#818cf8', lv: 'Advanced', r: 'DDIA principles applied to ML/LLM systems', d: 'The same principles applied to LLM serving, RAG, vector search and ML pipelines.', ls: [
    ['design-llm-serving', 'Design LLM Inference Serving', 'Batching, KV cache, GPU memory, streaming and autoscaling.'],
    ['design-rag', 'Design RAG at Scale', 'Ingestion, chunking, retrieval, reranking and freshness.'],
    ['design-vector-search', 'Design Vector Search', 'ANN indexes (HNSW, IVF), sharding, filters and recall.'],
    ['design-feature-store', 'Design a Feature Store & ML Pipeline', 'Online/offline consistency, training-serving skew.'],
    ['design-llm-gateway', 'Design an LLM Gateway', 'Routing, semantic caching, rate limits, cost and fallbacks.'] ] },

  { g: 'Low-Level Design', id: 'm19', t: 'LLD Foundations', c: '#f97316', lv: 'Intermediate', r: 'GoF “Design Patterns” · Martin “Clean Architecture” (SOLID) · Fowler “UML Distilled”', d: 'Object modelling, SOLID, UML and the design patterns that LLD rounds test.', ls: [
    ['lld-interview-framework', 'The LLD Interview Framework', 'Requirements → entities → relationships → interfaces → code → extensions.'],
    ['oop-principles', 'OOP Principles & Composition', 'Encapsulation, abstraction, polymorphism, composition over inheritance.'],
    ['solid-principles', 'SOLID in Practice', 'Each principle with a violation, a refactor and when to bend it.'],
    ['uml-modelling', 'UML: Class & Sequence Diagrams', 'Associations, aggregation, composition, multiplicity and message flows.'],
    ['creational-patterns', 'Creational Patterns', 'Factory, abstract factory, builder, singleton, prototype.'],
    ['structural-patterns', 'Structural Patterns', 'Adapter, decorator, facade, proxy, composite, bridge, flyweight.'],
    ['behavioral-patterns', 'Behavioural Patterns', 'Strategy, observer, state, command, chain of responsibility, template, iterator, visitor.'] ] },
  { g: 'Low-Level Design', id: 'm20', t: 'Concurrency & Core Components', c: '#fb923c', lv: 'Advanced', r: 'Goetz “Java Concurrency in Practice” · DDIA ch.7 (concurrency) · Python threading/asyncio docs', d: 'Thread-safe building blocks and the machine-coding classics built from them.', ls: [
    ['concurrency-primitives', 'Concurrency Primitives', 'Threads, locks, semaphores, conditions, atomics, deadlock and livelock.'],
    ['producer-consumer', 'Producer–Consumer & Blocking Queues', 'Bounded buffers, condition variables and backpressure in code.'],
    ['lld-thread-pool', 'Design a Thread Pool & Task Scheduler', 'Worker pools, futures, delayed and periodic tasks.'],
    ['lld-lru-cache', 'Design a Thread-Safe LRU/LFU Cache', 'Hash map + linked list, eviction strategies, lock striping.'],
    ['lld-rate-limiter', 'Design a Rate Limiter Library', 'Pluggable algorithms behind one interface, thread-safe buckets.'],
    ['lld-kv-store', 'Design an In-Memory KV Store with TTL', 'Expiry, transactions, snapshots and persistence.'],
    ['lld-logger', 'Design a Logging Framework', 'Levels, appenders, formatters, async logging, chain of responsibility.'],
    ['lld-pubsub', 'Design an In-Memory Pub/Sub', 'Topics, subscribers, offsets, delivery and back-pressure.'] ] },
  { g: 'Low-Level Design', id: 'm21', t: 'LLD Classics I', c: '#fdba74', lv: 'Interview', r: 'Common machine-coding rounds · GoF patterns applied', d: 'The object-oriented designs interviewers ask most, with full runnable code.', ls: [
    ['lld-parking-lot', 'Design a Parking Lot', 'Spots, vehicles, tickets, pricing strategies and concurrency at entry gates.'],
    ['lld-elevator', 'Design an Elevator System', 'State machines, scheduling algorithms and multiple cars.'],
    ['lld-vending-machine', 'Design a Vending Machine', 'State pattern, inventory, payments and change-making.'],
    ['lld-library', 'Design a Library Management System', 'Catalogue, members, loans, reservations and fines.'],
    ['lld-snake-ladder', 'Design Snake & Ladder / Tic-Tac-Toe', 'Game loop, board model, players and extensible rules.'],
    ['lld-chess', 'Design a Chess Game', 'Pieces, move validation, polymorphism and game state.'] ] },
  { g: 'Low-Level Design', id: 'm22', t: 'LLD Classics II', c: '#fed7aa', lv: 'Interview', r: 'Common machine-coding rounds · patterns + concurrency combined', d: 'Larger domain models: money, bookings, matching and workflows.', ls: [
    ['lld-splitwise', 'Design Splitwise', 'Expenses, split strategies, balances and debt simplification.'],
    ['lld-movie-booking', 'Design BookMyShow (Movie Booking)', 'Shows, seat locking, concurrency and payments.'],
    ['lld-atm', 'Design an ATM', 'State machine, cash dispensing chain, transactions and failures.'],
    ['lld-ride-sharing', 'Design a Ride-Sharing App (LLD)', 'Riders, drivers, matching strategies, trip lifecycle and pricing.'],
    ['lld-shopping-cart', 'Design an Online Shopping Cart', 'Catalogue, cart, discounts (decorator/strategy), orders and checkout.'],
    ['lld-file-system', 'Design an In-Memory File System', 'Composite tree, paths, permissions and search.'],
    ['lld-notification-lld', 'Design a Notification Service (LLD)', 'Channels, templates, observer/strategy, retries and preferences.'] ] },
];

// Modules whose lessons and question banks are written. Others show as "coming soon".
export const READY = new Set(['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10', 'm11', 'm12', 'm13', 'm14', 'm15', 'm16', 'm17', 'm18', 'm19', 'm20', 'm21', 'm22']);

export const LESSONS = [];
MODULES.forEach((m, mi) => m.ls.forEach(([id, t, sub], li) => LESSONS.push({ id, t, sub, m, mi, li })));
export const byId = Object.fromEntries(LESSONS.map(l => [l.id, l]));
export const files = m => m.f || [m.id];
