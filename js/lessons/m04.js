// Module 04 · Data Models & Encoding (DDIA ch.2, ch.4). Original text; books cited as further reading.
export default {
'data-models': {
  min: 17, ref: 'DDIA ch.2 (Data Models and Query Languages)',
  learn: ['Compare the relational, document and graph models by the shape of the data', 'Explain the object-relational impedance mismatch', 'Handle one-to-many, many-to-one and many-to-many relationships in each model', 'Contrast schema-on-write and schema-on-read', 'Know declarative query languages: SQL, Cypher, SPARQL/Datalog, MapReduce-style queries'],
  met: ['Model', 'Joins needed', 'Locality', 'Schema'],
  nodes: {
    app: { x: 120, y: 260, l: 'Application objects', i: 'code', sub: 'résumé: user, jobs, schools', w: 210, t2: 'service' },
    rel: { k: 'db', x: 480, y: 120, l: 'Relational', i: 'db', sub: 'users, positions, education', w: 200, t2: 'sql' },
    doc: { k: 'doc', x: 480, y: 270, l: 'Document', i: 'doc', sub: '{ user, positions: [...] }', w: 220, t2: 'nosql' },
    graph: { x: 480, y: 420, l: 'Graph', i: 'graph', sub: 'vertices + edges', w: 200, t2: 'nosql' },
    tables: { k: 'chips', x: 820, y: 120, w: 300, l: 'TABLES', c: ['users', 'positions', 'education', 'regions', 'orgs'] },
    json: { k: 'text', x: 820, y: 290, w: 300, l: 'JSON', t: '{"user_id":251,"name":"Ada","positions":[{"title":"CTO","org":"Analytic"}],"region_id":"r_uk"}' },
    note: { k: 'text', x: 820, y: 450, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Layers', h: 'Every application is layers of data models',
      p: ['An application models the world in objects (users, orders, résumés). It stores them through a general-purpose data model (tables, JSON documents, graphs). The database represents that model as bytes in memory and on disk; hardware represents those bytes as electrical charges. Each layer hides the one below behind a clean model.', 'The data model you choose at the storage layer shapes everything above it: which questions are easy to ask, which are expensive, how the code looks, and how the data can evolve. This lesson compares the three dominant general-purpose models using one example: a professional profile (a résumé) with jobs, schools, a region and connections to other people.'],
      c: ['key', 'A data model is not just storage: it decides which operations are natural and which are painful.'],
      show: ['app', 'note'], o: { note: { t: 'Objects → data model (tables / documents / graph) → bytes → hardware' } }, m: ['—', '—', '—', '—'] },
    { tag: 'CONCEPT', n: 'Relational', h: 'The relational model',
      p: ['Proposed by Edgar Codd in 1970, the relational model organises data into **relations** (tables) of unordered **tuples** (rows). Relationships are expressed by keys: a `positions` row has a `user_id` foreign key. Queries are declarative (SQL), and a query optimiser chooses access paths, so adding an index does not change any query.', 'It won because it generalised well: business data processing, then web apps, analytics and more, all fit tables. Normalisation keeps each fact in one place, so updates are consistent.'],
      c: ['key', 'Relational: data in tables, relationships by keys, declarative queries, optimiser picks the access path.'],
      add: ['rel', 'tables'], o: { rel: { s: 'acc' }, note: { t: 'résumé = 1 users row + N positions rows + M education rows (joined by user_id)' } }, f: [['app', 'rel', 'acc2', 'SQL + joins']], m: ['relational', '3 joins', 'scattered', 'on write'] },
    { tag: 'PROBLEM', n: 'Impedance mismatch', h: 'Problem: objects do not look like tables',
      p: ['Application code works with nested objects: a `User` with a list of `Position` objects, each with an `Organisation`. Storing that in tables means splitting it across several tables and reassembling it with joins on every read. The awkward translation layer between objects and tables is the **object-relational impedance mismatch**; ORMs (Hibernate, SQLAlchemy, ActiveRecord) reduce the boilerplate but cannot remove the mismatch.', 'For a self-contained tree of data that is always loaded together, a multi-table representation adds joins and code without adding value.'],
      c: ['warn', 'ORMs hide the translation, not its cost: N+1 queries and leaky abstractions follow.'],
      o: { app: { s: 'hot', sub: 'User → Positions → Org' }, note: { t: 'Load one résumé: SELECT users… JOIN positions… JOIN education… (or N+1 ORM queries)' } } },
    { tag: 'CONCEPT', n: 'Document', h: 'The document model',
      p: ['A **document database** (MongoDB, Couchbase, DynamoDB items, PostgreSQL JSONB) stores each résumé as one JSON document containing the nested positions and education. The tree structure of one-to-many relationships is explicit, and loading a profile is one read with excellent **locality**: all the data is stored together.', 'Documents usually do not enforce a schema (**schema-on-read**: the structure is interpreted when the data is read). This is flexible when records are heterogeneous or the structure is decided by external systems.'],
      c: ['tip', 'Document model fits tree-shaped data that is read and written as a whole (one-to-many, few cross-references).'],
      add: ['doc', 'json'], o: { doc: { s: 'good' }, rel: { s: '' }, note: { t: 'one document, one read, data stored together (locality)' } }, f: [['app', 'doc', 'good', 'get(user_id)']], m: ['document', '+0', '+one place', 'on read'] },
    { tag: 'PROBLEM', n: 'Many-to-one', h: 'Problem: many-to-one and many-to-many relationships',
      p: ['Each résumé has a region (“Greater London”) and employers (“Analytic Ltd”). Storing the text in every document duplicates it: renaming a region means updating millions of documents, and spelling drifts. Storing an ID instead (`region_id: "r_uk"`) is normalisation, which needs a join to display the name. Document databases historically had weak join support, so the application does the join with extra queries.', 'As applications grow, data tends to become more interconnected: organisations become entities with pages, recommendations link one user to another. Many-to-many relationships push documents toward relational or graph models.'],
      c: ['warn', 'Documents are great for one-to-many trees; many-to-one and many-to-many need references and joins, which document stores handle less well.'],
      o: { doc: { s: 'hot', p: 'region name in 4M docs?' }, note: { t: 'Text copied into every doc → hard to update. IDs → app-side joins.' } }, m: ['document', '!app joins', 'one place', 'on read'] },
    { tag: 'THEORY', n: 'History', h: 'Theory: we have been here before (hierarchical vs network vs relational)',
      p: ['In the 1960s–70s, IBM’s IMS used a **hierarchical model**: records nested in trees, like JSON documents, good for one-to-many and bad for many-to-many. The **network model** (CODASYL) allowed records to have multiple parents connected by pointers; queries were imperative **access paths** that followed pointers from record to record, so changing the access path meant rewriting application code.',
        'The relational model replaced both by making access paths the optimiser’s job. Modern document databases are hierarchical-model-like for data inside a document but use relational-style references (IDs and lookups) between documents, and they increasingly add joins. Relational databases, in turn, added JSON columns. The models are converging.'],
      c: ['key', 'Document DBs resemble the old hierarchical model inside a document and relational references between documents. Models are converging.'],
      table: [['Model', 'Era', 'Relationships', 'Access path'], ['Hierarchical (IMS)', '1960s', 'Trees', 'Fixed by structure'], ['Network (CODASYL)', '1970s', 'Pointers, many parents', 'Programmer navigates'], ['Relational', '1970s →', 'Keys, joins', 'Optimiser chooses'], ['Document', '2000s →', 'Nesting + references', 'Mostly by key']],
      o: { note: { t: 'IMS (trees) → CODASYL (pointers) → relational (optimiser) → documents (trees again) → convergence' } } },
    { tag: 'CONCEPT', n: 'Schemas', h: 'Schema-on-write vs schema-on-read',
      p: ['**Schema-on-write** (relational): the database enforces a declared schema when data is written; every row conforms. **Schema-on-read** (document): the structure is implicit and interpreted by the code that reads it. It is like static vs dynamic typing.', 'Changing a field shows the difference. Splitting `name` into `first_name` and `last_name`: with schema-on-read, new documents use the new fields and the reading code handles both shapes. With schema-on-write, you run a migration (`ALTER TABLE` plus an `UPDATE` to backfill). Modern databases make many `ALTER TABLE` operations fast, but large rewrites can still be slow.'],
      c: ['tip', 'Schema-on-read suits heterogeneous or externally defined data; schema-on-write documents and enforces structure for everyone.'],
      table: [['', 'Schema-on-write', 'Schema-on-read'], ['Like', 'Static typing', 'Dynamic typing'], ['Enforced by', 'Database', 'Application code'], ['Change', 'Migration', 'Handle old + new shapes in code'], ['Best for', 'Uniform records', 'Heterogeneous records']],
      o: { doc: { s: '', p: null }, note: { t: 'if (user.name && !user.first_name) user.first_name = user.name.split(" ")[0]' } } },
    { tag: 'CONCEPT', n: 'Graph', h: 'Graph-like data models',
      p: ['When many-to-many relationships dominate (social networks, road networks, knowledge graphs, fraud rings, the web), model data as a **graph**: **vertices** (people, places, organisations) and **edges** (knows, works_at, located_in). In the **property graph** model (Neo4j, Neptune, JanusGraph), both have labels and key-value properties; edges can connect any two vertices, and the graph can be traversed in both directions efficiently.', 'The **triple-store** model (RDF) stores everything as (subject, predicate, object) triples, which is equivalent. Graphs make it easy to evolve: add new kinds of vertices and edges without changing a schema.'],
      c: ['key', 'Graphs model many-to-many and heterogeneous connections naturally; traversals of variable length are the core operation.'],
      add: ['graph'], hide: ['json'], o: { graph: { s: 'good', sub: 'Ada -knows→ Bob -works_at→ Analytic' }, note: { t: 'Find people who were born in the US and live in Europe: a variable-length traversal' } }, f: [['app', 'graph', 'good', 'traverse']], m: ['graph', 'traversals', 'by edges', 'flexible'] },
    { tag: 'THEORY', n: 'Query languages', h: 'Theory: declarative query languages for every model',
      p: ['**SQL** for relations. **Cypher** for property graphs: `MATCH (p:Person)-[:BORN_IN]->()-[:WITHIN*0..]->(:Location {name:"US"})` follows edges of any length. In SQL the same query needs a recursive common table expression and is far longer. **SPARQL** queries RDF triples; **Datalog** (used in Datomic and as the foundation of many query engines) builds queries from rules that can be combined and reused.',
        'Declarative languages state the result, not the algorithm, so the engine can parallelise, use indexes and change storage without breaking queries. Contrast with imperative access (loops in code) and with **MapReduce** (a lower-level model between the two, used for bulk processing; Module 11).'],
      c: ['tip', 'Pick the model whose query language expresses your common questions concisely; recursion-heavy questions favour graphs.'],
      table: [['Model', 'Language', 'Strength'], ['Relational', 'SQL', 'Joins, aggregation, mature optimisers'], ['Property graph', 'Cypher, Gremlin', 'Variable-length traversals'], ['Triples', 'SPARQL', 'Linked data, semantic web'], ['Rules', 'Datalog', 'Composable recursive rules'], ['Bulk', 'MapReduce', 'Parallel batch processing']],
      o: { note: { t: 'Cypher: (a)-[:KNOWS*1..3]->(b) · SQL: WITH RECURSIVE … UNION ALL …' } } },
    { tag: 'CASE', n: 'Choosing', h: 'Case: one product, three models',
      p: ['A professional network ends up using all three. Profiles are documents (or JSONB in PostgreSQL) loaded in one read. Accounts, billing and jobs applications are relational, because they need transactions and ad-hoc queries. Connections and recommendations (“people you may know”) live in a graph store or an in-memory graph service.', 'This is **polyglot persistence**: each dataset in the model that fits it, kept in sync through events or change data capture (Module 11). The cost is operating several systems and keeping them consistent.'],
      c: ['key', 'Choose per dataset: documents for trees, relational for interlinked records and transactions, graphs for highly connected data.'],
      show: ['app', 'rel', 'doc', 'graph', 'note'], o: { rel: { s: 'good', sub: 'accounts, billing, applications' }, doc: { s: 'good', sub: 'profiles' }, graph: { s: 'good', sub: 'connections' }, note: { t: 'Polyglot persistence: each dataset in the model that fits; sync via CDC/events' } }, f: [['app', 'rel', 'acc2', 'transactions'], ['app', 'doc', 'good', 'profile reads'], ['app', 'graph', 'good', 'traversals']], m: ['polyglot', 'per model', 'per model', 'mixed'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: data models',
      table: [['Model', 'Best for', 'Weak at'], ['Relational', 'Interlinked records, transactions, ad-hoc queries', 'Deep nesting (impedance mismatch)'], ['Document', 'Self-contained trees, locality, flexible schema', 'Many-to-many, joins across docs'], ['Graph', 'Many-to-many, variable-length traversals', 'Bulk aggregation, simple CRUD'], ['Schema-on-write', 'Uniform data, enforced structure', 'Fast heterogeneous change'], ['Schema-on-read', 'Heterogeneous data', 'Guarantees about shape']],
      c: ['key', 'Let relationships decide: one-to-many → documents fit; many-to-one and many-to-many → relational or graph.'],
      o: { note: { t: 'Next: designing the data model from the access patterns.' } } },
  ],
  code: { title: 'SQL + CYPHER · SAME DATA, THREE MODELS', src: `-- Relational: résumé split across tables, joined on read
SELECT u.name, p.title, o.name AS org
FROM users u JOIN positions p ON p.user_id = u.id JOIN orgs o ON o.id = p.org_id
WHERE u.id = 251;

-- Document (PostgreSQL JSONB): one row holds the whole tree
SELECT doc->'positions' FROM profiles WHERE id = 251;

-- Recursive SQL: everyone within 3 hops of Ada
WITH RECURSIVE reach(id, depth) AS (
  SELECT 251, 0
  UNION
  SELECT k.friend_id, r.depth + 1 FROM knows k JOIN reach r ON k.person_id = r.id
  WHERE r.depth < 3
) SELECT DISTINCT id FROM reach;

// Cypher (property graph): the same traversal
MATCH (ada:Person {id: 251})-[:KNOWS*1..3]->(p:Person)
RETURN DISTINCT p.name;` },
  quiz: [
    ['Which data fits the document model best?', ['A social graph of friendships', 'A self-contained résumé loaded as a whole', 'Bank transfers between accounts', 'A road network'], 1, 'One-to-many tree, read together.'],
    ['Schema-on-read is most like…', ['Static typing', 'Dynamic typing', 'Encryption', 'Indexing'], 1, 'Structure interpreted at read time.'],
    ['Why did the relational model beat the network model?', ['Faster disks', 'The optimiser chooses access paths, so queries do not encode pointer navigation', 'It used less memory', 'It had no schema'], 1, 'Declarative queries decouple code from storage.'],
  ],
},

'access-patterns': {
  min: 16, ref: 'DDIA ch.2–3 · SDI1 ch.6 (key-value design)',
  learn: ['Start data design from the queries the system must answer', 'Use denormalisation and precomputation deliberately', 'Design keys for key-value and wide-column stores (partition key + sort key)', 'Model one table per access pattern vs single-table design', 'Know the cost of denormalisation: write amplification and consistency'],
  met: ['Reads per page', 'Write cost', 'Consistency risk'],
  nodes: {
    q: { k: 'chips', x: 200, y: 100, w: 340, l: 'ACCESS PATTERNS', c: ['get user', 'user’s orders, newest first', 'order by id', 'orders by status (admin)', 'top products today'] },
    norm: { k: 'db', x: 200, y: 330, l: 'Normalised schema', i: 'db', sub: 'users · orders · items · products', w: 230, t2: 'sql' },
    kv: { k: 'db', x: 560, y: 330, l: 'Wide-column table', i: 'db', sub: 'PK user_id · SK order_ts', w: 230, t2: 'nosql' },
    agg: { x: 860, y: 330, l: 'Precomputed view', i: 'chart', sub: 'top products (hourly)', w: 200, t2: 'cache' },
    rows: { k: 'text', x: 600, y: 120, w: 380, l: 'PARTITION user#42', t: '—' },
    note: { k: 'text', x: 560, y: 470, w: 420, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Queries first', h: 'Start from the questions, not the entities',
      p: ['Relational design traditionally starts from the entities and normalises them; queries come later and the optimiser makes them work. At large scale, and with stores that only support key lookups and range scans, you design the other way round: **list the access patterns first**, with their frequency and latency targets, then shape the data so each common pattern is one cheap read.', 'For an order system: get a user; list a user’s orders newest first (very frequent); fetch an order by id; list orders by status for admins (rare); show today’s top products (frequent, can be slightly stale).'],
      c: ['key', 'Write down every access pattern with its rate and latency target before designing tables.'],
      show: ['q', 'note'], o: { note: { t: '“user’s orders newest first” is 80% of reads → must be one range read' } }, m: ['?', '?', '?'] },
    { tag: 'CONCEPT', n: 'Normalised', h: 'The normalised baseline',
      p: ['A normalised schema stores each fact once: `users`, `orders`, `order_items`, `products`. Writes are simple and consistent. “User’s orders newest first” is `SELECT … FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`, fast with an index on `(user_id, created_at)`. Showing items and product names adds joins.', 'On one relational database this is usually the right design. Problems appear when data is partitioned across many machines (joins across partitions are expensive or unsupported) or when a page needs many joins at very high read rates.'],
      c: ['tip', 'Normalised + the right composite indexes is the default. Denormalise only for measured reasons.'],
      add: ['norm'], o: { norm: { s: 'good' }, note: { t: 'index (user_id, created_at DESC) makes the hot query a range scan' } }, f: [], m: ['3 joins', 'low', 'none'] },
    { tag: 'CONCEPT', n: 'Key design', h: 'Partition key and sort key',
      p: ['Wide-column and key-value stores (Cassandra, DynamoDB, Bigtable, HBase) store rows grouped by a **partition key** and ordered within the partition by a **sort (clustering) key**. A query must name the partition; within it you can read a contiguous range in order. Picking keys is the whole design.', 'For “user’s orders newest first”: partition key `user_id`, sort key `created_at` descending (often prefixed, e.g. `ORDER#2026-12-02T10:31#o_981`). One partition read returns the newest 20 orders, already sorted, from one node.'],
      c: ['key', 'Partition key = which machine and which group; sort key = order within the group. Queries must hit one partition.'],
      add: ['kv', 'rows'], o: { kv: { s: 'good' }, rows: { t: 'ORDER#2026-12-02#o_981 · ORDER#2026-12-01#o_977 · ORDER#2026-11-28#o_960 …' }, note: { t: 'Query(PK = user#42, SK begins_with ORDER#, newest first, limit 20)' } }, f: [['norm', 'kv', 'dim', 'reshaped']], m: ['+1 read', 'low', 'none'] },
    { tag: 'CONCEPT', n: 'Denormalise', h: 'Denormalise to serve reads in one go',
      p: ['To render the order list without joins, copy what the page needs into the order row: product names and thumbnails of the first items, the total, the status. This is **denormalisation**: storing redundant copies arranged for reads. Reads become one request; writes must update every copy.', 'Denormalise data that rarely changes (product name at time of purchase is actually historical fact and *should* be copied) or that can tolerate brief inconsistency. Avoid copying data that changes often and must be consistent everywhere.'],
      c: ['warn', 'Every denormalised copy is a write you must remember and a place inconsistency can appear.'],
      o: { rows: { t: 'ORDER#2026-12-02#o_981 {total: 89, status: shipped, items: [{name: "Desk lamp", img: …}]}' }, note: { t: 'page = 1 partition read · price at purchase copied (historical fact)' } }, m: ['+1 read', '!higher', 'some'] },
    { tag: 'CONCEPT', n: 'Secondary access', h: 'Secondary access patterns: indexes and duplicates',
      p: ['“Orders by status” cannot use the `user_id` partition. Options: a **global secondary index** keyed by status (maintained by the database, eventually consistent in DynamoDB), a second table written by the application (`orders_by_status`), or, for rare admin queries, a scan or an export to an analytics store. Hot status values (“pending”) create hot partitions, so status is often combined with a shard suffix or a date bucket.', 'Rule: every frequent access pattern gets a key structure that serves it directly; rare ones go to indexes, search systems or analytics.'],
      c: ['tip', 'Frequent patterns: dedicated key design. Rare patterns: secondary index, search index or analytics copy.'],
      o: { note: { t: 'GSI: PK status#pending#bucket3 · SK created_at → admin list without scanning all users' } } },
    { tag: 'CONCEPT', n: 'Precompute', h: 'Precompute expensive answers',
      p: ['“Top products today” aggregates millions of order items. Computing it per request is wasteful. Precompute it: a job or stream processor maintains counts and writes the ranked list every minute to a small table or cache entry. Readers read the answer, not the raw data.', 'Materialised views, counters, leaderboards, feed timelines and search indexes are all precomputed read models. The trade-off is staleness and the machinery that keeps them up to date (Module 11).'],
      c: ['key', 'For expensive frequent questions, store the answer. Accept bounded staleness in exchange for cheap reads.'],
      add: ['agg'], o: { agg: { s: 'good', p: 'refresh every 60 s' }, note: { t: 'stream of order events → per-product counters → ranked list (1 read)' } }, f: [['kv', 'agg', 'acc2', 'events']], m: ['1 read', 'higher', 'stale ≤ 60 s'] },
    { tag: 'THEORY', n: 'Single-table', h: 'Theory: single-table design and item collections',
      p: ['Some DynamoDB practitioners store several entity types in **one table**, using generic key names (`PK`, `SK`) so related items share a partition: `PK=USER#42` holds the user profile item (`SK=PROFILE`), the order items (`SK=ORDER#…`) and addresses (`SK=ADDR#…`). One query fetches a user and their recent orders together: a pre-joined **item collection**.',
        'It minimises requests for known patterns but is hard to read, hard to change when new patterns appear, and awkward for analytics. Many teams prefer one table per entity plus indexes. Either way, the principle is the same as with column families in Bigtable: store together what is read together.'],
      c: ['tip', 'Single-table design pre-joins related items in one partition. Powerful for fixed patterns, rigid for new ones.'],
      table: [['PK', 'SK', 'Item'], ['USER#42', 'PROFILE', 'name, email'], ['USER#42', 'ADDR#home', 'address'], ['USER#42', 'ORDER#2026-12-02#o_981', 'order summary'], ['ORDER#o_981', 'ITEM#1', 'line item']],
      o: { note: { t: 'Query PK = USER#42 → profile + addresses + recent orders in one round trip' } } },
    { tag: 'PROBLEM', n: 'Costs', h: 'The costs of designing for reads',
      p: ['**Write amplification**: one logical change updates several copies (order row, admin index, counters). **Consistency**: the copies are updated at different moments; a crash between writes leaves them disagreeing unless you use transactions or an event-driven pipeline with retries. **Rigidity**: a new access pattern may require a backfill of a new table or index over billions of rows.', 'This is why the access-pattern list must be thought through early, and why a change-data-capture pipeline from a source-of-truth table to derived views is often preferred over application code writing many copies.'],
      c: ['warn', 'Denormalisation trades read cost for write cost, consistency work and inflexibility. Count all three.'],
      o: { note: { t: '1 order placed → orders row + status index + product counters + user stats = 4 writes' } }, m: ['1 read', '!4 writes', '!copies drift'] },
    { tag: 'CASE', n: 'Chat messages', h: 'Case: messages in a chat app',
      p: ['Access patterns: latest 50 messages in a channel (constant); older messages on scroll (range); messages by id (rare); search (separate system). Design: partition key `channel_id` plus a time **bucket** (e.g. month) so huge channels do not create unbounded partitions; sort key a time-ordered message id (Snowflake). Reads are one range scan; writes append. Discord used exactly this shape (channel + bucket) for billions of messages.', 'Search goes to an inverted index fed by events; unread counts are precomputed per user.'],
      c: ['key', 'Bucketing the partition key bounds partition size; time-ordered ids make the sort key do the work.'],
      o: { rows: { t: 'PK (channel 7, bucket 2026-12) · SK msg_id (time-ordered) → latest 50 = one range read' }, note: { t: 'Search → inverted index · unread counts → precomputed per user' } }, m: ['+1 read', '1 write', 'low'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: modelling for access patterns',
      table: [['Technique', 'When'], ['Normalised + indexes', 'Default on a single relational DB'], ['Partition + sort key', 'Partitioned stores; one partition per query'], ['Denormalised copies', 'Read-heavy pages, stable data'], ['Secondary indexes', 'Less frequent alternative lookups'], ['Precomputed views', 'Expensive, frequent aggregate questions'], ['Bucketing', 'Bound partition size for large keys']],
      c: ['key', 'List access patterns first, give the frequent ones a direct key path, precompute the expensive ones, and budget for the write and consistency cost.'],
      o: { note: { t: 'Next: how data is encoded on disk and on the wire.' } } },
  ],
  code: { title: 'CQL · ORDERS BY USER, NEWEST FIRST', src: `-- Cassandra: one partition per user, rows sorted by time within it
CREATE TABLE orders_by_user (
  user_id   bigint,
  bucket    text,              -- e.g. '2026-12' to bound partition size
  order_ts  timeuuid,
  order_id  text,
  total     decimal,
  status    text,
  items     list<frozen<map<text, text>>>,   -- denormalised summary
  PRIMARY KEY ((user_id, bucket), order_ts)
) WITH CLUSTERING ORDER BY (order_ts DESC);

-- The hot query: one partition, already sorted
SELECT order_id, total, status, items
FROM orders_by_user WHERE user_id = 42 AND bucket = '2026-12' LIMIT 20;

-- A second table for a second access pattern (written by the app or a CDC job)
CREATE TABLE orders_by_status (
  status text, shard int, order_ts timeuuid, order_id text,
  PRIMARY KEY ((status, shard), order_ts)
) WITH CLUSTERING ORDER BY (order_ts DESC);` },
  quiz: [
    ['In a wide-column store, the partition key determines…', ['The sort order within a group', 'Which node and group a row belongs to; queries must target it', 'The column types', 'The replication factor'], 1, 'Sort key orders rows inside the partition.'],
    ['Main cost of denormalisation?', ['Slower reads', 'More writes and the risk of copies becoming inconsistent', 'Less storage', 'No indexes'], 1, 'Write amplification + consistency.'],
    ['Why bucket a chat channel’s partition key by month?', ['To encrypt messages', 'To bound partition size for very active channels', 'To speed up writes only', 'To avoid sort keys'], 1, 'Unbounded partitions become hot and huge.'],
  ],
},

'encoding-formats': {
  min: 15, ref: 'DDIA ch.4 (Encoding and Evolution)',
  learn: ['Explain encoding (serialisation) and why in-memory structures need it', 'Know the pitfalls of language-specific formats', 'Compare JSON, XML, CSV and their binary variants', 'Understand how Protocol Buffers, Thrift and Avro encode records compactly', 'Choose a format by size, speed, schema support and ecosystem'],
  met: ['Format', 'Bytes', 'Schema', 'Human-readable'],
  nodes: {
    obj: { x: 140, y: 250, l: 'In-memory object', i: 'code', sub: 'pointers, hash maps', w: 190, t2: 'service' },
    enc: { x: 440, y: 250, l: 'Encoder', i: 'gear', sub: 'serialise', w: 160, t2: 'service' },
    bytes: { k: 'text', x: 760, y: 150, w: 360, l: 'BYTES', t: '—' },
    dec: { x: 760, y: 380, l: 'Decoder (another process)', i: 'gear', sub: 'maybe another language', w: 230, t2: 'service' },
    note: { k: 'text', x: 440, y: 450, w: 380, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Two forms', h: 'Data lives in two forms',
      p: ['In memory, data is objects, structs, lists and hash tables, linked by pointers and optimised for the CPU. To write it to a file, send it over a network or store it in a database, it must become a self-contained **sequence of bytes**. Converting is **encoding** (serialisation, marshalling); the reverse is **decoding** (parsing, deserialisation).', 'Encoding choices affect size on disk and on the wire, CPU cost, which languages can read the data, and above all how easily the data format can **evolve** while old and new code run side by side (next lesson).'],
      c: ['key', 'Pointers mean nothing outside a process. Everything that leaves memory must be encoded.'],
      show: ['obj', 'enc', 'bytes', 'dec', 'note'], o: { bytes: { t: '{userName: "Martin", favoriteNumber: 1337, interests: ["daydreaming", "hacking"]}' }, note: { t: 'object → bytes → (disk / network) → bytes → object' } }, f: [['obj', 'enc', 'acc2', ''], ['enc', 'bytes', 'good', ''], ['bytes', 'dec', 'good', '']], m: ['—', '—', '—', '—'] },
    { tag: 'PROBLEM', n: 'Language formats', h: 'Problem: language-specific formats',
      p: ['Java’s `Serializable`, Python’s `pickle`, Ruby’s `Marshal` encode objects with almost no effort. But the bytes are tied to one language (others cannot read them), often to one version of a class, and decoding can instantiate arbitrary classes, which has repeatedly led to **remote code execution** vulnerabilities. Performance and compatibility are usually afterthoughts.', 'They are fine for short-lived, same-process caches; they are a poor choice for anything stored or exchanged between services.'],
      c: ['warn', 'Never deserialise untrusted data with pickle or Java serialisation: it can execute code.'],
      o: { bytes: { t: '\\x80\\x04\\x95…cbuiltins … (pickle: only Python can read it, and it may run code)' }, enc: { s: 'bad' }, note: { t: 'Tied to one language and class version; insecure for untrusted input' } }, m: ['pickle', '~110', 'none', 'no'] },
    { tag: 'CONCEPT', n: 'Text formats', h: 'JSON, XML and CSV',
      p: ['Standardised text formats are readable by every language and by humans. **JSON** is ubiquitous for web APIs; **XML** is verbose but has schemas and namespaces; **CSV** is simple but has no types and fragile escaping. All share problems: number ambiguity (JSON cannot distinguish integers from floats, and numbers above 2⁵³ lose precision in JavaScript, a real issue for 64-bit ids, which Twitter therefore sends as strings too), no binary strings (base64 adds 33%), optional and rarely enforced schemas, and verbosity (field names repeated in every record).', 'For public APIs and configuration, readability and ubiquity usually win.'],
      c: ['tip', 'Send 64-bit ids as strings in JSON. Numbers above 2⁵³ silently lose precision in JavaScript.'],
      o: { enc: { s: '' }, bytes: { t: '{"userName":"Martin","favoriteNumber":1337,"interests":["daydreaming","hacking"]}  (81 bytes)' }, note: { t: 'Readable, universal, verbose; weak types; no binary' } }, m: ['JSON', '81', 'optional', 'yes'] },
    { tag: 'CONCEPT', n: 'Binary JSON', h: 'Binary JSON variants',
      p: ['MessagePack, BSON, CBOR and others encode the JSON data model in binary: type tags and lengths instead of quotes and commas. MessagePack shrinks the example to about 66 bytes. The saving is modest because **field names are still included** in every record, since there is no schema to say what the fields are.', 'They help when parsing speed matters more than readability, but they lose the main benefit of JSON (humans can read it) while keeping its main cost (repeated names).'],
      c: ['tip', 'Without a schema, binary encodings still repeat field names in every record, which limits compression.'],
      o: { bytes: { t: '83 a8 userName a6 Martin ae favoriteNumber cd 05 39 a9 interests 92 …  (66 bytes)' }, note: { t: 'MessagePack: type tags + lengths; names still present' } }, m: ['MessagePack', '66', 'none', 'no'] },
    { tag: 'CONCEPT', n: 'Protobuf/Thrift', h: 'Protocol Buffers and Thrift: schemas and field tags',
      p: ['**Protocol Buffers** (Google) and **Thrift** (Facebook) require a schema (an IDL): `message Person { string user_name = 1; int64 favorite_number = 2; repeated string interests = 3; }`. Code generators produce classes in many languages. In the encoded bytes, each field is identified by its **tag number** (1, 2, 3) and a wire type, not by its name; integers use variable-length encoding (1337 takes two bytes).', 'Result: the example takes about **33 bytes** in Protobuf (Thrift CompactProtocol ~34). Field names live only in the schema, so the bytes are compact and fast to parse.'],
      c: ['key', 'Protobuf/Thrift: schema with numbered fields; bytes carry tag numbers, not names. Tags must never be reused.'],
      o: { bytes: { t: '0a 06 Martin 10 b9 0a 1a 0b daydreaming 1a 07 hacking  (33 bytes: tag+type, length, value)' }, note: { t: 'field 1 → "Martin", field 2 → varint 1337, field 3 (repeated) → two strings' } }, m: ['Protobuf', '+33', 'required', 'no'] },
    { tag: 'CONCEPT', n: 'Avro', h: 'Avro: no tags at all',
      p: ['**Apache Avro** (from the Hadoop world) also uses a schema, but the encoded bytes contain **no field identifiers**: just values concatenated in schema order (32 bytes for the example). To decode, the reader must know the **exact schema the writer used**. Avro resolves differences between the **writer’s schema** and the **reader’s schema** by matching fields by name, filling defaults for missing ones and ignoring unknown ones.', 'This makes Avro excellent for files and streams with many records of the same schema (store the writer’s schema once in the file header, or a schema version id in each message with a **schema registry**), and for dynamically generated schemas, such as dumping a database table: no hand-assigned tag numbers to manage.'],
      c: ['tip', 'Avro needs the writer’s schema at read time (file header or schema registry) and matches fields by name.'],
      o: { bytes: { t: '0c Martin 02 f2 14 04 16 daydreaming 0e hacking 00  (32 bytes: values only)' }, note: { t: 'reader schema ⟷ writer schema resolved by field name; defaults fill gaps' } }, m: ['Avro', '+32', 'required', 'no'] },
    { tag: 'THEORY', n: 'Why schemas', h: 'Theory: the case for schemas',
      p: ['Binary schema-based formats are compact (names are omitted), fast to parse, and the schema is **documentation that cannot go stale** because decoding depends on it. Keeping a registry of schemas lets you check **compatibility** automatically before deploying a change. Generated code gives compile-time type checking in statically typed languages.',
        'Costs: you need tooling (code generation, a registry), and the bytes are not human-readable without the schema. Many companies use JSON at the edges (public APIs, browsers) and Protobuf or Avro inside (service-to-service, event streams, data lakes).'],
      c: ['key', 'Schemas give compactness, speed, living documentation and automated compatibility checks.'],
      table: [['Format', 'Example size', 'Schema', 'Field ids in bytes'], ['JSON', '81 B', 'Optional', 'Names'], ['MessagePack', '66 B', 'None', 'Names'], ['Thrift Compact', '34 B', 'IDL', 'Tags'], ['Protobuf', '33 B', 'IDL', 'Tags'], ['Avro', '32 B', 'JSON/IDL', 'None (schema order)']],
      o: { note: { t: 'Edges: JSON · Inside: Protobuf/gRPC · Streams and data lakes: Avro (+ registry)' } } },
    { tag: 'CONCEPT', n: 'Columnar & more', h: 'Encodings for analytics and specialised uses',
      p: ['For analytics, data is often stored **column by column** (Parquet, ORC; Module 05): values of one column are adjacent, compress extremely well, and queries read only the columns they need. **Apache Arrow** is a columnar in-memory format shared between processes without copying. **FlatBuffers** and **Cap’n Proto** are laid out so that fields can be read directly from the buffer without a parsing step (zero-copy), useful for games and very low-latency systems.', 'Compression (gzip, zstd, Snappy, LZ4) is orthogonal: apply it on top, trading CPU for size.'],
      c: ['tip', 'Row formats for messages and records; columnar formats for analytics; zero-copy formats when parsing cost matters.'],
      o: { note: { t: 'Parquet/ORC for lakes · Arrow in memory · FlatBuffers zero-copy · zstd on top' } } },
    { tag: 'TRADE-OFF', n: 'Choosing', h: 'Choosing an encoding',
      p: ['Public HTTP APIs and browser clients: JSON (readability, tooling, universal support). Internal RPC: Protobuf with gRPC (compact, typed, generated clients, good compatibility rules). Event streams and data pipelines: Avro or Protobuf with a schema registry. Analytics storage: Parquet. Configuration: YAML/TOML/JSON for humans.', 'The deciding factors: who reads the data (humans, browsers, many languages?), how long it lives (seconds on the wire vs years in a lake), volume (bytes matter at billions of messages), and how it will evolve.'],
      c: ['key', 'Readability at the edges, schemas inside, columns for analytics. Optimise for evolution, not just size.'],
      table: [['Use', 'Typical choice'], ['Public REST API', 'JSON'], ['Service-to-service RPC', 'Protobuf + gRPC'], ['Kafka events', 'Avro/Protobuf + schema registry'], ['Data lake', 'Parquet'], ['Config', 'YAML / TOML']],
      o: { note: { t: 'Who reads it? How long does it live? How much of it? How will it change?' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: encoding formats',
      table: [['Family', 'Pros', 'Cons'], ['Language-specific', 'Effortless', 'One language, insecure, brittle'], ['JSON/XML/CSV', 'Readable, universal', 'Verbose, weak types'], ['Binary JSON', 'Faster parse', 'Still repeats names'], ['Protobuf/Thrift', 'Compact, typed, tags', 'Needs IDL + codegen'], ['Avro', 'Most compact, dynamic schemas', 'Needs writer’s schema'], ['Columnar', 'Analytics, compression', 'Not for single records']],
      c: ['key', 'Pick by audience, lifetime, volume and evolution. Schemas pay for themselves inside a system.'],
      o: { note: { t: 'Next: how formats evolve without breaking old or new code.' } } },
  ],
  code: { title: 'PROTO · AVRO · THE SAME RECORD', src: `// person.proto (Protocol Buffers 3)
syntax = "proto3";
message Person {
  string user_name       = 1;   // tag numbers go on the wire, not names
  int64  favorite_number = 2;
  repeated string interests = 3;
}

// person.avsc (Avro schema, JSON)
{ "type": "record", "name": "Person", "fields": [
    { "name": "userName",       "type": "string" },
    { "name": "favoriteNumber", "type": ["null", "long"], "default": null },
    { "name": "interests",      "type": { "type": "array", "items": "string" } }
] }

# Python: encode with protobuf
# p = Person(user_name="Martin", favorite_number=1337, interests=["daydreaming", "hacking"])
# len(p.SerializeToString())   # 33 bytes vs 81 bytes of JSON` },
  quiz: [
    ['Why are Python pickle and Java serialisation dangerous for untrusted input?', ['They are slow', 'Decoding can instantiate arbitrary classes and execute code', 'They compress badly', 'They need schemas'], 1, 'Remote code execution risk.'],
    ['In Protocol Buffers, what identifies a field in the encoded bytes?', ['Its name', 'Its tag number', 'Its position in the file', 'A hash of the name'], 1, 'Tag + wire type.'],
    ['What must an Avro reader have to decode a record?', ['Nothing', 'The writer’s schema (directly or via a registry/file header)', 'The field tags', 'A JSON copy'], 1, 'Avro bytes have no field identifiers.'],
  ],
},

'schema-evolution': {
  min: 16, ref: 'DDIA ch.4 (Encoding and Evolution)',
  learn: ['Define backward and forward compatibility precisely', 'Explain why rolling upgrades require both', 'Apply Protobuf/Thrift rules: tags, optional fields, removing and renaming', 'Apply Avro writer/reader schema resolution and defaults', 'Avoid data loss when old code rewrites new data'],
  met: ['Old reads new', 'New reads old', 'Safe to deploy'],
  nodes: {
    v1: { x: 160, y: 140, l: 'Service v1', i: 'server', sub: 'schema v1', w: 170 },
    v2: { x: 160, y: 380, l: 'Service v2', i: 'server', sub: 'schema v2 (+ photo_url)', w: 200 },
    db: { k: 'db', x: 540, y: 260, l: 'Shared database / topic', i: 'db', w: 220, t2: 'nosql' },
    reg: { x: 860, y: 140, l: 'Schema registry', i: 'layers', sub: 'compat checks', w: 190, t2: 'coord' },
    note: { k: 'text', x: 820, y: 400, w: 330, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Change is constant', h: 'Old and new code run at the same time',
      p: ['Applications change, and with them the data they store and exchange. But a new version is rarely deployed everywhere at once. Server-side, a **rolling upgrade** replaces nodes a few at a time, so v1 and v2 run side by side for minutes or hours. Client-side, users update mobile apps when they feel like it; some never do. Data written years ago is still in the database.', 'So at any moment, data written by new code may be read by old code, and data written by old code is read by new code. The encoding format must make both work.'],
      c: ['key', 'Assume several versions of code and data coexist. Compatibility is a deployment requirement, not a nicety.'],
      show: ['v1', 'v2', 'db', 'note'], o: { note: { t: 'Rolling upgrade: v1 and v2 read and write the same data for hours' } }, f: [['v1', 'db', 'acc2', 'read/write'], ['v2', 'db', 'acc2', 'read/write']], m: ['?', '?', '?'] },
    { tag: 'CONCEPT', n: 'Definitions', h: 'Backward and forward compatibility',
      p: ['**Backward compatibility**: newer code can read data written by older code. Usually easy, because the author of the new code knows the old format. **Forward compatibility**: older code can read data written by newer code. Harder, because old code must tolerate fields and values it has never seen, typically by ignoring unknown fields.', 'Rolling upgrades need both: v2 reads v1 data (backward) and v1 reads v2 data (forward) while both versions are live. Schema registries call the combination **full compatibility**.'],
      c: ['key', 'Backward: new reads old. Forward: old reads new. Rolling upgrades need both.'],
      table: [['Term', 'Writer', 'Reader'], ['Backward compatible', 'Old code', 'New code'], ['Forward compatible', 'New code', 'Old code'], ['Full', 'Either', 'Either']],
      o: { note: { t: 'v2 reads v1 rows (backward) · v1 reads v2 rows (forward)' } }, f: [['v1', 'db', 'acc2', 'writes v1'], ['db', 'v2', 'good', 'v2 reads v1'], ['v2', 'db', 'acc2', 'writes v2'], ['db', 'v1', 'good', 'v1 reads v2']] },
    { tag: 'CONCEPT', n: 'Protobuf rules', h: 'Evolving Protobuf and Thrift schemas',
      p: ['Fields are identified by **tag numbers**, so names can change freely. **Adding** a field with a new tag is safe both ways: old code skips the unknown tag (forward compatible; the wire type says how many bytes to skip), and new code reading old data sees the field missing and uses its default (backward compatible). New fields therefore cannot be required.', '**Removing** a field is safe only if it was optional, and its tag number must **never be reused** (mark it `reserved`), because old data or old code still uses that tag with the old meaning. Changing a field’s type is risky: widening int32 to int64 works one way but old code reading a large value truncates it.'],
      c: ['warn', 'Never reuse a Protobuf tag number. Reserve it when you delete a field.'],
      o: { v2: { sub: 'adds photo_url = 4' }, note: { t: 'add tag 4 (optional) ✓ · delete tag 2 → reserved 2 ✓ · reuse tag 2 ✗' } }, m: ['yes', 'yes', '+yes'] },
    { tag: 'CONCEPT', n: 'Avro rules', h: 'Evolving Avro schemas',
      p: ['Avro decodes with two schemas: the **writer’s schema** (what the data was written with) and the **reader’s schema** (what the code expects). Fields are matched **by name**. A field in the writer’s schema but not the reader’s is ignored; a field in the reader’s schema but not the writer’s is filled with the reader’s **default value**.', 'Therefore you may only add or remove fields **that have defaults**. Adding a field without a default breaks backward compatibility (new reader, old data: no value, no default). Removing a field without a default breaks forward compatibility. `null` is not allowed unless the type is a union with null. Renaming uses **aliases** in the reader’s schema.'],
      c: ['key', 'Avro: add or remove only fields with defaults; rename with aliases; the registry checks these rules automatically.'],
      add: ['reg'], o: { reg: { s: 'good', p: 'BACKWARD_TRANSITIVE' }, note: { t: '+ {"name":"photoUrl","type":["null","string"],"default":null} ✓' } }, f: [['v2', 'reg', 'acc2', 'register v2'], ['reg', 'v2', 'good', 'compatible ✓']] },
    { tag: 'PROBLEM', n: 'Data loss', h: 'Problem: old code silently drops new fields',
      p: ['v2 writes a user record with the new `photo_url`. v1 reads it into its model object (which has no such field), changes the email, and writes the object back. The unknown field is gone: **v1 destroyed data it did not understand**. This happens with ORMs and any code that decodes into fixed classes and re-encodes.', 'Protobuf’s generated code preserves unknown fields when you decode and re-encode the same message, but the moment the data goes through a hand-written model class or a JSON mapping, unknown fields vanish.'],
      c: ['warn', 'Old code that reads, modifies and rewrites records can silently delete fields added by newer code.'],
      o: { v1: { s: 'bad', sub: 'read → modify → write' }, db: { s: 'bad', p: 'photo_url lost' }, note: { t: 'v2 writes {email, photo_url} → v1 updates email → writes {email} → photo gone' } }, f: [['v2', 'db', 'acc2', 'writes photo_url'], ['db', 'v1', 'acc2', 'reads'], ['v1', 'db', 'bad', 'writes back without it']], m: ['!lossy', 'yes', '!no'] },
    { tag: 'SOLUTION', n: 'Preserve unknowns', h: 'Preserve unknown fields',
      p: ['Make old code carry unknown fields through: keep the raw message alongside the model, use libraries that retain unknown fields, or update with targeted operations (`UPDATE users SET email = ?` or a document patch) instead of rewriting the whole record. Deploy the field to all readers before any writer starts using it (expand–contract, next steps).', 'In JSON APIs, tolerant readers ignore unknown fields but also must not drop them when proxying or round-tripping.'],
      c: ['tip', 'Prefer partial updates over read-modify-write of whole records; retain unknown fields when round-tripping.'],
      o: { v1: { s: 'good', sub: 'partial update: SET email' }, db: { s: 'good', p: null }, note: { t: 'UPDATE users SET email = … WHERE id = … (photo_url untouched)' } }, f: [['v1', 'db', 'good', 'partial update']], m: ['yes', 'yes', '+yes'] },
    { tag: 'CONCEPT', n: 'Expand-contract', h: 'Expand and contract (parallel change)',
      p: ['Make breaking changes in safe steps. To rename `name` to `full_name`: **expand**: add `full_name`, have writers write both, readers prefer `full_name` and fall back to `name`; deploy everywhere. **Migrate**: backfill `full_name` for old records. **Contract**: once no running code reads `name`, stop writing it, then drop it.', 'The same pattern applies to database columns, API fields, event schemas and message types. Each step is compatible with the versions running alongside it.'],
      c: ['key', 'Break changes into compatible steps: expand → migrate → contract. Never rename in one step.'],
      table: [['Step', 'Writers', 'Readers'], ['1 Expand', 'Write name + full_name', 'Prefer full_name, fall back'], ['2 Migrate', 'Same', 'Same (backfill old rows)'], ['3 Contract', 'Write full_name only', 'Read full_name only'], ['4 Clean up', '—', 'Drop name']],
      o: { note: { t: 'Each deploy is compatible with the one before and after it' } } },
    { tag: 'THEORY', n: 'Data outlives code', h: 'Theory: data outlives code',
      p: ['Code is replaced in minutes; data written five years ago is still in the database, in the original encoding. A database therefore contains a mix of encodings from many schema versions. Relational databases handle simple changes (adding a nullable column) by filling the default at read time rather than rewriting all rows. Rewriting (migrating) huge datasets is expensive and usually avoided.',
        'Archival snapshots and data lake dumps are a chance to re-encode everything in the latest schema, typically in Avro or Parquet. Event logs kept forever (event sourcing) need upcasters that convert old event versions to the current shape on read.'],
      c: ['tip', 'Every schema version ever written is still out there somewhere. Readers must handle all of them, or you must migrate.'],
      o: { note: { t: 'DB rows from 2019, 2022, 2026 schemas · readers handle all · archive re-encodes' } } },
    { tag: 'CASE', n: 'Mobile clients', h: 'Case: mobile apps you cannot upgrade',
      p: ['A mobile app version from two years ago still calls your API. The server must remain backward compatible with every supported client version: never remove a field old clients read, never change its meaning or type, add new fields as optional, and version the API when a breaking change is unavoidable (`/v2/…` or a version header, with a deprecation window).', 'Enforce it with contract tests per supported client version and with schema-compatibility checks in CI.'],
      c: ['key', 'Public and mobile APIs must stay compatible with the oldest supported client. Version deliberately and deprecate slowly.'],
      o: { v1: { s: '', sub: 'iOS app 4.2 (2024)' }, v2: { sub: 'server (2026)' }, note: { t: 'Contract tests per client version · optional new fields · /v2 only when unavoidable' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: schema evolution',
      table: [['Rule', 'Why'], ['New fields optional with defaults', 'Old data lacks them (backward)'], ['Old code ignores unknown fields', 'New data has them (forward)'], ['Never reuse tag numbers', 'Old data/code keeps old meaning'], ['Avro: add/remove only with defaults', 'Reader/writer resolution'], ['Partial updates', 'Do not drop unknown fields'], ['Expand → migrate → contract', 'Every step compatible']],
      c: ['key', 'Design every change so that old and new code can read each other’s data, and check it automatically.'],
      o: { note: { t: 'Next: the ways encoded data flows between processes.' } } },
  ],
  code: { title: 'PROTO + SQL · SAFE CHANGES', src: `// Protobuf: removing a field safely
message User {
  reserved 2;                 // was "nickname": never reuse tag 2
  reserved "nickname";
  string email     = 1;
  string photo_url = 4;       // new, optional (proto3 fields are optional by default)
}

-- SQL expand / contract: rename name -> full_name without downtime
ALTER TABLE users ADD COLUMN full_name text;            -- 1. expand (instant, nullable)
-- app v2 writes both columns, reads full_name with fallback to name
UPDATE users SET full_name = name WHERE full_name IS NULL;  -- 2. backfill in batches
-- app v3 reads and writes full_name only
ALTER TABLE users DROP COLUMN name;                     -- 4. contract

# Schema registry: refuse incompatible Avro changes in CI
# curl -X POST $REGISTRY/compatibility/subjects/users-value/versions/latest -d @user_v2.avsc` },
  quiz: [
    ['Forward compatibility means…', ['New code reads old data', 'Old code reads data written by new code', 'Data is encrypted', 'Schemas are versioned'], 1, 'Old reader, new writer.'],
    ['Why must a deleted Protobuf tag never be reused?', ['It wastes space', 'Old data and old code still interpret that tag with its old meaning', 'Compilers forbid it', 'It breaks JSON'], 1, 'Reserve it.'],
    ['In Avro, which change breaks backward compatibility?', ['Adding a field with a default', 'Adding a field without a default', 'Removing a field with a default', 'Adding an alias'], 1, 'New reader cannot fill the missing value.'],
  ],
},

'dataflow-modes': {
  min: 15, ref: 'DDIA ch.4 (Modes of Dataflow)',
  learn: ['Distinguish dataflow through databases, services and asynchronous messages', 'Explain why RPC is not a local function call', 'Compare REST and RPC frameworks for service APIs', 'Use message brokers and the actor model for asynchronous dataflow', 'Apply compatibility rules to each mode'],
  met: ['Mode', 'Coupling', 'Compatibility need'],
  nodes: {
    a: { x: 150, y: 140, l: 'Process A', i: 'server', w: 160 },
    b: { x: 150, y: 380, l: 'Process B', i: 'server', w: 160 },
    db: { k: 'db', x: 520, y: 140, l: 'Database', i: 'db', sub: 'write now, read later', w: 190 },
    svc: { x: 520, y: 260, l: 'Service API', i: 'route', sub: 'REST / gRPC', w: 190, t2: 'service' },
    mq: { x: 520, y: 380, l: 'Message broker', i: 'layers', sub: 'Kafka / RabbitMQ', w: 190, t2: 'queue' },
    note: { k: 'text', x: 840, y: 260, w: 280, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Three ways', h: 'Three ways data flows between processes',
      p: ['Whenever data is sent to a process that does not share memory with you, it is encoded and decoded. There are three common paths. Through a **database**: one process writes, another (or the same one later) reads. Through **service calls**: a client sends a request over the network and waits for a response (REST, gRPC). Through **asynchronous messages**: a sender puts a message on a broker and moves on; receivers process it later.', 'Each path has its own compatibility needs and failure modes.'],
      c: ['key', 'Database = message to your future self. Service call = request/response now. Message = fire, broker delivers later.'],
      show: ['a', 'b', 'db', 'svc', 'mq', 'note'], o: { note: { t: 'via database · via service calls · via message passing' } }, f: [['a', 'db', 'acc2', 'write'], ['db', 'b', 'good', 'read later'], ['a', 'svc', 'acc2', 'request'], ['svc', 'b', 'good', ''], ['a', 'mq', 'acc2', 'publish'], ['mq', 'b', 'good', 'deliver']], m: ['all three', '—', '—'] },
    { tag: 'CONCEPT', n: 'Via database', h: 'Dataflow through databases',
      p: ['Writing to a database is like sending a message to your future self or to another service that reads the same tables. Both backward compatibility (new code reads old rows) and forward compatibility (during a rolling upgrade, old code reads rows written by new code) are needed. The previous lesson’s warning applies: old code must not drop new fields when rewriting rows.', 'Because data outlives code, the database holds rows in many historical encodings at once.'],
      c: ['tip', 'Treat the database schema as an API with long-lived clients, including your own future and past versions.'],
      o: { db: { s: 'good' }, note: { t: 'Needs backward + forward compatibility; data outlives code' } }, f: [['a', 'db', 'acc2', 'v2 writes'], ['db', 'b', 'good', 'v1 reads']], m: ['database', 'shared schema', 'both'] },
    { tag: 'CONCEPT', n: 'Services', h: 'Dataflow through services: REST and RPC',
      p: ['A **service** exposes an application-specific API over the network; clients (browsers, mobile apps, other services) send requests. Service-oriented and microservice architectures decompose a system into services that each own their data and can be deployed independently, so the API must remain compatible across versions.', '**REST** is a style over HTTP: resources identified by URLs, standard methods, caching, JSON payloads, and descriptions in OpenAPI. **RPC frameworks** (gRPC with Protobuf, Thrift, Avro RPC) make a remote call look like a function call, with generated client and server stubs.'],
      c: ['key', 'Services need compatibility across independently deployed versions: usually servers are upgraded first, so requests need backward compatibility and responses forward compatibility.'],
      o: { svc: { s: 'good' }, db: { s: '' }, note: { t: 'Server first: new server must accept old requests and old clients must accept new responses' } }, f: [['a', 'svc', 'acc2', 'POST /orders'], ['svc', 'b', 'good', 'handler']], m: ['service call', 'synchronous', 'req: backward, resp: forward'] },
    { tag: 'PROBLEM', n: 'RPC ≠ local call', h: 'Problem: a remote call is not a local function call',
      p: ['A local function call either returns or throws, quickly and predictably. A network request may also **time out with no result**: you do not know whether the request arrived and was processed. Retrying may perform the action twice unless the operation is **idempotent** (Module 10). Latency varies wildly (milliseconds to seconds). Parameters must be encoded (no passing pointers to large objects). Client and server may be in different languages with different type systems.', 'Hiding these differences behind a local-looking interface (the original promise of CORBA, EJB and RMI) leads to fragile systems. Modern RPC frameworks expose futures/promises, deadlines, streaming and status codes to make the remoteness explicit.'],
      c: ['warn', 'Remote calls can time out with unknown outcome. Design for retries (idempotency), deadlines and partial failure.'],
      o: { svc: { s: 'bad', p: 'timeout: did it run?' }, note: { t: 'Local call: returns or throws. Remote call: returns, throws, or ??? (timeout)' } }, f: [['a', 'svc', 'bad', 'timeout']], m: ['RPC', 'tight', 'both + idempotency'] },
    { tag: 'CONCEPT', n: 'REST vs gRPC', h: 'REST vs gRPC in practice',
      p: ['REST/JSON shines for public APIs: readable, debuggable with curl, cacheable by HTTP intermediaries, usable from any language and browser. gRPC shines internally: compact Protobuf, HTTP/2 multiplexing, streaming in both directions, deadlines propagated across calls, generated typed clients, and well-defined compatibility through Protobuf rules.', 'GraphQL sits alongside: clients ask for exactly the fields they need, useful for varied front ends (Module 10 covers API styles in depth).'],
      c: ['tip', 'REST for public and browser-facing APIs; gRPC for internal service-to-service traffic.'],
      table: [['', 'REST/JSON', 'gRPC/Protobuf'], ['Readability', 'High', 'Low (binary)'], ['Payload size', 'Larger', 'Compact'], ['Streaming', 'Limited (SSE, chunked)', 'Bidirectional'], ['Browser support', 'Native', 'Needs gRPC-Web'], ['Contract', 'OpenAPI (optional)', '.proto (required)']],
      o: { svc: { s: 'good', p: null }, note: { t: 'Edge: REST/JSON · Inside: gRPC with deadlines and streaming' } } },
    { tag: 'CONCEPT', n: 'Messages', h: 'Asynchronous message passing',
      p: ['A client sends a message to a **message broker** (RabbitMQ, ActiveMQ, Amazon SQS, Kafka, Pulsar), which stores it and delivers it to one or more consumers later. Compared with direct RPC, the broker **buffers** when the recipient is slow or down, **redelivers** after crashes, hides the recipient’s address, allows **one message to reach many consumers**, and **decouples** sender and recipient (the sender does not wait).', 'Communication is usually one-way; a response, if needed, comes on another channel. Message payloads should follow the same compatibility rules, and consumers that republish messages must preserve unknown fields.'],
      c: ['key', 'Messages decouple sender and receiver in time and space: buffering, redelivery, fan-out, no waiting.'],
      o: { mq: { s: 'good', p: 'buffered' }, svc: { s: '' }, note: { t: 'publish OrderPlaced → billing, shipping, email consume independently' } }, f: [['a', 'mq', 'acc2', 'OrderPlaced'], ['mq', 'b', 'good', 'later']], m: ['messages', 'loose', 'both (long-lived topics)'] },
    { tag: 'THEORY', n: 'Actors', h: 'Theory: the actor model and distributed actors',
      p: ['The **actor model** structures concurrency as actors, each with private state, communicating only by asynchronous messages; there are no shared locks. Message delivery is not guaranteed, so actors are designed to handle lost messages. **Distributed actor frameworks** (Akka, Orleans, Erlang/OTP) extend this across machines: the same message passing works whether the actor is local or remote, which fits the reality of networks better than RPC’s local-call illusion.',
        'Rolling upgrades still need compatible message encodings: Akka, Orleans and Erlang each have their own approaches to versioning messages and state.'],
      c: ['tip', 'Actors embrace asynchronous messages and possible loss from the start, matching distributed reality.'],
      o: { note: { t: 'Actor = private state + mailbox · location-transparent messages (Akka, Orleans, Erlang)' } } },
    { tag: 'TRADE-OFF', n: 'Choosing', h: 'Choosing a mode',
      p: ['Need an answer now to continue (fetch a price, authorise a payment)? A synchronous call. Telling others something happened, or work that can be done later (send email, update search, generate thumbnails)? An asynchronous message. Sharing durable state? A database, owned by one service, rather than many services reading each other’s tables (which couples their schemas tightly).', 'Synchronous chains multiply latency and failure (availability in series, Module 01); asynchronous designs improve resilience but add eventual consistency, ordering and duplicate handling.'],
      c: ['key', 'Synchronous for answers you need now; asynchronous for notifications and deferrable work; one owner per database.'],
      table: [['Mode', 'Coupling', 'Failure behaviour', 'Typical use'], ['Shared database', 'Schema coupling', 'DB is a shared dependency', 'Within one service'], ['Sync call', 'Temporal coupling', 'Callee down → caller fails', 'Queries, commands needing answers'], ['Async message', 'Loose', 'Broker buffers', 'Events, background work']],
      o: { note: { t: 'Sync chains: availability multiplies · Async: eventual consistency, duplicates' } } },
    { tag: 'CASE', n: 'Order flow', h: 'Case: an order flowing through all three',
      p: ['The checkout service calls the payment service synchronously (gRPC with a 2 s deadline and an idempotency key) because it needs the authorisation result. It then writes the order to its own database and publishes `OrderPlaced` (Avro, schema registry) to Kafka. Shipping, email and analytics consume the event at their own pace. A browser fetches order status through a REST endpoint.', 'Each boundary has its own compatibility contract: the `.proto`, the Avro subject with full compatibility, the order table, and the OpenAPI spec.'],
      c: ['key', 'Real systems mix modes; each boundary needs an explicit, versioned contract.'],
      o: { db: { s: 'good' }, svc: { s: 'good' }, mq: { s: 'good' }, note: { t: 'gRPC payment (sync) → DB write → OrderPlaced event → consumers · REST for clients' } }, f: [['a', 'svc', 'acc2', 'authorise (gRPC)'], ['a', 'db', 'good', 'insert order'], ['a', 'mq', 'acc2', 'OrderPlaced'], ['mq', 'b', 'good', 'shipping, email']], m: ['mixed', 'per boundary', 'per contract'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: modes of dataflow',
      table: [['Mode', 'Compatibility', 'Watch out for'], ['Database', 'Backward + forward', 'Dropping unknown fields'], ['REST/RPC', 'Requests backward, responses forward', 'Timeouts, retries, idempotency'], ['Async messages', 'Both, for long-lived topics', 'Duplicates, ordering, republishing'], ['Actors', 'Message versioning', 'Lost messages by design']],
      c: ['key', 'Every boundary where encoded data crosses processes needs a compatibility contract and a failure model.'],
      o: { note: { t: 'Next module: storage engines and indexes.' } } },
  ],
  code: { title: 'PROTO · gRPC SERVICE WITH DEADLINES', src: `syntax = "proto3";
service Payments {
  rpc Authorize (AuthorizeRequest) returns (AuthorizeReply);
}
message AuthorizeRequest {
  string idempotency_key = 1;   // safe retries after timeouts
  string order_id        = 2;
  int64  amount_cents    = 3;
  string currency        = 4;
}
message AuthorizeReply { bool approved = 1; string auth_id = 2; string reason = 3; }

# Python client: the remote call is explicit about deadlines and failure
# try:
#     reply = stub.Authorize(req, timeout=2.0)      # deadline propagates to the server
# except grpc.RpcError as e:
#     if e.code() == grpc.StatusCode.DEADLINE_EXCEEDED:
#         retry_with_same_idempotency_key()           # outcome unknown: must be idempotent` },
  quiz: [
    ['What makes a remote call fundamentally different from a local call?', ['It is always slower', 'It can time out with an unknown outcome, so retries need idempotency', 'It cannot return values', 'It needs JSON'], 1, 'Partial failure.'],
    ['When servers are upgraded before clients, requests need…', ['Forward compatibility', 'Backward compatibility (new server reads old requests)', 'No compatibility', 'Encryption'], 1, 'Responses need forward compatibility.'],
    ['Which is a benefit of a message broker over direct RPC?', ['Lower latency always', 'Buffering, redelivery and decoupling of sender and receiver', 'Strong consistency', 'No encoding needed'], 1, 'Asynchronous decoupling.'],
  ],
},
};
