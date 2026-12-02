// Module 05 · Storage Engines & Indexes (DDIA ch.3). Original text; books cited as further reading.
export default {
'log-hash-index': {
  min: 16, ref: 'DDIA ch.3 (Data Structures That Power Your Database)',
  learn: ['Build the simplest database: an append-only log', 'Explain why indexes speed reads but slow writes', 'Implement a hash index over a log (the Bitcask design)', 'Use segments, compaction and merging to bound disk use', 'Know the details: deletes (tombstones), crash recovery, partial writes, concurrency'],
  met: ['Write cost', 'Read cost', 'Disk used'],
  nodes: {
    app: { x: 110, y: 250, l: 'db_set / db_get', i: 'code', w: 160, t2: 'service' },
    log: { k: 'chips', x: 470, y: 140, w: 420, l: 'APPEND-ONLY LOG (data file)', c: ['42:{"city":"London"}', '7:{"city":"Paris"}', '42:{"city":"Leeds"}', '7:{"city":"Rome"}', '42:{"city":"York"}'] },
    idx: { x: 470, y: 330, l: 'In-memory hash map', i: 'key', sub: 'key → byte offset', w: 210, t2: 'cache' },
    seg: { k: 'chips', x: 470, y: 440, w: 420, l: 'SEGMENTS', c: ['seg-1 (frozen)', 'seg-2 (frozen)', 'seg-3 (active)'] },
    note: { k: 'text', x: 860, y: 300, w: 260, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Simplest DB', h: 'The world’s simplest database',
      p: ['Two shell functions make a working key-value store: `db_set` appends `key,value` to the end of a file; `db_get` scans the file and returns the last value for the key. Writes are extremely fast: appending to a file is the cheapest thing a disk can do, and many real databases are built around an append-only **log** (a sequence of records you only add to).', 'Reads are terrible: `db_get` scans the whole file, so its cost grows linearly with the data (O(n)). Double the data, double every read.'],
      c: ['key', 'Appending is the cheapest write. Scanning is the most expensive read. Indexes bridge the gap.'],
      show: ['app', 'log', 'note'], o: { log: { hl: [4] }, note: { t: 'db_set: append (O(1)) · db_get 42: scan everything, take the last match (O(n))' } }, f: [['app', 'log', 'acc2', 'append']], m: ['+O(1)', '!O(n)', 'grows forever'] },
    { tag: 'CONCEPT', n: 'Indexes', h: 'An index is extra data derived from the primary data',
      p: ['An **index** is an additional structure that helps locate data without scanning: a signpost. It is derived from the primary data and can be added or dropped without changing the data itself, only query performance.', 'The fundamental trade-off: well-chosen indexes speed up reads, but **every index slows down writes**, because each write must update the index as well. That is why databases do not index everything by default; the application developer chooses indexes from the query patterns.'],
      c: ['warn', 'Every index makes writes slower and uses space. Index what your queries need, nothing more.'],
      o: { note: { t: 'Indexes: faster reads, slower writes, more space. Choose from the access patterns.' } } },
    { tag: 'SOLUTION', n: 'Hash index', h: 'A hash index over the log',
      p: ['Keep an in-memory **hash map** from each key to the **byte offset** of its latest value in the data file. A write appends to the file and updates the offset in the map. A read looks up the offset and does a single disk seek (or none, if the file region is in the operating system cache).', 'This is essentially **Bitcask**, the default storage engine of Riak. It offers very high read and write performance, with one requirement: all keys must fit in RAM. It suits workloads with a modest number of keys that are updated very often, such as a counter per URL or per video.'],
      c: ['key', 'Bitcask: append to a log, keep key → offset in memory. One seek per read, sequential writes.'],
      add: ['idx'], o: { idx: { s: 'good', p: '42 → 1,0812 · 7 → 1,0790' }, note: { t: 'get(42): map lookup → seek to offset → read one record' } }, f: [['app', 'log', 'acc2', 'append'], ['app', 'idx', 'good', 'offset'], ['idx', 'log', 'good', 'seek']], m: ['O(1)', '+O(1)', 'grows forever'] },
    { tag: 'PROBLEM', n: 'Disk fills', h: 'Problem: the log grows forever',
      p: ['Every update appends a new record, so a key updated a million times occupies a million records on disk, only the last of which matters. Without cleanup the disk fills with obsolete values.', 'The fix must not interfere with the write path: writes should keep appending at full speed while cleanup happens in the background.'],
      c: ['warn', 'An append-only log needs garbage collection of overwritten values, or it grows without bound.'],
      o: { log: { bad: [0, 1, 2, 3], hl: [4] }, note: { t: '4 of 5 records are obsolete; disk usage grows with every update' } }, m: ['O(1)', 'O(1)', '!unbounded'] },
    { tag: 'SOLUTION', n: 'Segments & compaction', h: 'Segments, compaction and merging',
      p: ['Break the log into **segments** of a fixed size: when the active segment reaches, say, 64 MB, close it and start writing a new one. Closed segments are immutable. A background thread **compacts** them: it throws away duplicate keys, keeping only the most recent value for each, and can **merge** several small compacted segments into one new file.', 'Because segments are never modified, the merge writes new files; reads continue from the old segments until the merge finishes, then switch over and the old files are deleted. Each segment has its own hash map; a read checks the newest segment’s map first, then older ones. Keeping the number of segments small keeps reads fast.'],
      c: ['key', 'Immutable segments + background compaction and merge keep disk use bounded without blocking writes.'],
      add: ['seg'], o: { log: { c: ['42:{"city":"York"}', '7:{"city":"Rome"}'], bad: [], hl: [0, 1] }, seg: { hl: [2] }, note: { t: 'compact + merge seg-1, seg-2 → one file with only the latest values' } }, m: ['O(1)', 'O(1)', '+bounded'] },
    { tag: 'CONCEPT', n: 'Details', h: 'The details that make it real',
      p: ['**Deletes**: append a special deletion record (a **tombstone**); compaction drops older values for that key and eventually the tombstone. **Crash recovery**: the in-memory maps are lost on restart; rebuilding them by scanning every segment is slow, so Bitcask stores a snapshot of each segment’s map (a hint file) on disk. **Partial writes**: a crash mid-append leaves a half-written record; checksums detect and skip it.', '**Concurrency**: one writer thread appends in order; segments are immutable, so many readers can read concurrently without locks.'],
      c: ['tip', 'Tombstones for deletes, hint files for fast restart, checksums for torn writes, one writer for ordering.'],
      table: [['Problem', 'Solution'], ['Delete a key', 'Append a tombstone'], ['Restart with no index', 'Load per-segment hint files'], ['Crash mid-write', 'Checksums; discard corrupt tail'], ['Concurrent access', 'Single writer, immutable segments for readers']],
      o: { note: { t: 'DEL 7 → append 7:☠ (tombstone) · hint file = saved key → offset map' } } },
    { tag: 'THEORY', n: 'Why append?', h: 'Theory: why not update in place?',
      p: ['Updating a record where it lives seems simpler, but appending wins on three counts. **Sequential writes** are much faster than random writes on spinning disks and still faster (and kinder to flash wear) on SSDs. **Crash safety** is simpler: an old value is never half-overwritten, because old data is never touched. **Fragmentation** is avoided: merging produces dense files.',
        'The limitations of hash indexes remain: the key set must fit in memory (on-disk hash maps perform poorly due to random I/O), and **range queries** are inefficient: finding all keys between `kitty00000` and `kitty99999` requires looking up each one. The next lesson fixes both with sorted files.'],
      c: ['key', 'Append-only: sequential I/O, simple crash recovery, no fragmentation. Hash index: keys in RAM, no ranges.'],
      o: { note: { t: 'Weaknesses: all keys in RAM; no efficient range scans' } } },
    { tag: 'CASE', n: 'Where it is used', h: 'Case: logs everywhere',
      p: ['The append-only log pattern appears throughout data systems: Bitcask (Riak), the write-ahead logs of every database, Kafka’s partitions (Module 10), LSM-tree memtable logs (next lesson), and event sourcing (Module 11). Compaction in Kafka (“log compaction”) keeps the latest value per key exactly like Bitcask’s merge.', 'Bitcask is still a good fit when you have a bounded set of hot keys with high write rates, such as per-URL view counters or session data.'],
      c: ['tip', 'Recognise the pattern: append-only log + compaction + index appears in databases, brokers and event stores.'],
      o: { note: { t: 'Bitcask · WAL · Kafka log compaction · LSM memtable log · event sourcing' } } },
    { tag: 'CASE', n: 'Try it', h: 'Try it: watch a log-structured store',
      p: ['Open the **Storage engines** simulator in the Playground. Write keys, watch them append to the active segment and the index point at the newest offset, then trigger compaction and merging and watch obsolete values disappear and disk usage fall.', 'Notice that reads after compaction still find the same values: compaction changes the layout, never the meaning.'],
      c: ['tip', 'Predict disk usage before you press compact; then check.'],
      o: { note: { t: 'Playground → Storage engines' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: logs and hash indexes',
      table: [['Concept', 'Takeaway'], ['Append-only log', 'Fastest writes, scan-only reads'], ['Index', 'Derived data: faster reads, slower writes'], ['Hash index', 'key → offset in RAM; one seek per read'], ['Segments', 'Immutable files, compacted and merged'], ['Tombstones', 'Deletes are appends'], ['Limits', 'Keys must fit in RAM; no range queries']],
      c: ['key', 'Log + in-memory hash index is fast and simple; sorted segments (next) remove its two limits.'],
      o: { note: { t: 'Next: SSTables and LSM-trees.' } } },
  ],
  code: { title: 'PYTHON · A TINY BITCASK', src: `import os

class Bitcask:
    def __init__(self, path):
        self.f = open(path, "a+b"); self.index = {}           # key -> offset
        self.f.seek(0)
        while line := self.f.readline():                      # rebuild index on start
            off = self.f.tell() - len(line)
            k, _, v = line.rstrip(b"\\n").partition(b",")
            self.index.pop(k, None) if v == b"__TOMBSTONE__" else self.index.__setitem__(k, off)

    def set(self, key: bytes, value: bytes):
        self.f.seek(0, os.SEEK_END); off = self.f.tell()
        self.f.write(key + b"," + value + b"\\n"); self.f.flush()
        self.index[key] = off                                  # O(1) append + O(1) index

    def get(self, key: bytes):
        off = self.index.get(key)
        if off is None: return None
        self.f.seek(off)                                       # one seek
        return self.f.readline().rstrip(b"\\n").partition(b",")[2]

    def delete(self, key: bytes):
        self.set(key, b"__TOMBSTONE__"); self.index.pop(key, None)` },
  quiz: [
    ['Why do indexes slow down writes?', ['They lock the table', 'Every write must also update each index', 'They compress data', 'They use the network'], 1, 'Read/write trade-off.'],
    ['What is the main limitation of Bitcask’s hash index?', ['No deletes', 'All keys must fit in memory, and range queries are inefficient', 'Writes are random', 'It needs SQL'], 1, 'RAM-bound, no ranges.'],
    ['How are deletes handled in a log-structured store?', ['Erase the record in place', 'Append a tombstone; compaction removes older values', 'Rewrite the whole file', 'Ignore them'], 1, 'Deletes are appends.'],
  ],
},

'lsm-trees': {
  min: 17, ref: 'DDIA ch.3 · O’Neil et al. “The Log-Structured Merge-Tree” (1996) · Bigtable paper (2006)',
  learn: ['Explain SSTables and why sorted segments help', 'Trace a write through WAL → memtable → flush → SSTable', 'Trace a read through memtable, SSTables, sparse index and Bloom filters', 'Compare size-tiered and leveled compaction', 'Know which databases use LSM-trees and why'],
  met: ['Writes', 'Read amplification', 'Space amplification'],
  nodes: {
    w: { x: 100, y: 250, l: 'Writes', i: 'code', w: 130, t2: 'service' },
    wal: { k: 'doc', x: 320, y: 420, l: 'Write-ahead log', i: 'doc', sub: 'durability', w: 190, t2: 'obj' },
    mem: { x: 320, y: 250, l: 'Memtable', i: 'layers', sub: 'sorted, in memory', w: 180, t2: 'cache' },
    l0: { k: 'chips', x: 700, y: 120, w: 360, l: 'L0 SSTables (newest)', c: ['sst-9 [a..z]', 'sst-8 [a..z]'] },
    l1: { k: 'chips', x: 700, y: 250, w: 360, l: 'L1 (non-overlapping)', c: ['[a..f]', '[g..m]', '[n..s]', '[t..z]'] },
    l2: { k: 'chips', x: 700, y: 380, w: 360, l: 'L2 (10× bigger)', c: ['[a..b]', '[c..d]', '…', '[y..z]'] },
    bloom: { x: 320, y: 90, l: 'Bloom filters', i: 'filter', sub: 'per SSTable', w: 170, t2: 'cache' },
    note: { k: 'text', x: 700, y: 480, w: 360, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Sort the segments', h: 'Sorted String Tables (SSTables)',
      p: ['Change one thing about the log segments: keep each segment **sorted by key**, with each key appearing once. This is a **Sorted String Table (SSTable)**. Sorting brings three advantages. **Merging** segments is a simple, efficient mergesort that streams through files sequentially, even when they are larger than memory; when a key appears in several inputs, keep the newest. **Sparse index**: you no longer need every key in memory; one key per few kilobytes is enough, then scan forward from the nearest index entry. **Compression**: records between index entries can be grouped into blocks and compressed together.', 'The question is how to get sorted segments when writes arrive in any order.'],
      c: ['key', 'Sorted segments enable streaming merges, sparse in-memory indexes and block compression.'],
      show: ['w', 'l1', 'note'], o: { note: { t: 'Sparse index: handbag @0 · handsome @4096 · hangout @8192 → seek and scan a few KB' } }, m: ['—', '—', '—'] },
    { tag: 'CONCEPT', n: 'Memtable', h: 'Writes go to a sorted in-memory tree',
      p: ['Writes are inserted into an in-memory balanced tree (red-black tree, AVL tree or skip list) called the **memtable**, which keeps keys sorted however they arrive. When the memtable exceeds a threshold (a few MB to hundreds of MB), it is written to disk as a new SSTable file, in order, sequentially. A new memtable takes over writes while the flush happens.', 'Memory is volatile, so each write is also appended to an unsorted **write-ahead log (WAL)** on disk first. After a crash, the WAL replays the memtable’s contents. Once the memtable is flushed, its WAL is discarded.'],
      c: ['key', 'Write path: append to WAL (durability) → insert into memtable (sorted) → flush to an SSTable when full.'],
      add: ['wal', 'mem', 'l0'], o: { mem: { s: 'good', p: '64 MB' }, note: { t: 'WAL append (sequential) + memtable insert (in memory) → ack' } }, f: [['w', 'wal', 'acc2', '1 append'], ['w', 'mem', 'acc2', '2 insert'], ['mem', 'l0', 'good', 'flush when full']], m: ['+sequential', '—', '—'] },
    { tag: 'CONCEPT', n: 'Read path', h: 'Reading: newest to oldest',
      p: ['To find a key, check the memtable first, then the most recent SSTable, then older ones, until the key is found (the newest version wins). In each SSTable, the sparse index narrows the search to one block, which is read (and decompressed) to find the key.', 'Reading a key that does not exist is the worst case: it checks every SSTable. **Bloom filters** fix this: a small per-SSTable bit array that can say “definitely not in this file” without reading it. With ~10 bits per key, 99% of unnecessary file reads are skipped.'],
      c: ['tip', 'Bloom filters let reads skip SSTables that cannot contain the key, which is crucial for lookups of missing keys.'],
      add: ['bloom'], o: { bloom: { s: 'good', p: 'skip 99% of files' }, note: { t: 'get(k): memtable → L0 newest → … each SSTable: bloom? → sparse index → one block' } }, f: [['w', 'mem', 'acc2', 'get'], ['mem', 'bloom', 'acc2', 'miss'], ['bloom', 'l0', 'good', 'maybe'], ['l0', 'l1', 'dim', '']], m: ['sequential', '+1–2 files', '—'] },
    { tag: 'PROBLEM', n: 'Too many files', h: 'Problem: SSTables pile up',
      p: ['Every flush creates a new SSTable. Over time there are hundreds; reads must consult many files (**read amplification**), and overwritten or deleted values occupy space in old files (**space amplification**). Background **compaction** merges SSTables, discarding overwritten values and tombstones, exactly like Bitcask merging but with sorted streams.', 'How compaction chooses which files to merge is the main tuning decision of an LSM-tree, with two classic strategies.'],
      c: ['warn', 'Without compaction, reads touch ever more files and dead data accumulates.'],
      o: { l0: { c: ['sst-14', 'sst-13', 'sst-12', 'sst-11', 'sst-10', 'sst-9'], bad: [3, 4, 5] }, note: { t: '14 SSTables, each may hold the key → up to 14 lookups; 60% of bytes are dead' } }, m: ['sequential', '!14 files', '!2.5×'] },
    { tag: 'CONCEPT', n: 'Size-tiered', h: 'Size-tiered compaction',
      p: ['**Size-tiered** compaction (Cassandra’s default for write-heavy tables, HBase) merges groups of similarly sized SSTables into one larger SSTable: four 64 MB files become one 256 MB file; four of those become a 1 GB file, and so on. Each byte is rewritten relatively few times, so **write amplification is low**.', 'The costs: a key may still exist in several tiers (more reads), and merging the largest tier temporarily needs as much free space as the data being merged, so up to 2× disk space can be needed.'],
      c: ['tip', 'Size-tiered: low write amplification, higher read and space amplification. Good for write-heavy workloads.'],
      o: { l0: { c: ['4 × 64 MB → 256 MB', '4 × 256 MB → 1 GB'], bad: [] }, note: { t: 'Merge similar sizes: few rewrites per byte, but overlapping tiers' } }, m: ['+low WA', 'several files', '!up to 2×'] },
    { tag: 'CONCEPT', n: 'Leveled', h: 'Leveled compaction',
      p: ['**Leveled** compaction (LevelDB, RocksDB, Cassandra’s LCS) organises SSTables into levels. Level 0 holds fresh flushes. From level 1 on, each level is a set of **non-overlapping** SSTables covering the key space, and each level is about **10× larger** than the previous. When a level exceeds its size, one SSTable is merged into the overlapping SSTables of the next level.', 'Because levels do not overlap, a read checks at most one SSTable per level, and about 90% of data lives in the last level, so space amplification is low (~1.1×). The price is **higher write amplification**: data is rewritten roughly 10 times per level it descends through.'],
      c: ['key', 'Leveled: one file per level per read, ~1.1× space, but more rewriting. Good for read-heavy workloads.'],
      add: ['l1', 'l2'], o: { l0: { c: ['sst-15 [a..z]'] }, l1: { hl: [1] }, l2: { hl: [2] }, note: { t: 'L1 10 MB · L2 100 MB · L3 1 GB · L4 10 GB — non-overlapping ranges per level' } }, f: [['l0', 'l1', 'acc2', 'compact'], ['l1', 'l2', 'acc2', 'compact']], m: ['!higher WA', '+≤1 per level', '+~1.1×'] },
    { tag: 'THEORY', n: 'Amplification', h: 'Theory: the three amplifications (RUM)',
      p: ['Every storage engine trades three costs. **Write amplification (WA)**: bytes written to disk ÷ bytes written by the application. **Read amplification (RA)**: disk reads per query. **Space amplification (SA)**: disk space used ÷ live data size. The **RUM conjecture** (Read, Update, Memory) argues you can optimise two of the three at the expense of the third.',
        'LSM compaction strategies move along this triangle: size-tiered lowers WA, raises RA and SA; leveled lowers RA and SA, raises WA. Hybrid strategies (RocksDB’s tiered+leveled, time-window compaction for time-series data) tune it further.'],
      c: ['key', 'Write, read and space amplification cannot all be minimised at once. Compaction strategy picks the balance.'],
      table: [['Strategy', 'Write amp.', 'Read amp.', 'Space amp.'], ['Size-tiered', 'Low (~ a few×)', 'Higher', 'Up to 2×'], ['Leveled', 'Higher (~10× per level)', 'Low', '~1.1×'], ['Time-window', 'Low', 'Low for recent data', 'Low (expire whole windows)']],
      o: { note: { t: 'WA = disk bytes written ÷ user bytes · RA = reads per query · SA = disk ÷ live data' } } },
    { tag: 'CONCEPT', n: 'Deletes & TTL', h: 'Deletes, tombstones and time-series data',
      p: ['A delete writes a tombstone that shadows older values in lower levels; the tombstone must survive until compaction reaches every older copy, otherwise deleted data can reappear (“zombie” data, a real Cassandra pitfall when replicas miss tombstones; Cassandra keeps them for `gc_grace_seconds`). Range deletes write range tombstones.', 'For time-series data with TTLs, **time-window compaction** groups SSTables by time, so a whole file expires at once and is simply dropped, the cheapest deletion possible.'],
      c: ['warn', 'Tombstones must outlive every older copy of the data, or deleted values come back.'],
      o: { note: { t: 'DELETE k → tombstone in L0 · must reach L2 before it can be purged' } } },
    { tag: 'CASE', n: 'Who uses LSM', h: 'Case: where LSM-trees run',
      p: ['LevelDB and RocksDB (embedded engines used inside MySQL’s MyRocks, CockroachDB’s earlier versions, TiKV, Kafka Streams state stores and many others), Cassandra, ScyllaDB, HBase and Bigtable (whose 2006 paper popularised the memtable/SSTable terms), and the term-dictionary storage of Lucene (Elasticsearch, Solr) use log-structured, sorted, compacted files.', 'They dominate where write throughput matters: time series, event logs, messaging, metrics, large key-value stores.'],
      c: ['tip', 'LSM engines: RocksDB, LevelDB, Cassandra, ScyllaDB, HBase, Bigtable, Lucene segments.'],
      o: { note: { t: 'Write-heavy workloads: metrics, events, messages, large KV stores' } } },
    { tag: 'CASE', n: 'Try it', h: 'Try it: the Storage engines simulator',
      p: ['In the Playground’s **Storage engines** simulator, switch to LSM mode. Write a burst of keys and watch the memtable fill and flush to L0, then compaction push data down the levels. Toggle Bloom filters and look up missing keys: count how many files each lookup touches with and without them. Switch between size-tiered and leveled and compare the write-amplification counter.', 'The numbers will match the table in step 7: leveled rewrites more, reads less.'],
      c: ['tip', 'Measure write and read amplification yourself for both strategies.'],
      o: { note: { t: 'Playground → Storage engines → LSM mode' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: LSM-trees',
      table: [['Part', 'Role'], ['WAL', 'Durability for the memtable'], ['Memtable', 'Sorted in-memory buffer for writes'], ['SSTable', 'Immutable sorted file with sparse index'], ['Bloom filter', 'Skip files that cannot contain a key'], ['Compaction', 'Merge files, drop dead data'], ['Size-tiered vs leveled', 'Write amp. vs read/space amp.']],
      c: ['key', 'LSM-trees turn random writes into sequential ones and pay with compaction work and multi-file reads.'],
      o: { note: { t: 'Next: B-trees, the other great family.' } } },
  ],
  code: { title: 'PYTHON · MINI LSM (MEMTABLE + SSTABLES + MERGE)', src: `import bisect, heapq

class MiniLSM:
    def __init__(self, memtable_limit=4):
        self.mem, self.sstables, self.limit = {}, [], memtable_limit   # newest SSTable last

    def put(self, k, v):                     # a real engine also appends to a WAL first
        self.mem[k] = v
        if len(self.mem) >= self.limit:
            self.sstables.append(sorted(self.mem.items()))   # flush: one sorted, immutable run
            self.mem = {}

    def get(self, k):
        if k in self.mem: return self.mem[k]
        for run in reversed(self.sstables):                  # newest first
            i = bisect.bisect_left(run, (k,))                 # binary search ~ sparse index
            if i < len(run) and run[i][0] == k: return run[i][1]
        return None

    def compact(self):
        """Merge all sorted runs in one streaming pass; for duplicate keys keep the newest."""
        tagged = [[(k, -age, v) for k, v in run] for age, run in enumerate(self.sstables)]
        out, last = [], None
        for k, neg_age, v in heapq.merge(*tagged):            # sorted by key, newest run first
            if k != last:
                out.append((k, v)); last = k
        self.sstables = [out]                                  # one compacted SSTable` },
  quiz: [
    ['Why is a write-ahead log needed in an LSM-tree?', ['To sort keys', 'To recover the memtable’s contents after a crash', 'To compress data', 'To build Bloom filters'], 1, 'Memtable is in memory.'],
    ['What does a Bloom filter tell you?', ['The key’s value', 'That a key is definitely not in a file (or maybe is)', 'The file size', 'The sort order'], 1, 'No false negatives.'],
    ['Leveled compaction compared with size-tiered…', ['Lower write amplification', 'Lower read and space amplification, higher write amplification', 'No compaction', 'More overlapping files'], 1, 'Non-overlapping levels.'],
  ],
},

'b-trees': {
  min: 16, ref: 'DDIA ch.3 · Bayer & McCreight (1972) · Comer “The Ubiquitous B-Tree” (1979)',
  learn: ['Explain the B-tree structure: pages, branching factor, depth', 'Trace lookups, inserts and page splits', 'Make B-trees crash-safe with a write-ahead log', 'Handle concurrency with latches; know copy-on-write variants', 'Use B-tree optimisations: B+ trees, prefix compression, sibling pointers'],
  met: ['Depth', 'Pages read per lookup', 'Writes per update'],
  nodes: {
    root: { x: 500, y: 90, l: 'Root page', i: 'layers', sub: 'ref ≤100 | ≤200 | ≤300 | >300', w: 260, t2: 'service' },
    i1: { x: 250, y: 240, l: 'Page 100–200', i: 'layers', sub: '…|150|175|…', w: 210, t2: 'service' },
    i2: { x: 750, y: 240, l: 'Page 300–400', i: 'layers', w: 210, t2: 'service' },
    leaf: { k: 'chips', x: 250, y: 400, w: 340, l: 'LEAF PAGE (4 KB)', c: ['251: Ada', '252: Bob', '254: Cy', '255: Di'] },
    leaf2: { k: 'chips', x: 700, y: 400, w: 300, l: 'NEW PAGE (after split)', c: ['256: Ed', '257: Fe'] },
    wal: { k: 'doc', x: 900, y: 90, l: 'WAL / redo log', i: 'doc', w: 160, t2: 'obj' },
    note: { k: 'text', x: 500, y: 480, w: 400, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Pages', h: 'B-trees: fixed-size pages, updated in place',
      p: ['The **B-tree** (1972) is the most widely used index structure: the standard index of PostgreSQL, MySQL InnoDB, Oracle, SQL Server and SQLite. Like SSTables, it keeps key-value pairs **sorted**, so lookups and range scans are efficient. But the design philosophy is different: the database is broken into fixed-size **pages** (blocks), traditionally 4 KB (InnoDB uses 16 KB), and pages are **read and written one at a time, in place**.', 'Pages refer to other pages by page number, forming a tree on disk. This matches the hardware: disks and SSDs read and write fixed-size blocks.'],
      c: ['key', 'B-tree: sorted keys in fixed-size pages that point to child pages; pages are overwritten in place.'],
      show: ['root', 'note'], o: { note: { t: 'Page = 4–16 KB block · page references = disk addresses' } }, m: ['—', '—', '—'] },
    { tag: 'CONCEPT', n: 'Lookup', h: 'Looking up a key',
      p: ['Start at the **root** page. It contains keys and references to child pages; each reference covers a key range between its neighbouring keys. Follow the reference for the range containing your key, to a child page with finer ranges, and so on, until a **leaf page**, which contains the values themselves (or references to where the rows are).', 'Looking up 251: root says 200–300 is under page X; page X says 250–270 is under leaf Y; leaf Y contains 251. Each step reads one page.'],
      c: ['tip', 'A lookup reads one page per level, from root to leaf.'],
      add: ['i1', 'leaf'], o: { root: { s: 'acc' }, i1: { s: 'acc', sub: '…|250|270|…' }, leaf: { hl: [0] }, note: { t: 'get(251): root → interior → leaf = 3 page reads' } }, f: [['root', 'i1', 'acc2', '200–300'], ['i1', 'leaf', 'acc2', '250–270']], m: ['3', '3', '—'] },
    { tag: 'THEORY', n: 'Depth', h: 'Theory: branching factor and depth',
      p: ['The number of child references per page is the **branching factor**, typically several hundred. A B-tree with n keys has depth **O(log n)** with that large base, so it stays shallow: with 4 KB pages and a branching factor of 500, four levels address 500⁴ × 4 KB ≈ **256 TB**. Most databases fit in three or four levels.', 'The upper levels are small and hot, so they are almost always cached in memory (the buffer pool). In practice a lookup costs **one or two disk reads** for the lowest levels.'],
      c: ['key', 'High branching factor keeps B-trees shallow: 3–4 levels hold terabytes; upper levels stay in memory.'],
      table: [['Levels', 'Pages addressable (b = 500)', 'Data at 4 KB per page'], ['1', '500', '2 MB'], ['2', '250,000', '1 GB'], ['3', '125 million', '500 GB'], ['4', '62.5 billion', '256 TB']],
      o: { note: { t: 'depth = ⌈log_b(n)⌉ · b ≈ 100–1,000' } } },
    { tag: 'CONCEPT', n: 'Insert & split', h: 'Inserts and page splits',
      p: ['To insert or update a key, find the leaf page whose range contains it, and write the value into that page in place. If the page has no free space, **split** it into two half-full pages and update the parent to reference both halves. If the parent overflows, it splits too, possibly all the way up; a root split adds a new level.', 'This algorithm keeps the tree **balanced**: every leaf is at the same depth. Deletions merge underfull pages (many implementations simply leave free space).'],
      c: ['key', 'Insert into a full page → split into two → add a key to the parent. Splits keep the tree balanced.'],
      add: ['leaf2'], o: { leaf: { c: ['251: Ada', '252: Bob', '254: Cy'], hl: [] }, leaf2: { s: 'good', c: ['255: Di', '256: Ed'] }, i1: { sub: '…|250|255|270|…', s: 'hot' }, note: { t: 'insert 256 into full leaf → split → parent gains key 255' } }, f: [['i1', 'leaf', 'acc2', ''], ['i1', 'leaf2', 'good', 'new ref']], m: ['3', '3', '!3 pages'] },
    { tag: 'PROBLEM', n: 'Crashes', h: 'Problem: a crash in the middle of a split',
      p: ['Overwriting pages in place is dangerous. A split writes three pages: the two halves and the parent. If the database crashes after writing some but not all of them, the tree is **corrupted**: an orphan page no one points to, or a parent pointing at a page that was never written. Even a single page write can be **torn** (half old, half new) if power fails mid-write.', 'Unlike an append-only log, there is no untouched old version to fall back on.'],
      c: ['warn', 'In-place updates of several pages are not atomic. A crash mid-split corrupts the tree without extra machinery.'],
      o: { leaf2: { s: 'bad', badge: 'ORPHAN' }, i1: { s: 'bad', sub: 'not yet updated' }, note: { t: 'Crash after writing the new page but before the parent: orphaned page' } }, m: ['3', '3', '!torn'] },
    { tag: 'SOLUTION', n: 'WAL', h: 'The write-ahead log (redo log)',
      p: ['Every B-tree modification is first appended to a **write-ahead log (WAL)**, also called the redo log, and flushed to disk **before** the pages are modified. After a crash, the database replays the log to restore the tree to a consistent state. Pages themselves can be written lazily (checkpoints flush dirty pages in the background); the log provides durability.', 'Torn pages are handled by checksums plus full-page images in the log (PostgreSQL writes the full page to the WAL the first time it changes after a checkpoint) or a doublewrite buffer (InnoDB writes pages to a scratch area first).'],
      c: ['key', 'Log first, then modify pages: the WAL makes multi-page changes recoverable after crashes.'],
      add: ['wal'], o: { wal: { s: 'good', p: 'fsync before pages' }, leaf2: { s: 'good', badge: null }, i1: { s: 'good', sub: '…|250|255|270|…' }, note: { t: '1 append split record to WAL + fsync → 2 modify pages lazily → 3 replay on crash' } }, f: [['root', 'wal', 'acc2', 'log first'], ['i1', 'leaf2', 'good', '']], m: ['3', '3', '+1 log + lazy pages'] },
    { tag: 'CONCEPT', n: 'Concurrency', h: 'Concurrency: latches and copy-on-write',
      p: ['Many threads read and modify the tree at once. Pages are protected with **latches** (lightweight short-held locks); **latch crabbing** takes a latch on a child before releasing the parent, so a thread never sees a half-split page. Optimistic variants (B-link trees) add sibling pointers so readers can move right if a split happened concurrently.', 'An alternative is **copy-on-write** (LMDB, some file systems): a modified page is written to a new location, and parents are copied up to a new root, which is switched atomically. No WAL is needed for crash safety, and readers keep reading consistent old snapshots, which also helps snapshot isolation (Module 08).'],
      c: ['tip', 'Latch crabbing or B-link trees for in-place B-trees; copy-on-write trees avoid the WAL and give free snapshots.'],
      o: { note: { t: 'Latch parent → latch child → release parent (if child is safe) · or copy-on-write a new root' } } },
    { tag: 'CONCEPT', n: 'Optimisations', h: 'B-tree optimisations',
      p: ['**B+ trees** keep values only in leaves, so interior pages hold more keys (higher branching factor). **Key prefix compression**: interior pages only need enough of each key to separate ranges. **Sibling pointers** link leaves left and right, so range scans walk the leaves without going back to parents. **Fill factor** leaves free space in pages to absorb inserts without immediate splits.', 'Some engines try to place leaves sequentially on disk so scans read sequentially, but this is hard to maintain as the tree grows; LSM-trees, which rewrite large segments, do it naturally.'],
      c: ['tip', 'B+ trees, prefix compression, sibling pointers and fill factor are standard in production engines.'],
      table: [['Optimisation', 'Benefit'], ['B+ tree', 'Higher fan-out, values only in leaves'], ['Prefix compression', 'More keys per interior page'], ['Sibling pointers', 'Fast range scans across leaves'], ['Fill factor', 'Fewer splits after bulk loads']],
      o: { note: { t: 'Leaves linked left ↔ right → range scan = walk leaves' } } },
    { tag: 'CASE', n: 'Clustered', h: 'Case: clustered and secondary indexes in InnoDB',
      p: ['In MySQL InnoDB the table itself **is** a B+ tree keyed by the primary key: the leaf pages contain the full rows (a **clustered index**). A **secondary index** is another B+ tree whose leaves contain the primary key, not the row; a lookup by a secondary key therefore traverses two trees. PostgreSQL instead stores rows in an unordered **heap** and every index points to a row location.', 'A **covering index** includes all the columns a query needs (`INCLUDE` columns), so the query is answered from the index alone.'],
      c: ['tip', 'Clustered: rows live in the primary-key tree. Secondary indexes add a second lookup unless they cover the query.'],
      o: { note: { t: 'SELECT * WHERE email = ? → secondary tree (email → id) → clustered tree (id → row)' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: B-trees',
      table: [['Concept', 'Takeaway'], ['Pages', 'Fixed-size blocks, updated in place'], ['Depth', 'O(log_b n) with b in the hundreds; 3–4 levels'], ['Splits', 'Keep the tree balanced'], ['WAL', 'Crash safety for multi-page changes'], ['Latches / COW', 'Concurrency and snapshots'], ['Clustered vs heap', 'Where rows live; secondary lookups']],
      c: ['key', 'B-trees give predictable reads and in-place updates, paying with WAL writes, page writes and fragmentation.'],
      o: { note: { t: 'Next: LSM-trees vs B-trees, compared head to head.' } } },
  ],
  code: { title: 'SQL · B-TREE INDEXES IN PRACTICE', src: `-- PostgreSQL: a composite B-tree index serving a range + order
CREATE INDEX orders_user_time ON orders (user_id, created_at DESC);
EXPLAIN ANALYZE
SELECT id, total FROM orders WHERE user_id = 42 ORDER BY created_at DESC LIMIT 20;
--  Index Scan using orders_user_time … (reads a few pages, no sort)

-- Covering index: answer from the index alone (Index Only Scan)
CREATE INDEX orders_user_time_cov ON orders (user_id, created_at DESC) INCLUDE (total);

-- Leave free space for future inserts (fewer page splits)
CREATE INDEX events_ts ON events (ts) WITH (fillfactor = 80);

-- Inspect tree depth (pageinspect extension)
SELECT * FROM bt_metap('orders_user_time');   -- level = depth - 1` },
  quiz: [
    ['With a branching factor of 500, how many levels address about 125 million pages?', ['2', '3', '6', '10'], 1, '500³ = 1.25 × 10⁸.'],
    ['Why does a B-tree need a write-ahead log?', ['To sort keys', 'Page splits modify several pages; a crash midway would corrupt the tree without a log to replay', 'For compression', 'For Bloom filters'], 1, 'Atomicity of multi-page changes.'],
    ['In InnoDB, a secondary index leaf contains…', ['The full row', 'The primary key of the row', 'A disk offset into a heap', 'Nothing'], 1, 'Then the clustered index is searched.'],
  ],
},

'lsm-vs-btree': {
  min: 15, ref: 'DDIA ch.3 · RocksDB/WiredTiger docs · “Designing Access Methods: The RUM Conjecture” (2016)',
  learn: ['Compare LSM-trees and B-trees on write throughput, read latency and space', 'Compute write amplification for each', 'Understand compaction interference and tail latency', 'Know transactional and concurrency implications', 'Choose an engine for a workload'],
  met: ['Engine', 'Write amp.', 'Read p99', 'Space'],
  nodes: {
    lsm: { x: 260, y: 200, l: 'LSM-tree', i: 'layers', sub: 'RocksDB, Cassandra', w: 200, t2: 'nosql' },
    bt: { x: 700, y: 200, l: 'B-tree', i: 'db', sub: 'InnoDB, PostgreSQL', w: 200, t2: 'sql' },
    plot: { k: 'plot', x: 480, y: 410, w: 360, h: 150, l: 'THROUGHPUT VS WRITE SHARE', pts: [[10, 70, 'B', 'b'], [50, 55, '', 'b'], [90, 30, '', 'b'], [10, 55, 'L', 'hl'], [50, 65, '', 'hl'], [90, 80, '', 'hl']] },
    note: { k: 'text', x: 480, y: 70, w: 420, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Two families', h: 'Two families of storage engines',
      p: ['**Log-structured** engines (LSM-trees) never modify files: they append and periodically merge. **Update-in-place** engines (B-trees) overwrite fixed-size pages. Both keep data sorted and support range queries; both are mature and used at enormous scale. The rule of thumb: **LSM-trees are usually faster for writes, B-trees for reads**. But benchmarks are sensitive to workload, hardware and configuration, so you should test with your own workload.', 'This lesson goes through the specific reasons.'],
      c: ['key', 'Rule of thumb: LSM for write-heavy, B-tree for read-heavy. Always benchmark your workload.'],
      show: ['lsm', 'bt', 'note'], o: { note: { t: 'Append + merge  vs  overwrite pages in place' } }, m: ['—', '—', '—', '—'] },
    { tag: 'CONCEPT', n: 'Write amplification', h: 'Write amplification in each',
      p: ['A B-tree writes each change at least twice: once to the WAL and once to the page (whole page, even if a few bytes changed, plus full-page images or doublewrite after checkpoints). A 100-byte update can cost 8–16 KB of page writes. An LSM-tree writes each record to the WAL, then to an SSTable on flush, then again each time compaction rewrites it (once per level in leveled compaction).', 'Typical values vary widely, but LSM-trees often sustain higher write throughput because their writes are **sequential and compressed**, while B-trees perform **random page writes**. On SSDs, write amplification also wears out flash.'],
      c: ['tip', 'B-tree: WAL + whole-page random writes. LSM: WAL + sequential compressed rewrites during compaction.'],
      table: [['Engine', 'Writes per update', 'Pattern'], ['B-tree', 'WAL + page (+ full-page image)', 'Random, whole pages'], ['LSM size-tiered', 'WAL + flush + few merges', 'Sequential, compressed'], ['LSM leveled', 'WAL + flush + ~10 per level', 'Sequential, compressed']],
      o: { lsm: { s: 'good', p: 'sequential writes' }, bt: { s: 'hot', p: 'random page writes' }, note: { t: '100-byte update: B-tree writes a 16 KB page; LSM writes ~100 B (compressed) several times' } }, m: ['compare', 'LSM lower (often)', '—', '—'] },
    { tag: 'CONCEPT', n: 'Space', h: 'Space efficiency and fragmentation',
      p: ['B-trees leave free space inside pages after splits and deletes (pages are often 60–70% full), which is **fragmentation**. LSM-trees compress well (blocks of sorted data) and rewrite files compactly, so leveled LSM storage is often noticeably smaller on disk. Size-tiered compaction, however, can temporarily need much more space during large merges.', 'Smaller data on disk also means more of it fits in cache, which improves reads.'],
      c: ['tip', 'LSM-trees (leveled) usually use less disk thanks to compression and no in-page free space.'],
      o: { lsm: { p: '~1.1× live data' }, bt: { p: '~1.5× (fragmentation)' }, note: { t: 'Facebook’s MyRocks: InnoDB → RocksDB roughly halved storage for their workload' } }, m: ['compare', 'LSM lower', '—', 'LSM smaller'] },
    { tag: 'PROBLEM', n: 'Compaction interference', h: 'Downside of LSM: compaction interference',
      p: ['Compaction runs in the background but shares disk bandwidth and CPU with foreground reads and writes. When it runs, requests can queue behind it, raising **tail latency** (p99) even though averages look fine. B-trees have more predictable latency.', 'Worse, if the write rate is so high that compaction cannot keep up, the number of unmerged SSTables grows, reads slow down, and the engine eventually throttles or stalls writes (RocksDB “write stalls”). This must be monitored: pending compaction bytes, L0 file count.'],
      c: ['warn', 'LSM compaction can spike p99 latency and, if it falls behind, stall writes. Monitor and leave I/O headroom.'],
      o: { lsm: { s: 'bad', p: 'compaction backlog' }, note: { t: 'p50 2 ms, p99 80 ms during compaction · L0 files 30 → write stall' } }, m: ['compare', '—', '!LSM spikes', '—'] },
    { tag: 'CONCEPT', n: 'Reads', h: 'Reads: one place vs several',
      p: ['In a B-tree each key exists in exactly one place: one root-to-leaf path. An LSM read may need to check the memtable and several SSTables (mitigated by Bloom filters and leveled compaction) and must merge results for range scans across all levels. So B-tree point reads and range scans are usually cheaper and more predictable.', 'For range scans, LSM-trees benefit from prefix Bloom filters and good compaction, but still merge multiple sorted runs.'],
      c: ['key', 'B-tree: one location per key, predictable reads. LSM: several files per read, mitigated by filters and leveling.'],
      o: { lsm: { s: 'hot', p: 'memtable + L0..Ln' }, bt: { s: 'good', p: 'one path' }, note: { t: 'Point read: B-tree 1–2 I/O · LSM 1 + Bloom checks (more on misses for ranges)' } }, m: ['compare', '—', 'B-tree steadier', '—'] },
    { tag: 'CONCEPT', n: 'Transactions', h: 'Locks and transactions',
      p: ['Because each key lives in one place in a B-tree, **range locks** can be attached directly to the tree for transaction isolation (next-key locking in InnoDB, Module 08). LSM-trees typically implement transactions with multi-version concurrency on top (sequence numbers per write, snapshot reads), which works well but differs in implementation.', 'Both families run transactional databases today: InnoDB and PostgreSQL (B-trees), and CockroachDB, TiDB, YugabyteDB and MyRocks (LSM via RocksDB or Pebble).'],
      c: ['tip', 'B-trees make key-range locking natural; LSM engines use sequence numbers and MVCC snapshots.'],
      o: { lsm: { s: '', p: 'MVCC sequence numbers' }, bt: { p: 'next-key locks' }, note: { t: 'Both run serious transactional databases today' } } },
    { tag: 'THEORY', n: 'Hardware', h: 'Theory: hardware shifts the balance',
      p: ['LSM-trees were designed for spinning disks, where sequential I/O is ~100× faster than random I/O. SSDs narrow the gap for reads, but random small writes still cause internal write amplification in the SSD’s flash translation layer, so sequential writes remain kinder to SSDs. Persistent memory and very fast NVMe drives have inspired new designs (Bw-trees, WiscKey-style key-value separation that keeps large values out of compaction).', 'When the whole dataset fits in RAM, both matter less: in-memory databases (Redis, VoltDB, MemSQL’s rowstore) avoid the disk-encoding overhead entirely and can offer data structures (sets, sorted sets) that are hard to build on disk.'],
      c: ['key', 'Sequential writes still win on SSDs; key-value separation and in-memory engines change the trade-offs further.'],
      table: [['Design', 'Idea'], ['WiscKey / BlobDB', 'Large values in a separate log; compact only keys'], ['Bw-tree', 'Latch-free B-tree with delta records'], ['In-memory DB', 'No disk encoding; durability via log/snapshots']],
      o: { note: { t: 'In-memory engines are fast because they avoid encoding to disk formats, not just because RAM is fast' } } },
    { tag: 'TRADE-OFF', n: 'Choosing', h: 'Choosing an engine',
      p: ['Write-heavy (ingest, metrics, events, messages, logs, large KV stores with many updates): an LSM engine, sized so compaction keeps up. Read-heavy OLTP with many secondary indexes and range queries, predictable latency, rich transactions: a B-tree engine. Mixed workloads: test both; many systems offer pluggable engines (MySQL InnoDB vs MyRocks, MongoDB WiredTiger with B-tree or LSM modes).', 'Measure p99 under realistic load, disk usage after a week of churn, and behaviour during compaction or checkpoints.'],
      c: ['key', 'Choose by write share, latency predictability needs and storage cost, then validate with realistic benchmarks.'],
      add: ['plot'], o: { lsm: { s: 'good', p: null }, bt: { s: 'good', p: null }, note: { t: 'L = LSM, B = B-tree: as the write share grows, LSM pulls ahead (illustrative)' } }, m: ['by workload', 'measure', 'measure', 'measure'] },
    { tag: 'CASE', n: 'MyRocks', h: 'Case: MyRocks at Facebook',
      p: ['Facebook’s user database ran on MySQL InnoDB. Storage cost and SSD wear from write amplification were the main issues. They built **MyRocks**, MySQL with RocksDB as the storage engine, and migrated: their published results reported roughly half the storage and much lower write amplification, with acceptable read performance for their access patterns.', 'The lesson is not that LSM always wins, but that the choice of engine is a lever for cost and hardware life, once the workload is understood.'],
      c: ['tip', 'Engine choice can halve storage costs for the right workload: measure before and after.'],
      o: { note: { t: 'InnoDB → MyRocks: ~2× less space, lower write amplification (Facebook, published)' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: LSM vs B-tree',
      table: [['Aspect', 'LSM-tree', 'B-tree'], ['Writes', 'Sequential, high throughput', 'Random page writes'], ['Reads', 'Several files (filters help)', 'One path, predictable'], ['Space', 'Compact, compressed', 'Fragmented pages'], ['Tail latency', 'Compaction spikes', 'Steadier (checkpoints)'], ['Transactions', 'MVCC with sequence numbers', 'Range locks on the tree'], ['Examples', 'RocksDB, Cassandra, HBase', 'InnoDB, PostgreSQL, SQLite']],
      c: ['key', 'There is no universal winner: match the engine to the write share and latency needs, then benchmark.'],
      o: { note: { t: 'Next: OLTP vs OLAP and column stores.' } } },
  ],
  code: { title: 'BASH · BENCHMARK YOUR OWN WORKLOAD', src: `# RocksDB: random writes then random reads (db_bench ships with RocksDB)
./db_bench --benchmarks=fillrandom,readrandom --num=50000000 --value_size=200 \\
           --compaction_style=0      # 0 = leveled, 1 = universal (size-tiered)
# watch: "Cumulative compaction: … write-amplify", p99 of readrandom, "Stalls(count)"

# PostgreSQL (B-tree): pgbench with a custom read/write mix
pgbench -i -s 500 bench
pgbench -c 32 -j 8 -T 600 -P 10 bench            # report latency stddev and tps

# Compare on equal hardware: throughput, p99, disk usage after 24 h of churn, CPU per op` },
  quiz: [
    ['Which engine family typically sustains higher write throughput?', ['B-trees', 'LSM-trees', 'Hash indexes on disk', 'Heap files'], 1, 'Sequential writes.'],
    ['Why can LSM-trees show p99 latency spikes?', ['Bloom filters', 'Background compaction competes for disk and CPU', 'Page splits', 'Checksums'], 1, 'Compaction interference.'],
    ['Why are B-trees often more space-consuming than leveled LSM-trees?', ['They store keys twice', 'Pages are partly empty after splits (fragmentation) and compress less', 'They need Bloom filters', 'They have no WAL'], 1, 'Fragmentation.'],
  ],
},

'oltp-olap': {
  min: 17, ref: 'DDIA ch.3 (Transaction Processing or Analytics? · Column-Oriented Storage)',
  learn: ['Distinguish OLTP and OLAP access patterns', 'Explain data warehouses and ETL/ELT', 'Model analytics with star and snowflake schemas', 'Explain column-oriented storage, compression and vectorised execution', 'Know materialised aggregates, data cubes and modern lakehouse formats'],
  met: ['Workload', 'Bytes scanned', 'Query time'],
  nodes: {
    oltp: { k: 'db', x: 150, y: 140, l: 'OLTP databases', i: 'db', sub: 'orders, users, stock', w: 200, t2: 'sql' },
    etl: { x: 420, y: 140, l: 'ETL / ELT', i: 'gear', sub: 'extract · transform · load', w: 190, t2: 'worker' },
    dw: { k: 'db', x: 720, y: 140, l: 'Data warehouse', i: 'grid', sub: 'columnar', w: 210, t2: 'warehouse' },
    fact: { k: 'chips', x: 720, y: 330, w: 380, l: 'STAR SCHEMA', c: ['fact_sales', 'dim_date', 'dim_product', 'dim_store', 'dim_customer'] },
    cols: { k: 'chips', x: 260, y: 360, w: 380, l: 'COLUMN FILES', c: ['date_key: 140101 140101 140102…', 'product_sk: 69 69 74 31…', 'quantity: 1 3 1 1…'] },
    analyst: { k: 'user', x: 960, y: 450, n: 2, l: 'Analysts', t2: 'users' },
    note: { k: 'text', x: 420, y: 470, w: 420, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Two workloads', h: 'OLTP and OLAP are different worlds',
      p: ['**Online transaction processing (OLTP)**: the application reads and writes a small number of records per request, looked up by key, at low latency, with many concurrent users: “show order 981”, “add item to cart”. **Online analytic processing (OLAP)**: a few analysts run queries that scan millions or billions of records, reading a few columns and computing aggregates: “total revenue by store and month for 2026”.', 'The patterns are so different that the storage engines that excel at one are poor at the other. Running big analytical scans on the OLTP database also hurts the latency of customer-facing transactions.'],
      c: ['key', 'OLTP: many small key-based reads and writes. OLAP: few huge scans over a few columns with aggregation.'],
      show: ['oltp', 'analyst', 'note'], table: [['Property', 'OLTP', 'OLAP'], ['Read pattern', 'Few records by key', 'Aggregate over many records'], ['Write pattern', 'Random, low latency', 'Bulk load / stream'], ['Users', 'End users via app', 'Analysts, BI, ML'], ['Data', 'Current state', 'History of events'], ['Size', 'GB–TB', 'TB–PB']], o: { note: { t: 'Running a full-history aggregate on the OLTP primary slows checkout' } }, m: ['OLTP', 'KB', 'ms'] },
    { tag: 'CONCEPT', n: 'Warehouse', h: 'The data warehouse',
      p: ['A **data warehouse** is a separate database for analytics, containing a read-only copy of data from all the OLTP systems (sales, inventory, CRM, web logs). Data is **extracted** from sources (periodic dumps or a stream of changes via CDC), **transformed** into an analysis-friendly schema and cleaned, and **loaded** into the warehouse: **ETL**. Modern cloud warehouses often load raw data first and transform inside the warehouse with SQL (**ELT**, e.g. dbt).', 'Analysts query the warehouse freely without affecting operations. Examples: Snowflake, BigQuery, Redshift, ClickHouse, Databricks SQL, and open-source engines like Apache Druid and DuckDB for embedded analytics.'],
      c: ['tip', 'Separate the analytical copy from operational systems: ETL/ELT moves and reshapes the data.'],
      add: ['etl', 'dw'], o: { dw: { s: 'good' }, note: { t: 'OLTP → (CDC/dumps) → transform → warehouse → BI / ML' } }, f: [['oltp', 'etl', 'acc2', 'extract'], ['etl', 'dw', 'good', 'load'], ['analyst', 'dw', 'acc2', 'SQL']], m: ['OLAP', 'GB–TB', 'seconds'] },
    { tag: 'CONCEPT', n: 'Star schema', h: 'Star and snowflake schemas',
      p: ['Warehouses commonly use a **star schema** (dimensional modelling). At the centre is a **fact table**: one row per event (each sale), with numeric measures (quantity, price) and foreign keys to **dimension tables** describing who, what, where, when and how: `dim_product`, `dim_store`, `dim_date`, `dim_customer`. Fact tables are enormous (billions of rows, often 100+ columns); dimension tables are wide but much smaller.', 'A **snowflake schema** further normalises dimensions into sub-dimensions (product → brand → category). Stars are simpler for analysts; snowflakes are more normalised.'],
      c: ['key', 'Facts are events with measures; dimensions describe them. Queries join a huge fact table to small dimensions.'],
      add: ['fact'], o: { fact: { hl: [0] }, note: { t: 'fact_sales(date_key, product_sk, store_sk, customer_sk, quantity, net_price, discount…)' } }, f: [['oltp', 'etl', 'acc2', ''], ['etl', 'dw', 'good', ''], ['dw', 'fact', 'dim', '']] },
    { tag: 'PROBLEM', n: 'Row storage', h: 'Problem: row storage reads every column',
      p: ['A typical analytical query touches 4 or 5 of a fact table’s 100+ columns: `SELECT date, product, SUM(quantity) … WHERE date in 2026 GROUP BY …`. In row-oriented storage, all values of one row are stored together, so the engine must load every row in full from disk, parse it, and discard 95% of the bytes.', 'Scanning a 10 TB fact table to use 400 GB of it is the bottleneck.'],
      c: ['warn', 'Row-oriented layouts make analytical scans read every column, even the 95% the query ignores.'],
      o: { dw: { s: 'bad', sub: 'row-oriented' }, note: { t: 'Need 4 of 100 columns → read 100% of 10 TB anyway' } }, m: ['OLAP', '!10 TB', '!hours'] },
    { tag: 'SOLUTION', n: 'Column storage', h: 'Column-oriented storage',
      p: ['Store all values of **each column together**, in a separate file (or block region), all in the same row order: the 23rd entry of every column file belongs to row 23. A query reads only the columns it needs. Parquet, ORC, and the internal formats of every analytical database work this way.', 'Reassembling a row means taking the k-th entry from each column file, which is fine for analytics, where few full rows are needed.'],
      c: ['key', 'Columnar: each column stored contiguously; queries read only the columns they use.'],
      add: ['cols'], o: { dw: { s: 'good', sub: 'columnar' }, cols: { hl: [0, 1, 2] }, note: { t: 'Read date_key, product_sk, quantity only → 4% of the bytes' } }, f: [['dw', 'cols', 'good', 'read 3 columns']], m: ['OLAP', '+400 GB', 'minutes'] },
    { tag: 'CONCEPT', n: 'Compression', h: 'Column compression',
      p: ['Values within a column are similar and repetitive, so columns compress extremely well. **Bitmap encoding**: for a column with few distinct values (product ids in a store’s sales), store one bitmap per distinct value with a 1 for each row having it; then **run-length encode** the bitmaps. Filters like `product_sk IN (30, 68, 69)` become bitwise ORs; `AND` across columns becomes bitwise AND.', 'Other encodings: dictionary encoding, delta encoding for sorted timestamps, frame-of-reference for numbers. Compression ratios of 10× are common, which shrinks scans further and fits more in memory.'],
      c: ['tip', 'Columns compress 10× or more; bitmaps turn filters into fast bitwise operations.'],
      table: [['Encoding', 'Best for'], ['Bitmap + run-length', 'Low-cardinality columns'], ['Dictionary', 'Repeated strings'], ['Delta', 'Sorted numbers, timestamps'], ['Frame of reference', 'Numbers in a narrow range']],
      o: { cols: { c: ['product_sk=69: 0011000100…', 'product_sk=74: 0000100000…', 'RLE: 2 zeros, 2 ones, 3 zeros, 1 one…'] }, note: { t: 'WHERE product IN (69, 74) → bitmap69 OR bitmap74' } }, m: ['OLAP', '+40 GB', '+seconds'] },
    { tag: 'THEORY', n: 'Vectorised', h: 'Theory: vectorised processing and sort order',
      p: ['The bottleneck shifts from disk to CPU and memory bandwidth. **Vectorised execution** processes compressed column chunks in tight loops that fit in the L1 cache, using SIMD instructions, avoiding per-row function calls and branch mispredictions. Operators can work directly on compressed data (bitwise ops on bitmaps).',
        '**Sort order** helps too: sort rows by the most common filter (date), then by a secondary key (product). Sorted columns compress best (long runs) and range filters skip whole blocks via min/max statistics (zone maps). Some systems (C-Store, Vertica) store several copies sorted differently, choosing the best per query.'],
      c: ['key', 'Vectorised execution over compressed, sorted columns makes analytics CPU-efficient; zone maps skip blocks.'],
      o: { note: { t: 'Sort by date → zone maps skip 11 of 12 months for a one-month query' } } },
    { tag: 'CONCEPT', n: 'Writes & cubes', h: 'Writing to column stores, and materialised aggregates',
      p: ['Column storage makes single-row writes expensive: inserting a row in the middle of sorted, compressed columns means rewriting all column files. Column stores therefore use an **LSM-like approach**: writes go to an in-memory (often row-oriented) store, which is periodically merged into the column files in bulk. Queries combine both.', '**Materialised aggregates** speed up common queries further: a **materialised view** stores a query’s result and is refreshed as data changes; a **data cube** (OLAP cube) precomputes aggregates over combinations of dimensions (sales by date × product). Cubes make some queries instant but lose the flexibility of querying raw data.'],
      c: ['tip', 'Column stores buffer writes in memory and merge in bulk; cubes and materialised views trade flexibility for speed.'],
      o: { note: { t: 'Write: in-memory store → bulk merge into columns · Cube: SUM(sales) by (date, product) precomputed' } } },
    { tag: 'CASE', n: 'Lakehouse', h: 'Case: data lakes and lakehouses',
      p: ['Many companies now land data in a **data lake** (object storage) as Parquet files, and query it with engines like Spark, Trino, Athena or DuckDB. Table formats (**Apache Iceberg**, **Delta Lake**, **Apache Hudi**) add a transaction log over the files: ACID commits, schema evolution, time travel and efficient deletes, giving warehouse-like behaviour on open files: the **lakehouse**.', 'The same columnar principles apply: partition by date, sort by common filters, keep files a few hundred MB, and compact small files.'],
      c: ['key', 'Lakehouse = columnar files on object storage + a transactional table format + any query engine.'],
      o: { dw: { sub: 'Iceberg tables on S3' }, note: { t: 'Parquet files + Iceberg metadata log → ACID, time travel, many engines' } } },
    { tag: 'CASE', n: 'Try the numbers', h: 'Case: estimating a scan',
      p: ['A fact table has 10 billion rows × 120 columns × 8 bytes ≈ 9.6 TB raw. A query reads 5 columns: 400 GB. With 10× compression: 40 GB. Partition pruning to one month of 24: ~1.7 GB. At 2 GB/s per node across 20 nodes: under a second.', 'The same query on row storage scans 9.6 TB: at 40 GB/s total, four minutes. Column pruning, compression and partition pruning multiply.'],
      c: ['tip', 'Column pruning × compression × partition pruning: each divides the bytes scanned.'],
      o: { note: { t: '9.6 TB → 400 GB (5/120 cols) → 40 GB (10×) → 1.7 GB (1/24 months)' } }, m: ['OLAP', '+1.7 GB', '+<1 s'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: analytics storage',
      table: [['Concept', 'Takeaway'], ['OLTP vs OLAP', 'Key lookups vs big aggregate scans'], ['Warehouse + ETL/ELT', 'Separate analytical copy'], ['Star schema', 'Fact table + dimensions'], ['Column storage', 'Read only needed columns'], ['Compression', 'Bitmaps, RLE, dictionary, delta'], ['Vectorised + sorted', 'CPU-efficient, block skipping'], ['Lakehouse', 'Parquet + table format on object storage']],
      c: ['key', 'For analytics: separate the workload, store by column, compress, sort and prune.'],
      o: { note: { t: 'Next: search engines and inverted indexes.' } } },
  ],
  code: { title: 'SQL · STAR SCHEMA QUERY + PARQUET WITH DUCKDB', src: `-- Classic star-schema query: revenue by month and category in 2026
SELECT d.month, p.category, SUM(f.quantity * f.net_price) AS revenue
FROM fact_sales f
JOIN dim_date d    ON d.date_key   = f.date_key
JOIN dim_product p ON p.product_sk = f.product_sk
WHERE d.year = 2026
GROUP BY d.month, p.category
ORDER BY d.month, revenue DESC;

-- DuckDB querying Parquet directly (reads only the referenced columns)
SELECT store_id, SUM(amount) FROM read_parquet('s3://lake/sales/year=2026/*/*.parquet')
WHERE ts >= '2026-11-01' GROUP BY store_id;

-- Materialised aggregate (PostgreSQL)
CREATE MATERIALIZED VIEW sales_by_day AS
  SELECT date_key, product_sk, SUM(quantity) q FROM fact_sales GROUP BY 1, 2;
REFRESH MATERIALIZED VIEW CONCURRENTLY sales_by_day;` },
  quiz: [
    ['Why is column storage better for analytics?', ['It supports transactions better', 'Queries read only the few columns they need, and columns compress well', 'It uses B-trees', 'It needs no schema'], 1, 'Less I/O.'],
    ['In a star schema, the fact table contains…', ['Descriptions of products', 'Events with measures and foreign keys to dimensions', 'Only dates', 'User passwords'], 1, 'Facts + keys.'],
    ['How do column stores handle frequent writes?', ['Update column files in place', 'Buffer in memory and merge into column files in bulk (LSM-like)', 'Reject writes', 'Use hash indexes'], 1, 'Bulk merges.'],
  ],
},

'inverted-index': {
  min: 16, ref: 'DDIA ch.3 (Full-text search and fuzzy indexes) · Manning et al. “Introduction to Information Retrieval”',
  learn: ['Build an inverted index: terms → postings lists', 'Explain analysis: tokenising, normalising, stemming', 'Rank results with TF-IDF and BM25', 'Support fuzzy search, prefixes and autocomplete', 'Scale search with segments, shards, replicas and near-real-time refresh'],
  met: ['Docs', 'Postings read', 'Query latency'],
  nodes: {
    docs: { k: 'chips', x: 180, y: 110, w: 320, l: 'DOCUMENTS', c: ['d1: Red running shoes', 'd2: Shoes for trail running', 'd3: Red winter coat'] },
    an: { x: 180, y: 300, l: 'Analyzer', i: 'cut', sub: 'tokenise · lowercase · stem', w: 210, t2: 'worker' },
    inv: { k: 'chips', x: 620, y: 200, w: 400, l: 'INVERTED INDEX (term → postings)', c: ['red → d1, d3', 'run → d1, d2', 'shoe → d1, d2', 'trail → d2', 'winter → d3', 'coat → d3'] },
    q: { k: 'user', x: 620, y: 420, n: 1, l: 'Query: “red shoes”' },
    note: { k: 'text', x: 880, y: 420, w: 220, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Search', h: 'Finding documents by words',
      p: ['A B-tree finds rows by an exact key or key range. Search needs something else: find all documents containing the words “red” and “shoes”, including “shoe” and “Red”, ranked by relevance, in milliseconds over billions of documents. Scanning every document for every query is impossibly slow.', 'Search engines (Lucene, Elasticsearch, OpenSearch, Solr) solve this with an **inverted index**: instead of document → words, store **word → documents**.'],
      c: ['key', 'An inverted index maps each term to the list of documents that contain it.'],
      show: ['docs', 'note'], o: { note: { t: 'Forward: doc → words · Inverted: word → docs' } }, m: ['3', '—', '—'] },
    { tag: 'CONCEPT', n: 'Analysis', h: 'Analysis: turning text into terms',
      p: ['Before indexing, text passes through an **analyzer**: a **tokenizer** splits text into tokens (“Red running shoes” → Red, running, shoes); **filters** normalise them: lowercase, remove stop words (“for”, “the”), **stem** words to a root (running → run, shoes → shoe) or **lemmatise** them, fold accents, add synonyms. The same analyzer runs on queries, so “Running Shoe” matches “runs shoes”.', 'Analysis is language-specific (stemming English differs from German compound splitting or tokenising Chinese) and has a large effect on search quality.'],
      c: ['tip', 'Index and query text must go through the same analysis; analysis choices decide what “matches”.'],
      add: ['an'], o: { an: { s: 'good' }, note: { t: '“Shoes for trail Running” → [shoe, trail, run]' } }, f: [['docs', 'an', 'acc2', 'text']] },
    { tag: 'CONCEPT', n: 'Postings', h: 'The inverted index and postings lists',
      p: ['For each term, the index stores a **postings list**: the sorted ids of documents containing it, often with term frequencies and positions (needed for phrase queries like “trail running”). The set of all terms (the **term dictionary**) is stored sorted, like an SSTable, with an in-memory structure to find a term quickly; Lucene uses a finite state transducer (FST), a compact automaton over the term prefixes.', 'Postings lists are compressed (delta-encode the sorted ids, then pack the small gaps into few bits) and support **skip pointers** for fast intersection.'],
      c: ['key', 'Term dictionary (sorted, FST in memory) → compressed postings lists of doc ids, frequencies and positions.'],
      add: ['inv'], o: { inv: { hl: [0, 2] }, note: { t: 'shoe → [1, 2] (gaps: 1, 1) · positions enable phrase queries' } }, f: [['an', 'inv', 'good', 'index']] },
    { tag: 'CONCEPT', n: 'Querying', h: 'Answering a query',
      p: ['“red shoes” is analysed to [red, shoe]. An AND query **intersects** the postings lists (red → 1, 3; shoe → 1, 2 → result 1); an OR query takes the union. Because lists are sorted, intersection is a linear merge; skip pointers jump over runs that cannot match, and the shortest list is processed first.', 'Phrase queries check positions; filters (category, price range) use other structures (doc values, BKD trees for numbers) and combine with the term results.'],
      c: ['tip', 'AND = intersect sorted postings; OR = union. Start with the rarest term.'],
      add: ['q'], o: { inv: { hl: [0, 2], bad: [1, 3, 4, 5] }, note: { t: 'red ∩ shoe = {d1} · OR would give {d1, d2, d3}' } }, f: [['q', 'inv', 'acc2', 'red AND shoe']], m: ['3', '+2 lists', '+ms'] },
    { tag: 'THEORY', n: 'Ranking', h: 'Theory: ranking with TF-IDF and BM25',
      p: ['Matching is not enough; results must be **ranked**. **Term frequency (TF)**: a document mentioning “shoe” five times is more about shoes. **Inverse document frequency (IDF)**: rare terms are more informative; “trail” matters more than “the”. TF-IDF multiplies them. **BM25**, the default in Lucene and Elasticsearch, refines this: term frequency saturates (the tenth occurrence adds little) and scores are normalised by document length (a short title match beats a long page that mentions the word once).',
        'Modern search combines BM25 with other signals: popularity, freshness, personalisation, learning-to-rank models, and increasingly **semantic vector search** (embeddings; Module 18), often in a hybrid.'],
      c: ['key', 'BM25 = saturating term frequency × inverse document frequency, normalised by length. The default relevance score.'],
      table: [['Signal', 'Effect'], ['Term frequency', 'More mentions → more relevant (saturating)'], ['IDF', 'Rare terms weigh more'], ['Length normalisation', 'Short focused docs preferred'], ['Boosts', 'Field weights, recency, popularity']],
      o: { note: { t: 'IDF(t) ≈ ln(1 + (N − n + 0.5)/(n + 0.5)) · BM25 adds k₁ saturation and b length normalisation' } } },
    { tag: 'CONCEPT', n: 'Fuzzy', h: 'Fuzzy search, prefixes and autocomplete',
      p: ['Users misspell (“shoos”). **Fuzzy queries** find terms within an **edit distance** (Levenshtein distance 1 = one insertion, deletion or substitution) of the query term. Lucene builds a **Levenshtein automaton** and intersects it with the FST of the term dictionary, so it does not compare against every term. **Prefix queries** (“sho*”) and **autocomplete** walk the sorted term dictionary or use dedicated structures (edge n-grams, completion suggesters; Module 15 designs autocomplete at scale).', 'n-gram indexes also support substring matching at the cost of a much larger index.'],
      c: ['tip', 'Fuzzy matching intersects a Levenshtein automaton with the term dictionary instead of scanning terms.'],
      o: { note: { t: '“shoos” ~1 → {shoe, shoo…} · “sho*” → walk terms with prefix sho' } } },
    { tag: 'CONCEPT', n: 'Segments', h: 'Indexing at speed: segments and refresh',
      p: ['Lucene indexes are **log-structured**: new documents are buffered in memory and periodically written as a new immutable **segment** (its own mini inverted index). Searches query all segments and merge results; background **merging** combines small segments, purging deleted documents (which are only marked deleted in place). Updates are delete + re-add.', 'Making a new segment visible is a **refresh** (Elasticsearch default: every 1 s), so search is **near-real-time**: a document is searchable about a second after indexing. A translog (WAL) provides durability between commits.'],
      c: ['key', 'Search indexes are LSM-like: immutable segments, background merges, near-real-time refresh, a translog for durability.'],
      o: { inv: { c: ['segment 1 (merged)', 'segment 7', 'segment 8 (new, 1 s old)'], hl: [2], bad: [] }, note: { t: 'index → buffer → refresh (1 s) → searchable · merge segments in background' } } },
    { tag: 'CONCEPT', n: 'Scaling', h: 'Scaling search: shards and replicas',
      p: ['An Elasticsearch index is split into **shards** (each a Lucene index) spread across nodes; documents are routed by a hash of their id. A query is **scattered** to one copy of every shard, each returns its top results, and a coordinator **gathers** and merges them (Module 07: partitioned secondary indexes). **Replica** shards provide availability and extra read throughput.', 'Because every query hits every shard, too many small shards waste resources, and one slow shard slows every query (tail latency amplification again). Typical shard sizes are tens of GB.'],
      c: ['warn', 'Every search query fans out to all shards: shard count and the slowest shard drive latency.'],
      o: { note: { t: 'query → 10 shards in parallel → top-k each → merge → top-k overall' } }, m: ['1B', 'per shard', '+50 ms'] },
    { tag: 'CASE', n: 'Feeding search', h: 'Case: keeping the search index in sync',
      p: ['Search indexes are **derived data**: the system of record is the database. The robust pattern streams changes from the database (CDC or an outbox, Module 11/13) to an indexer that writes to Elasticsearch, with retries and idempotent upserts keyed by document id and version. Writing to both the database and the index from application code (**dual writes**) risks the two diverging when one write fails.', 'To change analysis or mappings, build a new index from the source of truth in the background and switch an alias atomically.'],
      c: ['tip', 'Search is a derived view: feed it from the database’s change stream, rebuild behind an alias to change mappings.'],
      o: { note: { t: 'DB → CDC → indexer → ES (upsert by id+version) · reindex → swap alias' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: inverted indexes and search',
      table: [['Concept', 'Takeaway'], ['Inverted index', 'term → postings (doc ids, freqs, positions)'], ['Analysis', 'Tokenise, normalise, stem (same for queries)'], ['Query', 'Intersect/union sorted postings'], ['Ranking', 'BM25 + other signals'], ['Fuzzy/prefix', 'Automata over the term dictionary'], ['Segments', 'LSM-like, NRT refresh, merges'], ['Scale', 'Shards (scatter-gather) + replicas']],
      c: ['key', 'Search engines are inverted indexes built like LSM-trees, ranked with BM25, scaled by scatter-gather.'],
      o: { note: { t: 'Next module: replication.' } } },
  ],
  code: { title: 'PYTHON · A TINY INVERTED INDEX WITH BM25', src: `import math, re
from collections import Counter, defaultdict

STOP = {"for", "the", "a", "of"}
def analyze(text):                                     # tokenise, lowercase, crude stemming
    return [re.sub(r"(ing|s)$", "", t) for t in re.findall(r"[a-z]+", text.lower()) if t not in STOP]

docs = {1: "Red running shoes", 2: "Shoes for trail running", 3: "Red winter coat"}
index, lengths = defaultdict(dict), {}
for d, text in docs.items():
    terms = analyze(text); lengths[d] = len(terms)
    for t, tf in Counter(terms).items(): index[t][d] = tf            # postings with term frequency

def bm25(query, k1=1.2, b=0.75):
    N, avg = len(docs), sum(lengths.values()) / len(docs)
    scores = Counter()
    for t in analyze(query):
        post = index.get(t, {}); n = len(post)
        idf = math.log(1 + (N - n + 0.5) / (n + 0.5))
        for d, tf in post.items():
            scores[d] += idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * lengths[d] / avg))
    return scores.most_common()

print(bm25("red shoes"))   # d1 first: contains both terms` },
  quiz: [
    ['An inverted index maps…', ['Documents to words', 'Terms to the documents containing them', 'Keys to byte offsets', 'Rows to columns'], 1, 'Postings lists.'],
    ['Why must queries use the same analyzer as indexing?', ['For speed', 'So query terms normalise the same way (case, stems) and match indexed terms', 'For compression', 'For security'], 1, 'Consistency of terms.'],
    ['In BM25, IDF gives more weight to…', ['Common terms', 'Rare terms', 'Long documents', 'Stop words'], 1, 'Rare terms are informative.'],
  ],
},
};
