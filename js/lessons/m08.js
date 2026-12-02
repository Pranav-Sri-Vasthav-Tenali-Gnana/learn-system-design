// Module 08 · Transactions (DDIA ch.7). Original text; books cited as further reading.
export default {
'acid': {
  min: 17, ref: 'DDIA ch.7 (The Slippery Concept of a Transaction)',
  learn: ['Explain what a transaction is and why it simplifies applications', 'Define atomicity precisely (abortability)', 'Separate database consistency from application invariants', 'Define isolation and durability, and their limits', 'Distinguish single-object and multi-object operations, and when retries are safe'],
  met: ['Transaction', 'Partial failure', 'Guarantee'],
  nodes: {
    app: { x: 120, y: 250, l: 'Application', i: 'code', sub: 'transfer £100', w: 180, t2: 'service' },
    db: { k: 'db', x: 480, y: 250, l: 'Database', i: 'db', sub: 'accounts', w: 190, t2: 'sql' },
    a: { k: 'chips', x: 820, y: 150, w: 320, l: 'ACCOUNT A', c: ['balance £500'] },
    b: { k: 'chips', x: 820, y: 280, w: 320, l: 'ACCOUNT B', c: ['balance £200'] },
    log: { k: 'doc', x: 480, y: 440, l: 'Write-ahead log', i: 'doc', sub: 'fsync on commit', w: 200, t2: 'obj' },
    note: { k: 'text', x: 820, y: 430, w: 320, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Things go wrong', h: 'Everything can fail halfway',
      p: ['Moving £100 from A to B takes two writes: debit A, credit B. Between them, the database software or hardware can crash, the application can crash, the network can drop, another client can read or overwrite the same rows. Without help, the application would have to handle every combination of partial failure and concurrent access.', 'A **transaction** groups several reads and writes into one logical unit: either the whole thing succeeds (**commit**) or it fails and has no effect (**abort**, rollback), and the application can safely retry. Transactions are not a law of nature: they were created to simplify programming, and they have costs.'],
      c: ['key', 'A transaction lets the application pretend partial failures and some concurrency problems do not exist.'],
      show: ['app', 'db', 'a', 'b', 'note'], o: { note: { t: 'UPDATE A −100 … crash … UPDATE B +100 never runs?' } }, f: [['app', 'db', 'acc2', '2 writes']], m: ['none', '!possible', '—'] },
    { tag: 'CONCEPT', n: 'Atomicity', h: 'A is for atomicity (better: abortability)',
      p: ['**Atomicity** in ACID is not about concurrency (that is isolation). It means: if a transaction’s writes cannot all be completed (a crash, a network error, a constraint violation), the transaction is **aborted** and the database **discards or undoes** every write it made so far. The application never has to figure out which of the writes took effect.', 'This makes retries safe: after an abort, nothing happened, so trying again cannot double-apply part of the work. “Abortability” would have been a clearer name.'],
      c: ['key', 'Atomicity: all of the transaction’s writes take effect, or none do. Aborted transactions can be retried safely.'],
      o: { a: { c: ['balance £400 (uncommitted)'] }, note: { t: 'Crash before commit → undo A’s debit → balances unchanged' } }, f: [['app', 'db', 'bad', 'crash mid-way']], m: ['transfer', '+none (rolled back)', 'atomicity'] },
    { tag: 'CONCEPT', n: 'Consistency', h: 'C is for consistency (the application’s, really)',
      p: ['**Consistency** in ACID means: certain statements about the data (**invariants**) are always true, for example “debits and credits balance” or “a seat is sold at most once”. But the database cannot know your invariants; the **application** defines them and writes transactions that preserve them. The database can help with constraints (foreign keys, uniqueness, check constraints), but generally consistency is a property of the application.', 'The word “consistency” is badly overloaded: replica consistency (Module 06), consistent hashing (Module 07), linearizability (Module 09) and ACID consistency are unrelated ideas.'],
      c: ['warn', 'ACID consistency is the application’s invariants; atomicity, isolation and durability are what the database provides.'],
      table: [['“Consistency” in…', 'Means'], ['ACID', 'Application invariants hold'], ['Replication', 'Replicas converge / are up to date'], ['CAP', 'Linearizability'], ['Consistent hashing', 'A partitioning technique']],
      o: { note: { t: 'Invariant: A + B = £700 before and after every transfer' } } },
    { tag: 'CONCEPT', n: 'Isolation', h: 'I is for isolation',
      p: ['Concurrently running transactions should not interfere with each other. The textbook definition is **serializability**: the result is the same as if transactions had run one after another, in some order. Example of interference: two clients each read a counter as 42, add one, and both write 43; one increment is lost.', 'In practice, serializable isolation has a performance cost, so most databases default to **weaker isolation levels** (read committed, snapshot isolation) that prevent some anomalies but not all. The next lessons show exactly which anomalies each allows.'],
      c: ['key', 'Isolation: concurrent transactions behave as if serial. Most databases default to weaker levels.'],
      o: { a: { c: ['counter: both read 42, both write 43'], bad: [0] }, note: { t: 'Without isolation: lost update (42 → 43, should be 44)' } }, m: ['two clients', '!lost update', 'isolation'] },
    { tag: 'CONCEPT', n: 'Durability', h: 'D is for durability',
      p: ['Once a transaction has committed, its data will not be forgotten, even if the hardware fails or the database crashes. On a single node this means the data was written to non-volatile storage (usually via a **write-ahead log** that is flushed with `fsync` before the commit is acknowledged). In replicated databases it may mean the data was copied to some number of nodes.', 'Perfect durability does not exist: disks fail, SSDs can lose data after power loss or corrupt it silently, firmware bugs and correlated failures happen, and fsync semantics are subtle. Durability is risk reduction through fsync, replication and backups combined.'],
      c: ['tip', 'Durability = fsync’d WAL (and/or replication) before acknowledging commit. It reduces risk; it does not eliminate it.'],
      add: ['log'], o: { log: { s: 'good', p: 'fsync before ack' }, a: { c: ['balance £400'], bad: [] }, b: { c: ['balance £300'] }, note: { t: 'Commit = WAL record flushed (and replicated) → then “OK”' } }, f: [['db', 'log', 'good', 'append + fsync'], ['db', 'app', 'good', 'COMMIT OK']], m: ['transfer', 'none', '+durable'] },
    { tag: 'CONCEPT', n: 'Multi-object', h: 'Single-object vs multi-object transactions',
      p: ['Even single-object writes need atomicity and isolation: writing a 20 KB JSON document must not leave half a document after a crash, and a concurrent reader must not see a half-updated value. Storage engines provide this with a log for crash recovery and per-object locks. Many also offer single-object **atomic operations** (increment, compare-and-set).', '**Multi-object transactions** coordinate writes to several rows, documents or index entries: keeping a denormalised counter in sync with the rows it counts, updating a row and its secondary indexes, debiting one account and crediting another. Many distributed NoSQL stores dropped multi-object transactions for scalability; the application must then handle the inconsistencies itself.'],
      c: ['warn', 'Without multi-object transactions, denormalised data, secondary indexes and transfers can become inconsistent on failure.'],
      table: [['Need', 'Example'], ['Foreign key references', 'Order row + its line items'], ['Denormalised data', 'Unread count + message rows'], ['Secondary indexes', 'Row + index entries'], ['Money movement', 'Debit A + credit B']],
      o: { note: { t: 'INSERT message + UPDATE unread_count must both happen' } } },
    { tag: 'THEORY', n: 'Retries', h: 'Theory: handling errors and retries',
      p: ['The whole point of aborts is safe retries, but retrying is subtle. If the commit succeeded but the network dropped the acknowledgement, a retry runs the transaction **twice** unless there is application-level deduplication (an idempotency key). If the error is due to overload, retries make it worse (use exponential backoff and limits). Retrying is pointless for permanent errors (constraint violations). If the transaction has side effects outside the database (sending an email), those happen again on retry.', 'ORMs and frameworks that retry automatically, or that do not retry at all and just throw an exception at the user, both need care.'],
      c: ['warn', 'Retries can double-execute committed work (lost ack), amplify overload and repeat external side effects.'],
      o: { note: { t: 'COMMIT succeeded, ack lost → client retries → transfer applied twice (unless idempotent)' } } },
    { tag: 'CASE', n: 'BASE', h: 'Case: ACID vs BASE',
      p: ['Systems that do not provide ACID were sometimes called **BASE**: Basically Available, Soft state, Eventual consistency, a deliberately vague term meaning “not ACID”. In practice ACID itself is implementation-dependent: one database’s “ACID” isolation may be much weaker than another’s.', 'Today the pendulum has swung back: distributed databases such as Spanner, CockroachDB, YugabyteDB, FoundationDB and TiDB offer serializable multi-partition transactions, and MongoDB and DynamoDB added multi-document transactions. Always check precisely which guarantees a database provides.'],
      c: ['tip', 'Do not trust labels. Ask which isolation level is the default and which anomalies it allows.'],
      o: { note: { t: 'Spanner, CockroachDB, FoundationDB: distributed serializable transactions' } } },
    { tag: 'CASE', n: 'In SQL', h: 'Case: a correct transfer in SQL',
      p: ['`BEGIN; UPDATE accounts SET balance = balance − 100 WHERE id = A AND balance ≥ 100; UPDATE accounts SET balance = balance + 100 WHERE id = B; INSERT INTO transfers (idempotency_key, …); COMMIT;`. The conditional debit protects the invariant; the unique idempotency key makes client retries safe; the transaction makes the three writes atomic; durability comes from the WAL fsync at COMMIT.', 'Isolation still matters if other transactions read or write the same rows concurrently: the following lessons show what can go wrong at each level.'],
      c: ['tip', 'Combine a transaction, conditional writes for invariants and an idempotency key for retries.'],
      o: { a: { c: ['balance £400'] }, b: { c: ['balance £300'] }, note: { t: 'BEGIN · debit if balance ≥ 100 · credit · record key · COMMIT' } }, m: ['transfer', 'none', 'ACID + idempotent'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: ACID, precisely',
      table: [['Letter', 'Meaning', 'Provided by'], ['A', 'All or nothing; safe abort', 'Database (undo/WAL)'], ['C', 'Invariants hold', 'Application (+ constraints)'], ['I', 'Concurrent txns behave as if serial', 'Database (isolation level)'], ['D', 'Committed data survives crashes', 'Database (fsync, replication)']],
      c: ['key', 'Transactions give atomicity, isolation and durability so applications can maintain their own consistency.'],
      o: { note: { t: 'Next: weak isolation levels and the anomalies they allow.' } } },
  ],
  code: { title: 'SQL · AN ATOMIC, RETRY-SAFE TRANSFER', src: `BEGIN;
-- Idempotency: a retry with the same key fails here instead of transferring twice
INSERT INTO transfer_requests (idempotency_key, from_id, to_id, amount)
VALUES ('c1f2…', 'A', 'B', 100);

-- Invariant: never go negative (conditional write)
UPDATE accounts SET balance = balance - 100 WHERE id = 'A' AND balance >= 100;
-- application checks rows_affected = 1, else ROLLBACK

UPDATE accounts SET balance = balance + 100 WHERE id = 'B';
COMMIT;   -- WAL record fsync'd (and replicated) before this returns` },
  quiz: [
    ['What does atomicity in ACID guarantee?', ['Transactions run one at a time', 'If a transaction cannot complete, all its writes are undone', 'Data is replicated', 'Reads are fast'], 1, 'Abortability.'],
    ['Who is responsible for ACID consistency?', ['Only the database', 'Mainly the application, which defines invariants (helped by constraints)', 'The network', 'The OS'], 1, 'Invariants.'],
    ['Why can retrying a transaction cause a double transfer?', ['Atomicity fails', 'The commit may have succeeded but the acknowledgement was lost', 'Isolation is serializable', 'Durability fails'], 1, 'Need idempotency.'],
  ],
},

'weak-isolation': {
  min: 18, ref: 'DDIA ch.7 (Weak Isolation Levels) · Berenson et al. “A Critique of ANSI SQL Isolation Levels” (1995)',
  learn: ['Explain read committed: no dirty reads, no dirty writes', 'Recognise read skew (non-repeatable reads)', 'Explain snapshot isolation and MVCC', 'Know visibility rules and how indexes work with MVCC', 'Map names (repeatable read, snapshot) to actual behaviour in PostgreSQL, MySQL and Oracle'],
  met: ['Level', 'Anomaly', 'Prevented?'],
  nodes: {
    t1: { x: 130, y: 140, l: 'Transaction 1', i: 'code', w: 170, t2: 'service' },
    t2: { x: 130, y: 380, l: 'Transaction 2', i: 'code', w: 170, t2: 'service' },
    db: { k: 'db', x: 500, y: 260, l: 'Database', i: 'db', w: 170, t2: 'sql' },
    ver: { k: 'chips', x: 830, y: 170, w: 320, l: 'ROW VERSIONS (MVCC)', c: ['acct 1: £500 (txid 3)', 'acct 1: £400 (txid 13, deleted by —)', 'acct 2: £500 (txid 5)'] },
    note: { k: 'text', x: 830, y: 400, w: 320, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Why weak?', h: 'Weak isolation: cheaper, and full of traps',
      p: ['Concurrency bugs are hard to find by testing because they depend on timing. Serializable isolation would remove them, but costs performance, so most databases default to **weaker** levels that prevent some issues and not others. Many real bugs, including financial losses and corrupted data, have been caused by applications assuming stronger guarantees than they had.', 'To use weak isolation safely, you must know exactly which anomalies each level allows. This lesson covers read committed and snapshot isolation; the next covers the anomalies that remain.'],
      c: ['warn', 'Most databases default to a weak isolation level. Know which anomalies yours allows.'],
      show: ['t1', 't2', 'db', 'note'], o: { note: { t: 'PostgreSQL default: read committed · MySQL InnoDB default: repeatable read' } }, f: [['t1', 'db', 'acc2', ''], ['t2', 'db', 'acc2', '']], m: ['?', '?', '?'] },
    { tag: 'CONCEPT', n: 'No dirty reads', h: 'Read committed: no dirty reads',
      p: ['**Read committed** is the most basic level. Guarantee 1, **no dirty reads**: a transaction only sees data that has been committed. If T1 updated a row but has not committed, T2 reading the row sees the old value. Otherwise T2 could see a partial update (an email’s unread counter changed but the email not yet inserted) or data that is later rolled back.', 'Implementation: for each row being written, the database remembers the old committed value and gives it to other readers until the writer commits. (Using read locks would make readers wait behind long writes.)'],
      c: ['key', 'No dirty reads: never see another transaction’s uncommitted writes.'],
      o: { note: { t: 'T1 sets x = 3 (uncommitted) · T2 reads x → still sees 2 until T1 commits' } }, f: [['t1', 'db', 'acc2', 'x = 3 (uncommitted)'], ['t2', 'db', 'good', 'read x → 2']], m: ['read committed', 'dirty read', '+yes'] },
    { tag: 'CONCEPT', n: 'No dirty writes', h: 'Read committed: no dirty writes',
      p: ['Guarantee 2, **no dirty writes**: a transaction cannot overwrite another transaction’s **uncommitted** write. Otherwise two transactions buying the same car could interleave their writes so the listing says buyer Bob while the invoice goes to Alice.', 'Implementation: row-level **write locks**. A transaction that wants to modify a row must acquire the row’s lock and hold it until it commits or aborts; a second writer waits. Readers do not take locks (they get the last committed value).'],
      c: ['key', 'No dirty writes: row write locks held until commit, so uncommitted writes are never overwritten.'],
      o: { note: { t: 'T2 must wait for T1’s row lock before updating the same row' } }, f: [['t1', 'db', 'acc2', 'lock row'], ['t2', 'db', 'dim', 'waits']], m: ['read committed', 'dirty write', '+yes'] },
    { tag: 'PROBLEM', n: 'Read skew', h: 'Problem: read skew (non-repeatable reads)',
      p: ['Alice has £500 in each of two accounts. A transfer moves £100 from account 2 to account 1. Alice’s balance query reads account 1 **before** the transfer (£500) and account 2 **after** it (£400). She sees £900 in total: £100 has vanished. Under read committed this is allowed: each read saw committed data, just from different points in time. This is **read skew**, or a non-repeatable read.', 'For Alice it is a temporary glitch, but for a **backup** taken over hours, an **analytic query** scanning the whole database, or an **integrity check**, reading inconsistent states is a real problem.'],
      c: ['warn', 'Read committed allows a transaction to see different parts of the database at different points in time.'],
      o: { note: { t: 'Read acct1 = 500 · transfer commits · read acct2 = 400 → total 900 ✗' } }, f: [['t1', 'db', 'acc2', 'read acct 1'], ['t2', 'db', 'acc2', 'transfer'], ['t1', 'db', 'bad', 'read acct 2']], m: ['read committed', '!read skew', 'no'] },
    { tag: 'SOLUTION', n: 'Snapshot isolation', h: 'Snapshot isolation',
      p: ['**Snapshot isolation**: each transaction reads from a **consistent snapshot** of the database, as it was at the moment the transaction started. Even if other transactions change data later, this transaction keeps seeing the old values. Alice’s query sees both accounts as of the same instant: £1,000.', 'It is ideal for long read-only queries such as backups and analytics, and it is supported by PostgreSQL, MySQL InnoDB, Oracle, SQL Server and many others. Principle: **readers never block writers, and writers never block readers**.'],
      c: ['key', 'Snapshot isolation: every read in a transaction sees the database as of the transaction’s start.'],
      add: ['ver'], o: { note: { t: 'Alice’s txn snapshot at t=10 → both reads see pre-transfer state → £1,000' } }, f: [['t1', 'db', 'good', 'snapshot reads']], m: ['snapshot', 'read skew', '+yes'] },
    { tag: 'CONCEPT', n: 'MVCC', h: 'Implementing snapshots: MVCC',
      p: ['The database keeps **several committed versions** of each row side by side: **multi-version concurrency control (MVCC)**. Each transaction gets an increasing transaction id (txid). Every row version is tagged with `created_by` (the txid that inserted it) and `deleted_by` (the txid that deleted or replaced it). An update is a delete of the old version plus an insert of a new one.', 'Writers still take write locks to prevent dirty writes, but readers just pick the right version. Old versions no longer visible to any transaction are garbage-collected (PostgreSQL VACUUM, InnoDB purge).'],
      c: ['key', 'MVCC keeps multiple row versions tagged with creating/deleting txids; readers choose the version visible to their snapshot.'],
      o: { ver: { hl: [0, 1] }, note: { t: 'UPDATE = mark old version deleted_by 13 + insert new version created_by 13' } } },
    { tag: 'THEORY', n: 'Visibility', h: 'Theory: visibility rules',
      p: ['At the start of a transaction, the database records which transactions were **in progress** (not yet committed). A row version is **visible** to the transaction if: the transaction that created it had committed before this transaction started (not in the in-progress list, and with a smaller txid); and it is not deleted, or the deleting transaction had not committed when this transaction started.', 'So writes by transactions that started later, by in-progress transactions, or by aborted transactions are ignored. Indexes can point to all versions with visibility filtered on read, or (as in CouchDB, Datomic, LMDB) use **append-only copy-on-write B-trees**, where every write creates a new tree root that is itself a consistent snapshot.'],
      c: ['tip', 'Visible = created by a transaction committed before my start, and not deleted by one committed before my start.'],
      table: [['Row version', 'Created by', 'Deleted by', 'Visible to txn 12?'], ['acct1 £500', '3 (committed)', '13 (later)', 'Yes'], ['acct1 £400', '13 (later)', '—', 'No'], ['acct2 £500', '5 (committed)', '—', 'Yes']],
      o: { note: { t: 'txn 12 ignores everything created by txn 13 (started later)' } } },
    { tag: 'CONCEPT', n: 'Naming chaos', h: 'Naming confusion: “repeatable read”',
      p: ['The SQL standard was written around System R’s 1975 lock-based definitions and defines a level called **repeatable read** that does not mean snapshot isolation; snapshot isolation is not in the standard at all. Vendors therefore use names inconsistently: Oracle calls snapshot isolation **serializable** (it is not), PostgreSQL and MySQL call it **repeatable read**, and their guarantees differ in details (MySQL repeatable read does not detect lost updates, PostgreSQL does).', 'IBM DB2 uses “repeatable read” to mean serializability. Nobody really knows what repeatable read means; look up the behaviour, not the name.'],
      c: ['warn', 'Isolation level names are inconsistent across databases. Oracle “serializable” is snapshot isolation.'],
      table: [['Database', 'Name used', 'Actual behaviour'], ['PostgreSQL', 'Repeatable read', 'Snapshot isolation (detects lost updates)'], ['MySQL InnoDB', 'Repeatable read (default)', 'Snapshot reads; locking reads differ; lost updates not detected'], ['Oracle', 'Serializable', 'Snapshot isolation'], ['SQL Server', 'Snapshot', 'Snapshot isolation']],
      o: { note: { t: 'Check the docs for anomalies, not the level’s name' } } },
    { tag: 'CASE', n: 'Backups & analytics', h: 'Case: consistent backups and long queries',
      p: ['`pg_dump` runs in a single snapshot-isolated transaction, so the backup reflects one instant even while writes continue for hours. Long analytical queries on a replica do the same. The cost: old row versions must be kept until the longest-running snapshot finishes, so a forgotten open transaction can bloat tables and block garbage collection (PostgreSQL `idle in transaction` sessions are a classic cause of table bloat).', 'Monitor the oldest running transaction, and set timeouts on idle transactions.'],
      c: ['tip', 'Snapshots make online backups consistent; long-open transactions prevent cleanup of old versions.'],
      o: { note: { t: 'Oldest snapshot age 6 h → VACUUM cannot remove 6 h of dead versions' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: read committed and snapshot isolation',
      table: [['Anomaly', 'Read uncommitted', 'Read committed', 'Snapshot isolation'], ['Dirty read', 'Possible', 'Prevented', 'Prevented'], ['Dirty write', 'Prevented', 'Prevented', 'Prevented'], ['Read skew', 'Possible', 'Possible', 'Prevented'], ['Lost update', 'Possible', 'Possible', 'Some DBs detect'], ['Write skew', 'Possible', 'Possible', 'Possible']],
      c: ['key', 'Read committed stops dirty reads/writes; snapshot isolation also stops read skew; neither stops write skew.'],
      o: { note: { t: 'Next: lost updates, write skew and phantoms.' } } },
  ],
  code: { title: 'SQL · SEE READ SKEW AND SNAPSHOTS', src: `-- Session A (read committed): read skew is possible
BEGIN ISOLATION LEVEL READ COMMITTED;
SELECT balance FROM accounts WHERE id = 1;   -- 500
--   Session B: BEGIN; UPDATE accounts SET balance = balance + 100 WHERE id = 1;
--              UPDATE accounts SET balance = balance - 100 WHERE id = 2; COMMIT;
SELECT balance FROM accounts WHERE id = 2;   -- 400  → total looks like 900
COMMIT;

-- Session A (snapshot / PostgreSQL repeatable read): consistent view
BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT balance FROM accounts WHERE id = 1;   -- 500 (snapshot taken at first statement)
--   Session B commits the transfer here
SELECT balance FROM accounts WHERE id = 2;   -- 500 → total 1000
COMMIT;

-- Find transactions holding old snapshots (bloat risk)
SELECT pid, state, xact_start FROM pg_stat_activity WHERE state LIKE 'idle in transaction%';` },
  quiz: [
    ['Which anomaly does read committed still allow?', ['Dirty reads', 'Dirty writes', 'Read skew (non-repeatable reads)', 'None'], 2, 'Different points in time.'],
    ['How does MVCC let readers avoid blocking writers?', ['Readers take shared locks', 'Several versions are kept; readers see the version visible to their snapshot', 'Writes are queued', 'Readers use the WAL'], 1, 'Multi-version.'],
    ['Oracle’s “serializable” level is actually…', ['Serializable', 'Snapshot isolation', 'Read committed', 'Read uncommitted'], 1, 'Naming confusion.'],
  ],
},

'lost-updates-write-skew': {
  min: 18, ref: 'DDIA ch.7 (Preventing Lost Updates · Write Skew and Phantoms)',
  learn: ['Recognise the lost update problem in read-modify-write cycles', 'Prevent lost updates with atomic operations, explicit locks, automatic detection or compare-and-set', 'Recognise write skew in decisions based on a read', 'Understand phantoms and why SELECT FOR UPDATE cannot lock absent rows', 'Use materialised conflicts, constraints or serializable isolation'],
  met: ['Anomaly', 'Under snapshot', 'Fix'],
  nodes: {
    alice: { k: 'user', x: 110, y: 130, n: 1, l: 'Dr Alice (on call)' },
    bob: { k: 'user', x: 110, y: 390, n: 1, l: 'Dr Bob (on call)' },
    db: { k: 'db', x: 480, y: 260, l: 'Hospital DB', i: 'db', sub: 'shifts', w: 190, t2: 'sql' },
    rows: { k: 'chips', x: 830, y: 170, w: 320, l: 'SHIFT 1234 · ON CALL', c: ['Alice: on call', 'Bob: on call'] },
    note: { k: 'text', x: 830, y: 400, w: 320, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Concurrent writes', h: 'Beyond dirty writes: concurrent writers',
      p: ['Read committed and snapshot isolation mostly concern what a **read-only** transaction sees. When two transactions **write** concurrently, more anomalies appear. Dirty writes are prevented, but two more problems remain common: **lost updates** and **write skew**, plus **phantoms**.', 'These bugs are subtle because each transaction is correct on its own; only the interleaving breaks things.'],
      c: ['key', 'Each transaction is correct in isolation; the interleaving creates the bug.'],
      show: ['alice', 'bob', 'db', 'note'], o: { note: { t: 'Snapshot isolation does not make concurrent writers safe' } }, m: ['—', '—', '—'] },
    { tag: 'PROBLEM', n: 'Lost update', h: 'The lost update problem',
      p: ['A **read-modify-write cycle**: read a value, modify it in application code, write it back. If two transactions do this concurrently, one modification can be lost because the second write does not include the first. Examples: incrementing a counter, updating an account balance, two users editing the same wiki page (saving the whole page), adding an element to a JSON list stored in one document.', 'Both transactions read 42, both add 1, both write 43: one increment vanished. Snapshot isolation alone does not prevent this in every database.'],
      c: ['warn', 'Concurrent read-modify-write cycles overwrite each other: one update is lost.'],
      o: { rows: { l: 'COUNTER', c: ['T1 read 42 → write 43', 'T2 read 42 → write 43'], bad: [0, 1] }, note: { t: 'Expected 44, got 43' } }, f: [['alice', 'db', 'acc2', 'read 42, write 43'], ['bob', 'db', 'bad', 'read 42, write 43']], m: ['lost update', '!some DBs', '?'] },
    { tag: 'SOLUTION', n: 'Lost-update fixes', h: 'Preventing lost updates',
      p: ['**Atomic write operations**: `UPDATE counters SET value = value + 1 WHERE key = …` performs the read-modify-write inside the database with an exclusive lock on the row (or single-threaded execution). The best option when it fits; ORMs that read, modify in code and save defeat it. **Explicit locking**: `SELECT … FOR UPDATE` locks the rows read, so a second transaction waits until the first commits. **Automatic detection**: PostgreSQL’s repeatable read, Oracle serializable and SQL Server snapshot abort a transaction whose update would overwrite a concurrent update (MySQL InnoDB repeatable read does not).', '**Compare-and-set**: `UPDATE wiki SET content = :new WHERE id = 7 AND content = :old` (or a version column) only writes if nothing changed since the read; otherwise retry. In replicated multi-leader or leaderless stores, locks and CAS do not apply across replicas; use commutative operations or keep siblings (Module 06).'],
      c: ['key', 'Atomic operations > explicit locks / compare-and-set > relying on automatic detection. Know your database.'],
      table: [['Technique', 'Example'], ['Atomic operation', 'UPDATE … SET v = v + 1'], ['Explicit lock', 'SELECT … FOR UPDATE'], ['Automatic detection', 'PostgreSQL repeatable read aborts one txn'], ['Compare-and-set', 'UPDATE … WHERE version = 7'], ['Replicated stores', 'Commutative ops / CRDTs / siblings']],
      o: { rows: { c: ['UPDATE counters SET v = v + 1 (atomic)'], bad: [], hl: [0] }, note: { t: 'Result 44 ✓' } }, m: ['lost update', 'fixed', 'atomic / lock / CAS'] },
    { tag: 'PROBLEM', n: 'Write skew', h: 'Write skew: the on-call doctors',
      p: ['A hospital requires at least one doctor on call per shift. Alice and Bob are both on call and both feel unwell. Each, at almost the same moment, clicks “go off call”. Each transaction checks `SELECT count(*) FROM doctors WHERE on_call AND shift = 1234` → 2, so it is safe to leave; each updates **its own** row to off call. Under snapshot isolation both commit: **no doctor is on call**. The invariant is broken.', 'This is **write skew**: two transactions read the same objects, make a decision based on what they read, and then update **different** objects. It is not a dirty write (different rows) and not a lost update. Atomic single-object operations and automatic lost-update detection do not help.'],
      c: ['warn', 'Write skew: decisions based on a shared read, writes to different rows. Snapshot isolation allows it.'],
      add: ['rows'], o: { rows: { l: 'SHIFT 1234 · ON CALL', c: ['Alice: off call', 'Bob: off call'], bad: [0, 1], hl: [] }, note: { t: 'Both saw count = 2 · both went off call · count = 0 ✗' } }, f: [['alice', 'db', 'acc2', 'count=2 → I leave'], ['bob', 'db', 'bad', 'count=2 → I leave']], m: ['write skew', '!allowed', '?'] },
    { tag: 'CONCEPT', n: 'More examples', h: 'Write skew is everywhere',
      p: ['**Meeting room booking**: check no booking overlaps 12:00–13:00, then insert one; two concurrent bookings both succeed. **Multiplayer games**: two players move different figures to the same square. **Claiming a username**: check it is free, then insert (a unique constraint saves you here). **Preventing double-spending**: check balance across several spending items, then insert a new item. **Inventory**: two orders each check that stock across warehouses is sufficient and reserve in different rows.', 'The pattern: 1) SELECT checks a condition; 2) the application decides; 3) it writes, and the write changes the result of step 1 for the other transaction.'],
      c: ['key', 'Pattern: read a condition → decide → write something that would change the other transaction’s read.'],
      table: [['Case', 'Check', 'Write'], ['On-call doctors', 'count(on call) ≥ 2', 'Set own row off call'], ['Room booking', 'No overlapping booking', 'Insert booking'], ['Username', 'Name unused', 'Insert user'], ['Spending', 'Sum(spent) + new ≤ limit', 'Insert spending item']],
      o: { note: { t: 'SELECT … → if OK → INSERT/UPDATE (changes the SELECT result)' } } },
    { tag: 'CONCEPT', n: 'Phantoms', h: 'Phantoms: you cannot lock what is not there',
      p: ['For the doctors, the rows being checked exist, so `SELECT … FOR UPDATE` on them prevents the skew: the second transaction waits. But in the meeting room example the check is for the **absence** of rows (no booking in that time slot). There is nothing to lock. A write in one transaction changing the result of a search query in another is a **phantom**.', 'Snapshot isolation avoids phantoms in read-only queries (the snapshot is fixed), but read-write transactions like these suffer write skew via phantoms.'],
      c: ['warn', 'Phantom: a write creates a row that matches another transaction’s search condition. FOR UPDATE cannot lock absent rows.'],
      o: { rows: { l: 'ROOM 7 · 12:00–13:00', c: ['(no booking) ← T1 checks', '(no booking) ← T2 checks', 'T1 inserts · T2 inserts → double booking'], bad: [2] }, note: { t: 'No rows to lock: both checks pass' } }, m: ['phantom', '!allowed', '?'] },
    { tag: 'SOLUTION', n: 'Fixes', h: 'Fixing write skew and phantoms',
      p: ['**Serializable isolation** (next lesson) prevents all of these automatically: the best option where available. **Explicit locks** on the rows the decision depends on: `SELECT * FROM doctors WHERE on_call AND shift = 1234 FOR UPDATE`. **Constraints**: a unique index stops double usernames; an exclusion constraint (PostgreSQL `EXCLUDE USING gist` on time ranges) stops overlapping bookings. **Materialising conflicts**: create a table of time slots for each room × 15 minutes in advance, so a booking can `SELECT … FOR UPDATE` the slot rows: you turn a phantom into a lock on concrete rows.', 'Materialising conflicts is ugly and leaks concurrency control into the data model; prefer serializable isolation or a declarative constraint.'],
      c: ['key', 'Prefer serializable isolation or a declarative constraint; use explicit locks or materialised conflicts otherwise.'],
      o: { rows: { l: 'ROOM 7 · SLOTS', c: ['12:00 slot (locked by T1)', '12:15 slot (locked by T1)', 'T2 waits → sees booking → refuses'], bad: [], hl: [0, 1] }, note: { t: 'EXCLUDE USING gist (room WITH =, during WITH &&) — or SERIALIZABLE' } }, m: ['write skew', 'fixed', 'serializable / constraint / lock'] },
    { tag: 'THEORY', n: 'Anomaly map', h: 'Theory: the full anomaly map',
      p: ['Putting it together: dirty reads and dirty writes are prevented by read committed; read skew by snapshot isolation; lost updates by atomic ops, locks, CAS or automatic detection; write skew and phantoms only by serializable isolation, explicit locks on the right rows, constraints or materialised conflicts.', 'Academic work (Adya’s isolation levels, the Berenson et al. critique) formalises these anomalies as cycles in a dependency graph between transactions, which is also how serializable snapshot isolation detects them.'],
      c: ['tip', 'Use the anomaly table to check each critical code path against your database’s actual isolation level.'],
      table: [['Anomaly', 'Prevented by'], ['Dirty read/write', 'Read committed'], ['Read skew', 'Snapshot isolation'], ['Lost update', 'Atomic op, FOR UPDATE, CAS, auto-detect'], ['Write skew', 'Serializable, FOR UPDATE on decision rows'], ['Phantom', 'Serializable, constraints, materialised conflicts, index-range locks']],
      o: { note: { t: 'Audit: which of your transactions read-then-decide-then-write?' } } },
    { tag: 'CASE', n: 'Ticket sale', h: 'Case: never oversell a concert',
      p: ['1,000 seats; many concurrent buyers. Naive: `SELECT count(*) FROM tickets WHERE event = 9` then insert if < 1,000: write skew, oversells under load. Better: an atomic conditional update on an event row `UPDATE events SET sold = sold + 1 WHERE id = 9 AND sold < 1000` (single-row atomic operation, check rows affected); or pre-create 1,000 seat rows and claim one with `UPDATE seats SET holder = :u WHERE event = 9 AND holder IS NULL LIMIT 1 … FOR UPDATE SKIP LOCKED`; or run the purchase at SERIALIZABLE and retry on serialization failures.', 'Under high contention the single counter row becomes a hot spot; seat rows with SKIP LOCKED spread the contention.'],
      c: ['tip', 'Turn the invariant into a single-row atomic conditional update, or claim pre-created rows with SKIP LOCKED.'],
      o: { note: { t: 'UPDATE events SET sold = sold + 1 WHERE id = 9 AND sold < 1000 → rows = 1 ?' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: concurrent-write anomalies',
      table: [['Anomaly', 'Shape', 'Fix'], ['Lost update', 'Two read-modify-writes on one object', 'Atomic op, lock, CAS'], ['Write skew', 'Shared read, different writes', 'Serializable, lock decision rows'], ['Phantom', 'Write changes another’s search result', 'Serializable, constraint, materialise'], ['Over-selling', 'Check-then-insert', 'Conditional atomic update / seat rows']],
      c: ['key', 'Read-modify-write and check-then-act patterns need atomic operations, locks, constraints or serializability.'],
      o: { note: { t: 'Next: serializability.' } } },
  ],
  code: { title: 'SQL · FIXING LOST UPDATES AND WRITE SKEW', src: `-- Lost update: let the database do the read-modify-write atomically
UPDATE counters SET value = value + 1 WHERE key = 'page:42';

-- Compare-and-set with a version column
UPDATE wiki_pages SET body = :new, version = version + 1
WHERE id = 7 AND version = :version_read;            -- 0 rows → someone else won → retry

-- Write skew: lock the rows the decision depends on
BEGIN;
SELECT * FROM doctors WHERE on_call AND shift_id = 1234 FOR UPDATE;
-- count >= 2 ? then:
UPDATE doctors SET on_call = false WHERE name = 'Alice' AND shift_id = 1234;
COMMIT;

-- Phantoms: a declarative exclusion constraint (PostgreSQL)
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE bookings ADD CONSTRAINT no_overlap
  EXCLUDE USING gist (room_id WITH =, during WITH &&);` },
  quiz: [
    ['Which is the best fix for a counter increment lost update?', ['Retry forever', 'An atomic UPDATE … SET v = v + 1', 'Read uncommitted', 'A cache'], 1, 'Database does read-modify-write.'],
    ['Write skew involves…', ['Two writes to the same row', 'Two transactions reading the same data and updating different rows based on it', 'Dirty reads', 'Crashes'], 1, 'Shared read, different writes.'],
    ['Why can’t SELECT … FOR UPDATE prevent double-booking an empty room slot?', ['It is too slow', 'There are no rows to lock when checking for absence (phantom)', 'It locks the whole table', 'It needs Redis'], 1, 'Phantoms.'],
  ],
},

'serializability': {
  min: 18, ref: 'DDIA ch.7 (Serializability) · Cahill et al. “Serializable Isolation for Snapshot Databases” (2008)',
  learn: ['Define serializability and why it is the strongest isolation level', 'Explain actual serial execution and stored procedures (VoltDB, Redis, Datomic)', 'Explain two-phase locking, predicate and index-range locks, and deadlocks', 'Explain serializable snapshot isolation (SSI): optimistic detection', 'Choose between them by contention and workload'],
  met: ['Technique', 'Throughput', 'Waiting / aborts'],
  nodes: {
    t1: { x: 120, y: 140, l: 'T1', i: 'code', w: 130, t2: 'service' },
    t2: { x: 120, y: 380, l: 'T2', i: 'code', w: 130, t2: 'service' },
    ex: { x: 480, y: 260, l: 'Single-threaded executor', i: 'gear', sub: 'one txn at a time', w: 230, t2: 'service' },
    lock: { x: 480, y: 120, l: 'Lock manager', i: 'lock', sub: 'shared / exclusive', w: 200, t2: 'coord' },
    ssi: { x: 480, y: 400, l: 'SSI tracker', i: 'eye', sub: 'stale-read detection', w: 200, t2: 'monitor' },
    db: { k: 'db', x: 830, y: 260, l: 'Data', i: 'db', w: 160, t2: 'sql' },
    note: { k: 'text', x: 830, y: 450, w: 320, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Strongest level', h: 'Serializability: the strongest isolation',
      p: ['Weak isolation levels are hard to reason about, inconsistently named, and hard to test for. **Serializable isolation** removes the whole problem: it guarantees that even though transactions run concurrently, the result is the same as if they had run **one at a time, in some serial order**. If each transaction is correct when run alone, the system is correct under concurrency.', 'Why isn’t everyone using it? Performance. There are three main implementation techniques with different costs: actual serial execution, two-phase locking, and serializable snapshot isolation.'],
      c: ['key', 'Serializable: the outcome equals some serial order. Correct alone ⇒ correct together.'],
      show: ['t1', 't2', 'db', 'note'], o: { note: { t: 'Three ways: serial execution · 2PL (pessimistic) · SSI (optimistic)' } }, f: [['t1', 'db', 'acc2', ''], ['t2', 'db', 'acc2', '']], m: ['?', '?', '?'] },
    { tag: 'CONCEPT', n: 'Serial execution', h: 'Technique 1: actually run one at a time',
      p: ['The simplest way to avoid concurrency problems is to remove concurrency: execute transactions **one at a time on a single thread**. This became practical around 2007 because RAM got cheap enough to keep the active dataset in memory, and OLTP transactions are usually short with few reads and writes. VoltDB/H-Store, Redis (commands and Lua scripts) and Datomic use it.', 'A single thread avoids lock overhead, so it can be faster than a concurrent system, but throughput is limited to one CPU core.'],
      c: ['key', 'Serial execution: one thread, in-memory data, short transactions. No locks needed; one core of throughput.'],
      add: ['ex'], o: { ex: { s: 'good', p: 'T1 then T2' }, note: { t: 'Redis: every command (and Lua script) runs atomically on one thread' } }, f: [['t1', 'ex', 'acc2', 'queue'], ['t2', 'ex', 'acc2', 'queue'], ['ex', 'db', 'good', 'one at a time']], m: ['serial', 'one core', 'none'] },
    { tag: 'CONCEPT', n: 'Stored procedures', h: 'Stored procedures, not interactive transactions',
      p: ['An interactive transaction (the application sends a query, waits, thinks, sends the next one) spends most of its time waiting on the network and the application. With one thread, that waiting would stall everyone. So serial systems require the **whole transaction to be submitted at once** as a **stored procedure** (VoltDB in Java or Groovy, Redis in Lua, Datomic in Java/Clojure). All data must be in memory so the procedure never waits for disk.', 'To scale beyond one core, **partition** the data so each partition has its own thread; single-partition transactions run in parallel, but cross-partition transactions need coordination and are much slower (VoltDB reports around 1,000 cross-partition writes per second).'],
      c: ['tip', 'Serial execution works if transactions are small, fast, submitted whole, mostly single-partition, and data fits in memory.'],
      table: [['Requirement', 'Why'], ['Transactions short and fast', 'One slow txn stalls all'], ['Submitted as stored procedures', 'No network waits mid-transaction'], ['Active data in memory', 'No disk waits'], ['Mostly single-partition', 'Scale across cores without coordination'], ['Low write throughput per partition', 'One core per partition']],
      o: { note: { t: 'EVAL "local v = redis.call(\'GET\', KEYS[1]) …" 1 key → atomic' } } },
    { tag: 'CONCEPT', n: 'Two-phase locking', h: 'Technique 2: two-phase locking (2PL)',
      p: ['For about 30 years 2PL was the only widely used serializability algorithm. Readers and writers both lock: a transaction that **reads** an object takes a **shared lock**; one that **writes** takes an **exclusive lock**. Several readers can share; a writer must wait for all readers and writers to release, and readers must wait for a writer. Locks are held until the transaction **commits or aborts** (that is the “two phases”: acquire during execution, release at the end).', 'Unlike snapshot isolation, **writers block readers and readers block writers**. MySQL InnoDB and SQL Server serializable, and DB2 repeatable read, use 2PL. (Not to be confused with two-phase *commit*, Module 09.)'],
      c: ['key', '2PL: shared locks for reads, exclusive for writes, all held to commit. Readers and writers block each other.'],
      hide: ['ex'], add: ['lock'], o: { lock: { s: 'hot', p: 'T2 waits for T1' }, note: { t: 'T1 reads row (S lock) · T2 wants to write row (X lock) → waits' } }, f: [['t1', 'lock', 'acc2', 'S lock'], ['t2', 'lock', 'bad', 'X lock: wait'], ['lock', 'db', 'good', '']], m: ['2PL', 'contention-bound', '!waits'] },
    { tag: 'PROBLEM', n: '2PL costs', h: 'Problem: 2PL performance and deadlocks',
      p: ['Locking overhead, and much more importantly reduced concurrency: one long-running transaction or one that reads lots of data blocks everyone touching the same rows, so 2PL databases have unstable, sometimes very high **tail latency** under contention. **Deadlocks** are frequent: T1 waits for T2’s lock while T2 waits for T1’s. The database detects the cycle and aborts one transaction, which the application must retry, wasting the work.', 'This is why many applications run at weaker levels in 2PL databases, reintroducing the anomalies of the previous lesson.'],
      c: ['warn', '2PL can cause long waits, unpredictable p99 latency and deadlocks that force retries.'],
      o: { lock: { s: 'bad', p: 'deadlock: T1 ⇄ T2' }, note: { t: 'T1 holds A wants B · T2 holds B wants A → abort one' } }, f: [['t1', 'lock', 'bad', 'wait for B'], ['t2', 'lock', 'bad', 'wait for A']], m: ['2PL', 'low under contention', '!deadlocks'] },
    { tag: 'CONCEPT', n: 'Predicate locks', h: 'Predicate and index-range locks (stopping phantoms)',
      p: ['To prevent phantoms (write skew on absent rows), 2PL needs locks on **conditions**, not just existing rows: a **predicate lock** on “bookings for room 123 between 12:00 and 13:00” blocks any transaction trying to insert a matching row, even though it does not exist yet. Checking predicates is expensive, so real databases use **index-range locks** (next-key locking): lock the index range covering the condition (e.g. all bookings for room 123, or for the whole time range). It may lock more than needed but is cheap.', 'Without a suitable index, the database falls back to a shared lock on the whole table: correct but slow.'],
      c: ['tip', 'Serializable 2PL locks index ranges (next-key locks) to block phantom inserts; add the right index to keep locks narrow.'],
      o: { lock: { s: 'hot', p: 'range lock: room 123, any time' }, note: { t: 'InnoDB next-key lock on index (room_id = 123) blocks the phantom INSERT' } } },
    { tag: 'SOLUTION', n: 'SSI', h: 'Technique 3: serializable snapshot isolation (SSI)',
      p: ['SSI (Cahill et al., 2008) provides full serializability with only a small penalty compared to snapshot isolation. It is **optimistic**: transactions run on a snapshot without blocking each other; at commit time the database checks whether the transaction’s **premise** (what it read) is still valid. If it read data that another committed transaction has since changed, it may have made a decision on stale data, so it is **aborted** and must be retried.', 'Used in PostgreSQL’s SERIALIZABLE level (since 9.1), FoundationDB and CockroachDB (with variations). Contrast: 2PL is **pessimistic** (assume conflicts, block early); SSI is optimistic (assume no conflicts, check at commit).'],
      c: ['key', 'SSI: run on snapshots without blocking, detect stale premises at commit, abort and retry the loser.'],
      hide: ['lock'], add: ['ssi'], o: { ssi: { s: 'good', p: 'T2 read stale → abort' }, note: { t: 'Doctors: Alice commits first · Bob’s premise (count = 2) is stale → Bob aborts → retry sees 1' } }, f: [['t1', 'ssi', 'acc2', 'commit ✓'], ['t2', 'ssi', 'bad', 'commit ✗ (retry)'], ['ssi', 'db', 'good', '']], d: ['+ Detects stale reads', '+ Detects writes affecting prior reads', '- No blocking'], m: ['SSI', '+near snapshot', 'aborts under contention'] },
    { tag: 'THEORY', n: 'How SSI detects', h: 'Theory: how SSI detects conflicts',
      p: ['Two situations make a read stale. **Reading an outdated MVCC version**: when a transaction reads, the database notes any uncommitted writes it ignored (by MVCC visibility); at commit, if any of those writers has committed, the reader must abort (only if it wrote something; read-only transactions are fine). **Writes that affect prior reads**: the database records which transactions read which ranges (using index-range information, like 2PL’s locks but non-blocking “tripwires”); when a transaction writes, it notifies transactions that read the affected data that their reads may be outdated.', 'Tracking at coarser granularity is cheaper but aborts more transactions unnecessarily. Performance depends on contention: SSI is great with low contention and short transactions, and aborts a lot when many transactions read-modify-write the same hot data.'],
      c: ['tip', 'SSI tracks stale MVCC reads and read-write dependencies; aborts rise with contention and long read-write transactions.'],
      table: [['', 'Serial execution', '2PL', 'SSI'], ['Approach', 'No concurrency', 'Pessimistic locking', 'Optimistic, detect at commit'], ['Readers block writers?', 'n/a', 'Yes', 'No'], ['Failure mode', 'Slow txn stalls all', 'Waits, deadlocks', 'Aborts and retries'], ['Scales across cores', 'Via partitions', 'Yes (contention-bound)', 'Yes (distributable)']],
      o: { note: { t: 'Low contention: SSI ≈ snapshot speed · high contention: many retries' } } },
    { tag: 'CASE', n: 'Choosing', h: 'Case: choosing a serializable approach',
      p: ['A ledger service with short, partitionable transactions and tiny data per account: serial execution per partition (VoltDB-style) or Redis Lua for counters. A relational app with occasional complex transactions and low contention: PostgreSQL SERIALIZABLE (SSI) with a retry loop on serialization failure (SQLSTATE 40001). A workload with very hot rows: SSI and 2PL both suffer; redesign the hot spot (atomic conditional updates, sharded counters, queues that serialise access per key).', 'Whatever you choose, wrap transactions in retry logic with backoff and keep them short.'],
      c: ['key', 'Serializable needs a retry loop. Keep transactions short; redesign hot spots instead of fighting them with isolation.'],
      o: { note: { t: 'catch SQLSTATE 40001 → retry with backoff (max N times)' } }, m: ['choose per workload', '—', 'retry loop'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: serializability',
      table: [['Technique', 'Idea', 'Used by'], ['Serial execution', 'One thread, stored procedures, in memory', 'VoltDB, Redis, Datomic'], ['Two-phase locking', 'Shared/exclusive locks to commit, range locks', 'InnoDB serializable, SQL Server, DB2'], ['SSI', 'Snapshot + commit-time conflict detection', 'PostgreSQL serializable, FoundationDB, CockroachDB']],
      c: ['key', 'Serializability makes concurrency bugs impossible; choose the implementation that suits your contention and latency needs.'],
      o: { note: { t: 'Next module: distributed systems and consensus.' } } },
  ],
  code: { title: 'PYTHON · SERIALIZABLE WITH A RETRY LOOP (POSTGRESQL)', src: `import random, time
import psycopg
from psycopg import errors

def go_off_call(conn, doctor, shift):
    for attempt in range(5):
        try:
            with conn.transaction():
                conn.execute("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE")
                n = conn.execute("SELECT count(*) FROM doctors WHERE on_call AND shift_id = %s",
                                 (shift,)).fetchone()[0]
                if n < 2:
                    return False                          # would leave nobody on call
                conn.execute("UPDATE doctors SET on_call = false WHERE name = %s AND shift_id = %s",
                             (doctor, shift))
            return True
        except errors.SerializationFailure:               # SQLSTATE 40001: SSI aborted us
            time.sleep((2 ** attempt) * 0.01 + random.random() * 0.01)
    raise RuntimeError("too much contention")` },
  quiz: [
    ['Which technique makes readers and writers block each other?', ['SSI', 'Two-phase locking', 'Snapshot isolation', 'Read committed'], 1, 'Pessimistic locks.'],
    ['Why do serial-execution databases use stored procedures?', ['For security', 'So a transaction never waits on the network mid-way, which would stall the single thread', 'To save disk', 'For indexes'], 1, 'No interactive waits.'],
    ['What does SSI do when a transaction’s premise became stale?', ['Blocks it', 'Aborts it at commit so it can retry', 'Ignores it', 'Downgrades isolation'], 1, 'Optimistic detection.'],
  ],
},
};
