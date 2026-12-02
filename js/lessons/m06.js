// Module 06 · Replication (DDIA ch.5). Original text; books cited as further reading.
export default {
'leader-follower': {
  min: 17, ref: 'DDIA ch.5 (Leaders and Followers)',
  learn: ['Explain why we replicate: latency, availability, read throughput', 'Describe leader-based replication and the replication log', 'Compare synchronous, asynchronous and semi-synchronous replication', 'Add a new follower without downtime', 'Handle follower and leader failure, and the dangers of failover'],
  met: ['Write latency', 'Durability on leader loss', 'Read capacity'],
  nodes: {
    c: { k: 'user', x: 90, y: 250, n: 2, l: 'Clients' },
    leader: { k: 'db', x: 380, y: 250, l: 'Leader', i: 'db', sub: 'accepts writes', w: 180, t2: 'sql' },
    f1: { k: 'db', x: 720, y: 120, l: 'Follower 1', i: 'db', sub: 'sync', w: 170, t2: 'sql' },
    f2: { k: 'db', x: 720, y: 260, l: 'Follower 2', i: 'db', sub: 'async', w: 170, t2: 'sql' },
    f3: { k: 'db', x: 720, y: 400, l: 'Follower 3 (new)', i: 'db', sub: 'catching up', w: 190, t2: 'sql' },
    log: { k: 'chips', x: 380, y: 430, w: 360, l: 'REPLICATION LOG', c: ['LSN 1001 INSERT', '1002 UPDATE', '1003 DELETE', '1004 UPDATE'] },
    note: { k: 'text', x: 380, y: 80, w: 380, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Why replicate', h: 'Why keep copies on several machines?',
      p: ['**Replication** keeps a copy of the same data on multiple machines connected by a network. Three reasons: keep data **geographically close** to users (lower latency); keep the system working when some machines fail (**availability**); and scale out the number of machines that can serve **reads** (throughput).', 'If the data never changed, replication would be trivial: copy it once. All the difficulty lies in handling **changes**. This module covers the three main algorithms (single-leader, multi-leader, leaderless) and the consistency problems that come with each.'],
      c: ['key', 'Replication: same data on several nodes, for latency, availability and read scaling. The hard part is propagating changes.'],
      show: ['c', 'leader', 'note'], o: { note: { t: 'One copy: one failure loses everything; one location serves everyone; one machine serves all reads' } }, f: [['c', 'leader', 'acc2', 'reads + writes']], m: ['5 ms', '!lost', '!1 node'] },
    { tag: 'CONCEPT', n: 'Leader-based', h: 'Leader-based (primary-replica) replication',
      p: ['One replica is designated the **leader** (primary, master). Clients send all **writes** to it; it writes locally and then sends the change to all **followers** (replicas, secondaries) as part of a **replication log** or change stream. Each follower applies the changes in the same order. **Reads** can go to the leader or to any follower.', 'This is built into PostgreSQL (streaming replication), MySQL, Oracle Data Guard, SQL Server, MongoDB, RethinkDB, and message brokers such as Kafka and RabbitMQ quorum queues.'],
      c: ['key', 'Single leader takes all writes and streams an ordered change log; followers apply it and can serve reads.'],
      add: ['f1', 'f2', 'log'], o: { leader: { s: 'good' }, f2: { sub: 'async' }, note: { t: 'Writes → leader → replication log → followers (same order)' } }, f: [['c', 'leader', 'acc2', 'writes'], ['leader', 'f1', 'good', 'log stream'], ['leader', 'f2', 'good', 'log stream'], ['c', 'f2', 'acc2', 'reads']], m: ['5 ms', '?', '+3 nodes'] },
    { tag: 'CONCEPT', n: 'Sync vs async', h: 'Synchronous vs asynchronous replication',
      p: ['With **synchronous** replication the leader waits until a follower confirms it has received the write before reporting success. The follower is guaranteed to have an up-to-date copy, but if it is slow or down, writes block. With **asynchronous** replication the leader reports success immediately; followers may lag, and if the leader fails, acknowledged writes not yet replicated are **lost**.', 'In practice, making all followers synchronous is impractical (one slow node halts all writes). The common compromise is **semi-synchronous**: one follower is synchronous, the rest asynchronous; if the synchronous one is slow, another is promoted to synchronous. This guarantees an up-to-date copy on at least two nodes.'],
      c: ['warn', 'Asynchronous replication can lose acknowledged writes on leader failure. Semi-synchronous keeps at least one up-to-date copy.'],
      table: [['Mode', 'Write latency', 'Durability if leader dies', 'Availability'], ['Synchronous (all)', 'Slowest follower', 'No loss', 'Any follower blocks writes'], ['Semi-synchronous', '+1 RTT', 'At least one current copy', 'Good'], ['Asynchronous', 'Local only', 'Recent writes may be lost', 'Best']],
      o: { f1: { s: 'good', p: 'sync ack' }, f2: { s: 'hot', p: 'lag 300 ms' }, note: { t: 'Commit waits for F1 (sync) only; F2 is async and may lag' } }, f: [['c', 'leader', 'acc2', 'write'], ['leader', 'f1', 'good', 'wait for ack'], ['leader', 'f2', 'dim', 'async']], m: ['+6 ms (+1 RTT)', '+≥2 copies', '3 nodes'] },
    { tag: 'CONCEPT', n: 'New follower', h: 'Setting up a new follower without downtime',
      p: ['You cannot simply copy the data files while writes continue: the copy would be inconsistent. Instead: 1) take a **consistent snapshot** of the leader (without locking; most databases can do this, e.g. `pg_basebackup`, Percona XtraBackup); 2) copy it to the new follower; 3) the follower connects to the leader and requests all changes since the snapshot, identified by its exact **position in the replication log** (PostgreSQL LSN, MySQL binlog coordinates or GTID); 4) once it has processed the backlog, it has **caught up** and continues streaming.', 'The same procedure rebuilds a failed follower and seeds a replica in a new region.'],
      c: ['tip', 'Snapshot + log position + catch-up: add replicas while the leader keeps serving writes.'],
      add: ['f3'], o: { f3: { s: 'hot', p: 'replaying from LSN 1001' }, log: { hl: [0, 1, 2, 3] }, note: { t: 'snapshot @LSN 1000 → copy → stream from 1001 → caught up' } }, f: [['leader', 'f1', 'good', ''], ['leader', 'f2', 'good', ''], ['leader', 'f3', 'acc2', 'snapshot + backlog']] },
    { tag: 'CONCEPT', n: 'Follower failure', h: 'Follower failure: catch-up recovery',
      p: ['A follower keeps a log of the changes it has received. If it crashes or is disconnected, it knows the last transaction it processed; on reconnecting it requests everything after that position and catches up. Easy.', 'Only if the leader has already discarded the log segments the follower needs (because they were retained too briefly) must the follower be rebuilt from a snapshot. Leaders keep enough log, or use replication slots that hold log for each follower (with a risk of filling the leader’s disk if a follower never returns).'],
      c: ['tip', 'Followers resume from their last log position. Retain enough log on the leader, but cap it so a dead follower cannot fill the disk.'],
      o: { f2: { s: 'bad', badge: 'DOWN' }, f3: { s: 'good', p: null }, note: { t: 'F2 down 10 min → reconnect → request from its last LSN → caught up' } }, f: [['leader', 'f1', 'good', ''], ['leader', 'f3', 'good', '']] },
    { tag: 'PROBLEM', n: 'Leader failure', h: 'Leader failure: failover',
      p: ['If the leader dies, a follower must be **promoted**, clients reconfigured to send writes to it, and the other followers must follow it. This is **failover**, manual or automatic. Automatic failover: 1) **detect** the failure, usually by timeout (no heartbeat for, say, 30 s); 2) **choose** a new leader, ideally the most up-to-date follower, by election or by a controller (a consensus problem, Module 09); 3) **reconfigure** the system so clients and followers use the new leader, and ensure the old leader, if it returns, becomes a follower.', 'Each step is full of traps.'],
      c: ['warn', 'Failover = detect, elect, reconfigure. Every step can go wrong.'],
      o: { f2: { s: '', badge: null }, leader: { s: 'bad', badge: 'DEAD' }, f1: { s: 'good', badge: 'PROMOTED' }, note: { t: 'Heartbeat timeout → promote most up-to-date follower → repoint clients' } }, f: [['c', 'f1', 'acc2', 'writes now'], ['f1', 'f2', 'good', ''], ['f1', 'f3', 'good', '']], m: ['outage ~30 s', '?', '3 nodes'] },
    { tag: 'THEORY', n: 'Failover traps', h: 'Theory: what goes wrong in failover',
      p: ['**Lost writes**: with async replication, the new leader may lack writes the old one acknowledged; when the old leader rejoins, its extra writes conflict and are usually **discarded**, violating durability. Worse, if other systems already used them: in a GitHub incident, an out-of-date MySQL follower was promoted and reused auto-increment primary keys already used by the old leader; those keys were also stored in Redis, so private data was disclosed to the wrong users.',
        '**Split brain**: two nodes both believe they are leader and both accept writes, corrupting data. Protection requires **fencing** (shutting down or isolating the old leader, “STONITH”), and done carelessly can shut down both. **Timeout choice**: too long means slow recovery; too short means unnecessary failovers during load spikes or network glitches, which add load and can cascade.'],
      c: ['warn', 'Failover can discard acknowledged writes, create split brain, and trigger on false alarms. Many teams prefer manual failover for this reason.'],
      table: [['Trap', 'Consequence', 'Mitigation'], ['Async lag on promotion', 'Lost acknowledged writes', 'Semi-sync, choose most current follower'], ['Old leader returns', 'Split brain', 'Fencing tokens, STONITH, epochs'], ['Timeout too short', 'Needless failovers', 'Tune, require quorum agreement'], ['External systems used lost data', 'Inconsistency, data leaks', 'Do not reuse ids; reconcile']],
      o: { leader: { s: 'hot', badge: 'BACK?' }, note: { t: 'Two leaders accepting writes = split brain → need fencing' } } },
    { tag: 'CONCEPT', n: 'Log formats', h: 'How the replication log is implemented',
      p: ['**Statement-based**: send each SQL statement (`UPDATE … SET x = x + 1`). Compact, but nondeterministic functions (`NOW()`, `RAND()`), auto-increments and side effects can diverge across replicas. **Write-ahead log shipping**: send the storage engine’s low-level WAL (PostgreSQL, Oracle). Exact, but tied to the engine’s on-disk format, so leader and followers usually must run the same version (making zero-downtime upgrades harder). **Logical (row-based) log**: describe changes per row (inserted row values, key + new values for updates, key for deletes); MySQL binlog in row mode. Decoupled from storage internals and easy for external systems to parse (**change data capture**, Module 11).', '**Trigger-based** replication runs application code on change (Oracle GoldenGate, Bucardo), flexible but slower and more fragile.'],
      c: ['key', 'Row-based logical logs decouple replication from engine internals and power CDC; WAL shipping ties versions together.'],
      table: [['Method', 'Pros', 'Cons'], ['Statement-based', 'Compact', 'Nondeterminism'], ['WAL shipping', 'Exact, simple', 'Same engine version required'], ['Logical (row)', 'Version-independent, CDC-friendly', 'Larger for bulk updates'], ['Trigger-based', 'Flexible', 'Overhead, fragile']],
      o: { leader: { s: 'good', badge: null }, f1: { badge: null }, note: { t: 'Row event: UPDATE users id=42 SET email=ada@new (logical)' } } },
    { tag: 'CASE', n: 'Postgres HA', h: 'Case: a typical HA PostgreSQL setup',
      p: ['A primary in zone A, a **synchronous standby** in zone B (`synchronous_standby_names = ANY 1 (b, c)`), an asynchronous replica in zone C for reads and reporting. A cluster manager (Patroni with etcd, or a managed service) holds a **leader lease** in a consensus store; only the lease holder may act as primary, which prevents split brain. Clients connect through a proxy or DNS name that always points at the current primary.', 'Failover takes 10–30 s; with ANY 1 synchronous standby, no acknowledged write is lost when the primary dies.'],
      c: ['tip', 'Production HA = semi-sync standby + leader lease in a consensus store + a stable client endpoint.'],
      o: { note: { t: 'Patroni + etcd lease · sync standby (zone B) · async replica (zone C) · VIP/proxy' } }, f: [['c', 'leader', 'acc2', 'via proxy'], ['leader', 'f1', 'good', 'sync'], ['leader', 'f2', 'dim', 'async']], m: ['+1 RTT', '+no loss', '3 nodes'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: single-leader replication',
      table: [['Concept', 'Takeaway'], ['Leader/follower', 'One writer, ordered change log'], ['Sync vs async', 'Durability vs latency/availability'], ['Semi-sync', 'One synchronous follower, rest async'], ['New follower', 'Snapshot + log position + catch-up'], ['Failover', 'Detect, elect, reconfigure; beware lost writes, split brain'], ['Log formats', 'Statement, WAL, logical row-based, trigger']],
      c: ['key', 'Single-leader replication is simple and common; its sharp edges are lag and failover.'],
      o: { note: { t: 'Next: what clients see when followers lag.' } } },
  ],
  code: { title: 'SQL · POSTGRESQL REPLICATION', src: `-- On the primary: at least one synchronous standby among b and c (semi-sync)
ALTER SYSTEM SET synchronous_standby_names = 'ANY 1 (standby_b, standby_c)';
ALTER SYSTEM SET synchronous_commit = 'on';          -- wait for the standby's flush
SELECT pg_reload_conf();

-- Watch followers and their lag
SELECT application_name, state, sync_state,
       pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) AS bytes_behind,
       replay_lag
FROM pg_stat_replication;

-- New follower (shell): snapshot + stream from the snapshot's WAL position
-- pg_basebackup -h primary -D /var/lib/postgresql/data -R -X stream -C -S standby_c` },
  quiz: [
    ['What is lost when an asynchronously replicated leader fails?', ['Nothing', 'Acknowledged writes not yet replicated to the promoted follower', 'All data', 'Only reads'], 1, 'Durability gap.'],
    ['How is a new follower added without downtime?', ['Copy data files while writing', 'Consistent snapshot + replay the log from the snapshot’s position', 'Stop writes', 'Rebuild the leader'], 1, 'Snapshot + catch-up.'],
    ['What is split brain?', ['A slow follower', 'Two nodes both acting as leader and accepting writes', 'A corrupted log', 'A network split with no leader'], 1, 'Needs fencing.'],
  ],
},

'replication-lag': {
  min: 16, ref: 'DDIA ch.5 (Problems with Replication Lag)',
  learn: ['Explain eventual consistency and replication lag', 'Provide read-your-writes (read-after-write) consistency', 'Provide monotonic reads', 'Provide consistent prefix reads', 'Know when to escalate to transactions or stronger guarantees'],
  met: ['Lag', 'Anomaly', 'Guarantee'],
  nodes: {
    u: { k: 'user', x: 90, y: 260, n: 1, l: 'User Ada' },
    leader: { k: 'db', x: 380, y: 150, l: 'Leader', i: 'db', w: 160, t2: 'sql' },
    f1: { k: 'db', x: 700, y: 150, l: 'Follower 1', i: 'db', sub: 'lag 20 ms', w: 170, t2: 'sql' },
    f2: { k: 'db', x: 700, y: 360, l: 'Follower 2', i: 'db', sub: 'lag 4 s', w: 170, t2: 'sql' },
    lb: { x: 380, y: 360, l: 'Read router', i: 'route', sub: 'picks a replica', w: 170, t2: 'lb' },
    note: { k: 'text', x: 380, y: 470, w: 420, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Read scaling', h: 'Read-scaling with asynchronous followers',
      p: ['A read-heavy site adds many followers and spreads reads across them: the **read-scaling** architecture. It only works with asynchronous replication (synchronous replication to many followers would make writes unreliable). But asynchronous followers lag behind the leader: usually by milliseconds, but under load or network trouble by seconds or minutes.', 'If you stop writing, followers eventually catch up and agree with the leader: **eventual consistency**. “Eventually” has no bound. This lesson covers the anomalies users see during lag, and the guarantees that fix them.'],
      c: ['key', 'Async followers are eventually consistent: reads can return stale data, with no upper bound on lag.'],
      show: ['u', 'leader', 'f1', 'f2', 'lb', 'note'], o: { note: { t: 'Lag is normally ~ms; under load, seconds or minutes' } }, f: [['u', 'leader', 'acc2', 'writes'], ['u', 'lb', 'acc2', 'reads'], ['lb', 'f1', 'good', ''], ['lb', 'f2', 'good', ''], ['leader', 'f1', 'dim', 'async'], ['leader', 'f2', 'dim', 'async']], m: ['20 ms–4 s', 'none yet', 'eventual'] },
    { tag: 'PROBLEM', n: 'Own write missing', h: 'Anomaly 1: “I just posted it and it’s gone”',
      p: ['Ada submits a comment (write to the leader), then the page reloads and reads from Follower 2, which is 4 s behind. Her comment is missing; she thinks it was lost and posts again. Other users seeing the comment a little later is fine; the author not seeing her own write is not.', 'This violates **read-after-write consistency** (also called read-your-writes).'],
      c: ['warn', 'Users must see their own writes immediately, even if others see them a bit later.'],
      o: { f2: { s: 'bad', p: 'comment not here yet' }, note: { t: 'Write to leader at t=0 · read from F2 (4 s lag) at t=0.2 s → own comment missing' } }, f: [['u', 'leader', 'acc2', '1 post comment'], ['u', 'lb', 'acc2', '2 reload'], ['lb', 'f2', 'bad', 'stale']], m: ['4 s', '!lost own write', 'eventual'] },
    { tag: 'SOLUTION', n: 'Read-your-writes', h: 'Fix: read-after-write consistency',
      p: ['Techniques: read things the user may have modified **from the leader** (e.g. always read your own profile from the leader); or, for **a time window** after a user’s write (say, 10 s), route that user’s reads to the leader; or have the client remember the **timestamp or log position** (LSN) of its last write and only read from replicas that have applied at least that position (otherwise wait or try another replica).', 'Cross-device read-your-writes (write on phone, read on laptop) needs the position stored centrally (not in one device’s memory) and both devices routed consistently, which is harder across data centres.'],
      c: ['tip', 'Track the user’s last write position (LSN/timestamp) and read only from replicas that have caught up to it.'],
      o: { f2: { s: '', p: null }, lb: { s: 'good', sub: 'min LSN = 1042 → F1' }, note: { t: 'Client sends “need ≥ LSN 1042” → router picks F1 (caught up) or the leader' } }, f: [['u', 'lb', 'acc2', 'read (LSN ≥ 1042)'], ['lb', 'f1', 'good', 'caught up']], d: ['+ Track last-write position per user', '+ Route reads by replica position'], m: ['4 s', '+none', 'read-your-writes'] },
    { tag: 'PROBLEM', n: 'Time travel', h: 'Anomaly 2: moving backward in time',
      p: ['Ada reloads the comment thread twice. The first read hits Follower 1 (fresh) and shows a new reply from Bob. The second read hits Follower 2 (lagging) and the reply has vanished. Data appears to go **backward in time**, which is very confusing.', 'This violates **monotonic reads**: once a user has seen data at some point in time, they should not later see an older state.'],
      c: ['warn', 'Reading from different replicas on successive requests can make data disappear and reappear.'],
      o: { f1: { s: 'good', p: 'has Bob’s reply' }, f2: { s: 'bad', p: 'no reply yet' }, lb: { s: '', sub: 'round robin' }, note: { t: 'Read 1 → F1: reply visible · Read 2 → F2: reply gone' } }, f: [['u', 'lb', 'acc2', 'reads'], ['lb', 'f1', 'good', 'read 1'], ['lb', 'f2', 'bad', 'read 2']], m: ['4 s', '!time travel', 'eventual'] },
    { tag: 'SOLUTION', n: 'Monotonic reads', h: 'Fix: monotonic reads',
      p: ['Make each user always read from the **same replica**, for example by hashing the user id to choose a replica (sticky routing), with a new choice only if that replica fails. Or track the highest position each user has seen and never read from a replica behind it.', 'Monotonic reads is weaker than strong consistency but stronger than eventual consistency: you may see old data, but never data older than what you already saw.'],
      c: ['tip', 'Pin each user to one replica (hash of user id), or track the newest position they have seen.'],
      o: { lb: { s: 'good', sub: 'hash(user) → F1' }, f2: { s: '', p: null }, note: { t: 'Same user → same replica → time never goes backward for them' } }, f: [['u', 'lb', 'acc2', 'reads'], ['lb', 'f1', 'good', 'always F1']], m: ['4 s', '+none', 'monotonic reads'] },
    { tag: 'PROBLEM', n: 'Causality', h: 'Anomaly 3: answers before questions',
      p: ['Mr Poons asks, “How far into the future can you see, Mrs Cake?” Mrs Cake replies, “About ten seconds usually, Mr Poons.” An observer reads from partitions that lag differently and sees the **answer before the question**. Each write is consistent on its own, but their **causal order** is broken.', 'This happens especially in partitioned (sharded) databases, where different partitions replicate independently and there is no global ordering of writes.'],
      c: ['warn', 'Independent partitions can reveal effects before their causes.'],
      o: { note: { t: 'Partition A (question) lags; partition B (answer) is fresh → observer sees the answer first' }, f1: { sub: 'partition B (fresh)' }, f2: { sub: 'partition A (lag 4 s)' } }, f: [['lb', 'f1', 'good', 'answer'], ['lb', 'f2', 'bad', 'question (missing)']], m: ['4 s', '!causality broken', 'eventual'] },
    { tag: 'SOLUTION', n: 'Consistent prefix', h: 'Fix: consistent prefix reads',
      p: ['**Consistent prefix reads**: if a sequence of writes happens in a certain order, anyone reading them sees them in that order. Solutions: write causally related data to the **same partition** (so one log orders it); or track causal dependencies explicitly (the “happens-before” relationship, Module 06 lesson 4 and Module 09) and delay showing a write until its dependencies are visible.', 'Databases offering **causal consistency** do this tracking automatically.'],
      c: ['tip', 'Keep causally related writes in one partition, or use a database that tracks causal dependencies.'],
      o: { f1: { sub: 'same partition for the thread' }, f2: { sub: '' }, note: { t: 'All messages of a conversation in one partition → one ordered log' } }, f: [['lb', 'f1', 'good', 'question → answer in order']], m: ['4 s', '+none', 'consistent prefix'] },
    { tag: 'THEORY', n: 'Guarantees ladder', h: 'Theory: a ladder of guarantees',
      p: ['These are client-centric consistency guarantees, from the Bayou system’s **session guarantees**: read-your-writes, monotonic reads, writes-follow-reads, monotonic writes. Together they give **causal consistency** within a session. Above them sits **linearizability** (Module 09): the system behaves as if there were a single copy, and every read sees the latest write.', 'Stronger guarantees cost latency and availability. The pragmatic approach: decide per feature what anomalies users can tolerate, and add only the guarantees that matter. Pretending that async replication is synchronous is the classic mistake.'],
      c: ['key', 'Choose guarantees per feature: eventual < monotonic/read-your-writes < causal < linearizable. Each step up costs more.'],
      table: [['Guarantee', 'Prevents', 'Typical mechanism'], ['Eventual', 'Nothing (only convergence)', 'Async replication'], ['Read-your-writes', 'Own write missing', 'Leader reads / LSN tracking'], ['Monotonic reads', 'Going back in time', 'Sticky replica'], ['Consistent prefix', 'Effect before cause', 'Same partition / causal tracking'], ['Linearizable', 'Any stale read', 'Consensus / single leader reads']],
      o: { note: { t: 'Do not pretend async replication is synchronous: design for lag explicitly' } } },
    { tag: 'CASE', n: 'Social app', h: 'Case: a social app’s read routing',
      p: ['Profile edits and new posts: read-your-writes for 15 s via an LSN cookie. Feed and comment pages: monotonic reads via user-pinned replicas. Message threads: one partition per conversation for consistent prefix. Payments and settings that gate security: always from the leader. Monitoring alerts when replica lag exceeds 5 s, and the router removes replicas lagging more than 30 s from rotation.', 'Most users never notice lag because the guarantees that matter to them are in place.'],
      c: ['tip', 'Combine guarantees per feature and evict badly lagging replicas from read rotation.'],
      o: { note: { t: 'Lag alert at 5 s · evict replica from rotation at 30 s · strict reads on leader' } }, m: ['≤ 5 s', 'none visible', 'per feature'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: replication lag',
      table: [['Anomaly', 'Guarantee', 'Fix'], ['Own write missing', 'Read-your-writes', 'Leader reads for a window / LSN tracking'], ['Data goes backward', 'Monotonic reads', 'Pin user to a replica'], ['Answer before question', 'Consistent prefix', 'Same partition / causal tracking'], ['Any staleness', 'Linearizability', 'Read from leader / consensus']],
      c: ['key', 'Lag is unavoidable with async followers; give users the guarantees they would notice missing.'],
      o: { note: { t: 'Next: multi-leader replication.' } } },
  ],
  code: { title: 'PYTHON · READ-YOUR-WRITES WITH LSN TRACKING', src: `# After a write, remember the leader's WAL position for this user (e.g. in a cookie or session)
def write_comment(user, text):
    with leader.transaction() as tx:
        tx.execute("INSERT INTO comments (user_id, body) VALUES (%s, %s)", user.id, text)
        lsn = tx.scalar("SELECT pg_current_wal_lsn()")
    session[user.id]["min_lsn"] = lsn

def read_comments(user, thread):
    need = session[user.id].get("min_lsn")
    for replica in replicas_for(user):                     # sticky order -> monotonic reads
        if need is None or replica.scalar("SELECT pg_last_wal_replay_lsn() >= %s", need):
            return replica.query("SELECT * FROM comments WHERE thread_id = %s", thread)
    return leader.query("SELECT * FROM comments WHERE thread_id = %s", thread)   # fallback` },
  quiz: [
    ['Which guarantee ensures a user sees their own just-submitted data?', ['Monotonic reads', 'Read-after-write (read-your-writes)', 'Consistent prefix', 'Eventual consistency'], 1, 'Own writes visible.'],
    ['How do you prevent data from appearing to go backward in time across reloads?', ['Synchronous replication', 'Monotonic reads: route each user to the same replica', 'More replicas', 'Bigger caches'], 1, 'Sticky replica.'],
    ['Consistent prefix reads prevent…', ['Lost writes', 'Seeing an effect before its cause', 'Split brain', 'Slow reads'], 1, 'Order preserved.'],
  ],
},

'multi-leader': {
  min: 16, ref: 'DDIA ch.5 (Multi-Leader Replication)',
  learn: ['Explain multi-leader replication and its use cases', 'Recognise write conflicts and why they arise', 'Avoid, converge or resolve conflicts', 'Compare replication topologies (circular, star, all-to-all)', 'Know offline-first and collaborative editing as multi-leader systems'],
  met: ['Write latency (EU user)', 'Conflicts', 'Region failure'],
  nodes: {
    us: { k: 'db', x: 220, y: 200, l: 'Leader · us-east', i: 'db', w: 190, t2: 'sql' },
    eu: { k: 'db', x: 780, y: 200, l: 'Leader · eu-west', i: 'db', w: 190, t2: 'sql' },
    ap: { k: 'db', x: 500, y: 420, l: 'Leader · ap-south', i: 'db', w: 190, t2: 'sql' },
    uu: { k: 'user', x: 220, y: 60, n: 1, l: 'US user' },
    ue: { k: 'user', x: 780, y: 60, n: 1, l: 'EU user' },
    note: { k: 'text', x: 500, y: 230, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Why more leaders', h: 'Why allow more than one leader?',
      p: ['With a single leader in us-east, every write from Europe crosses the Atlantic, and if us-east fails, writes stop until failover. **Multi-leader** (active-active, master-master) replication lets each data centre have its own leader: writes are processed locally and replicated **asynchronously** to the other leaders.', 'Benefits: local write latency in every region, tolerance of a data-centre outage without failover, and tolerance of slow or unreliable links between regions.'],
      c: ['key', 'Multi-leader: a leader per data centre, local writes, async replication between leaders.'],
      show: ['us', 'eu', 'uu', 'ue', 'note'], o: { note: { t: 'EU writes stay in EU (5 ms) instead of crossing to us-east (80 ms)' } }, f: [['uu', 'us', 'acc2', 'local write'], ['ue', 'eu', 'acc2', 'local write'], ['us', 'eu', 'dim', 'async'], ['eu', 'us', 'dim', 'async']], m: ['+5 ms', '0', '+survives'] },
    { tag: 'CONCEPT', n: 'Use cases', h: 'Where multi-leader appears',
      p: ['**Multi-datacentre operation** (Tungsten, BDR for PostgreSQL, MySQL Group Replication in multi-primary mode, cloud “global tables”). **Clients with offline operation**: a calendar app on your phone, laptop and tablet; each device is a leader with its local database, and changes sync when online; the replication lag can be days (CouchDB/PouchDB, mobile sync engines). **Collaborative editing**: Google Docs or Figma; each user’s local edit applies immediately and is replicated to others.', 'All share the defining problem: concurrent writes to the same data on different leaders.'],
      c: ['tip', 'Offline-first apps and real-time collaboration are multi-leader replication with extreme lag.'],
      table: [['Use case', 'Leaders', 'Lag'], ['Multi-region DB', 'One per region', 'ms–s'], ['Offline-capable app', 'Each device', 'minutes–days'], ['Collaborative editor', 'Each user’s client', 'ms']],
      o: { note: { t: 'Phone, laptop, tablet = three leaders for your calendar' } } },
    { tag: 'PROBLEM', n: 'Conflicts', h: 'Problem: write conflicts',
      p: ['A wiki page titled “A”. User 1 changes the title to “B” on the US leader; at the same time user 2 changes it to “C” on the EU leader. Both writes succeed locally. When the changes replicate, each leader sees a conflict. With a single leader this could not happen: the second write would wait or fail. Here the conflict is only detected **asynchronously**, later, when the user is no longer around to resolve it.', 'Making conflict detection synchronous (wait for the other leaders) would remove the main advantage of multi-leader.'],
      c: ['warn', 'Multi-leader replication creates conflicts that are detected only after both writes succeeded.'],
      add: ['ap'], o: { us: { s: 'bad', p: 'title = B' }, eu: { s: 'bad', p: 'title = C' }, note: { t: 'Both accepted locally · replicate → which title wins?' } }, f: [['us', 'eu', 'bad', 'B'], ['eu', 'us', 'bad', 'C']], m: ['5 ms', '!1', 'survives'] },
    { tag: 'SOLUTION', n: 'Avoidance', h: 'Strategy 1: conflict avoidance',
      p: ['The simplest strategy: make sure all writes for a given record go through the **same leader**. For example, each user has a “home” data centre and all their edits go there; from the user’s point of view it behaves like single-leader. This is the most frequently recommended approach.', 'It breaks down when the home must change (the user moves, or the data centre fails), and for data that many users edit concurrently.'],
      c: ['tip', 'Route all writes for a record to one home leader: most conflicts never happen.'],
      o: { us: { s: 'good', p: 'home of page A' }, eu: { s: '', p: 'forwards edits of A to us' }, note: { t: 'Page A’s home = us-east; EU edits are forwarded' } }, f: [['ue', 'eu', 'acc2', ''], ['eu', 'us', 'acc2', 'forward to home']], m: ['80 ms (for A)', '+0', 'survives'] },
    { tag: 'CONCEPT', n: 'Convergence', h: 'Strategy 2: converge deterministically',
      p: ['All replicas must end up with the same value (**convergence**). Options: **last write wins (LWW)**: give each write a timestamp or unique id and keep the highest; simple, but silently loses data (and clocks are unreliable, Module 09). **Replica priority**: writes from a higher-numbered replica win; also lossy. **Merge** the values: titles “B/C”. **Record the conflict** in an explicit structure and resolve it later in application code or by the user.', 'The next lesson goes deeper into version vectors and CRDTs, which merge automatically without losing writes.'],
      c: ['warn', 'Last-write-wins converges by discarding data. Use it only when losing concurrent writes is acceptable.'],
      table: [['Approach', 'Converges', 'Loses data?'], ['Last write wins', 'Yes', 'Yes, silently'], ['Replica priority', 'Yes', 'Yes'], ['Merge values', 'Yes', 'No (may need cleanup)'], ['Keep siblings, resolve later', 'Eventually', 'No']],
      o: { us: { s: '', p: 'title = C (LWW)' }, eu: { s: '', p: 'title = C (LWW)' }, note: { t: 'LWW: C has the later timestamp → B is discarded' } }, f: [['us', 'eu', 'good', ''], ['eu', 'us', 'good', '']], m: ['5 ms', '1 (B lost)', 'survives'] },
    { tag: 'CONCEPT', n: 'Custom resolution', h: 'Strategy 3: custom resolution logic',
      p: ['Many multi-leader systems let you supply conflict handlers. **On write**: when the replication process detects a conflict, it calls a handler (Bucardo runs a Perl snippet). **On read**: all conflicting versions (**siblings**) are stored; the next reader receives them all and the application resolves them, writing back a merged result (CouchDB, Riak).', 'Automatic resolution is subtle. Amazon’s shopping cart famously merged carts by union, which made deleted items reappear, because removals were not recorded as such.'],
      c: ['tip', 'Resolution code needs to understand intent; removals must be recorded explicitly (tombstones) or they get undone.'],
      o: { note: { t: 'Read returns siblings [B, C] → app shows both → user picks or merge' } } },
    { tag: 'THEORY', n: 'Topologies', h: 'Theory: replication topologies',
      p: ['How writes propagate between leaders: **circular** (each leader forwards to the next; MySQL default), **star** (one root forwards to all), or **all-to-all** (each leader sends to every other). Circular and star topologies tag writes with the ids of nodes they passed through to avoid infinite loops, and a single failed node can interrupt the flow.', 'All-to-all is more fault-tolerant, but messages can overtake each other on different paths: an update can arrive before the insert it modifies. Ordering such causally related writes needs **version vectors** (next lesson), not timestamps.'],
      c: ['key', 'All-to-all is robust but can deliver causally related writes out of order; use version vectors, not clocks.'],
      table: [['Topology', 'Fault tolerance', 'Ordering risk'], ['Circular', 'One node breaks the ring', 'Low'], ['Star', 'Root is a SPOF', 'Low'], ['All-to-all', 'High', 'Writes can overtake each other']],
      o: { note: { t: 'Leader 3 receives UPDATE before the INSERT it depends on (different paths)' } }, f: [['us', 'eu', 'good', ''], ['eu', 'ap', 'good', ''], ['ap', 'us', 'good', ''], ['us', 'ap', 'dim', '']] },
    { tag: 'CASE', n: 'Collaborative editing', h: 'Case: collaborative editing',
      p: ['Google Docs applies each keystroke locally and sends it to a server, which orders operations and transforms concurrent ones so that everyone converges (**operational transformation**). Newer editors use **CRDTs** for text (Automerge, Yjs), which converge without a central server: each character has a unique, ordered identifier, so concurrent insertions at the same spot interleave deterministically.', 'The unit of change is tiny (a keystroke) and conflicts are merged automatically, which is what makes real-time collaboration feel seamless.'],
      c: ['tip', 'Collaborative editors avoid user-visible conflicts with fine-grained operations merged by OT or CRDTs.'],
      o: { note: { t: 'Each keystroke = op · concurrent ops transformed (OT) or merged (CRDT)' } } },
    { tag: 'TRADE-OFF', n: 'When to use', h: 'When is multi-leader worth it?',
      p: ['Multi-leader adds conflicts, subtle bugs with auto-increment keys, triggers and integrity constraints, and often requires retrofitting into databases that were not designed for it. Many experts consider it dangerous territory to avoid if possible.', 'Use it when the benefits are essential: offline-first clients, real-time collaboration, or multi-region writes where latency and region independence truly matter, ideally with data partitioned so each record has one home leader.'],
      c: ['warn', 'Prefer single-leader unless you need offline clients, collaboration, or region-local writes, and then avoid conflicts by design.'],
      o: { note: { t: 'Default single-leader · multi-leader only with a clear need and a conflict strategy' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: multi-leader replication',
      table: [['Concept', 'Takeaway'], ['Use cases', 'Multi-region, offline clients, collaboration'], ['Conflicts', 'Detected asynchronously after both writes succeed'], ['Avoidance', 'Home leader per record'], ['Convergence', 'LWW (lossy), merge, siblings'], ['Topologies', 'Circular, star, all-to-all (ordering!)']],
      c: ['key', 'Multi-leader buys local writes and region independence with conflicts; avoid them by design or merge them correctly.'],
      o: { note: { t: 'Next: leaderless replication and quorums.' } } },
  ],
  code: { title: 'PYTHON · DETECT CONCURRENT EDITS WITH VERSIONS', src: `# Each leader stores (value, version_vector). On receiving a replicated write:
def on_replicated(key, value, vv_remote):
    value_local, vv_local = store.get(key)
    if dominates(vv_remote, vv_local):        # remote saw everything we saw: overwrite
        store.put(key, value, vv_remote)
    elif dominates(vv_local, vv_remote):      # stale replica message: ignore
        pass
    else:                                      # concurrent: keep both as siblings
        store.put_siblings(key, [value_local, value], merge(vv_local, vv_remote))

def dominates(a, b):
    return all(a.get(n, 0) >= c for n, c in b.items())

def merge(a, b):
    return {n: max(a.get(n, 0), b.get(n, 0)) for n in a.keys() | b.keys()}` },
  quiz: [
    ['What is the most recommended way to handle multi-leader conflicts?', ['Last write wins everywhere', 'Avoid them: route all writes for a record to one home leader', 'Ignore them', 'Synchronous replication between regions'], 1, 'Conflict avoidance.'],
    ['Why is last-write-wins dangerous?', ['It never converges', 'It silently discards concurrent writes', 'It is slow', 'It needs CRDTs'], 1, 'Data loss.'],
    ['An offline-capable mobile calendar is an example of…', ['Single-leader replication', 'Multi-leader replication with each device as a leader', 'Leaderless quorums', 'Sharding'], 1, 'Devices are leaders.'],
  ],
},

'leaderless-quorums': {
  min: 17, ref: 'DDIA ch.5 (Leaderless Replication) · DeCandia et al. “Dynamo” (2007) · SDI1 ch.6',
  learn: ['Explain Dynamo-style leaderless replication', 'Repair stale replicas with read repair and anti-entropy', 'Use quorum conditions w + r > n and know their limits', 'Understand sloppy quorums and hinted handoff', 'Detect concurrent writes in a leaderless store'],
  met: ['n / w / r', 'Fresh read guaranteed?', 'Tolerated failures'],
  nodes: {
    c: { k: 'user', x: 100, y: 260, n: 1, l: 'Client / coordinator' },
    r1: { k: 'db', x: 480, y: 110, l: 'Replica 1', i: 'db', sub: 'v7', w: 160, t2: 'kv' },
    r2: { k: 'db', x: 480, y: 260, l: 'Replica 2', i: 'db', sub: 'v7', w: 160, t2: 'kv' },
    r3: { k: 'db', x: 480, y: 410, l: 'Replica 3', i: 'db', sub: 'v6 (stale)', w: 160, t2: 'kv' },
    r4: { k: 'db', x: 820, y: 410, l: 'Node 4 (not a home)', i: 'db', sub: 'holds hint', w: 190, t2: 'kv' },
    note: { k: 'text', x: 820, y: 180, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'No leader', h: 'Leaderless replication',
      p: ['Some systems drop the leader altogether: **any replica accepts writes** from clients. Amazon’s internal **Dynamo** (2007 paper) popularised the design; Riak, Cassandra, ScyllaDB and Voldemort followed (“Dynamo-style”; the DynamoDB service is a different design). The client, or a **coordinator** node acting for it, sends each write to several replicas in parallel and reads from several replicas in parallel.', 'There is no failover: if a replica is down, writes simply go to the others. The price is that replicas can disagree, and the system needs mechanisms to detect and repair that.'],
      c: ['key', 'Leaderless: clients write to and read from several replicas in parallel; no failover needed.'],
      show: ['c', 'r1', 'r2', 'r3', 'note'], o: { note: { t: 'n = 3 replicas per key · write to all, wait for w acks · read from r, take newest' } }, f: [['c', 'r1', 'acc2', 'write'], ['c', 'r2', 'acc2', 'write'], ['c', 'r3', 'acc2', 'write']], m: ['3 / ? / ?', '?', '?'] },
    { tag: 'CONCEPT', n: 'Stale replica', h: 'Writing while a node is down',
      p: ['Replica 3 is down during a write. The client sends the write to all three, two acknowledge, and the client considers the write successful (it required two). Replica 3 comes back with the old value (v6). A client reading **only from replica 3** would get stale data.', 'So reads are also sent to several replicas, and **version numbers** decide which value is newest.'],
      c: ['tip', 'Reads go to several replicas and pick the value with the highest version.'],
      o: { r3: { s: 'bad', badge: 'WAS DOWN' }, note: { t: 'Write v7 acked by R1, R2 (w = 2) · R3 still has v6' } }, f: [['c', 'r1', 'good', 'ack'], ['c', 'r2', 'good', 'ack'], ['c', 'r3', 'bad', 'missed']], m: ['3 / 2 / ?', '?', '1 for writes'] },
    { tag: 'CONCEPT', n: 'Repair', h: 'Catching up: read repair and anti-entropy',
      p: ['**Read repair**: when a client reads from several replicas and sees that one returned a stale value, it writes the newer value back to that replica. Works well for frequently read keys. **Anti-entropy**: a background process continually compares replicas and copies missing data. Comparing billions of keys efficiently uses **Merkle trees**: hash trees over key ranges, where comparing the root hashes tells whether ranges differ, and only differing branches are explored.', 'Without anti-entropy, rarely read values may stay stale on some replicas indefinitely, reducing durability.'],
      c: ['key', 'Read repair fixes hot keys on read; anti-entropy with Merkle trees fixes everything else in the background.'],
      o: { r3: { s: 'good', badge: null, sub: 'v7 (repaired)' }, note: { t: 'Read R1 v7, R3 v6 → write v7 back to R3 (read repair)' } }, f: [['c', 'r1', 'good', 'v7'], ['c', 'r3', 'acc2', 'repair → v7']], m: ['3 / 2 / 2', '?', '1'] },
    { tag: 'THEORY', n: 'Quorums', h: 'Theory: quorum reads and writes',
      p: ['With **n** replicas, every write must be confirmed by **w** nodes, and every read queries at least **r** nodes. If **w + r > n**, the set of nodes written and the set read must **overlap** in at least one node, so at least one of the r nodes returned the latest value (in the absence of the edge cases below). Common choice: n odd (3 or 5), w = r = (n + 1) / 2.', 'Tolerance: with n = 3, w = 2, r = 2, the system tolerates one unavailable node for both reads and writes; n = 5 with w = r = 3 tolerates two. Lower w makes writes faster and more available but reads must then be larger (w = 1, r = n) or freshness is lost (w + r ≤ n).'],
      c: ['key', 'w + r > n makes read and write sets overlap. Writes tolerate n − w failures; reads tolerate n − r.'],
      table: [['n, w, r', 'w + r > n?', 'Write tolerates', 'Read tolerates'], ['3, 2, 2', 'Yes', '1', '1'], ['5, 3, 3', 'Yes', '2', '2'], ['3, 3, 1', 'Yes', '0', '2'], ['3, 1, 1', 'No (stale possible)', '2', '2']],
      o: { note: { t: 'Try n, w, r in the Quorum replication simulator' } }, m: ['3 / 2 / 2', '+yes (overlap)', '+1'] },
    { tag: 'PROBLEM', n: 'Quorum limits', h: 'Problem: quorums are not linearizable',
      p: ['Even with w + r > n, stale reads remain possible: if two writes are **concurrent**, the order is unclear (and last-write-wins with skewed clocks may drop one); if a write is **in progress**, some readers see the new value and later readers the old one (no monotonic reads); if a write **failed** on some replicas but succeeded on fewer than w, it is not rolled back on those where it succeeded; if a node holding the new value fails and is restored from a stale replica, the number of nodes with the new value drops below w; and **sloppy quorums** break the overlap entirely (next step).', 'Quorums give probabilistic freshness, not the strong guarantees of linearizability (Module 09).'],
      c: ['warn', 'w + r > n does not make a leaderless store linearizable; concurrency, partial writes and restores leak staleness.'],
      o: { note: { t: 'Write in progress: reader A sees v8, later reader B sees v7' } }, m: ['3 / 2 / 2', '!usually', '1'] },
    { tag: 'CONCEPT', n: 'Sloppy quorums', h: 'Sloppy quorums and hinted handoff',
      p: ['In a large cluster, a network problem may cut a client off from the key’s **home** nodes while other nodes are reachable. Rather than failing the write, a **sloppy quorum** accepts it on any w reachable nodes, even ones that are not among the key’s n home nodes. When the home node recovers, the temporary node forwards the write to it: **hinted handoff**.', 'This increases write availability, but a read of r home nodes may not overlap the w nodes that took the write, so freshness is no longer guaranteed until the hints are delivered. Riak enables it by default; Cassandra uses hinted handoff with strict quorums.'],
      c: ['tip', 'Sloppy quorum + hinted handoff trades read freshness for write availability during partitions.'],
      add: ['r4'], o: { r3: { s: 'bad', badge: 'UNREACHABLE' }, r4: { s: 'hot', p: 'hint for R3' }, note: { t: 'R3 unreachable → write lands on Node 4 with a hint → handed off when R3 returns' } }, f: [['c', 'r1', 'good', ''], ['c', 'r4', 'acc2', 'temporary'], ['r4', 'r3', 'dim', 'handoff later']], m: ['3 / 2 / 2', '!not guaranteed', '+more'] },
    { tag: 'CONCEPT', n: 'Concurrent writes', h: 'Detecting concurrent writes',
      p: ['Two clients write the same key at the same time; the writes reach replicas in different orders. Nodes must converge without losing data. **Last write wins** keeps the write with the biggest timestamp: convergence at the cost of silently dropping concurrent writes. Safe only for data written once and never updated (e.g. keys that are UUIDs).', 'To keep concurrent writes, the database must distinguish “B overwrote A because it knew about A” (**happens-before**) from “A and B did not know about each other” (**concurrent**). Version numbers per key and **version vectors** across replicas capture this (next lesson).'],
      c: ['warn', 'Two operations are concurrent if neither knew about the other; timestamps cannot tell this, version vectors can.'],
      o: { r4: { s: '', p: null }, r3: { s: '', badge: null }, note: { t: 'Client A sets cart=[milk]; client B sets cart=[eggs], neither saw the other → concurrent' } }, f: [['c', 'r1', 'acc2', ''], ['c', 'r2', 'acc2', '']] },
    { tag: 'CASE', n: 'Cassandra', h: 'Case: tunable consistency in Cassandra',
      p: ['Cassandra lets each request choose a **consistency level**: `ONE`, `QUORUM`, `LOCAL_QUORUM` (quorum within the local data centre), `EACH_QUORUM`, `ALL`. A replication factor of 3 per data centre with `LOCAL_QUORUM` reads and writes gives w + r > n within the region with low latency. It uses last-write-wins per cell with client or server timestamps, hinted handoff, read repair and Merkle-tree repair (`nodetool repair`), which operators must run regularly so tombstones do not resurrect deleted data.', 'Lightweight transactions (Paxos) provide compare-and-set when stronger guarantees are needed, at higher latency.'],
      c: ['tip', 'Choose consistency per request; run repairs within gc_grace_seconds to avoid zombie data.'],
      o: { note: { t: 'RF = 3 per DC · LOCAL_QUORUM reads/writes · regular nodetool repair' } }, m: ['3 / 2 / 2', 'per request', '1 per DC'] },
    { tag: 'CASE', n: 'Try it', h: 'Try it: the Quorum replication simulator',
      p: ['In the Playground’s **Quorum replication** simulator, set n = 3, w = 1, r = 1 with “writes reach only W replicas”. Write, then read 100 times: count stale reads. Raise r to 3: stale reads vanish. Then set w = 2, r = 2 and take a replica down: writes and reads still succeed. Take two down: both fail. Enable read repair and watch replicas converge.', 'The numbers will match the w + r > n table in step 4.'],
      c: ['tip', 'Predict stale-read rates before pressing Read 100×.'],
      o: { note: { t: 'Playground → Quorum replication' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: leaderless replication',
      table: [['Concept', 'Takeaway'], ['Leaderless', 'Write and read several replicas in parallel'], ['Repair', 'Read repair + anti-entropy (Merkle trees)'], ['Quorum', 'w + r > n → overlap; tolerates n − w / n − r failures'], ['Limits', 'Not linearizable: concurrency, partial writes, restores'], ['Sloppy quorum', 'Availability over freshness, hinted handoff'], ['Concurrency', 'LWW loses data; version vectors detect it']],
      c: ['key', 'Leaderless replication avoids failover and offers tunable consistency, at the cost of weaker guarantees and repair work.'],
      o: { note: { t: 'Next: resolving conflicts with version vectors and CRDTs.' } } },
  ],
  code: { title: 'CQL · TUNABLE CONSISTENCY', src: `-- Keyspace: 3 replicas in each of two data centres
CREATE KEYSPACE shop WITH replication =
  {'class': 'NetworkTopologyStrategy', 'eu-west': 3, 'us-east': 3};

-- Per-request consistency (cqlsh)
CONSISTENCY LOCAL_QUORUM;          -- w = 2 of 3 in the local DC
INSERT INTO carts (user_id, items) VALUES (42, ['milk']);
CONSISTENCY LOCAL_QUORUM;          -- r = 2 of 3: w + r > n within the DC
SELECT items FROM carts WHERE user_id = 42;

-- Compare-and-set with a lightweight transaction (Paxos under the hood)
UPDATE accounts SET balance = 90 WHERE id = 7 IF balance = 100;

-- Anti-entropy repair (run regularly, within gc_grace_seconds)
-- nodetool repair -pr shop` },
  quiz: [
    ['With n = 5, which w and r guarantee overlap?', ['w = 2, r = 2', 'w = 3, r = 3', 'w = 1, r = 3', 'w = 2, r = 3'], 1, '3 + 3 > 5.'],
    ['What does anti-entropy use to compare replicas efficiently?', ['Bloom filters', 'Merkle trees', 'B-trees', 'Vector clocks only'], 1, 'Hash trees over ranges.'],
    ['A sloppy quorum…', ['Rejects writes during partitions', 'Accepts writes on reachable non-home nodes and hands them off later', 'Guarantees linearizability', 'Requires a leader'], 1, 'Hinted handoff.'],
  ],
},

'conflict-resolution': {
  min: 17, ref: 'DDIA ch.5 (Detecting Concurrent Writes) · Shapiro et al. “CRDTs” (2011)',
  learn: ['Define happens-before and concurrency precisely', 'Track causality with version numbers and version vectors', 'Keep and merge siblings correctly, including deletions', 'Explain CRDTs: counters, sets, registers, sequences', 'Choose LWW, siblings or CRDTs for a given data type'],
  met: ['Mechanism', 'Writes lost', 'App complexity'],
  nodes: {
    a: { k: 'user', x: 100, y: 150, n: 1, l: 'Client A' },
    b: { k: 'user', x: 100, y: 380, n: 1, l: 'Client B' },
    db: { k: 'db', x: 460, y: 260, l: 'Replica', i: 'db', sub: 'cart', w: 180, t2: 'kv' },
    vv: { k: 'chips', x: 820, y: 130, w: 320, l: 'VERSIONS', c: ['v1 [milk]', 'v2 [eggs]'] },
    note: { k: 'text', x: 820, y: 360, w: 320, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Concurrent carts', h: 'Two clients edit the same cart',
      p: ['Client A adds milk to a shared shopping cart; at the same moment client B adds eggs. Neither knows about the other’s write. If the database keeps only one value, one item is lost. We want: no lost writes, and every replica converging to the same result.', 'To get there, the database must be able to tell whether one write knew about the other.'],
      c: ['key', 'Goal: converge without losing concurrent writes.'],
      show: ['a', 'b', 'db', 'note'], o: { note: { t: 'A: cart = [milk] · B: cart = [eggs] · same time' } }, f: [['a', 'db', 'acc2', '+milk'], ['b', 'db', 'acc2', '+eggs']], m: ['—', '?', '—'] },
    { tag: 'THEORY', n: 'Happens-before', h: 'Theory: happens-before and concurrency',
      p: ['Operation A **happens before** B if B knows about A, depends on it, or builds on it (B read A’s result). Then B may overwrite A. Two operations are **concurrent** if neither happens before the other: neither knew about the other. Whether they overlapped in physical time does not matter; what matters is knowledge.', 'This is Lamport’s 1978 insight. Physical clocks cannot capture it (and are unreliable anyway). We need to track causality explicitly with logical counters.'],
      c: ['key', 'B may overwrite A only if B knew about A. Otherwise they are concurrent and both must be kept or merged.'],
      o: { note: { t: 'A → B (B read A’s result) · A ∥ B (neither knew the other)' } } },
    { tag: 'CONCEPT', n: 'Version numbers', h: 'Version numbers for a single replica',
      p: ['The server keeps a **version number** per key, incremented on every write. A client must **read before writing**; the server returns all values not yet overwritten and the current version. When the client writes, it includes the version it read and merges all values it received. The server overwrites all values with that version or below (the client knew about them) but keeps values with a higher version (concurrent with this write) as **siblings**.', 'Example: A reads v0, writes [milk] with v0 → v1. B also read v0, writes [eggs] with v0 → v2; the server keeps both [milk] (v1) and [eggs] (v2) as siblings. Next, A reads both, merges [milk, eggs], writes with v2 → v3 overwriting both.'],
      c: ['tip', 'Read before write, send back the version you read; the server keeps concurrent values as siblings.'],
      add: ['vv'], o: { vv: { c: ['v1 [milk]', 'v2 [eggs] (sibling)'], hl: [0, 1] }, note: { t: 'B wrote with v0, unaware of v1 → keep both siblings' } }, m: ['version numbers', '+0', 'merge siblings'] },
    { tag: 'CONCEPT', n: 'Version vectors', h: 'Version vectors across replicas',
      p: ['With several replicas accepting writes (leaderless or multi-leader), one counter per key is not enough. Each replica keeps its own counter, and a key’s version is a **version vector**: one counter per replica, e.g. {R1: 2, R2: 1}. Vector V1 **dominates** V2 if every entry is ≥; then V1 includes everything V2 saw. If neither dominates, the writes are concurrent.', 'Clients receive the version vector with reads (Riak calls it the causal context) and send it back with writes, so the database can tell overwrites from concurrent writes. (Version vectors are often loosely called vector clocks; strictly, vector clocks order events, version vectors track replica state.)'],
      c: ['key', 'Version vector = counter per replica. Dominates → overwrite; neither dominates → concurrent → siblings.'],
      table: [['Vector A', 'Vector B', 'Relationship'], ['{R1:2, R2:1}', '{R1:1, R2:1}', 'A dominates B (A newer)'], ['{R1:2, R2:1}', '{R1:1, R2:2}', 'Concurrent'], ['{R1:2, R2:2}', '{R1:2, R2:2}', 'Equal']],
      o: { vv: { c: ['{R1:2, R2:1} [milk]', '{R1:1, R2:2} [eggs]'] }, note: { t: 'Neither dominates → concurrent siblings' } } },
    { tag: 'PROBLEM', n: 'Deletions', h: 'Problem: merging siblings undoes deletions',
      p: ['Merging shopping carts by **union** is natural: [milk] ∪ [eggs] = [milk, eggs]. But suppose A removed bread while B, concurrently, added eggs to a cart that still contained bread. The union of the two siblings brings bread back: the deletion is lost. This is exactly what happened to Amazon’s Dynamo shopping cart: deleted items reappeared.', 'The fix: record removals explicitly with a **tombstone** (a marker saying “bread removed in version X”), so the merge knows the absence of bread is intentional.'],
      c: ['warn', 'Union merges resurrect deleted items unless deletions are recorded as tombstones.'],
      o: { vv: { c: ['A: [milk] (removed bread)', 'B: [milk, bread, eggs]', 'union → [milk, bread, eggs] ✗'], bad: [2] }, note: { t: 'Need a tombstone: “bread removed”' } }, m: ['union merge', '!deletion lost', 'hand-written merge'] },
    { tag: 'SOLUTION', n: 'CRDTs', h: 'CRDTs: data types that merge themselves',
      p: ['**Conflict-free replicated data types (CRDTs)** are data structures designed so that concurrent updates on different replicas can always be merged automatically, and all replicas converge to the same state regardless of the order in which they receive updates. The merge function is commutative, associative and idempotent, so duplicates and reordering are harmless.', 'Examples: a **G-Counter** (per-replica counters, sum for the value, max for merge); a **PN-Counter** (two G-counters for increments and decrements); an **OR-Set** (observed-remove set: each add has a unique tag, a remove deletes only the tags it observed, so a concurrent add survives); **LWW-Register**; **sequence CRDTs** for text (RGA, Yjs, Automerge).'],
      c: ['key', 'CRDT merges are commutative, associative and idempotent: replicas converge without coordination or lost updates.'],
      table: [['CRDT', 'State', 'Merge'], ['G-Counter', 'Counter per replica', 'Max per replica, sum = value'], ['PN-Counter', 'Two G-Counters', 'Value = P − N'], ['OR-Set', 'Elements with unique add tags + removed tags', 'Union of tags minus removed'], ['LWW-Register', 'Value + timestamp', 'Highest timestamp wins'], ['Sequence (RGA, Yjs)', 'Characters with ordered unique ids', 'Deterministic interleave']],
      o: { vv: { c: ['OR-Set: milk#a1, eggs#b1, bread#a0 (removed a0)', 'merge → [milk, eggs] ✓'], bad: [], hl: [1] }, note: { t: 'Remove deletes only observed tags; concurrent adds survive' } }, m: ['CRDT', '+0', '+library'] },
    { tag: 'THEORY', n: 'Why it converges', h: 'Theory: why CRDTs converge',
      p: ['State-based CRDTs form a **join-semilattice**: states are partially ordered, and merge computes the least upper bound (join). Because join is commutative (a ⊔ b = b ⊔ a), associative ((a ⊔ b) ⊔ c = a ⊔ (b ⊔ c)) and idempotent (a ⊔ a = a), replicas that have received the same set of updates are in the same state, no matter the order or duplication of messages: **strong eventual consistency**.', 'Operation-based CRDTs instead broadcast operations that commute, requiring reliable, causally ordered delivery. Delta-CRDTs ship small state deltas to save bandwidth.'],
      c: ['tip', 'Commutative + associative + idempotent merge ⇒ convergence regardless of message order and duplicates.'],
      o: { note: { t: 'G-Counter: {R1:3, R2:5} ⊔ {R1:4, R2:2} = {R1:4, R2:5} → value 9' } } },
    { tag: 'TRADE-OFF', n: 'Choosing', h: 'Choosing a strategy per data type',
      p: ['Immutable or write-once data (event records keyed by UUID): **last write wins** is fine. User-visible documents where intent matters (a wiki page body): **siblings** surfaced to the user or a domain-specific merge. Counters, sets, flags, presence, collaborative text: **CRDTs**. Data with invariants that must never be violated (account balance ≥ 0, unique usernames, seat reservations): CRDTs cannot enforce them; you need **coordination** (a single leader or consensus).', 'CRDT metadata (tags, tombstones, vectors) grows over time and needs garbage collection.'],
      c: ['warn', 'CRDTs cannot enforce global invariants like “balance never negative” or “username unique”. Those need coordination.'],
      table: [['Data', 'Strategy'], ['Write-once events', 'LWW'], ['Rich documents', 'Siblings + app/user merge'], ['Counters, sets, text', 'CRDT'], ['Invariants (uniqueness, balances)', 'Coordination: leader or consensus']],
      o: { note: { t: 'Convergence ≠ invariants: “never oversell” needs coordination' } } },
    { tag: 'CASE', n: 'In production', h: 'Case: CRDTs in production',
      p: ['Riak offers built-in CRDT types (counters, sets, maps). Redis Enterprise’s active-active geo-replication uses CRDTs for strings, counters and sets. Figma, Linear and many collaborative tools use CRDT-inspired designs for offline edits and multiplayer editing; Yjs and Automerge are popular libraries. Apple Notes and many mobile sync engines merge concurrent edits with CRDTs.', 'In each case the data type was chosen for its merge semantics before the replication was designed.'],
      c: ['tip', 'Choose data types for their merge semantics up front; retrofitting conflict handling later is painful.'],
      o: { note: { t: 'Riak data types · Redis active-active · Yjs/Automerge · mobile sync engines' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: resolving conflicts',
      table: [['Concept', 'Takeaway'], ['Happens-before', 'B knew about A → may overwrite'], ['Concurrent', 'Neither knew → keep or merge both'], ['Version vectors', 'Per-replica counters detect concurrency'], ['Siblings', 'Merge in app; tombstones for deletes'], ['CRDTs', 'Self-merging types, strong eventual consistency'], ['Invariants', 'Need coordination, not merges']],
      c: ['key', 'Track causality, never silently drop concurrent writes unless the data allows it, and use CRDTs where they fit.'],
      o: { note: { t: 'Next module: partitioning and sharding.' } } },
  ],
  code: { title: 'PYTHON · G-COUNTER AND OR-SET CRDTS', src: `import uuid

class GCounter:                         # grow-only counter
    def __init__(self, replica): self.id, self.p = replica, {}
    def inc(self, n=1): self.p[self.id] = self.p.get(self.id, 0) + n
    def value(self): return sum(self.p.values())
    def merge(self, other):             # commutative, associative, idempotent
        for r, c in other.p.items(): self.p[r] = max(self.p.get(r, 0), c)

class ORSet:                            # observed-remove set
    def __init__(self): self.adds, self.removes = set(), set()   # (element, tag)
    def add(self, e): self.adds.add((e, uuid.uuid4().hex))
    def remove(self, e):                # remove only the tags we have observed
        self.removes |= {(x, t) for (x, t) in self.adds if x == e}
    def value(self): return {e for (e, t) in self.adds - self.removes}
    def merge(self, other):
        self.adds |= other.adds; self.removes |= other.removes

a, b = ORSet(), ORSet()
a.add("bread"); b.merge(a)
a.remove("bread"); b.add("eggs")        # concurrent: A removes bread, B adds eggs
a.merge(b); b.merge(a)
print(a.value(), b.value())             # {'eggs'} {'eggs'}: deletion kept, add kept` },
  quiz: [
    ['When are two writes concurrent?', ['They occurred in the same millisecond', 'Neither knew about the other', 'They have the same timestamp', 'They hit the same replica'], 1, 'Knowledge, not time.'],
    ['Version vector A = {R1:2, R2:1}, B = {R1:1, R2:2}. Relationship?', ['A newer', 'B newer', 'Concurrent', 'Equal'], 2, 'Neither dominates.'],
    ['Which requirement can CRDTs NOT enforce?', ['Counter convergence', 'A globally unique username', 'Set membership convergence', 'Merging text edits'], 1, 'Invariants need coordination.'],
  ],
},
};
