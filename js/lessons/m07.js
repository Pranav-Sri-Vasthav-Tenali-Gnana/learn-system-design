// Module 07 · Partitioning & Sharding (DDIA ch.6, SDI1 ch.5). Original text; books cited as further reading.
export default {
'partitioning-strategies': {
  min: 16, ref: 'DDIA ch.6 (Partitioning of Key-Value Data)',
  learn: ['Explain why and when to partition (shard) data', 'Compare key-range and hash partitioning', 'Recognise skew and hot spots', 'Use compound keys to keep range queries possible', 'Combine partitioning with replication'],
  met: ['Partitions', 'Range scans', 'Max load / avg'],
  nodes: {
    c: { k: 'user', x: 90, y: 250, n: 2, l: 'Clients' },
    p1: { k: 'db', x: 480, y: 100, l: 'Partition 1', i: 'db', sub: 'A–F', w: 170, t2: 'nosql' },
    p2: { k: 'db', x: 480, y: 250, l: 'Partition 2', i: 'db', sub: 'G–O', w: 170, t2: 'nosql' },
    p3: { k: 'db', x: 480, y: 400, l: 'Partition 3', i: 'db', sub: 'P–Z', w: 170, t2: 'nosql' },
    keys: { k: 'chips', x: 830, y: 140, w: 320, l: 'KEYS', c: ['2026-12-02 10:00', '2026-12-02 10:01', '2026-12-02 10:02', 'sensor-7', 'sensor-42'] },
    note: { k: 'text', x: 830, y: 380, w: 320, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Why partition', h: 'When one machine is not enough',
      p: ['Replication copies the same data to several machines. When the **dataset** or the **write throughput** is too big for one machine, we must split the data so each machine holds only part of it: **partitioning**, also called **sharding** (MongoDB, Elasticsearch, SolrCloud), regions (HBase), tablets (Bigtable), vnodes (Cassandra, Riak) or vBuckets (Couchbase).', 'Each record belongs to exactly one partition, and each partition is a small database of its own. The goal is **scalability**: spread data and query load evenly so that 10 nodes handle 10 times the data and throughput of one.'],
      c: ['key', 'Partitioning splits data so each node owns a subset; replication copies each subset for fault tolerance.'],
      show: ['c', 'p1', 'p2', 'p3', 'note'], o: { note: { t: 'Goal: N nodes → N× data and throughput (if load is even)' } }, f: [['c', 'p1', 'acc2', ''], ['c', 'p2', 'acc2', ''], ['c', 'p3', 'acc2', '']], m: ['3', '?', '?'] },
    { tag: 'PROBLEM', n: 'Skew', h: 'Skew and hot spots',
      p: ['If partitioning is unfair, some partitions get more data or queries than others: **skew**. In the extreme, all load lands on one partition, so nine of ten nodes idle and the system is no faster than one node. A partition with disproportionately high load is a **hot spot**.', 'The simplest fair approach, assigning records to nodes randomly, spreads load perfectly but makes reads impossible: you would have to ask every node where a record is. We need a deterministic mapping from key to partition that still spreads load.'],
      c: ['warn', 'A partitioning scheme is only as scalable as its most loaded partition.'],
      o: { p2: { s: 'bad', p: '80% of traffic' }, note: { t: 'One hot partition = one node does all the work' } }, f: [['c', 'p2', 'bad', 'hot']], m: ['3', '?', '!2.4×'] },
    { tag: 'CONCEPT', n: 'Key range', h: 'Partitioning by key range',
      p: ['Assign each partition a **continuous range of keys**, like the volumes of a paper encyclopedia (A–Ce, Ce–G, …). Knowing the boundaries, you find the right partition for any key directly. Boundaries need not be even; they are chosen to balance the data (volume 1 might hold A–B while another holds T–Z), either by an administrator or automatically (Bigtable, HBase, RethinkDB, MongoDB range sharding).', 'Within each partition keys are kept sorted (SSTables, B-trees), so **range scans** are efficient: “all readings from sensor 42 between 10:00 and 10:05”.'],
      c: ['key', 'Key-range partitioning keeps keys sorted across partitions, so range queries touch few partitions.'],
      o: { p2: { s: '', p: null }, note: { t: 'Find partition by binary search over boundaries · scans stay local' } }, f: [['c', 'p1', 'acc2', 'A–F'], ['c', 'p2', 'acc2', 'G–O']], m: ['3', '+efficient', '1.1×'] },
    { tag: 'PROBLEM', n: 'Range hot spot', h: 'Problem: sequential keys create hot spots',
      p: ['Partition sensor data by **timestamp**: all of today’s writes go to the partition holding today’s range, while the others sit idle. Any monotonically increasing key (timestamps, auto-increment ids, “created_at”) concentrates writes on the last partition.', 'Fix: prefix the key with something that spreads writes, such as the sensor id: `(sensor_id, timestamp)`. Writes spread across sensors; a range scan for one sensor’s time window is still efficient. Querying all sensors for a time range now requires one query per sensor (or per partition).'],
      c: ['warn', 'Monotonic keys (timestamps, auto-increments) under range partitioning send all writes to one partition.'],
      add: ['keys'], o: { p3: { s: 'bad', p: 'all of today’s writes' }, keys: { hl: [0, 1, 2] }, note: { t: 'key = timestamp → writes hit the last range only' } }, f: [['c', 'p3', 'bad', 'all writes']], m: ['3', 'efficient', '!3×'] },
    { tag: 'CONCEPT', n: 'Hash', h: 'Partitioning by hash of key',
      p: ['Apply a good **hash function** to the key and assign each partition a range of **hash values**. A good hash makes skewed keys uniformly distributed: two similar timestamps get completely different hashes. Cassandra and MongoDB use MD5-like hashes, Voldemort uses Fowler–Noll–Vo. Language built-in hashes (Java’s `hashCode`, Ruby’s `Object#hash`) are unsuitable because the same key can hash differently in different processes.', 'The cost: adjacent keys are scattered, so **range queries** must be sent to all partitions (MongoDB hash sharding) or are not supported on the primary key (Riak, Couchbase, Voldemort).'],
      c: ['key', 'Hash partitioning spreads load evenly but destroys key order: range queries hit every partition.'],
      o: { p3: { s: '', p: null }, keys: { c: ['h(10:00) → P2', 'h(10:01) → P1', 'h(10:02) → P3', 'h(sensor-7) → P2'], hl: [] }, note: { t: 'Uniform spread · range scan → scatter to all partitions' } }, f: [['c', 'p1', 'acc2', ''], ['c', 'p2', 'acc2', ''], ['c', 'p3', 'acc2', '']], m: ['3', '!scatter', '+1.05×'] },
    { tag: 'CONCEPT', n: 'Compound keys', h: 'Compound keys: hash the first part, sort by the rest',
      p: ['Cassandra’s compromise: a **compound primary key**. Only the first part (the partition key) is hashed to choose the partition; the remaining columns (clustering columns) sort the data within the partition, like an SSTable. A query that fixes the partition key can range-scan the other columns efficiently.', 'Example: key `(user_id, update_timestamp)` stores each user’s updates sorted by time on one partition: “latest updates by user 42” is a single-partition range scan, and different users spread across the cluster.'],
      c: ['tip', 'Hash on the entity, sort by time within it: one-to-many relationships become efficient range scans.'],
      o: { keys: { c: ['(user 42, 10:00)', '(user 42, 10:01)', '(user 42, 10:02)', '(user 7, …)'], hl: [0, 1, 2] }, note: { t: 'PRIMARY KEY ((user_id), ts) → one partition, sorted by ts' } } },
    { tag: 'THEORY', n: 'Trade-offs', h: 'Theory: comparing the strategies',
      p: ['Key-range partitioning: efficient range queries and locality, but risk of hot spots with sequential keys and the need to rebalance boundaries as data grows. Hash partitioning: even distribution, no range queries on the hashed key. Compound keys combine them per entity. Some systems also support **directory-based** (lookup-table) partitioning, where a service maps each key or tenant to a partition explicitly: maximum flexibility (move any tenant anywhere) at the cost of a directory service in the request path.', 'Whatever the strategy, partitioning applies to the **primary key**; secondary indexes need extra machinery (lesson 3).'],
      c: ['key', 'Range: order and locality, hot-spot risk. Hash: balance, no order. Directory: flexibility, extra lookup.'],
      table: [['Strategy', 'Range queries', 'Balance', 'Example'], ['Key range', 'Efficient', 'Risk of hot spots', 'HBase, Bigtable, MongoDB range'], ['Hash', 'Scatter to all', 'Good', 'Cassandra, DynamoDB, MongoDB hashed'], ['Compound (hash + sort)', 'Within one partition key', 'Good', 'Cassandra, DynamoDB'], ['Directory', 'Depends', 'Manual control', 'Vitess, Citus (tenant → shard)']],
      o: { note: { t: 'Partition by what you query by; sort by what you scan by' } } },
    { tag: 'CONCEPT', n: 'With replication', h: 'Partitioning plus replication',
      p: ['Partitioning is usually combined with replication: each partition’s data is copied to several nodes. A node stores several partitions, and may be the **leader** for some and a **follower** for others (with leader-based replication). The replication schemes from Module 06 apply independently to each partition.', 'Spread a partition’s replicas across racks and zones so a single failure does not take out all copies.'],
      c: ['tip', 'Each node leads some partitions and follows others; place replicas across failure domains.'],
      o: { p1: { sub: 'leader P1 · follower P3' }, p2: { sub: 'leader P2 · follower P1' }, p3: { sub: 'leader P3 · follower P2' }, keys: { c: ['P1 → node1 (L), node2 (F)', 'P2 → node2 (L), node3 (F)', 'P3 → node3 (L), node1 (F)'] }, note: { t: '3 nodes, 3 partitions, replication factor 2' } } },
    { tag: 'CASE', n: 'Twitter-style ids', h: 'Case: choosing a shard key for a messaging app',
      p: ['Messages are read per conversation, newest first, and written at high rate. Shard key candidates: `message_id` (hash) spreads writes but scatters a conversation across all shards; `timestamp` (range) creates a hot write partition; `conversation_id` (hash) keeps a conversation together, with `message_id` (time-ordered) as the sort key. The last is the usual choice.', 'Very large conversations (a 500,000-member channel) still create hot partitions; they are bucketed by time (lesson 4 covers celebrities and hot keys).'],
      c: ['tip', 'Choose the shard key from the dominant query; check what happens for the largest entity.'],
      o: { note: { t: 'PRIMARY KEY ((conversation_id, month), message_id DESC)' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: partitioning strategies',
      table: [['Concept', 'Takeaway'], ['Partitioning', 'Split data so each node owns a subset'], ['Skew / hot spots', 'Unfair load limits scalability'], ['Key range', 'Sorted, scans efficient, sequential-key hot spots'], ['Hash', 'Even spread, scans scatter'], ['Compound keys', 'Hash entity, sort within it'], ['+ Replication', 'Each partition replicated across failure domains']],
      c: ['key', 'Pick the partition key from the access pattern, avoid monotonic keys under range partitioning, and replicate each partition.'],
      o: { note: { t: 'Next: consistent hashing.' } } },
  ],
  code: { title: 'PYTHON · RANGE VS HASH PARTITIONING', src: `import bisect, hashlib

BOUNDARIES = ["g", "p"]                 # range partitioning: [..g), [g..p), [p..]
def range_partition(key: str) -> int:
    return bisect.bisect_right(BOUNDARIES, key.lower())

N = 8                                   # hash partitioning (stable hash, not Python's hash())
def hash_partition(key: str) -> int:
    h = int.from_bytes(hashlib.md5(key.encode()).digest()[:8], "big")
    return h % N

for k in ["2026-12-02T10:00", "2026-12-02T10:01", "2026-12-02T10:02"]:
    print(k, "range ->", range_partition(k), " hash ->", hash_partition(k))
# range: all three land in the same partition (hot spot)
# hash:  scattered across partitions (balanced, but no range scans)` },
  quiz: [
    ['Why do timestamps make bad range-partition keys for writes?', ['They are too long', 'All current writes land in the partition holding the latest range', 'They cannot be hashed', 'They are not unique'], 1, 'Hot spot.'],
    ['What does hash partitioning give up?', ['Even distribution', 'Efficient range queries on the key', 'Replication', 'Durability'], 1, 'Order destroyed.'],
    ['In Cassandra’s compound key (user_id, ts), what is hashed?', ['Both', 'Only user_id (the partition key)', 'Only ts', 'Neither'], 1, 'ts sorts within the partition.'],
  ],
},

'consistent-hashing': {
  min: 16, ref: 'SDI1 ch.5 (Design Consistent Hashing) · DDIA ch.6 · Karger et al. (1997)',
  learn: ['Explain the rehashing problem with hash mod N', 'Build a consistent hash ring and find a key’s owner', 'Use virtual nodes to balance load and spread recovery work', 'Compute how many keys move when nodes join or leave', 'Know alternatives: rendezvous hashing, jump hash, bounded loads'],
  met: ['Nodes', 'Keys moved on change', 'Load imbalance'],
  nodes: {
    ring: { k: 'plot', x: 300, y: 260, w: 300, h: 300, l: 'HASH RING (0 … 2³²−1)', ring: [50, 50, 40], pts: [[50, 90, 'S0', 'q'], [90, 50, 'S1', 'q'], [50, 10, 'S2', 'q'], [10, 50, 'S3', 'q'], [78, 78, 'k1', 'hl'], [80, 25, 'k2', 'hl'], [22, 22, 'k3', 'hl'], [20, 75, 'k4', 'hl']] },
    tbl: { k: 'chips', x: 760, y: 150, w: 360, l: 'OWNERSHIP (clockwise)', c: ['k1 → S1', 'k2 → S2', 'k3 → S3', 'k4 → S0'] },
    note: { k: 'text', x: 760, y: 380, w: 360, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'mod N', h: 'The rehashing problem',
      p: ['The obvious way to spread keys over N servers is `server = hash(key) mod N`. It balances well while N is fixed. But when a server is added or removed, N changes and **almost every key maps to a different server**: going from 4 to 5 servers moves about 80% of keys. For a cache cluster, that means a storm of misses; for a database, a massive data migration.', 'We want a scheme where adding or removing a server moves only about **1/N of the keys**.'],
      c: ['warn', 'hash mod N remaps ~(N−1)/N of keys whenever N changes.'],
      show: ['note'], o: { note: { t: '4 → 5 servers with mod N: ~80% of keys move · ideal: ~20%' } }, m: ['4', '!80%', '1.0×'] },
    { tag: 'CONCEPT', n: 'The ring', h: 'The hash ring',
      p: ['Map the hash output space (say 0 to 2³² − 1) onto a **ring** by connecting the ends. Hash each **server** (by name or IP) onto the ring. Hash each **key** onto the ring too. A key belongs to the **first server found going clockwise** from the key’s position.', 'Lookup is a binary search over the sorted server positions: O(log N). Clients, proxies or the servers themselves can all compute the owner independently, without a central directory.'],
      c: ['key', 'Servers and keys hash onto one ring; each key goes to the next server clockwise.'],
      add: ['ring', 'tbl'], o: { note: { t: 'k1 → walk clockwise → first server S1' } }, m: ['4', '?', '?'] },
    { tag: 'CONCEPT', n: 'Add a server', h: 'Adding a server moves few keys',
      p: ['Add server S4 between S0 and S1. Only the keys between S0 and S4 (which used to go to S1) now go to S4. Every other key keeps its owner. On average, adding the N-th server moves **1/N of the keys**, all taken from one neighbour.', 'Removing a server is symmetric: its keys move to the next server clockwise; nothing else changes.'],
      c: ['key', 'Join or leave moves only the keys in one arc: about 1/N of all keys.'],
      o: { ring: { pts: [[50, 90, 'S0', 'q'], [90, 50, 'S1', 'q'], [50, 10, 'S2', 'q'], [10, 50, 'S3', 'q'], [85, 80, 'S4', 'q'], [78, 78, 'k1', 'y'], [80, 25, 'k2', 'hl'], [22, 22, 'k3', 'hl'], [20, 75, 'k4', 'hl']] }, tbl: { c: ['k1 → S4 (moved)', 'k2 → S2', 'k3 → S3', 'k4 → S0'], hl: [0] }, note: { t: 'Only k1 moved (S1 → S4)' } }, m: ['5', '+~20%', '?'] },
    { tag: 'PROBLEM', n: 'Uneven arcs', h: 'Problem: uneven partitions',
      p: ['With few servers placed at random positions, the arcs between them have very different lengths: one server may own 40% of the ring and another 10%. Load is skewed even if keys are uniform. And when a server leaves, its entire arc moves to **one** neighbour, doubling that neighbour’s load while others are unaffected.', 'Heterogeneous hardware adds another problem: a bigger server should own more of the ring.'],
      c: ['warn', 'One position per server gives uneven arcs and dumps a failed server’s whole load on one neighbour.'],
      o: { note: { t: 'S1 owns 40% of the ring, S3 owns 9% · S1 leaves → S2 doubles' } }, m: ['4', '20%', '!1.6×'] },
    { tag: 'SOLUTION', n: 'Virtual nodes', h: 'Virtual nodes',
      p: ['Give each physical server many positions on the ring (**virtual nodes**, vnodes), e.g. 100–256, by hashing `server#0`, `server#1`, … Each server now owns many small arcs scattered around the ring. With more vnodes, the share each server owns concentrates around 1/N: the standard deviation of load falls roughly with 1/√(vnodes). With 100 vnodes per server it is about 10%; with 200, about 5%.', 'Benefits: balanced load; when a server leaves, its many small arcs are spread across **many** servers; heterogeneous servers simply get more or fewer vnodes. Cassandra (num_tokens), Riak, Dynamo and many caches use vnodes.'],
      c: ['key', 'Many vnodes per server: balanced load, recovery work spread across all servers, weights for bigger machines.'],
      o: { ring: { pts: [[50, 90, 'S0', 'q'], [70, 85, 'S1', 'q'], [88, 64, 'S2', 'q'], [90, 40, 'S3', 'q'], [75, 15, 'S0', 'q'], [52, 10, 'S1', 'q'], [28, 14, 'S2', 'q'], [12, 32, 'S3', 'q'], [10, 58, 'S0', 'q'], [25, 84, 'S1', 'q']] }, tbl: { c: ['S0: 25.4%', 'S1: 24.8%', 'S2: 24.6%', 'S3: 25.2%'], hl: [] }, note: { t: '3 vnodes each shown; real systems use 100–256' } }, d: ['+ Many positions per server', '~ Each server owns many small arcs'], m: ['4', '~20%', '+1.05×'] },
    { tag: 'THEORY', n: 'Maths', h: 'Theory: how many keys move, how balanced it is',
      p: ['Adding one server to N existing ones: the new server takes about **K/(N+1)** of K keys, so the fraction moved is 1/(N+1). Removing one of N moves its K/N keys. With mod-N hashing, going from N to N+1 moves about N/(N+1) of the keys, because a key keeps its server only when `h mod N = h mod (N+1)`.',
        'Balance: with v vnodes per server, each server’s share is the sum of v roughly independent arc lengths, so its relative deviation shrinks about like 1/√v. Doubling servers or vnodes reduces imbalance; replication then places each key’s replicas on the next distinct servers clockwise (skipping vnodes of the same server and, ideally, the same rack).'],
      c: ['tip', 'Join: ~1/(N+1) of keys move. mod N: ~N/(N+1) move. Imbalance ∝ 1/√(vnodes).'],
      table: [['Change', 'Consistent hashing', 'hash mod N'], ['4 → 5 servers', '~20% of keys move', '~80% move'], ['10 → 11 servers', '~9%', '~91%'], ['100 → 101 servers', '~1%', '~99%']],
      o: { note: { t: 'Try it in Playground → Consistent hashing' } } },
    { tag: 'CONCEPT', n: 'Replicas on the ring', h: 'Placing replicas on the ring',
      p: ['For replication factor 3, a key’s replicas are the first **3 distinct physical servers** clockwise from the key (its **preference list** in Dynamo). Walking past vnodes that belong to a server already chosen keeps replicas on different machines; rack- or zone-aware placement also skips servers in the same rack or zone.', 'When a server fails, each of its keys still has two replicas, and the next server along the ring becomes the temporary third (hinted handoff, Module 06).'],
      c: ['tip', 'Replicas = next distinct physical servers clockwise, skipping same rack/zone where possible.'],
      o: { tbl: { c: ['k1 → S1, S2, S3', 'k2 → S2, S3, S0', 'k3 → S3, S0, S1'], hl: [] }, note: { t: 'Preference list = first 3 distinct servers clockwise' } } },
    { tag: 'CONCEPT', n: 'Alternatives', h: 'Alternatives: rendezvous, jump hash, bounded loads',
      p: ['**Rendezvous (highest random weight) hashing**: for each key, compute a score `hash(key, server)` for every server and pick the highest. Each key moves only when its winning server changes; no ring or vnodes needed, but lookups cost O(N). **Jump consistent hash** (Google): a tiny, fast algorithm mapping a key to one of N numbered buckets with minimal movement, but buckets can only be added or removed at the end. **Consistent hashing with bounded loads** caps each server at, say, 1.25× the average; keys overflow to the next server, which protects against hot keys (used in Google Cloud load balancers and HAProxy).', 'Many systems avoid hashing entirely for data placement and instead use **fixed partitions** assigned to nodes (next lesson).'],
      c: ['key', 'Rendezvous: simple, O(N) lookup. Jump hash: fastest, numbered buckets. Bounded loads: caps hot servers.'],
      table: [['Scheme', 'Lookup', 'Movement', 'Notes'], ['Ring + vnodes', 'O(log N)', '~1/N', 'Most common'], ['Rendezvous', 'O(N)', '~1/N', 'No ring; easy weights'], ['Jump hash', 'O(log N), no memory', '~1/N', 'Only append/remove last bucket'], ['Bounded loads', 'O(log N)', 'Slightly more', 'Caps hot servers']],
      o: { note: { t: 'score(k, s) = hash(k ‖ s) → pick max (rendezvous)' } } },
    { tag: 'CASE', n: 'Where used', h: 'Case: consistent hashing in practice',
      p: ['Amazon Dynamo and Cassandra (data partitioning and replica placement), Riak, Discord (routing to chat servers), Akamai (the original 1997 paper was for web caching), memcached client libraries (ketama), Envoy and NGINX (`hash … consistent` for sticky routing to caches), and Maglev-style load balancers (a consistent-hash variant that spreads connections evenly with minimal disruption).', 'In interviews, consistent hashing is the default answer to “how do you spread keys over servers that come and go”, followed immediately by vnodes and hot-key handling.'],
      c: ['tip', 'Ring + vnodes + replicas clockwise + a plan for hot keys: the standard interview answer.'],
      o: { note: { t: 'Dynamo · Cassandra · memcached ketama · Discord · Maglev · NGINX hash consistent' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: consistent hashing',
      table: [['Concept', 'Takeaway'], ['mod N', 'Moves almost all keys on resize'], ['Ring', 'Key → next server clockwise'], ['Join/leave', 'Moves ~1/N of keys'], ['Virtual nodes', 'Balance, spread recovery, weights'], ['Replicas', 'Next distinct servers clockwise'], ['Alternatives', 'Rendezvous, jump hash, bounded loads']],
      c: ['key', 'Consistent hashing makes membership changes cheap; vnodes make it balanced.'],
      o: { note: { t: 'Next: secondary indexes across partitions.' } } },
  ],
  code: { title: 'PYTHON · RING WITH VIRTUAL NODES', src: `import bisect, hashlib

def h(s: str) -> int:
    return int.from_bytes(hashlib.md5(s.encode()).digest()[:4], "big")

class Ring:
    def __init__(self, vnodes=100):
        self.vnodes, self.points, self.owner = vnodes, [], {}
    def add(self, server):
        for i in range(self.vnodes):
            p = h(f"{server}#{i}"); bisect.insort(self.points, p); self.owner[p] = server
    def remove(self, server):
        for i in range(self.vnodes):
            p = h(f"{server}#{i}"); self.points.remove(p); del self.owner[p]
    def lookup(self, key, replicas=1):
        i, found = bisect.bisect(self.points, h(key)), []
        while len(found) < replicas:                  # walk clockwise, distinct servers
            s = self.owner[self.points[i % len(self.points)]]
            if s not in found: found.append(s)
            i += 1
        return found

r = Ring(); [r.add(f"s{i}") for i in range(4)]
before = {k: r.lookup(k)[0] for k in map(str, range(10_000))}
r.add("s4")
moved = sum(before[k] != r.lookup(k)[0] for k in before)
print(f"moved {moved / 100:.1f}% of keys")            # ~20%` },
  quiz: [
    ['Going from 9 to 10 servers with hash mod N moves about what share of keys?', ['10%', '50%', '90%', '1%'], 2, 'N/(N+1).'],
    ['What do virtual nodes improve?', ['Encryption', 'Load balance and spreading recovery work across many servers', 'Latency of hashing', 'Range queries'], 1, 'Many small arcs.'],
    ['How are replicas chosen on a ring?', ['Randomly', 'The next distinct physical servers clockwise from the key', 'The previous server', 'All servers'], 1, 'Preference list.'],
  ],
},

'partitioned-indexes': {
  min: 15, ref: 'DDIA ch.6 (Partitioning and Secondary Indexes)',
  learn: ['Explain why secondary indexes complicate partitioning', 'Build document-partitioned (local) secondary indexes and query them with scatter/gather', 'Build term-partitioned (global) secondary indexes', 'Compare read and write costs and consistency', 'Map the options to Elasticsearch, Cassandra, DynamoDB and MongoDB'],
  met: ['Index type', 'Partitions per query', 'Write cost'],
  nodes: {
    q: { k: 'user', x: 90, y: 260, n: 1, l: 'Query: color = red' },
    p0: { k: 'db', x: 420, y: 120, l: 'Partition 0', i: 'db', sub: 'cars 0–499', w: 190, t2: 'nosql' },
    p1: { k: 'db', x: 420, y: 400, l: 'Partition 1', i: 'db', sub: 'cars 500–999', w: 190, t2: 'nosql' },
    i0: { k: 'chips', x: 760, y: 120, w: 340, l: 'LOCAL INDEX P0', c: ['red → 191, 306', 'silver → 214', 'black → 21'] },
    i1: { k: 'chips', x: 760, y: 400, w: 340, l: 'LOCAL INDEX P1', c: ['red → 768', 'silver → 515', 'yellow → 893'] },
    note: { k: 'text', x: 420, y: 260, w: 260, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'The problem', h: 'Secondary indexes do not follow the partition key',
      p: ['A used-car site partitions listings by **document id** (car id). Users search by **colour** and **make**: secondary attributes. A secondary index lets you find records by a value other than the key, but the values for “red” are spread across all partitions, because partitioning was done by id, not colour.', 'Secondary indexes are the bread and butter of relational databases and the reason search servers exist, but they do not map neatly onto partitions. There are two main approaches.'],
      c: ['key', 'Partitioning follows the primary key; secondary attributes are scattered across partitions.'],
      show: ['q', 'p0', 'p1', 'note'], o: { note: { t: 'Red cars: 191, 306 in P0 and 768 in P1' } }, m: ['—', '?', '?'] },
    { tag: 'CONCEPT', n: 'Local index', h: 'Document-partitioned (local) indexes',
      p: ['Each partition maintains its own secondary index covering **only its own documents**: a **local index**. A write touches only the partition holding the document: add car 768 (red) → update P1’s data and P1’s index. Writes are simple and the index is updated in the same place as the data, often atomically.', 'Reads by secondary attribute, however, must be sent to **all partitions** and the results combined: **scatter/gather**.'],
      c: ['key', 'Local index: each partition indexes its own documents. Writes stay local; reads scatter to all partitions.'],
      add: ['i0', 'i1'], o: { i0: { hl: [0] }, i1: { hl: [0] }, note: { t: 'Write car 768 → P1 data + P1 index only' } }, f: [['q', 'p0', 'acc2', 'color=red?'], ['q', 'p1', 'acc2', 'color=red?']], m: ['local', '!all', '+1'] },
    { tag: 'PROBLEM', n: 'Scatter/gather', h: 'Problem: scatter/gather amplifies tail latency',
      p: ['Every secondary-index query fans out to every partition and waits for the slowest. With dozens of partitions, the query is only as fast as the slowest partition, and tail latency amplification (Module 01) applies. Query capacity does not increase with more partitions: every partition does work for every query.', 'Despite this, local indexes are widely used: MongoDB, Riak, Cassandra (local secondary indexes), Elasticsearch and SolrCloud, VoltDB. Systems recommend structuring partitioning so that common queries hit a single partition.'],
      c: ['warn', 'Scatter/gather: every partition works on every query, and the slowest one sets the latency.'],
      o: { p1: { s: 'hot', p: 'slow (p99)' }, note: { t: '40 partitions → every query waits for the slowest of 40' } }, f: [['q', 'p0', 'acc2', ''], ['q', 'p1', 'bad', 'slow']], m: ['local', '!all (40)', '1'] },
    { tag: 'CONCEPT', n: 'Global index', h: 'Term-partitioned (global) indexes',
      p: ['Instead, build a **global index** covering all partitions, and partition the **index itself**, differently from the data, by the indexed term: colours a–r in index partition 0, s–z in index partition 1. A query for red goes to **one** index partition, which lists all red cars across the whole dataset.', 'The term can be partitioned by range (efficient range scans over the indexed value, e.g. price ranges) or by hash (even load).'],
      c: ['key', 'Global index: partitioned by the indexed term. Reads hit one index partition.'],
      o: { i0: { l: 'GLOBAL INDEX PART a–r', c: ['red → 191, 306, 768', 'black → 21'], hl: [0] }, i1: { l: 'GLOBAL INDEX PART s–z', c: ['silver → 214, 515', 'yellow → 893'], hl: [] }, note: { t: 'color=red → index part a–r only' } }, f: [['q', 'p0', 'acc2', 'one index partition']], m: ['global', '+1', '!several'] },
    { tag: 'PROBLEM', n: 'Write cost', h: 'Problem: writes touch several partitions',
      p: ['With a global index, a single document write may affect several index partitions: car 768 changes colour from red to blue and make from Ford to Honda → update its data partition, the old and new colour index partitions and the make index partition. Making that atomic requires a **distributed transaction** (Module 09), which most systems avoid.', 'In practice global index updates are **asynchronous**: a read just after a write may not find the document in the index yet. DynamoDB’s global secondary indexes, for example, are updated within a fraction of a second normally, but can lag during infrastructure faults.'],
      c: ['warn', 'Global indexes make writes touch several partitions and are usually updated asynchronously (eventually consistent).'],
      o: { note: { t: 'Recolour car 768: data P1 + index(red) + index(blue) + index(make)' } }, m: ['global', '1', '!3–4, async'] },
    { tag: 'THEORY', n: 'Comparison', h: 'Theory: local vs global indexes',
      p: ['The choice mirrors the classic trade-off of where to pay: **local** indexes pay at **read** time (scatter/gather), **global** indexes pay at **write** time (multi-partition updates) and with weaker consistency. Read-heavy secondary queries favour global; write-heavy data with rare secondary queries favours local.', 'A third option is to avoid secondary indexes in the database entirely and send secondary queries to a **separate search system** (Elasticsearch, OpenSearch) fed by change data capture, which is a global, asynchronously updated, term-partitioned index in all but name.'],
      c: ['key', 'Local: cheap writes, expensive reads. Global: cheap reads, expensive (async) writes.'],
      table: [['', 'Local (document-partitioned)', 'Global (term-partitioned)'], ['Write touches', 'One partition', 'Several partitions'], ['Read touches', 'All partitions', 'One index partition'], ['Consistency', 'Usually synchronous with data', 'Usually asynchronous'], ['Examples', 'MongoDB, Elasticsearch, Cassandra SI', 'DynamoDB GSI, Riak search, Oracle global indexes']],
      o: { note: { t: 'Choose by read/write ratio of the secondary query' } } },
    { tag: 'CASE', n: 'Elasticsearch', h: 'Case: Elasticsearch is local indexing',
      p: ['An Elasticsearch index is split into shards by document id, and each shard is a Lucene index over its own documents: document-partitioned. Every search scatters to one copy of every shard and gathers the top results. That is why shard count matters so much for search latency (Module 05) and why **routing** (e.g. by tenant id) is used to target a subset of shards when queries are naturally scoped.', 'Custom routing turns many queries into single-shard queries, at the risk of uneven shard sizes.'],
      c: ['tip', 'Scope queries with routing keys so local-index scatter/gather hits one shard.'],
      o: { note: { t: 'routing = tenant_id → a tenant’s documents and queries on one shard' } } },
    { tag: 'CASE', n: 'DynamoDB', h: 'Case: DynamoDB LSIs and GSIs',
      p: ['DynamoDB offers both. A **local secondary index (LSI)** shares the table’s partition key and adds an alternative sort key: queries still target one partition (local index), it is strongly consistent, but it must be defined at table creation and limits item-collection size. A **global secondary index (GSI)** has its own partition and sort keys, is maintained asynchronously (eventually consistent reads only), consumes its own write capacity, and can throttle the base table if under-provisioned.', 'Rule of thumb: LSI for alternative sort orders within a partition, GSI for different access patterns across the table.'],
      c: ['tip', 'DynamoDB: LSI = same partition key, new sort; GSI = new partition key, async, own capacity.'],
      o: { note: { t: 'GSI on (status, created_at) for admin queries · LSI on (user_id, total)' } } },
    { tag: 'TRADE-OFF', n: 'Design guidance', h: 'Designing around secondary access',
      p: ['First, see whether the access pattern can become a **primary-key** pattern on a second table you maintain (denormalised copy partitioned by the secondary attribute), via CDC. Second, if the query is rare or analytical, send it to a search index or warehouse. Third, if a database index is needed, choose local for write-heavy data and scoped queries, global for read-heavy cross-partition lookups, and expect eventual consistency with global.', 'Always estimate the fan-out: number of partitions × query rate is the real load of a local-index query.'],
      c: ['key', 'Prefer key-based access via derived tables; use search systems for rich queries; budget for fan-out.'],
      o: { note: { t: 'Load of a local-index query = query rate × partitions' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: secondary indexes and partitions',
      table: [['Approach', 'Read', 'Write', 'Consistency'], ['Local index', 'Scatter/gather all', 'One partition', 'Synchronous'], ['Global index', 'One index partition', 'Several partitions', 'Usually async'], ['Derived table (CDC)', 'One partition', 'Async pipeline', 'Eventual'], ['Search system', 'Shards (local)', 'Async', 'Near-real-time']],
      c: ['key', 'Secondary indexes force a choice: pay on reads (local) or on writes and consistency (global).'],
      o: { note: { t: 'Next: rebalancing partitions and handling hot spots.' } } },
  ],
  code: { title: 'CQL / DYNAMODB · LOCAL VS GLOBAL', src: `-- Cassandra local secondary index (scatter/gather unless partition key is given)
CREATE INDEX cars_by_color ON cars (color);
SELECT * FROM cars WHERE color = 'red';                    -- hits every node
SELECT * FROM cars WHERE dealer_id = 7 AND color = 'red';  -- single partition

-- Cassandra: a manually maintained "global" table partitioned by the attribute
CREATE TABLE cars_by_color_v2 (color text, car_id bigint, make text, PRIMARY KEY ((color), car_id));

# DynamoDB GSI (eventually consistent, own capacity)
# aws dynamodb update-table --table-name Cars --attribute-definitions AttributeName=color,AttributeType=S \\
#   --global-secondary-index-updates '[{"Create":{"IndexName":"color-index",
#     "KeySchema":[{"AttributeName":"color","KeyType":"HASH"}],"Projection":{"ProjectionType":"KEYS_ONLY"}}}]'` },
  quiz: [
    ['A query by a secondary attribute on a local index must…', ['Hit one partition', 'Scatter to all partitions and gather results', 'Use a global transaction', 'Fail'], 1, 'Scatter/gather.'],
    ['Global secondary indexes are usually updated…', ['Synchronously and atomically', 'Asynchronously (eventually consistent)', 'Never', 'Nightly'], 1, 'Multi-partition writes.'],
    ['Elasticsearch shards are…', ['Term-partitioned global indexes', 'Document-partitioned local indexes', 'Unpartitioned', 'Hash rings'], 1, 'Each shard indexes its own docs.'],
  ],
},

'rebalancing-hotspots': {
  min: 17, ref: 'DDIA ch.6 (Rebalancing Partitions) · SDI1 ch.5–6',
  learn: ['State the goals of rebalancing', 'Explain why hash mod N is wrong for rebalancing', 'Compare fixed partitions, dynamic splitting and per-node partitions', 'Decide between automatic and manual rebalancing', 'Handle hot keys and celebrity problems'],
  met: ['Partitions', 'Data moved', 'Hottest node'],
  nodes: {
    n0: { x: 200, y: 140, l: 'Node 0', i: 'server', sub: 'p0 p3 p6 p9', w: 190, v: 60 },
    n1: { x: 500, y: 140, l: 'Node 1', i: 'server', sub: 'p1 p4 p7 p10', w: 190, v: 60 },
    n2: { x: 800, y: 140, l: 'Node 2', i: 'server', sub: 'p2 p5 p8 p11', w: 190, v: 60 },
    n3: { x: 500, y: 330, l: 'Node 3 (new)', i: 'server', sub: 'empty', w: 190, v: 0 },
    hot: { k: 'chips', x: 500, y: 460, w: 520, l: 'HOT KEY', c: ['celebrity#1 → 2M reads/s', 'split: celebrity#1#0 … #31'] },
    note: { k: 'text', x: 860, y: 330, w: 220, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Why rebalance', h: 'Things change: rebalancing',
      p: ['Over time, query load grows (add CPUs), data grows (add disks and RAM), and machines fail (others take over). All of these require moving data and requests from one node to another: **rebalancing**.', 'Requirements: afterwards, load should be shared fairly; the database must keep accepting reads and writes during rebalancing; and no more data than necessary should move, to minimise network and disk I/O.'],
      c: ['key', 'Rebalancing goals: fair load afterwards, no downtime during, minimal data movement.'],
      show: ['n0', 'n1', 'n2', 'note'], o: { note: { t: '3 nodes, 12 partitions, load growing 40% per year' } }, m: ['12', '—', '60%'] },
    { tag: 'PROBLEM', n: 'mod N', h: 'How not to do it: hash mod N',
      p: ['Assigning keys to nodes with `hash(key) mod N` means that adding one node changes the node for almost every key (Module 07 lesson 2). Rebalancing would move nearly the entire dataset, which is prohibitively expensive.', 'The fix is to decouple **keys → partitions** (stable) from **partitions → nodes** (changes during rebalancing).'],
      c: ['warn', 'Never map keys directly to node count; map keys to partitions, partitions to nodes.'],
      o: { note: { t: 'mod N: 3 → 4 nodes moves ~75% of all data' } }, m: ['—', '!~75%', '—'] },
    { tag: 'SOLUTION', n: 'Fixed partitions', h: 'Fixed number of partitions',
      p: ['Create **many more partitions than nodes**, e.g. 1,000 partitions on a 10-node cluster, about 100 per node. Keys map to partitions with a fixed function (hash of key mod 1,000), which never changes. When a node is added, it **steals** a few whole partitions from every existing node until partitions are fairly distributed; when a node leaves, its partitions are spread across the others. Only partition-to-node assignments change, and whole partitions move.', 'Used by Riak, Elasticsearch (number of primary shards fixed at index creation), Couchbase and Voldemort. The partition count caps the cluster size and must be chosen up front: too small and partitions become huge; too large and per-partition overhead dominates.'],
      c: ['key', 'Many fixed partitions; rebalancing moves whole partitions between nodes. Choose the count for future scale.'],
      add: ['n3'], o: { n3: { s: 'good', sub: 'p0 p1 p2', v: 45 }, n0: { sub: 'p3 p6 p9', v: 45 }, n1: { sub: 'p4 p7 p10', v: 45 }, n2: { sub: 'p5 p8 p11', v: 45 }, note: { t: 'Node 3 steals one partition from each node · 25% of data moves' } }, f: [['n0', 'n3', 'acc2', 'p0'], ['n1', 'n3', 'acc2', 'p1'], ['n2', 'n3', 'acc2', 'p2']], m: ['12', '+25%', '+45%'] },
    { tag: 'CONCEPT', n: 'Dynamic splitting', h: 'Dynamic partitioning',
      p: ['With key-range partitioning, fixed boundaries are inconvenient: wrong guesses leave all data in a few partitions. Databases like HBase, RethinkDB and MongoDB (range sharding) instead **split** a partition when it exceeds a configured size (HBase default 10 GB) into two halves, and **merge** partitions that shrink. Split halves can then move to other nodes.', 'The number of partitions adapts to the data volume. An empty database starts with one partition, so all writes hit one node until the first split; **pre-splitting** with initial boundaries avoids that.'],
      c: ['tip', 'Dynamic partitioning splits at a size threshold; pre-split new tables to avoid a single hot initial partition.'],
      o: { note: { t: 'Partition > 10 GB → split at the median key → move one half' } } },
    { tag: 'CONCEPT', n: 'Per node', h: 'Partitioning proportionally to nodes',
      p: ['A third approach (Cassandra with vnodes): a **fixed number of partitions per node**, e.g. 256 tokens per node. The size of each partition grows with the data while the node count stays the same; adding a node creates new partitions by **randomly splitting** existing ones and taking half of each, so the partition count grows with the cluster.', 'Random splits can be unfair, but averaged over many partitions per node they balance well; newer Cassandra versions choose token positions to balance load more deliberately.'],
      c: ['tip', 'Partitions ∝ nodes: a new node splits some existing partitions and takes halves.'],
      table: [['Approach', 'Partitions', 'Who uses it'], ['Fixed count', 'Chosen up front, constant', 'Riak, Elasticsearch, Couchbase'], ['Dynamic splitting', 'Grows with data', 'HBase, MongoDB range, RethinkDB'], ['Per node', 'Grows with nodes', 'Cassandra vnodes, Ketama']],
      o: { note: { t: 'Cassandra: num_tokens per node; new node splits random token ranges' } } },
    { tag: 'TRADE-OFF', n: 'Automatic?', h: 'Automatic or manual rebalancing?',
      p: ['Fully automatic rebalancing is convenient, but rebalancing is expensive: it moves large amounts of data over the network and can overload nodes. Combined with **automatic failure detection**, it is dangerous: a node overloaded and slow to respond is declared dead, the cluster rebalances away from it, which overloads other nodes and the network further: a cascading failure.', 'Many systems therefore generate a rebalancing **plan** automatically but require an operator to commit it (Couchbase, Riak), and throttle data movement.'],
      c: ['warn', 'Automatic failure detection + automatic rebalancing can turn one slow node into a cluster-wide meltdown. Keep a human in the loop.'],
      o: { note: { t: 'Slow node → declared dead → rebalance → more load → more “dead” nodes' } } },
    { tag: 'PROBLEM', n: 'Hot keys', h: 'Problem: one key is hot',
      p: ['Even perfect partitioning fails when a single key is extremely hot. A celebrity with 100 million followers posts something: millions of reads and writes hit one key, one partition, one node. Hashing cannot help: identical keys hash identically. Reads can be solved with caching and replicas; **writes** to one key cannot be spread by the database automatically.', 'Typical victims: celebrity posts and counters, viral items, a global “top” leaderboard key, a tenant much bigger than others.'],
      c: ['warn', 'Partitioning spreads keys, not load on a single key. Hot keys need application-level help.'],
      add: ['hot'], o: { n1: { s: 'bad', v: 100, p: 'hot key here' }, hot: { hl: [0] }, note: { t: '2M requests/s for one key → one node' } }, m: ['12', '25%', '!100%'] },
    { tag: 'SOLUTION', n: 'Key splitting', h: 'Fix: split hot keys',
      p: ['Add a random suffix to a hot key: write to `celebrity#1#0 … #31` (two-digit random suffix spreads writes over 32 keys and thus many partitions). Reads must then fetch all 32 keys and combine them, so do this only for the few keys known to be hot, and keep a list of which keys are split. Counters become **sharded counters** summed on read; feeds use fan-out-on-read for celebrities (Module 15).', 'For read-hot keys: cache in the application tier (L1), replicate the key to several cache nodes, or serve from a CDN.'],
      c: ['key', 'Split hot write keys into N sub-keys (sum or merge on read); cache and replicate hot read keys.'],
      o: { n1: { s: '', v: 60, p: null }, hot: { hl: [1] }, note: { t: '32 sub-keys → 32 partitions share the load · reads merge 32' } }, d: ['+ Hot keys split into sub-keys', '+ Registry of split keys'], m: ['12', '25%', '+60%'] },
    { tag: 'CASE', n: 'Multi-tenant', h: 'Case: a giant tenant in a SaaS database',
      p: ['A SaaS app shards by `tenant_id`. One customer grows to 30% of all data and traffic and overwhelms its shard. Options: move that tenant to a dedicated shard or cluster (directory-based mapping makes this a config change); sub-partition the tenant by a second key (tenant_id, user_id); rate-limit per tenant to protect others (noisy-neighbour isolation).', 'Systems like Citus, Vitess and Spanner support tenant isolation and directory-style placement precisely because hash placement alone cannot handle extreme size differences.'],
      c: ['tip', 'Directory-based placement lets you isolate whale tenants without resharding everyone.'],
      o: { note: { t: 'tenant 42 → dedicated shard · others hashed across the pool' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: rebalancing and hot spots',
      table: [['Concept', 'Takeaway'], ['Never mod N', 'Map keys → partitions → nodes'], ['Fixed partitions', 'Many partitions, move whole ones'], ['Dynamic', 'Split/merge by size; pre-split'], ['Per node', 'Partitions grow with nodes'], ['Automation', 'Plan automatically, commit with a human, throttle'], ['Hot keys', 'Split sub-keys, cache, isolate whales']],
      c: ['key', 'Rebalance by moving whole partitions, carefully; handle hot keys in the application.'],
      o: { note: { t: 'Next: how requests find the right partition.' } } },
  ],
  code: { title: 'PYTHON · SHARDED COUNTER FOR A HOT KEY', src: `import random

SHARDS = 32
HOT = {"post:celebrity:1"}                     # registry of keys known to be hot

def incr(kv, key, n=1):
    if key in HOT:
        kv.incr(f"{key}#{random.randrange(SHARDS)}", n)   # writes spread over 32 keys
    else:
        kv.incr(key, n)

def get(kv, key):
    if key in HOT:
        return sum(kv.mget([f"{key}#{i}" for i in range(SHARDS)]))   # read merges shards
    return kv.get(key)

# Fixed partitions: key -> partition never changes; partition -> node is a table
PARTITIONS = 1024
def partition_of(key): return stable_hash(key) % PARTITIONS
assignment = {p: f"node{p % 8}" for p in range(PARTITIONS)}       # rebalancing edits this map only` },
  quiz: [
    ['Why is hash mod N bad for rebalancing?', ['It is slow', 'Adding a node moves almost every key', 'It cannot hash strings', 'It needs a leader'], 1, 'Massive movement.'],
    ['With a fixed number of partitions, adding a node…', ['Changes the key → partition function', 'Moves whole partitions from existing nodes to the new one', 'Requires downtime', 'Splits every partition'], 1, 'Steal partitions.'],
    ['How do you spread writes to one extremely hot key?', ['More replicas', 'Split it into sub-keys with a suffix and combine on read', 'Bigger node', 'Hash it twice'], 1, 'Application-level split.'],
  ],
},

'request-routing': {
  min: 15, ref: 'DDIA ch.6 (Request Routing) · Hunt et al. “ZooKeeper” (2010)',
  learn: ['Explain the service discovery problem for partitions', 'Compare routing via any node, a routing tier, or partition-aware clients', 'Use a coordination service (ZooKeeper, etcd) to track assignments', 'Know gossip-based membership', 'Understand parallel query execution in MPP databases'],
  met: ['Routing approach', 'Extra hops', 'Staleness risk'],
  nodes: {
    c: { k: 'user', x: 90, y: 260, n: 2, l: 'Clients' },
    rt: { x: 340, y: 260, l: 'Routing tier', i: 'route', sub: 'partition-aware proxy', w: 190, t2: 'gateway' },
    n0: { x: 660, y: 120, l: 'Node 0', i: 'server', sub: 'p0 p3', w: 160, t2: 'kv' },
    n1: { x: 660, y: 260, l: 'Node 1', i: 'server', sub: 'p1 p4', w: 160, t2: 'kv' },
    n2: { x: 660, y: 400, l: 'Node 2', i: 'server', sub: 'p2 p5', w: 160, t2: 'kv' },
    zk: { x: 895, y: 260, l: 'ZooKeeper / etcd', i: 'key', sub: 'partition → node map', w: 190, t2: 'coord' },
    note: { k: 'text', x: 340, y: 450, w: 380, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Who has key k?', h: 'Which node holds key “foo”?',
      p: ['Data is spread over nodes, and partitions move during rebalancing. When a client wants to read or write key “foo”, which IP address and port should it connect to? This is an instance of **service discovery**, a problem not limited to databases.', 'Three broad approaches: ask any node, use a routing tier, or make clients partition-aware. In all of them, someone must know the current partition-to-node assignment and learn about changes.'],
      c: ['key', 'Routing needs an up-to-date map from partition to node, and a way to learn when it changes.'],
      show: ['c', 'n0', 'n1', 'n2', 'note'], o: { note: { t: 'get("foo") → which node? The answer changes during rebalancing' } }, m: ['?', '?', '?'] },
    { tag: 'CONCEPT', n: 'Any node', h: 'Approach 1: contact any node',
      p: ['Clients connect to any node (for example via a round-robin load balancer). If that node owns the partition, it answers; otherwise it **forwards** the request to the right node and relays the reply. Cassandra and Riak work this way: any node can act as coordinator.', 'Simple for clients; costs an extra hop for most requests, and every node must know the partition map.'],
      c: ['tip', 'Any-node routing: simple clients, one extra hop when the receiving node is not the owner.'],
      o: { n0: { s: 'acc', sub: 'p0 p3 (coordinator)' }, note: { t: 'Client → node0 → forwards to node1 (owner of p1)' } }, f: [['c', 'n0', 'acc2', 'get foo'], ['n0', 'n1', 'acc2', 'forward']], m: ['any node', '+1 (often)', 'low'] },
    { tag: 'CONCEPT', n: 'Routing tier', h: 'Approach 2: a partition-aware routing tier',
      p: ['All requests go to a **routing tier** that knows the assignment and forwards to the right node. It handles no data itself: a partition-aware load balancer. MongoDB’s `mongos` routers, Vitess’s VTGate and Redis Cluster proxies work like this.', 'Clients stay simple and the routing logic is in one place; the routing tier must be highly available and adds a hop.'],
      c: ['tip', 'Routing tier: one place for routing logic; must be redundant; one extra hop.'],
      add: ['rt'], o: { n0: { s: '', sub: 'p0 p3' }, rt: { s: 'good' }, note: { t: 'mongos / VTGate: route by shard key, merge scatter queries' } }, f: [['c', 'rt', 'acc2', 'get foo'], ['rt', 'n1', 'good', 'p1 → node1']], m: ['routing tier', '+1', 'low'] },
    { tag: 'CONCEPT', n: 'Smart clients', h: 'Approach 3: partition-aware clients',
      p: ['The client library knows the partition map and connects **directly** to the right node: no extra hop. Examples: Kafka producers and consumers (they fetch partition leadership metadata from brokers), Redis Cluster smart clients (which handle `MOVED` redirects and update their slot map), Cassandra token-aware drivers.', 'Clients must refresh the map when it changes; nodes reply with redirects (“that partition moved to node 2”) when a client is out of date.'],
      c: ['tip', 'Smart clients: lowest latency, but every client must keep its map fresh and handle redirects.'],
      hide: ['rt'], o: { note: { t: 'Client hashes foo → slot 12182 → node1 directly · MOVED → refresh map' } }, f: [['c', 'n1', 'good', 'direct']], m: ['smart client', '+0', 'medium'] },
    { tag: 'CONCEPT', n: 'Coordination service', h: 'Keeping the map: coordination services',
      p: ['Many systems keep the authoritative partition assignment in a separate **coordination service** such as **ZooKeeper** or **etcd**, which uses consensus (Module 09) to stay correct under failures. Each node registers itself; the assignment of partitions to nodes is stored there; the routing tier or clients **subscribe** to changes and are notified immediately.', 'HBase, SolrCloud and Kafka (before KRaft) used ZooKeeper; Kubernetes uses etcd; LinkedIn’s Espresso uses Helix on ZooKeeper. MongoDB uses its own config server replica set; Kafka now uses its own Raft-based controller quorum (KRaft).'],
      c: ['key', 'A consensus-backed coordination service holds the authoritative partition map and notifies subscribers of changes.'],
      add: ['rt', 'zk'], o: { zk: { s: 'good', p: 'watch: /partitions' }, note: { t: 'Nodes register · map stored in ZK/etcd · routers watch for changes' } }, f: [['c', 'rt', 'acc2', ''], ['rt', 'n1', 'good', ''], ['zk', 'rt', 'dim', 'map changes'], ['n0', 'zk', 'dim', 'register'], ['n1', 'zk', 'dim', 'register'], ['n2', 'zk', 'dim', 'register']] },
    { tag: 'CONCEPT', n: 'Gossip', h: 'Alternative: gossip protocols',
      p: ['Cassandra and Riak avoid an external coordination service: nodes spread cluster state (membership, tokens, health) among themselves with a **gossip protocol**: every second, each node exchanges state with a few random peers, and information spreads epidemically through the cluster in O(log N) rounds. Any node can then route or forward requests.', 'Gossip has no single point of failure and scales well, but state converges eventually, so different nodes may briefly disagree about who owns what.'],
      c: ['tip', 'Gossip spreads membership and ownership peer-to-peer in O(log N) rounds: robust, eventually consistent.'],
      hide: ['zk', 'rt'], o: { note: { t: 'Each second: talk to 3 random peers → whole cluster informed in a few seconds' } }, f: [['n0', 'n1', 'dim', 'gossip'], ['n1', 'n2', 'dim', 'gossip'], ['n2', 'n0', 'dim', 'gossip']], m: ['gossip', 'any node', 'eventual'] },
    { tag: 'PROBLEM', n: 'Stale routing', h: 'Problem: routing during rebalancing',
      p: ['While a partition moves from node 1 to node 3, some clients or routers still believe node 1 owns it. If node 1 has already handed over, it must reject or forward the request; if two nodes both accept writes for the partition at the same time, data diverges. Systems use **epochs** or **fencing tokens** on assignments so nodes can reject requests based on stale maps, and move partitions with a protocol: copy, catch up, then switch ownership atomically in the coordination service.', 'DNS-based routing is unsuitable here: it is too slow to update and caches too aggressively.'],
      c: ['warn', 'Stale maps during moves must be detected (epochs, redirects) so no two nodes serve writes for one partition.'],
      o: { n1: { s: 'hot', sub: 'p1 (handing over)' }, n2: { s: 'good', sub: 'p2 p5 + p1 (new owner)' }, note: { t: 'Copy p1 → catch up → flip owner in ZK (epoch 8) → old node redirects' } }, f: [['c', 'n1', 'bad', 'stale map'], ['n1', 'n2', 'acc2', 'MOVED']] },
    { tag: 'CONCEPT', n: 'MPP', h: 'Parallel query execution',
      p: ['So far, requests touched one key or one partition (plus scatter/gather for local indexes). **Massively parallel processing (MPP)** analytical databases (Teradata, Greenplum, Redshift, Snowflake, BigQuery) support complex queries with joins, aggregations and sorting over many partitions: the optimiser breaks a query into stages and partitions executed in parallel on many nodes, with data **shuffled** between stages.', 'This is the same idea as distributed batch processing (Module 11): partitioned data, parallel operators, exchange steps.'],
      c: ['tip', 'MPP engines turn one SQL query into parallel stages over partitions with shuffles between them.'],
      o: { note: { t: 'scan (all partitions) → partial aggregate → shuffle by group key → final aggregate' } } },
    { tag: 'CASE', n: 'Kafka', h: 'Case: how a Kafka client finds partition leaders',
      p: ['A Kafka producer starts with a few bootstrap broker addresses and sends a **metadata request**: for each topic partition, which broker is the current leader and which are in-sync replicas. The producer hashes the record key to choose a partition (`hash(key) mod partitions`, so the same key always goes to the same partition and keeps its order) and sends the record directly to that partition’s leader.', 'When leadership changes (a broker fails and the controller elects a new leader), the old broker answers `NOT_LEADER_OR_FOLLOWER`; the client refreshes metadata and retries. The authoritative state lives in the controller quorum (KRaft) or, formerly, ZooKeeper.'],
      c: ['tip', 'Kafka clients are partition-aware: metadata request → direct to leader → refresh on NOT_LEADER errors.'],
      hide: ['rt', 'zk'], o: { n0: { sub: 'leader orders-0' }, n1: { sub: 'leader orders-1' }, n2: { sub: 'leader orders-2' }, note: { t: 'hash(order_id) mod 3 → partition → its leader broker (direct)' } }, f: [['c', 'n1', 'good', 'produce orders-1']], m: ['smart client', '+0', 'refresh on error'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: request routing',
      table: [['Approach', 'Hops', 'Notes'], ['Any node + forward', '+1 often', 'Cassandra, Riak'], ['Routing tier', '+1', 'mongos, VTGate'], ['Smart client', '0', 'Kafka, Redis Cluster, token-aware drivers'], ['Coordination service', '—', 'ZooKeeper/etcd hold the map'], ['Gossip', '—', 'Peer-to-peer, eventual'], ['During moves', '—', 'Epochs, redirects, atomic ownership flip']],
      c: ['key', 'Someone must hold an authoritative partition map and propagate changes safely; choose who based on latency and simplicity.'],
      o: { note: { t: 'Next module: transactions.' } } },
  ],
  code: { title: 'PYTHON · SMART CLIENT WITH REDIRECTS', src: `import zlib

SLOTS = 16384                                   # Redis Cluster style hash slots
def slot(key: str) -> int:
    return zlib.crc32(key.encode()) % SLOTS     # (Redis uses CRC16; idea is the same)

class SmartClient:
    def __init__(self, seed_node):
        self.slot_map = seed_node.cluster_slots()          # slot -> node
    def get(self, key):
        node = self.slot_map[slot(key)]
        reply = node.get(key)
        if reply.kind == "MOVED":                          # partition moved: refresh and retry
            self.slot_map = reply.node.cluster_slots()
            return self.slot_map[slot(key)].get(key)
        return reply.value

# Coordination service watch (etcd): routers update their map on change
# for event in etcd.watch_prefix("/partitions/"):
#     routing_table[event.key] = event.value` },
  quiz: [
    ['Which routing approach avoids an extra network hop?', ['Any node forwarding', 'Routing tier', 'Partition-aware (smart) clients', 'DNS round robin'], 2, 'Direct connection.'],
    ['What does a coordination service like ZooKeeper provide for routing?', ['Data storage for all rows', 'An authoritative, consensus-backed partition map with change notifications', 'Load balancing algorithms', 'Encryption'], 1, 'Watches.'],
    ['How does gossip spread cluster state?', ['Via a central server', 'Nodes periodically exchange state with random peers, spreading it epidemically', 'Via DNS', 'Via clients'], 1, 'O(log N) rounds.'],
  ],
},
};
