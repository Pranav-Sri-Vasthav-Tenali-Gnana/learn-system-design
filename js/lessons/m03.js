// Module 03 · Caching & CDNs (SDI1 ch.1, DDIA ch.3/11). Original text; books cited as further reading.
export default {
'caching-basics': {
  min: 15, ref: 'SDI1 ch.1 · DDIA ch.3',
  learn: ['Explain why caching works: locality and skew', 'Compute effective latency and database load from the hit ratio', 'Know the cache layers from browser to database', 'Decide what is worth caching and for how long', 'Recognise the costs: staleness, memory, complexity'],
  met: ['Hit ratio', 'Avg latency', 'DB reads/s', 'DB CPU'],
  nodes: {
    users: { k: 'user', x: 90, y: 260, l: 'Users', sub: '20k reads/s' },
    app: { x: 320, y: 260, l: 'App servers', i: 'server', w: 160 },
    cache: { x: 560, y: 140, l: 'Cache', i: 'bolt', sub: 'Redis, in memory', w: 170 },
    db: { k: 'db', x: 800, y: 260, l: 'Database', i: 'db', sub: 'disk + buffer pool', w: 170, v: 95 },
    layers: { k: 'chips', x: 560, y: 440, w: 420, l: 'CACHE LAYERS', c: ['browser', 'CDN edge', 'reverse proxy', 'app (local)', 'distributed cache', 'DB buffer pool', 'OS page cache'] },
    note: { k: 'text', x: 880, y: 450, w: 220, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Hot reads', h: 'The same data, read over and over',
      p: ['A product page is read 20,000 times per second, but the catalogue changes a few times per minute. Every read runs the same queries against the database, which is pinned at 95% CPU and adds 30–80 ms to every page. Most of that work recomputes answers the database already gave a moment ago.', 'A **cache** keeps copies of recently or frequently used data in a faster store (usually memory) close to where it is needed, so repeated reads skip the slow path.'],
      c: ['key', 'A cache trades memory and some freshness for speed and reduced load on the source of truth.'],
      show: ['users', 'app', 'db', 'note'], o: { note: { t: 'Same 2% of products get 80% of views; DB recomputes them every time' } }, f: [['users', 'app', 'acc2', ''], ['app', 'db', 'bad', '20k queries/s']], m: ['0%', '!60 ms', '!20k', '!95%'] },
    { tag: 'CONCEPT', n: 'Why it works', h: 'Why caching works: locality and skew',
      p: ['Real access patterns are far from uniform. **Temporal locality**: something read now is likely to be read again soon (a trending post). **Skew**: a small fraction of items receives most of the traffic; popularity often follows a power law (Zipf), so the top 1% of items might receive 50% of reads. A cache that holds only the hot items can absorb most of the traffic.', 'If access were uniform over a huge dataset, a cache holding 1% of items would hit only 1% of the time. Caches are effective because the world is skewed.'],
      c: ['key', 'Skewed access is what makes small caches effective. Measure your skew before sizing a cache.'],
      add: ['cache'], o: { cache: { s: 'good', p: 'hot 2% of items' }, note: { t: 'Zipf: rank-1 item gets ~10× the reads of rank-10' } }, f: [['users', 'app', 'acc2', ''], ['app', 'cache', 'good', 'hit'], ['app', 'db', 'dim', 'miss']] },
    { tag: 'THEORY', n: 'Hit ratio maths', h: 'Theory: hit ratio, effective latency and load',
      p: ['If the **hit ratio** is h, a hit costs t_hit and a miss costs t_miss (which includes the cache check plus the database), the average latency is **h × t_hit + (1 − h) × t_miss**. With h = 0.9, a 1 ms cache and a 50 ms database, the average is 0.9 + 5.1 = 6 ms instead of 50 ms.',
        'The load on the database is **(1 − h) × read rate**. Going from 90% to 99% hits does not sound like much, but it cuts database reads by **10×** (from 10% to 1% of traffic). The last few percent of hit ratio matter most for the backend.'],
      c: ['tip', 'Think in miss ratio: 90% → 99% hits means 10% → 1% misses, a 10× reduction in database load.'],
      table: [['Hit ratio', 'Avg latency (1 ms / 50 ms)', 'DB reads of 20k/s'], ['0%', '50 ms', '20,000/s'], ['80%', '10.8 ms', '4,000/s'], ['90%', '5.9 ms', '2,000/s'], ['99%', '1.5 ms', '200/s']],
      o: { cache: { p: '90% hits' }, db: { v: 25 }, note: { t: 'avg = h·1 ms + (1−h)·50 ms · DB load = (1−h)·20k' } }, m: ['+90%', '+5.9 ms', '+2k', '+25%'] },
    { tag: 'CONCEPT', n: 'Layers', h: 'Caches are everywhere: the layers',
      p: ['A single page view can be served from many layers: the **browser cache** (HTTP Cache-Control headers), a **CDN edge** near the user, a **reverse proxy** in front of the app (NGINX, Varnish), an **in-process cache** inside each app server, a **distributed cache** shared by all servers (Redis, Memcached), the database’s **buffer pool**, and the operating system’s **page cache** under it.', 'Closer layers are faster and cheaper per hit but hold less and are harder to invalidate. Most designs combine several: static assets at the browser and CDN, API responses in a distributed cache, hot rows in the buffer pool.'],
      c: ['tip', 'Cache as close to the user as freshness allows. Each layer you can hit saves all the layers behind it.'],
      add: ['layers'], o: { layers: { hl: [0, 1, 4, 5] }, note: { t: 'Browser (0 ms) → CDN (10 ms) → app/Redis (1 ms in DC) → DB buffer pool → disk' } } },
    { tag: 'CONCEPT', n: 'What to cache', h: 'What is worth caching?',
      p: ['Good candidates are read often, changed rarely, expensive to compute, and tolerant of slight staleness: product details, user profiles, rendered fragments, configuration, results of expensive aggregations, session data, permission checks. Poor candidates: data that changes on every request, data read once (cold archives), and values where staleness is dangerous (account balance shown before a transfer).', 'Cache at the right granularity. Caching whole pages maximises savings but is invalidated by any change and cannot be personalised; caching individual objects is reusable across pages but needs more lookups.'],
      c: ['key', 'Cache data that is hot, expensive and tolerant of brief staleness. Decide staleness tolerance per data type.'],
      hide: ['layers'], o: { note: { t: 'Yes: profiles, product data, fragments · No: balances at checkout, one-off reads' } } },
    { tag: 'CONCEPT', n: 'Local vs distributed', h: 'Local (in-process) vs distributed caches',
      p: ['An **in-process cache** (a hash map with eviction inside each app server) is the fastest possible: nanoseconds, no network. But each server has its own copy (duplicated memory, lower hit ratio per server), the copies disagree after updates, and they are empty after every deploy.', 'A **distributed cache** (Redis, Memcached) is shared by all servers: one copy, consistent across servers, survives app deploys, but costs a network round trip (~0.2–1 ms) and is another system to operate. Many systems use both: a small local cache for the very hottest keys in front of a shared distributed cache.'],
      c: ['tip', 'Local cache for ultra-hot, rarely changing data; distributed cache for shared data. Combine as a two-level cache when needed.'],
      table: [['', 'In-process', 'Distributed'], ['Latency', '~100 ns', '~0.5 ms'], ['Consistency across servers', 'Each differs', 'One copy'], ['Survives deploys', 'No', 'Yes'], ['Memory', 'Duplicated per server', 'Shared, scalable']],
      o: { app: { sub: 'local LRU: 10k keys' }, note: { t: 'L1: in-process (ns) → L2: Redis (sub-ms) → DB (ms)' } } },
    { tag: 'PROBLEM', n: 'Costs', h: 'The costs of caching',
      p: ['**Staleness**: a cached value may be out of date until it expires or is invalidated. **Consistency bugs**: race conditions between updates and cache fills can leave wrong values in the cache indefinitely (lesson 4). **Cold starts**: an empty cache after a restart sends all traffic to the database at once (lesson 5). **Memory cost** and another system to run.', 'There is also a subtle dependency risk: once the database is sized for a 99% hit ratio, the cache is no longer optional. If the cache fails, the database receives 100× its normal load and falls over.'],
      c: ['warn', 'A cache you rely on for capacity is a critical dependency. Plan for its failure and its cold start.'],
      o: { cache: { s: 'bad', badge: 'RESTART' }, db: { s: 'bad', v: 100 }, note: { t: 'Cache empty → 20k reads/s hit a DB sized for 200/s' } }, f: [['users', 'app', 'acc2', ''], ['app', 'db', 'bad', '20k/s']], m: ['!0%', '!timeouts', '!20k', '!100%'] },
    { tag: 'SOLUTION', n: 'TTL basics', h: 'Expiry: the simplest freshness control',
      p: ['Give every entry a **time to live (TTL)**: after it expires, the next read misses and reloads from the source. TTL bounds staleness (“at most 60 s old”) and also garbage-collects entries that are no longer needed. Choose TTLs per data type: seconds for stock levels, minutes for product descriptions, hours for configuration.', 'TTL alone is often enough. When fresher data is needed, combine TTL with explicit invalidation on writes, keeping the TTL as a safety net in case an invalidation is missed.'],
      c: ['tip', 'Always set a TTL, even when you also invalidate explicitly. It bounds the damage of missed invalidations.'],
      o: { cache: { s: 'good', badge: null, p: 'TTL 60 s' }, db: { s: '', v: 25 }, note: { t: 'product:42 → TTL 300 s · stock:42 → TTL 5 s · config → TTL 1 h' } }, f: [['users', 'app', 'acc2', ''], ['app', 'cache', 'good', 'hit 90%'], ['app', 'db', 'dim', 'miss 10%']], m: ['90%', '5.9 ms', '2k', '25%'] },
    { tag: 'CASE', n: 'Product page', h: 'Case: caching a product page',
      p: ['Static assets (images, JS, CSS) are cached by the browser and CDN with long TTLs and versioned file names. Product details are cached in Redis for 5 minutes and invalidated when the catalogue changes. Price and stock are cached for 5 seconds because sellers update them often. Personal parts (cart count, recommendations) are fetched separately and not cached at the page level.', 'Result: 95% of product data reads hit Redis, database CPU drops from 95% to 15%, and p50 page time falls from 80 ms to 12 ms.'],
      c: ['key', 'Mix layers and TTLs by data type. Cache shared data aggressively; fetch personal data separately.'],
      show: ['users', 'app', 'cache', 'db', 'layers', 'note'], o: { layers: { hl: [0, 1, 4] }, cache: { p: '95% hits' }, db: { v: 15 }, note: { t: 'Static: CDN · product: Redis 5 min · price: 5 s · personal: no page cache' } }, m: ['+95%', '+3.5 ms', '+1k', '+15%'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: caching fundamentals',
      table: [['Idea', 'Takeaway'], ['Why it works', 'Locality and skew'], ['Effective latency', 'h·t_hit + (1−h)·t_miss'], ['DB load', '(1 − h) × reads; 99% vs 90% = 10× less'], ['Layers', 'Browser, CDN, proxy, local, distributed, DB, OS'], ['What to cache', 'Hot, expensive, staleness-tolerant'], ['Costs', 'Staleness, races, cold starts, critical dependency'], ['TTL', 'Always set one']],
      c: ['key', 'Caches turn skew into speed. Size by hit ratio, bound staleness with TTLs, and plan for the cache failing.'],
      o: { note: { t: 'Next: who fills and updates the cache? Cache patterns.' } } },
  ],
  code: { title: 'PYTHON · HIT RATIO VS CACHE SIZE (ZIPF)', src: `import random, bisect
from collections import OrderedDict

def zipf_sampler(n, s=1.0):
    weights = [1 / (k ** s) for k in range(1, n + 1)]
    total, acc, cdf = sum(weights), 0, []
    for w in weights:
        acc += w / total; cdf.append(acc)
    return lambda: bisect.bisect_left(cdf, random.random())

def hit_ratio(cache_size, n_keys=100_000, requests=200_000, s=1.0):
    sample, cache, hits = zipf_sampler(n_keys, s), OrderedDict(), 0
    for _ in range(requests):
        k = sample()
        if k in cache: hits += 1; cache.move_to_end(k)
        else:
            cache[k] = True
            if len(cache) > cache_size: cache.popitem(last=False)   # LRU
    return hits / requests

for size in (100, 1_000, 10_000):
    h = hit_ratio(size)
    print(f"cache {size:>6} of 100k keys: hit {h:.0%}  avg {h*1 + (1-h)*50:.1f} ms")` },
  quiz: [
    ['Why can a cache holding 1% of items serve far more than 1% of reads?', ['Caches compress data', 'Access is skewed: a few hot items get most reads', 'Databases are slow', 'TTLs are short'], 1, 'Skew and locality.'],
    ['Hit ratio rises from 90% to 99%. Database reads fall by about…', ['9%', '2×', '10×', '99×'], 2, 'Misses go from 10% to 1%.'],
    ['Why should you set a TTL even when you invalidate on writes?', ['TTLs make caches faster', 'It bounds staleness if an invalidation is missed', 'Redis requires it', 'It increases hit ratio'], 1, 'Safety net.'],
  ],
},

'cache-patterns': {
  min: 15, ref: 'SDI1 ch.1 · DDIA ch.3',
  learn: ['Implement cache-aside (lazy loading) correctly', 'Compare read-through, write-through, write-around and write-behind', 'Know which pattern risks stale data or data loss', 'Choose a pattern per data type', 'Handle cache failures gracefully'],
  met: ['Pattern', 'Read latency', 'Write latency', 'Risk'],
  nodes: {
    app: { x: 160, y: 260, l: 'App', i: 'server', w: 140 },
    cache: { x: 470, y: 150, l: 'Cache', i: 'bolt', w: 150 },
    db: { k: 'db', x: 470, y: 380, l: 'Database', i: 'db', w: 160 },
    lib: { x: 470, y: 260, l: 'Cache layer', i: 'layers', sub: 'library / provider', w: 170, t2: 'service' },
    q: { x: 760, y: 260, l: 'Write buffer', i: 'layers', sub: 'async flush', w: 160, t2: 'queue' },
    note: { k: 'text', x: 800, y: 440, w: 280, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Who fills it?', h: 'Who loads the cache, and who updates it?',
      p: ['A cache is a copy. Every design must answer two questions: on a **read miss**, who fetches the data from the database and puts it in the cache? On a **write**, which gets updated first (cache or database), and is the other updated, invalidated or left to expire?', 'The answers define the classic **caching patterns**. They differ in read latency, write latency, consistency and what happens when something fails between the two steps.'],
      c: ['key', 'Caching patterns are rules for keeping two copies (cache and database) close enough to correct.'],
      show: ['app', 'cache', 'db', 'note'], o: { note: { t: 'Reads: who fills on a miss? Writes: update, invalidate or ignore the cache?' } }, m: ['—', '—', '—', '—'] },
    { tag: 'CONCEPT', n: 'Cache-aside', h: 'Cache-aside (lazy loading)',
      p: ['The application manages the cache explicitly. **Read**: look in the cache; on a hit, return it; on a miss, read from the database, store the result in the cache with a TTL, then return it. **Write**: update the database, then **delete** the cache entry (so the next read reloads fresh data).', 'It is the most common pattern because it is simple, only caches what is actually read, and tolerates cache failure (if the cache is down, the app reads the database directly). The first read after each expiry or invalidation pays the miss penalty.'],
      c: ['key', 'Cache-aside: read → cache, else DB then fill. Write → DB, then delete the cache key.'],
      o: { note: { t: 'GET: cache → miss → DB → SET key TTL · UPDATE: DB → DEL key' } }, f: [['app', 'cache', 'acc2', '1 get'], ['app', 'db', 'good', '2 miss: read'], ['app', 'cache', 'good', '3 set']], m: ['cache-aside', '1 ms / 50 ms', 'DB + DEL', 'brief staleness'] },
    { tag: 'THEORY', n: 'Delete vs update', h: 'Theory: why delete rather than update on write?',
      p: ['It is tempting to write the new value into the cache after updating the database. But with concurrent writers, the database and cache updates can interleave: writer A updates the DB to 1, writer B updates the DB to 2, B sets the cache to 2, A sets the cache to 1. Now the cache says 1 forever while the database says 2.',
        'Deleting is **idempotent and order-insensitive**: whichever writer deletes last, the next read reloads the current database value. Updates require ordering; deletes do not. A race remains between a slow reader filling an old value and a writer deleting (lesson 4 covers it), but it is much narrower and bounded by the TTL.'],
      c: ['warn', 'Concurrent “update the cache” writes can leave a permanently wrong value. Prefer delete-on-write plus TTL.'],
      table: [['Time', 'Writer A', 'Writer B', 'Cache'], ['t1', 'DB ← 1', '', 'old'], ['t2', '', 'DB ← 2', 'old'], ['t3', '', 'cache ← 2', '2'], ['t4', 'cache ← 1', '', '1 (wrong!)']],
      o: { note: { t: 'Delete is idempotent: last delete wins, next read loads truth' } } },
    { tag: 'CONCEPT', n: 'Read-through', h: 'Read-through',
      p: ['Same idea as cache-aside, but the **cache layer** (a library or a caching service) loads missing data itself using a loader you configure; the application only ever talks to the cache. This centralises the loading logic and makes it easy to add request coalescing (one load per key, lesson 5).', 'Examples: caching libraries with loader functions (Caffeine, Guava, many ORMs’ second-level caches), and managed services that sit in front of a database. The trade-off is less control in the application and a cache that must know how to reach the database.'],
      c: ['tip', 'Read-through moves the miss-handling code into the cache layer: one place to get it right.'],
      add: ['lib'], o: { note: { t: 'app → cache.get(key) → (miss) loader(key) → DB' } }, f: [['app', 'lib', 'acc2', 'get'], ['lib', 'cache', 'good', ''], ['lib', 'db', 'good', 'on miss']], m: ['read-through', '1 ms / 50 ms', 'DB + DEL', 'brief staleness'] },
    { tag: 'CONCEPT', n: 'Write-through', h: 'Write-through',
      p: ['Every write goes to the cache **and** the database synchronously, through the cache layer: the write completes only when both have it. Reads after a write always find fresh data in the cache, which suits read-after-write workloads (a user editing their profile).', 'Costs: writes are slower (two writes on the critical path), the cache fills with data that may never be read, and you still need a strategy for failures between the two writes. It is often combined with read-through.'],
      c: ['tip', 'Write-through keeps the cache fresh for recently written data at the cost of slower writes.'],
      o: { note: { t: 'write → cache + DB (both) → ack · reads always hit fresh data' } }, f: [['app', 'lib', 'acc2', 'write'], ['lib', 'cache', 'good', '1 set'], ['lib', 'db', 'good', '2 write']], m: ['write-through', '+1 ms', '!cache + DB', 'cache churn'] },
    { tag: 'CONCEPT', n: 'Write-around', h: 'Write-around',
      p: ['Writes go straight to the database and **bypass** the cache (optionally deleting any cached copy). The cache fills only from reads. This avoids filling the cache with data that is written once and rarely read (logs, bulk imports, old records).', 'The downside is that a read immediately after a write misses and pays the database latency. Cache-aside with delete-on-write is effectively write-around.'],
      c: ['tip', 'Write-around keeps write-heavy, rarely read data out of the cache.'],
      hide: ['lib'], o: { note: { t: 'write → DB only · next read misses, then fills' } }, f: [['app', 'db', 'good', 'write'], ['app', 'cache', 'dim', 'reads only']], m: ['write-around', '1 ms / 50 ms', 'DB only', 'first read slow'] },
    { tag: 'CONCEPT', n: 'Write-behind', h: 'Write-behind (write-back)',
      p: ['Writes go to the cache only and are acknowledged immediately; the cache layer **flushes** them to the database later, asynchronously and often in batches. Writes become very fast and the database sees far fewer, batched writes, which is useful for counters, metrics, view counts and game state.', 'The danger is **data loss**: if the cache node dies before flushing, acknowledged writes are gone. Use it only for data you can afford to lose or reconstruct, or make the buffer durable (replicated, with a write-ahead log).'],
      c: ['warn', 'Write-behind acknowledges writes that are not yet durable. Use it only where losing recent writes is acceptable.'],
      add: ['q'], o: { q: { s: 'hot', p: '5,000 pending' }, note: { t: 'like count: INCR in cache (fast) → flush every 5 s to DB in batches' } }, f: [['app', 'cache', 'acc2', 'write (ack)'], ['cache', 'q', 'acc2', 'buffer'], ['q', 'db', 'good', 'batch flush']], m: ['write-behind', '1 ms', '+1 ms', '!data loss'] },
    { tag: 'TRADE-OFF', n: 'Compare', h: 'Choosing a pattern',
      p: ['Most systems use **cache-aside with delete-on-write and a TTL** for general entity data, because it is simple and degrades gracefully. Add **read-through** when you want loading logic centralised. Use **write-through** when reads immediately follow writes and freshness matters. Use **write-around** for write-heavy data that is rarely read. Reserve **write-behind** for high-rate counters and aggregates where small losses are acceptable.', 'Different data in the same system can use different patterns.'],
      c: ['key', 'Default: cache-aside + delete on write + TTL. Choose other patterns per data type for specific needs.'],
      table: [['Pattern', 'Read miss', 'Write path', 'Main risk'], ['Cache-aside', 'App loads', 'DB, then delete', 'Brief staleness, races'], ['Read-through', 'Cache loads', 'DB, then delete', 'Same; less app control'], ['Write-through', 'Cache loads', 'Cache + DB sync', 'Slower writes, churn'], ['Write-around', 'App/cache loads', 'DB only', 'Miss after write'], ['Write-behind', 'Cache', 'Cache, flush later', 'Data loss']],
      hide: ['q'], o: { note: { t: 'Default: cache-aside · counters: write-behind · profiles: write-through' } }, f: [] },
    { tag: 'CASE', n: 'Cache down', h: 'Case: what happens when the cache is down?',
      p: ['With cache-aside, a cache outage turns every read into a database read. If the database was sized for the miss traffic only, it will be overwhelmed. Protect it: set short timeouts on cache calls (fail fast, do not wait 5 s for a dead cache), use a **circuit breaker** to skip the cache when it is failing, and limit concurrent database reads (bulkhead) so excess requests fail fast or get a degraded response.', 'With write-through and write-behind, a cache outage can block or lose writes, so those patterns need a replicated, highly available cache.'],
      c: ['warn', 'Design the cache-down path explicitly: timeouts, circuit breaker, limits on DB fallback load.'],
      o: { cache: { s: 'bad', badge: 'DOWN' }, db: { s: 'hot', p: 'protected by limits' }, note: { t: 'cache timeout 20 ms · breaker opens · DB fallback limited to 2k req/s · rest degraded' } }, f: [['app', 'cache', 'bad', 'timeout'], ['app', 'db', 'good', 'limited fallback']], m: ['cache-aside', '!50 ms', 'DB', 'DB overload'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: caching patterns',
      table: [['Pattern', 'Use for'], ['Cache-aside', 'General-purpose default'], ['Read-through', 'Centralised loading, coalescing'], ['Write-through', 'Read-after-write freshness'], ['Write-around', 'Write-heavy, rarely read data'], ['Write-behind', 'Counters, metrics (loss-tolerant)'], ['Writes', 'Delete, do not update, cached values'], ['Failures', 'Timeouts, breakers, DB protection']],
      c: ['key', 'Know who loads on a miss and what a write does to the cache. Delete on write, always set a TTL, and plan the cache-down path.'],
      show: ['app', 'cache', 'db', 'note'], o: { cache: { s: '', badge: null }, db: { s: '', p: null }, note: { t: 'Next: what to evict when the cache is full.' } }, f: [['app', 'cache', 'acc2', ''], ['app', 'db', 'good', '']] },
  ],
  code: { title: 'PYTHON · CACHE-ASIDE WITH DELETE-ON-WRITE', src: `import json
import redis
r = redis.Redis(socket_timeout=0.02)        # fail fast if the cache is slow or down
TTL = 300

def get_product(pid, db):
    key = f"product:{pid}"
    try:
        raw = r.get(key)
        if raw is not None:
            return json.loads(raw)                    # hit
    except redis.RedisError:
        pass                                          # cache down: fall through to DB
    row = db.fetch_one("SELECT * FROM products WHERE id = %s", pid)   # miss
    try:
        r.set(key, json.dumps(row), ex=TTL)           # fill with a TTL
    except redis.RedisError:
        pass
    return row

def update_price(pid, price, db):
    db.execute("UPDATE products SET price = %s WHERE id = %s", price, pid)
    r.delete(f"product:{pid}")                        # delete, don't update` },
  quiz: [
    ['In cache-aside, what does a write typically do?', ['Update only the cache', 'Update the database, then delete the cache entry', 'Write the cache and flush later', 'Nothing'], 1, 'Next read reloads fresh data.'],
    ['Which pattern risks losing acknowledged writes?', ['Cache-aside', 'Write-through', 'Write-behind', 'Write-around'], 2, 'Writes are flushed later.'],
    ['Why prefer deleting over updating the cache on writes?', ['Deletes are faster', 'Concurrent updates can leave a stale value; deletes are order-insensitive', 'Redis cannot update', 'Updates break TTLs'], 1, 'Idempotent and race-tolerant.'],
  ],
},

'eviction-policies': {
  min: 14, ref: 'SDI1 ch.1 · Redis eviction docs',
  learn: ['Explain why eviction is needed and when it happens', 'Compare LRU, LFU, FIFO, random and TTL-based eviction', 'Recognise scan pollution and popularity shifts', 'Know modern policies: segmented LRU, TinyLFU, ARC', 'Configure Redis maxmemory policies'],
  met: ['Policy', 'Hit ratio', 'After scan', 'After shift'],
  nodes: {
    req: { k: 'user', x: 90, y: 260, n: 2, l: 'Requests', sub: 'Zipf keys' },
    cache: { x: 380, y: 260, l: 'Cache (full)', i: 'bolt', sub: '100 slots', w: 180, v: 100 },
    keys: { k: 'chips', x: 720, y: 150, w: 360, l: 'CACHE CONTENTS (most → least recent)', c: ['k7', 'k1', 'k3', 'k9', 'k2', 'k15', 'k4', 'k30'] },
    out: { k: 'chips', x: 720, y: 330, w: 360, l: 'EVICTED', c: ['—'] },
    note: { k: 'text', x: 720, y: 460, w: 360, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Full cache', h: 'The cache is full. Something has to go.',
      p: ['Memory is finite. When a new item must be cached and the cache is full, one existing item must be **evicted**. The **eviction policy** decides which one, and it largely determines the hit ratio for a given cache size.', 'The ideal policy would evict the item that will be needed furthest in the future (Belady’s optimal algorithm). Real policies cannot see the future, so they guess from the past: how recently, how often, or in what order items were used. Try them all in the **Cache & eviction** simulator.'],
      c: ['key', 'Eviction policy = a prediction of which item you will need least. Better predictions mean more hits for the same memory.'],
      show: ['req', 'cache', 'keys', 'note'], o: { note: { t: 'Optimal (Belady): evict the item used furthest in the future. Needs a crystal ball.' } }, m: ['—', '—', '—', '—'] },
    { tag: 'CONCEPT', n: 'LRU', h: 'LRU: least recently used',
      p: ['Evict the item that has not been used for the longest time. It exploits **temporal locality**: recently used items are likely to be used again. Implementation: a hash map plus a doubly linked list; on every access move the item to the front; evict from the back. All operations are O(1).', 'LRU is the most common default (Memcached, many libraries) and works well for most workloads where popularity changes over time.'],
      c: ['tip', 'LRU = hash map + doubly linked list. Access moves to the front; evict from the back. O(1).'],
      add: ['out'], o: { keys: { hl: [0] }, out: { c: ['k30'] }, note: { t: 'GET k7 → move to front · insert k99 → evict k30 (least recent)' } }, f: [['req', 'cache', 'acc2', 'k7']], m: ['LRU', '78%', '—', '—'] },
    { tag: 'PROBLEM', n: 'Scan pollution', h: 'Problem: one scan flushes an LRU cache',
      p: ['A nightly report reads every product once. Under LRU, each of those one-time reads becomes the “most recently used” item, pushing out the genuinely hot items. After the scan, the cache is full of items nobody will read again, and the hit ratio collapses until the hot set is reloaded.', 'This is **scan pollution**. It also happens with crawlers, batch exports and cache warming done carelessly.'],
      c: ['warn', 'Pure LRU has no memory of frequency: a single sequential scan can evict everything that matters.'],
      o: { keys: { c: ['s91', 's92', 's93', 's94', 's95', 's96', 's97', 's98'], hl: [], bad: [0, 1, 2, 3, 4, 5, 6, 7] }, out: { c: ['k7', 'k1', 'k3', 'k9', 'k2'] }, cache: { s: 'bad' }, note: { t: 'Scan of 10,000 cold keys → hot keys evicted → hit ratio 78% → 12%' } }, f: [['req', 'cache', 'bad', 'scan']], m: ['LRU', '78%', '!12%', '—'] },
    { tag: 'CONCEPT', n: 'LFU', h: 'LFU: least frequently used',
      p: ['Evict the item with the fewest accesses. Frequently used items stay even if a scan passes through, because one-time reads have a count of 1. LFU captures **popularity** better than recency and resists scans.', 'Its weakness is the past: an item that was very popular yesterday keeps a huge count and stays in the cache after it stops being read (**cache pollution by stale popularity**). Practical LFU implementations **age** counts (halve them periodically, or use a decaying counter, as Redis does) so popularity fades.'],
      c: ['tip', 'LFU resists scans but needs ageing, or yesterday’s hits occupy today’s cache.'],
      o: { keys: { c: ['k7·91', 'k1·80', 'k3·64', 'k9·40', 'k2·33', 'k15·20', 'k4·18', 'k30·9'], hl: [0, 1, 2], bad: [] }, out: { c: ['s91·1', 's92·1'] }, cache: { s: 'good' }, note: { t: 'Scan items have count 1 → evicted first; hot keys survive' } }, f: [['req', 'cache', 'acc2', '']], m: ['LFU', '80%', '+78%', '—'] },
    { tag: 'PROBLEM', n: 'Popularity shift', h: 'Problem: LFU clings to yesterday’s hits',
      p: ['Yesterday’s viral article has a count of 2 million. Today nobody reads it, but its count keeps it in the cache for days, while today’s trending items, with fresh but smaller counts, get evicted. Hit ratio drops after every shift in popularity.', 'LRU handles this well (old items fall to the back quickly) but handles scans badly. Each simple policy fails on a different pattern.'],
      c: ['warn', 'LRU fails on scans; LFU fails on popularity shifts. Real workloads have both.'],
      o: { keys: { c: ['old1·2M', 'old2·900k', 'k7·91', 'k1·80', 'k3·64', 'k9·40', 'k2·33', 'k15·20'], bad: [0, 1], hl: [] }, out: { c: ['new1·12', 'new2·9', 'new3·7'] }, note: { t: 'Trending items evicted; stale giants stay' } }, m: ['LFU', '80%', '78%', '!41%'] },
    { tag: 'CONCEPT', n: 'FIFO & random', h: 'FIFO, random and TTL-based eviction',
      p: ['**FIFO** evicts the oldest inserted item regardless of use. It is simple and cheap (no bookkeeping on reads) but evicts hot items as readily as cold ones. **Random** eviction picks a victim at random; surprisingly, it performs close to LRU on many workloads and needs no per-access bookkeeping. **TTL-based** (volatile) eviction evicts items closest to expiry first.', 'Recent research shows that FIFO with small tweaks (lazy promotion, quick demotion, as in S3-FIFO) can match or beat LRU with much less locking, which matters for very fast multi-threaded caches.'],
      c: ['tip', 'Random and FIFO variants are cheaper than LRU and often almost as good. Measure on your workload.'],
      o: { keys: { c: ['k7', 'k1', 'k3', 'k9', 'k2', 'k15', 'k4', 'k30'], bad: [], hl: [] }, out: { c: ['k30 (oldest in)'] }, note: { t: 'FIFO: oldest insert out · random: any out · volatile-ttl: soonest expiry out' } }, m: ['FIFO', '70%', '15%', '72%'] },
    { tag: 'THEORY', n: 'Modern policies', h: 'Theory: getting the best of both',
      p: ['**Segmented LRU (SLRU)**: new items enter a probation segment; only items hit again are promoted to a protected segment. Scans stay in probation and evict each other, not the hot set. **2Q** and **ARC** (adaptive replacement cache) balance recency and frequency lists and adapt the balance automatically; ARC also keeps “ghost” entries of recently evicted keys to learn from mistakes.',
        '**TinyLFU / W-TinyLFU** (used by the Caffeine library) keeps a compact, ageing frequency sketch of *all* recent keys, including those not in the cache, and admits a new item only if it is more popular than the victim. A small LRU window lets brand-new items prove themselves. It resists scans and adapts to shifts, with near-optimal hit ratios.'],
      c: ['key', 'Modern caches combine recency and frequency (SLRU, ARC, W-TinyLFU) and use admission control, not just eviction.'],
      table: [['Policy', 'Scan resistant', 'Adapts to shifts', 'Cost'], ['LRU', 'No', 'Yes', 'Low'], ['LFU (aged)', 'Yes', 'Slowly', 'Medium'], ['SLRU / 2Q', 'Yes', 'Yes', 'Low'], ['ARC', 'Yes', 'Yes (adaptive)', 'Medium'], ['W-TinyLFU', 'Yes', 'Yes', 'Low (sketch)']],
      o: { note: { t: 'Admission: only cache a new key if it is likely more useful than the one it evicts' } } },
    { tag: 'CONCEPT', n: 'Redis', h: 'Eviction in Redis and Memcached',
      p: ['Redis evicts when `maxmemory` is reached according to `maxmemory-policy`: `allkeys-lru`, `allkeys-lfu`, `volatile-lru`/`volatile-lfu` (only keys with a TTL), `volatile-ttl`, `allkeys-random`, or `noeviction` (writes fail with an error, appropriate when Redis is a primary store rather than a cache). Redis uses **approximate** LRU/LFU: it samples a few keys and evicts the best candidate among them, saving memory.', 'Memcached uses LRU per slab class (memory chunks grouped by item size), with a segmented design to resist scans. Whatever the system, monitor **evictions per second** and **hit ratio**: rising evictions with a falling hit ratio means the cache is too small for the working set.'],
      c: ['tip', 'For a pure cache: allkeys-lru or allkeys-lfu. For a store that must not lose data: noeviction plus alerts.'],
      o: { cache: { sub: 'maxmemory 8gb · allkeys-lfu' }, note: { t: 'CONFIG SET maxmemory-policy allkeys-lfu · watch evicted_keys and keyspace_hits/misses' } }, m: ['allkeys-lfu', '82%', '76%', '70%'] },
    { tag: 'CASE', n: 'Sizing by curve', h: 'Case: sizing a cache with a hit-ratio curve',
      p: ['Record a day of real cache keys, replay it through a simulator at different cache sizes and policies, and plot hit ratio against size (a **miss-ratio curve**). The curve rises steeply, then flattens. Pick the size where extra memory stops buying meaningful hits, and the policy that wins on your trace.', 'One team found that doubling the cache from 32 GB to 64 GB raised hits from 91% to 93%, while switching from LRU to W-TinyLFU at 32 GB reached 94%: a policy change beat a memory purchase.'],
      c: ['key', 'Size caches from measured miss-ratio curves on real traces, and compare policies before buying memory.'],
      o: { note: { t: '32 GB LRU 91% · 64 GB LRU 93% · 32 GB W-TinyLFU 94%' } }, m: ['W-TinyLFU', '+94%', '+90%', '+88%'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: eviction',
      table: [['Policy', 'Evicts', 'Good at', 'Bad at'], ['LRU', 'Least recent', 'Shifting popularity', 'Scans'], ['LFU (aged)', 'Least frequent', 'Stable hot sets, scans', 'Shifts (without ageing)'], ['FIFO / random', 'Oldest / any', 'Cheap, concurrent', 'Ignores usage'], ['SLRU / ARC / TinyLFU', 'Combined signals', 'Both', 'More complex'], ['noeviction', 'Nothing (errors)', 'Primary-store use', 'Pure caching']],
      c: ['key', 'Choose the policy by your workload’s patterns; validate with a hit-ratio curve; monitor evictions and hits.'],
      o: { note: { t: 'Next: keeping cached data correct: invalidation.' } } },
  ],
  code: { title: 'PYTHON · LRU AND LFU IN A FEW LINES', src: `from collections import OrderedDict, defaultdict

class LRU:
    def __init__(self, cap): self.cap, self.d = cap, OrderedDict()
    def get(self, k):
        if k not in self.d: return None
        self.d.move_to_end(k); return self.d[k]          # mark most recent
    def put(self, k, v):
        self.d[k] = v; self.d.move_to_end(k)
        if len(self.d) > self.cap: self.d.popitem(last=False)   # evict least recent

class LFU:                                               # O(n) eviction: fine for a demo
    def __init__(self, cap): self.cap, self.d, self.n = cap, {}, defaultdict(int)
    def get(self, k):
        if k not in self.d: return None
        self.n[k] += 1; return self.d[k]
    def put(self, k, v):
        if k not in self.d and len(self.d) >= self.cap:
            victim = min(self.d, key=self.n.__getitem__); del self.d[victim]
        self.d[k] = v; self.n[k] += 1
    def age(self):                                       # halve counts periodically
        for k in self.n: self.n[k] //= 2` },
  quiz: [
    ['A nightly full-table scan destroys the hit ratio. Which policy family resists this?', ['Pure LRU', 'Frequency-aware policies (LFU with ageing, SLRU, TinyLFU)', 'FIFO', 'No eviction'], 1, 'One-time reads do not displace frequently used items.'],
    ['What is LFU’s classic weakness?', ['It is O(n²)', 'Items that were popular in the past stay too long unless counts age', 'It ignores frequency', 'It cannot be used in Redis'], 1, 'Ageing fixes it.'],
    ['Which Redis policy suits a store that must never silently drop data?', ['allkeys-lru', 'volatile-ttl', 'noeviction', 'allkeys-random'], 2, 'Writes fail instead of evicting.'],
  ],
},

'cache-invalidation': {
  min: 16, ref: 'DDIA ch.11 · Facebook “Scaling Memcache” (NSDI 2013)',
  learn: ['Explain why invalidation is hard', 'Use TTLs, explicit deletes, versioned keys and events', 'Identify the stale-set race in cache-aside and fix it with leases or versions', 'Invalidate across regions and services with change data capture', 'Pick consistency guarantees per data type'],
  met: ['Staleness bound', 'Wrong values', 'Mechanism'],
  nodes: {
    w: { x: 120, y: 120, l: 'Writer', i: 'server', w: 140 },
    r: { x: 120, y: 380, l: 'Reader', i: 'server', w: 140 },
    cache: { x: 460, y: 250, l: 'Cache', i: 'bolt', w: 150 },
    db: { k: 'db', x: 760, y: 120, l: 'Database', i: 'db', w: 160 },
    cdc: { x: 760, y: 380, l: 'CDC stream', i: 'layers', sub: 'binlog / WAL', w: 170, t2: 'stream' },
    inv: { x: 460, y: 440, l: 'Invalidator', i: 'gear', sub: 'consumes changes', w: 170, t2: 'worker' },
    note: { k: 'text', x: 880, y: 250, w: 220, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Two copies', h: 'Two copies of the truth',
      p: ['Once data is cached, it exists in two places: the database (the source of truth) and the cache (a copy). When the database changes, the copy is wrong until it is updated, deleted or expires. **Cache invalidation** is the work of keeping that window short and bounded, and it is famously one of the hard problems in computer science.', 'It is hard because the cache and database are separate systems without a shared transaction, updates and reads happen concurrently, messages can be delayed or lost, and the same data may be cached in many places (many keys, many regions, browsers, CDNs).'],
      c: ['key', 'Every cache is a promise about staleness. Decide what the promise is, then make sure every write keeps it.'],
      show: ['w', 'r', 'cache', 'db', 'note'], o: { note: { t: 'DB: price = 90 · cache: price = 100 (stale until TTL)' } }, f: [['w', 'db', 'good', 'UPDATE price=90'], ['r', 'cache', 'bad', 'reads 100']], m: ['TTL 300 s', '!yes', 'TTL only'] },
    { tag: 'CONCEPT', n: 'TTL', h: 'Strategy 1: expiry (TTL)',
      p: ['The simplest strategy: never invalidate; let each entry expire after a TTL. Staleness is bounded by the TTL and there are no races to reason about. It is ideal when brief staleness is fine (product descriptions, recommendations, public profiles).', 'The trade-off is direct: shorter TTL → fresher data but more misses and database load; longer TTL → more hits but staler data. Add **jitter** (randomise each TTL by ±10%) so entries cached together do not all expire together.'],
      c: ['tip', 'If “at most N seconds stale” is acceptable, a TTL alone is the simplest correct solution.'],
      o: { cache: { p: 'TTL 60 s ± 10%' }, note: { t: 'staleness ≤ TTL · no races · tune TTL vs load' } }, m: ['+60 s', 'bounded', 'TTL'] },
    { tag: 'CONCEPT', n: 'Delete on write', h: 'Strategy 2: delete on write',
      p: ['After writing the database, the writer deletes the affected cache keys; the next reader reloads the new value. Staleness drops to roughly the time between the database commit and the delete, usually milliseconds.', 'The difficulty is knowing **which keys** to delete. One row may appear in many cached objects: the product, the category page, search results, a user’s cart. Missing one leaves it stale until its TTL. Keep keys derived predictably from entities, and keep TTLs as a safety net.'],
      c: ['warn', 'Delete-on-write requires knowing every key that depends on the changed data. Missed keys stay stale until TTL.'],
      o: { cache: { p: 'DEL product:42' }, note: { t: 'UPDATE products … ; DEL product:42, category:7:page:1, search:… ?' } }, f: [['w', 'db', 'good', '1 UPDATE'], ['w', 'cache', 'acc2', '2 DEL key']], m: ['~ms', 'if keys missed', 'delete + TTL'] },
    { tag: 'PROBLEM', n: 'The race', h: 'Problem: the stale-set race in cache-aside',
      p: ['Even with delete-on-write, this interleaving leaves a stale value: 1) Reader misses the cache and reads the **old** value from the database. 2) Writer updates the database to the new value. 3) Writer deletes the cache key (nothing there yet). 4) Reader, slow, now **sets** the cache to the old value it read in step 1. The cache holds the old value until its TTL expires, even though the write finished.', 'The window is small, but at high traffic small windows happen constantly. Facebook’s memcache paper describes this exact race and others at scale.'],
      c: ['warn', 'A slow reader can put back an old value after the writer’s delete. Delete-on-write alone does not prevent it.'],
      table: [['Step', 'Reader', 'Writer', 'Cache'], ['1', 'miss, read DB = old', '', '—'], ['2', '', 'DB ← new', '—'], ['3', '', 'DEL key', '—'], ['4', 'SET key = old', '', 'old (stale!)']],
      o: { cache: { s: 'bad', p: 'old value set after delete' }, note: { t: 'Stale until TTL, though the write is complete' } }, f: [['r', 'db', 'acc2', '1 read old'], ['w', 'db', 'good', '2 write new'], ['w', 'cache', 'acc2', '3 DEL'], ['r', 'cache', 'bad', '4 SET old']], m: ['TTL', '!yes', 'delete + TTL'] },
    { tag: 'SOLUTION', n: 'Leases & versions', h: 'Fixes: leases, versions and delayed double delete',
      p: ['**Leases** (Facebook memcache): on a miss, the cache hands the reader a lease token; a delete invalidates outstanding leases; a later SET with an invalidated token is rejected. The slow reader’s stale SET fails. **Versioned values**: store a version (row version or commit timestamp) with the cached value and only overwrite with a newer version (compare-and-set), so an old version can never replace a newer one.', 'A cheaper heuristic is **delayed double delete**: delete, then delete again after a short delay (e.g. 500 ms) to remove values set by slow readers. It narrows the window without closing it.'],
      c: ['key', 'Use leases or version checks so an old read can never overwrite a newer invalidation.'],
      o: { cache: { s: 'good', p: 'SET rejected: lease invalid' }, note: { t: 'miss → lease L1 · DEL voids L1 · SET with L1 → rejected' } }, f: [['r', 'cache', 'good', 'SET with lease ✗'], ['w', 'cache', 'acc2', 'DEL voids leases']], d: ['+ Lease tokens on miss', '+ Version-checked SETs'], m: ['~ms', '+no', 'leases'] },
    { tag: 'CONCEPT', n: 'Versioned keys', h: 'Strategy 3: versioned keys (never invalidate)',
      p: ['Put a version in the key: `product:42:v17`. A write increments the version stored with the entity (or in a small version map); readers build the key from the current version. Old entries are simply never read again and age out by TTL or eviction. There is nothing to delete, so there are no delete races.', 'This is how static assets are cached forever on CDNs: `app.3f9c2a.js` contains a hash of the content, so a new release has a new name. It costs an extra lookup for the current version (often itself cached briefly) and some wasted memory for old versions.'],
      c: ['tip', 'Content-addressed or versioned keys turn invalidation into “use a new name”. Old entries expire on their own.'],
      o: { cache: { s: '', p: 'product:42:v18 (new key)' }, note: { t: 'version 17 → 18 on write · readers use :v18 · :v17 ages out' } }, m: ['~ms', 'no', 'versioned keys'] },
    { tag: 'CONCEPT', n: 'CDC', h: 'Strategy 4: invalidation from the database’s change log',
      p: ['Instead of trusting every writer (in every service and every script) to delete the right keys, read the database’s own **change log** (MySQL binlog, PostgreSQL WAL) with **change data capture** (e.g. Debezium). An invalidator consumes each committed change and deletes or updates the dependent cache keys, in commit order.', 'Benefits: no write path can forget to invalidate, changes made by migrations or admin tools are covered, and the same stream can invalidate caches in other regions and update search indexes. Facebook’s mcsqueal and many large systems invalidate this way.'],
      c: ['key', 'CDC-driven invalidation makes the database’s commit log the single trigger for cache updates everywhere.'],
      add: ['cdc', 'inv'], o: { cache: { p: null }, note: { t: 'commit → binlog → CDC → invalidator → DEL keys (all regions)' } }, f: [['w', 'db', 'good', 'UPDATE'], ['db', 'cdc', 'acc2', 'binlog'], ['cdc', 'inv', 'acc2', 'change events'], ['inv', 'cache', 'acc2', 'DEL keys']], d: ['+ CDC stream from the database', '+ Central invalidator'], m: ['~100 ms', 'no', 'CDC'] },
    { tag: 'THEORY', n: 'Consistency levels', h: 'Theory: what consistency can a cache give?',
      p: ['A cache in front of a database generally provides **eventual consistency**: after writes stop, the cache converges to the database. Specific guarantees can be added. **Read-your-writes**: after a user writes, their own reads should see it; route that user’s reads to the database (or write-through their own key) for a short period after a write. **Bounded staleness**: TTL guarantees “no older than N seconds”.',
        'For data where any staleness is unacceptable (balances during payment, inventory at checkout), read from the source of truth, or use the cache only as a hint and verify in the database within the transaction.'],
      c: ['key', 'Decide per data type: eventual, bounded staleness, read-your-writes, or bypass the cache for strict reads.'],
      table: [['Data', 'Guarantee', 'Technique'], ['Product description', 'Bounded (5 min)', 'TTL'], ['User’s own profile', 'Read-your-writes', 'Bypass/refresh after write'], ['Price shown', 'Bounded (10 s)', 'Short TTL + CDC'], ['Balance at payment', 'Strong', 'Read DB in transaction']],
      o: { note: { t: 'Cache = eventual. Add guarantees where users would notice.' } } },
    { tag: 'CASE', n: 'Multi-region', h: 'Case: invalidating caches in several regions',
      p: ['A write in us-east must invalidate caches in us-east and eu-west. If the writer deletes keys directly in both regions, the EU replica database may still be behind: an EU reader misses, reads the **old** value from the lagging replica, and fills the EU cache with it.', 'Fix: invalidate each region’s cache from **that region’s** replication stream, after the change has been applied to the local replica, so reloads always see the new value. Facebook used the replication stream for exactly this reason, plus markers for read-your-writes within a region.'],
      c: ['warn', 'In multi-region setups, invalidate each region after its replica has applied the write, or caches refill with old data.'],
      o: { note: { t: 'EU: apply replicated write → then invalidate EU cache (same stream)' } }, f: [['db', 'cdc', 'acc2', 'local replica log'], ['cdc', 'inv', 'acc2', ''], ['inv', 'cache', 'acc2', 'DEL after apply']] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: invalidation strategies',
      table: [['Strategy', 'Staleness', 'Risk'], ['TTL only', '≤ TTL', 'Stale by design'], ['Delete on write', '~ms', 'Missed keys, stale-set race'], ['Leases / versions', '~ms', 'More complexity'], ['Versioned keys', '~0 (new name)', 'Version lookup, memory'], ['CDC invalidation', '~100 ms', 'Pipeline to operate'], ['Bypass for strict data', 'None', 'More DB load']],
      c: ['key', 'Combine: TTL as a safety net, delete or version on write, leases against races, CDC for completeness, bypass for strict reads.'],
      o: { note: { t: 'Next: stampedes, hot keys and cache penetration.' } } },
  ],
  code: { title: 'PYTHON · VERSION-CHECKED CACHE FILL (REDIS LUA)', src: `# Only write a value into the cache if it is newer than what is there.
SET_IF_NEWER = """
local cur = redis.call('HGET', KEYS[1], 'v')
if cur and tonumber(cur) >= tonumber(ARGV[1]) then return 0 end
redis.call('HSET', KEYS[1], 'v', ARGV[1], 'data', ARGV[2])
redis.call('EXPIRE', KEYS[1], ARGV[3])
return 1
"""
set_if_newer = r.register_script(SET_IF_NEWER)

def load_product(pid, db):
    row = db.fetch_one("SELECT data, version FROM products WHERE id = %s", pid)
    set_if_newer(keys=[f"product:{pid}"], args=[row.version, row.data, 300])
    return row.data

# Writers bump the version in the same transaction as the change:
#   UPDATE products SET data = %s, version = version + 1 WHERE id = %s
# A slow reader holding version 17 can never overwrite version 18.` },
  quiz: [
    ['In the cache-aside stale-set race, what puts the old value back?', ['The writer', 'A slow reader that read the old value before the update and sets it after the delete', 'The TTL', 'The database'], 1, 'Leases or version checks prevent it.'],
    ['Why is CDC-based invalidation more complete than invalidating in application code?', ['It is faster', 'Every committed change (from any service, script or migration) flows through the log', 'It needs no TTL', 'It avoids the database'], 1, 'The log sees everything.'],
    ['Static files named app.3f9c2a.js can be cached forever because…', ['CDNs never expire files', 'A new version gets a new name, so old cached copies are simply not requested', 'JavaScript never changes', 'Browsers ignore caching'], 1, 'Content-addressed names.'],
  ],
},

'cache-stampede': {
  min: 15, ref: 'Facebook memcache (NSDI 2013) · Optimal probabilistic cache stampede prevention (VLDB 2015)',
  learn: ['Recognise a cache stampede (thundering herd) and its causes', 'Prevent it with request coalescing, locks, early refresh and jittered TTLs', 'Handle hot keys with replication and local caching', 'Stop cache penetration with negative caching and Bloom filters', 'Warm caches safely after restarts'],
  met: ['DB queries for one key', 'DB CPU', 'p99'],
  nodes: {
    users: { k: 'user', x: 90, y: 260, n: 3, l: '10,000 requests', sub: 'same key' },
    app: { x: 320, y: 260, l: 'App servers', i: 'server', w: 160 },
    cache: { x: 560, y: 140, l: 'Cache', i: 'bolt', sub: 'key expired', w: 170 },
    db: { k: 'db', x: 800, y: 260, l: 'Database', i: 'db', w: 160, v: 30 },
    bloom: { x: 560, y: 400, l: 'Bloom filter', i: 'filter', sub: 'known ids', w: 170, t2: 'cache' },
    note: { k: 'text', x: 880, y: 450, w: 230, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Hot key expires', h: 'A hot key expires',
      p: ['The home page’s “top deals” entry is read 10,000 times per second and takes 400 ms to compute from the database. It has a 60-second TTL. At the moment it expires, every request in flight misses at once, and every one of them goes to the database to recompute the same value.', 'In the 400 ms it takes to compute, about 4,000 identical queries hit the database. It slows down, the computation takes longer, more requests pile up, and the database may fall over. This is a **cache stampede** (also called a thundering herd or dog-piling).'],
      c: ['key', 'Stampede: one expired hot key turns thousands of hits into thousands of identical expensive misses at once.'],
      show: ['users', 'app', 'cache', 'db', 'note'], o: { cache: { s: 'bad', badge: 'EXPIRED' }, db: { s: 'bad', v: 100 }, note: { t: '10k req/s × 0.4 s rebuild = ~4,000 identical DB queries' } }, f: [['users', 'app', 'acc2', ''], ['app', 'cache', 'bad', 'miss ×4,000'], ['app', 'db', 'bad', '×4,000']], m: ['!4,000', '!100%', '!8 s'] },
    { tag: 'SOLUTION', n: 'Coalescing', h: 'Fix 1: request coalescing (single flight)',
      p: ['Within each app server, make concurrent requests for the same missing key share **one** load: the first request starts the database query; others wait for its result (“single flight”, a promise per key). With 50 app servers, at most 50 queries reach the database instead of 4,000.', 'To get down to one query across the whole fleet, use a short **distributed lock** in the cache: the first requester sets `lock:key` with SET NX and a short expiry, recomputes and fills the cache; others briefly wait and retry the cache, or serve a stale value if one is available.'],
      c: ['tip', 'Coalesce per process (single flight) and, for very expensive values, per fleet (a short lock in the cache).'],
      o: { cache: { s: 'hot', badge: 'LOCKED', p: 'one rebuild' }, db: { s: '', v: 35 }, note: { t: 'single flight per server → 50 queries · cache lock → 1 query' } }, f: [['users', 'app', 'acc2', ''], ['app', 'cache', 'acc2', 'wait for fill'], ['app', 'db', 'good', '1 query']], d: ['+ Single-flight per key', '+ SET NX lock'], m: ['+1', '+35%', '+450 ms'] },
    { tag: 'SOLUTION', n: 'Serve stale', h: 'Fix 2: serve stale while revalidating',
      p: ['Keep the old value after its logical expiry (a soft TTL inside the value plus a longer hard TTL in the cache). When a request finds a soft-expired value, it returns the stale value immediately and triggers **one** background refresh. Users never wait for the rebuild, and the database sees one query.', 'HTTP has the same idea built in: `Cache-Control: max-age=60, stale-while-revalidate=300` lets CDNs and browsers serve stale content while refreshing in the background.'],
      c: ['key', 'Stale-while-revalidate hides rebuild latency completely when slightly old data is acceptable.'],
      o: { cache: { s: 'good', badge: 'STALE OK', p: 'serving old value' }, db: { v: 32 }, note: { t: 'soft TTL 60 s, hard TTL 10 min · stale served, 1 background refresh' } }, f: [['users', 'app', 'acc2', ''], ['app', 'cache', 'good', 'stale hit'], ['app', 'db', 'dim', '1 async refresh']], m: ['1', '32%', '+20 ms'] },
    { tag: 'THEORY', n: 'Early refresh', h: 'Theory: probabilistic early expiration',
      p: ['Another approach needs no locks: each reader decides, with a probability that rises as expiry approaches, to refresh the value **early**. A popular formula (XFetch) refreshes when `now − δ × β × ln(random()) ≥ expiry`, where δ is how long the recomputation takes and β ≈ 1 tunes eagerness. Expensive values (large δ) start refreshing earlier.',
        'With many readers, one of them almost always refreshes shortly before expiry, so the key never actually expires under load, and duplicate refreshes are rare. It works across servers without any coordination.'],
      c: ['tip', 'Probabilistic early refresh makes hot keys refresh themselves just before expiry, without locks.'],
      table: [['Approach', 'Coordination', 'User waits?'], ['Single flight', 'Per process', 'Some wait'], ['Distributed lock', 'Cache lock', 'Some wait or stale'], ['Stale-while-revalidate', 'None/lock', 'No'], ['Probabilistic early refresh', 'None', 'Rarely']],
      o: { note: { t: 'refresh if now − δ·β·ln(rand) ≥ expiry' } } },
    { tag: 'PROBLEM', n: 'Mass expiry', h: 'Problem: many keys expiring together',
      p: ['A cache warmed at 09:00 with a fixed 1-hour TTL expires all at once at 10:00. A deploy that restarts every local cache at the same moment does the same. The result is a synchronised wave of misses across many keys, a different kind of stampede.', 'Also dangerous: a **cold cache** after a cache cluster restart. All traffic becomes misses at once.'],
      c: ['warn', 'Synchronised expiry and cold restarts create miss storms across the whole keyspace.'],
      o: { cache: { s: 'bad', badge: '10:00:00', p: '1M keys expire' }, db: { s: 'bad', v: 100 }, note: { t: 'All keys set at 09:00 with TTL 3600 → all expire at 10:00' } }, f: [['users', 'app', 'acc2', ''], ['app', 'db', 'bad', 'miss wave']], m: ['!many', '!100%', '!5 s'] },
    { tag: 'SOLUTION', n: 'Jitter & warm-up', h: 'Fix: jittered TTLs and gradual warm-up',
      p: ['Randomise TTLs (e.g. 3,600 s ± 10%) so keys expire spread over minutes. Roll restarts across cache nodes one at a time. After a cold start, **warm** the cache gradually: replay a sample of recent keys, or route a growing fraction of traffic to the new node, or let a new node read from its predecessor first (Facebook’s “cold cluster warm-up” reads misses from a warm cluster).', 'And rate-limit the fallback: cap how many concurrent database queries the misses may cause, serving degraded responses beyond that.'],
      c: ['tip', 'Jitter TTLs, restart caches gradually, warm cold caches from warm ones, and cap fallback load.'],
      o: { cache: { s: 'good', badge: null, p: 'TTL 3600 ± 360 s' }, db: { s: '', v: 30 }, note: { t: 'expiries spread over 12 minutes · warm-up from a warm cluster' } }, f: [['users', 'app', 'acc2', ''], ['app', 'cache', 'good', 'hits'], ['app', 'db', 'good', 'trickle']], m: ['1', '+30%', '+40 ms'] },
    { tag: 'PROBLEM', n: 'Hot keys', h: 'Problem: one key is too hot for one cache node',
      p: ['A celebrity’s profile or a flash-sale item is read 500,000 times per second. In a distributed cache each key lives on one node, and that node’s CPU or network saturates while the rest of the cluster idles. Adding nodes does not help, because the key does not split.', 'Hot keys also appear for counters (likes on a viral post) and for coordination keys (a global rate-limit counter).'],
      c: ['warn', 'Sharding spreads keys, not load within a key. A single very hot key can saturate one cache node.'],
      o: { cache: { s: 'bad', p: 'node 3: 100% CPU', sub: 'celebrity:1' }, db: { v: 20 }, note: { t: '500k reads/s on one key → one node melts, 9 idle' } }, m: ['1', '20%', '!300 ms'] },
    { tag: 'SOLUTION', n: 'Hot key fixes', h: 'Fixes for hot keys',
      p: ['**Local caching**: keep the hottest keys in each app server’s memory for a second or two; 50 servers each asking once per second is 50 cache reads per second instead of 500,000. **Key replication**: store copies under `key#1 … key#N` on different nodes and read a random copy. **Detect** hot keys automatically (client-side sampling, or Redis `--hotkeys` with LFU) so these measures apply only where needed.', 'For hot **write** keys (counters), split the counter into N shards and sum them on read, or aggregate locally and flush periodically (write-behind).'],
      c: ['key', 'Hot reads: local L1 cache or replicated keys. Hot writes: sharded counters or local aggregation.'],
      o: { cache: { s: 'good', p: 'key#1..#8 on 8 nodes' }, app: { sub: 'L1 cache, 1 s TTL' }, note: { t: 'L1 absorbs 99.99% · replicas spread the rest' } }, m: ['1', '20%', '+15 ms'] },
    { tag: 'CONCEPT', n: 'Penetration', h: 'Cache penetration: misses that are never cached',
      p: ['Requests for keys that **do not exist** (a deleted product id, a scraper iterating ids, an attack with random ids) always miss the cache, because there is nothing to cache, and always hit the database. At high rates this bypasses the cache entirely.', 'Fixes: **negative caching** (cache “not found” with a short TTL, e.g. 30–60 s), and a **Bloom filter** of all existing ids checked before the cache: if the filter says “definitely not present”, reject immediately. Bloom filters can give false positives but never false negatives, and need only about 10 bits per element for a 1% false-positive rate.'],
      c: ['tip', 'Cache “not found” briefly, and use a Bloom filter to reject ids that cannot exist.'],
      add: ['bloom'], o: { cache: { p: 'product:999999 → NULL (30 s)' }, bloom: { s: 'good', p: '1% false positives' }, note: { t: 'Random-id scan: Bloom says “no” → 404 without touching cache or DB' } }, f: [['users', 'app', 'bad', 'GET /p/938274'], ['app', 'bloom', 'good', 'exists?'], ['app', 'cache', 'dim', ''], ['app', 'db', 'dim', '']], m: ['0', '20%', '15 ms'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: protecting the database from the cache’s weak moments',
      table: [['Problem', 'Fixes'], ['Stampede on one key', 'Single flight, lock, stale-while-revalidate, early refresh'], ['Mass expiry', 'Jittered TTLs, staggered restarts'], ['Cold cache', 'Gradual warm-up, warm from warm cluster, cap fallback'], ['Hot read key', 'Local L1 cache, replicated keys'], ['Hot write key', 'Sharded counters, local aggregation'], ['Penetration', 'Negative caching, Bloom filter']],
      c: ['key', 'The cache protects the database only when it works. Design for expiry, restarts, hot keys and missing keys.'],
      hide: ['bloom'], o: { app: { sub: '' }, cache: { p: null, sub: '' }, note: { t: 'Next: CDNs, caching at the edge.' } }, f: [['users', 'app', 'acc2', ''], ['app', 'cache', 'good', ''], ['app', 'db', 'good', '']] },
  ],
  code: { title: 'PYTHON · SINGLE FLIGHT + XFETCH EARLY REFRESH', src: `import asyncio, math, random, time

inflight: dict[str, asyncio.Future] = {}

async def single_flight(key, loader):
    """Concurrent callers for the same key share one load."""
    if key in inflight:
        return await inflight[key]
    fut = asyncio.get_running_loop().create_future()
    inflight[key] = fut
    try:
        value = await loader(); fut.set_result(value); return value
    except Exception as e:
        fut.set_exception(e); raise
    finally:
        del inflight[key]

def should_refresh_early(expiry, delta, beta=1.0):
    """XFetch: refresh before expiry with rising probability (delta = rebuild time)."""
    return time.time() - delta * beta * math.log(random.random()) >= expiry

def jittered_ttl(base, spread=0.1):
    return int(base * random.uniform(1 - spread, 1 + spread))` },
  quiz: [
    ['What causes a cache stampede?', ['Too much memory', 'A hot key expiring so many concurrent requests recompute it at once', 'Slow DNS', 'Low TTLs on cold keys'], 1, 'Many identical misses at once.'],
    ['Which technique returns old data immediately while refreshing in the background?', ['Negative caching', 'Stale-while-revalidate', 'Bloom filter', 'Write-through'], 1, 'Users never wait for the rebuild.'],
    ['How does a Bloom filter stop cache penetration?', ['It caches values', 'It quickly rejects ids that definitely do not exist, before the cache or database', 'It encrypts keys', 'It shards the cache'], 1, 'No false negatives.'],
  ],
},

'cdn': {
  min: 16, ref: 'SDI1 ch.1 · High Performance Browser Networking ch.10',
  learn: ['Explain how a CDN serves content from the edge', 'Configure Cache-Control, ETags and cache keys correctly', 'Compare pull and push CDNs and origin shielding', 'Invalidate and version content on a CDN', 'Use CDNs for dynamic content, security and cost reduction'],
  met: ['Edge hit ratio', 'Latency (far user)', 'Origin egress', 'Origin load'],
  nodes: {
    user: { k: 'user', x: 90, y: 270, n: 2, l: 'Users (Sydney)' },
    edge: { x: 320, y: 270, l: 'CDN edge', i: 'globe', sub: 'Sydney PoP', w: 170, t2: 'cdn' },
    shield: { x: 560, y: 160, l: 'Origin shield', i: 'shield', sub: 'regional tier', w: 170, t2: 'cdn' },
    origin: { x: 820, y: 270, l: 'Origin', i: 'server', sub: 'us-east', w: 160 },
    store: { x: 820, y: 420, l: 'Object storage', i: 'folder', sub: 'images, video', w: 170, t2: 'obj' },
    note: { k: 'text', x: 400, y: 450, w: 380, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Far users', h: 'Users far from the origin',
      p: ['A user in Sydney loads an image from an origin in Virginia: ~200 ms round trip, plus TCP and TLS handshakes and slow start. Every user worldwide fetches the same image across the ocean, and the origin pays for all that egress bandwidth.', 'A **content delivery network (CDN)** is a globally distributed set of caching servers (**points of presence**, PoPs) placed close to users. Users connect to a nearby edge; the edge serves cached content or fetches it from the origin once and caches it for everyone nearby.'],
      c: ['key', 'A CDN is a geographically distributed cache: content travels the long distance once, then is served locally.'],
      show: ['user', 'origin', 'store', 'note'], o: { note: { t: 'Sydney → Virginia: ~200 ms RTT per round trip, for every user, every time' } }, f: [['user', 'origin', 'bad', '200 ms RTT'], ['origin', 'store', 'good', '']], m: ['0%', '!1.4 s', '!100%', '!100%'] },
    { tag: 'CONCEPT', n: 'How it works', h: 'How a CDN request flows',
      p: ['The site’s hostname (e.g. `static.shop.example`) points to the CDN via DNS (a CNAME); the CDN’s DNS or anycast routing sends each user to a nearby healthy PoP. The edge looks up the request in its cache using a **cache key** (by default, the URL). On a **hit**, it responds immediately from Sydney. On a **miss**, it fetches from the origin (pull), stores the response according to its caching headers, and serves it.', 'Typical hit ratios for static assets are 90–99%, so almost all users get edge latency and the origin sees only a trickle of misses.'],
      c: ['tip', 'The cache key decides what counts as “the same request”. By default it is the URL; you can add or remove headers, cookies and query parameters.'],
      add: ['edge'], o: { edge: { s: 'good', p: 'hit 95%' }, note: { t: 'DNS/anycast → nearest PoP → cache key = URL → hit: serve · miss: fetch origin, store' } }, f: [['user', 'edge', 'good', '10 ms RTT'], ['edge', 'origin', 'dim', 'miss only'], ['origin', 'store', 'good', '']], m: ['+95%', '+120 ms', '+5%', '+5%'] },
    { tag: 'CONCEPT', n: 'Cache-Control', h: 'HTTP caching headers control everything',
      p: ['`Cache-Control: public, max-age=31536000, immutable` tells browsers and CDNs to keep the response for a year and never revalidate (use for versioned file names). `max-age=60` caches for 60 s; `s-maxage` sets a different lifetime for shared caches (CDNs) than for browsers. `no-store` forbids caching (private, sensitive responses); `private` allows only the browser to cache. `stale-while-revalidate` and `stale-if-error` let caches serve old content while refreshing or when the origin is down.', '**Validators** avoid re-downloading unchanged content: the origin sends an `ETag` (content fingerprint) or `Last-Modified`; caches revalidate with `If-None-Match` and get a tiny `304 Not Modified` if nothing changed.'],
      c: ['key', 'Get the headers right and every cache on the path (browser, CDN, proxies) does the right thing automatically.'],
      table: [['Header', 'Meaning'], ['max-age=N', 'Fresh for N seconds'], ['s-maxage=N', 'Shared caches (CDN) only'], ['immutable', 'Never revalidate (versioned assets)'], ['no-store / private', 'Do not cache / browser only'], ['stale-while-revalidate', 'Serve stale while refreshing'], ['ETag + If-None-Match', 'Revalidate cheaply → 304']],
      o: { note: { t: 'app.3f9c2a.js → max-age=31536000, immutable · /api/prices → s-maxage=10, stale-while-revalidate=30' } } },
    { tag: 'PROBLEM', n: 'Cache key mistakes', h: 'Problem: cache key mistakes',
      p: ['Two classic failures. **Too specific**: the cache key includes a tracking query parameter (`?utm_source=…`) or a cookie, so every user gets a unique key and the hit ratio collapses. **Too general**: a personalised page (“Hello, Ada”, or worse, a page containing account details) is cached under a shared key and served to other users. The second is a security incident, and has happened to real companies.', 'Rules: strip irrelevant query parameters, normalise URLs, vary only on headers that really change the response (`Vary: Accept-Encoding`), and mark personalised responses `private` or `no-store`.'],
      c: ['warn', 'Never cache a personalised response under a shared key. Mark it private/no-store, and keep cache keys minimal but sufficient.'],
      o: { edge: { s: 'bad', p: 'served Ada’s page to Bob' }, note: { t: 'GET /account (cookie ignored in cache key) → cached → served to everyone' } }, f: [['user', 'edge', 'bad', 'wrong user’s page']], m: ['95%', '120 ms', '5%', '!incident'] },
    { tag: 'CONCEPT', n: 'Pull vs push', h: 'Pull and push CDNs',
      p: ['**Pull** (origin pull): the edge fetches content on the first miss. Nothing to upload, the CDN only stores what is requested, and it is the default for websites. The first user in each PoP after expiry pays the miss. **Push**: you upload content to the CDN’s storage ahead of time (common for large video libraries and software downloads). You control exactly what is there and when, but must manage uploads and storage.', 'Many “pull” CDNs today pull from object storage, which combines the simplicity of pull with a durable, cheap origin for large files.'],
      c: ['tip', 'Pull for websites and APIs; push (or pull from object storage) for large, predictable media libraries.'],
      o: { edge: { s: 'good', p: 'hit 95%' }, note: { t: 'Pull: fetch on first miss · Push: upload in advance' } }, f: [['user', 'edge', 'good', ''], ['edge', 'store', 'dim', 'pull on miss']], m: ['95%', '120 ms', '5%', '5%'] },
    { tag: 'SOLUTION', n: 'Origin shield', h: 'Tiered caching and origin shielding',
      p: ['With hundreds of PoPs, a newly published file is missed in every PoP: hundreds of origin requests for the same object. A **mid-tier** or **origin shield** (a designated regional cache layer) sits between edges and the origin: edges miss to the shield, the shield misses to the origin, so the origin sees roughly one request per object instead of one per PoP.', 'The shield also coalesces concurrent misses for the same object (a stampede protection at CDN scale) and raises the overall hit ratio.'],
      c: ['key', 'An origin shield turns “one miss per PoP” into “one miss per object”, protecting the origin.'],
      add: ['shield'], o: { shield: { s: 'good', p: 'coalesces misses' }, note: { t: '300 PoPs miss → 1 shield miss → 1 origin request' } }, f: [['user', 'edge', 'good', ''], ['edge', 'shield', 'acc2', 'miss'], ['shield', 'origin', 'dim', 'rare miss'], ['origin', 'store', 'good', '']], d: ['+ Origin shield tier'], m: ['+98%', '120 ms', '+2%', '+1%'] },
    { tag: 'CONCEPT', n: 'Invalidation', h: 'Invalidating content on a CDN',
      p: ['Options: wait for TTLs to expire; issue a **purge** (by URL, prefix, or **surrogate key / cache tag** that groups related objects, e.g. all pages tagged `product-42`); or avoid purges with **versioned URLs** (`app.3f9c2a.js`, `/img/42.jpg?v=7`). Purges propagate globally in seconds on modern CDNs but are rate-limited and not instantaneous everywhere.', 'Best practice: version static assets and cache them forever; give HTML and API responses short TTLs plus stale-while-revalidate; use tag-based purges for content that must update quickly (prices, articles).'],
      c: ['tip', 'Version assets (never purge), short TTLs for HTML, tag-based purge for content that must change now.'],
      o: { note: { t: 'Surrogate-Key: product-42 category-7 → PURGE tag product-42 on price change' } } },
    { tag: 'CONCEPT', n: 'Dynamic & security', h: 'Beyond static files: dynamic content and protection',
      p: ['Even uncacheable responses benefit: TLS terminates at the nearby edge (short handshakes), the edge keeps **warm, persistent connections** to the origin over optimised backbone routes, and compression happens at the edge. Short-TTL **micro-caching** (1–5 s) of popular dynamic pages absorbs bursts. **Edge compute** runs logic (redirects, A/B splits, auth checks, personalisation of cached pages) at the PoP.', 'CDNs also absorb **DDoS** attacks with their huge distributed capacity, provide web application firewalls and bot management, and hide the origin’s address.'],
      c: ['key', 'CDNs accelerate dynamic content (edge TLS, warm connections, micro-caching) and protect the origin (DDoS, WAF).'],
      o: { edge: { p: 'TLS + WAF + micro-cache 2 s' }, note: { t: 'Dynamic page: edge TLS 10 ms + warm origin connection → 260 ms instead of 900 ms' } }, f: [['user', 'edge', 'good', 'TLS'], ['edge', 'shield', 'acc2', 'warm conn'], ['shield', 'origin', 'acc2', '']] },
    { tag: 'TRADE-OFF', n: 'Costs', h: 'Costs and trade-offs',
      p: ['CDN egress is usually cheaper than cloud origin egress, and the origin needs far fewer servers, so CDNs often **reduce** total cost. But you pay per GB and per request, purges and cache keys add operational complexity, debugging spans another company’s infrastructure, and a CDN outage can take your whole site down (multi-CDN setups exist for this).', 'Consistency is weaker: content may be stale for up to its TTL in some PoPs, and purges are eventually consistent. Decide per path what staleness is acceptable.'],
      c: ['warn', 'A CDN is a dependency and a cache: plan for its staleness, its purge semantics, and its outages.'],
      o: { note: { t: 'Origin egress −95% · origin servers −80% · new dependency + staleness' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: CDNs',
      table: [['Topic', 'Practice'], ['Routing', 'DNS/anycast to the nearest PoP'], ['Headers', 'Cache-Control, s-maxage, immutable, ETag'], ['Cache key', 'Minimal but sufficient; never share personal pages'], ['Pull vs push', 'Pull for sites, push/object storage for media'], ['Shielding', 'One origin miss per object'], ['Invalidation', 'Versioned assets, short HTML TTLs, tag purges'], ['Beyond static', 'Edge TLS, warm connections, WAF, DDoS']],
      c: ['key', 'Serve bytes from near the user, control caching with headers, version what you can, and shield the origin.'],
      show: ['user', 'edge', 'shield', 'origin', 'store', 'note'], o: { edge: { s: 'good', p: null }, note: { t: 'Next module: data models and encoding.' } }, f: [['user', 'edge', 'good', ''], ['edge', 'shield', 'acc2', ''], ['shield', 'origin', 'dim', ''], ['origin', 'store', 'good', '']], m: ['98%', '120 ms', '2%', '1%'] },
  ],
  code: { title: 'HTTP · CACHE HEADERS BY CONTENT TYPE', src: `# Versioned static asset: cache forever, never revalidate
GET /assets/app.3f9c2a.js
Cache-Control: public, max-age=31536000, immutable

# HTML page: short shared TTL, serve stale briefly while refreshing
GET /products/42
Cache-Control: public, max-age=0, s-maxage=60, stale-while-revalidate=300, stale-if-error=86400
Surrogate-Key: product-42 category-7          # tag for targeted purges
ETag: "w/7c1e"

# Revalidation: unchanged → tiny 304
GET /products/42
If-None-Match: "w/7c1e"
-> 304 Not Modified

# Personal data: never in a shared cache
GET /account
Cache-Control: private, no-store

# API with micro-caching at the edge
GET /api/top-deals
Cache-Control: public, s-maxage=2, stale-while-revalidate=10` },
  quiz: [
    ['Which header lets a CDN cache a response for a different time than browsers?', ['max-age', 's-maxage', 'ETag', 'Vary'], 1, 's-maxage applies to shared caches.'],
    ['Why do versioned asset names (app.3f9c2a.js) simplify CDN invalidation?', ['CDNs prefer hashes', 'A new release uses a new URL, so old copies never need purging', 'They compress better', 'Browsers ignore them'], 1, 'Cache forever, change the name.'],
    ['What does an origin shield do?', ['Encrypts the origin', 'Adds a mid-tier cache so many PoP misses become one origin request', 'Blocks all traffic', 'Replaces DNS'], 1, 'Protects the origin and raises hit ratio.'],
  ],
},
};
