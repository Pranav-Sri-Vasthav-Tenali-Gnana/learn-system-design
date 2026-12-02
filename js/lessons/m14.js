// Module 14 · Classic Designs I (SDI1 ch.3 framework, ch.4–9). Original walkthroughs; books cited as further reading.
export default {
'design-rate-limiter': {
  min: 20, ref: 'SDI1 ch.4 (Design a Rate Limiter) · SDI1 ch.3 (4-step framework)',
  learn: ['Clarify requirements for a distributed rate limiter', 'Place the limiter: client, server middleware or gateway', 'Store counters in Redis with atomic operations', 'Handle race conditions and synchronisation across limiter nodes', 'Design rules, headers, monitoring and multi-region behaviour'],
  met: ['Decision', 'Choice', 'Why'],
  nodes: {
    cl: { k: 'user', x: 100, y: 260, n: 3, l: 'Clients' },
    rl: { x: 360, y: 260, l: 'Rate limiter middleware', i: 'filter', sub: 'in API gateway', w: 210, t2: 'gateway' },
    redis: { x: 360, y: 450, l: 'Redis cluster', i: 'bolt', sub: 'counters / buckets', w: 190, t2: 'cache' },
    rules: { k: 'doc', x: 360, y: 80, l: 'Rules (YAML)', i: 'doc', sub: 'cached in workers', w: 170, t2: 'obj' },
    api: { x: 680, y: 260, l: 'API servers', i: 'server', w: 160, t2: 'service' },
    q: { x: 680, y: 450, l: 'Queue (optional)', i: 'layers', sub: 'deferred requests', w: 170, t2: 'queue' },
    mon: { x: 920, y: 260, l: 'Monitoring', i: 'chart', sub: 'drops, 429s', w: 150, t2: 'monitor' },
    note: { k: 'text', x: 680, y: 90, w: 360, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: clarify the requirements',
      p: ['Xu’s framework: (1) understand the problem and scope, (2) propose a high-level design and get buy-in, (3) deep dive, (4) wrap up. Start by asking: client-side or server-side limiter? What do we throttle by (IP, user id, API key)? What scale (startup or millions of users)? Distributed environment? Separate service or in application code? Should users be told they are throttled?', 'Agreed requirements: server-side, accurate limiting with flexible rules (per IP, per user, per endpoint); low latency (must not slow requests); low memory; **distributed** across many servers; clear exceptions (429) to users; **fault tolerant**: if the limiter fails, the system keeps working.'],
      c: ['key', 'Requirements: server-side, flexible rules, low latency/memory, distributed, informative 429s, fails open.'],
      show: ['cl', 'api', 'note'], o: { note: { t: 'Who? (IP/user/key) · how many? · distributed? · fail open? · notify users?' } }, f: [['cl', 'api', 'acc2', 'requests']], m: ['scope', 'server-side, distributed', 'agreed with interviewer'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope numbers',
      p: ['Suppose 10 million daily active users and 100,000 requests per second at peak across the API fleet. The limiter runs on every request, so it must add **under a millisecond or two**. With token buckets keyed by user (two numbers, ~50 bytes with key overhead) for 10 million users: about 500 MB, which fits comfortably in a Redis cluster with replication.', 'Redis can do on the order of 100,000+ simple operations per second per node; at 100,000 checks per second, a few shards give headroom.'],
      c: ['tip', 'Per-request overhead must be tiny; state per key is small; a sharded Redis cluster fits easily.'],
      table: [['Quantity', 'Estimate'], ['Peak checks', '100,000/s'], ['Keys', '10 M users'], ['State per key', '~50 B → ~500 MB'], ['Added latency budget', '< 1–2 ms']],
      o: { note: { t: '10 M keys × 50 B ≈ 500 MB · 100k ops/s → a few Redis shards' } }, m: ['sizing', '~500 MB, 100k ops/s', 'fits in-memory store'] },
    { tag: 'STEP 2', n: 'Where', h: 'Step 2: where should the limiter live?',
      p: ['**Client-side** limiting is unreliable: clients can be modified or malicious. **Server-side** options: inside each API service, or as **middleware in an API gateway** in front of the services. If you already have a gateway (it handles auth, TLS, routing), adding rate limiting there is natural and consistent for all services; a managed gateway may provide it. Writing it yourself gives full control of the algorithm.', 'Decision here: middleware in the gateway layer, sharing state in Redis.'],
      c: ['key', 'Limit on the server side, typically as gateway middleware, with shared state.'],
      add: ['rl'], o: { rl: { s: 'good' }, note: { t: 'Client-side: untrusted · gateway middleware: central, consistent' } }, f: [['cl', 'rl', 'acc2', 'requests'], ['rl', 'api', 'good', 'allowed']], m: ['placement', 'gateway middleware', 'central + consistent'] },
    { tag: 'STEP 2', n: 'High level', h: 'High-level design',
      p: ['Counters must be shared by all gateway instances, so store them in a fast in-memory store: **Redis**, with `INCR` (increment) and `EXPIRE` (time to live) for windows, or a Lua script for token buckets. Flow: request arrives → middleware builds the key (e.g. `rl:user:42:/v1/messages`) → fetches the rule → checks and updates the counter in Redis → allow (forward to API servers) or reject with **429**.', 'Rules are configured in files (e.g. YAML: domain, key descriptor, limit per unit), stored on disk and cached by workers, reloaded periodically.'],
      c: ['key', 'Gateway middleware + Redis counters + cached rules → forward or 429.'],
      add: ['redis', 'rules'], o: { note: { t: 'key = rl:{user}:{endpoint} · rule: 5 messages/min · INCR + EXPIRE or Lua token bucket' } }, f: [['rl', 'redis', 'acc2', 'check+update'], ['rules', 'rl', 'dim', 'cached rules'], ['rl', 'api', 'good', 'allowed'], ['rl', 'cl', 'bad', '429']], m: ['state store', 'Redis', 'fast, TTL, atomic ops'] },
    { tag: 'STEP 3', n: 'Algorithm', h: 'Deep dive: choosing the algorithm',
      p: ['From Module 12: token bucket (burst-friendly, 2 numbers per key, most common), leaky bucket (smooth outflow), fixed window (simple, 2× at edges), sliding log (exact, memory-heavy), sliding window counter (approximate, 2 counters). For a general API: **token bucket** per key with per-endpoint capacity and refill rate; for “N per rolling minute” semantics like login attempts: **sliding window counter**.', 'Say why, and what you give up.'],
      c: ['tip', 'Token bucket by default; sliding window counter where rolling-window semantics matter.'],
      table: [['Use', 'Algorithm'], ['General API quotas', 'Token bucket'], ['Login attempts', 'Sliding window counter'], ['Downstream needs steady rate', 'Leaky bucket'], ['Very simple internal limit', 'Fixed window']],
      o: { note: { t: 'See Playground → Rate limiter for behaviour under bursts' } } },
    { tag: 'STEP 3', n: 'Race conditions', h: 'Deep dive: race conditions',
      p: ['Two gateway instances read a counter of 3 at the same time (limit 4), both increment to 4 and both allow: the limit is exceeded. Read-then-write from the application is racy. Fixes: make the check-and-update **atomic** inside Redis: a **Lua script** (executed atomically) or Redis data structures with atomic commands (`INCR` returns the new value, so check after incrementing; sorted sets with `MULTI`). Locks would work but are slow.', 'Lua token bucket: read tokens and timestamp, refill, decide, write back, all in one script.'],
      c: ['warn', 'Read-modify-write across instances races. Do the whole check atomically in Redis (Lua script).'],
      o: { redis: { s: 'good', p: 'EVALSHA token_bucket.lua (atomic)' }, note: { t: 'GET 3 · GET 3 → both allow ✗ · Lua: atomic refill + take ✓' } }, f: [['rl', 'redis', 'good', 'atomic script']], d: ['+ Atomic Lua check-and-update'], m: ['concurrency', 'Lua scripts', 'no lost updates'] },
    { tag: 'STEP 3', n: 'Sync', h: 'Deep dive: synchronisation across limiters',
      p: ['With many gateway instances, a user’s requests may hit different instances. Sticky sessions (route a user to one instance) are fragile and do not scale. The **centralised data store** (Redis) solves it: all instances share the same counters. Shard Redis by key (user id hash) so load spreads; replicate shards for availability.', 'For **multi-region** deployments, a single global Redis adds cross-region latency on every request. Options: per-region limits (each region enforces limit ÷ regions, or regional quotas), or local counters with **eventual synchronisation** (accepting slight overshoot). Exact global limits cost latency.'],
      c: ['key', 'Shared, sharded Redis for consistency across instances; per-region quotas or eventual sync across regions.'],
      o: { redis: { sub: 'sharded by key, replicated' }, note: { t: 'Multi-region: regional quotas + async sync (small overshoot ok)' } } },
    { tag: 'STEP 3', n: 'Failure', h: 'Deep dive: failures, headers and soft limits',
      p: ['If Redis is unavailable, should requests fail? Usually **fail open** (allow traffic, log, alert), because the limiter protects capacity and an outage of the limiter should not become an outage of the API; for security-critical limits (login), fail closed or fall back to local in-memory limits. Use short timeouts on Redis calls.', 'Responses: `429` with `X-Ratelimit-Remaining`, `X-Ratelimit-Limit`, `X-Ratelimit-Retry-After`. Rejected requests may be dropped or **enqueued** for later (e.g. orders). **Hard** limits never exceed; **soft** limits allow brief overshoot.'],
      c: ['tip', 'Fail open (with alerts) for capacity limits; fail closed for security limits. Always send limit headers.'],
      add: ['q'], o: { q: { p: 'overflow orders processed later' }, note: { t: 'Redis down → local fallback / fail open · 429 + headers · optional queue' } }, f: [['rl', 'q', 'warn', 'defer']] },
    { tag: 'STEP 4', n: 'Wrap up', h: 'Step 4: monitoring and extensions',
      p: ['Monitor: allowed vs rejected per rule, Redis latency and errors, top throttled keys. If too many legitimate requests are dropped, the rule is too strict; during flash sales, the algorithm may need bursts (token bucket). Extensions to mention: rate limiting at other layers (IP tables at layer 3), client best practices (cache, respect headers, backoff with jitter), avoiding rate limits by design (batching APIs), and Stripe-style concurrency limiters and load shedders.'],
      c: ['tip', 'Close with monitoring, tuning, other layers and client behaviour.'],
      add: ['mon'], o: { mon: { s: 'good', p: '429 rate by rule' }, note: { t: 'Dashboards: rejects per rule · Redis p99 · top throttled keys' } }, f: [['rl', 'mon', 'dim', 'metrics']] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: rate limiter design',
      table: [['Decision', 'Choice'], ['Placement', 'Gateway middleware'], ['State', 'Sharded, replicated Redis'], ['Algorithm', 'Token bucket (sliding counter for logins)'], ['Atomicity', 'Lua scripts'], ['Multi-region', 'Regional quotas / eventual sync'], ['Failure', 'Fail open (alert); fail closed for security'], ['UX', '429 + headers, optional queue']],
      c: ['key', 'A distributed limiter = shared atomic counters + clear rules + safe failure behaviour.'],
      o: { note: { t: 'Try the Design Board challenge: “Design a rate limiter”.' } } },
  ],
  code: { title: 'LUA (REDIS) · ATOMIC TOKEN BUCKET', src: `-- KEYS[1] = bucket key; ARGV = capacity, refill_per_sec, now_ms, cost
local cap, rate, now, cost = tonumber(ARGV[1]), tonumber(ARGV[2]), tonumber(ARGV[3]), tonumber(ARGV[4])
local b = redis.call("HMGET", KEYS[1], "tokens", "ts")
local tokens = tonumber(b[1]) or cap
local ts = tonumber(b[2]) or now
tokens = math.min(cap, tokens + (now - ts) / 1000 * rate)          -- lazy refill
local allowed = tokens >= cost
if allowed then tokens = tokens - cost end
redis.call("HSET", KEYS[1], "tokens", tokens, "ts", now)
redis.call("PEXPIRE", KEYS[1], math.ceil(cap / rate * 1000) * 2)  -- idle keys expire
return { allowed and 1 or 0, math.floor(tokens) }

-- Gateway: EVALSHA sha 1 rl:user:42:/v1/messages 10 5 <now_ms> 1
-- → {1, 7}: allowed, 7 remaining → set X-Ratelimit-Remaining: 7` },
  quiz: [
    ['Why is a client-side rate limiter insufficient?', ['Too slow', 'Clients can be modified or malicious', 'Needs Redis', 'Cannot count'], 1, 'Untrusted.'],
    ['How do you prevent two gateway instances from both allowing the last request?', ['Sticky sessions only', 'Perform check-and-update atomically in Redis (e.g. a Lua script)', 'Bigger limits', 'Client retries'], 1, 'Atomicity.'],
    ['If the limiter’s Redis is down, what is a common default for capacity limits?', ['Fail closed: reject all', 'Fail open: allow traffic and alert', 'Restart the API', 'Return 500'], 1, 'Do not cause outage.'],
  ],
},

'design-kv-store': {
  min: 22, ref: 'SDI1 ch.6 (Design a Key-Value Store) · DDIA ch.3, 5, 6 · DeCandia et al. “Dynamo” (2007)',
  learn: ['Scope a key-value store with CAP trade-offs', 'Partition data with consistent hashing and virtual nodes', 'Replicate with tunable quorums (N, W, R)', 'Resolve conflicts with versioning (vector clocks)', 'Handle temporary and permanent failures: gossip, hinted handoff, anti-entropy with Merkle trees'],
  met: ['Component', 'Technique', 'From'],
  nodes: {
    cl: { k: 'user', x: 100, y: 260, n: 1, l: 'Client' },
    co: { x: 330, y: 260, l: 'Coordinator node', i: 'route', sub: 'any node', w: 180, t2: 'kv' },
    ring: { k: 'chips', x: 640, y: 80, w: 420, l: 'HASH RING (virtual nodes)', c: ['n0', 'n3', 'n1', 'n4', 'n2', 'n0', 'n4', 'n1'] },
    a: { k: 'db', x: 580, y: 230, l: 'Node A', i: 'db', sub: 'replica 1', w: 150, t2: 'kv' },
    b: { k: 'db', x: 790, y: 230, l: 'Node B', i: 'db', sub: 'replica 2', w: 150, t2: 'kv' },
    c: { k: 'db', x: 685, y: 400, l: 'Node C', i: 'db', sub: 'replica 3', w: 150, t2: 'kv' },
    note: { k: 'text', x: 330, y: 450, w: 400, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: scope a key-value store',
      p: ['Operations: `put(key, value)` and `get(key)`. Requirements (Xu): small key-value pairs (< 10 KB), ability to store **big data**, **high availability** (responds quickly even during failures), **high scalability** (scale out on commodity servers), **automatic scaling** (add/remove servers), **tunable consistency**, and **low latency**.', 'A single-server hash table in memory (with compression and spilling cold data to disk) fails at scale. We design a **distributed** store, Dynamo-style, using concepts from Modules 05–07.'],
      c: ['key', 'Requirements: big data, HA, scalable, auto-scaling, tunable consistency, low latency.'],
      show: ['cl', 'co', 'note'], o: { note: { t: 'put(key, value) · get(key) · values < 10 KB' } }, m: ['API', 'put/get', 'simple'] },
    { tag: 'STEP 1', n: 'CAP', h: 'Choosing a CAP position',
      p: ['Network partitions will happen, so we choose between consistency and availability during them (Module 09). A bank balance store would choose **CP** (refuse writes on the minority side). For a shopping cart or session store, availability matters more: choose **AP**, accept writes on both sides and reconcile later, with tunable consistency for clients that need more.', 'The rest of this design follows Dynamo/Cassandra: AP by default, tunable with quorums.'],
      c: ['key', 'State the CAP choice from the use case. Here: AP with tunable quorums.'],
      table: [['Use case', 'Choice'], ['Shopping cart, sessions', 'AP (always writable)'], ['Account balances', 'CP'], ['This design', 'AP + tunable N, W, R']],
      o: { note: { t: 'Partition → both sides accept writes → reconcile with versions' } }, m: ['CAP', 'AP, tunable', 'availability-first use cases'] },
    { tag: 'STEP 2', n: 'Partitioning', h: 'Data partitioning with consistent hashing',
      p: ['Spread keys across nodes so data and load are balanced and adding or removing a node moves little data: **consistent hashing** (Module 07). Nodes and keys are hashed onto a ring; a key belongs to the first node clockwise. **Virtual nodes** (each server owns many points on the ring) smooth the distribution and let bigger servers own more vnodes (heterogeneity).', 'Adding a node moves only ~1/N of the keys.'],
      c: ['key', 'Consistent hashing with virtual nodes: balanced load and minimal movement on membership change.'],
      add: ['ring', 'a', 'b', 'c'], o: { ring: { hl: [0, 1, 2] }, note: { t: 'hash(key) → walk clockwise → first vnode owner' } }, f: [['cl', 'co', 'acc2', 'put(k)'], ['co', 'a', 'acc2', '']], m: ['partitioning', 'consistent hashing + vnodes', 'Module 07'] },
    { tag: 'STEP 2', n: 'Replication', h: 'Replication',
      p: ['For durability and availability, replicate each key to **N** nodes: the first N **distinct physical** servers clockwise from the key’s position (skip vnodes of servers already chosen). Place replicas in different racks or data centres to survive larger failures.', 'Any node can act as **coordinator** for a request: it forwards writes and reads to the key’s replicas.'],
      c: ['key', 'Replicate to the next N distinct servers on the ring, spread across racks/DCs.'],
      o: { a: { p: 'replica 1' }, b: { p: 'replica 2' }, c: { p: 'replica 3' }, note: { t: 'N = 3 → A, B, C (distinct servers, different racks)' } }, f: [['co', 'a', 'acc2', ''], ['co', 'b', 'acc2', ''], ['co', 'c', 'acc2', '']], m: ['replication', 'N = 3 distinct servers', 'Module 06'] },
    { tag: 'STEP 3', n: 'Quorums', h: 'Deep dive: tunable consistency with quorums',
      p: ['A write is successful when **W** replicas acknowledge; a read waits for **R** replicas. If **W + R > N**, read and write quorums overlap, so a read sees at least one up-to-date replica (strong-ish consistency, Module 06 caveats apply). Tune per use case: R = 1, W = N for fast reads; W = 1, R = N for fast writes; W = R = 2 with N = 3 as a balanced default.', 'Latency is determined by the slowest of the W (or R) fastest replicas.'],
      c: ['key', 'W + R > N for overlapping quorums; tune W and R for read- or write-heavy workloads.'],
      table: [['N, W, R', 'Behaviour'], ['3, 2, 2', 'Balanced, overlapping'], ['3, 3, 1', 'Fast reads, slow/fragile writes'], ['3, 1, 3', 'Fast writes, slow reads'], ['3, 1, 1', 'Fast, eventual consistency']],
      o: { a: { s: 'good', p: 'ack' }, b: { s: 'good', p: 'ack' }, c: { s: 'hot', p: 'slow' }, note: { t: 'N=3, W=2: success after A and B ack · R=2 overlaps' } }, f: [['a', 'co', 'good', 'ack'], ['b', 'co', 'good', 'ack']], m: ['quorums', 'N=3, W=2, R=2', 'tunable'] },
    { tag: 'STEP 3', n: 'Versioning', h: 'Deep dive: conflicts and vector clocks',
      p: ['With AP replication, two clients can update the same key on different replicas concurrently (or during a partition). Last-write-wins loses data silently (Module 09). Dynamo uses **vector clocks**: each version carries `[server: counter]` pairs; a version that dominates another replaces it; **concurrent** versions (neither dominates) are kept as **siblings** and returned to the client, which reconciles (e.g. merge cart items) and writes back.', 'Downsides: client-side complexity, and vector clocks grow; Dynamo truncates the oldest pairs beyond a threshold. Cassandra chose LWW per column instead; Riak offers CRDTs.'],
      c: ['key', 'Vector clocks detect concurrent versions; clients reconcile siblings. Simpler alternative: LWW or CRDTs.'],
      o: { a: { s: '', p: 'D2 [Sx:2]' }, b: { s: 'hot', p: 'D3 [Sx:2, Sy:1]' }, c: { s: 'hot', p: 'D4 [Sx:2, Sz:1]' }, note: { t: 'D3 ∥ D4 → siblings → client merges → D5 [Sx:3, Sy:1, Sz:1]' } }, m: ['conflicts', 'vector clocks / LWW / CRDT', 'Module 06'] },
    { tag: 'STEP 3', n: 'Failure detection', h: 'Deep dive: detecting failures with gossip',
      p: ['Declaring a node dead because one peer cannot reach it is unreliable; all-to-all heartbeats are O(N²) messages. **Gossip protocol**: each node keeps a membership list with heartbeat counters, increments its own, and periodically sends its list to a few random nodes, which merge it. If a node’s heartbeat has not increased for a while, it is suspected down; information spreads exponentially fast.', 'This decentralised failure detection fits a leaderless system.'],
      c: ['tip', 'Gossip spreads membership and heartbeats in O(log N) rounds without a central coordinator.'],
      o: { c: { s: 'bad', p: 'heartbeat stale → suspected down' }, a: { p: null }, b: { p: null }, note: { t: 'each node gossips {node: heartbeat} to 3 random peers every second' } } },
    { tag: 'STEP 3', n: 'Temporary failures', h: 'Deep dive: sloppy quorum and hinted handoff',
      p: ['If replica C is temporarily down, a strict quorum might fail writes. **Sloppy quorum**: use the first W **healthy** nodes on the ring instead, even if not the key’s home replicas; a stand-in node (D) stores the write with a **hint** naming C. When C recovers, D hands the data back (**hinted handoff**). This keeps writes available during temporary failures, at the cost that W + R > N no longer guarantees overlap.'],
      c: ['tip', 'Sloppy quorum + hinted handoff keep writes available when replicas are briefly down.'],
      o: { c: { s: 'bad', badge: 'DOWN' }, note: { t: 'write → A, B, D(hint: for C) · C recovers → D hands off' } }, f: [['co', 'a', 'acc2', ''], ['co', 'b', 'acc2', '']], d: ['+ Sloppy quorum', '+ Hinted handoff'] },
    { tag: 'STEP 3', n: 'Permanent failures', h: 'Deep dive: anti-entropy with Merkle trees',
      p: ['If a replica is permanently lost or missed many updates, replicas must be **synchronised** (anti-entropy). Comparing every key is expensive; **Merkle trees** hash key ranges into buckets, then hash buckets up to a root. Two replicas compare roots; if they differ, compare children, descending only into differing subtrees, so the data transferred is proportional to the **differences**, not the dataset size.', 'Combined with read repair (fix stale replicas seen during reads), this keeps replicas converging.'],
      c: ['key', 'Merkle trees find differing key ranges efficiently; transfer only what differs.'],
      o: { c: { s: 'hot', badge: null, p: 'Merkle sync with A' }, note: { t: 'roots differ → compare children → only bucket 7 differs → sync 7' } }, f: [['a', 'c', 'warn', 'sync bucket 7']] },
    { tag: 'STEP 3', n: 'Write path', h: 'Deep dive: write and read paths on a node',
      p: ['On each node, use an **LSM-tree** storage engine (Module 05), like Cassandra: a write appends to a **commit log** (durability), then updates the in-memory **memtable**; when full, the memtable is flushed to an immutable sorted **SSTable** on disk; compaction merges SSTables. A read checks the memtable, then uses **Bloom filters** to find which SSTables may contain the key, and reads them.', 'This gives high write throughput (sequential I/O) and good reads with Bloom filters and caches.'],
      c: ['tip', 'Per node: commit log + memtable + SSTables + Bloom filters (LSM).'],
      o: { a: { sub: 'LSM: commit log → memtable → SSTables' }, note: { t: 'write: log + memtable · read: memtable → Bloom → SSTable' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: key-value store design',
      table: [['Goal', 'Technique'], ['Big data', 'Consistent hashing partitions'], ['High availability reads', 'Replication, multiple DCs'], ['High availability writes', 'Versioning + vector clocks'], ['Partition data', 'Consistent hashing + vnodes'], ['Tunable consistency', 'Quorums (N, W, R)'], ['Temporary failures', 'Sloppy quorum + hinted handoff'], ['Permanent failures', 'Merkle tree anti-entropy'], ['Failure detection', 'Gossip'], ['Node storage', 'LSM-tree']],
      c: ['key', 'A Dynamo-style store combines partitioning, replication, quorums, versioning and repair mechanisms.'],
      o: { note: { t: 'This table is the classic interview summary.' } } },
  ],
  code: { title: 'PYTHON · COORDINATOR WRITE WITH QUORUM AND HINTED HANDOFF (SKETCH)', src: `def preference_list(ring, key, n):
    """First n distinct physical nodes clockwise from hash(key)."""
    nodes, pos = [], ring.position(key)
    for vnode in ring.walk_from(pos):
        if vnode.server not in nodes: nodes.append(vnode.server)
        if len(nodes) == n: return nodes

def put(ring, key, value, ctx_clock, n=3, w=2):
    home = preference_list(ring, key, n)
    targets = [s for s in home if s.alive]
    hinted = [s for s in ring.next_healthy_after(home) if s not in home][: n - len(targets)]
    clock = ctx_clock.increment(coordinator_id())                  # vector clock
    acks = 0
    for s in targets:
        acks += s.store(key, value, clock)
    for s, missing in zip(hinted, [h for h in home if not h.alive]):
        acks += s.store(key, value, clock, hint_for=missing)       # hinted handoff later
    if acks < w: raise QuorumNotMet(acks)
    return clock` },
  quiz: [
    ['With N = 3, which W and R guarantee overlapping quorums?', ['W=1, R=1', 'W=2, R=2', 'W=1, R=2', 'W=2, R=1'], 1, 'W + R > N.'],
    ['What are Merkle trees used for in a Dynamo-style store?', ['Routing', 'Efficiently finding and repairing differences between replicas', 'Compression', 'Leader election'], 1, 'Anti-entropy.'],
    ['How are concurrent conflicting writes detected in Dynamo?', ['Timestamps', 'Vector clocks', 'Locks', 'Consensus'], 1, 'Siblings.'],
  ],
},

'design-unique-id': {
  min: 16, ref: 'SDI1 ch.7 (Design a Unique ID Generator in Distributed Systems) · Module 09 lesson “Unique IDs”',
  learn: ['Run the interview for an ID generator end to end', 'Evaluate options against the requirements', 'Lay out a Snowflake generator and its deployment', 'Discuss clock synchronisation, bit allocation and high availability', 'Wrap up with trade-offs and alternatives'],
  met: ['Requirement', 'Met by', 'Note'],
  nodes: {
    s1: { x: 140, y: 140, l: 'Order service', i: 'server', w: 160, t2: 'service' },
    s2: { x: 140, y: 380, l: 'Message service', i: 'server', w: 160, t2: 'service' },
    g1: { x: 470, y: 140, l: 'ID gen (dc1, m7)', i: 'flag', sub: 'embedded / sidecar', w: 190, t2: 'idgen' },
    g2: { x: 470, y: 380, l: 'ID gen (dc1, m8)', i: 'flag', sub: 'embedded / sidecar', w: 190, t2: 'idgen' },
    zk: { x: 780, y: 260, l: 'Coordination', i: 'key', sub: 'worker-id leases', w: 180, t2: 'coord' },
    ntp: { x: 780, y: 440, l: 'NTP / PTP', i: 'clock', sub: 'clock sync', w: 150, t2: 'service' },
    note: { k: 'text', x: 780, y: 90, w: 340, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: clarify the requirements',
      p: ['Questions to ask: What are the characteristics of the IDs? (unique and sortable) Do they increment by 1 for each record? (no, only increase with time) Only numeric? (yes) Length? (fit in 64 bits) Scale? (10,000 IDs per second).', 'Requirements: unique; numeric; 64-bit; ordered by date; generate over 10,000 per second; highly available. Lesson “Unique IDs” in Module 09 explains the theory; this lesson practises the interview.'],
      c: ['key', 'Unique, numeric, 64-bit, time-ordered, 10k+/s, highly available.'],
      show: ['s1', 's2', 'note'], o: { note: { t: 'Not +1 per record · roughly time-sortable · 64 bits · 10,000+/s' } }, m: ['scope', '64-bit, sortable', 'agreed'] },
    { tag: 'STEP 2', n: 'Options', h: 'Step 2: evaluate the options',
      p: ['Walk through options briefly, testing each against the requirements: **multi-master replication** (auto-increment by k): fails time ordering and resizing. **UUID**: 128 bits and non-numeric, fails the 64-bit requirement. **Ticket server**: numeric and simple, but a single point of failure (or complexity with multiple servers). **Twitter Snowflake**: meets all requirements.', 'Showing the elimination process demonstrates judgement.'],
      c: ['tip', 'Eliminate options against stated requirements; choose Snowflake.'],
      table: [['Option', 'Fails'], ['Multi-master auto-increment', 'Time order, scaling'], ['UUID', '64-bit, numeric'], ['Ticket server', 'Single point of failure'], ['Snowflake', '— (meets all)']],
      o: { note: { t: 'UUID ✗ (128-bit) · ticket server ✗ (SPOF) · Snowflake ✓' } }, m: ['options', 'Snowflake', 'meets all'] },
    { tag: 'STEP 2', n: 'Layout', h: 'Snowflake layout',
      p: ['Divide 64 bits: **sign bit** (1, always 0), **timestamp** (41 bits: milliseconds since a custom epoch, ~69 years), **datacenter ID** (5 bits: 32 DCs), **machine ID** (5 bits: 32 machines per DC), **sequence** (12 bits: 4,096 IDs per ms per machine, reset every ms). Datacenter and machine IDs are chosen at startup and fixed; timestamp and sequence are generated at runtime.', 'Since IDs start with the timestamp, they sort by time.'],
      c: ['key', '1 + 41 + 5 + 5 + 12 bits; time-ordered; 4,096 per ms per machine.'],
      add: ['g1', 'g2'], o: { note: { t: '0 | 41-bit ms | 5 dc | 5 machine | 12 seq' } }, f: [['s1', 'g1', 'acc2', 'next_id()'], ['s2', 'g2', 'acc2', 'next_id()']], m: ['layout', '1/41/5/5/12', 'Snowflake'] },
    { tag: 'STEP 2', n: 'Deployment', h: 'Where do generators run?',
      p: ['Generators need no coordination per ID, so run them **embedded as a library** in each service (or as a local sidecar) to avoid a network hop, or as a small **ID service** cluster that services call (adds latency but centralises machine-ID management). Each instance must have a **unique (datacenter, machine) pair**.', 'Capacity is huge: 4,096 per ms = ~4 million per second per generator, far above 10,000/s.'],
      c: ['tip', 'Embed the generator (no network hop) or run a small service; ensure unique worker ids.'],
      o: { g1: { s: 'good' }, g2: { s: 'good' }, note: { t: 'Capacity: 4,096,000 IDs/s per generator ≫ 10,000/s' } } },
    { tag: 'STEP 3', n: 'Worker ids', h: 'Deep dive: assigning machine IDs',
      p: ['Two generators with the same (datacenter, machine) pair produce duplicate IDs. Assign IDs from a **coordination service** (ZooKeeper ephemeral sequential nodes or an etcd lease per worker id): a starting instance acquires a free worker id and holds it via its lease; if the lease is lost, it stops generating. Static assignment from deployment configuration (e.g. a StatefulSet ordinal) also works for fixed fleets.'],
      c: ['key', 'Worker ids must be unique at all times: lease them from a coordination service.'],
      add: ['zk'], o: { zk: { s: 'good', p: 'lease /ids/dc1/7 → instance A' }, note: { t: 'Lost lease → stop issuing IDs (avoid duplicates)' } }, f: [['g1', 'zk', 'dim', 'lease 7'], ['g2', 'zk', 'dim', 'lease 8']], m: ['worker ids', 'coordination leases', 'no duplicates'] },
    { tag: 'STEP 3', n: 'Clocks', h: 'Deep dive: clock synchronisation',
      p: ['We assumed generators have synchronised clocks. Within a machine, clock jumps backwards (NTP step) could repeat timestamps: track the last timestamp and wait (or refuse) if the clock moves back. Across machines, clock skew means IDs from different machines may be slightly out of order; uniqueness is unaffected. **NTP** keeps skew to milliseconds; configure it to slew rather than step, and monitor offsets.'],
      c: ['warn', 'Guard against backward jumps per machine; accept small cross-machine ordering skew; monitor NTP.'],
      add: ['ntp'], o: { ntp: { s: 'good', p: 'offset < 5 ms' }, g1: { p: 'clock back 3 ms → wait' }, note: { t: 'if now < last_ms: wait · alert on offset > 50 ms' } }, f: [['ntp', 'g1', 'dim', 'sync'], ['ntp', 'g2', 'dim', 'sync']] },
    { tag: 'STEP 3', n: 'Bit tuning', h: 'Deep dive: section length tuning',
      p: ['Adjust bit allocation to the workload: low concurrency and long lifetime → fewer sequence bits, more timestamp bits (42 bits ≈ 139 years); many generators → more machine bits; very high per-machine rate → more sequence bits. Example: 39 timestamp bits in 10 ms units (Sonyflake) gives 174 years with 8 sequence bits and 16 machine bits.', 'State the trade-off: every bit moved halves or doubles another dimension.'],
      c: ['tip', 'Rebalance timestamp, machine and sequence bits to match lifetime, fleet size and rate.'],
      table: [['Variant', 'Timestamp', 'Machine', 'Sequence'], ['Snowflake', '41 bits (ms)', '10 bits', '12 bits'], ['Long-lived', '42 bits (ms)', '10 bits', '11 bits'], ['Sonyflake', '39 bits (10 ms)', '16 bits', '8 bits']],
      o: { g1: { p: null }, note: { t: 'Each bit moved: ×2 one dimension, ÷2 another' } } },
    { tag: 'STEP 3', n: 'Availability', h: 'Deep dive: high availability',
      p: ['Embedded generators have no shared runtime dependency: if the coordination service is down, running generators keep their leases (until expiry) and keep issuing IDs; only new instances cannot start. If generators run as a separate service, run several instances behind a load balancer across zones, each with its own worker id. Clients can buffer a few IDs.', 'The design is available as long as clocks are sane and worker ids unique.'],
      c: ['tip', 'No per-ID coordination → highly available; coordination only at startup/lease renewal.'],
      o: { zk: { s: 'hot', p: 'down: running generators continue' }, note: { t: 'Per-ID path: local only · startup needs coordination' } } },
    { tag: 'STEP 4', n: 'Wrap up', h: 'Step 4: wrap up',
      p: ['Summarise: Snowflake meets all requirements: 64-bit numeric, time-ordered, ~4 M/s per generator, no per-ID coordination. Then discuss: clock synchronisation and backward jumps, section length tuning, worker id assignment, high availability. Mention alternatives if requirements change: UUIDv7 if 128 bits is allowed, ticket servers for simple single-region systems, database identity columns for a single database.'],
      c: ['key', 'Summarise the choice and its risks; mention alternatives for different requirements.'],
      o: { zk: { s: '', p: null }, note: { t: 'Snowflake ✓ · risks: clocks, worker ids · alternatives: UUIDv7, ticket server' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: unique ID generator interview',
      table: [['Requirement', 'Met by'], ['Unique', 'Worker id + timestamp + sequence'], ['Numeric 64-bit', 'Snowflake layout'], ['Time-ordered', 'Timestamp in high bits'], ['10k+/s', '4,096 per ms per generator'], ['Highly available', 'No per-ID coordination']],
      c: ['key', 'The interview is about matching requirements to a layout and defending its edge cases.'],
      o: { note: { t: 'Theory: Module 09 · Unique IDs' } } },
  ],
  code: { title: 'PYTHON · DECODING A SNOWFLAKE ID (DEBUGGING AID)', src: `EPOCH = 1_735_689_600_000          # custom epoch (2025-01-01, ms)

def decode(snowflake: int):
    return {
        "timestamp_ms": (snowflake >> 22) + EPOCH,
        "datacenter":   (snowflake >> 17) & 0x1F,
        "machine":      (snowflake >> 12) & 0x1F,
        "sequence":      snowflake        & 0xFFF,
    }

import datetime
d = decode(1907345372925063175)
print(datetime.datetime.utcfromtimestamp(d["timestamp_ms"] / 1000), d)
# Sorting by ID ≈ sorting by creation time (to the millisecond, across machines ± clock skew)` },
  quiz: [
    ['Why is UUID rejected in Xu’s ID generator design?', ['Too slow', 'It is 128 bits and non-numeric, failing the 64-bit numeric requirement', 'It collides often', 'It needs a server'], 1, 'Requirements.'],
    ['How many Snowflake generators can exist with 5 datacenter bits and 5 machine bits?', ['32', '64', '1,024', '4,096'], 2, '2¹⁰.'],
    ['What must happen if a generator loses its worker-id lease?', ['Continue', 'Stop issuing IDs to avoid duplicates', 'Pick a random id', 'Reset the epoch'], 1, 'Uniqueness.'],
  ],
},

'design-url-shortener': {
  min: 22, ref: 'SDI1 ch.8 (Design a URL Shortener) · SDI1 ch.2 (estimation)',
  learn: ['Gather requirements and estimate traffic and storage', 'Design the API and the 301 vs 302 redirect choice', 'Choose hash + collision resolution vs base62 of a unique ID', 'Design the data model, cache and read path', 'Discuss analytics, abuse, custom aliases and scaling'],
  met: ['Aspect', 'Choice', 'Reason'],
  nodes: {
    u: { k: 'user', x: 100, y: 260, n: 3, l: 'Users' },
    lb: { x: 300, y: 260, l: 'Load balancer', i: 'scale', w: 160, t2: 'lb' },
    web: { x: 520, y: 260, l: 'Web servers', i: 'server', sub: 'stateless', w: 160, t2: 'service' },
    cache: { x: 760, y: 120, l: 'Cache', i: 'bolt', sub: 'short → long', w: 160, t2: 'cache' },
    db: { k: 'db', x: 760, y: 400, l: 'Database', i: 'db', sub: 'id, short, long', w: 170, t2: 'nosql' },
    idg: { x: 520, y: 450, l: 'ID generator', i: 'flag', sub: 'Snowflake', w: 170, t2: 'idgen' },
    an: { x: 905, y: 260, l: 'Click analytics', i: 'chart', sub: 'via queue', w: 160, t2: 'stream' },
    note: { k: 'text', x: 520, y: 80, w: 420, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['Clarify: example: `https://www.example.com/q=chatsystem&c=loggedin&v=v3&l=long` → `https://tinyurl.com/y7keocwj`. Traffic: 100 million URLs generated per day. Short URL as short as possible; characters: digits and letters (0–9, a–z, A–Z). Can URLs be deleted or updated? (assume no). Basic use cases: **URL shortening** (long → short) and **redirecting** (short → long), with high availability, scalability and fault tolerance.'],
      c: ['key', 'Shorten and redirect; 100 M new URLs/day; [0-9a-zA-Z]; highly available.'],
      show: ['u', 'web', 'note'], o: { note: { t: 'POST long URL → short · GET short → redirect to long' } }, m: ['scope', 'shorten + redirect', '100 M/day'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope estimation',
      p: ['Writes: 100 M per day = **~1,160 per second**. Reads (assume 10:1 read-to-write): **~11,600 per second**. Over 10 years: 100 M × 365 × 10 = **365 billion records**. Average URL length 100 bytes → storage ≈ 365 × 10⁹ × 100 B = **36.5 TB** over 10 years (plus replication and indexes).', 'Short code length: with 62 characters, 62ⁿ ≥ 365 billion → n = **7** (62⁷ ≈ 3.5 trillion).'],
      c: ['tip', '~1,160 writes/s, ~11,600 reads/s, 365 B records, ~36.5 TB, 7-character base62 codes.'],
      table: [['Quantity', 'Value'], ['Writes', '100 M/day ≈ 1,160/s'], ['Reads (10:1)', '≈ 11,600/s'], ['Records (10 y)', '365 billion'], ['Storage', '≈ 36.5 TB'], ['Code length', '7 (62⁷ ≈ 3.5 T)']],
      o: { note: { t: '62⁶ ≈ 56.8 B < 365 B ≤ 62⁷ ≈ 3.5 T → 7 chars' } }, m: ['estimates', '1.2k w/s, 11.6k r/s', '36.5 TB / 10 y'] },
    { tag: 'STEP 2', n: 'API', h: 'API endpoints',
      p: ['**Shorten**: `POST api/v1/data/shorten` with `{longUrl}` → returns `shortUrl`. **Redirect**: `GET api/v1/shortUrl` → returns the long URL for HTTP redirection.', '**301 vs 302**: 301 Moved Permanently lets browsers **cache** the redirect, so later visits do not hit our servers (less load). 302 Found (temporary) sends every visit through our servers, enabling **click analytics**. Choose 301 to reduce load, 302 if analytics matter.'],
      c: ['key', '301 = cached by browser (less load); 302 = every click hits us (analytics).'],
      table: [['Code', 'Cached by browser?', 'Use when'], ['301', 'Yes', 'Reduce server load'], ['302', 'No', 'Track every click']],
      o: { note: { t: 'GET /y7keocwj → 302 Location: https://www.example.com/…' } }, m: ['redirect', '302 (analytics) or 301', 'trade-off'] },
    { tag: 'STEP 2', n: 'High level', h: 'High-level design',
      p: ['A hash table conceptually: `shortCode → longURL`. Read path: user requests the short URL → load balancer → web server → **cache** lookup → on miss, **database** lookup → redirect. Write path: web server receives a long URL → if already shortened, return existing code (optional dedup via index on long URL) → otherwise generate a short code → store `(id, shortURL, longURL)` → return.', 'Store mappings in a database (a key-value or wide-column store suits 365 B rows; a relational DB works with sharding).'],
      c: ['key', 'Stateless web tier, cache for hot short codes, database for the mapping.'],
      add: ['lb', 'cache', 'db'], o: { note: { t: 'Read: cache → DB → redirect · Write: generate code → store → return' } }, f: [['u', 'lb', 'acc2', ''], ['lb', 'web', 'acc2', ''], ['web', 'cache', 'acc2', 'get'], ['web', 'db', 'dim', 'miss']], m: ['architecture', 'LB + web + cache + DB', 'read-heavy'] },
    { tag: 'STEP 3', n: 'Hash approach', h: 'Deep dive: hash + collision resolution',
      p: ['Option 1: hash the long URL (CRC32, MD5, SHA-1) and take the first 7 characters. Collisions are possible: on collision, append a predefined string to the long URL and hash again until unique. Checking existence requires a database lookup per attempt; a **Bloom filter** in front makes “definitely not present” checks cheap.', 'Pros: same long URL → same code (dedup for free), no ID generator needed. Cons: collision checks cost lookups; the code reveals nothing but needs those checks at scale.'],
      c: ['tip', 'Hash + truncate + collision loop (with a Bloom filter) avoids an ID service but costs lookups.'],
      o: { note: { t: 'CRC32(long) = 5cb54054 → collision? → hash(long + salt)…' } } },
    { tag: 'STEP 3', n: 'Base62', h: 'Deep dive: base62 of a unique ID',
      p: ['Option 2: generate a **unique numeric ID** (Snowflake, Module 09/this module, or a ticket server with ranges), then **base62-encode** it: 11157 → “2TX”. No collisions by construction; no lookup needed before insert. Cons: code length grows with the ID (fixed-length codes need padding or ID ranges); sequential IDs make codes **guessable** (next URL is easy to find), which may leak data; requires the ID generator to be available.', 'Mitigate guessability by encoding a shuffled/encrypted ID, or using random IDs with collision checks.'],
      c: ['key', 'Base62(unique ID): collision-free and simple; beware guessable sequential codes.'],
      add: ['idg'], table: [['', 'Hash + collision', 'Base62 of ID'], ['Length', 'Fixed', 'Grows with ID'], ['Collisions', 'Possible, resolved by lookups', 'None'], ['Needs ID generator', 'No', 'Yes'], ['Guessable', 'No', 'Yes if sequential']],
      o: { idg: { s: 'good', p: '2009215674938 → zn9edcu' }, note: { t: 'base62(11157) = 2TX · 0-9a-zA-Z' } }, f: [['web', 'idg', 'acc2', 'next id']], m: ['code generation', 'base62(ID)', 'no collisions'] },
    { tag: 'STEP 3', n: 'Read path', h: 'Deep dive: the redirect path and caching',
      p: ['Reads dominate (≈ 11,600/s average, more at peak) and follow a popularity skew: cache the hot mappings (`shortCode → longURL`) in Redis/Memcached with LRU eviction; a 20% hot set of recent URLs captures most traffic. Mappings never change (no updates), so caching is simple: no invalidation, only eviction.', 'With 302 redirects, every click reaches the web tier; with 301, browsers cache it. A CDN or edge workers can also serve redirects close to users.'],
      c: ['tip', 'Immutable mappings + skewed access = very high cache hit ratio with no invalidation.'],
      o: { cache: { s: 'good', p: 'hit ratio ~95%' }, note: { t: 'Cache hot codes · immutable → no invalidation' } }, f: [['web', 'cache', 'good', 'hit']] },
    { tag: 'STEP 3', n: 'Analytics', h: 'Deep dive: analytics and abuse',
      p: ['With 302 redirects, log each click (code, timestamp, referrer, country, device) to a **queue/stream** asynchronously (never slow the redirect), and aggregate in a stream processor (Module 11) into per-code counts. **Abuse**: rate-limit shortening per user/IP (Module 14 limiter), scan long URLs against malware/phishing blocklists, and support takedowns. **Custom aliases**: let users choose a code if free (unique constraint), within length rules.'],
      c: ['tip', 'Async click events to a stream; rate limits and URL scanning against abuse; optional custom aliases.'],
      add: ['an'], o: { an: { s: 'good', p: 'clicks per code per minute' }, note: { t: 'redirect → fire-and-forget click event → Kafka → aggregates' } }, f: [['web', 'an', 'dim', 'click event']] },
    { tag: 'STEP 4', n: 'Wrap up', h: 'Step 4: wrap up',
      p: ['Additional talking points (Xu): **rate limiter** against floods of shortening requests; **web server scaling** (stateless, add servers); **database scaling** (replication for reads, sharding by short code hash); **analytics** (click data for business insights); **availability, consistency and reliability** (replicated cache and DB, multiple regions).', 'Also: expiry of links, custom domains, and the 301/302 trade-off revisited.'],
      c: ['key', 'Wrap up with rate limiting, scaling each tier, analytics and reliability.'],
      o: { note: { t: 'Rate limit · shard DB by code · replicate · analytics · expiry' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: URL shortener',
      table: [['Aspect', 'Decision'], ['Scale', '1.2k writes/s, 11.6k reads/s, 36.5 TB'], ['Code', '7 chars base62'], ['Generation', 'base62(Snowflake ID) or hash + collision check'], ['Redirect', '302 for analytics, 301 for load'], ['Read path', 'Cache (immutable mappings) → DB'], ['Extras', 'Click stream analytics, rate limits, abuse scanning']],
      c: ['key', 'A read-heavy, immutable mapping: get code generation and caching right.'],
      o: { note: { t: 'Try the Design Board challenge: “Design a URL shortener”.' } } },
  ],
  code: { title: 'PYTHON · BASE62 ENCODING + SHORTEN / REDIRECT HANDLERS', src: `ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"

def base62(n: int) -> str:
    s = ""
    while True:
        n, r = divmod(n, 62)
        s = ALPHABET[r] + s
        if n == 0: return s

assert base62(11157) == "2TX"

def shorten(long_url, user):
    rate_limiter.check(user)                        # abuse protection
    if not url_scanner.is_safe(long_url): raise Rejected()
    code = base62(id_generator.next_id())           # collision-free
    db.put(code, {"long": long_url, "owner": user})
    return f"https://sho.rt/{code}"

def redirect(code):
    long_url = cache.get(code) or db.get(code)["long"]
    cache.set(code, long_url)                       # immutable → no invalidation
    clicks.publish({"code": code, "ts": now()})     # async analytics
    return 302, {"Location": long_url}` },
  quiz: [
    ['How many base62 characters are needed for 365 billion URLs?', ['6', '7', '8', '10'], 1, '62⁷ ≈ 3.5 T.'],
    ['Why might you choose 302 instead of 301?', ['Faster', 'Every click reaches your servers, enabling analytics', 'Cached by browsers', 'SEO'], 1, 'Tracking.'],
    ['What is a drawback of base62-encoding sequential IDs?', ['Collisions', 'Codes are predictable/guessable', 'Too long always', 'Needs hashing'], 1, 'Enumeration.'],
  ],
},

'design-web-crawler': {
  min: 22, ref: 'SDI1 ch.9 (Design a Web Crawler)',
  learn: ['Scope a crawler: purpose, scale, content types, freshness', 'Lay out the crawl loop components', 'Design the URL frontier for politeness, priority and freshness', 'Detect duplicate content and seen URLs at scale', 'Handle traps, robots.txt, DNS, distribution and robustness'],
  met: ['Component', 'Purpose', 'Scale trick'],
  nodes: {
    seed: { x: 100, y: 120, l: 'Seed URLs', i: 'flag', w: 140, t2: 'cron' },
    fr: { x: 320, y: 120, l: 'URL frontier', i: 'layers', sub: 'priority + politeness', w: 190, t2: 'queue' },
    dl: { x: 560, y: 120, l: 'HTML downloader', i: 'globe', sub: '+ DNS resolver', w: 190, t2: 'worker' },
    parse: { x: 800, y: 120, l: 'Content parser', i: 'code', w: 160, t2: 'worker' },
    seen: { k: 'db', x: 800, y: 300, l: 'Content seen?', i: 'filter', sub: 'hash / simhash', w: 170, t2: 'kv' },
    store: { k: 'db', x: 900, y: 440, l: 'Content storage', i: 'folder', sub: 'object store', w: 170, t2: 'obj' },
    ext: { x: 560, y: 300, l: 'Link extractor', i: 'route', w: 160, t2: 'worker' },
    urlseen: { k: 'db', x: 320, y: 300, l: 'URL seen?', i: 'filter', sub: 'Bloom filter', w: 160, t2: 'kv' },
    note: { k: 'text', x: 320, y: 450, w: 400, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['Ask: What is the crawler for? (search engine indexing; alternatives: web archiving, data mining, monitoring for copyright). How many pages per month? (1 billion). Content types? (HTML only). Newly added or edited pages? (yes, consider them). Store pages? (yes, up to 5 years). Duplicate content? (ignore duplicates).', 'Characteristics of a good crawler: **scalability** (parallel), **robustness** (bad HTML, unresponsive servers, crashes, malicious links), **politeness** (do not overload sites), **extensibility** (new content types later).'],
      c: ['key', 'Search indexing, 1 B pages/month, HTML, freshness, store 5 years; scalable, robust, polite, extensible.'],
      show: ['seed', 'note'], o: { note: { t: 'Purpose · scale · content types · freshness · storage · duplicates' } }, m: ['scope', '1 B pages/month', 'HTML only'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope estimation',
      p: ['1 billion pages per month ÷ (30 days × 86,400 s) ≈ **400 pages per second**; peak 2× = **800 pages/s**. Average page 500 KB → 500 TB per month; 5 years → 500 TB × 60 = **30 PB** of storage.', 'At 800 pages/s with a 2-second average fetch time, ~1,600 concurrent fetches are in flight (Little’s law): spread over many machines with asynchronous I/O.'],
      c: ['tip', '~400 pages/s avg, ~800 peak, 500 TB/month, 30 PB over 5 years.'],
      table: [['Quantity', 'Value'], ['Pages/s', '≈ 400 (peak 800)'], ['Page size', '500 KB'], ['Per month', '500 TB'], ['5 years', '30 PB']],
      o: { note: { t: '10⁹ ÷ 2.6 × 10⁶ s ≈ 385 → ~400 pages/s' } }, m: ['estimates', '400 pages/s', '30 PB'] },
    { tag: 'STEP 2', n: 'Loop', h: 'Step 2: the crawl loop',
      p: ['Components and flow: **seed URLs** go to the **URL frontier** (URLs to be downloaded); the **HTML downloader** fetches pages (using a **DNS resolver**); the **content parser** validates/parses HTML; **content seen?** discards duplicate pages; the page is saved to **content storage**; the **URL extractor** extracts links (normalising relative URLs); a **URL filter** excludes unwanted types and blacklisted sites; **URL seen?** drops already-visited or queued URLs; new URLs return to the frontier.', 'The loop runs until the frontier is empty (in practice: forever, refreshing pages).'],
      c: ['key', 'Frontier → download → parse → dedup content → store → extract → filter → dedup URLs → frontier.'],
      add: ['fr', 'dl', 'parse', 'seen', 'store', 'ext', 'urlseen'], o: { note: { t: 'The crawl loop: BFS over the web graph' } }, f: [['seed', 'fr', 'acc2', ''], ['fr', 'dl', 'acc2', ''], ['dl', 'parse', 'acc2', ''], ['parse', 'seen', 'acc2', ''], ['seen', 'store', 'good', 'new'], ['seen', 'ext', 'acc2', ''], ['ext', 'urlseen', 'acc2', ''], ['urlseen', 'fr', 'acc2', 'new URLs']], m: ['loop', '8 components', 'BFS'] },
    { tag: 'STEP 3', n: 'BFS', h: 'Deep dive: BFS and why naive BFS fails',
      p: ['The web is a directed graph; crawling is graph traversal. DFS would go too deep; **BFS** with a FIFO queue is the usual base. But naive BFS has two problems: (1) most links on a page point to the **same host** (internal links), so the crawler would hammer one site with parallel requests: impolite, and likely to be blocked; (2) it ignores **priority**: not every page matters equally (PageRank, traffic, update frequency).', 'The URL frontier fixes both.'],
      c: ['warn', 'Plain BFS overloads single hosts and ignores page importance. Enter the URL frontier.'],
      o: { fr: { s: 'hot', p: 'FIFO: 90% wikipedia.org' }, note: { t: 'BFS + internal links → thousands of requests to one host' } } },
    { tag: 'STEP 3', n: 'Politeness', h: 'Deep dive: politeness in the frontier',
      p: ['Rule: download one page at a time per host, with a delay between requests. Implementation: a **queue router** maps each host to one of many **FIFO back queues** (one host per queue, via a mapping table); a **queue selector** assigns each **worker thread** to back queues; each worker downloads from its queue sequentially with a delay. Different hosts proceed in parallel; the same host never sees concurrent fetches.', 'Respect `robots.txt` (cached per host) and `Crawl-delay`.'],
      c: ['key', 'Politeness: one back queue per host, one worker at a time, delay between requests, obey robots.txt.'],
      o: { fr: { s: 'good', sub: 'back queues: one host each' }, note: { t: 'host → back queue → single worker + delay · robots.txt cached' } } },
    { tag: 'STEP 3', n: 'Priority', h: 'Deep dive: priority and freshness',
      p: ['**Front queues** handle priority: a **prioritiser** computes each URL’s priority (PageRank, traffic, update frequency) and puts it in one of n front queues (high to low); a **queue selector** picks front queues with a bias toward high priority, then routes URLs to the politeness back queues. **Freshness**: pages change, so recrawl them based on their update history, prioritising important and frequently changing pages.', 'The frontier is too large for memory (hundreds of millions of URLs): keep most on disk with in-memory buffers for enqueue/dequeue.'],
      c: ['key', 'Front queues prioritise, back queues ensure politeness; recrawl by change rate; frontier mostly on disk.'],
      table: [['Frontier part', 'Role'], ['Prioritiser + front queues', 'Importance'], ['Router + back queues', 'Politeness (per host)'], ['Recrawl scheduler', 'Freshness'], ['Disk + memory buffers', 'Scale']],
      o: { note: { t: 'Prioritiser → front queues (f1..fn) → back queues (b1..bm per host)' } } },
    { tag: 'STEP 3', n: 'Downloader', h: 'Deep dive: the HTML downloader',
      p: ['**Robots.txt**: download and cache per host; respect disallowed paths. **Performance**: distributed crawl across many servers (URL space partitioned by host hash); **DNS cache** (DNS resolution can take 10–200 ms and resolvers are often synchronous: cache host → IP); **locality** (crawl servers close to website hosts geographically); **short timeouts** (do not wait for slow servers).', '**Robustness**: consistent hashing to distribute load among downloaders; save crawl state and data so failures do not lose progress; exception handling for malformed pages; data validation.'],
      c: ['tip', 'Cache robots.txt and DNS, distribute by host hash, short timeouts, checkpoint state.'],
      o: { dl: { s: 'good', sub: 'DNS cache · timeouts · robots cache' }, note: { t: 'partition by hash(host) across crawler servers' } } },
    { tag: 'STEP 3', n: 'Dedup', h: 'Deep dive: duplicates and traps',
      p: ['About 30% of pages are duplicates. **Content seen?**: compare a hash/checksum of the page instead of the full content; near-duplicates use **simhash** or minhash fingerprints. **URL seen?**: a **Bloom filter** or hash table of visited URLs (with false positives meaning a few URLs are wrongly skipped). Normalise URLs before checking (lowercase host, remove fragments, sort query parameters).', '**Spider traps** (infinite URL spaces like calendars `…/2026/12/03/…`) are handled with maximum URL length, depth limits, per-host page caps and manual blacklists. Filter **data noise** (ads, spam, code snippets).'],
      c: ['key', 'Hash/simhash for content dedup, Bloom filter for URL dedup, limits and blacklists for traps.'],
      o: { seen: { s: 'good', p: '30% duplicates dropped' }, urlseen: { s: 'good', p: 'Bloom filter, 1% FP' }, note: { t: 'Trap: /calendar/2026/12/03/… → max depth, per-host cap' } } },
    { tag: 'STEP 4', n: 'Wrap up', h: 'Step 4: wrap up',
      p: ['Extensibility: plug in new modules (PNG downloader for images, web monitor for copyright). Further topics (Xu): **server-side rendering** (JavaScript-generated links need a headless browser), **filter unwanted pages** (anti-spam), **database replication and sharding** for the data layer, **horizontal scaling** (stateless crawl servers), **availability, consistency, reliability**, and **analytics** for fine-tuning.'],
      c: ['tip', 'Close with JS rendering, spam filtering, scaling the data layer and extensibility.'],
      o: { note: { t: 'Headless rendering · spam filtering · sharded storage · analytics' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: web crawler',
      table: [['Concern', 'Solution'], ['Scale', '400–800 pages/s, distributed by host'], ['Politeness', 'Per-host back queues, delays, robots.txt'], ['Priority', 'Front queues by importance'], ['Freshness', 'Recrawl by change rate'], ['Dedup', 'Hash/simhash content, Bloom filter URLs'], ['Robustness', 'Timeouts, checkpoints, trap limits']],
      c: ['key', 'The URL frontier (priority + politeness + freshness) is the heart of the crawler.'],
      o: { note: { t: 'Open on board to sketch the full crawl loop.' } } },
  ],
  code: { title: 'PYTHON · POLITE FRONTIER (BACK QUEUES PER HOST) + URL NORMALISATION', src: `import heapq, time
from collections import defaultdict, deque
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode

def normalise(url):
    s = urlsplit(url)
    q = urlencode(sorted(parse_qsl(s.query)))
    return urlunsplit((s.scheme.lower(), s.netloc.lower(), s.path or "/", q, ""))   # drop #fragment

class PoliteFrontier:
    def __init__(self, delay=1.0):
        self.queues = defaultdict(deque)        # host → FIFO back queue
        self.ready = []                         # heap of (next_allowed_time, host)
        self.delay, self.seen = delay, set()    # seen: use a Bloom filter at real scale
    def add(self, url):
        url = normalise(url)
        if url in self.seen: return
        self.seen.add(url)
        host = urlsplit(url).netloc
        if not self.queues[host]: heapq.heappush(self.ready, (time.time(), host))
        self.queues[host].append(url)
    def next(self):
        t, host = heapq.heappop(self.ready)
        time.sleep(max(0, t - time.time()))     # per-host delay
        url = self.queues[host].popleft()
        if self.queues[host]: heapq.heappush(self.ready, (time.time() + self.delay, host))
        return url` },
  quiz: [
    ['Why does naive BFS make a crawler impolite?', ['It is slow', 'Many links point to the same host, causing many concurrent requests to it', 'It ignores robots.txt', 'It uses DFS'], 1, 'Internal links.'],
    ['Which structure quickly checks if a URL was already seen at massive scale?', ['B-tree', 'Bloom filter', 'Trie', 'Linked list'], 1, 'Probabilistic set.'],
    ['How are spider traps mitigated?', ['More threads', 'Max URL length, depth limits, per-host caps and blacklists', 'Bigger queues', 'Ignoring robots.txt'], 1, 'Limits.'],
  ],
},
};
