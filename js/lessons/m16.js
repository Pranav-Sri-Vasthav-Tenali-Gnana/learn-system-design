// Module 16 · Location & Infrastructure Designs (SDI2 ch.1–5). Original walkthroughs; books cited as further reading.
export default {
'design-proximity': {
  min: 22, ref: 'SDI2 ch.1 (Proximity Service)',
  learn: ['Scope a nearby-business search (Yelp-style)', 'Compare geospatial indexes: grids, geohash, quadtree, Google S2', 'Handle edge cases: boundaries, sparse areas, radius expansion', 'Design read-heavy storage with replicas and caching by geohash', 'Separate business CRUD from location search'],
  met: ['Index', 'Strength', 'Weakness'],
  nodes: {
    u: { k: 'user', x: 90, y: 260, n: 1, l: 'User (lat, lng)' },
    lb: { x: 280, y: 260, l: 'Load balancer', i: 'scale', w: 150, t2: 'lb' },
    lbs: { x: 500, y: 150, l: 'Location-based service', i: 'globe', sub: 'read-only, stateless', w: 200, t2: 'service' },
    biz: { x: 500, y: 380, l: 'Business service', i: 'server', sub: 'CRUD', w: 170, t2: 'service' },
    cache: { x: 760, y: 150, l: 'Geohash cache', i: 'bolt', sub: 'geohash → ids', w: 170, t2: 'cache' },
    rep: { k: 'db', x: 760, y: 300, l: 'Read replicas', i: 'db', w: 150, t2: 'sql' },
    pri: { k: 'db', x: 760, y: 450, l: 'Primary DB', i: 'db', sub: 'business + geo index', w: 190, t2: 'sql' },
    grid: { k: 'chips', x: 280, y: 90, w: 300, l: 'GEOHASH CELLS', c: ['9q8yy', '9q8yz', '9q8zn', '9q8zp'] },
    note: { k: 'text', x: 280, y: 450, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['Ask: Can users specify a search radius? (yes; default 5 km, up to 20 km). Max radius? (20 km). Can the business owner add/update/delete businesses? (yes; changes need not be real-time, next-day is fine). Does the user’s location update as they move? (not for this design). Scale: 100 million DAU, 200 million businesses.', 'Functional: return businesses near a user’s location; owners manage businesses; customers view business details. Non-functional: low latency, data privacy (location is sensitive: GDPR/CCPA), high availability and scalability for peaks in dense areas.'],
      c: ['key', 'Nearby search by radius (≤ 20 km); owner CRUD with delayed visibility; 100 M DAU, 200 M businesses.'],
      show: ['u', 'note'], o: { note: { t: 'GET /v1/search/nearby?latitude&longitude&radius=5000' } }, m: ['scope', 'radius search', 'read-heavy'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope estimation',
      p: ['100 M DAU × 5 searches/day = 500 M searches/day ≈ **5,800 QPS** average. Writes (business updates) are rare in comparison. Data: 200 M businesses × ~1 KB of details ≈ 200 GB; the geospatial index itself is small (business id + coordinates or geohash ≈ tens of bytes per business: a few GB), so it fits in memory on one machine; replicas handle read load.'],
      c: ['tip', '~5,800 search QPS; the geo index is only a few GB: fits in memory; scale reads with replicas.'],
      table: [['Quantity', 'Value'], ['Search QPS', '≈ 5,800'], ['Businesses', '200 M'], ['Business data', '≈ 200 GB'], ['Geo index', '≈ a few GB']],
      o: { note: { t: '100 M × 5 ÷ 86,400 ≈ 5,800 QPS' } }, m: ['estimates', '5.8k QPS', 'index in memory'] },
    { tag: 'STEP 2', n: 'High level', h: 'High-level design: two services',
      p: ['**Location-based service (LBS)**: read-heavy, stateless, finds businesses near a point; easy to scale horizontally; QPS high in dense areas at peak. **Business service**: owners create/update/delete businesses (low write QPS) and customers view details (high read QPS on popular businesses).', 'Data: a **primary database** for writes with **read replicas** serving reads (eventual consistency is fine: updates visible next day). Business details are cached; geo lookups use a geospatial index.'],
      c: ['key', 'Split the read-heavy stateless search (LBS) from business CRUD; primary + replicas.'],
      add: ['lb', 'lbs', 'biz', 'rep', 'pri'], o: { note: { t: '/search/nearby → LBS · /businesses/{id} → business service' } }, f: [['u', 'lb', 'acc2', ''], ['lb', 'lbs', 'acc2', 'search'], ['lb', 'biz', 'acc2', 'CRUD'], ['lbs', 'rep', 'acc2', 'read'], ['biz', 'pri', 'acc2', 'write'], ['pri', 'rep', 'dim', 'replicate']], m: ['services', 'LBS + business', 'read-heavy split'] },
    { tag: 'STEP 3', n: 'Naive', h: 'Why a 2D range query is slow',
      p: ['Naive: `SELECT … WHERE lat BETWEEN a AND b AND lng BETWEEN c AND d`. Even with separate indexes on latitude and longitude, each index returns a huge strip of the world (everything within the latitude band across the globe), and the database must intersect two large sets. Databases index one dimension well; we need to **map 2D into 1D** so nearby points share index keys.', 'Approaches: **hash-based** (even grid, geohash, Cartesian tiers) and **tree-based** (quadtree, Google S2, R-tree).'],
      c: ['warn', 'Two 1D indexes on lat and lng intersect huge sets. Map 2D locations into 1D keys instead.'],
      o: { note: { t: 'lat band ∩ lng band → millions of candidates' } } },
    { tag: 'STEP 3', n: 'Geohash', h: 'Deep dive: geohash',
      p: ['**Geohash** recursively divides the world into quadrants, alternating longitude and latitude bits, and encodes the result in base32: longer geohashes are smaller cells. Precision 4 ≈ 39 km × 19.5 km, 5 ≈ 4.9 km × 4.9 km, 6 ≈ 1.2 km × 0.6 km. Pick the precision whose cell matches the search radius (radius 500 m → length 6; 5 km → 4/5).', 'Nearby points usually share a **prefix**, so a lookup becomes an equality or prefix query on an indexed string: `WHERE geohash LIKE \'9q8zn%\'`.'],
      c: ['key', 'Geohash maps a location to a base32 string; longer = smaller cell; shared prefix ≈ nearby.'],
      add: ['grid'], table: [['Length', 'Cell size', 'Radius fit'], ['4', '39 × 19.5 km', '20 km'], ['5', '4.9 × 4.9 km', '2–5 km'], ['6', '1.2 × 0.6 km', '0.5–1 km']],
      o: { grid: { hl: [2] }, note: { t: 'user in 9q8zn → search 9q8zn + its 8 neighbours' } }, m: ['geohash', 'simple prefix index', 'boundary issues'] },
    { tag: 'STEP 3', n: 'Boundaries', h: 'Deep dive: geohash edge cases',
      p: ['**Boundary issue 1**: two points close together can have no common prefix if they lie on opposite sides of a major division (e.g. the equator or prime meridian). **Boundary issue 2**: points can share a long prefix but sit in different cells right next to each other. Fix: always query the user’s cell **plus its 8 neighbours** (neighbour geohashes are computed in constant time).', '**Not enough businesses**: in rural areas the cell and neighbours may contain few results; then **expand the search** by removing the last digit (bigger cell) until enough results are found or the max radius is reached.'],
      c: ['tip', 'Query the cell + 8 neighbours; expand to shorter geohash prefixes when results are sparse.'],
      o: { grid: { hl: [0, 1, 2, 3] }, note: { t: '9 cells queried · too few results → use 9q8z (bigger)' } } },
    { tag: 'STEP 3', n: 'Quadtree', h: 'Deep dive: quadtree',
      p: ['A **quadtree** recursively splits a square into four children until each leaf has at most N businesses (e.g. 100). Dense cities get deep subdivisions; empty oceans stay as big leaves: cells adapt to density. It is an **in-memory** structure built at server start: for 200 M businesses with 100 per leaf, ~2 M leaves and ~0.67 M internal nodes, about **1.7 GB**, so it fits on one server; building takes a few minutes.', 'Search: find the leaf containing the user and walk neighbouring leaves until enough results. Updates are trickier (rebalancing; incremental rebuilds or nightly rebuilds with rolling restarts of servers).'],
      c: ['key', 'Quadtree adapts cell size to density (k-nearest friendly); in-memory, ~1.7 GB for 200 M businesses.'],
      o: { lbs: { sub: 'in-memory quadtree' }, note: { t: 'split until ≤ 100 businesses per leaf · ~2 M leaves · ~1.7 GB' } }, m: ['quadtree', 'density-adaptive', 'rebuild/updates'] },
    { tag: 'STEP 3', n: 'S2 and choice', h: 'Deep dive: Google S2 and choosing an index',
      p: ['**Google S2** maps the sphere onto a cube and then a **Hilbert curve**, a space-filling curve that keeps points close in 1D if they are close in 2D; cells at 30 levels from continents to ~1 cm². It supports **region covers** of arbitrary shapes, making it great for **geofencing**, and is used by Google Maps, Tinder and others.', 'Choice: geohash is easy to implement and index in any database (good default for interviews); quadtree adapts to density and supports k-nearest; S2 is the most powerful (arbitrary regions) but complex. Redis (GEO commands) and PostGIS provide ready-made geospatial indexes.'],
      c: ['tip', 'Geohash for simplicity, quadtree for density/k-NN, S2 for region covers and geofencing.'],
      table: [['Index', 'Strength', 'Weakness'], ['Even grid', 'Trivial', 'Uneven density'], ['Geohash', 'Simple, DB-friendly', 'Boundaries, fixed cells'], ['Quadtree', 'Adapts to density, k-NN', 'In-memory, updates harder'], ['Google S2', 'Region covers, geofencing', 'Complex']],
      o: { note: { t: 'Hilbert curve: 2D neighbours stay close in 1D' } } },
    { tag: 'STEP 3', n: 'Storage & cache', h: 'Deep dive: data model, scaling and caching',
      p: ['Geospatial index table: `geohash → business_id` rows (one row per business per precision used), small enough not to need sharding; scale reads with **replicas**. Business table: sharded by business id if large. Cache: key **geohash** → list of business ids (for each precision 4/5/6), and **business id** → business object, in Redis. Business updates are applied nightly, so caches refresh on a schedule.', 'Deploy LBS and caches in multiple regions near users; avoid storing user locations unnecessarily (privacy).'],
      c: ['key', 'Small geo index → replicas, not sharding; cache geohash → ids and id → business; multi-region.'],
      add: ['cache'], o: { cache: { s: 'good', p: '9q8zn → [ids…]' }, note: { t: 'Redis: geohash:{prec}:{hash} → ids · business:{id} → object' } }, f: [['lbs', 'cache', 'good', 'hit'], ['lbs', 'rep', 'dim', 'miss']] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: proximity service',
      table: [['Decision', 'Choice'], ['Services', 'Stateless LBS + business CRUD'], ['Index', 'Geohash (or quadtree / S2)'], ['Edge cases', 'Query 8 neighbours; expand prefix when sparse'], ['Storage', 'Primary + replicas; small geo index'], ['Cache', 'geohash → ids, id → business'], ['Privacy', 'Do not persist user locations']],
      c: ['key', 'Turn 2D proximity into 1D keys, handle boundaries, and serve from replicated caches.'],
      o: { note: { t: 'Concept links: geospatial indexing, geofencing (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON · GEOHASH ENCODE + NEIGHBOUR SEARCH (REDIS GEO ALTERNATIVE)', src: `B32 = "0123456789bcdefghjkmnpqrstuvwxyz"

def geohash(lat, lng, precision=6):
    lat_r, lng_r, bits, even, out, ch = [-90, 90], [-180, 180], 0, True, "", 0
    while len(out) < precision:
        rng, val = (lng_r, lng) if even else (lat_r, lat)
        mid = (rng[0] + rng[1]) / 2
        if val >= mid: ch = (ch << 1) | 1; rng[0] = mid
        else:          ch = ch << 1;       rng[1] = mid
        even, bits = not even, bits + 1
        if bits == 5: out += B32[ch]; bits, ch = 0, 0
    return out

def nearby(lat, lng, radius_m):
    prec = 6 if radius_m <= 1000 else 5 if radius_m <= 5000 else 4
    cells = [geohash(lat, lng, prec)] + neighbours(geohash(lat, lng, prec))   # 9 cells
    ids = {i for c in cells for i in cache.smembers(f"geo:{prec}:{c}")}
    return sorted((distance(lat, lng, biz(i)), i) for i in ids if distance(lat, lng, biz(i)) <= radius_m)

# Redis built-in: GEOADD businesses -122.42 37.77 biz:42 · GEOSEARCH businesses FROMLONLAT -122.42 37.77 BYRADIUS 5 km ASC` },
  quiz: [
    ['Why query the 8 neighbouring geohash cells?', ['For caching', 'Nearby points can lie in adjacent cells with different prefixes', 'To sort results', 'Redis requires it'], 1, 'Boundaries.'],
    ['What advantage does a quadtree have over a fixed geohash precision?', ['Simpler', 'Cell sizes adapt to business density', 'No memory', 'Works in SQL only'], 1, 'Adaptive.'],
    ['Which index best supports geofencing with arbitrary shapes?', ['Even grid', 'Geohash', 'Google S2 region covers', 'B-tree on latitude'], 2, 'S2.'],
  ],
},

'design-nearby-friends': {
  min: 20, ref: 'SDI2 ch.2 (Nearby Friends)',
  learn: ['Scope a real-time nearby-friends feature', 'Estimate location update throughput', 'Use WebSocket servers with Redis pub/sub channels per user', 'Cache latest locations with TTL and store history separately', 'Scale pub/sub and handle add/remove friend and inactive users'],
  met: ['Component', 'Role', 'Scale'],
  nodes: {
    a: { k: 'user', x: 90, y: 140, n: 1, l: 'User A' },
    b: { k: 'user', x: 90, y: 390, n: 1, l: 'Friend B' },
    ws: { x: 320, y: 260, l: 'WebSocket servers', i: 'chat', sub: 'stateful', w: 190, t2: 'ws' },
    ps: { x: 600, y: 260, l: 'Redis pub/sub', i: 'layers', sub: 'channel per user', w: 180, t2: 'topic' },
    lc: { x: 600, y: 90, l: 'Location cache', i: 'bolt', sub: 'latest, TTL', w: 170, t2: 'cache' },
    hist: { k: 'db', x: 860, y: 90, l: 'Location history', i: 'db', sub: 'Cassandra', w: 170, t2: 'nosql' },
    api: { x: 320, y: 450, l: 'API servers', i: 'server', sub: 'friends, auth', w: 170, t2: 'service' },
    udb: { k: 'db', x: 600, y: 450, l: 'User / friend DB', i: 'db', w: 170, t2: 'sql' },
    note: { k: 'text', x: 860, y: 300, w: 230, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['Users who opt in see a list of friends within a radius (e.g. 5 miles) with distance and last-updated time, refreshed every few seconds. Ask: How close is nearby? (5 miles, configurable). Distance as straight line? (yes). How many users? (1 billion, 10% use the feature). Location history? (store for ML/analytics). Inactive for 10 minutes? (disappear).', 'Scale: 100 M DAU using it, 10% online concurrently = **10 M concurrent users**; each sends a location every **30 seconds**: ~334,000 location updates per second. Non-functional: low latency, reliable overall (occasional data loss acceptable), eventual consistency (a few seconds delay fine).'],
      c: ['key', '10 M concurrent users × update every 30 s ≈ 334k updates/s; real-time-ish, loss tolerated.'],
      show: ['a', 'b', 'note'], o: { note: { t: '10 M concurrent ÷ 30 s ≈ 334,000 updates/s' } }, m: ['scope', '334k updates/s', 'eventual ok'] },
    { tag: 'STEP 1', n: 'Fan-out', h: 'How big is the fan-out?',
      p: ['Each location update must reach the sender’s **online friends**. With 400 friends on average and ~10% online and opted in, each update goes to ~40 friends: 334,000 × 40 ≈ **14 million** location messages per second fan out. This is the core challenge: a high-volume pub/sub fan-out with low latency.', 'Unlike a proximity service (static businesses), both sides move, so nothing can be precomputed: it is a stream of updates.'],
      c: ['warn', '334k updates/s × ~40 online friends ≈ 14 M deliveries/s: a massive real-time fan-out.'],
      o: { note: { t: '334k × 40 ≈ 14 M messages/s' } } },
    { tag: 'STEP 2', n: 'P2P?', h: 'Why not peer-to-peer?',
      p: ['In theory each client could keep connections to all nearby friends and exchange locations directly. On mobile this is impractical: flaky connections, limited power, NAT traversal problems. Instead, a **shared backend** receives updates and forwards them to friends. The backend: receives location updates, finds online active friends who should get the update, computes distance, and forwards if within radius.'],
      c: ['tip', 'Mobile peer-to-peer is impractical; use a backend that relays and filters updates.'],
      add: ['ws'], o: { note: { t: 'client → backend → friends within radius' } }, f: [['a', 'ws', 'acc2', 'location'], ['ws', 'b', 'acc2', 'friend location']] },
    { tag: 'STEP 2', n: 'Architecture', h: 'High-level design',
      p: ['**WebSocket servers** (stateful) hold persistent connections for location updates in both directions. **API servers** (stateless HTTP) handle user management, friendships, auth. **Redis location cache** holds each active user’s latest location with a **TTL** (expires if no update: inactive users drop out). **Location history database** stores all updates for analytics (write-heavy: Cassandra). **Redis pub/sub** is the routing layer: one **channel per user**.', 'When A updates: the WebSocket server saves it to the location cache and history DB, then publishes it to A’s channel; each of A’s online friends’ WebSocket handlers is subscribed to A’s channel, receives the update, computes the distance to its own user, and pushes it only if within radius.'],
      c: ['key', 'WS servers + Redis location cache (TTL) + history DB + Redis pub/sub channel per user.'],
      add: ['ps', 'lc', 'hist', 'api', 'udb'], o: { ps: { s: 'good', p: 'channel:A → subscribers = A’s friends' }, note: { t: 'publish(channel:A, loc) → friends’ handlers compute distance → push' } }, f: [['a', 'ws', 'acc2', 'update'], ['ws', 'lc', 'acc2', 'set (TTL)'], ['ws', 'hist', 'dim', 'append'], ['ws', 'ps', 'acc2', 'publish A'], ['ps', 'ws', 'good', 'to friends'], ['ws', 'b', 'good', 'if ≤ 5 mi']], m: ['architecture', 'pub/sub per user', 'stateful WS'] },
    { tag: 'STEP 3', n: 'Lifecycle', h: 'Deep dive: client initialisation and friend changes',
      p: ['On connect, the client sends its location; the WebSocket handler saves it, **loads all friends** from the user DB, fetches their latest locations from the location cache in a batch (inactive friends have expired keys), computes distances and sends the nearby ones to the client, then **subscribes** to every friend’s channel (active or not, since inactive ones may become active). It also publishes the user’s own location.', 'When users add or remove friends, the API server notifies the WebSocket handler to subscribe or unsubscribe the affected channels.'],
      c: ['tip', 'On connect: snapshot friends’ cached locations, subscribe to all friends’ channels, publish own location.'],
      o: { note: { t: 'connect → batch-get friends’ locations → subscribe to N channels' } } },
    { tag: 'STEP 3', n: 'Redis pub/sub', h: 'Deep dive: scaling Redis pub/sub',
      p: ['Redis pub/sub channels are very cheap (a channel uses a few bytes in a hash table; subscribers are a linked list), so 100 M channels are fine memory-wise (~200 GB with ~100 subscribers each at 20 bytes per pointer: a few servers). The bottleneck is **CPU**: 14 M message pushes per second; if one server handles ~100,000 pushes/s, we need **~140 Redis servers**.', 'Distribute channels across servers by **consistent hashing** on the user id, with a service-discovery component (etcd/ZooKeeper) storing the hash ring so WebSocket servers know which Redis server holds each channel. The pub/sub servers are **stateful** (subscribers), so resizing moves channels and forces resubscription: plan capacity and resize in quiet hours.'],
      c: ['key', 'Channels are cheap; CPU for 14 M pushes/s needs ~140 Redis servers, sharded by consistent hashing.'],
      table: [['Resource', 'Estimate'], ['Channels', '100 M (cheap)'], ['Memory', '~200 GB'], ['Pushes/s', '~14 M'], ['Redis servers (100k pushes/s each)', '~140']],
      o: { ps: { sub: '140 shards (consistent hashing)' }, note: { t: 'etcd holds the hash ring of pub/sub servers' } } },
    { tag: 'STEP 3', n: 'WS scaling', h: 'Deep dive: scaling WebSocket servers and caches',
      p: ['WebSocket servers are stateful: autoscaling must **drain** connections before removing a node (mark unhealthy at the load balancer, wait for clients to reconnect elsewhere). The location cache holds only the latest location per active user: 10 M × ~100 bytes = ~1 GB, but 334k writes/s may exceed one Redis server, so **shard by user id**; replicate for availability.', 'The history DB (Cassandra) handles the heavy write load with horizontal scaling.'],
      c: ['tip', 'Drain WS servers before scale-in; shard the location cache by user id; Cassandra for history writes.'],
      o: { lc: { sub: 'sharded by user id, TTL 10 min' }, note: { t: 'Location cache ~1 GB but 334k writes/s → shard' } } },
    { tag: 'STEP 3', n: 'Random people', h: 'Deep dive: nearby random people (opt-in)',
      p: ['Extension: show nearby strangers who opted in. Use **geohash channels**: each user subscribes to the pub/sub channel of their geohash cell (and neighbours), and publishes updates to their cell’s channel. Moving to a new cell means unsubscribing/subscribing. This reuses the same infrastructure with cells instead of friend lists.', 'Alternative routing layers: Erlang/Elixir actor systems (one lightweight process per user) are a strong fit for this pattern, as WhatsApp demonstrates.'],
      c: ['tip', 'For strangers: pub/sub channel per geohash cell instead of per user.'],
      o: { ps: { p: 'channel per geohash cell' }, note: { t: 'subscribe(cell + 8 neighbours) · move → resubscribe' } } },
    { tag: 'STEP 4', n: 'Wrap up', h: 'Step 4: wrap up',
      p: ['Summary: WebSocket connections for real-time updates, Redis location cache with TTL for latest locations, Cassandra for history, Redis pub/sub as the routing layer with a channel per user, sharded by consistent hashing. Discuss: scaling stateful servers (draining), pub/sub capacity (CPU-bound), handling inactive users (TTL), adding/removing friends (subscription changes), privacy (opt-in, location precision, retention), and the geohash-channel extension.'],
      c: ['key', 'A fan-out problem: stream updates through per-user channels and filter by distance at the edge.'],
      o: { note: { t: 'Privacy: opt-in, coarse locations, short retention' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: nearby friends',
      table: [['Concern', 'Design'], ['Real-time transport', 'WebSocket servers (stateful)'], ['Latest location', 'Redis cache with TTL'], ['History', 'Cassandra (write-heavy)'], ['Routing', 'Redis pub/sub, channel per user'], ['Scale', '~14 M pushes/s → ~140 sharded Redis servers'], ['Strangers', 'Channel per geohash cell']],
      c: ['key', 'Per-user channels + TTL cache + distance filtering on delivery.'],
      o: { note: { t: 'Open on board to sketch the pub/sub fan-out.' } } },
  ],
  code: { title: 'PYTHON · LOCATION UPDATE HANDLER WITH REDIS PUB/SUB', src: `import json, math, redis
r = redis.Redis()
RADIUS_MILES, TTL = 5, 600

def haversine_miles(a, b):
    (lat1, lon1), (lat2, lon2) = map(lambda p: (math.radians(p[0]), math.radians(p[1])), (a, b))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 3958.8 * 2 * math.asin(math.sqrt(h))

def on_location(user_id, lat, lng, ts):
    msg = json.dumps({"user": user_id, "lat": lat, "lng": lng, "ts": ts})
    r.set(f"loc:{user_id}", msg, ex=TTL)               # latest location, expires when inactive
    history.append(user_id, lat, lng, ts)               # Cassandra, async
    pubsub_shard(user_id).publish(f"ch:{user_id}", msg) # fan out to subscribed friends

def on_friend_update(my_user, my_loc, raw):             # runs in each subscriber's WS handler
    friend = json.loads(raw)
    d = haversine_miles(my_loc, (friend["lat"], friend["lng"]))
    if d <= RADIUS_MILES:
        websocket(my_user).send({**friend, "distance": round(d, 1)})` },
  quiz: [
    ['How is a location update routed to friends?', ['Via email', 'Published to the sender’s pub/sub channel, to which online friends’ handlers subscribe', 'Polling the database', 'Peer-to-peer'], 1, 'Channel per user.'],
    ['Why does the location cache use a TTL?', ['Security', 'Inactive users expire automatically and disappear from results', 'Compression', 'Ordering'], 1, 'Inactivity.'],
    ['What limits Redis pub/sub capacity in this design?', ['Memory for channels', 'CPU for millions of message pushes per second', 'Disk', 'DNS'], 1, 'CPU-bound.'],
  ],
},

'design-maps': {
  min: 22, ref: 'SDI2 ch.3 (Google Maps)',
  learn: ['Scope a maps service: location updates, navigation, ETA, map rendering', 'Serve map tiles efficiently from a CDN with geohash-addressed static tiles', 'Model the road network as a graph partitioned into routing tiles with hierarchy', 'Compute shortest paths, ETA with traffic, and ranking', 'Handle location ingestion and adaptive rerouting'],
  met: ['Feature', 'Data', 'Technique'],
  nodes: {
    u: { k: 'user', x: 90, y: 260, n: 1, l: 'Mobile user' },
    cdn: { x: 300, y: 90, l: 'CDN', i: 'globe', sub: 'map tiles', w: 150, t2: 'cdn' },
    loc: { x: 300, y: 260, l: 'Location service', i: 'route', sub: 'batched updates', w: 170, t2: 'service' },
    nav: { x: 300, y: 430, l: 'Navigation service', i: 'route', w: 180, t2: 'service' },
    kafka: { x: 560, y: 260, l: 'Kafka', i: 'layers', sub: 'location stream', w: 150, t2: 'stream' },
    ldb: { k: 'db', x: 800, y: 260, l: 'User location DB', i: 'db', sub: 'Cassandra', w: 170, t2: 'nosql' },
    rt: { k: 'db', x: 560, y: 430, l: 'Routing tiles', i: 'grid', sub: 'graph in object storage', w: 190, t2: 'obj' },
    eta: { x: 800, y: 430, l: 'ETA + traffic', i: 'chart', sub: 'ML on live data', w: 170, t2: 'service' },
    tiles: { k: 'db', x: 560, y: 90, l: 'Map tiles', i: 'grid', sub: 'pre-rendered PNG/vector', w: 180, t2: 'obj' },
    note: { k: 'text', x: 820, y: 90, w: 230, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['Focus features: **user location update**, **navigation service including ETA**, and **map rendering**. Ask: DAU? (1 billion). Driving, walking, transit? (focus on driving). Multi-stop? (no). Traffic? (yes: ETA must account for current traffic). Non-functional: accuracy (no wrong directions), smooth navigation (rendering), low data and battery usage on mobile, general availability and scalability.', 'Map basics: positioning with **latitude/longitude**; map **projection** (Web Mercator) turns the globe into a flat map; **geocoding** turns addresses into coordinates (reverse geocoding the opposite); **geohashing** addresses areas; the road network is a **graph**.'],
      c: ['key', 'Location updates, navigation + traffic-aware ETA, map rendering; 1 B DAU; mobile-friendly.'],
      show: ['u', 'note'], o: { note: { t: 'Web Mercator projection · geocoding · roads as a graph' } }, m: ['scope', '3 features', '1 B DAU'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope estimation',
      p: ['**Map tiles**: at zoom level 21 the world is ~4.4 trillion tiles of 256×256 pixels; at ~100 KB per PNG that is ~440 PB, but ~90% is ocean/desert/uninhabited and compresses to near nothing, so all zoom levels together fit in roughly **50–100 PB**. **Location updates**: 1 B DAU, 35 minutes of navigation per week ≈ 5 B minutes/day; one GPS reading per second batched every 15 s on the client: ~3 M QPS of readings, ~200,000 batched requests/s, peak ~1 M.'],
      c: ['tip', 'Tiles: tens of PB (mostly cheap empty areas). Location: millions of readings/s, batched to ~200k req/s.'],
      table: [['Quantity', 'Estimate'], ['Zoom-21 tiles', '~4.4 trillion'], ['Tile storage (all zooms)', '~50–100 PB'], ['GPS readings', '~3 M/s'], ['Batched update requests', '~200k/s (peak ~1 M)']],
      o: { note: { t: '5 B nav-minutes/day × 60 ÷ 86,400 ≈ 3.5 M readings/s' } }, m: ['estimates', 'PBs of tiles', '~3 M readings/s'] },
    { tag: 'STEP 2', n: 'Map tiles', h: 'Map rendering: pre-computed tiles on a CDN',
      p: ['Rendering maps on the server per request would be expensive. Instead, the world is divided into **pre-rendered tiles** at each zoom level (static images or vector tiles), stored in object storage and served from a **CDN**. The client computes which tiles cover its viewport (from lat/lng and zoom, e.g. via geohash or tile x/y/z) and fetches them by URL; nearby users share cached tiles.', '**Vector tiles** (paths and polygons) are smaller than images, scale smoothly between zoom levels and can be styled on the device, saving bandwidth.'],
      c: ['key', 'Static, pre-rendered (or vector) tiles addressed by x/y/zoom or geohash, served by CDN.'],
      add: ['cdn', 'tiles'], o: { note: { t: 'GET https://cdn.example.com/tiles/{z}/{x}/{y}.pbf' } }, f: [['u', 'cdn', 'good', 'tiles'], ['tiles', 'cdn', 'dim', 'origin']], m: ['rendering', 'CDN tiles', 'cheap, cacheable'] },
    { tag: 'STEP 2', n: 'Location', h: 'Location service',
      p: ['Clients record GPS points every second and send them in **batches** (every 15 s) to save battery and bandwidth. The location service writes them to a **user location database** (Cassandra: write-heavy, time-series per user, horizontally scalable) and publishes them to **Kafka**, where other services consume them: live traffic computation, ETA models, map updates (detecting new or closed roads), personalisation and analytics.'],
      c: ['key', 'Batched GPS updates → Cassandra (history) + Kafka (stream for traffic, ETA, map updates).'],
      add: ['loc', 'kafka', 'ldb'], o: { loc: { s: 'good', p: 'batch of 15 points' }, note: { t: 'POST /v1/locations [{lat,lng,ts}…] every 15 s' } }, f: [['u', 'loc', 'acc2', 'batched GPS'], ['loc', 'ldb', 'acc2', 'write'], ['loc', 'kafka', 'acc2', 'publish']], m: ['location', 'batch + Kafka', 'battery-friendly'] },
    { tag: 'STEP 3', n: 'Graph', h: 'Deep dive: routing graph and routing tiles',
      p: ['Roads form a graph: intersections are nodes, road segments are edges with weights (distance, speed limit, current travel time). The whole world graph is too large for one machine, so it is split into **routing tiles** (geohash-like grid cells), each containing the nodes and edges of its area plus references to connected tiles; tiles are stored as files in object storage and cached by routing servers, loaded on demand along the route.', '**Hierarchy**: tiles at several levels of detail: local tiles with all streets, intermediate tiles with arterial roads, and coarse tiles with only highways, so long routes traverse highways without loading every local street.'],
      c: ['key', 'Partition the road graph into routing tiles with hierarchical levels (local, arterial, highway).'],
      add: ['rt'], table: [['Level', 'Contains', 'Used for'], ['Local', 'All roads', 'Start and end of trip'], ['Arterial', 'Major roads', 'Mid-distance'], ['Highway', 'Highways only', 'Long distance']],
      o: { rt: { s: 'good', p: 'loaded on demand' }, note: { t: 'Tile = subgraph + edges to neighbouring tiles' } } },
    { tag: 'STEP 3', n: 'Shortest path', h: 'Deep dive: shortest path service',
      p: ['Given origin and destination (geocoded to coordinates and snapped to road nodes), the **shortest path service** runs a variant of **A\\*** (Dijkstra with a heuristic toward the destination) over routing tiles, ignoring traffic, to return the top-k candidate routes. Production systems use precomputation such as **contraction hierarchies** to answer continental routes in milliseconds.', 'Shortest paths depend only on the road structure, so results can be cached for popular origin–destination pairs.'],
      c: ['tip', 'A*/contraction hierarchies over hierarchical routing tiles; cache popular routes.'],
      add: ['nav'], o: { nav: { s: 'good', p: 'top-k candidate routes' }, note: { t: 'geocode → snap to graph → A* over tiles → k routes' } }, f: [['u', 'nav', 'acc2', 'route A→B'], ['nav', 'rt', 'acc2', 'load tiles']] },
    { tag: 'STEP 3', n: 'ETA', h: 'Deep dive: ETA, traffic and ranking',
      p: ['The **ETA service** predicts travel time for each candidate route using current traffic (aggregated from live location streams: average speeds per road segment) and historical patterns, with **machine learning** (DeepMind’s graph neural networks improved Google Maps ETA). The **ranker** applies user filters (avoid tolls, avoid highways) and ranks routes by predicted time.', '**Updater services** consume the Kafka location stream to update live traffic per segment and to detect road changes (a new road, a closure) that update routing tiles.'],
      c: ['key', 'ETA = ML over live + historical traffic; ranker applies filters; updaters refresh traffic and tiles from the stream.'],
      add: ['eta'], o: { eta: { s: 'good', p: 'segment speeds from live GPS' }, note: { t: 'routes → ETA (traffic) → filters → ranked' } }, f: [['kafka', 'eta', 'acc2', 'speeds'], ['nav', 'eta', 'acc2', 'predict']] },
    { tag: 'STEP 3', n: 'Rerouting', h: 'Deep dive: adaptive ETA and rerouting',
      p: ['During navigation, traffic changes may make the current route slow. The system must find **active users affected** by a traffic event: naively, check every active user’s route (expensive). Better: store each active route as a list of the routing tiles it crosses at increasing levels; when a tile’s traffic changes, find users whose route tiles include it, recompute their ETA and suggest a reroute.', 'Delivery of reroutes uses a push channel (WebSocket or mobile push); WebSocket is preferred for bidirectional, low-latency updates during navigation.'],
      c: ['tip', 'Index active routes by the tiles they cross; on traffic change, re-evaluate only affected users and push reroutes.'],
      o: { eta: { p: 'incident on tile 9q8zn' }, nav: { p: 'reroute 12,000 affected drivers' }, note: { t: 'route → [tiles…] index · traffic change → affected users' } }, f: [['nav', 'u', 'warn', 'reroute']] },
    { tag: 'STEP 4', n: 'Wrap up', h: 'Step 4: wrap up',
      p: ['Summary: static or vector tiles on a CDN for rendering; batched location updates into Cassandra and Kafka; road graph partitioned into hierarchical routing tiles in object storage; A*-based shortest path; ML ETA with live traffic; ranker with filters; adaptive rerouting by tile index. Extensions: multi-stop navigation, offline maps (download tiles and routing tiles for a region), transit and walking modes, map data updates from imagery and user reports.'],
      c: ['key', 'Precompute what is static (tiles, graph); stream what is live (locations, traffic).'],
      o: { note: { t: 'Offline maps · multi-stop · transit · map updates' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: maps service',
      table: [['Feature', 'Design'], ['Rendering', 'Pre-rendered/vector tiles via CDN'], ['Location', 'Batched GPS → Cassandra + Kafka'], ['Graph', 'Hierarchical routing tiles'], ['Routing', 'A* / contraction hierarchies'], ['ETA', 'ML on live + historical traffic'], ['Rerouting', 'Route → tiles index, push updates']],
      c: ['key', 'Maps combine static precomputation with real-time streams.'],
      o: { note: { t: 'Concept links: routing & ETA (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON · A* OVER A ROAD GRAPH (TRAVEL-TIME WEIGHTS)', src: `import heapq, math

def haversine_km(a, b):
    lat1, lon1, lat2, lon2 = map(math.radians, (*a, *b))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(h))

def a_star(graph, coords, start, goal, max_speed_kmh=130):
    """graph[n] = [(neighbour, minutes)]; heuristic = straight-line time at max speed (admissible)."""
    h = lambda n: haversine_km(coords[n], coords[goal]) / max_speed_kmh * 60
    open_, g, prev = [(h(start), start)], {start: 0}, {}
    while open_:
        _, n = heapq.heappop(open_)
        if n == goal:
            path = [n]
            while n in prev: n = prev[n]; path.append(n)
            return g[goal], path[::-1]
        for m, minutes in graph.load_tile_neighbours(n):        # routing tiles loaded on demand
            if g[n] + minutes < g.get(m, float("inf")):
                g[m], prev[m] = g[n] + minutes, n
                heapq.heappush(open_, (g[m] + h(m), m))` },
  quiz: [
    ['How are map views rendered efficiently for billions of users?', ['Server renders each view', 'Pre-rendered or vector tiles served from a CDN', 'Client downloads the whole map', 'WebSockets'], 1, 'Tiles.'],
    ['Why batch GPS updates on the client?', ['Accuracy', 'To save battery and bandwidth by sending readings every ~15 s', 'Security', 'Ordering'], 1, 'Mobile constraints.'],
    ['What are hierarchical routing tiles for?', ['Rendering', 'Letting long routes use highway-level tiles without loading every local street', 'Storing users', 'Caching ETA'], 1, 'Scale routing.'],
  ],
},

'design-message-queue': {
  min: 22, ref: 'SDI2 ch.4 (Distributed Message Queue) · DDIA ch.11',
  learn: ['Scope a Kafka-like distributed message queue', 'Store messages in segmented, append-only partition logs', 'Design producers (batching, routing), consumers (pull, groups, offsets) and rebalancing', 'Replicate partitions with leaders, ISR and acks', 'Provide delivery semantics, retention, scaling and filtering'],
  met: ['Component', 'Design', 'Why'],
  nodes: {
    p: { x: 100, y: 260, l: 'Producers', i: 'server', sub: 'batch + route', w: 160 },
    b1: { k: 'db', x: 400, y: 120, l: 'Broker 1', i: 'layers', sub: 'leader P0 · follower P1', w: 200, t2: 'stream' },
    b2: { k: 'db', x: 400, y: 260, l: 'Broker 2', i: 'layers', sub: 'leader P1 · follower P2', w: 200, t2: 'stream' },
    b3: { k: 'db', x: 400, y: 400, l: 'Broker 3', i: 'layers', sub: 'leader P2 · follower P0', w: 200, t2: 'stream' },
    cg: { x: 720, y: 260, l: 'Consumer group', i: 'gear', sub: 'pull by offset', w: 170, t2: 'worker' },
    coord: { x: 720, y: 450, l: 'Coordination', i: 'key', sub: 'metadata, leader election', w: 200, t2: 'coord' },
    state: { k: 'db', x: 720, y: 90, l: 'State storage', i: 'db', sub: 'consumer offsets', w: 170, t2: 'kv' },
    note: { k: 'text', x: 100, y: 450, w: 160, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['Ask: Message format and size? (text, KB range). Can messages be consumed repeatedly? (yes, by different consumers). Ordering? (same order as produced, within a partition). Persistence? (yes, 2 weeks retention). Producers and consumers count? (many). Delivery semantics? (at-most-once, at-least-once and exactly-once configurable). Throughput and latency? (high throughput for log aggregation; low latency for traditional queue use).', 'This is a Kafka-like **event streaming platform** that also supports queue semantics.'],
      c: ['key', 'Repeatable consumption, partition ordering, 2-week retention, configurable delivery semantics, high throughput.'],
      show: ['p', 'note'], o: { note: { t: 'Queue + pub/sub + replay · retention 2 weeks' } }, m: ['scope', 'Kafka-like', 'persistent'] },
    { tag: 'STEP 2', n: 'Concepts', h: 'High-level design: topics, partitions, brokers',
      p: ['**Topics** categorise messages; each topic is split into **partitions** (ordered, append-only logs) spread across **brokers** for throughput. Each message gets an **offset** within its partition. Producers send messages to a partition chosen by **message key** (hash of key mod partitions) or round-robin. A **consumer group** shares a topic’s partitions: each partition is consumed by one consumer in the group (ordering preserved); multiple groups each receive all messages (pub/sub).', 'Supporting components: **state storage** for consumer offsets and assignments, **metadata storage** for topic configuration, and a **coordination service** (ZooKeeper / KRaft) for broker membership and leader election.'],
      c: ['key', 'Topics → partitions (ordered logs) on brokers; consumer groups; state, metadata and coordination services.'],
      add: ['b1', 'b2', 'b3', 'cg', 'coord', 'state'], o: { note: { t: 'partition = hash(key) mod N · group: 1 consumer per partition' } }, f: [['p', 'b1', 'acc2', 'P0'], ['p', 'b2', 'acc2', 'P1'], ['p', 'b3', 'acc2', 'P2'], ['b1', 'cg', 'acc2', ''], ['b2', 'cg', 'acc2', ''], ['b3', 'cg', 'acc2', ''], ['cg', 'state', 'dim', 'offsets']], m: ['model', 'partitioned log', 'parallel + ordered'] },
    { tag: 'STEP 3', n: 'Storage', h: 'Deep dive: data storage as a write-ahead log',
      p: ['Messages are appended sequentially to a **write-ahead log** per partition on disk; reads are sequential too. Sequential disk access is fast (hundreds of MB/s even on HDDs, plus the OS page cache), so a database is unnecessary and inferior here. Each partition log is split into **segments**: only the active segment receives writes; older segments are read-only and deleted when retention expires.', 'Message format: key, value, topic, partition, offset, timestamp, size, CRC (integrity). Keep the format identical across producer, broker and consumer to avoid copying (zero-copy transfer from page cache to socket).'],
      c: ['key', 'Append-only segmented logs on disk + page cache + zero-copy = high throughput without a database.'],
      table: [['Field', 'Purpose'], ['key', 'Partition routing, compaction'], ['value', 'Payload'], ['offset', 'Position in partition'], ['timestamp', 'Event/append time'], ['CRC', 'Integrity check']],
      o: { b1: { p: 'segments: 0000.log (ro) … 4200.log (active)' }, note: { t: 'Sequential I/O · page cache · zero-copy' } } },
    { tag: 'STEP 3', n: 'Producers', h: 'Deep dive: producer flow and batching',
      p: ['A producer needs to know the **leader** of each partition: a routing layer (embedded in the producer client library, using metadata from the brokers) sends messages directly to the leader replica. Producers **buffer and batch** messages per partition and send batches: larger batches give higher throughput but more latency (wait to fill the batch). Configure `linger` and batch size per use case: log aggregation favours big batches; trading systems favour small ones.'],
      c: ['tip', 'Client-side routing to partition leaders; batching trades latency for throughput.'],
      o: { p: { sub: 'buffer per partition → batch' }, note: { t: 'batch.size / linger.ms: throughput ↔ latency' } } },
    { tag: 'STEP 3', n: 'Consumers', h: 'Deep dive: consumer flow, push vs pull',
      p: ['**Push** (broker sends to consumers): low latency, but can overwhelm slow consumers. **Pull** (consumers fetch): consumers control their rate, can batch aggressively, and can rewind; idle polling is mitigated with long polling. Kafka-style systems use **pull**.', 'Consumer group flow: a consumer joins the group via the **coordinator** broker; partitions are assigned; the consumer fetches from the last committed offset, processes, and commits offsets to state storage. **Rebalancing** happens when consumers join, leave or crash (detected by missed heartbeats): the coordinator elects a group leader that computes a new partition assignment.'],
      c: ['key', 'Pull-based consumers with offsets; a coordinator rebalances partitions when membership changes.'],
      o: { cg: { s: 'good', sub: 'pull + commit offsets' }, note: { t: 'consumer crash → missed heartbeats → rebalance' } } },
    { tag: 'STEP 3', n: 'Replication', h: 'Deep dive: replication, ISR and acks',
      p: ['Each partition has replicas on several brokers (spread across racks): a **leader** handles reads and writes; **followers** pull from the leader. The **in-sync replicas (ISR)** are those caught up within a configured lag. A message is **committed** once all ISR members have it; consumers only see committed messages.', 'Producer `acks`: **acks=all** waits for all ISR (strongest durability, highest latency); **acks=1** waits for the leader only (data may be lost if the leader dies before followers copy); **acks=0** fire and forget (lowest latency, possible loss). The coordination service elects a new leader from the ISR when a leader fails.'],
      c: ['key', 'Leader + followers per partition; commit when all ISR have it; acks trade durability for latency.'],
      table: [['acks', 'Durability', 'Latency', 'Use'], ['all', 'Highest', 'Highest', 'Payments, orders'], ['1', 'Medium', 'Medium', 'Most events'], ['0', 'Lowest', 'Lowest', 'Metrics, logs']],
      o: { b1: { s: 'good', sub: 'leader P0 · follower P1' }, b3: { sub: 'leader P2 · follower P0 (ISR)' }, note: { t: 'ISR = replicas within lag threshold' } }, f: [['b1', 'b3', 'dim', 'replicate P0'], ['b2', 'b1', 'dim', 'replicate P1']] },
    { tag: 'STEP 3', n: 'Scaling', h: 'Deep dive: scalability',
      p: ['**Producers** scale freely (stateless clients). **Consumer groups** scale by adding consumers, up to the number of partitions; rebalancing reassigns partitions. **Brokers**: when a broker fails, partitions with replicas elsewhere continue; when adding brokers, partitions are redistributed (copy replicas to the new broker first, then remove old ones, to avoid data loss). **Partitions**: adding partitions increases parallelism; existing data stays in old partitions (key → partition mapping changes for new messages, which affects per-key ordering).'],
      c: ['tip', 'Add consumers up to partitions; redistribute replicas carefully when brokers change; adding partitions changes key routing.'],
      o: { note: { t: 'Add broker: copy replicas → switch → remove old copies' } } },
    { tag: 'STEP 3', n: 'Semantics', h: 'Deep dive: delivery semantics',
      p: ['**At-most-once**: producer acks=0 (no retries); consumer commits offset **before** processing. Messages may be lost. **At-least-once**: acks=1 or all with retries; consumer commits **after** processing. Duplicates possible; consumers must be idempotent. **Exactly-once**: idempotent producers (sequence numbers dedup retries) plus transactions committing outputs and offsets together; costly in performance and complexity; used for financial pipelines.', 'Module 10 explains these in depth; in the interview, map each to producer and consumer settings.'],
      c: ['key', 'Delivery semantics = producer acks/retries + when the consumer commits + idempotence/transactions.'],
      table: [['Semantics', 'Producer', 'Consumer commit'], ['At-most-once', 'acks=0, no retry', 'Before processing'], ['At-least-once', 'acks=1/all + retry', 'After processing'], ['Exactly-once', 'Idempotent + transactions', 'Atomically with output']],
      o: { note: { t: 'Choose per topic: metrics at-most-once, orders exactly-once' } } },
    { tag: 'STEP 4', n: 'Extras', h: 'Step 4: advanced features and wrap up',
      p: ['**Message filtering**: consumers may want a subset of a topic; filtering by **tags** in message metadata on the broker avoids sending everything (do not deserialize payloads on brokers). **Delayed and scheduled messages**: store in temporary internal topics and deliver when due (e.g. order cancellation after 30 minutes unpaid), using timing wheels. **Retention**: time- or size-based deletion of old segments; compaction keeps the latest value per key.', 'Wrap up: protocol (Kafka’s binary protocol over TCP), retry and dead-letter topics, historical data archival to object storage (tiered storage).'],
      c: ['tip', 'Tag-based filtering, delayed messages, retention/compaction, DLQ topics, tiered storage.'],
      o: { note: { t: 'tags filter · delay topics + timing wheel · tiered storage' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: distributed message queue',
      table: [['Concern', 'Design'], ['Storage', 'Segmented append-only logs per partition'], ['Throughput', 'Sequential I/O, batching, zero-copy'], ['Ordering', 'Per partition (key routing)'], ['Consumers', 'Pull, groups, offsets, rebalancing'], ['Durability', 'Replicas, ISR, acks'], ['Semantics', 'At-most / at-least / exactly-once settings']],
      c: ['key', 'A distributed queue is a replicated, partitioned log with consumer-managed offsets.'],
      o: { note: { t: 'Theory: Module 10 · Log-based brokers & delivery semantics' } } },
  ],
  code: { title: 'PYTHON · A SEGMENTED PARTITION LOG (TOY BROKER)', src: `import os, struct, zlib

class PartitionLog:
    def __init__(self, path, segment_bytes=64 * 1024 * 1024):
        self.path, self.segment_bytes = path, segment_bytes
        os.makedirs(path, exist_ok=True)
        self.next_offset, self.active = 0, self._open_segment(0)

    def _open_segment(self, base):
        self.base = base
        return open(os.path.join(self.path, f"{base:020d}.log"), "ab")

    def append(self, key: bytes, value: bytes) -> int:
        body = struct.pack(">Q", self.next_offset) + struct.pack(">I", len(key)) + key + value
        self.active.write(struct.pack(">II", len(body), zlib.crc32(body)) + body)   # size + CRC + record
        if self.active.tell() >= self.segment_bytes:                                # roll segment
            self.active.close(); self.active = self._open_segment(self.next_offset + 1)
        self.next_offset += 1
        return self.next_offset - 1

    def delete_expired(self, keep_after_base):          # retention: drop whole old segments
        for f in sorted(os.listdir(self.path)):
            if int(f[:20]) < keep_after_base and int(f[:20]) != self.base:
                os.remove(os.path.join(self.path, f))` },
  quiz: [
    ['Why do message queues like Kafka write to append-only logs instead of a database?', ['Databases are insecure', 'Sequential disk I/O with page cache is very fast and suits ordered streams', 'Logs are smaller', 'For SQL'], 1, 'Sequential.'],
    ['When is a message considered committed?', ['When the producer sends it', 'When all in-sync replicas have it', 'When a consumer reads it', 'After retention'], 1, 'ISR.'],
    ['Committing the consumer offset after processing gives…', ['At-most-once', 'At-least-once', 'Exactly-once', 'No guarantee'], 1, 'May repeat.'],
  ],
},

'design-metrics': {
  min: 22, ref: 'SDI2 ch.5 (Metrics Monitoring and Alerting System)',
  learn: ['Scope an internal metrics, dashboards and alerting platform', 'Model time-series data and choose a time-series database', 'Compare pull vs push collection and scale collectors', 'Use Kafka, aggregation, downsampling and cold storage', 'Design alerting and visualisation'],
  met: ['Stage', 'Choice', 'Why'],
  nodes: {
    src: { x: 100, y: 260, l: 'Metrics sources', i: 'server', sub: 'servers, apps, DBs', w: 170 },
    col: { x: 320, y: 260, l: 'Collectors', i: 'filter', sub: 'pull or push', w: 160, t2: 'worker' },
    kafka: { x: 530, y: 260, l: 'Kafka', i: 'layers', w: 140, t2: 'stream' },
    agg: { x: 530, y: 430, l: 'Stream aggregation', i: 'bolt', sub: 'Flink', w: 170, t2: 'worker' },
    tsdb: { k: 'db', x: 760, y: 260, l: 'Time-series DB', i: 'chart', sub: 'downsampled tiers', w: 180, t2: 'tsdb' },
    alert: { x: 760, y: 90, l: 'Alerting system', i: 'flag', sub: 'rules → notify', w: 170, t2: 'monitor' },
    viz: { x: 940, y: 260, l: 'Dashboards', i: 'grid', w: 120, t2: 'service' },
    sd: { x: 320, y: 90, l: 'Service discovery', i: 'key', sub: 'etcd / ZooKeeper', w: 170, t2: 'coord' },
    note: { k: 'text', x: 760, y: 450, w: 280, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['An internal system for a large company: who uses it? (internal teams). Which metrics? (operational: CPU, memory, request rates, error counts, latency; not business analytics or logs). Scale: 100 million DAU product, **1,000 server pools × 100 machines × 100 metrics ≈ 10 million metrics**. Retention: raw data 7 days, 1-minute resolution for 30 days, 1-hour resolution for 1 year. Alert channels: email, phone, PagerDuty, webhooks.', 'Non-functional: scalability (growing metrics and alerts), low query latency for dashboards and alerts, reliability (do not miss critical alerts), flexibility (new technologies integrate easily). Out of scope: log monitoring, distributed tracing.'],
      c: ['key', '~10 M operational metrics; tiered retention (raw 7 d, 1-min 30 d, 1-h 1 y); reliable alerting.'],
      show: ['src', 'note'], o: { note: { t: '1,000 pools × 100 machines × 100 metrics = 10 M series' } }, m: ['scope', '10 M metrics', 'tiered retention'] },
    { tag: 'STEP 2', n: 'Data model', h: 'Data model: time series',
      p: ['Metrics are **time series**: a metric name, a set of **labels/tags** (host, pool, region), and a series of (timestamp, value) points: `cpu.load{host=i631, region=us-west} 1613707265 0.29`. The workload is **write-heavy and constant** (10 M points every collection interval), while reads are spiky (dashboards, alert queries) and mostly over recent data; queries aggregate over labels and time windows.', 'Relational databases are not optimised for this (time-window aggregates, high write rates, compression). Use a **time-series database**: InfluxDB, Prometheus, TimescaleDB, OpenTSDB, M3, VictoriaMetrics. They compress (delta-of-delta timestamps, XOR floats), index labels, and downsample.'],
      c: ['key', 'Time series = name + labels + (timestamp, value); write-heavy; use a purpose-built TSDB.'],
      table: [['Field', 'Example'], ['Name', 'cpu.load'], ['Labels', 'host=i631, region=us-west'], ['Timestamp', '1613707265'], ['Value', '0.29']],
      o: { note: { t: 'cpu.load{host=i631,region=us-west} 0.29 @ t' } }, m: ['model', 'time series', 'TSDB'] },
    { tag: 'STEP 2', n: 'Components', h: 'High-level design',
      p: ['Five components: **data collection** (gather metrics from sources), **data transmission** (to the system), **data storage** (TSDB), **alerting** (evaluate rules, send notifications), and **visualisation** (dashboards: Grafana). Flow: sources → collectors → (Kafka) → TSDB; the query service serves dashboards and the alerting system.'],
      c: ['key', 'Collect → transmit → store → alert → visualise.'],
      add: ['col', 'tsdb', 'alert', 'viz'], o: { note: { t: 'Grafana dashboards · alert manager · TSDB' } }, f: [['src', 'col', 'acc2', ''], ['col', 'tsdb', 'acc2', ''], ['tsdb', 'viz', 'good', 'queries'], ['tsdb', 'alert', 'warn', 'rules']], m: ['architecture', '5 components', '—'] },
    { tag: 'STEP 3', n: 'Pull vs push', h: 'Deep dive: pull vs push collection',
      p: ['**Pull** (Prometheus): collectors scrape each target’s `/metrics` endpoint at intervals; they need **service discovery** (etcd/ZooKeeper/Kubernetes) to know targets. Pros: easy debugging (curl the endpoint), health detection (a target that cannot be scraped is likely down), works well inside data centres. **Push** (CloudWatch, Graphite, OpenTelemetry): agents on each machine push metrics to collectors through a load balancer. Pros: works for short-lived jobs (batch, serverless) and through firewalls/NAT; can batch.', 'Scale pull collectors with **consistent hashing** so each target is scraped by exactly one collector.'],
      c: ['key', 'Pull: discovery + scraping, great health signal. Push: agents send, good for short-lived jobs. Both work.'],
      add: ['sd'], table: [['', 'Pull', 'Push'], ['Discovery', 'Needed', 'Not needed'], ['Short-lived jobs', 'Hard (needs gateway)', 'Easy'], ['Health signal', 'Built in (scrape fails)', 'Absence of data'], ['Firewalls/NAT', 'Harder', 'Easier'], ['Examples', 'Prometheus', 'CloudWatch, OTel push']],
      o: { sd: { s: 'good', p: 'targets list' }, note: { t: 'Collectors sharded by consistent hashing over targets' } }, f: [['sd', 'col', 'dim', 'targets'], ['col', 'src', 'acc2', 'scrape /metrics']] },
    { tag: 'STEP 3', n: 'Kafka', h: 'Deep dive: scaling the pipeline with Kafka',
      p: ['If the TSDB is down or slow, collected data could be lost. Put **Kafka** between collectors and the TSDB: it buffers data durably, decouples collection from storage, and lets several consumers process the stream (storage, stream aggregation, anomaly detection). Partition by **metric name** (or name + labels) so related data is processed together and consumers can aggregate per metric; prioritise important metrics with separate topics.', 'Alternative at very large scale: Facebook’s Gorilla in-memory TSDB designed to stay writable during partial failures, avoiding a queue.'],
      c: ['tip', 'Kafka buffers and decouples; partition by metric name; separate topics for priority metrics.'],
      add: ['kafka'], o: { kafka: { s: 'good', p: 'partitioned by metric name' }, note: { t: 'TSDB outage → data waits in Kafka (retention)' } }, f: [['col', 'kafka', 'acc2', ''], ['kafka', 'tsdb', 'acc2', 'consume']] },
    { tag: 'STEP 3', n: 'Aggregation', h: 'Deep dive: where to aggregate',
      p: ['Aggregation can happen at the **collection agent** (simple counters per minute before sending: less data, less flexibility), at the **ingestion pipeline** (a stream processor like Flink aggregates before writing: drastically reduces writes, but late events and loss of raw precision are issues), or at **query time** (store raw data, aggregate when queried: flexible but slower queries).', 'Common: keep raw recent data and pre-aggregate common rollups in the pipeline.'],
      c: ['tip', 'Aggregate at agent, pipeline or query time: trade flexibility for write and query cost.'],
      add: ['agg'], o: { agg: { s: 'good', p: 'per-minute rollups' }, note: { t: 'agent: cheap · pipeline: fewer writes · query: flexible' } }, f: [['kafka', 'agg', 'acc2', ''], ['agg', 'tsdb', 'acc2', 'rollups']] },
    { tag: 'STEP 3', n: 'Storage', h: 'Deep dive: storage, downsampling and cold data',
      p: ['Studies (Facebook’s Gorilla paper) found ~85% of queries hit data from the **last 26 hours**, so optimise for recent data: in-memory or SSD caches for hot data. **Downsampling** reduces resolution for older data per retention policy: raw for 7 days, 1-minute aggregates for 30 days, 1-hour for 1 year. **Cold storage** (object storage) holds rarely accessed old data cheaply. **Compression** (delta-of-delta timestamps, XOR for float values) shrinks storage by 10× or more.', 'Space: 10 M metrics × 1 point per 10 s × 16 bytes ≈ 1.4 TB/day raw before compression.'],
      c: ['key', 'Most queries are recent: hot recent data, downsampled tiers for older data, cold storage, heavy compression.'],
      table: [['Age', 'Resolution', 'Storage'], ['< 7 days', 'Raw (10 s)', 'Hot (SSD/memory)'], ['7–30 days', '1 minute', 'Warm'], ['30 days – 1 year', '1 hour', 'Cold (object storage)']],
      o: { tsdb: { s: 'good', sub: 'raw 7 d · 1 m 30 d · 1 h 1 y' }, note: { t: '85% of queries ≤ 26 h old (Gorilla)' } } },
    { tag: 'STEP 3', n: 'Alerting', h: 'Deep dive: the alerting system',
      p: ['Alert rules (YAML: expression, threshold, duration, severity, notification channel) are loaded into a cache. The **alert manager** evaluates rules at intervals by querying the TSDB; when a condition holds for the configured duration, it creates an alert. It **deduplicates** alerts (the same incident from many instances becomes one), stores alert state (inactive, pending, firing, resolved) in a key-value store for reliability (at-least-once notification), and publishes alerts to Kafka; **alert consumers** send them through email, SMS, PagerDuty or webhooks with retries.', 'Buy vs build: many companies use Prometheus Alertmanager, Grafana, or managed services; justify building only at very large scale.'],
      c: ['key', 'Rules → periodic evaluation → dedup + state store → Kafka → notification channels with retries.'],
      o: { alert: { s: 'hot', p: 'firing: error_rate > 5% for 5m' }, note: { t: 'states: inactive → pending → firing → resolved' } }, f: [['tsdb', 'alert', 'warn', 'evaluate'], ['alert', 'viz', 'dim', '']] },
    { tag: 'STEP 4', n: 'Wrap up', h: 'Step 4: visualisation and wrap up',
      p: ['Visualisation: dashboards over metrics at various time scales; use a mature product (**Grafana**) rather than building one. Final design: collectors (pull with service discovery or push agents) → Kafka → stream aggregation → TSDB with tiered retention and compression → query service with cache → dashboards and alert manager → notification channels. Discussion points: pull vs push, aggregation location, hot/cold storage, alert deduplication, buy vs build, and keeping metric cardinality under control (Module 13).'],
      c: ['tip', 'Use off-the-shelf visualisation; focus the design on ingestion, storage tiers and alerting.'],
      o: { note: { t: 'Cardinality control · buy vs build · Grafana' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: metrics and alerting',
      table: [['Stage', 'Design'], ['Collect', 'Pull (discovery) or push (agents)'], ['Transmit', 'Kafka buffer, partitioned by metric'], ['Aggregate', 'Agent / pipeline / query time'], ['Store', 'TSDB, compression, downsampling, cold tier'], ['Alert', 'Rules, dedup, state, Kafka, channels'], ['Visualise', 'Grafana']],
      c: ['key', 'A write-heavy time-series pipeline optimised for recent data and reliable alerts.'],
      o: { note: { t: 'Related: Module 13 · Observability' } } },
  ],
  code: { title: 'YAML + PROMQL · SCRAPE CONFIG, RECORDING RULE AND ALERT', src: `scrape_configs:
  - job_name: api
    scrape_interval: 10s
    kubernetes_sd_configs: [{ role: pod }]          # service discovery for pull collection

rule_groups:
  - name: rollups
    interval: 1m
    rules:
      - record: job:http_requests:rate1m           # pre-aggregated rollup (downsampling-friendly)
        expr: sum by (job) (rate(http_requests_total[1m]))
  - name: alerts
    rules:
      - alert: HighErrorRate
        expr: sum by (job) (rate(http_requests_total{status=~"5.."}[5m])) / sum by (job) (rate(http_requests_total[5m])) > 0.05
        for: 5m                                    # pending → firing after 5 minutes
        labels: { severity: page }
        annotations: { summary: "{{ $labels.job }} error rate above 5%" }` },
  quiz: [
    ['Why use a time-series database instead of a relational one for metrics?', ['SQL is unavailable', 'It is optimised for high write rates, time-window aggregation, compression and downsampling', 'It is smaller', 'For joins'], 1, 'Purpose-built.'],
    ['A benefit of pull-based collection is…', ['Works for short-lived jobs', 'A failed scrape is a built-in health signal and endpoints are easy to debug', 'No service discovery', 'Works through NAT'], 1, 'Pull pros.'],
    ['Why downsample old metrics?', ['Accuracy', 'Most queries target recent data; lower resolution saves storage for older data', 'Security', 'Alerting'], 1, 'Retention tiers.'],
  ],
},
};
