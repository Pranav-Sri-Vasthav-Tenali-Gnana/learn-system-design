// Module 17 · Money, Data & Scale Designs (SDI2 ch.6–13). Original walkthroughs; books cited as further reading.
export default {
'design-ad-click': {
  min: 24, ref: 'SDI2 ch.6 (Ad Click Event Aggregation) · DDIA ch.11 (stream processing)',
  learn: ['Scope click aggregation for billing and real-time bidding dashboards', 'Estimate a billion-click-per-day event stream and its storage', 'Aggregate in tumbling and sliding windows keyed by ad id', 'Handle late events with watermarks and reconcile against a batch path', 'Use HyperLogLog and count-min sketch when exact counts are too costly'],
  met: ['Concern', 'Choice', 'Why'],
  nodes: {
    u: { k: 'user', x: 80, y: 260, n: 3, l: 'Ad viewers', sub: 'clicks' },
    log: { x: 250, y: 260, l: 'Log watchers', i: 'doc', sub: 'click logs', w: 150, t2: 'service' },
    mq: { x: 430, y: 260, l: 'Raw click topic', i: 'layers', sub: 'Kafka, by ad_id', w: 170, t2: 'stream' },
    agg: { x: 620, y: 150, l: 'Aggregation service', i: 'gear', sub: 'map · aggregate · reduce', w: 200, t2: 'worker' },
    mq2: { x: 620, y: 380, l: 'Aggregated topic', i: 'layers', sub: 'per-minute counts', w: 180, t2: 'topic' },
    raw: { k: 'db', x: 430, y: 450, l: 'Raw store', i: 'db', sub: 'Cassandra / S3', w: 160, t2: 'nosql' },
    adb: { k: 'db', x: 850, y: 380, l: 'Aggregation DB', i: 'db', sub: 'ad_id, minute, count', w: 190, t2: 'tsdb' },
    q: { x: 850, y: 150, l: 'Query service', i: 'chart', sub: 'dashboards, top-N', w: 170, t2: 'service' },
    rec: { x: 250, y: 440, l: 'Reconciliation', i: 'check', sub: 'nightly batch', w: 160, t2: 'cron' },
    win: { k: 'chips', x: 620, y: 40, w: 340, l: 'WINDOWS (1-MIN TUMBLING)', c: ['12:00', '12:01', '12:02', '12:03', 'late →'] },
    note: { k: 'text', x: 250, y: 90, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: what are we counting, and for whom?',
      p: ['Clarify the inputs: click events arrive as log lines with `ad_id`, `click_timestamp`, `user_id`, `ip` and `country`. Two queries matter: **how many clicks did ad X get in the last M minutes** and **what are the top N most-clicked ads in the last M minutes**, both filterable by country or device.', 'Non-functional: the numbers feed **billing** and **real-time bidding**, so correctness matters more than in a vanity counter. Late and duplicate events must be handled, the pipeline must tolerate partial failure, and end-to-end latency should be a few minutes for dashboards (bidding wants seconds).'],
      c: ['key', 'Two queries: clicks per ad over the last M minutes, and top N ads. Results drive money, so accuracy and dedup are first-class requirements.'],
      show: ['u', 'note'], o: { note: { t: 'GET /v1/ads/{ad_id}/aggregated_count?from&to&filter · GET /v1/ads/popular_ads?count=N&window=M' } }, m: ['scope', 'count + top-N', 'billing-grade'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope estimation',
      p: ['Assume 1 billion ad clicks per day across 2 million ads. Average write rate: 10⁹ ÷ 86,400 ≈ **11,600 clicks/s**; peak at 5× ≈ **58,000/s**. A raw click record is about 100 bytes, so raw data is 100 GB/day or roughly **3 TB/month**.', 'The aggregated data is far smaller: 2 M ads × 1,440 minutes × ~20 bytes ≈ 58 GB/day if every ad clicked every minute, much less in practice because most ads are quiet most minutes.'],
      c: ['tip', '~11.6k clicks/s average, ~58k/s peak; 100 GB/day raw. Aggregates are an order of magnitude smaller.'],
      table: [['Quantity', 'Value'], ['Clicks/day', '1 billion'], ['Average QPS', '≈ 11,600'], ['Peak QPS (5×)', '≈ 58,000'], ['Raw storage', '100 GB/day ≈ 3 TB/month']],
      o: { note: { t: '10⁹ ÷ 86,400 ≈ 11,574/s · × 5 peak ≈ 58k/s' } }, m: ['estimates', '58k/s peak', '3 TB/month raw'] },
    { tag: 'STEP 2', n: 'High level', h: 'High-level design: a streaming pipeline with two sinks',
      p: ['Log watchers on the ad servers ship click events into a **raw click topic** (Kafka) partitioned by `ad_id`. The **aggregation service** consumes it, counts clicks per ad per minute and writes results to a second **aggregated topic**, which a writer drains into the **aggregation database**. The **query service** reads only aggregates.', 'Raw events are also persisted (Cassandra or object storage) so they can be **replayed** and **reconciled**. Putting a queue between every stage decouples producers from consumers and lets each stage scale and fail independently (DDIA’s log-as-backbone idea).'],
      c: ['key', 'Raw topic → aggregator → aggregated topic → aggregation DB → query service. Keep raw events for replay.'],
      add: ['log', 'mq', 'agg', 'mq2', 'raw', 'adb', 'q'], f: [['u', 'log', 'acc2', 'click'], ['log', 'mq', 'acc2', 'append'], ['mq', 'agg', 'acc2', 'consume'], ['agg', 'mq2', 'acc2', 'counts'], ['mq2', 'adb', 'acc2', 'write'], ['q', 'adb', 'good', 'read'], ['mq', 'raw', 'dim', 'archive']], m: ['pipeline', 'Kafka both ends', 'replayable'] },
    { tag: 'STEP 3', n: 'Data model', h: 'Deep dive: raw vs aggregated data',
      p: ['Store **both**. Raw rows `(ad_id, click_ts, user_id, ip, country)` are the source of truth for audits, debugging and recomputation, but scanning them for every query is far too slow. Aggregated rows `(ad_id, minute, filter_id, count)` answer dashboards in milliseconds.', 'For top-N, the aggregator also emits `(window_minute, top_ads[])`. Filters such as country are pre-aggregated as extra dimensions (a **star schema** of filter ids) so the query service never touches raw data. Write-heavy, time-ordered data fits a wide-column store like Cassandra or a time-series DB.'],
      c: ['tip', 'Raw data = truth and replay; aggregated data = fast queries. Pre-aggregate the filter dimensions you need.'],
      table: [['Table', 'Key', 'Used for'], ['raw_clicks', 'ad_id, click_ts', 'Audit, replay, reconciliation'], ['ad_counts', 'ad_id, minute, filter_id', 'Count queries'], ['top_ads', 'window_minute', 'Top-N queries']],
      o: { raw: { s: 'good' }, adb: { s: 'good' }, note: { t: 'Query service never scans raw clicks' } } },
    { tag: 'STEP 3', n: 'Windows', h: 'Deep dive: map, aggregate, reduce in windows',
      p: ['The aggregator is a small DAG: **map** nodes read partitions and route by `ad_id % k`; **aggregate** nodes keep an in-memory counter per ad for the current **1-minute tumbling window**; a **reduce** node merges per-node top-N heaps into a global top-N.', 'Tumbling windows (fixed, non-overlapping) suit per-minute counts. Top-N over the “last M minutes” is a **sliding window**, computed by summing the last M tumbling buckets. Each aggregate node is effectively a stream processor such as Flink holding windowed state.'],
      c: ['key', 'Tumbling 1-minute windows per ad; sliding windows are sums of recent tumbling buckets; reduce merges partial top-N heaps.'],
      add: ['win'], o: { agg: { p: 'count[ad][minute]++' }, win: { hl: [2] } }, f: [['mq', 'agg', 'acc2', 'ad_id % k'], ['agg', 'mq2', 'good', 'flush at window end']], m: ['windows', 'tumbling + sliding', 'map/agg/reduce'] },
    { tag: 'STEP 3', n: 'Event time', h: 'Deep dive: event time, late events and watermarks',
      p: ['Use **event time** (`click_timestamp`) rather than processing time, or a backlog after an outage would pile clicks into the wrong minute and bill the wrong period. The catch: events arrive **late** (mobile buffering, network retries), so when is a window done?', 'A **watermark** says “I believe all events up to time T have arrived”: e.g. close a window 15 seconds after its end. Events later than that either update the result via a correction or get counted by the **nightly reconciliation**. Longer watermarks raise accuracy but add latency (DDIA ch.11 trade-off).'],
      c: ['warn', 'Processing time is simpler but wrong after backlogs. Event time + watermark trades a little latency for correct buckets.'],
      o: { win: { hl: [2], bad: [4] }, note: { t: 'window 12:02 closes at 12:03:15 (15 s watermark)' } }, m: ['event time', 'watermark 15 s', 'late → reconcile'] },
    { tag: 'STEP 3', n: 'Exactly once', h: 'Deep dive: delivery guarantees and dedup',
      p: ['If the aggregator crashes after updating counts but before committing its Kafka offset, the restart **reprocesses** the same clicks and double counts: overbilling. Fix it by making the result and the offset commit **atomic**: store the consumed offset together with the window result (or use Kafka transactions / Flink checkpoints), so recovery resumes from a consistent snapshot.', 'Duplicates also come from clients and log shippers. Deduplicate on a click id within the watermark horizon, and filter fraudulent clicks (same IP bursts) upstream with rules or a model.'],
      c: ['key', 'Commit offsets atomically with results (checkpointing) for effectively-once counts; dedup on click id.'],
      o: { agg: { p: 'checkpoint: offset + state' }, mq2: { badge: 'exactly once' } }, f: [['agg', 'mq2', 'good', 'tx: counts + offset']] },
    { tag: 'STEP 3', n: 'Sketches', h: 'Deep dive: HyperLogLog and count-min sketch',
      p: ['Some questions are expensive to answer exactly. **Unique users per ad** needs a set per ad: millions of ids. **HyperLogLog** estimates distinct counts in about **12 KB** per counter with ~0.8% error, and HLLs for minutes merge into hours by taking register-wise maxima.', '**Count-min sketch** estimates per-key frequencies in fixed memory: d hash rows × w counters, take the minimum across rows. It never undercounts and overcounts by at most about εN with w ≈ e/ε. Use it for heavy hitters (top ads, hot IPs for fraud) on the fast path; keep exact counts for billing.'],
      c: ['tip', 'HLL: distinct counts in ~12 KB, mergeable. Count-min: approximate frequencies, only overestimates. Exact counts for invoices.'],
      table: [['Need', 'Structure', 'Memory'], ['Distinct users', 'HyperLogLog', '~12 KB, ±0.8%'], ['Heavy hitters', 'Count-min + heap', 'd × w counters'], ['Billing counts', 'Exact counters', 'per ad per minute']],
      o: { agg: { sub: 'counts + HLL + CMS' }, note: { t: 'Approximate for dashboards and fraud; exact for money' } }, m: ['sketches', 'HLL 12 KB', 'CMS overcounts only'] },
    { tag: 'STEP 3', n: 'Reconcile & scale', h: 'Deep dive: reconciliation, hot ads and scaling',
      p: ['A streaming result can drift (late events, bugs). A **nightly batch job** recomputes counts from raw data and compares them with the streaming aggregates; discrepancies are corrected before invoicing. This is a lambda-style safety net; with replayable raw logs a fixed job can also **recompute** a day (kappa style).', 'Scale by adding Kafka partitions and aggregator nodes (rebalance by `ad_id`). A **hot ad** can overload one node: give it extra aggregate workers that each count a slice, then merge. Run the pipeline in multiple regions and keep raw logs replicated.'],
      c: ['key', 'Batch reconciliation is the auditor; streaming is the fast path. Split hot ads across workers and merge.'],
      add: ['rec'], f: [['raw', 'rec', 'acc2', 'recompute'], ['rec', 'adb', 'warn', 'correct drift'], ['mq', 'agg', 'acc2', 'scale partitions']], o: { rec: { s: 'good' } } },
    { tag: 'STEP 4', n: 'Wrap up', h: 'Step 4: monitoring and follow-ups',
      p: ['Monitor consumer lag per partition, window latency, late-event rate, dedup hit rate and the reconciliation diff (should be near zero). Alert when lag threatens the bidding SLA.', 'Follow-ups an interviewer may ask: changing window size (re-run from raw), adding a new filter dimension (backfill via replay), or GDPR deletion (raw store retention plus aggregated data that holds no personal fields).'],
      c: ['tip', 'Watch lag, late-event rate and reconciliation diff. Replay from raw solves most “we changed the rules” follow-ups.'],
      o: { note: { t: 'Alerts: consumer lag, late %, reconcile diff ≠ 0' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: ad click aggregation',
      table: [['Concern', 'Choice', 'Why'], ['Ingest', 'Kafka by ad_id', 'Ordered, replayable, scalable'], ['Aggregation', 'Tumbling 1-min windows', 'Cheap per-minute counts'], ['Time', 'Event time + watermark', 'Correct buckets after delays'], ['Correctness', 'Atomic offset + state, dedup', 'No double billing'], ['Approximation', 'HLL, count-min', 'Fixed memory for distinct/heavy hitters'], ['Safety net', 'Nightly reconciliation', 'Catches drift before invoices']],
      c: ['key', 'Stream for speed, batch for truth, sketches for scale, checkpoints for money.'],
      o: { note: { t: 'Concept links: stream processing, windows, exactly-once (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON · TUMBLING WINDOW + WATERMARK + COUNT-MIN SKETCH', src: `import hashlib
from collections import defaultdict

WINDOW, WATERMARK = 60, 15          # seconds

class CountMin:
    def __init__(self, width=2048, depth=4):
        self.w, self.d = width, depth
        self.t = [[0] * width for _ in range(depth)]
    def _h(self, key, i):
        return int(hashlib.blake2b(f"{i}:{key}".encode(), digest_size=8).hexdigest(), 16) % self.w
    def add(self, key, n=1):
        for i in range(self.d): self.t[i][self._h(key, i)] += n
    def estimate(self, key):          # never below the true count
        return min(self.t[i][self._h(key, i)] for i in range(self.d))

class Aggregator:
    def __init__(self):
        self.open = defaultdict(lambda: defaultdict(int))   # window_start -> ad_id -> count
        self.seen = set()                                     # click ids inside the watermark horizon
        self.cms = CountMin()
        self.max_event_ts = 0
    def on_click(self, click_id, ad_id, ts):
        if click_id in self.seen: return                      # dedup
        self.seen.add(click_id)
        self.max_event_ts = max(self.max_event_ts, ts)
        start = ts - ts % WINDOW
        if start + WINDOW + WATERMARK <= self.max_event_ts:
            return "late"                                     # left for reconciliation
        self.open[start][ad_id] += 1
        self.cms.add(ad_id)
        return self.flush()
    def flush(self):
        out = []
        for start in sorted(self.open):
            if start + WINDOW + WATERMARK <= self.max_event_ts:
                out.append((start, dict(self.open.pop(start))))   # emit with the consumer offset, atomically
        return out

agg = Aggregator()
events = [("c1", "ad7", 5), ("c2", "ad7", 30), ("c2", "ad7", 31), ("c3", "ad9", 59),
          ("c4", "ad7", 62), ("c5", "ad9", 50), ("c6", "ad7", 80), ("c7", "ad9", 20)]
for cid, ad, ts in events:
    r = agg.on_click(cid, ad, ts)
    if r: print(f"t={ts}: {r}")       # window [0,60) closes once event time passes 75
print("count-min estimate ad7:", agg.cms.estimate("ad7"))` },
  quiz: [
    ['Why aggregate by event time instead of processing time?', ['It is faster', 'Backlogs would otherwise put clicks in the wrong minute', 'Kafka requires it', 'It removes duplicates'], 1, 'Billing periods depend on when the click happened.'],
    ['What does a count-min sketch guarantee?', ['Exact counts', 'It never underestimates a key’s count', 'It counts distinct users', 'It sorts keys'], 1, 'Collisions only add.'],
    ['What is the nightly reconciliation job for?', ['Deleting raw data', 'Recomputing counts from raw events to correct streaming drift', 'Training models', 'Rebalancing Kafka'], 1, 'Batch as the auditor.'],
  ],
},

'design-hotel-booking': {
  min: 22, ref: 'SDI2 ch.7 (Hotel Reservation System) · DDIA ch.7 (transactions, write skew)',
  learn: ['Scope a hotel reservation system for a large chain', 'Model inventory per room type per date instead of per room', 'Prevent double booking with idempotency keys and concurrency control', 'Compare pessimistic locking, optimistic locking and database constraints', 'Scale with sharding by hotel id, caching and microservice boundaries'],
  met: ['Problem', 'Technique', 'Trade-off'],
  nodes: {
    u: { k: 'user', x: 80, y: 260, n: 2, l: 'Guests', sub: 'web / app' },
    gw: { x: 250, y: 260, l: 'API gateway', i: 'shield', sub: 'auth, rate limit', w: 160, t2: 'gateway' },
    hotel: { x: 470, y: 110, l: 'Hotel service', i: 'server', sub: 'hotels, rooms (cached)', w: 190, t2: 'service' },
    rate: { x: 470, y: 230, l: 'Rate service', i: 'dollar', sub: 'price per date', w: 170, t2: 'service' },
    res: { x: 470, y: 360, l: 'Reservation service', i: 'check', sub: 'inventory + bookings', w: 200, t2: 'service' },
    pay: { x: 470, y: 470, l: 'Payment service', i: 'dollar', sub: 'PSP', w: 170, t2: 'extapi' },
    inv: { k: 'db', x: 760, y: 360, l: 'Inventory DB', i: 'db', sub: 'room_type × date', w: 190, t2: 'sql' },
    cache: { x: 760, y: 170, l: 'Inventory cache', i: 'bolt', sub: 'Redis, read path', w: 180, t2: 'cache' },
    row: { k: 'chips', x: 760, y: 470, w: 320, l: 'ROOM_TYPE_INVENTORY (hotel 7, king)', c: ['Jun 1: 98/100', 'Jun 2: 100/100', 'Jun 3: 97/100'] },
    note: { k: 'text', x: 250, y: 90, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['Scope: a chain with **5,000 hotels and 1 million rooms**. Guests view hotel and room-type pages, reserve a **room type** (not a specific room number) for a date range, pay in full at booking and may cancel. Hotel staff manage rooms and rates. Allow **10% overbooking** as hotels do.', 'Non-functional: **no double booking** beyond the overbooking allowance, high concurrency on popular hotels during sales, and moderate latency. Correctness wins over availability for the booking path.'],
      c: ['key', 'Reserve a room type for a date range; pay up front; 10% overbooking allowed; never oversell beyond that.'],
      show: ['u', 'note'], o: { note: { t: 'POST /v1/reservations {hotelId, roomTypeId, startDate, endDate, reservationId}' } }, m: ['scope', '1 M rooms', 'no double booking'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope estimation',
      p: ['1 M rooms at 70% occupancy with an average stay of 3 nights ≈ 1,000,000 × 0.7 ÷ 3 ≈ **233,000 reservations/day** ≈ **3 reservations/s**. Writes are tiny; the scale lives on the read side: if 10% of room-detail viewers reserve and 10% of hotel-page viewers open a room-detail page, that is ~**30 room-detail views/s** and ~**300 hotel-page views/s**.', 'So the booking database is not a throughput problem: the hard part is **concurrency** on the same room type and date during flash sales.'],
      c: ['tip', '~3 bookings/s: correctness, not throughput, is the challenge.'],
      table: [['Quantity', 'Value'], ['Reservations/day', '≈ 233,000'], ['Booking TPS', '≈ 3'], ['Room-detail views/s', '≈ 30'], ['Hotel page views/s', '≈ 300']],
      o: { note: { t: '10⁶ × 0.7 ÷ 3 ≈ 233k/day ÷ 86,400 ≈ 3 TPS' } }, m: ['estimates', '3 TPS', 'read funnel 100×'] },
    { tag: 'STEP 2', n: 'High level', h: 'High-level design: services around one transactional core',
      p: ['An **API gateway** routes to the **hotel service** (static hotel and room info, heavily cached), the **rate service** (price per room type per date, which changes with demand), the **reservation service** (inventory and bookings) and the **payment service** that talks to a payment service provider.', 'Keep the reservation and inventory tables in **one relational database** so a booking is a single ACID transaction. Splitting them across microservices would force a saga or 2PC for every booking (DDIA ch.9), which is exactly where double booking creeps in.'],
      c: ['key', 'Microservices around the edge, but inventory + reservations live in one ACID database.'],
      add: ['gw', 'hotel', 'rate', 'res', 'pay', 'inv'], f: [['u', 'gw', 'acc2', ''], ['gw', 'hotel', 'acc2', 'browse'], ['gw', 'rate', 'acc2', 'price'], ['gw', 'res', 'acc2', 'book'], ['res', 'inv', 'good', 'tx'], ['res', 'pay', 'acc2', 'charge']], m: ['services', 'one ACID core', 'gateway'] },
    { tag: 'STEP 3', n: 'Data model', h: 'Deep dive: inventory per room type per date',
      p: ['Guests book a room type, so do not track availability per physical room. Keep a **room_type_inventory** row per `(hotel_id, room_type_id, date)` with `total_inventory` and `total_reserved`. A 3-night stay touches 3 rows. Room numbers are assigned at check-in.', 'Size: 5,000 hotels × 20 room types × 730 days (two years ahead) ≈ **73 million rows**: one database handles it, with sharding by hotel id as a later option. Reservations reference the inventory dates and carry a status (`pending`, `paid`, `cancelled`, `refunded`).'],
      c: ['tip', 'One row per hotel × room type × date; booking checks every night of the stay.'],
      add: ['row'], o: { inv: { s: 'good' }, row: { hl: [0, 2] } }, table: [['Column', 'Example'], ['hotel_id, room_type_id, date', '7, king, 2027-06-01'], ['total_inventory', '100'], ['total_reserved', '98']], m: ['data model', '73 M rows', 'per date'] },
    { tag: 'STEP 3', n: 'Double click', h: 'Deep dive: the same user clicks “Book” twice',
      p: ['Problem one is the **same** request arriving twice (double click, retry after a timeout). The fix is an **idempotency key**: the client generates `reservation_id` when it renders the confirmation page and sends it with the request. The reservations table has a **unique constraint** on it, so the second insert fails and the API returns the original result.', 'This is the same idempotency-key pattern used by payment APIs: the key turns at-least-once retries into exactly-once effects.'],
      c: ['key', 'Client-generated reservation_id + unique constraint = safe retries.'],
      o: { res: { badge: 'idempotent' }, note: { t: 'INSERT … (reservation_id PK) → duplicate key → return first result' } }, m: ['retries', 'idempotency key', 'unique index'] },
    { tag: 'STEP 3', n: 'Race', h: 'Deep dive: two users race for the last room',
      p: ['Problem two: two **different** users see 1 room left and both book. Each transaction reads `total_reserved = 99`, checks `99 + 1 ≤ 100` and writes 100: classic **lost update / write skew** under snapshot isolation (DDIA ch.7). Both commit; the hotel is overbooked.', 'Three fixes: **pessimistic locking** (`SELECT … FOR UPDATE` on the inventory rows), **optimistic locking** (a version column checked on update, retry on conflict), or a **database constraint** (`CHECK (total_reserved <= total_inventory * 1.1)`) so the second commit is rejected.'],
      c: ['warn', 'Read-check-write in two transactions without a lock or constraint is a write-skew bug.'],
      o: { row: { bad: [0] }, note: { t: 'T1 read 99 → write 100 · T2 read 99 → write 100 · oversold' } }, f: [['res', 'inv', 'bad', 'T1 + T2 race']] },
    { tag: 'STEP 3', n: 'Locking', h: 'Deep dive: choosing the concurrency control',
      p: ['**Pessimistic** locking is simple and correct but holds locks across the transaction, and multi-row locks risk deadlocks (lock dates in a fixed order). **Optimistic** locking (`UPDATE … SET total_reserved = total_reserved + 1, version = version + 1 WHERE … AND version = :v`) has no locks and shines when contention is low, which is the common case at 3 TPS.', 'A **constraint** is the least code and is enforced by the database itself. Best practice: optimistic or a conditional update for normal traffic plus the constraint as a backstop. Under extreme contention (flash sales), many optimistic retries fail; queueing per room type helps there.'],
      c: ['key', 'Low contention → optimistic update or constraint. High contention → locks or a per-key queue.'],
      table: [['Technique', 'Pros', 'Cons'], ['Pessimistic (FOR UPDATE)', 'Simple, no retries', 'Lock waits, deadlocks'], ['Optimistic (version)', 'No locks, fast when calm', 'Retry storms under contention'], ['DB constraint', 'Enforced in DB', 'Not portable to every store']],
      o: { row: { bad: [], hl: [0] }, inv: { p: 'UPDATE … WHERE reserved + n <= cap' } }, f: [['res', 'inv', 'good', 'conditional update']], m: ['concurrency', 'optimistic + CHECK', 'retry on conflict'] },
    { tag: 'STEP 3', n: 'Scale & cache', h: 'Deep dive: scaling reads and the cache',
      p: ['If the system grows to booking.com scale (1,000× more), shard inventory by **hotel_id** (all dates of a hotel stay on one shard, so a booking remains a single-shard transaction). Put a **Redis inventory cache** in front of the search and room pages: key `hotel:room_type:date` → available count.', 'The cache is only for reads; the database stays the source of truth and still checks inventory at booking time. Keep the cache fresh with **CDC** from the database (Debezium → cache updater). A stale cache only means a user occasionally sees “available” and then gets a polite failure.'],
      c: ['tip', 'Shard by hotel_id to keep bookings single-shard; cache availability for reads; DB validates on write.'],
      add: ['cache'], f: [['gw', 'cache', 'good', 'availability reads'], ['inv', 'cache', 'dim', 'CDC update'], ['res', 'inv', 'good', 'authoritative check']], o: { cache: { s: 'good' } } },
    { tag: 'STEP 3', n: 'Payments', h: 'Deep dive: reservation and payment consistency',
      p: ['Booking and payment span two systems. Flow: create the reservation as `pending` (inventory held), call the payment service with the same idempotency key, then mark `paid`. If payment fails or times out, release inventory after a hold timeout. If services are split into separate databases, use a **saga** with compensating actions (refund, release).', 'Hold expiry runs as a scheduled sweep: pending reservations older than e.g. 10 minutes release their inventory.'],
      c: ['key', 'Pending hold → idempotent payment → paid; compensations (release, refund) undo partial work.'],
      o: { pay: { s: 'good', p: 'idempotency-key = reservation_id' }, res: { sub: 'pending → paid / released' } }, f: [['res', 'pay', 'acc2', 'charge(key)'], ['pay', 'res', 'good', 'paid']] },
    { tag: 'STEP 4', n: 'Wrap up', h: 'Step 4: extensions',
      p: ['Extensions: per-room assignment at check-in, dynamic pricing in the rate service, cancellation and refund policies, loyalty points, and multi-region read replicas for browsing. Monitor booking conflicts, optimistic retry rates, hold expiries and payment failures.', 'Interview tip: say “room type, per date” and “idempotency key plus conditional update” early; those two ideas are what interviewers listen for.'],
      c: ['tip', 'Inventory per date + idempotency + conditional update: the three sentences that carry this design.'],
      o: { note: { t: 'Metrics: optimistic retries, overbook rejections, holds expired' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: hotel reservation',
      table: [['Problem', 'Technique', 'Trade-off'], ['Duplicate submit', 'Idempotency key + unique index', 'Client must keep the key'], ['Last-room race', 'Conditional update / version / CHECK', 'Retries under contention'], ['Read load', 'Redis cache via CDC', 'Slightly stale availability'], ['Growth', 'Shard by hotel_id', 'Cross-hotel queries harder'], ['Payment', 'Pending hold + saga', 'Hold expiry sweep']],
      c: ['key', 'Make every booking a single-shard ACID update guarded against both retries and races.'],
      o: { note: { t: 'Concept links: transactions, idempotency, optimistic locking (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON · SQLITE BOOKING WITH IDEMPOTENCY KEY + CONDITIONAL UPDATE', src: `import sqlite3, datetime as dt

db = sqlite3.connect(":memory:", isolation_level=None)
db.executescript("""
CREATE TABLE inventory(hotel INT, room_type TEXT, day TEXT, total INT, reserved INT,
  PRIMARY KEY(hotel, room_type, day), CHECK (reserved <= total * 1.1));
CREATE TABLE reservations(id TEXT PRIMARY KEY, hotel INT, room_type TEXT, start TEXT, nights INT, status TEXT);
""")
for d in range(3):
    db.execute("INSERT INTO inventory VALUES (7,'king',?,100,99)", (str(dt.date(2027, 6, 1) + dt.timedelta(d)),))

def book(res_id, hotel, room_type, start, nights):
    days = [str(dt.date.fromisoformat(start) + dt.timedelta(i)) for i in range(nights)]
    db.execute("BEGIN IMMEDIATE")
    try:
        db.execute("INSERT INTO reservations VALUES (?,?,?,?,?,'pending')", (res_id, hotel, room_type, start, nights))
        for day in days:                                 # same order every time: no deadlocks
            cur = db.execute("""UPDATE inventory SET reserved = reserved + 1
                                WHERE hotel=? AND room_type=? AND day=? AND reserved + 1 <= total""",
                             (hotel, room_type, day))
            if cur.rowcount == 0: raise ValueError("sold out " + day)
        db.execute("COMMIT"); return "booked"
    except sqlite3.IntegrityError:
        db.execute("ROLLBACK"); return "duplicate: returning original reservation"
    except ValueError as e:
        db.execute("ROLLBACK"); return str(e)

print(book("r-1", 7, "king", "2027-06-01", 3))   # booked
print(book("r-1", 7, "king", "2027-06-01", 3))   # duplicate (idempotent retry)
print(book("r-2", 7, "king", "2027-06-01", 3))   # sold out 2027-06-01` },
  quiz: [
    ['Why model inventory per room type per date?', ['Guests book a room type for dates; room numbers come at check-in', 'It saves money', 'Rooms never change', 'SQL needs it'], 0, 'Matches the product.'],
    ['What prevents the same request being booked twice?', ['A bigger cache', 'Idempotency key with a unique constraint', 'Optimistic locking', 'Sharding'], 1, 'Dedup.'],
    ['Two users race for the last room under snapshot isolation. Without a lock or constraint you get…', ['A deadlock', 'Overbooking (write skew / lost update)', 'A timeout', 'Nothing'], 1, 'Both commit.'],
  ],
},

'design-email': {
  min: 24, ref: 'SDI2 ch.8 (Distributed Email Service) · DDIA ch.3 (search indexes), ch.6 (partitioning)',
  learn: ['Explain SMTP, IMAP/POP and why webmail uses HTTP + WebSocket instead', 'Design the send and receive flows with queues between stages', 'Store metadata in a wide-column store keyed by user and folder, bodies in object storage', 'Build per-user search and spam/virus filtering into the pipeline', 'Estimate storage for a billion users and plan deliverability'],
  met: ['Area', 'Choice', 'Reason'],
  nodes: {
    u: { k: 'user', x: 80, y: 220, n: 2, l: 'Users', sub: 'web / mobile' },
    web: { x: 250, y: 140, l: 'Web servers', i: 'globe', sub: 'HTTPS: send, list, read', w: 170, t2: 'service' },
    rt: { x: 250, y: 300, l: 'Real-time servers', i: 'bolt', sub: 'WebSocket push', w: 170, t2: 'ws' },
    outq: { x: 460, y: 140, l: 'Outgoing queue', i: 'layers', w: 160, t2: 'queue' },
    smtpo: { x: 660, y: 140, l: 'SMTP outgoing', i: 'route', sub: 'to other providers', w: 180, t2: 'worker' },
    smtpi: { x: 660, y: 440, l: 'SMTP inbound', i: 'route', sub: 'accept + filter', w: 170, t2: 'gateway' },
    inq: { x: 460, y: 440, l: 'Incoming queue', i: 'layers', w: 160, t2: 'queue' },
    mp: { x: 460, y: 300, l: 'Mail processing', i: 'shield', sub: 'spam, virus, rules', w: 180, t2: 'worker' },
    meta: { k: 'db', x: 880, y: 230, l: 'Metadata DB', i: 'db', sub: 'user, folder, ts', w: 170, t2: 'nosql' },
    blob: { k: 'db', x: 880, y: 360, l: 'Attachment store', i: 'folder', sub: 'object storage', w: 170, t2: 'obj' },
    idx: { x: 880, y: 470, l: 'Search index', i: 'search', sub: 'per-user', w: 150, t2: 'search' },
    ext: { x: 880, y: 90, l: 'Other mail servers', i: 'globe', w: 170, t2: 'extapi' },
    note: { k: 'text', x: 250, y: 450, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['Features: send and receive email, fetch folders, mark read/unread, **search** by subject, sender and body, and **anti-spam and anti-virus**. Scale: **1 billion users**. Non-functional: reliability (never lose mail), availability, low latency for opening the inbox, flexibility to add features.', 'Assume each user sends 10 and receives 40 emails per day, average metadata 50 KB per email, and 20% of emails carry attachments averaging 500 KB.'],
      c: ['key', '1 B users; send, receive, folders, search, spam filtering. Losing an email is unacceptable.'],
      show: ['u', 'note'], o: { note: { t: 'POST /v1/messages · GET /v1/folders/{id}/messages · GET /v1/search?q=' } }, m: ['scope', '1 B users', 'never lose mail'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope estimation',
      p: ['Send QPS: 10⁹ × 10 ÷ 86,400 ≈ **116,000/s**. Metadata storage per year: 10⁹ users × 40 emails/day × 365 × 50 KB ≈ **730 PB**. Attachments: 10⁹ × 40 × 365 × 20% × 500 KB ≈ **1,460 PB**.', 'This is a **storage** problem first: petabytes per year, write-heavy ingestion and read patterns dominated by recent mail in one user’s inbox.'],
      c: ['tip', '~116k sends/s; ~730 PB metadata and ~1.5 EB attachments per year. Storage dominates.'],
      table: [['Quantity', 'Value'], ['Send QPS', '≈ 116,000'], ['Metadata / year', '≈ 730 PB'], ['Attachments / year', '≈ 1,460 PB']],
      o: { note: { t: '10⁹ × 40 × 365 × 50 KB ≈ 730 PB/yr' } }, m: ['estimates', '116k QPS', 'PB per year'] },
    { tag: 'STEP 2', n: 'Protocols', h: 'Background: SMTP, IMAP, POP and webmail',
      p: ['**SMTP** transfers mail between servers (and from clients to their provider). The sender’s server looks up the recipient domain’s **MX record** in DNS and connects to that mail server. **POP** downloads and usually deletes mail from the server; **IMAP** keeps mail on the server with folders and partial fetch, so many devices stay in sync.', 'Modern webmail does not use IMAP between browser and server: it uses **HTTPS** for actions and **WebSocket** for new-mail push, and keeps SMTP only at the edges to talk to other providers.'],
      c: ['tip', 'SMTP between servers (via MX lookup); IMAP for multi-device clients; webmail = HTTPS + WebSocket.'],
      table: [['Protocol', 'Purpose'], ['SMTP', 'Send/relay between servers'], ['IMAP', 'Sync mailbox, keep on server'], ['POP3', 'Download, then delete'], ['HTTPS + WebSocket', 'Webmail actions + push']],
      o: { note: { t: 'dig MX example.com → mx1.example.com (priority 10)' } } },
    { tag: 'STEP 2', n: 'High level', h: 'High-level design: web, real-time and SMTP tiers',
      p: ['**Web servers** handle HTTPS requests (send, list folders, read). **Real-time servers** hold WebSocket connections and push new-mail notifications (stateful; clients fall back to long polling). **Metadata DB** stores email headers and folder info; **attachment store** holds large objects; **search store** indexes text; a **distributed cache** keeps recent inbox pages.', 'SMTP workers at the edge exchange mail with other providers. Queues decouple every slow step.'],
      c: ['key', 'Stateless web tier, stateful WebSocket tier, metadata DB + object store + search index, SMTP at the edge.'],
      add: ['web', 'rt', 'meta', 'blob', 'idx'], f: [['u', 'web', 'acc2', 'HTTPS'], ['u', 'rt', 'acc2', 'WebSocket'], ['web', 'meta', 'acc2', 'headers'], ['web', 'blob', 'acc2', 'attachments'], ['web', 'idx', 'dim', 'search']], m: ['tiers', 'HTTP + WS', 'split storage'] },
    { tag: 'STEP 3', n: 'Send flow', h: 'Deep dive: sending an email',
      p: ['1) The client calls the web server, which validates limits (size, recipients) and checks basic spam/virus heuristics. 2) If the recipient is on the same provider, deliver internally; otherwise 3) put the message on the **outgoing queue** (attachments go to object storage first, the queue carries a reference). 4) **SMTP outgoing** workers pick it up, run outbound spam checks, look up MX and deliver; the message is saved to the sender’s **Sent** folder.', 'Delivery to other providers can fail temporarily: retry with exponential backoff for hours, then bounce. Monitor queue depth: a growing queue means the recipient provider is throttling or a worker pool is short.'],
      c: ['key', 'Send → validate → outgoing queue → SMTP workers (retry/backoff) → Sent folder.'],
      add: ['outq', 'smtpo', 'ext'], f: [['u', 'web', 'acc2', '1 send'], ['web', 'outq', 'acc2', '2 enqueue'], ['outq', 'smtpo', 'acc2', '3 dequeue'], ['smtpo', 'ext', 'good', '4 SMTP to MX']], m: ['send', 'queue + retries', 'MX lookup'] },
    { tag: 'STEP 3', n: 'Receive flow', h: 'Deep dive: receiving an email',
      p: ['1) Another provider connects to our **SMTP inbound** servers (behind a load balancer), which apply acceptance policies (block lists, size, SPF checks). 2) Accepted mail goes to the **incoming queue**, absorbing bursts. 3) **Mail processing** workers run spam and virus filters and user rules, then store metadata, attachments and the search index entry. 4) If the recipient is online, the real-time server pushes it; otherwise it waits for the next fetch.', 'The queue is what makes “never lose mail” cheap: SMTP inbound acknowledges only once the message is durably enqueued.'],
      c: ['key', 'SMTP inbound → incoming queue → processing (spam, virus) → storage + index → push.'],
      add: ['smtpi', 'inq', 'mp'], f: [['ext', 'smtpi', 'acc2', '1 SMTP'], ['smtpi', 'inq', 'acc2', '2 durable enqueue'], ['inq', 'mp', 'acc2', '3 filter'], ['mp', 'meta', 'good', 'store'], ['mp', 'rt', 'good', '4 push']], m: ['receive', 'ack after enqueue', 'filters'] },
    { tag: 'STEP 3', n: 'Metadata', h: 'Deep dive: the metadata database',
      p: ['Access pattern: almost all reads are **one user’s folder, newest first**; mail is rarely shared between users; recent mail is read far more than old mail. Relational DBs struggle with large blobs and this scale; a **wide-column store** (Bigtable/Cassandra) fits: partition key `(user_id)`, clustering by `folder_id` and a time-ordered `email_id` (TIMEUUID), so listing a folder is one sequential partition read.', 'Read/unread filtering is awkward in NoSQL (no secondary-index flexibility): **denormalise** into separate `read_emails` and `unread_emails` tables, moving a row when the state changes. Threads group by `In-Reply-To`/`References` headers.'],
      c: ['tip', 'Partition by user_id, cluster by folder and time; denormalise read/unread; keep big bodies out of the row.'],
      table: [['Table', 'Partition key', 'Clustering key'], ['folders_by_user', 'user_id', 'folder_id'], ['emails_by_folder', 'user_id, folder_id', 'email_id DESC'], ['unread_emails', 'user_id, folder_id', 'email_id DESC']],
      o: { meta: { s: 'good', p: 'user_id → folder → time' } } },
    { tag: 'STEP 3', n: 'Search', h: 'Deep dive: search',
      p: ['Email search differs from web search: every query is scoped to **one user’s** mailbox, results are sorted by time, and the index sees **far more writes than reads** (every received email is indexed, few are searched). Option 1: **Elasticsearch** partitioned by `user_id`, fed asynchronously from Kafka after processing.', 'Option 2 (large providers): a custom **LSM-based** search store per user, because LSM trees suit write-heavy indexing (DDIA ch.3). Either way, indexing is asynchronous: a just-received email may take seconds to become searchable.'],
      c: ['tip', 'Per-user index, write-heavy: Elasticsearch by user_id or a custom LSM index; index asynchronously.'],
      o: { idx: { s: 'good', p: 'partition by user_id' } }, f: [['mp', 'idx', 'acc2', 'async index'], ['web', 'idx', 'good', 'search (one user)']] },
    { tag: 'STEP 3', n: 'Deliverability', h: 'Deep dive: spam, virus and deliverability',
      p: ['Inbound: block lists, rate limits per sending IP, **SPF** (is this IP allowed to send for the domain?), **DKIM** (cryptographic signature of headers/body), **DMARC** (policy when SPF/DKIM fail), then content classifiers and virus scanning of attachments.', 'Outbound **deliverability**: sign everything with DKIM, publish SPF/DMARC, **warm up** new sending IPs gradually, separate IP pools for transactional vs bulk mail, process bounces and feedback loops, and throttle compromised accounts quickly so the whole provider’s IP reputation is not burned.'],
      c: ['warn', 'Reputation is shared: one spammer on your IPs hurts every user’s delivery. SPF + DKIM + DMARC + warm-up.'],
      o: { mp: { badge: 'SPF·DKIM·DMARC' }, smtpo: { p: 'DKIM sign, IP pools' } } },
    { tag: 'STEP 3', n: 'Scale', h: 'Deep dive: availability and scaling',
      p: ['Replicate metadata across data centres; users are mostly served from a home region (data locality matters for both latency and residency laws). Attachments live in object storage with erasure coding and lifecycle tiers: old attachments move to colder, cheaper storage. Dedupe identical attachments sent to many recipients by content hash.', 'Scale the WebSocket tier by connection count; scale SMTP pools by queue depth.'],
      c: ['key', 'Home-region users, replicated metadata, tiered and deduplicated attachments, queue-driven autoscaling.'],
      o: { blob: { p: 'dedupe by hash · hot → cold' }, note: { t: 'Scale signals: queue depth, WS connections, index lag' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: distributed email',
      table: [['Area', 'Choice', 'Reason'], ['Client protocol', 'HTTPS + WebSocket', 'Web/mobile friendly push'], ['Inter-server', 'SMTP via MX', 'Interoperability'], ['Metadata', 'Wide-column by user/folder/time', 'One-partition folder reads'], ['Bodies/attachments', 'Object storage, dedup, tiering', 'PB scale cheaply'], ['Search', 'Per-user, async, LSM-friendly', 'Write-heavy indexing'], ['Safety', 'Queues + SPF/DKIM/DMARC', 'Never lose mail, keep reputation']],
      c: ['key', 'Email is a storage and reputation problem wrapped in old protocols.'],
      o: { note: { t: 'Concept links: queues, wide-column stores, inverted indexes (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON · RECEIVE PIPELINE: DURABLE ENQUEUE → FILTER → STORE', src: `import hashlib, queue, threading, time, uuid
from dataclasses import dataclass, field

@dataclass
class Mail:
    to: str; frm: str; subject: str; body: str
    attachments: list[bytes] = field(default_factory=list)
    spf_pass: bool = True; dkim_pass: bool = True

incoming = queue.Queue()                       # stands in for Kafka/SQS: ack only after enqueue
blobs, folders, index = {}, {}, {}             # object store, metadata, per-user inverted index

def smtp_accept(mail: Mail) -> str:
    if not (mail.spf_pass or mail.dkim_pass): return "550 rejected: authentication failed"
    incoming.put(mail)                         # durable in a real system
    return "250 OK queued"

def spam_score(m: Mail) -> float:
    words = (m.subject + " " + m.body).lower()
    return sum(w in words for w in ("winner", "free money", "act now")) / 3

def process():
    while True:
        m = incoming.get()
        refs = []
        for a in m.attachments:                # dedupe attachments by content hash
            h = hashlib.sha256(a).hexdigest(); blobs.setdefault(h, a); refs.append(h)
        folder = "spam" if spam_score(m) > 0.3 else "inbox"
        eid = uuid.uuid1()                      # time-ordered id for newest-first listing
        folders.setdefault((m.to, folder), []).insert(0, (eid, m.frm, m.subject, refs))
        for w in set(m.body.lower().split()):   # async indexing in production
            index.setdefault((m.to, w), set()).add(eid)
        incoming.task_done()

threading.Thread(target=process, daemon=True).start()
print(smtp_accept(Mail("ana@fanout.mail", "bo@x.org", "Lunch?", "noon at the usual place")))
print(smtp_accept(Mail("ana@fanout.mail", "z@spam.biz", "WINNER", "free money act now")))
incoming.join()
print({k: len(v) for k, v in folders.items()}, sorted(index[("ana@fanout.mail", "noon")]) != [])` },
  quiz: [
    ['How does a sending server find where to deliver mail for example.com?', ['HTTP redirect', 'DNS MX record lookup', 'IMAP', 'A CDN'], 1, 'MX.'],
    ['Why is a wide-column store a good fit for email metadata?', ['It supports joins', 'Folder listing is one partition read keyed by user, folder and time', 'It stores attachments best', 'It is relational'], 1, 'Access pattern.'],
    ['When should SMTP inbound acknowledge a message?', ['Before receiving the body', 'After it is durably enqueued', 'After the user reads it', 'Never'], 1, 'Never lose mail.'],
  ],
},

'design-object-storage': {
  min: 25, ref: 'SDI2 ch.9 (S3-like Object Storage) · DDIA ch.5 (replication), ch.6 (partitioning)',
  learn: ['Contrast block, file and object storage and the object model (bucket, key, immutable object)', 'Separate the metadata service from the data store', 'Lay out small objects in large append-only files and locate them by (file, offset, size)', 'Compare 3× replication with erasure coding for durability and cost', 'Handle multipart upload, versioning, garbage collection and hot/cold tiers'],
  met: ['Concern', 'Design', 'Effect'],
  nodes: {
    u: { k: 'user', x: 80, y: 260, n: 2, l: 'Clients', sub: 'PUT / GET' },
    lb: { x: 230, y: 260, l: 'Load balancer', i: 'scale', w: 140, t2: 'lb' },
    api: { x: 400, y: 260, l: 'API service', i: 'server', sub: 'stateless', w: 150, t2: 'gateway' },
    iam: { x: 400, y: 110, l: 'IAM', i: 'key', sub: 'authn, authz', w: 130, t2: 'auth' },
    meta: { k: 'db', x: 620, y: 110, l: 'Metadata store', i: 'db', sub: 'bucket, key → object id', w: 190, t2: 'sql' },
    ds: { x: 620, y: 300, l: 'Data routing', i: 'route', sub: 'placement service', w: 170, t2: 'coord' },
    n1: { k: 'db', x: 860, y: 200, l: 'Data node A', i: 'layers', sub: 'primary', w: 160, t2: 'obj' },
    n2: { k: 'db', x: 860, y: 320, l: 'Data node B', i: 'layers', sub: 'replica', w: 160, t2: 'obj' },
    n3: { k: 'db', x: 860, y: 440, l: 'Data node C', i: 'layers', sub: 'replica', w: 160, t2: 'obj' },
    ec: { k: 'chips', x: 560, y: 450, w: 340, l: 'ERASURE CODING 8 + 4', c: ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'p1', 'p2', 'p3', 'p4'] },
    note: { k: 'text', x: 230, y: 90, w: 280, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Storage kinds', h: 'Background: block, file and object storage',
      p: ['**Block storage** exposes raw volumes (disks, SAN, EBS) to a server: fastest, but one host formats and owns it. **File storage** layers a hierarchical file system on top and shares it over NFS/SMB. **Object storage** gives up in-place updates and hierarchy for **scale, durability and cost**: you PUT an immutable object under a key in a flat bucket and GET it over HTTP.', 'Object terminology: a **bucket** is a namespace with policies; an **object** = data + metadata; the **URI** is `bucket/key`; objects are **immutable** (replace, never edit); optional **versioning** keeps old copies.'],
      c: ['tip', 'Object storage trades in-place updates and directories for near-infinite scale, durability and low cost.'],
      table: [['Kind', 'Access', 'Mutable', 'Typical use'], ['Block', 'Volume to one host', 'Yes', 'Databases, VMs'], ['File', 'POSIX over NFS/SMB', 'Yes', 'Shared folders'], ['Object', 'HTTP PUT/GET by key', 'Immutable', 'Media, backups, data lakes']],
      show: ['u', 'note'], o: { note: { t: 'PUT /bucket/photos/cat.jpg · GET /bucket/photos/cat.jpg' } }, m: ['model', 'bucket/key', 'immutable'] },
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements and estimates',
      p: ['Functional: create buckets; upload, download and delete objects; list objects by prefix; versioning; objects from bytes to many GB. Non-functional: **100 PB** added per year, **durability of eleven nines (99.999999999%)**, availability 99.99%, storage efficiency (cost).', 'Object sizes vary: assume 20% small (≤ 1 MB, median 0.5 MB), 60% medium (1–64 MB, median 32 MB), 20% large (median 200 MB). At 40% utilisation of 100 PB: 0.4 × 10¹⁷ ÷ (0.2 × 0.5 + 0.6 × 32 + 0.2 × 200) MB ≈ **0.68 billion objects**; at ~1 KB metadata each ≈ **0.68 TB** of metadata.'],
      c: ['key', '100 PB/year, 11 nines durability; ~0.68 B objects with ~0.7 TB metadata: metadata is small, data is huge.'],
      table: [['Quantity', 'Value'], ['New data/year', '100 PB'], ['Durability', '11 nines'], ['Objects (40% full)', '≈ 0.68 billion'], ['Metadata', '≈ 0.68 TB']],
      o: { note: { t: '0.4 × 100 PB ÷ 59.3 MB ≈ 0.68 B objects' } }, m: ['estimates', '100 PB/yr', '11 nines'] },
    { tag: 'STEP 2', n: 'High level', h: 'High-level design: split metadata from data',
      p: ['Like a UNIX file system (inode vs data blocks), separate **metadata** (bucket, key, object id, size, version, ACL) from **data** (the bytes). The **API service** is stateless; it authenticates via **IAM**, then talks to the **metadata store** (small, mutable, needs transactions and listing) and the **data store** (huge, immutable blobs addressed by object id).', 'Each can then scale and be optimised independently: metadata in a sharded database, data in a cluster of storage nodes behind a placement service.'],
      c: ['key', 'Metadata store: small, mutable, queryable. Data store: big, immutable, addressed by UUID.'],
      add: ['lb', 'api', 'iam', 'meta', 'ds'], f: [['u', 'lb', 'acc2', ''], ['lb', 'api', 'acc2', ''], ['api', 'iam', 'dim', 'authz'], ['api', 'meta', 'acc2', 'key → id'], ['api', 'ds', 'acc2', 'bytes by id']], m: ['split', 'metadata vs data', 'stateless API'] },
    { tag: 'STEP 3', n: 'Upload & download', h: 'Deep dive: the PUT and GET paths',
      p: ['**PUT**: 1) authenticate and check bucket permissions; 2) stream the bytes to the data store, which returns a new **object id (UUID)** once the data is durable; 3) write the metadata row `(bucket, key, version) → object_id, size, checksum`. Only now is the object visible, so a reader never sees a half-written object.', '**GET**: look up the key in metadata to get the object id, then fetch the bytes from the data store. Checksums (MD5/CRC) are verified end to end to detect corruption.'],
      c: ['key', 'PUT writes data first, metadata last (visibility point). GET resolves key → id → bytes.'],
      f: [['u', 'lb', 'acc2', '1 PUT'], ['api', 'ds', 'acc2', '2 store bytes'], ['ds', 'api', 'good', 'object id'], ['api', 'meta', 'good', '3 commit metadata']], o: { meta: { p: '(bucket,key,v) → uuid' } } },
    { tag: 'STEP 3', n: 'Data store', h: 'Deep dive: inside the data store',
      p: ['The **placement service** keeps the cluster map (nodes, disks, failure domains) and uses Paxos/Raft to stay consistent; it receives heartbeats from data nodes. For each new object it picks a **primary** data node and replicas in **different failure domains** (racks, AZs).', 'Writing each small object as its own file would exhaust inodes and waste disk blocks. Instead, data nodes **append** many objects into large **read-write files** (say up to a few GB); when full, a file is sealed read-only. A local index maps `object_id → (file_name, start_offset, size)`, kept in an embedded DB such as RocksDB or SQLite per node.'],
      c: ['tip', 'Pack small objects into large append-only files; locate them by (file, offset, size).'],
      add: ['n1', 'n2', 'n3'], f: [['api', 'ds', 'acc2', ''], ['ds', 'n1', 'acc2', 'primary'], ['n1', 'n2', 'dim', 'replicate'], ['n1', 'n3', 'dim', 'replicate']], table: [['object_id', 'file', 'offset', 'size'], ['a71…', '/data/f0042', '1,048,576', '532,114'], ['c03…', '/data/f0042', '1,580,690', '12,300']], m: ['layout', 'append-only files', 'local index'] },
    { tag: 'STEP 3', n: 'Durability', h: 'Deep dive: replication and durability',
      p: ['With an annual disk failure rate of ~0.81%, **3 replicas** in separate failure domains give roughly 1 − 0.0081³ ≈ **six nines** of durability per object (assuming independent failures and prompt repair). Consistency choice: the primary acknowledges after **all** replicas write (strong, slower) or after one (faster, risk of loss); a common middle ground is a quorum.', 'Durability is not just copies: detect silent corruption with **checksums** on every read and background scrubbing, and **re-replicate** quickly when a node dies, because durability depends on the repair window.'],
      c: ['warn', 'Replication alone gives about six nines; checksums, scrubbing and fast repair are what keep it there.'],
      o: { n1: { s: 'good' }, n2: { s: 'good' }, n3: { s: 'bad', badge: 'disk failed' }, note: { t: '3 replicas: 200% overhead, ~6 nines' } }, f: [['n1', 'n2', 'good', 'repair'], ['n1', 'n3', 'bad', 're-replicate elsewhere']], m: ['replication', '3× = 200% overhead', '~6 nines'] },
    { tag: 'STEP 3', n: 'Erasure coding', h: 'Deep dive: erasure coding',
      p: ['**Erasure coding** splits data into k data chunks and computes m parity chunks (Reed–Solomon); any k of the k + m chunks rebuild the object. With **8 + 4** spread over 12 failure domains, any 4 can be lost: durability reaches **eleven nines** with only **50% overhead**, versus 200% for 3× replication.', 'The cost: reads touch several nodes (higher latency), writes compute parity (CPU), and repairs read k chunks (network). Common pattern: replicate **hot, small** objects; erasure-code **large or cold** data.'],
      c: ['key', '8+4 erasure coding: survive 4 failures, 1.5× storage, but slower reads and costlier repair.'],
      add: ['ec'], o: { ec: { hl: [8, 9, 10, 11], bad: [1, 5] }, n3: { s: null, badge: null } }, table: [['Scheme', 'Overhead', 'Failures tolerated', 'Durability (approx.)'], ['3× replication', '200%', '2', '~6 nines'], ['EC 8+4', '50%', '4', '~11 nines'], ['EC 6+3', '50%', '3', '~9–10 nines']], m: ['erasure coding', '1.5× storage', 'any 8 of 12'] },
    { tag: 'STEP 3', n: 'Metadata & listing', h: 'Deep dive: metadata scale and listing',
      p: ['Metadata needs a uniqueness check on `(bucket, key)`, versions and **prefix listing** (`ListObjects?prefix=photos/2027/`). There is no real directory tree: “folders” are just key prefixes. Shard the object table by a hash of `(bucket_name, object_name)` for even spread; listing a prefix then becomes **scatter-gather** across shards with merged pagination.', 'Alternative: range-partition by key to make listing cheap at the risk of hot shards (sequential key names). Many systems keep a separate denormalised listing table per bucket.'],
      c: ['tip', 'Hash-shard metadata for spread; prefix listing becomes scatter-gather with cursor pagination.'],
      o: { meta: { p: 'shard = hash(bucket, key)', s: 'good' }, note: { t: 'Folders are prefixes: photos/2027/ is just part of the key' } } },
    { tag: 'STEP 3', n: 'Large objects', h: 'Deep dive: multipart upload, versioning and GC',
      p: ['**Multipart upload** splits a large object into parts (e.g. 8 MB–5 GB each): initiate → upload parts in parallel (each retryable) → complete with the list of part ETags. Failures only retry one part. **Versioning** adds a version id to metadata; deleting writes a **delete marker** instead of removing bytes.', '**Garbage collection** reclaims space from deleted objects, overwritten versions, abandoned multipart parts and corrupted data: a background job marks objects with no live metadata and **compacts** read-only files by copying live objects into new files.'],
      c: ['key', 'Multipart for big uploads; versions + delete markers; compaction-based GC reclaims space lazily.'],
      o: { api: { sub: 'multipart: init → parts → complete' }, ec: { bad: [] } } },
    { tag: 'STEP 4', n: 'Tiers', h: 'Step 4: hot/cold tiers and wrap-up',
      p: ['**Storage classes**: hot (replicated SSD/HDD, ms access), infrequent access (erasure-coded HDD, cheaper, retrieval fee) and archive (tape or deep-cold disks, minutes to hours to restore). **Lifecycle rules** move objects by age or access pattern, e.g. to infrequent access after 30 days and archive after a year.', 'Wrap-up: an object store is a tiny strongly-consistent metadata system in front of a huge immutable blob system. Durability comes from failure-domain-aware placement, erasure coding, checksums and fast repair.'],
      c: ['tip', 'Lifecycle rules move cold data to cheaper erasure-coded or archive tiers automatically.'],
      table: [['Tier', 'Medium', 'Latency', 'Relative cost'], ['Hot', 'Replicated disks', 'ms', '1×'], ['Infrequent', 'Erasure-coded HDD', 'ms + fee', '~0.5×'], ['Archive', 'Tape / cold HDD', 'min–hours', '~0.1×']],
      o: { note: { t: 'lifecycle: 30 d → IA · 365 d → archive' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: S3-like object storage',
      table: [['Concern', 'Design', 'Effect'], ['Separation', 'Metadata store + data store', 'Independent scaling'], ['Small objects', 'Append into large files + index', 'No inode explosion'], ['Durability', 'Replication or EC 8+4, checksums', '6 → 11 nines'], ['Listing', 'Prefixes, scatter-gather', 'Flat namespace'], ['Big uploads', 'Multipart', 'Parallel, retry per part'], ['Cost', 'Lifecycle tiers', 'Cold data is cheap']],
      c: ['key', 'Immutable blobs + small transactional metadata + erasure coding = cheap durable storage at scale.'],
      o: { note: { t: 'Concept links: replication, erasure coding, blob storage (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON · APPEND-ONLY DATA FILE + XOR PARITY (TOY ERASURE CODE)', src: `import hashlib, os, tempfile, uuid

class DataNode:
    """Packs objects into one append-only file; index maps id -> (offset, size, checksum)."""
    def __init__(self, path):
        self.path, self.index = path, {}
        open(path, "ab").close()
    def put(self, data: bytes) -> str:
        oid = str(uuid.uuid4())
        with open(self.path, "ab") as f:
            off = f.tell(); f.write(data); f.flush(); os.fsync(f.fileno())
        self.index[oid] = (off, len(data), hashlib.md5(data).hexdigest())
        return oid
    def get(self, oid: str) -> bytes:
        off, size, md5 = self.index[oid]
        with open(self.path, "rb") as f:
            f.seek(off); data = f.read(size)
        if hashlib.md5(data).hexdigest() != md5: raise IOError("corrupt: repair from parity/replica")
        return data

def xor_parity(chunks: list[bytes]) -> bytes:      # k data chunks + 1 parity: survive 1 loss
    n = max(map(len, chunks)); out = bytearray(n)
    for c in chunks:
        for i, b in enumerate(c.ljust(n, b"\\0")): out[i] ^= b
    return bytes(out)

def rebuild(chunks: list[bytes | None], parity: bytes) -> list[bytes]:
    missing = chunks.index(None)
    chunks[missing] = xor_parity([c for c in chunks if c is not None] + [parity])
    return chunks

node = DataNode(os.path.join(tempfile.gettempdir(), "f0042.data"))
oid = node.put(b"hello object storage")
print(oid[:8], node.get(oid))
parts = [b"AAAA", b"BBBB", b"CCCC"]
p = xor_parity(parts)
print(rebuild([b"AAAA", None, b"CCCC"], p))      # -> recovers b"BBBB"
# Real systems use Reed-Solomon (k data + m parity, e.g. 8+4) to survive m losses.` },
  quiz: [
    ['Why separate the metadata store from the data store?', ['Metadata is small and mutable; data is huge and immutable, so each scales differently', 'To use two clouds', 'Because objects have no keys', 'For encryption'], 0, 'Different needs.'],
    ['What does 8+4 erasure coding tolerate?', ['1 failure', 'Any 4 lost chunks', '8 lost chunks', 'No failures'], 1, 'Any k of k+m.'],
    ['Why pack many small objects into large files?', ['Faster CPU', 'Avoid inode exhaustion and wasted blocks', 'Required by HTTP', 'Encryption'], 1, 'Efficiency.'],
  ],
},

'design-leaderboard': {
  min: 20, ref: 'SDI2 ch.10 (Real-time Gaming Leaderboard) · DDIA ch.6 (partitioning)',
  learn: ['Scope a monthly leaderboard for a mobile game with millions of players', 'Explain why SQL ORDER BY breaks down and how Redis sorted sets (skip lists) fix it', 'Use ZINCRBY, ZREVRANGE and ZREVRANK for updates, top-10 and a player’s rank', 'Shard by score range or by hash with scatter-gather, and size the memory', 'Break ties deterministically and recover from failures'],
  met: ['Need', 'Redis command', 'Cost'],
  nodes: {
    u: { k: 'user', x: 80, y: 250, n: 3, l: 'Players' },
    gs: { x: 260, y: 160, l: 'Game service', i: 'play', sub: 'validates wins', w: 160, t2: 'service' },
    lbs: { x: 480, y: 250, l: 'Leaderboard service', i: 'chart', sub: 'stateless', w: 190, t2: 'service' },
    redis: { k: 'db', x: 730, y: 160, l: 'Redis sorted set', i: 'layers', sub: 'leaderboard_2027_06', w: 210, t2: 'cache' },
    sql: { k: 'db', x: 730, y: 380, l: 'MySQL', i: 'db', sub: 'users, score history', w: 170, t2: 'sql' },
    q: { x: 260, y: 400, l: 'Score event queue', i: 'layers', sub: 'Kafka', w: 160, t2: 'stream' },
    top: { k: 'chips', x: 730, y: 40, w: 440, l: 'TOP OF THE ZSET (score desc)', c: ['ana 912', 'bo 905', 'cy 905', 'di 880', 'ed 871'] },
    note: { k: 'text', x: 480, y: 460, w: 330, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['A mobile game: winning a match earns a point; the leaderboard resets **monthly**. Show the **top 10** players and a player’s **own rank** (plus the players just above and below). Updates must appear in real time (or near it). Scale: **5 million DAU, 25 million MAU**.', 'Non-functional: real-time updates, low latency reads, reliability (no lost scores), and cheating prevention: scores are set by the game server, never directly by the client.'],
      c: ['key', 'Top-10, my rank, my neighbours; monthly reset; scores only from trusted game servers.'],
      show: ['u', 'note'], o: { note: { t: 'POST /v1/scores (server-only) · GET /v1/scores (top 10) · GET /v1/scores/{user_id}' } }, m: ['scope', 'top-10 + my rank', 'monthly'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope estimation',
      p: ['5 M DAU evenly over a day ≈ **58 users/s**; with a peak of 5× ≈ **290/s**. If each user plays 10 matches a day, score updates ≈ 58 × 10 = **580/s** average and ~**2,900/s** at peak. Fetching the top 10 happens once per app open: ~58 QPS.', 'Memory: 25 M monthly players in a sorted set; each entry is a ~24-byte id plus 2–4 bytes of score, ~26 bytes of raw data, so ~650 MB raw; doubling for skip-list and hash overhead gives **~1.3 GB**. One Redis node fits; replicate for availability.'],
      c: ['tip', '~2.9k updates/s peak, ~1.3 GB of sorted-set memory: a single Redis primary + replica is enough.'],
      table: [['Quantity', 'Value'], ['Users/s (avg)', '≈ 58'], ['Score updates/s (peak)', '≈ 2,900'], ['ZSET entries', '25 M'], ['Memory', '≈ 1.3 GB']],
      o: { note: { t: '25 M × 26 B ≈ 650 MB × 2 overhead ≈ 1.3 GB' } }, m: ['estimates', '2.9k writes/s', '1.3 GB'] },
    { tag: 'STEP 2', n: 'High level', h: 'High-level design',
      p: ['The client finishes a match; the **game service** validates the result and calls the **leaderboard service**, which updates the score in a **Redis sorted set** for the current month. Reads (top 10, my rank) go to the leaderboard service, which queries Redis and fetches display names and avatars from **MySQL** (or a cache).', 'Never let the client post scores directly: a man-in-the-middle or modified client could post any number.'],
      c: ['key', 'Client → game service (validate) → leaderboard service → Redis ZSET; profile data from MySQL.'],
      add: ['gs', 'lbs', 'redis', 'sql'], f: [['u', 'gs', 'acc2', 'win'], ['gs', 'lbs', 'acc2', 'score +1'], ['lbs', 'redis', 'good', 'ZINCRBY'], ['lbs', 'sql', 'dim', 'profiles']], m: ['flow', 'server-authoritative', 'Redis ZSET'] },
    { tag: 'STEP 3', n: 'Why not SQL', h: 'Deep dive: why ORDER BY does not scale',
      p: ['A relational table `(user_id, score)` works for thousands of rows: `SELECT … ORDER BY score DESC LIMIT 10` with an index is fine. But **a player’s rank** needs `SELECT COUNT(*) WHERE score > :mine`, which scans a large part of the index, and with millions of rows updated continuously these queries become expensive and slow.', 'Caching does not help much because scores change constantly. We need a structure that keeps items **sorted on every update** with logarithmic rank queries.'],
      c: ['warn', 'Rank = COUNT(score > mine) is O(n) on a B-tree index; constant updates kill caching.'],
      o: { sql: { s: 'bad', p: 'COUNT(*) WHERE score > x' }, note: { t: 'Rank query touches millions of rows' } } },
    { tag: 'STEP 3', n: 'Sorted sets', h: 'Deep dive: Redis sorted sets and skip lists',
      p: ['A Redis **sorted set (ZSET)** stores unique members with a score, implemented as a **hash table** (member → score) plus a **skip list** (ordered by score). A skip list is a linked list with multiple express lanes: each level skips more nodes, giving **O(log n)** insert, delete and search, and rank queries using span counts.', 'Commands: `ZINCRBY lb 1 user` (O(log n)), `ZREVRANGE lb 0 9 WITHSCORES` (top 10, O(log n + 10)), `ZREVRANK lb user` (my rank, O(log n)), `ZREVRANGE lb r-4 r+4` (neighbours).'],
      c: ['key', 'ZSET = hash + skip list: O(log n) updates and rank queries.'],
      add: ['top'], o: { sql: { s: null, p: null }, redis: { s: 'good' }, top: { hl: [0] } }, table: [['Need', 'Redis command', 'Cost'], ['Add a win', 'ZINCRBY lb 1 user', 'O(log n)'], ['Top 10', 'ZREVRANGE lb 0 9 WITHSCORES', 'O(log n + 10)'], ['My rank', 'ZREVRANK lb user', 'O(log n)'], ['Neighbours', 'ZREVRANGE lb r−4 r+4', 'O(log n + 9)']], m: ['skip list', 'O(log n)', 'rank built in'] },
    { tag: 'STEP 3', n: 'Ties', h: 'Deep dive: breaking ties',
      p: ['If bo and cy both have 905, who ranks higher? Redis orders equal scores **lexicographically by member**, which is arbitrary from a player’s view. A common rule: **whoever reached the score first ranks higher**.', 'Encode it in the score: `score = points × 10¹⁰ + (MAX_TS − timestamp_of_last_increase)`, or keep points as the integer part and a time-based fraction. ZSET scores are 64-bit doubles (53 bits of exact integer), so keep the combined value below 2⁵³. Alternatively keep a `user → last_update_ts` hash and resolve ties when rendering.'],
      c: ['tip', 'Encode a tie-breaker (earlier achiever wins) into the score while staying under 2⁵³.'],
      o: { top: { hl: [1, 2] }, note: { t: 'score = points × 10¹⁰ + (MAX_TS − ts)' } }, m: ['ties', 'earlier wins', '< 2⁵³'] },
    { tag: 'STEP 3', n: 'Durability', h: 'Deep dive: storage and failure recovery',
      p: ['Redis persistence (AOF/RDB) plus a **replica** with automatic failover (Sentinel or a managed service) handles node loss. Also write every score event to **MySQL** (or a Kafka topic) as the system of record: if Redis is wiped, **rebuild** the ZSET by replaying the month’s events or by summing per-user totals.', 'Writes can be decoupled with a **queue**: the game service publishes `ScoreEvent`s, a consumer updates Redis, and other consumers (analytics, push notifications “you were overtaken”) read the same stream.'],
      c: ['key', 'Redis is the fast index; the event log/MySQL is the truth you rebuild from.'],
      add: ['q'], f: [['gs', 'q', 'acc2', 'ScoreEvent'], ['q', 'lbs', 'acc2', 'consume'], ['lbs', 'redis', 'good', 'ZINCRBY'], ['q', 'sql', 'dim', 'persist']], o: { redis: { badge: 'primary + replica' } } },
    { tag: 'STEP 3', n: 'Sharding', h: 'Deep dive: scaling to 500 M users',
      p: ['At 20× scale (500 M monthly players) the ZSET is ~26 GB and peak writes reach ~58k/s; one node becomes a write, memory and recovery-time bottleneck, so shard it. **Fixed score-range partitions** (shard 1: 1–100 points, shard 2: 101–200 …): top 10 comes from the highest shard; a player’s rank = rank within their shard + sizes of all higher shards. Moving a user between shards when their score crosses a boundary is handled by the service. Risk: uneven shard sizes.', '**Hash partitions** (Redis Cluster by user id): even load, but top 10 needs **scatter-gather** (top 10 of each shard, merged), and exact rank needs querying every shard: expensive, so offer percentile ranks instead.'],
      c: ['tip', 'Score-range shards make rank cheap; hash shards make load even but rank costly (scatter-gather).'],
      table: [['Sharding', 'Top 10', 'My rank', 'Balance'], ['Score range', 'Top shard only', 'Rank in shard + higher shard sizes', 'Can be skewed'], ['Hash (user id)', 'Scatter-gather', 'Query all shards', 'Even']],
      o: { redis: { sub: 'shards by score range' }, note: { t: '500 M players → ~26 GB, ~58k writes/s peak' } } },
    { tag: 'STEP 4', n: 'Reset', h: 'Step 4: monthly reset and alternatives',
      p: ['Use one key per period, `leaderboard_2027_06`; at month start new writes go to a new key and old keys are archived to MySQL and expired. No mass delete is needed. For **daily/weekly/friends** leaderboards, maintain extra keys (friends boards are small: compute on read from friends’ scores).', 'Alternatives: a NoSQL table (DynamoDB) with a write-sharded GSI on score works but gives approximate ranks; for 25 M players Redis is the simplest, fastest choice.'],
      c: ['tip', 'One key per month; expire old ones. Friends leaderboards are small enough to compute on read.'],
      o: { note: { t: 'leaderboard_2027_06 → leaderboard_2027_07 at 00:00 UTC' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: real-time leaderboard',
      table: [['Need', 'Choice'], ['Trusted scores', 'Game server posts, not clients'], ['Sorting + rank', 'Redis ZSET (hash + skip list)'], ['Ties', 'Timestamp encoded in score'], ['Durability', 'Replica + event log to rebuild'], ['Scale', 'Score-range or hash shards'], ['Periods', 'One key per month, expire old']],
      c: ['key', 'A sorted set turns an O(n) rank query into O(log n); everything else is durability and sharding.'],
      o: { note: { t: 'Concept links: Redis data structures, sharding (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON · SKIP-LIST STYLE LEADERBOARD (REDIS ZSET SEMANTICS) + TIE-BREAK', src: `import bisect, time
from dataclasses import dataclass, field

MAX_TS = 10**10

@dataclass
class Leaderboard:
    """Sorted list stands in for Redis's skip list; same API shape as ZINCRBY / ZREVRANK."""
    scores: dict[str, float] = field(default_factory=dict)
    order: list[tuple[float, str]] = field(default_factory=list)   # ascending (score, member)

    def zincrby(self, member: str, points: int, ts: float | None = None) -> float:
        old = self.scores.get(member)
        if old is not None:
            self.order.pop(bisect.bisect_left(self.order, (old, member)))
        pts = int(old // MAX_TS) + points if old is not None else points
        ts = ts if ts is not None else time.time()
        new = pts * MAX_TS + (MAX_TS - int(ts))     # earlier achiever ranks higher on ties
        assert new < 2**53, "keep scores exact in a double"
        self.scores[member] = new
        bisect.insort(self.order, (new, member))
        return new

    def top(self, n=10):
        return [(m, int(s // MAX_TS)) for s, m in reversed(self.order[-n:])]

    def rank(self, member: str) -> int:              # 1-based, like ZREVRANK + 1
        s = self.scores[member]
        return len(self.order) - bisect.bisect_left(self.order, (s, member))

lb = Leaderboard()
lb.zincrby("bo", 905, ts=1_000); lb.zincrby("cy", 905, ts=2_000); lb.zincrby("ana", 912, ts=1_500)
print(lb.top(3))            # [('ana', 912), ('bo', 905), ('cy', 905)]  bo reached 905 first
print(lb.rank("cy"))        # 3
# Redis: ZINCRBY leaderboard_2027_06 1 bo · ZREVRANGE leaderboard_2027_06 0 9 WITHSCORES · ZREVRANK …` },
  quiz: [
    ['What data structure backs a Redis sorted set’s ordering?', ['B-tree', 'Skip list (plus a hash table)', 'Heap only', 'Trie'], 1, 'Skip list.'],
    ['Why should the game server, not the client, post scores?', ['Speed', 'Clients can be tampered with to post fake scores', 'Redis needs it', 'Caching'], 1, 'Cheating.'],
    ['With score-range sharding, a player’s global rank is…', ['Impossible', 'Rank within their shard + sizes of all higher shards', 'Random', 'Always 1'], 1, 'Cheap rank.'],
  ],
},

'design-payment': {
  min: 25, ref: 'SDI2 ch.11 (Payment System) · DDIA ch.11–12 (exactly-once, end-to-end argument)',
  learn: ['Scope pay-in and pay-out flows for an e-commerce marketplace', 'Use a payment service provider (PSP) with a hosted payment page instead of storing cards', 'Record every money movement in a double-entry ledger', 'Achieve exactly-once money movement with idempotency keys plus retries', 'Reconcile internal records against PSP and bank settlement files'],
  met: ['Risk', 'Defence', 'Where'],
  nodes: {
    u: { k: 'user', x: 80, y: 240, n: 1, l: 'Buyer', sub: 'checkout' },
    ps: { x: 270, y: 240, l: 'Payment service', i: 'dollar', sub: 'payment events, risk', w: 180, t2: 'service' },
    ex: { x: 480, y: 130, l: 'Payment executor', i: 'gear', sub: 'one order per call', w: 180, t2: 'worker' },
    psp: { x: 720, y: 130, l: 'PSP', i: 'globe', sub: 'Stripe / Adyen', w: 160, t2: 'extapi' },
    bank: { x: 900, y: 240, l: 'Card schemes & banks', i: 'scale', w: 170, t2: 'extapi' },
    led: { k: 'db', x: 480, y: 360, l: 'Ledger', i: 'doc', sub: 'double-entry, append-only', w: 190, t2: 'sql' },
    wal: { k: 'db', x: 720, y: 360, l: 'Wallet', i: 'db', sub: 'seller balances', w: 160, t2: 'sql' },
    db: { k: 'db', x: 270, y: 420, l: 'Payment DB', i: 'db', sub: 'payment_event, payment_order', w: 200, t2: 'sql' },
    rec: { x: 900, y: 440, l: 'Reconciliation', i: 'check', sub: 'settlement files', w: 160, t2: 'cron' },
    note: { k: 'text', x: 270, y: 80, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['Scope: the payment backend of a marketplace like Amazon. **Pay-in**: the buyer pays and money lands in the marketplace’s account. **Pay-out**: the marketplace pays sellers (minus fees) later. Use third-party **PSPs** for cards; don’t build card processing. Support refunds and chargebacks; handle multiple currencies at a high level.', 'Non-functional: **reliability and correctness above everything**: no lost money, no double charges, a full audit trail. Volume is modest: **1 million transactions/day** ≈ **12 TPS**, so the design is about correctness, not throughput.'],
      c: ['key', 'Pay-in and pay-out via PSPs; ~12 TPS; correctness, idempotency and auditability are the whole game.'],
      show: ['u', 'note'], o: { note: { t: '10⁶ ÷ 86,400 ≈ 12 TPS: correctness, not scale' } }, m: ['scope', 'pay-in + pay-out', '12 TPS'] },
    { tag: 'STEP 2', n: 'Pay-in flow', h: 'High-level design: the pay-in flow',
      p: ['1) Checkout sends a **payment event** (one checkout may contain several **payment orders**, one per seller) to the **payment service**, which stores it and runs a **risk check** (AML, fraud). 2) For each order the **payment executor** calls the **PSP**. 3) On success the **wallet** credits the seller’s balance and the **ledger** records the movement. 4) The order status becomes `SUCCESS`.', 'Each component persists its state before calling the next, so any step can be retried after a crash.'],
      c: ['key', 'Payment service → executor → PSP; on success update wallet and ledger. Persist before every hop.'],
      add: ['ps', 'ex', 'psp', 'led', 'wal', 'db'], f: [['u', 'ps', 'acc2', '1 pay'], ['ps', 'db', 'dim', 'store'], ['ps', 'ex', 'acc2', '2 execute'], ['ex', 'psp', 'acc2', 'charge'], ['ps', 'wal', 'good', '3 credit seller'], ['ps', 'led', 'good', '3 record']], m: ['flow', 'event → orders', 'persist first'] },
    { tag: 'STEP 3', n: 'PSP & cards', h: 'Deep dive: hosted payment pages and PCI',
      p: ['Storing raw card numbers makes you subject to the full **PCI DSS** burden. Instead, the PSP provides a **hosted payment page** (iframe/SDK): 1) the payment service registers the payment with the PSP and gets a **token**; 2) the client renders the PSP’s page with that token, and the card details go **directly to the PSP**; 3) the PSP returns the result and calls our **webhook** with the final status.', 'Card details never touch our servers; we keep only PSP tokens. The payment can also require 3-D Secure authentication inside that page.'],
      c: ['tip', 'Hosted payment page: card data goes straight to the PSP; we store tokens and status, not PANs.'],
      add: ['bank'], f: [['ps', 'psp', 'acc2', 'register → token'], ['u', 'psp', 'acc2', 'card on hosted page'], ['psp', 'bank', 'acc2', 'authorise'], ['psp', 'ps', 'good', 'webhook: status']], o: { psp: { badge: 'PCI scope' } } },
    { tag: 'STEP 3', n: 'Ledger', h: 'Deep dive: the double-entry ledger',
      p: ['Every movement is recorded as **two entries that sum to zero**: buyer account debited $100, marketplace account credited $100. Entries are **append-only and immutable**; corrections are new reversing entries, never edits. Balances are derived by summing entries (or kept as a cached projection).', 'This makes the books self-checking: the sum of all entries must always be zero, and any money “created” or “lost” shows up immediately. It also gives the end-to-end audit trail regulators and finance teams require.'],
      c: ['key', 'Double entry: each transaction = debit + credit summing to zero; append-only; balances are derived.'],
      table: [['tx', 'account', 'debit', 'credit'], ['T1', 'buyer:42', '100.00', ''], ['T1', 'marketplace', '', '100.00'], ['T2 (fee)', 'seller:7 payable', '', '97.00'], ['T2 (fee)', 'marketplace', '97.00', '']],
      o: { led: { s: 'good', p: 'Σ entries = 0' }, note: { t: 'Never UPDATE a ledger row: post a reversing entry' } }, m: ['ledger', 'debit + credit = 0', 'append-only'] },
    { tag: 'STEP 3', n: 'Idempotency', h: 'Deep dive: exactly-once money with idempotency keys',
      p: ['Networks fail: the executor calls the PSP, the PSP charges the card, but the response is lost. Retrying blindly would **charge twice**. The fix: **at-least-once retries + idempotent processing = exactly-once effect**.', 'The payment order id is the **idempotency key**: the client sends it, our database has a unique constraint on it, and we pass it to the PSP (`Idempotency-Key` header), which returns the original result for repeats. Retries use exponential backoff; after a limit the order goes to a **dead-letter queue** for manual review.'],
      c: ['key', 'Same key on every retry: our DB dedups, the PSP dedups. Retries + idempotency = exactly once.'],
      o: { ex: { badge: 'Idempotency-Key' }, note: { t: 'charge(order_id=po_91) twice → one charge, same response' } }, f: [['ex', 'psp', 'warn', 'retry with same key'], ['psp', 'ex', 'good', 'original result']], m: ['exactly once', 'retries + dedup', 'DLQ'] },
    { tag: 'STEP 3', n: 'Async & failures', h: 'Deep dive: synchronous vs asynchronous communication',
      p: ['Synchronous chains (payment → executor → wallet → ledger over HTTP) fail as a whole if any hop is slow or down. Use **asynchronous** messaging (Kafka) for the downstream updates: a `PaymentSucceeded` event is consumed by wallet, ledger, analytics and notifications independently, each tracking its own offset and idempotently applying events.', 'For the remaining unknown states (timeouts with the PSP), the payment stays `PENDING`; a job **queries the PSP** for the status, and webhooks deliver the final answer. Webhook handlers verify signatures and are idempotent too.'],
      c: ['tip', 'Kafka for fan-out of payment results; PENDING + status queries + webhooks resolve unknown outcomes.'],
      o: { ps: { sub: 'PENDING → SUCCESS / FAILED' } }, f: [['ps', 'wal', 'acc2', 'PaymentSucceeded'], ['ps', 'led', 'acc2', 'PaymentSucceeded'], ['psp', 'ps', 'good', 'webhook (signed)']] },
    { tag: 'STEP 3', n: 'Reconciliation', h: 'Deep dive: reconciliation',
      p: ['Distributed parts can disagree: a webhook was lost, a refund was applied twice, a currency conversion differed. Every night the PSP and banks send **settlement files**; a **reconciliation** job compares them with our ledger and wallet entry by entry.', 'Mismatches are classified: automatically fixable (known cause, e.g. a missed webhook: apply it), fixable by finance staff (queued with context), or unknown (investigate). Reconciliation is the last line of defence and the reason the ledger must be complete and immutable.'],
      c: ['warn', 'Even with idempotency, systems drift. Daily reconciliation against settlement files catches it.'],
      add: ['rec'], f: [['bank', 'rec', 'acc2', 'settlement file'], ['psp', 'rec', 'acc2', 'settlement file'], ['led', 'rec', 'acc2', 'our entries'], ['rec', 'ps', 'warn', 'mismatch → fix']], o: { rec: { s: 'good' } }, m: ['reconcile', 'daily files', 'auto / manual / unknown'] },
    { tag: 'STEP 3', n: 'Pay-out', h: 'Deep dive: pay-out, refunds and chargebacks',
      p: ['**Pay-out** runs on a schedule: for each seller, compute the wallet balance minus fees and holds, then call a pay-out provider (bank transfer) with an idempotency key per pay-out batch. Each pay-out posts ledger entries (seller payable debited, bank account credited).', '**Refunds** reverse a payment with new ledger entries. **Chargebacks** come from the card network weeks later: the PSP debits us and we post entries, possibly recovering funds from the seller’s balance. Hold reserves to cover expected chargebacks.'],
      c: ['tip', 'Pay-outs, refunds and chargebacks are all just more ledger entries with their own idempotency keys.'],
      o: { wal: { p: 'balance − fees − reserve' }, note: { t: 'Payout batch id = idempotency key for the bank transfer' } } },
    { tag: 'STEP 4', n: 'Security & ops', h: 'Step 4: security, consistency and monitoring',
      p: ['Security: never store PANs (tokens only), encrypt PII, sign and verify webhooks, mTLS between services, strict access to the ledger, and fraud screening (velocity checks, device fingerprints, 3-D Secure). Consistency: use a strongly consistent replicated database (or consensus-based) for payment state; avoid reading balances from lagging replicas.', 'Monitor: payment success rate per PSP, latency, PENDING age, DLQ size, webhook failures, reconciliation mismatches. Route to a backup PSP when one degrades.'],
      c: ['key', 'Tokens not cards, signed webhooks, consistent primaries, and dashboards on success rate and reconciliation.'],
      o: { note: { t: 'Alert: success rate dip · PENDING > 30 min · DLQ > 0 · reconcile diff' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: payment system',
      table: [['Risk', 'Defence', 'Where'], ['Storing card data', 'Hosted payment page, tokens', 'PSP'], ['Double charge', 'Idempotency key everywhere', 'Executor + PSP'], ['Lost/unknown result', 'PENDING + status query + webhook', 'Payment service'], ['Untraceable money', 'Double-entry, append-only ledger', 'Ledger'], ['Silent drift', 'Daily reconciliation', 'Settlement files'], ['Cascading failure', 'Async events, retries, DLQ', 'Kafka']],
      c: ['key', 'Money systems are built from three habits: idempotency, double entry and reconciliation.'],
      o: { note: { t: 'Concept links: idempotency, exactly-once, event-driven design (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON · IDEMPOTENT PAYMENT EXECUTOR + DOUBLE-ENTRY LEDGER', src: `import random, threading
from dataclasses import dataclass
from decimal import Decimal
from enum import Enum

class Status(Enum): PENDING = "pending"; SUCCESS = "success"; FAILED = "failed"

class FakePSP:
    """Dedups on Idempotency-Key, and sometimes loses the response after charging."""
    def __init__(self): self.charges: dict[str, str] = {}
    def charge(self, key: str, amount: Decimal) -> str:
        if key not in self.charges: self.charges[key] = f"ch_{len(self.charges) + 1}"
        if random.random() < 0.5: raise TimeoutError("response lost")
        return self.charges[key]

@dataclass(frozen=True)
class Entry:
    tx: str; account: str; amount: Decimal          # debit positive, credit negative

class Ledger:
    def __init__(self): self.entries: list[Entry] = []; self.lock = threading.Lock()
    def post(self, tx: str, debit: str, credit: str, amount: Decimal):
        with self.lock:
            if any(e.tx == tx for e in self.entries): return       # idempotent posting
            self.entries += [Entry(tx, debit, amount), Entry(tx, credit, -amount)]
    def balance(self, account: str) -> Decimal:
        return sum((e.amount for e in self.entries if e.account == account), Decimal(0))

class Executor:
    def __init__(self, psp: FakePSP, ledger: Ledger):
        self.psp, self.ledger, self.orders = psp, ledger, {}
    def pay(self, order_id: str, buyer: str, amount: Decimal, retries: int = 6) -> Status:
        if self.orders.get(order_id) == Status.SUCCESS: return Status.SUCCESS
        self.orders[order_id] = Status.PENDING
        for _ in range(retries):                       # backoff omitted for brevity
            try:
                self.psp.charge(order_id, amount)      # same key on every retry
                self.ledger.post(order_id, f"buyer:{buyer}", "marketplace", amount)
                self.orders[order_id] = Status.SUCCESS
                return Status.SUCCESS
            except TimeoutError:
                continue
        return Status.PENDING                          # resolved later by status query / webhook

psp, led = FakePSP(), Ledger()
ex = Executor(psp, led)
print(ex.pay("po_91", "42", Decimal("100.00")), ex.pay("po_91", "42", Decimal("100.00")))
print("PSP charges:", len(psp.charges), "| sum of entries:", sum(e.amount for e in led.entries))` },
  quiz: [
    ['How do you avoid storing card numbers?', ['Encrypt them in Redis', 'Use the PSP’s hosted payment page and keep tokens', 'Store only the last 8 digits', 'Ask users to email them'], 1, 'PCI scope.'],
    ['Exactly-once money movement comes from…', ['Never retrying', 'At-least-once retries plus idempotency keys', 'Faster networks', 'Two-phase commit with Visa'], 1, 'Retry + dedup.'],
    ['In a double-entry ledger every transaction’s entries…', ['Are updated in place', 'Sum to zero', 'Are optional', 'Live in Redis'], 1, 'Balanced.'],
  ],
},

'design-wallet': {
  min: 25, ref: 'SDI2 ch.12 (Digital Wallet) · DDIA ch.9 (2PC, consensus), ch.11 (event sourcing)',
  learn: ['Scope balance transfers at one million transfers per second', 'See why sharded Redis balances break atomicity across shards', 'Compare 2PC, try-confirm/cancel (TC/C) and sagas for cross-shard transfers', 'Use event sourcing: commands, events, state and a deterministic state machine', 'Make the event log reproducible and highly reliable with Raft replication and snapshots'],
  met: ['Approach', 'Atomic?', 'Cost'],
  nodes: {
    u: { k: 'user', x: 80, y: 250, n: 2, l: 'Users', sub: 'A pays C $1' },
    ws: { x: 260, y: 250, l: 'Wallet service', i: 'dollar', sub: 'stateless API', w: 170, t2: 'service' },
    s1: { k: 'db', x: 520, y: 140, l: 'Shard 1', i: 'db', sub: 'A: $5', w: 150, t2: 'kv' },
    s2: { k: 'db', x: 520, y: 360, l: 'Shard 2', i: 'db', sub: 'C: $2', w: 150, t2: 'kv' },
    co: { x: 260, y: 430, l: 'Coordinator', i: 'route', sub: '2PC / TC/C / saga', w: 170, t2: 'coord' },
    cmd: { x: 520, y: 250, l: 'Command queue', i: 'layers', sub: 'transfer requests', w: 170, t2: 'queue' },
    sm: { x: 740, y: 250, l: 'State machine', i: 'gear', sub: 'validate → events', w: 170, t2: 'worker' },
    ev: { k: 'db', x: 740, y: 420, l: 'Event log', i: 'doc', sub: 'append-only, Raft ×3', w: 180, t2: 'stream' },
    st: { k: 'db', x: 900, y: 120, l: 'State', i: 'db', sub: 'balances (RocksDB)', w: 170, t2: 'kv' },
    evc: { k: 'chips', x: 740, y: 40, w: 420, l: 'EVENTS', c: ['A −$1', 'C +$1', 'B −$3', 'D +$3'] },
    note: { k: 'text', x: 260, y: 90, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['A digital wallet lets users hold a balance and **transfer** money to each other within the platform (no bank round-trip). Requirements: transfers between wallets, **1,000,000 transfers per second (TPS)**, reliability of 99.99%, **transactional** guarantees (no money created or lost), and **reproducibility**: we must be able to reconstruct any historical balance to prove correctness to auditors.', 'Each transfer is two operations (debit one account, credit another), so the database must sustain ~**2 M operations/s**.'],
      c: ['key', '1 M TPS transfers, atomic, auditable and reproducible: every balance must be explainable from history.'],
      show: ['u', 'note'], o: { note: { t: '1 M transfers/s × 2 ops = 2 M ops/s' } }, m: ['scope', '1 M TPS', 'reproducible'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope estimation',
      p: ['A relational database node on commodity hardware handles roughly **1,000 TPS** of such transactions. For 1 M TPS that is about **1,000 nodes**; if we can make each node handle 10,000 TPS, only **100 nodes**.', 'Cost scales inversely with per-node throughput, so a big design lever is making each node faster (in-memory, sequential writes, batching), not just adding nodes.'],
      c: ['tip', 'Node count = 1 M ÷ per-node TPS. Making each node faster (sequential, in-memory) is the cheapest win.'],
      table: [['Per-node TPS', 'Nodes for 1 M TPS'], ['100', '10,000'], ['1,000', '1,000'], ['10,000', '100']],
      o: { note: { t: 'nodes = 10⁶ ÷ per-node TPS' } }, m: ['estimates', '2 M ops/s', 'node count'] },
    { tag: 'STEP 2', n: 'Redis first', h: 'Naive design: sharded in-memory balances',
      p: ['Store `account → balance` in Redis, sharded by account (consistent hashing; ZooKeeper holds the shard map). The wallet service looks up the shards of A and C, then decrements A and increments C. Each Redis node does ~100k ops/s, so ~20 nodes would carry 2 M ops/s.', 'The problem: A and C live on **different shards**. If the service crashes after debiting A but before crediting C, $1 vanishes. Two independent updates are **not atomic**.'],
      c: ['warn', 'Two writes on two shards with no transaction: a crash in between loses or creates money.'],
      add: ['ws', 's1', 's2'], f: [['u', 'ws', 'acc2', 'transfer'], ['ws', 's1', 'acc2', 'A −1'], ['ws', 's2', 'bad', 'C +1 (crash!)']], o: { s1: { sub: 'A: $4' }, s2: { s: 'bad', sub: 'C: $2 (never credited)' } }, m: ['naive', 'Redis shards', 'not atomic'] },
    { tag: 'STEP 3', n: '2PC', h: 'Deep dive: two-phase commit across shards',
      p: ['Replace Redis with relational shards that support transactions, and coordinate a **distributed transaction**. **2PC**: the coordinator asks both shards to **prepare** (each locks the rows and promises it can commit), then sends **commit** if both voted yes, otherwise abort (DDIA ch.9).', 'Downsides: locks are held across the network round-trips, so throughput drops; and if the **coordinator dies** after prepare, participants are stuck holding locks until it recovers (blocking). 2PC is correct but slow and fragile at 1 M TPS.'],
      c: ['tip', '2PC is atomic but holds locks during the protocol and blocks if the coordinator fails.'],
      add: ['co'], f: [['co', 's1', 'acc2', '1 prepare'], ['co', 's2', 'acc2', '1 prepare'], ['s1', 'co', 'good', 'yes'], ['s2', 'co', 'good', 'yes'], ['co', 's1', 'good', '2 commit'], ['co', 's2', 'good', '2 commit']], o: { s1: { sub: 'A: $5 (locked)' }, s2: { s: null, sub: 'C: $2 (locked)' } }, m: ['2PC', 'atomic', 'blocking, slow'] },
    { tag: 'STEP 3', n: 'TC/C & saga', h: 'Deep dive: try-confirm/cancel and sagas',
      p: ['**TC/C** splits each step into application-level **try** (reserve: e.g. debit A into a frozen “in transit” state), then **confirm** (credit C) or **cancel** (refund A). Each phase is a separate local transaction, so no locks span the network, but intermediate states are visible and the order of compensations matters. Phase status is stored in a table for recovery, and steps must be idempotent (out-of-order cancel before try must be handled).', 'A **saga** runs local transactions in sequence (debit A, then credit C) with **compensating** transactions if a later step fails, coordinated by an orchestrator or choreography. Simpler and suited to longer workflows; also eventually consistent.'],
      c: ['key', 'TC/C and sagas trade isolation for availability: no global locks, but visible intermediate states and compensation logic.'],
      table: [['Approach', 'Atomic?', 'Locks across network', 'Intermediate states'], ['2PC', 'Yes', 'Yes', 'Hidden'], ['TC/C', 'Eventually (compensate)', 'No', 'Visible (frozen)'], ['Saga', 'Eventually (compensate)', 'No', 'Visible']],
      o: { co: { sub: 'try → confirm / cancel' }, s1: { sub: 'A: $4 (frozen $1)' }, s2: { sub: 'C: $3' } }, f: [['co', 's1', 'acc2', 'try: freeze'], ['co', 's2', 'good', 'confirm: credit']] },
    { tag: 'STEP 3', n: 'Event sourcing', h: 'Deep dive: event sourcing for auditability',
      p: ['Auditors ask: “What was A’s balance at 10:42:17 last Tuesday, and why?” Storing only current balances can’t answer that. **Event sourcing** (DDIA ch.11) has four concepts: a **command** (intent: “transfer $1 A→C”, may be invalid), an **event** (validated fact: “A debited $1”, “C credited $1”, immutable), the **state** (balances, derived) and a **state machine** that validates commands into events and applies events to state.', 'The state machine must be **deterministic**: given the same event sequence it always produces the same state. Replaying the event log from the beginning reconstructs any historical balance, which gives **reproducibility** for free.'],
      c: ['key', 'Commands are validated into immutable events; state = fold(events). Replay reproduces any past balance.'],
      hide: ['s1', 's2', 'co'], add: ['cmd', 'sm', 'ev', 'st', 'evc'], f: [['ws', 'cmd', 'acc2', 'command'], ['cmd', 'sm', 'acc2', 'validate'], ['sm', 'ev', 'good', 'events'], ['sm', 'st', 'good', 'apply']], o: { evc: { hl: [0, 1] } }, m: ['event sourcing', 'command → event → state', 'deterministic'] },
    { tag: 'STEP 3', n: 'Performance', h: 'Deep dive: making event sourcing fast',
      p: ['Write events to a **local append-only file** on each node (sequential disk writes are fast) and keep state in a local store such as **RocksDB** (an LSM tree, write-optimised) or in memory with mmap. Commands are processed **in order by a single thread per partition**, which removes locking entirely (like an exchange’s matching engine).', 'Take periodic **snapshots** of state so recovery replays only events after the last snapshot instead of all history. Partition accounts across many such event-sourced nodes; cross-partition transfers use TC/C or saga on top.'],
      c: ['tip', 'Single-threaded ordered processing + sequential event file + RocksDB state + snapshots = high per-node TPS.'],
      o: { ev: { p: 'append-only file' }, st: { p: 'RocksDB + snapshots' }, sm: { badge: 'single-threaded' } } },
    { tag: 'STEP 3', n: 'Reliability', h: 'Deep dive: reliability with Raft',
      p: ['What must be durable? Only the **event log**: commands can be re-sent and state can be rebuilt from events. Replicate the event log across 3 (or 5) nodes with **Raft** consensus: the leader appends, followers replicate, an event is committed once a majority has it, and a follower takes over on leader failure.', 'All replicas apply the same events through the same deterministic state machine, so their states match. Reads can go to followers when slight staleness is fine, or to the leader for read-your-writes.'],
      c: ['key', 'Replicate the event log with Raft; deterministic state machines make all replicas identical.'],
      o: { ev: { sub: 'Raft leader + 2 followers', badge: 'majority commit' } }, f: [['sm', 'ev', 'good', 'append (Raft)'], ['ev', 'st', 'acc2', 'replay / apply']] },
    { tag: 'STEP 3', n: 'CQRS', h: 'Deep dive: reads, CQRS and the end-to-end flow',
      p: ['Clients want to know when their transfer completed. With **CQRS**, the write side (commands → events) is separate from read models built by consuming the events: a balance view, a transaction history view, a notification stream. Clients poll or are pushed the result keyed by the transfer id.', 'End to end: request → command (with idempotency key) → Raft-replicated event log → state machine → events published to read models → client notified. The event log is the single source of truth.'],
      c: ['tip', 'CQRS: event log for writes, projections for reads and notifications; idempotency key per transfer.'],
      o: { note: { t: 'transfer_id = idempotency key; status from read model' } }, f: [['ws', 'cmd', 'acc2', 'command'], ['cmd', 'sm', 'acc2', 'ordered'], ['sm', 'ev', 'good', 'commit'], ['ev', 'ws', 'dim', 'projection → client']] },
    { tag: 'STEP 4', n: 'Wrap up', h: 'Step 4: trade-offs and wrap-up',
      p: ['Progression: Redis shards (fast, not atomic) → relational + 2PC (atomic, slow, blocking) → TC/C or saga (no global locks, visible intermediate states) → event sourcing + Raft (auditable, reproducible, fast sequential processing), with TC/C/saga for cross-partition transfers.', 'Interview signals: mention determinism, snapshots, idempotency keys, why only the event log needs replication, and that reconciliation still runs against external rails.'],
      c: ['key', 'Each step fixes the previous step’s flaw: atomicity, then availability, then auditability and speed.'],
      o: { note: { t: 'Redis → 2PC → TC/C/saga → event sourcing + Raft' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: digital wallet',
      table: [['Approach', 'Atomic?', 'Cost'], ['Sharded Redis', 'No', 'Fast, loses money on crash'], ['2PC', 'Yes', 'Locks + blocking coordinator'], ['TC/C / saga', 'Eventually', 'Compensation logic, visible states'], ['Event sourcing', 'Per partition', 'Replay, snapshots, determinism'], ['Raft event log', 'Durable', '3–5 replicas, majority writes']],
      c: ['key', 'For money at scale, the log of facts is the database; balances are just a view of it.'],
      o: { note: { t: 'Concept links: 2PC, sagas, event sourcing, Raft (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON · EVENT-SOURCED WALLET: COMMAND → EVENTS → STATE, REPLAY + SNAPSHOT', src: `from dataclasses import dataclass
from decimal import Decimal

@dataclass(frozen=True)
class Transfer:            # command: an intent that may be rejected
    tid: str; src: str; dst: str; amount: Decimal

@dataclass(frozen=True)
class Event:               # fact: immutable, appended to the log
    seq: int; tid: str; account: str; delta: Decimal

class WalletStateMachine:
    """Deterministic: same events in the same order -> same balances."""
    def __init__(self):
        self.balances: dict[str, Decimal] = {}
        self.applied_tids: set[str] = set()
        self.log: list[Event] = []          # Raft-replicated in production

    def handle(self, cmd: Transfer) -> list[Event]:
        if cmd.tid in self.applied_tids: return []                       # idempotent
        if cmd.amount <= 0 or self.balances.get(cmd.src, Decimal(0)) < cmd.amount:
            return []                                                     # rejected command, no events
        n = len(self.log)
        evs = [Event(n + 1, cmd.tid, cmd.src, -cmd.amount), Event(n + 2, cmd.tid, cmd.dst, cmd.amount)]
        for e in evs: self.apply(e)
        return evs

    def apply(self, e: Event):
        self.log.append(e)
        self.balances[e.account] = self.balances.get(e.account, Decimal(0)) + e.delta
        self.applied_tids.add(e.tid)

    @staticmethod
    def replay(events: list[Event], upto_seq: int, snapshot: dict | None = None) -> dict:
        state = dict(snapshot or {})
        for e in events:
            if e.seq <= upto_seq:
                state[e.account] = state.get(e.account, Decimal(0)) + e.delta
        return state

w = WalletStateMachine()
w.apply(Event(0, "mint", "A", Decimal(5)))
w.handle(Transfer("t1", "A", "C", Decimal(1)))
w.handle(Transfer("t1", "A", "C", Decimal(1)))         # duplicate: ignored
w.handle(Transfer("t2", "C", "A", Decimal(9)))         # insufficient funds: rejected
print(w.balances)                                      # {'A': 4, 'C': 1}
print(WalletStateMachine.replay(w.log, upto_seq=0))    # A's balance before t1: {'A': 5}
print(sum(w.balances.values()) == Decimal(5))          # money conserved` },
  quiz: [
    ['Why is decrementing A on one Redis shard and incrementing C on another unsafe?', ['Redis is slow', 'The two updates are not atomic; a crash between them loses money', 'Redis lacks integers', 'Too many shards'], 1, 'No transaction.'],
    ['What is the main weakness of 2PC?', ['It is not atomic', 'Locks are held during the protocol and a failed coordinator blocks participants', 'It needs Redis', 'It cannot use SQL'], 1, 'Blocking.'],
    ['Why must an event-sourced state machine be deterministic?', ['Speed', 'Replaying the same events must always produce the same state', 'Smaller logs', 'Required by Kafka'], 1, 'Reproducibility.'],
  ],
},

'design-stock-exchange': {
  min: 26, ref: 'SDI2 ch.13 (Stock Exchange) · DDIA ch.9 (total order broadcast)',
  learn: ['Scope an exchange: order entry, matching, market data and risk checks', 'Separate the critical trading path from reporting and settlement', 'Build an order book with price levels and price-time priority matching', 'Use a sequencer, single-threaded matching and event sourcing for determinism', 'Reach microsecond latency with a single server, mmap event stores and hot-warm failover'],
  met: ['Concern', 'Technique', 'Why'],
  nodes: {
    u: { k: 'user', x: 80, y: 250, n: 3, l: 'Brokers', sub: 'FIX gateway' },
    gw: { x: 240, y: 250, l: 'Client gateway', i: 'shield', sub: 'auth, validate, rate limit', w: 170, t2: 'gateway' },
    om: { x: 430, y: 250, l: 'Order manager', i: 'check', sub: 'risk checks, wallet', w: 170, t2: 'service' },
    seq: { x: 610, y: 250, l: 'Sequencer', i: 'clock', sub: 'stamps seq ids', w: 150, t2: 'idgen' },
    me: { x: 800, y: 250, l: 'Matching engine', i: 'bolt', sub: 'order book per symbol', w: 180, t2: 'worker' },
    md: { x: 800, y: 100, l: 'Market data publisher', i: 'chart', sub: 'L1/L2, candlesticks', w: 200, t2: 'topic' },
    rep: { k: 'db', x: 610, y: 430, l: 'Reporter', i: 'doc', sub: 'trades, settlement', w: 160, t2: 'sql' },
    ev: { k: 'db', x: 800, y: 430, l: 'Event store', i: 'layers', sub: 'mmap, append-only', w: 170, t2: 'stream' },
    book: { k: 'chips', x: 430, y: 60, w: 420, l: 'ORDER BOOK AAPL (asks top, bids bottom)', c: ['ask 100.12 × 300', 'ask 100.11 × 500', 'bid 100.10 × 400', 'bid 100.09 × 900'] },
    note: { k: 'text', x: 240, y: 430, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['Scope: an electronic exchange for stocks. Functional: place a **limit order** (buy/sell at a price or better), cancel orders, receive executed trades in real time, see the **order book** (market data). Risk checks (e.g. max 1 M shares of a symbol per user per day) and wallet checks (enough funds) before matching. Scale: ~**100 symbols**, **1 billion orders per day**, trading 6.5 hours.', 'Non-functional: **availability** (downtime halts markets), **fault tolerance** with fast recovery, **low and predictable latency** (p99 matters, microseconds to low milliseconds), **fairness** and security (DDoS, KYC).'],
      c: ['key', 'Limit orders, cancel, trades, market data; 1 B orders/day; microsecond, predictable latency and determinism.'],
      show: ['u', 'note'], o: { note: { t: 'POST /v1/order {symbol, side, price, qty, orderType: limit}' } }, m: ['scope', '1 B orders/day', 'p99 latency'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope estimation',
      p: ['1 B orders in 6.5 hours (23,400 s) ≈ **43,000 orders/s** on average. Market open and close are bursty: assume **5×** peaks ≈ **215,000 orders/s**. Per symbol (100 symbols, skewed) the busiest books see tens of thousands of events per second.', 'This throughput fits on a **single server per symbol shard** if the code path is tight; the hard requirement is latency, not throughput.'],
      c: ['tip', '~43k orders/s average, ~215k/s at open/close bursts. Latency, not throughput, drives the design.'],
      table: [['Quantity', 'Value'], ['Orders/day', '1 billion'], ['Trading seconds', '23,400'], ['Average', '≈ 43,000/s'], ['Peak (5×)', '≈ 215,000/s']],
      o: { note: { t: '10⁹ ÷ 23,400 s ≈ 42,700 orders/s' } }, m: ['estimates', '43k/s avg', '215k/s peak'] },
    { tag: 'STEP 2', n: 'Trading flow', h: 'High-level design: the critical trading path',
      p: ['1) The broker sends an order via the **client gateway** (auth, input validation, rate limiting, normalisation from FIX). 2) The **order manager** runs **risk checks** and verifies funds in the wallet, then 3) the **sequencer** stamps a monotonically increasing sequence id. 4) The **matching engine** matches it against the order book, emitting **executions** (fills). 5) Executions go back through the sequencer (outbound) and the order manager to the client.', 'This path is the **critical path**: every microsecond counts, so nothing slow (databases, network hops to reporting) sits on it.'],
      c: ['key', 'Gateway → order manager (risk, wallet) → sequencer → matching engine → executions back. Keep it lean.'],
      add: ['gw', 'om', 'seq', 'me'], f: [['u', 'gw', 'acc2', '1 order'], ['gw', 'om', 'acc2', '2 risk'], ['om', 'seq', 'acc2', '3 seq id'], ['seq', 'me', 'hot', '4 match'], ['me', 'om', 'good', '5 fills']], m: ['critical path', 'sequenced', 'no DB'] },
    { tag: 'STEP 2', n: 'Other flows', h: 'High-level design: market data and reporting',
      p: ['**Market data flow**: the matching engine publishes executions and book changes; the **market data publisher** builds **L1** (best bid/ask), **L2** (depth by price level) and **L3** (individual orders) views and **candlestick** charts, and distributes them to brokers and data services. Fair distribution matters: everyone should receive data at the same time (multicast, equal-length cables in colocation).', '**Reporting flow** (off the critical path): the reporter consumes orders and executions to produce trade history, tax reports, settlement records and compliance data. It can be slower and uses databases freely.'],
      c: ['tip', 'Market data must be fast and fair; reporting can be slow and database-backed. Keep both off the matching path.'],
      add: ['md', 'rep'], f: [['me', 'md', 'acc2', 'book updates'], ['md', 'u', 'dim', 'L1/L2 feed'], ['seq', 'rep', 'dim', 'orders + fills']], o: { md: { s: 'good' } } },
    { tag: 'STEP 3', n: 'Order book', h: 'Deep dive: the order book data structure',
      p: ['An order book holds resting buy orders (**bids**) and sell orders (**asks**) for one symbol. Organise each side by **price level**: a map from price to a FIFO queue of orders (doubly linked list), plus the best bid/ask pointers. Price levels are kept sorted (a tree or an array indexed by tick).', 'Operations must be **O(1)** where possible: place at an existing level = append to the queue; cancel = look up the order in a hash map `order_id → node` and unlink it; matching = take from the head of the best level. The book lives entirely **in memory**.'],
      c: ['key', 'Price levels → FIFO linked lists, plus an order_id → node map: O(1) add, cancel and match at the best price.'],
      add: ['book'], o: { book: { hl: [1, 2] }, me: { p: 'best bid 100.10 · best ask 100.11' } }, table: [['Operation', 'Structure', 'Cost'], ['Add at level', 'Append to level’s list', 'O(1)'], ['Cancel', 'Hash map → unlink node', 'O(1)'], ['Match best', 'Head of best level', 'O(1)'], ['New level', 'Sorted levels (tree/array)', 'O(log n) or O(1)']], m: ['order book', 'price levels', 'O(1) ops'] },
    { tag: 'STEP 3', n: 'Matching', h: 'Deep dive: price-time priority matching',
      p: ['A buy limit order at 100.12 for 600 shares **crosses** the spread: it matches the best ask 100.11 × 500 first (fill 500 at 100.11), then 100.12 × 100 of the next level. Within a level, orders fill in **FIFO** order: **price-time priority** (some markets use pro-rata). Any remainder rests in the book at its limit price.', 'The matching function must be **deterministic**: given the same sequence of input orders it must produce the same executions, which is what enables replay-based recovery and audits.'],
      c: ['key', 'Best price first, then earliest order at that price; unfilled remainder rests. Deterministic by design.'],
      o: { book: { hl: [0, 1], bad: [] }, note: { t: 'BUY 600 @ 100.12 → fill 500 @ 100.11 + 100 @ 100.12' } }, f: [['seq', 'me', 'hot', 'BUY 600 @ 100.12'], ['me', 'md', 'good', '2 executions']] },
    { tag: 'STEP 3', n: 'Sequencer', h: 'Deep dive: the sequencer and determinism',
      p: ['The **sequencer** assigns every incoming order (and outgoing execution) a gap-free, increasing **sequence id** before it reaches the matching engine. That gives a **total order** of events (DDIA’s total order broadcast): matching becomes a deterministic function of the sequenced input stream, and gaps reveal lost messages.', 'The sequencer is effectively an **event store**: the sequenced stream is the source of truth. Like the event-sourced wallet, the matching engine’s state can be rebuilt by replaying it.'],
      c: ['tip', 'Sequencer = total order. Deterministic engine + sequenced log = replayable state.'],
      add: ['ev'], f: [['seq', 'ev', 'good', 'append seq #'], ['ev', 'me', 'acc2', 'replay on recovery']], o: { seq: { badge: 'gap-free ids' } }, m: ['sequencer', 'total order', 'event store'] },
    { tag: 'STEP 3', n: 'Low latency', h: 'Deep dive: making it microseconds',
      p: ['Latency = sum of hops. Remove network hops by putting the gateway, order manager, sequencer and matching engine on **one server**, communicating through **mmap**-backed shared memory event stores instead of sockets. Each component runs a **single thread pinned to a CPU core** (no context switches, no locks), spinning on the event store.', 'Avoid garbage-collection pauses (object pools, off-heap memory in Java), pre-allocate everything, and keep the application loop branch-light. Sharding by symbol lets different servers handle different books. Result: tens of microseconds end to end, with tight p99.'],
      c: ['key', 'One server, mmap shared memory, single-threaded pinned components, no GC pauses → microseconds.'],
      o: { note: { t: 'gateway | order mgr | sequencer | engine on 1 box via mmap' }, me: { badge: 'core-pinned' } }, m: ['latency', 'mmap, no hops', 'pinned threads'] },
    { tag: 'STEP 3', n: 'Fault tolerance', h: 'Deep dive: hot-warm failover and recovery',
      p: ['Run a **hot** matching engine and a **warm** standby that consumes the same sequenced event stream and builds identical state but does not publish. If the hot instance fails (missing heartbeats), the warm one takes over within seconds, starting from the last processed sequence number.', 'Across machines, replicate the event store with a consensus protocol like **Raft** so a sequencer/event store failure loses nothing. Recovery time objective: seconds; recovery point objective: zero events lost. Daily snapshots of the book speed restarts.'],
      c: ['tip', 'Hot-warm engines consume the same stream; Raft-replicated event store gives RPO = 0.'],
      o: { ev: { sub: 'Raft-replicated', badge: 'RPO 0' }, me: { sub: 'hot + warm standby' } } },
    { tag: 'STEP 4', n: 'Wrap up', h: 'Step 4: security, fairness and wrap-up',
      p: ['Security: isolate public services from the trading path, cache read-only market data at the edge to absorb **DDoS**, rate-limit per account, and require KYC. Fairness: every participant should see market data at the same time and orders must be processed strictly in arrival order (the sequencer).', 'Modern exchanges increasingly run in the cloud with the same principles: sequenced event logs, deterministic single-threaded engines and replicated stores.'],
      c: ['key', 'Determinism, total ordering and in-memory single-threaded processing are what make an exchange fast and fair.'],
      o: { note: { t: 'Fairness: multicast market data · strict sequence order' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: stock exchange',
      table: [['Concern', 'Technique', 'Why'], ['Ordering', 'Sequencer with gap-free ids', 'Total order, fairness'], ['Matching', 'Price-time priority, deterministic', 'Replayable, auditable'], ['Book', 'Price levels + FIFO lists + order map', 'O(1) operations'], ['Latency', 'One server, mmap, pinned threads', 'Microseconds, low jitter'], ['Recovery', 'Event store + hot-warm + Raft', 'Fast failover, no loss'], ['Off-path', 'Market data, reporting', 'Never slow the engine']],
      c: ['key', 'An exchange is a deterministic state machine fed by a totally ordered log, tuned to the microsecond.'],
      o: { note: { t: 'Concept links: event sourcing, consensus, latency (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON · LIMIT ORDER BOOK WITH PRICE-TIME PRIORITY MATCHING', src: `from collections import deque
from dataclasses import dataclass
from enum import Enum
import heapq, itertools

class Side(Enum): BUY = 1; SELL = 2

@dataclass
class Order:
    oid: int; side: Side; price: int; qty: int      # prices in ticks (integers, no floats)

class OrderBook:
    def __init__(self):
        self.levels = {Side.BUY: {}, Side.SELL: {}}   # price -> deque[Order]  (FIFO = time priority)
        self.heaps = {Side.BUY: [], Side.SELL: []}    # best-price lookup (bids stored negated)
        self.index: dict[int, Order] = {}              # oid -> order, for O(1) cancel
        self.seq = itertools.count(1)                  # stands in for the sequencer

    def _best(self, side):
        h = self.heaps[side]
        while h and not self.levels[side].get(abs(h[0])): heapq.heappop(h)   # drop empty levels
        return abs(h[0]) if h else None

    def place(self, o: Order) -> list[tuple]:
        seq, fills = next(self.seq), []
        opp = Side.SELL if o.side is Side.BUY else Side.BUY
        crosses = (lambda p: p <= o.price) if o.side is Side.BUY else (lambda p: p >= o.price)
        while o.qty and (best := self._best(opp)) is not None and crosses(best):
            q = self.levels[opp][best]
            maker = q[0]
            n = min(o.qty, maker.qty)
            fills.append((seq, o.oid, maker.oid, best, n))
            o.qty -= n; maker.qty -= n
            if maker.qty == 0: q.popleft(); self.index.pop(maker.oid, None)
        if o.qty:                                        # rest the remainder
            lvl = self.levels[o.side].setdefault(o.price, deque())
            if not lvl: heapq.heappush(self.heaps[o.side], -o.price if o.side is Side.BUY else o.price)
            lvl.append(o); self.index[o.oid] = o
        return fills

    def cancel(self, oid: int):
        o = self.index.pop(oid, None)
        if o: self.levels[o.side][o.price].remove(o)    # a linked list makes this O(1)

book = OrderBook()
book.place(Order(1, Side.SELL, 10011, 500)); book.place(Order(2, Side.SELL, 10012, 300))
book.place(Order(3, Side.BUY, 10010, 400))
print(book.place(Order(4, Side.BUY, 10012, 600)))   # 500 @ 10011 then 100 @ 10012` },
  quiz: [
    ['Why does an exchange need a sequencer?', ['Compression', 'To give all orders a total order so matching is deterministic and fair', 'To store prices', 'To encrypt orders'], 1, 'Total order.'],
    ['Within a price level, which order fills first under price-time priority?', ['The largest', 'The earliest', 'A random one', 'The newest'], 1, 'FIFO.'],
    ['Which is NOT on the critical trading path?', ['Order manager risk checks', 'Matching engine', 'Reporting and settlement database', 'Sequencer'], 2, 'Off path.'],
  ],
},

};
