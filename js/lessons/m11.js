// Module 11 · Batch & Stream Processing (DDIA ch.10–12). Original text; books cited as further reading.
export default {
'batch-mapreduce': {
  min: 18, ref: 'DDIA ch.10 (Batch Processing: Unix tools, MapReduce, joins)',
  learn: ['Distinguish services, batch jobs and stream processors', 'Apply the Unix philosophy to data pipelines', 'Explain map, shuffle and reduce on a distributed filesystem', 'Implement reduce-side and map-side joins', 'Know what batch outputs are for and why immutability helps'],
  met: ['Phase', 'Data moved', 'Parallelism'],
  nodes: {
    in: { k: 'db', x: 110, y: 260, l: 'Input files', i: 'folder', sub: 'HDFS / S3 (TBs)', w: 170, t2: 'obj' },
    m1: { x: 360, y: 130, l: 'Mapper 1', i: 'gear', w: 140, t2: 'worker' },
    m2: { x: 360, y: 260, l: 'Mapper 2', i: 'gear', w: 140, t2: 'worker' },
    m3: { x: 360, y: 390, l: 'Mapper 3', i: 'gear', w: 140, t2: 'worker' },
    r1: { x: 640, y: 180, l: 'Reducer A–M', i: 'filter', w: 160, t2: 'worker' },
    r2: { x: 640, y: 340, l: 'Reducer N–Z', i: 'filter', w: 160, t2: 'worker' },
    out: { k: 'db', x: 890, y: 260, l: 'Output files', i: 'folder', sub: 'immutable', w: 160, t2: 'obj' },
    note: { k: 'text', x: 640, y: 470, w: 420, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Three kinds', h: 'Online, batch and stream systems',
      p: ['DDIA distinguishes three kinds of systems. **Services** (online systems) wait for requests and answer quickly; measured by response time and availability. **Batch processing systems** (offline) take a large bounded input, run a job for minutes to hours, and produce output; measured by **throughput**. **Stream processors** (near-real-time) consume unbounded inputs shortly after events happen; between the two.', 'Batch processing is how search indexes, recommendation models, analytics tables and data warehouses are built from raw data: **derived data** computed from a source of truth.'],
      c: ['key', 'Services answer requests; batch jobs process bounded datasets for throughput; streams process unbounded events with low delay.'],
      show: ['in', 'out', 'note'], o: { note: { t: 'Services: latency · Batch: throughput · Streams: freshness' } }, m: ['?', '?', '?'] },
    { tag: 'CONCEPT', n: 'Unix', h: 'The Unix philosophy',
      p: ['Find the five most popular pages in a web log: `cat access.log | awk \'{print $7}\' | sort | uniq -c | sort -rn | head -5`. Each tool does one thing well, reads input and writes output through a **uniform interface** (lines of text), and tools are composed with pipes. `sort` handles datasets larger than memory by spilling to disk and merging.', 'MapReduce applies the same ideas to thousands of machines: small programs, uniform interface (files on a distributed filesystem), and composition into workflows. Inputs are treated as **immutable**, and outputs replace previous outputs.'],
      c: ['tip', 'Batch frameworks scale the Unix pipeline: simple stages, uniform files, immutable inputs.'],
      o: { note: { t: 'cat log | awk | sort | uniq -c | sort -rn | head' } } },
    { tag: 'CONCEPT', n: 'MapReduce', h: 'MapReduce: map, shuffle, reduce',
      p: ['Input files on HDFS/S3 are split into blocks. **Map**: a mapper runs per block (ideally on the machine storing it: “put the computation near the data”), called once per record, emitting **key-value pairs** (`url → 1`). **Shuffle**: pairs are partitioned by hash of key, sorted, and copied to reducers so that all values for one key reach the same reducer. **Reduce**: the reducer iterates over each key’s values and emits output (`url → count`).', 'Mappers and reducers are stateless functions, so the framework can run them anywhere and rerun them on failure.'],
      c: ['key', 'Map emits key-value pairs; shuffle groups by key across machines; reduce processes each key’s values.'],
      add: ['m1', 'm2', 'm3', 'r1', 'r2'], o: { note: { t: 'map(record) → (url, 1) · shuffle by hash(url) · reduce(url, [1,1,1]) → (url, 3)' } }, f: [['in', 'm1', 'acc2', 'block'], ['in', 'm2', 'acc2', 'block'], ['in', 'm3', 'acc2', 'block'], ['m1', 'r1', 'dim', 'shuffle'], ['m2', 'r2', 'dim', ''], ['m3', 'r1', 'dim', ''], ['r1', 'out', 'good', ''], ['r2', 'out', 'good', '']], m: ['map → reduce', 'all pairs shuffled', 'blocks × reducers'] },
    { tag: 'THEORY', n: 'Fault tolerance', h: 'Theory: fault tolerance by recomputation',
      p: ['Each task reads immutable input and writes output to a temporary location, committed only when the task succeeds. If a task fails (machine crash, preemption), the framework simply **reruns it** elsewhere; there are no partial side effects to undo. Google ran MapReduce on shared clusters where low-priority batch tasks were frequently preempted, so this tolerance to task loss was essential.', 'Output of a job is written to a new directory and swapped in atomically: a bad job can be rolled back by pointing at the previous output (**human fault tolerance**).'],
      c: ['key', 'Immutable inputs + side-effect-free tasks = safe reruns and easy rollback of bad outputs.'],
      o: { m2: { s: 'bad', badge: 'PREEMPTED' }, note: { t: 'Task failed → rerun on another machine → same output' } }, f: [['in', 'm2', 'hot', 'rerun']] },
    { tag: 'CONCEPT', n: 'Reduce-side join', h: 'Reduce-side joins (sort-merge)',
      p: ['Join activity events (user_id, url) with user profiles (user_id, birth year) to count page views by age group. A batch job does not query a database per record (too slow, nondeterministic); it reads **both datasets as files**. Mappers emit both kinds of record keyed by **user_id**; the shuffle brings each user’s profile and events to the same reducer, with a **secondary sort** placing the profile first. The reducer remembers the profile and streams through the events.', 'This **sort-merge join** works for any data sizes. Cost: everything is shuffled, and **hot keys** (a celebrity with millions of events) overload one reducer; fixes include skewed-join techniques that spread hot keys across several reducers.'],
      c: ['key', 'Reduce-side join: emit both inputs keyed by the join key; the shuffle brings matches together.'],
      table: [['Step', 'Activity events', 'User profiles'], ['Map emits', '(user_id, event)', '(user_id, profile)'], ['Shuffle', 'same reducer per user_id', 'profile sorted first'], ['Reduce', 'join each event with profile', '—']],
      o: { m2: { s: '', badge: null }, r1: { sub: 'user_id A–M' }, r2: { sub: 'user_id N–Z' }, note: { t: 'events ⋈ profiles on user_id · beware hot keys' } } },
    { tag: 'CONCEPT', n: 'Map-side join', h: 'Map-side joins',
      p: ['If you can make assumptions about the inputs, you can join **without a shuffle**. **Broadcast hash join**: one input is small enough to fit in memory; every mapper loads it into a hash table and streams the large input past it. **Partitioned hash join**: both inputs are partitioned the same way (same key, same number of partitions); mapper i joins partition i of both. **Map-side merge join**: both inputs are also sorted by the key.', 'Map-side joins are much faster but depend on the physical layout of the inputs, so that metadata (partitioning, sort order) must be known: the job of catalogs like the Hive metastore.'],
      c: ['tip', 'Small table → broadcast it. Co-partitioned tables → join partition by partition. Avoid the shuffle.'],
      table: [['Join', 'Requirement', 'Shuffle?'], ['Sort-merge (reduce-side)', 'None', 'Yes'], ['Broadcast hash', 'One side fits in memory', 'No'], ['Partitioned hash', 'Same partitioning', 'No'], ['Map-side merge', 'Same partitioning + sorted', 'No']],
      o: { note: { t: 'Broadcast 50 MB country table to every mapper; stream 5 TB of events' } } },
    { tag: 'CONCEPT', n: 'Outputs', h: 'What batch outputs are for',
      p: ['Batch jobs build **search indexes** (Google’s original use: inverted indexes built with MapReduce), **key-value stores** for serving (recommendations, features: the job writes database files that are bulk-loaded into read-only stores like Voldemort or served from object storage), **ML training sets and models**, and **analytics tables** in a warehouse or data lake.', 'Rule: do not write to a production database record by record from inside a batch job (it overwhelms the database and breaks rerun safety); build new files and swap them in.'],
      c: ['tip', 'Batch output = new immutable files (index, KV snapshot, model, table), swapped in atomically.'],
      o: { out: { s: 'good', p: 'index v42 → swap' }, note: { t: 'Build index/KV files offline → bulk load → atomic switch' } } },
    { tag: 'TRADE-OFF', n: 'vs MPP', h: 'Batch frameworks vs MPP databases',
      p: ['Massively parallel processing (MPP) databases (Teradata, then Redshift, BigQuery, Snowflake) also scan in parallel but require data to be modelled and loaded into their format first; they excel at SQL analytics. Hadoop-style systems accept **any data in any format** in a data lake (“schema on read”: the sushi principle, raw data is better) and run **arbitrary code** (ML, image processing, graph algorithms), tolerating task failures by rerunning.', 'Over time the two converged: SQL engines on data lakes (Spark SQL, Trino, Hive), and warehouses that run Python and ML. Open table formats (Apache Iceberg, Delta Lake) add transactions and schema evolution to files in object storage.'],
      c: ['key', 'Data lakes: any format, arbitrary code. Warehouses: modelled data, fast SQL. They have converged (lakehouse).'],
      o: { note: { t: 'Parquet files + Iceberg tables on S3 · queried by Spark, Trino, warehouses' } } },
    { tag: 'CASE', n: 'Interview', h: 'Case: batch in system design interviews',
      p: ['Many Xu designs include an offline pipeline: the **autocomplete** trie rebuilt weekly from query logs, **ad click aggregation** reconciled nightly, **web crawler** link graphs, **metrics** rollups, recommendation features for the **news feed**. State the batch frequency, input size, and how outputs reach the online system (snapshot swap, bulk load, cache refresh).', 'Estimate: 2 TB of logs per day scanned by 100 workers at 100 MB/s each ≈ 200 s of pure scan time.'],
      c: ['tip', 'Name the offline jobs, their cadence, input size and how results are published to the online path.'],
      o: { note: { t: '2 TB ÷ (100 × 100 MB/s) = 200 s scan' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: batch processing',
      table: [['Concept', 'Takeaway'], ['Batch vs online vs stream', 'Throughput vs latency vs freshness'], ['MapReduce', 'Map → shuffle by key → reduce'], ['Fault tolerance', 'Rerun deterministic tasks'], ['Joins', 'Sort-merge, broadcast, partitioned'], ['Outputs', 'Indexes, KV snapshots, models, tables'], ['Lake vs warehouse', 'Converged into lakehouses']],
      c: ['key', 'Batch jobs derive data from immutable inputs, safely rerunnable, and publish outputs atomically.'],
      o: { note: { t: 'Next: dataflow engines (Spark, Flink).' } } },
  ],
  code: { title: 'PYTHON · MAPREDUCE WORD COUNT + REDUCE-SIDE JOIN (LOCAL SIMULATION)', src: `from collections import defaultdict
from itertools import groupby

def map_views(line):                         # activity log: "user_id url"
    user, url = line.split(); yield (user, ("event", url))
def map_users(row):                          # profiles: "user_id birth_year"
    user, year = row.split(); yield (user, ("profile", int(year)))

def shuffle(pairs):                          # partition + sort by key (secondary sort: profile first)
    return groupby(sorted(pairs, key=lambda kv: (kv[0], kv[1][0] != "profile")), key=lambda kv: kv[0])

def reduce_join(user, values):
    year = None
    for _, (kind, v) in values:
        if kind == "profile": year = v
        elif year: yield (v, (2026 - year) // 10 * 10)      # (url, age bucket)

pairs = [kv for l in open("views.txt") for kv in map_views(l)] + \\
        [kv for r in open("users.txt") for kv in map_users(r)]
counts = defaultdict(int)
for user, vals in shuffle(pairs):
    for url, bucket in reduce_join(user, vals): counts[(url, bucket)] += 1` },
  quiz: [
    ['What does the shuffle phase do?', ['Encrypts data', 'Partitions and sorts map output by key so each key’s values reach one reducer', 'Deletes input', 'Writes to the database'], 1, 'Group by key.'],
    ['When is a broadcast hash join possible?', ['Always', 'When one input fits in memory on every mapper', 'Only with SQL', 'When both are sorted'], 1, 'Small side.'],
    ['Why should batch jobs not write record-by-record into a production database?', ['Databases reject it', 'It overloads the database and makes reruns unsafe; build files and swap them in instead', 'It is too fast', 'It breaks the shuffle'], 1, 'Immutable outputs.'],
  ],
},

'dataflow-engines': {
  min: 16, ref: 'DDIA ch.10 (Beyond MapReduce: dataflow engines, graphs, high-level APIs)',
  learn: ['Explain the cost of materialising intermediate state in MapReduce', 'Describe DAG-based dataflow engines (Spark, Flink, Tez)', 'Understand fault tolerance via lineage and checkpoints', 'Know iterative graph processing (Pregel/BSP)', 'Use declarative high-level APIs and columnar formats'],
  met: ['Engine', 'Intermediate data', 'Recovery'],
  nodes: {
    src: { k: 'db', x: 110, y: 260, l: 'Input', i: 'folder', sub: 'Parquet on S3', w: 160, t2: 'obj' },
    s1: { x: 340, y: 160, l: 'Stage 1: filter', i: 'filter', w: 160, t2: 'worker' },
    s2: { x: 340, y: 360, l: 'Stage 2: parse', i: 'code', w: 160, t2: 'worker' },
    s3: { x: 590, y: 260, l: 'Stage 3: join + agg', i: 'layers', w: 180, t2: 'worker' },
    sink: { k: 'db', x: 860, y: 260, l: 'Output table', i: 'grid', w: 170, t2: 'warehouse' },
    note: { k: 'text', x: 590, y: 460, w: 440, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Materialisation', h: 'The cost of materialising every step',
      p: ['Real workflows chain 50–100 MapReduce jobs. Each job writes its entire output to the distributed filesystem (replicated 3 times), and the next job reads it back: **materialisation** of intermediate state. A job cannot start until all tasks of the previous one finish (stragglers delay everything), mappers often just reread what the previous reducer wrote, and replication of temporary data wastes disk and network.'],
      c: ['warn', 'MapReduce workflows write every intermediate result to replicated storage: slow and wasteful.'],
      show: ['src', 's1', 's3', 'sink', 'note'], o: { note: { t: 'job 1 → HDFS (×3) → job 2 → HDFS (×3) → … → job 50' } }, f: [['src', 's1', 'acc2', ''], ['s1', 's3', 'dim', 'write + reread']], m: ['MapReduce chain', 'replicated files', 'rerun task'] },
    { tag: 'CONCEPT', n: 'DAG engines', h: 'Dataflow engines: one job as a DAG',
      p: ['**Spark**, **Tez** and **Flink** model a whole workflow as a **directed acyclic graph** of operators (functions such as map, filter, join, group by). Operators are connected flexibly: repartition and sort only where needed (not after every map), pipeline operators in memory, stream output of one operator to the next without waiting for the whole stage, and keep intermediate data in memory or local disk rather than replicated storage.', 'The scheduler knows the whole graph, so it can place tasks for locality and avoid unnecessary sorts. Results: often 10× or more faster than chained MapReduce.'],
      c: ['key', 'Dataflow engines run the whole workflow as one DAG: shuffle only when needed, pipeline the rest.'],
      add: ['s2'], o: { note: { t: 'filter → parse (pipelined, no shuffle) → join + aggregate (one shuffle)' } }, f: [['src', 's1', 'acc2', ''], ['src', 's2', 'acc2', ''], ['s1', 's3', 'acc2', 'pipelined'], ['s2', 's3', 'acc2', 'shuffle'], ['s3', 'sink', 'good', '']], m: ['Spark / Flink', 'memory / local disk', 'lineage'] },
    { tag: 'THEORY', n: 'Lineage', h: 'Theory: fault tolerance by lineage',
      p: ['Without materialised intermediates, how do you recover a lost partition? Spark tracks **lineage**: each dataset (RDD/DataFrame partition) knows which operators and input partitions produced it, so a lost partition is **recomputed** from its ancestors. Flink checkpoints operator state periodically. For recomputation to give the same answer, operators must be **deterministic** (no random seeds without fixing them, no reliance on hash-map iteration order or wall-clock time).', 'If recomputation would be expensive (a long chain or a wide shuffle), materialise a checkpoint to durable storage.'],
      c: ['key', 'Lost data is recomputed from lineage, so operators must be deterministic; checkpoint expensive stages.'],
      o: { s3: { s: 'bad', badge: 'LOST PARTITION', p: 'recompute from stages 1, 2' }, note: { t: 'partition 7 lost → rerun parent tasks for partition 7 only' } }, f: [['s1', 's3', 'hot', 'recompute'], ['s2', 's3', 'hot', 'recompute']] },
    { tag: 'CONCEPT', n: 'Graphs', h: 'Iterative graph processing (Pregel)',
      p: ['Algorithms like PageRank or shortest paths repeat until convergence; doing each iteration as a MapReduce job rereads the whole graph each time. The **Pregel** model (bulk synchronous parallel; Apache Giraph, Spark GraphX, Flink Gelly) keeps the graph partitioned in memory; in each **superstep**, every vertex processes messages sent to it, updates its state and sends messages along its edges. Fault tolerance comes from checkpointing vertex state between supersteps.', 'Partitioning a graph to minimise cross-machine messages is hard, so for graphs that fit on one big machine, single-node frameworks often win.'],
      c: ['tip', 'Pregel: “think like a vertex”, iterate in supersteps, checkpoint between them.'],
      o: { s3: { s: '', badge: null, p: null, l: 'Stage 3: join + agg' }, note: { t: 'superstep: receive msgs → update vertex → send msgs to neighbours' } } },
    { tag: 'CONCEPT', n: 'High-level APIs', h: 'Declarative APIs and query optimisation',
      p: ['Writing raw map and reduce functions is laborious. Higher-level APIs (Hive, Pig, Spark SQL and DataFrames, Flink Table API, Beam) let you express joins, filters and aggregations **declaratively**. The engine’s **query optimiser** then chooses join algorithms (broadcast vs sort-merge), pushes filters and column selection down into the scan, and generates efficient code (Spark’s whole-stage code generation).', 'You still can run arbitrary code (UDFs, ML libraries) where needed, a flexibility SQL-only systems lacked.'],
      c: ['key', 'Declarative APIs let the engine optimise joins, filter pushdown and code generation.'],
      o: { note: { t: 'df.filter(...).join(users, "user_id").groupBy("country").count() → optimiser picks broadcast join' } } },
    { tag: 'CONCEPT', n: 'Columnar formats', h: 'Columnar files and pushdown',
      p: ['Analytics jobs read a few columns of very wide tables. **Columnar formats** (Parquet, ORC) store each column contiguously with compression and per-block statistics (min/max). Engines read only the needed columns (**projection pushdown**) and skip blocks whose min/max cannot match the filter (**predicate pushdown**), often reading 1–10% of the bytes.', 'Partitioning tables by date in the path (`/events/date=2026-12-02/`) lets queries skip whole days. Open table formats (Iceberg, Delta, Hudi) track files, schemas and snapshots, enabling ACID commits, time travel and schema evolution on object storage.'],
      c: ['tip', 'Parquet + partition pruning + predicate/projection pushdown = read only what you need.'],
      table: [['Technique', 'Effect'], ['Column pruning', 'Read 3 of 100 columns'], ['Predicate pushdown', 'Skip row groups by min/max'], ['Partition pruning', 'Skip whole dates'], ['Compression', '5–10× smaller on disk']],
      o: { src: { sub: 'Parquet, date-partitioned' }, note: { t: 'SELECT country, count(*) WHERE date = today → 1 partition, 2 columns' } } },
    { tag: 'TRADE-OFF', n: 'Engines', h: 'Choosing an engine',
      p: ['**Spark**: dominant general-purpose batch engine (SQL, DataFrames, ML), micro-batch streaming. **Flink**: streaming-first engine with true record-at-a-time processing and strong state management; also does batch. **Trino/Presto**: interactive SQL over many sources. **Cloud warehouses** (BigQuery, Snowflake, Redshift): managed SQL at scale. **Beam**: a portable API that runs on Flink, Spark or Dataflow.', 'Pick by workload shape: ad-hoc SQL → Trino or warehouse; complex pipelines and ML → Spark; low-latency stateful streaming → Flink.'],
      c: ['key', 'Spark for general batch, Flink for stateful streaming, Trino/warehouses for interactive SQL.'],
      table: [['Engine', 'Strength'], ['Spark', 'General batch, SQL, ML'], ['Flink', 'Low-latency stateful streams'], ['Trino', 'Interactive federated SQL'], ['BigQuery/Snowflake', 'Managed warehouse SQL']],
      o: { note: { t: 'Spark · Flink · Trino · BigQuery · Snowflake · Beam' } } },
    { tag: 'CASE', n: 'Pipeline', h: 'Case: a daily feature pipeline',
      p: ['A recommendation system recomputes user features daily: read 30 days of events (Parquet, date-partitioned), filter bots, join with profiles (broadcast if small), aggregate per user, write a new feature table snapshot (Iceberg), then bulk-load the latest snapshot into the online key-value store used at request time. The job is idempotent (writes a new snapshot), so a failed run is simply rerun.', 'Orchestrate with a workflow scheduler (Airflow, Dagster) with dependencies, retries and data-quality checks before publishing.'],
      c: ['tip', 'Daily pipeline: partitioned input → DAG job → new snapshot → quality checks → publish.'],
      o: { sink: { p: 'features snapshot 2026-12-02' }, note: { t: 'Airflow: wait for events → Spark job → checks → load to KV' } } },
    { tag: 'CASE', n: 'Estimate', h: 'Case: estimating a batch job',
      p: ['Scan 10 TB of Parquet, but the query needs 2 of 40 columns (5%) and one week out of 30 days: 10 TB × 0.05 × 7/30 ≈ 117 GB actually read. With 200 executor cores reading 50 MB/s each = 10 GB/s, the scan takes about 12 s; the shuffle of the aggregated data is small. Without columnar pruning it would read all 10 TB: ~17 minutes.', 'Back-of-envelope reasoning like this explains why layout matters more than cluster size.'],
      c: ['tip', 'Bytes actually read = size × column fraction × partition fraction. Layout beats hardware.'],
      o: { note: { t: '10 TB × 5% × 7/30 ≈ 117 GB → ≈ 12 s at 10 GB/s' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: dataflow engines',
      table: [['Concept', 'Takeaway'], ['Materialisation', 'MapReduce writes every step'], ['DAG engines', 'Pipeline operators; shuffle only when needed'], ['Lineage', 'Recompute lost partitions deterministically'], ['Pregel', 'Iterative graph supersteps'], ['Declarative APIs', 'Optimiser chooses joins, pushdowns'], ['Columnar + table formats', 'Read less; ACID on lakes']],
      c: ['key', 'Modern batch is DAG engines over columnar, partitioned, transactional tables.'],
      o: { note: { t: 'Next: stream processing.' } } },
  ],
  code: { title: 'PYSPARK · DATAFRAME PIPELINE WITH BROADCAST JOIN', src: `from pyspark.sql import SparkSession, functions as F
spark = SparkSession.builder.appName("daily-features").getOrCreate()

events = (spark.read.parquet("s3://lake/events/")                   # date-partitioned Parquet
          .where(F.col("date") >= F.date_sub(F.current_date(), 30))   # partition pruning
          .select("user_id", "type", "ts"))                            # column pruning
users = spark.read.parquet("s3://lake/users/").select("user_id", "country")

features = (events.where(F.col("type") != "bot")
            .join(F.broadcast(users), "user_id")                       # small side broadcast
            .groupBy("user_id", "country")
            .agg(F.count("*").alias("events_30d"),
                 F.countDistinct(F.to_date("ts")).alias("active_days")))

features.writeTo("lake.features_daily").overwritePartitions()          # Iceberg table snapshot` },
  quiz: [
    ['What is the main inefficiency of chaining MapReduce jobs?', ['They use SQL', 'Every intermediate result is written to replicated storage and reread', 'No fault tolerance', 'They cannot sort'], 1, 'Materialisation.'],
    ['How does Spark recover a lost partition?', ['From a replica', 'By recomputing it from its lineage', 'By restarting the cluster', 'It cannot'], 1, 'Lineage.'],
    ['Why do columnar formats speed up analytics?', ['They are encrypted', 'Queries read only needed columns and skip blocks via statistics', 'They store rows together', 'They avoid compression'], 1, 'Pruning.'],
  ],
},

'stream-processing': {
  min: 18, ref: 'DDIA ch.11 (Processing Streams: time, windows) · Akidau et al. “The Dataflow Model” (2015)',
  learn: ['Describe uses of stream processing: CEP, analytics, materialised views', 'Distinguish event time from processing time', 'Use tumbling, hopping, sliding and session windows', 'Handle late events with watermarks and allowed lateness', 'Reason about fault tolerance: micro-batching and checkpoints'],
  met: ['Window', 'Event time?', 'Late events'],
  nodes: {
    src: { x: 110, y: 260, l: 'Event stream', i: 'layers', sub: 'Kafka', w: 160, t2: 'stream' },
    op: { x: 420, y: 260, l: 'Stream processor', i: 'bolt', sub: 'windows + state', w: 200, t2: 'worker' },
    out: { k: 'db', x: 760, y: 160, l: 'Aggregates', i: 'chart', w: 170, t2: 'tsdb' },
    alert: { x: 760, y: 380, l: 'Alerts', i: 'flag', w: 150, t2: 'notify' },
    win: { k: 'chips', x: 420, y: 90, w: 520, l: '1-MINUTE TUMBLING WINDOWS (EVENT TIME)', c: ['12:00–12:01', '12:01–12:02', '12:02–12:03', '12:03–12:04'] },
    note: { k: 'text', x: 420, y: 440, w: 460, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Streams', h: 'Processing unbounded data',
      p: ['A **stream** is data that arrives incrementally and never ends: user clicks, payments, sensor readings, log lines, database changes. Batch jobs must wait for a day’s input to be complete; a **stream processor** handles each event shortly after it arrives, producing results continuously.', 'Uses: **complex event processing** (detect patterns such as three failed logins then a password reset), **stream analytics** (rates, rolling averages, percentiles per minute), **maintaining materialised views** (caches, search indexes, derived tables kept up to date), and **acting on events** (fraud scoring, alerting, notifications).'],
      c: ['key', 'Stream processing: compute continuously over unbounded data: patterns, aggregates, views, actions.'],
      show: ['src', 'op', 'out', 'note'], o: { note: { t: 'CEP · rolling analytics · materialised views · fraud/alerts' } }, f: [['src', 'op', 'acc2', 'events'], ['op', 'out', 'good', 'per-minute counts']], m: ['?', '?', '?'] },
    { tag: 'PROBLEM', n: 'Two times', h: 'Event time vs processing time',
      p: ['**Event time** is when the event actually happened (stamped by the device). **Processing time** is when the stream processor sees it. They differ because of network delays, queueing, a consumer restart replaying backlog, or a phone that was offline for an hour and then uploads its events.', 'Counting by processing time makes results depend on infrastructure hiccups: a processor restart that replays 10 minutes of backlog creates a fake spike. Windows should usually be defined by **event time**, which raises the question: when is a window complete?'],
      c: ['warn', 'Processing time reflects your infrastructure, not the world. Aggregate by event time.'],
      add: ['win'], o: { op: { s: 'hot', p: 'restart replays backlog' }, note: { t: 'Processing-time counts spike after a restart; event-time counts stay correct' } }, m: ['processing time', '!no', 'n/a'] },
    { tag: 'CONCEPT', n: 'Windows', h: 'Types of windows',
      p: ['**Tumbling**: fixed size, non-overlapping (every event in exactly one 1-minute window). **Hopping**: fixed size with overlap (5-minute windows every 1 minute; each event in 5 windows). **Sliding**: all events within some interval of each other (any 5 minutes), or recomputed per event. **Session**: no fixed duration; groups a user’s events separated by less than an inactivity gap (30 minutes), common for website analytics.'],
      c: ['key', 'Tumbling, hopping, sliding and session windows group events by time in different ways.'],
      table: [['Window', 'Size', 'Overlap', 'Example'], ['Tumbling', 'Fixed', 'No', 'Requests per minute'], ['Hopping', 'Fixed', 'Yes', '5-min average every minute'], ['Sliding', 'Fixed interval', 'Continuous', 'Errors in any 10 s'], ['Session', 'Variable', 'No (per key)', 'User visit with 30-min gap']],
      o: { win: { hl: [1] }, note: { t: 'Tumbling 1 min · hopping 5 min every 1 min · session gap 30 min' } }, m: ['tumbling', '+yes', '?'] },
    { tag: 'PROBLEM', n: 'Stragglers', h: 'Problem: when is a window complete?',
      p: ['At 12:02 processing time, can the processor emit the result for event-time window 12:00–12:01? An event stamped 12:00:59 might still be stuck in a queue or on a phone. You can never be sure all events have arrived. Waiting longer increases correctness and latency; emitting early gives fast but possibly incomplete results.', 'Two options for **stragglers** (late events): ignore them (and count how many you dropped, alerting if many), or publish a **correction**: an updated value for the window, retracting the previous one.'],
      c: ['warn', 'A window is never certainly complete. Choose between latency and completeness, and handle late data explicitly.'],
      o: { op: { s: '', p: null }, win: { hl: [0] }, note: { t: 'Event 12:00:59 arrives at 12:03:10: drop it, or update the 12:00 window?' } }, m: ['tumbling', 'yes', '?'] },
    { tag: 'SOLUTION', n: 'Watermarks', h: 'Watermarks and allowed lateness',
      p: ['A **watermark** is the processor’s estimate that “no more events with event time earlier than T are expected”. Sources emit watermarks (e.g. max event time seen minus 30 s, or based on partition progress); when the watermark passes a window’s end, the window **fires**. Events that arrive after the watermark are **late**: with **allowed lateness** (say 10 minutes), the window is updated and re-emitted; beyond that they go to a side output for inspection.', 'Triggers can also emit **early speculative results** (every 10 s of processing time) before the watermark, then a final result. This is the Dataflow/Beam model used by Flink and Google Dataflow.'],
      c: ['key', 'Watermark = “event time T is probably complete”. Fire windows on watermarks; update for allowed lateness.'],
      o: { op: { s: 'good', p: 'watermark 12:01:30 → fire 12:00 window' }, win: { hl: [0, 1] }, note: { t: 'watermark = max(event time) − 30 s · allowed lateness 10 min · side output after' } }, f: [['op', 'out', 'good', 'final + corrections']], d: ['+ Watermarks', '+ Allowed lateness + corrections'], m: ['event-time windows', '+yes', '+updated'] },
    { tag: 'CONCEPT', n: 'Whose clock?', h: 'Whose clock do you trust?',
      p: ['Device clocks are often wrong (user-set, drifted). DDIA suggests logging **three timestamps**: the device time when the event occurred, the device time when it was sent, and the server time when it was received. The difference between send time and receive time estimates the device’s clock offset (ignoring network delay), which you apply to the event time.', 'For server-side events, use the time from the producing service (with monitored NTP) rather than the processor’s clock.'],
      c: ['tip', 'Record occurred, sent and received timestamps; correct device time by the estimated offset.'],
      table: [['Timestamp', 'Clock', 'Use'], ['Occurred', 'Device', 'Event time (uncorrected)'], ['Sent', 'Device', 'Estimate offset'], ['Received', 'Server', 'Offset = received − sent']],
      o: { note: { t: 'event_time ≈ occurred + (received − sent)' } } },
    { tag: 'THEORY', n: 'Fault tolerance', h: 'Theory: fault tolerance in streams',
      p: ['Batch jobs rerun tasks because input is finite; streams never finish. **Micro-batching** (Spark Structured Streaming) splits the stream into small batches (1 s) treated as mini batch jobs. **Checkpointing** (Flink) periodically snapshots all operator state and source offsets consistently (using barriers flowing with the data, based on the Chandy–Lamport algorithm); after a crash, every operator restores the last checkpoint and sources rewind to the saved offsets.', 'This gives exactly-once **state** inside the processor. Outputs to external systems still need idempotent writes or transactional sinks (two-phase commit with the checkpoint), otherwise they see duplicates after recovery.'],
      c: ['key', 'Micro-batches or consistent checkpoints make internal state exactly-once; sinks need idempotence or 2PC.'],
      o: { op: { s: 'good', p: 'checkpoint every 30 s' }, note: { t: 'Barrier n flows through operators → snapshot state + offsets → restore on failure' } } },
    { tag: 'CASE', n: 'Fraud', h: 'Case: real-time fraud detection',
      p: ['Card authorisations stream from Kafka keyed by card id. A Flink job keeps per-card state (last location, count of transactions in the past 10 minutes, average amount) and evaluates rules and a model per event within 50 ms; suspicious events go to an alerts topic that the authorisation service consults. Sliding windows count transactions; CEP patterns detect “small test charge followed by large charge”.', 'State is checkpointed to S3 every minute; on failure, the job restores and replays from the checkpoint offsets.'],
      c: ['tip', 'Keyed state + windows + patterns per event, checkpointed, with results fed back to the online path.'],
      add: ['alert'], o: { alert: { s: 'hot', p: 'card 4411… flagged' }, note: { t: 'keyBy(card) → state: last 10 min, avg amount, last country → score → alert' } }, f: [['op', 'alert', 'bad', 'suspicious']] },
    { tag: 'CASE', n: 'Metrics', h: 'Case: per-minute service metrics',
      p: ['Each service emits request events; a stream job aggregates them by (service, endpoint, minute) in tumbling event-time windows: counts, error counts, and latency **sketches** (t-digest/HDR histograms, which merge across partitions) for percentiles. Watermark of 30 s, allowed lateness 5 minutes with upserts to a time-series database. Dashboards read the aggregates; alerting reads a faster path with early triggers.', 'This is the core of Xu’s metrics monitoring design (Module 16).'],
      c: ['tip', 'Windowed aggregates with mergeable sketches, upserted so late events correct the minute.'],
      o: { alert: { s: '', p: null }, out: { p: 'UPSERT (svc, endpoint, minute)' }, note: { t: 'count, errors, t-digest(latency) per minute · lateness 5 min' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: stream processing',
      table: [['Concept', 'Takeaway'], ['Uses', 'CEP, analytics, views, actions'], ['Event vs processing time', 'Aggregate by event time'], ['Windows', 'Tumbling, hopping, sliding, session'], ['Watermarks', 'Fire windows; allowed lateness for corrections'], ['Clocks', 'Occurred, sent, received timestamps'], ['Fault tolerance', 'Micro-batches or checkpoints; idempotent sinks']],
      c: ['key', 'Streams trade completeness for latency; watermarks and corrections let you choose the balance.'],
      o: { note: { t: 'Next: change data capture and event sourcing.' } } },
  ],
  code: { title: 'PYFLINK SQL · EVENT-TIME TUMBLING WINDOW WITH WATERMARK', src: `CREATE TABLE requests (
  service STRING, endpoint STRING, status INT, latency_ms DOUBLE,
  event_time TIMESTAMP(3),
  WATERMARK FOR event_time AS event_time - INTERVAL '30' SECOND        -- tolerate 30 s disorder
) WITH ('connector' = 'kafka', 'topic' = 'requests', 'format' = 'json',
        'properties.bootstrap.servers' = 'kafka:9092', 'scan.startup.mode' = 'group-offsets');

SELECT service, endpoint, window_start,
       COUNT(*) AS requests,
       SUM(CASE WHEN status >= 500 THEN 1 ELSE 0 END) AS errors,
       PERCENTILE_APPROX(latency_ms, 0.99) AS p99            -- engine-specific approximate percentile
FROM TABLE(TUMBLE(TABLE requests, DESCRIPTOR(event_time), INTERVAL '1' MINUTE))
GROUP BY service, endpoint, window_start, window_end;` },
  quiz: [
    ['Why aggregate by event time rather than processing time?', ['It is faster', 'Results then reflect when things happened, not delays or replays in the pipeline', 'It uses less memory', 'Processing time is unavailable'], 1, 'Correctness.'],
    ['A session window is…', ['Fixed 1 minute', 'A per-key group of events separated by less than an inactivity gap', 'Every event in 5 windows', 'Unbounded'], 1, 'Activity-based.'],
    ['What does a watermark express?', ['The latest processing time', 'An estimate that no more events earlier than a given event time are expected', 'The checkpoint interval', 'The Kafka offset'], 1, 'Completeness estimate.'],
  ],
},

'cdc-event-sourcing': {
  min: 17, ref: 'DDIA ch.11 (Databases and Streams: CDC, event sourcing, immutability)',
  learn: ['Explain why dual writes lead to inconsistency', 'Use change data capture to keep derived systems in sync', 'Describe event sourcing and how state is derived from events', 'Separate commands from events and use CQRS read models', 'Handle immutability limits: compaction, deletion, privacy'],
  met: ['Approach', 'Consistent?', 'Replayable?'],
  nodes: {
    app: { x: 120, y: 260, l: 'Application', i: 'code', w: 150 },
    db: { k: 'db', x: 400, y: 260, l: 'Primary DB', i: 'db', sub: 'system of record', w: 180, t2: 'sql' },
    log: { x: 660, y: 260, l: 'Change log', i: 'layers', sub: 'Kafka topic', w: 170, t2: 'stream' },
    search: { k: 'db', x: 900, y: 120, l: 'Search index', i: 'search', w: 160, t2: 'search' },
    cache: { x: 900, y: 260, l: 'Cache', i: 'bolt', w: 150, t2: 'cache' },
    wh: { k: 'db', x: 900, y: 400, l: 'Warehouse', i: 'grid', w: 160, t2: 'warehouse' },
    note: { k: 'text', x: 400, y: 450, w: 460, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'PROBLEM', n: 'Dual writes', h: 'Problem: dual writes',
      p: ['An application writes to its database **and** to the search index **and** invalidates the cache. Two clients update the same item concurrently: the database receives A then B, the search index receives B then A, and now they permanently disagree. Or one write succeeds and the other fails (crash, timeout): partial failure leaves them inconsistent. Without a distributed transaction (Module 09), dual writes are fundamentally racy.'],
      c: ['warn', 'Writing the same change to several systems from the app causes races and partial failures.'],
      show: ['app', 'db', 'search', 'cache', 'note'], o: { search: { s: 'bad', p: 'B then A → stale' }, note: { t: 'DB: A, B · index: B, A → permanently different' } }, f: [['app', 'db', 'acc2', 'write'], ['app', 'search', 'bad', 'write'], ['app', 'cache', 'bad', 'invalidate']], m: ['dual writes', '!no', 'no'] },
    { tag: 'SOLUTION', n: 'CDC', h: 'Change data capture',
      p: ['**Change data capture (CDC)** observes every change committed to the database and publishes it, in commit order, as a stream. Derived systems (search index, cache, warehouse) consume the stream and apply changes in the same order, so they end up consistent with the database (eventually). The database is the single **leader**; the derived systems are like followers.', 'CDC is implemented by reading the database’s replication log: PostgreSQL logical decoding, MySQL binlog, MongoDB change streams, via tools like **Debezium** (into Kafka), or DynamoDB Streams.'],
      c: ['key', 'CDC turns the database’s committed changes into an ordered stream that derived systems follow.'],
      add: ['log', 'wh'], o: { search: { s: 'good', p: 'applied in commit order' }, note: { t: 'Postgres WAL → Debezium → Kafka → index, cache, warehouse' } }, f: [['app', 'db', 'acc2', 'write'], ['db', 'log', 'good', 'CDC'], ['log', 'search', 'good', ''], ['log', 'cache', 'good', ''], ['log', 'wh', 'good', '']], d: ['+ One write path', '+ Ordered change stream'], m: ['CDC', '+eventually', '+from log'] },
    { tag: 'CONCEPT', n: 'Snapshots', h: 'Initial snapshots and compaction',
      p: ['A new consumer needs the full current state, not just recent changes. Option 1: take a **consistent snapshot** of the database corresponding to a known log position, load it, then apply changes from that position (Debezium does this). Option 2: keep the change topic **log-compacted** by primary key, so it always contains the latest value of every row; a new consumer reads it from offset 0 to rebuild the full state.', 'This makes it easy to add new derived views at any time, without touching the source database’s write path.'],
      c: ['tip', 'Snapshot + log position, or a compacted topic, lets new consumers bootstrap full state.'],
      o: { log: { sub: 'compacted by primary key' }, note: { t: 'new consumer: read compacted topic from 0 → full state → follow live' } } },
    { tag: 'CONCEPT', n: 'Event sourcing', h: 'Event sourcing',
      p: ['**Event sourcing** stores application state changes as an **append-only log of immutable events** at the level of the application domain: `ItemAddedToCart`, `ItemRemovedFromCart`, `CheckoutCompleted`. Events are the source of truth; the current state (cart contents) is **derived** by replaying them. Unlike CDC (low-level row changes extracted from a mutable database), event sourcing makes intent explicit and is designed into the application.', 'Benefits: a full audit history; easy to derive new views; easier debugging (“how did we get here?”); recovering from bugs by fixing code and replaying. Used for accounting ledgers, which have always worked this way.'],
      c: ['key', 'Event sourcing: domain events are the truth; state is a fold over them.'],
      hide: ['wh', 'cache'], o: { db: { l: 'Event store', sub: 'append-only events', i: 'layers' }, note: { t: 'state(cart) = fold(apply, [Added(a), Added(b), Removed(a)]) = {b}' } }, f: [['app', 'db', 'acc2', 'append event'], ['db', 'log', 'good', ''], ['log', 'search', 'good', 'projection']], m: ['event sourcing', '+yes', '+yes'] },
    { tag: 'CONCEPT', n: 'Commands', h: 'Commands vs events',
      p: ['A user request is a **command** (“reserve seat 14C”): it may be rejected (seat taken, validation fails). Only after validation succeeds does it become an **event** (“seat 14C reserved by user 7”), an immutable fact. Consumers of events cannot reject them; they can only react (a later compensating event can cancel a reservation, but the original fact stays).', 'Validation that needs a consistent view (seat availability) must happen synchronously before the event is written, for example by a single-threaded processor per partition (seat map) or a conditional write.'],
      c: ['tip', 'Commands can fail; events are facts. Validate before emitting the event.'],
      o: { note: { t: 'Command: reserve(14C) → validate → Event: SeatReserved(14C, user 7)' } } },
    { tag: 'CONCEPT', n: 'CQRS', h: 'CQRS: separate write and read models',
      p: ['**Command Query Responsibility Segregation** separates the model used for writes (events or a normalised store optimised for validation) from one or more **read models** (projections) optimised for queries: a denormalised document per screen, a search index, aggregates. Each read model is derived from the event log and can be rebuilt or replaced independently.', 'This separates the form in which data is written from the forms in which it is read, so you no longer argue normalisation vs denormalisation: you can have both. The cost is eventual consistency between write and read models (read-your-writes needs care).'],
      c: ['key', 'CQRS: one write model, many derived read models. Read-your-writes must be handled explicitly.'],
      add: ['cache', 'wh'], o: { search: { p: 'read model: search' }, cache: { l: 'Read model', i: 'doc', p: 'per-screen documents' }, wh: { p: 'read model: analytics' }, note: { t: 'Write: events · Read: search, screen documents, analytics' } }, f: [['log', 'search', 'good', ''], ['log', 'cache', 'good', ''], ['log', 'wh', 'good', '']] },
    { tag: 'THEORY', n: 'Immutability', h: 'Theory: state as an integral of events',
      p: ['DDIA describes mutable state and the event log as two sides of one coin: state is the **integral** of the event stream over time, and the change stream is the **derivative** of state. The log is the more fundamental: from it you can derive any state, while state alone loses history. “The truth is the log; the database is a cache of a subset of the log” (Pat Helland).', 'Immutability simplifies concurrency (appending needs no in-place updates), auditing and recovery. Derived views can be built in parallel and switched over gradually, enabling safe schema evolution: build the new view alongside the old one, migrate readers, then remove the old view.'],
      c: ['tip', 'State = integral of events. Keep the log; derive and rebuild views as needed.'],
      o: { note: { t: 'state(t) = ∫ events dt · events = d(state)/dt' } } },
    { tag: 'PROBLEM', n: 'Limits', h: 'Limits of immutability',
      p: ['Keeping every event forever can be expensive for high-churn data (compaction and snapshots help: store periodic state snapshots so replay starts from the latest snapshot). And sometimes data **must** be deleted: GDPR erasure requests, accidentally logged secrets, illegal content. Appending a “deleted” event does not remove the original.', 'Solutions: **excision** (truly rewriting history, as Datomic and Fossil support); **crypto-shredding** (encrypt each user’s personal data with a per-user key and delete the key to make the data unreadable); keeping personal data out of the immutable log (store a reference instead). Deleting truly is hard because copies live in backups, caches and derived views.'],
      c: ['warn', 'Immutable logs conflict with deletion obligations. Plan crypto-shredding or excision from the start.'],
      o: { db: { s: 'hot', p: 'GDPR delete user 7?' }, note: { t: 'Per-user encryption key → delete key → events unreadable (crypto-shredding)' } } },
    { tag: 'CASE', n: 'Search sync', h: 'Case: keeping search in sync with CDC',
      p: ['A marketplace keeps product data in PostgreSQL and search in Elasticsearch. Instead of the app writing to both, Debezium streams the `products` table changes into a compacted Kafka topic keyed by product id; an indexer consumes them and upserts or deletes documents. Reindexing for a new mapping: start a second indexer group from offset 0 into a new index, then switch the alias. Lag is monitored; typical end-to-end delay is under a second.', 'If the app needs read-your-writes after editing a product, the edit page reads from PostgreSQL, not search.'],
      c: ['tip', 'CDC + compacted topic + idempotent upserts = rebuildable search index with no dual writes.'],
      o: { db: { s: '', l: 'Primary DB', i: 'db', sub: 'PostgreSQL', p: null }, search: { s: 'good', p: 'upsert by product id' }, note: { t: 'Reindex: new consumer group from offset 0 → new index → alias swap' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: CDC and event sourcing',
      table: [['Concept', 'Takeaway'], ['Dual writes', 'Racy, partial failures'], ['CDC', 'Ordered change stream from the DB log'], ['Bootstrapping', 'Snapshot + position, or compacted topic'], ['Event sourcing', 'Domain events are the truth'], ['CQRS', 'Many read models from one log'], ['Deletion', 'Crypto-shredding, excision, snapshots']],
      c: ['key', 'Make one log the source of truth; derive everything else from it in order.'],
      o: { note: { t: 'Next: stream joins and state.' } } },
  ],
  code: { title: 'JSON + PYTHON · DEBEZIUM CDC EVENT AND AN IDEMPOTENT INDEXER', src: `# A Debezium change event (value), produced to topic "shop.public.products", key = {"id": 42}
{ "before": {"id": 42, "name": "Lamp", "price": 3900},
  "after":  {"id": 42, "name": "Lamp", "price": 3500},
  "op": "u", "source": {"lsn": 98312, "ts_ms": 1764672000000} }

def handle(event, es):
    key = event.key["id"]
    if event.value is None or event.value["op"] == "d":          # delete or tombstone
        es.delete(index="products", id=key, ignore=[404])
    else:
        doc = event.value["after"]
        es.index(index="products", id=key, document=doc,          # upsert by id: idempotent
                 version=event.value["source"]["lsn"], version_type="external")   # ignore older changes` },
  quiz: [
    ['What is the main problem with dual writes?', ['They are slow', 'Concurrent writes can reach systems in different orders and partial failures leave them inconsistent', 'They need Kafka', 'They are expensive'], 1, 'Races.'],
    ['How does CDC obtain changes?', ['By polling tables every hour', 'By reading the database’s replication/transaction log', 'From application logs', 'From backups'], 1, 'WAL/binlog.'],
    ['In event sourcing, current state is…', ['Stored only', 'Derived by replaying immutable domain events', 'Kept in the cache', 'Undefined'], 1, 'Fold of events.'],
  ],
},

'stream-joins-state': {
  min: 17, ref: 'DDIA ch.11 (Stream Joins; Fault Tolerance) · Kleppmann “Making Sense of Stream Processing”',
  learn: ['Implement stream–stream (window) joins', 'Enrich a stream with a table (stream–table join)', 'Maintain materialised views with table–table joins', 'Reason about time-dependence of joins (slowly changing dimensions)', 'Manage local state, rebuild it from changelogs, and achieve exactly-once state'],
  met: ['Join', 'State kept', 'Window'],
  nodes: {
    a: { x: 120, y: 140, l: 'Searches stream', i: 'search', w: 170, t2: 'stream' },
    b: { x: 120, y: 380, l: 'Clicks stream', i: 'eye', w: 170, t2: 'stream' },
    j: { x: 460, y: 260, l: 'Join operator', i: 'layers', sub: 'keyed state', w: 190, t2: 'worker' },
    st: { k: 'db', x: 460, y: 440, l: 'Local state', i: 'db', sub: 'RocksDB + changelog', w: 200, t2: 'kv' },
    out: { x: 800, y: 260, l: 'Joined stream', i: 'layers', w: 170, t2: 'stream' },
    note: { k: 'text', x: 800, y: 90, w: 340, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Why join', h: 'Joins on unbounded data',
      p: ['Batch joins see both inputs completely. In streams, new events keep arriving on both sides and can arrive in any order, so the join operator must keep **state**: the events or table rows it may still need to match. DDIA identifies three types: **stream–stream** (window join), **stream–table** (enrichment) and **table–table** (materialised view maintenance).'],
      c: ['key', 'Stream joins keep state about one or both inputs because matches can arrive later.'],
      show: ['a', 'b', 'j', 'out', 'note'], o: { note: { t: 'stream–stream · stream–table · table–table' } }, f: [['a', 'j', 'acc2', ''], ['b', 'j', 'acc2', ''], ['j', 'out', 'good', '']], m: ['?', '?', '?'] },
    { tag: 'CONCEPT', n: 'Stream–stream', h: 'Stream–stream join (window join)',
      p: ['To compute click-through rate for search results, join each search event with click events for the same search id within, say, 1 hour. The processor indexes recent events from both streams by key in state. When a click arrives, it looks up the search; when a search arrives, it checks for an early click (clocks and partitions can reorder them). Searches with no click after the window expires are emitted as “not clicked”.', 'State size = events per second × window length × event size, so windows must be bounded.'],
      c: ['key', 'Window join: buffer both sides by key for the window; emit matches and expirations.'],
      add: ['st'], o: { j: { sub: 'search_id, 1-hour window' }, st: { p: '1 h of searches + clicks' }, note: { t: 'search(id=9) … click(id=9) within 1 h → (search, clicked)' } }, f: [['j', 'st', 'dim', 'state']], m: ['stream–stream', 'both sides', 'bounded (1 h)'] },
    { tag: 'CONCEPT', n: 'Stream–table', h: 'Stream–table join (enrichment)',
      p: ['Enrich each activity event with the user’s profile. Querying the user database per event is slow and overloads it. Instead, the processor keeps a **local copy** of the users table (in memory or embedded RocksDB), loaded from and kept up to date by the users table’s **CDC stream**. Each activity event is joined against the local copy.', 'This is like a broadcast or partitioned hash join in batch, except the table side keeps changing; partition both streams by user id so each processor holds only its users.'],
      c: ['key', 'Stream–table join: keep a local, CDC-updated copy of the table; look up per event.'],
      o: { b: { l: 'User profiles (CDC)', i: 'user' }, a: { l: 'Activity stream', i: 'eye' }, st: { p: 'users table copy' }, note: { t: 'activity(user 7) ⋈ local users[7] → enriched event' } }, f: [['b', 'st', 'good', 'CDC updates'], ['a', 'j', 'acc2', 'events']], m: ['stream–table', 'table copy', 'none'] },
    { tag: 'CONCEPT', n: 'Table–table', h: 'Table–table join (materialised view)',
      p: ['Xu’s and DDIA’s Twitter timeline example: each user’s home timeline is a materialised view of the join between tweets and follows. When a tweet is posted, it is added to followers’ timelines; when someone unfollows, tweets are removed; when a tweet is deleted, it is removed everywhere. The processor maintains a database of followers per user (from the follows changelog) and applies each change incrementally.', 'Equivalent to maintaining the result of `SELECT … FROM tweets JOIN follows …` continuously as both tables change.'],
      c: ['tip', 'Table–table join: incrementally maintain a query result as both inputs change.'],
      o: { a: { l: 'Tweets (changelog)', i: 'doc' }, b: { l: 'Follows (changelog)', i: 'user' }, out: { l: 'Home timelines', i: 'layers', p: 'per-user cache' }, note: { t: 'new tweet → for each follower: timeline.add · unfollow → remove' } } },
    { tag: 'PROBLEM', n: 'Time', h: 'Problem: joins depend on time',
      p: ['If the user’s profile changes, which version should an activity event be joined with: the one current when the event happened, or when it is processed? Reprocessing the same events later against an updated table gives different results: the join is **nondeterministic**. Data warehouses call this a **slowly changing dimension**: use a version id for each record version (the tax rate as of the sale date), and include the version in the event or join on the version valid at event time.', 'For correctness and reproducibility, make time-dependence explicit.'],
      c: ['warn', 'Joining with a changing table depends on timing. Version the table rows and join on the version valid at event time.'],
      o: { st: { s: 'hot', p: 'profile v2 now, event was under v1' }, note: { t: 'Join by (user_id, valid_from ≤ event_time < valid_to)' } }, m: ['stream–table', 'versioned table', 'temporal'] },
    { tag: 'CONCEPT', n: 'Local state', h: 'Local state and changelogs',
      p: ['Stream processors keep state **local** to each task (in-memory or embedded RocksDB), partitioned like the input, so lookups are fast and need no network. To survive failures, every state update is also written to a **changelog topic** (compacted, Kafka Streams) or captured in periodic **checkpoints** to durable storage (Flink to S3). On restart (possibly on another machine), the task restores state from the checkpoint or by replaying the changelog.', 'Restoring large state can take minutes; standby replicas (warm copies on other machines) shorten failover.'],
      c: ['key', 'Local, partitioned state for speed; changelog or checkpoints for durability; standbys for fast failover.'],
      o: { st: { s: 'good', p: 'RocksDB → changelog topic' }, note: { t: 'state update → changelog (compacted) · restore = replay changelog' } } },
    { tag: 'THEORY', n: 'Exactly-once state', h: 'Theory: exactly-once state and idempotent outputs',
      p: ['Exactly-once processing requires that, after a failure, the visible effects are as if every event were processed once. Inside the processor, consistent checkpoints (state + input offsets together) ensure state is restored to a point consistent with the input position. For outputs, use **transactional sinks** (Kafka transactions, two-phase commit committed with the checkpoint) or **idempotent writes** (upserts keyed deterministically).', 'Nondeterministic operators (wall-clock time, random numbers, external lookups that change) break replays: reprocessing can produce different results, so record such inputs as events.'],
      c: ['tip', 'Checkpoint state with offsets; make sinks transactional or idempotent; keep operators deterministic.'],
      o: { note: { t: 'checkpoint{state, offsets} + transactional/idempotent sink = exactly-once effects' } } },
    { tag: 'CASE', n: 'Ride matching', h: 'Case: joining rides with driver locations',
      p: ['A ride-hailing ETA service joins ride requests (stream) with the latest driver locations (a table updated by a location stream every 4 seconds) partitioned by geohash cell. Each processor keeps the drivers in its cells in local state; a ride request is routed to its cell’s partition and joined with nearby drivers. State is small (latest location per driver), updated constantly, and checkpointed every few seconds.', 'A stream–table join where the table is itself derived from a high-rate stream.'],
      c: ['tip', 'Partition both streams by the same key (geohash cell) so the join is local.'],
      o: { a: { l: 'Ride requests', i: 'user' }, b: { l: 'Driver locations', i: 'route' }, st: { p: 'latest location per driver' }, note: { t: 'keyBy(geohash cell) → nearby drivers from local state' } } },
    { tag: 'CASE', n: 'Sizing state', h: 'Case: sizing join state',
      p: ['Search–click join: 20,000 searches/s and 4,000 clicks/s, 1-hour window, 300 bytes per event: (24,000 × 3,600 × 300 B) ≈ 26 GB of state, spread over 32 partitions ≈ 810 MB each, comfortably on local SSD with RocksDB. A stream–table join on 200 million users × 500 bytes = 100 GB; partitioned by user id across 50 tasks = 2 GB each.', 'Estimating state size tells you whether state fits in memory, how long restores take, and how many tasks you need.'],
      c: ['tip', 'State = rate × window × size (window joins) or rows × size (table joins); divide by partitions.'],
      o: { note: { t: '24k/s × 3,600 s × 300 B ≈ 26 GB → 32 partitions ≈ 0.8 GB each' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: stream joins and state',
      table: [['Join', 'State', 'Example'], ['Stream–stream', 'Both sides within window', 'Search ⋈ click'], ['Stream–table', 'Local CDC copy of table', 'Event enrichment'], ['Table–table', 'Both tables', 'Timeline materialisation'], ['Time dependence', 'Versioned rows', 'Slowly changing dimensions'], ['Durability', 'Changelog / checkpoints', 'Kafka Streams / Flink']],
      c: ['key', 'Joins in streams are stateful; partition by key, persist state, and make time explicit.'],
      o: { note: { t: 'Next: lambda vs kappa and unbundling the database.' } } },
  ],
  code: { title: 'JAVA · KAFKA STREAMS STREAM–TABLE JOIN', src: `StreamsBuilder b = new StreamsBuilder();
KTable<String, User> users = b.table("users-cdc");                 // compacted changelog → local RocksDB
KStream<String, Click> clicks = b.stream("clicks");                // keyed by user id

clicks.join(users, (click, user) -> new EnrichedClick(click, user.country(), user.plan()))
      .to("clicks-enriched");

// Stream–stream window join: searches ⋈ clicks within 1 hour, keyed by search id
KStream<String, Search> searches = b.stream("searches");
searches.leftJoin(b.stream("clicks-by-search"),
        (s, c) -> new SearchOutcome(s, c != null),
        JoinWindows.ofTimeDifferenceAndGrace(Duration.ofHours(1), Duration.ofMinutes(5)))
      .to("search-outcomes");

props.put(StreamsConfig.PROCESSING_GUARANTEE_CONFIG, StreamsConfig.EXACTLY_ONCE_V2);` },
  quiz: [
    ['How does a stream–table join avoid querying the database per event?', ['It skips the join', 'It keeps a local copy of the table updated from the table’s CDC stream', 'It caches results forever', 'It batches events hourly'], 1, 'Local copy.'],
    ['Why must stream–stream joins use windows?', ['For security', 'Otherwise state for unmatched events would grow forever', 'Kafka requires it', 'To sort events'], 1, 'Bounded state.'],
    ['How do Kafka Streams tasks recover local state?', ['From the user', 'By replaying a compacted changelog topic', 'From the producer', 'They cannot'], 1, 'Changelog.'],
  ],
},

'lambda-kappa': {
  min: 17, ref: 'DDIA ch.11–12 (Lambda architecture, unifying batch and stream, unbundling databases, correctness, doing the right thing)',
  learn: ['Explain the lambda architecture and its drawbacks', 'Explain the kappa architecture and reprocessing via replay', 'Describe “unbundling the database” and dataflow-centric designs', 'Distinguish timeliness from integrity and use end-to-end correctness', 'Consider the ethics of data systems (privacy, bias, accountability)'],
  met: ['Architecture', 'Code paths', 'Reprocessing'],
  nodes: {
    src: { x: 110, y: 260, l: 'Event log', i: 'layers', sub: 'immutable', w: 160, t2: 'stream' },
    batch: { x: 420, y: 130, l: 'Batch layer', i: 'grid', sub: 'nightly, accurate', w: 190, t2: 'warehouse' },
    speed: { x: 420, y: 390, l: 'Speed layer', i: 'bolt', sub: 'stream, approximate', w: 190, t2: 'worker' },
    serve: { k: 'db', x: 760, y: 260, l: 'Serving layer', i: 'db', sub: 'merge views', w: 190, t2: 'kv' },
    note: { k: 'text', x: 760, y: 450, w: 380, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Two paths', h: 'Why combine batch and streaming?',
      p: ['Batch gives accurate results over complete data and easy reprocessing; streaming gives fresh results quickly. Early stream processors had weak fault tolerance and approximate algorithms, so many teams wanted both: fast approximate answers now, correct answers later. Two architectures emerged: **lambda** and **kappa**.'],
      c: ['key', 'Batch: complete and reprocessable. Streams: fresh. Architectures differ in how they combine them.'],
      show: ['src', 'note'], o: { note: { t: 'Freshness (stream) vs completeness + reprocessing (batch)' } }, m: ['?', '?', '?'] },
    { tag: 'CONCEPT', n: 'Lambda', h: 'The lambda architecture',
      p: ['Proposed by Nathan Marz: incoming data is recorded as immutable events. A **batch layer** (Hadoop/Spark) periodically recomputes accurate views from all events; a **speed layer** (stream processor) produces approximate, recent updates; a **serving layer** merges the two views at query time. If the stream path has a bug, the next batch run corrects it.', 'It popularised the idea of deriving views from an immutable event log and reprocessing.'],
      c: ['key', 'Lambda: batch for correct views, stream for recent increments, merged at query time.'],
      add: ['batch', 'speed', 'serve'], o: { note: { t: 'query = batch_view(until last night) + speed_view(since)' } }, f: [['src', 'batch', 'acc2', 'all events'], ['src', 'speed', 'acc2', 'new events'], ['batch', 'serve', 'good', 'accurate'], ['speed', 'serve', 'hot', 'approx']], m: ['lambda', '2 (batch + stream)', 'batch rerun'] },
    { tag: 'PROBLEM', n: 'Drawbacks', h: 'Problems with lambda',
      p: ['You must implement the **same logic twice** in two different frameworks (e.g. Hadoop and Storm) and keep them in sync; abstractions that compile to both are leaky. Merging batch and speed outputs is tricky for anything beyond simple aggregates (joins, sessions). Recomputing the whole history in every batch run is expensive, so teams move to incremental batches, which brings back the timing problems the batch layer was meant to avoid.'],
      c: ['warn', 'Lambda doubles the code, complicates merging, and full recomputation is costly.'],
      o: { batch: { s: 'hot', p: 'logic in Spark' }, speed: { s: 'hot', p: 'same logic in Storm' }, note: { t: 'Two codebases · tricky merge · heavy full recomputation' } }, m: ['lambda', '!2 to maintain', 'costly'] },
    { tag: 'SOLUTION', n: 'Kappa', h: 'The kappa architecture',
      p: ['Jay Kreps’ alternative: use **one stream processing system** for everything. Keep the full event history in a log broker (long retention or tiered storage). When logic changes, start a **new instance of the job** reading the log from the beginning, write to a new output table, and when it has caught up, switch readers over and stop the old job. Reprocessing is just replaying the log.', 'Modern engines (Flink, Beam, Spark Structured Streaming) make this practical: exactly-once state, event-time windows, and the same API for bounded (batch) and unbounded (stream) inputs.'],
      c: ['key', 'Kappa: one streaming codebase; reprocess by replaying the log into a new output, then switch.'],
      hide: ['batch'], o: { speed: { s: 'good', l: 'Stream job v2', sub: 'replaying from offset 0' }, serve: { sub: 'switch when caught up' }, note: { t: 'job v1 → table_v1 · job v2 (from 0) → table_v2 → switch → retire v1' } }, f: [['src', 'speed', 'good', 'replay + live'], ['speed', 'serve', 'good', '']], d: ['+ One codebase', '+ Reprocess by replay'], m: ['kappa', '+1', 'replay log'] },
    { tag: 'THEORY', n: 'Unbundling', h: 'Theory: unbundling the database',
      p: ['DDIA (ch.12) observes that a database internally does many things: storage, secondary indexes, materialised views, replication logs, triggers. In data-intensive systems these functions are spread across specialised tools (OLTP database, search index, cache, warehouse, stream processors) connected by logs: the database has been **unbundled**. Dataflow through ordered logs plays the role that the database’s internal replication and index maintenance plays inside a single system.', 'Design principle: identify the **systems of record**, and derive all other representations from them through ordered, replayable dataflows rather than ad hoc dual writes. Application code becomes a set of derivation functions.'],
      c: ['key', 'Unbundled database: systems of record + logs + derived views, like a database’s internals spread across services.'],
      o: { serve: { sub: 'search · cache · warehouse · ML' }, note: { t: 'System of record → log → derivation functions → many views' } } },
    { tag: 'CONCEPT', n: 'Integrity', h: 'Timeliness vs integrity',
      p: ['DDIA splits “consistency” into two concerns. **Timeliness**: users see an up-to-date state (violations are temporary: lag that resolves by waiting). **Integrity**: no corruption, no data loss, no contradictory or false data (violations are permanent until repaired). In most applications **integrity matters far more**; timeliness can be relaxed.', 'Event-based dataflow systems can guarantee integrity without distributed transactions: exactly-once/idempotent processing, deterministic derivation, end-to-end request ids for duplicate suppression, and **auditing** (checking derived data against the source) to detect corruption. Constraints like uniqueness can be enforced asynchronously, with apologies/compensation when rare violations occur, much like airlines overbooking.'],
      c: ['key', 'Integrity (no corruption) is essential; timeliness (freshness) can be relaxed. Audit derived data.'],
      table: [['Property', 'Violation', 'Typical need'], ['Timeliness', 'Temporary staleness', 'Often relaxed'], ['Integrity', 'Permanent corruption/loss', 'Must hold']],
      o: { note: { t: 'Lag is tolerable; lost or duplicated money is not' } } },
    { tag: 'CONCEPT', n: 'Trust but verify', h: 'Trust, but verify',
      p: ['Hardware and software are not perfect: disks return corrupted bits, bugs in databases (even mature ones) lose writes, application bugs corrupt data. DDIA argues for **self-validating and auditable** systems: end-to-end checksums, periodic reconciliation of derived views against the source of truth, keeping immutable event logs so you can trace how state was derived, and continuous integrity checks.', 'Cryptographic tools (Merkle trees, signed logs, as in certificate transparency) can make tampering detectable.'],
      c: ['tip', 'Check integrity end to end: checksums, reconciliation jobs, immutable audit logs.'],
      o: { serve: { s: 'good', p: 'nightly audit vs source' }, note: { t: 'Reconcile derived views with source · Merkle roots for tamper evidence' } } },
    { tag: 'CASE', n: 'Ethics', h: 'Doing the right thing',
      p: ['DDIA ends with responsibility. Data systems make decisions about people: **predictive analytics** (credit, insurance, hiring) can encode historical **bias** and discriminate while appearing objective; people affected need **accountability**, transparency and a way to appeal. Pervasive data collection becomes **surveillance**; consent is often not meaningful when users cannot understand what is collected or refuse without losing access.', 'Practices: collect only what you need (data minimisation), delete data when no longer needed, give users control and real choices, audit models for bias, and consider who could be harmed if the data leaked or were misused.'],
      c: ['key', 'Build systems that treat people with respect: minimise data, enable deletion, audit for bias, be accountable.'],
      o: { note: { t: 'Minimise · retain briefly · consent · bias audits · accountability' } } },
    { tag: 'CASE', n: 'Modern stack', h: 'Case: a modern unified pipeline',
      p: ['A company records all events in Kafka with tiered storage to S3 (months of retention). Flink jobs maintain real-time aggregates and features; the same Flink SQL can run in batch mode over the Iceberg copy of the log for backfills. Iceberg tables in the lake serve analytics; a CDC pipeline feeds search and caches. Reprocessing means running a new job version from the log or the lake and swapping output tables.', 'Batch did not disappear; it became a mode of the same dataflow.'],
      c: ['tip', 'Today: one log, one engine for bounded and unbounded data, versioned outputs swapped atomically.'],
      o: { note: { t: 'Kafka (tiered) → Flink (stream + batch) → Iceberg / KV / search' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: lambda, kappa and the future of data systems',
      table: [['Concept', 'Takeaway'], ['Lambda', 'Batch + speed layers; duplicated logic'], ['Kappa', 'One stream engine; replay to reprocess'], ['Unbundling', 'Systems of record + logs + derived views'], ['Integrity vs timeliness', 'Never compromise integrity'], ['Verification', 'Audit and reconcile'], ['Ethics', 'Minimise, consent, accountability']],
      c: ['key', 'Design dataflows from systems of record, verify integrity end to end, and respect the people in the data.'],
      o: { note: { t: 'Next module: reliability patterns.' } } },
  ],
  code: { title: 'BASH + SQL · KAPPA REPROCESSING BY REPLAY', src: `# 1. Deploy job v2 with a new consumer group and output table, reading from the start of the log
flink run -d job-v2.jar --group sessions-v2 --start-from earliest --sink sessions_v2

# 2. Watch lag until v2 has caught up with live traffic
kafka-consumer-groups --bootstrap-server kafka:9092 --describe --group sessions-v2

# 3. Switch readers atomically (view swap), then stop v1
psql -c "CREATE OR REPLACE VIEW sessions AS SELECT * FROM sessions_v2;"
flink cancel <job-v1-id>

-- Integrity audit: derived totals must match the source of truth
SELECT d.day, d.revenue AS derived, s.revenue AS source
FROM daily_revenue_v2 d JOIN (SELECT date(ts) AS day, sum(amount) AS revenue FROM payments GROUP BY 1) s USING (day)
WHERE d.revenue <> s.revenue;` },
  quiz: [
    ['What is the main drawback of the lambda architecture?', ['No batch processing', 'The same logic must be maintained in two different systems and merged', 'It cannot reprocess', 'It is too fresh'], 1, 'Duplicated code.'],
    ['How does the kappa architecture reprocess data?', ['Runs a nightly batch', 'Replays the event log through a new version of the stream job', 'Restores backups', 'It cannot'], 1, 'Replay.'],
    ['According to DDIA, which matters more in most applications?', ['Timeliness', 'Integrity', 'Latency', 'Throughput'], 1, 'No corruption.'],
  ],
},
};
