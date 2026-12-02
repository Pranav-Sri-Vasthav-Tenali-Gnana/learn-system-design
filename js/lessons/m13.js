// Module 13 · Operations & Architecture (SDI1 ch.1 & wrap-ups · SDI2 ch.5 metrics · DDIA ch.1, 9, 12 · SRE practice). Original text.
export default {
'observability': {
  min: 17, ref: 'SDI2 ch.5 (Metrics Monitoring and Alerting) · DDIA ch.1 (operability) · Google SRE book (monitoring, SLOs)',
  learn: ['Distinguish logs, metrics and traces and when each helps', 'Apply RED and USE methods and the four golden signals', 'Control metric cardinality and log volume', 'Trace requests across services with context propagation', 'Define SLIs, SLOs and error budgets and alert on burn rate'],
  met: ['Signal', 'Answers', 'Cost driver'],
  nodes: {
    svc: { x: 130, y: 260, l: 'Services', i: 'server', sub: 'instrumented (OTel)', w: 180 },
    col: { x: 420, y: 260, l: 'Collector', i: 'filter', sub: 'OpenTelemetry', w: 170, t2: 'service' },
    m: { k: 'db', x: 720, y: 110, l: 'Metrics TSDB', i: 'chart', sub: 'Prometheus', w: 180, t2: 'tsdb' },
    l: { k: 'db', x: 720, y: 260, l: 'Log store', i: 'doc', sub: 'indexed / object storage', w: 190, t2: 'search' },
    t: { k: 'db', x: 720, y: 410, l: 'Trace store', i: 'route', sub: 'sampled spans', w: 180, t2: 'nosql' },
    al: { x: 920, y: 110, l: 'Alerts', i: 'flag', sub: 'SLO burn', w: 140, t2: 'monitor' },
    note: { k: 'text', x: 420, y: 450, w: 420, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Operability', h: 'You cannot operate what you cannot see',
      p: ['DDIA lists **operability** as one of three core concerns (with reliability and scalability): making it easy for operations teams to keep the system healthy. That starts with **observability**: being able to ask new questions about the system’s behaviour from the outside, using the telemetry it emits.', 'Three signal types (the “pillars”): **metrics** (numbers aggregated over time), **logs** (records of discrete events), and **traces** (the path of one request through many services). Modern systems emit all three through a common standard, **OpenTelemetry**.'],
      c: ['key', 'Observability = answering new questions from telemetry: metrics, logs and traces.'],
      show: ['svc', 'col', 'm', 'l', 't', 'note'], o: { note: { t: 'Metrics: is something wrong? · Traces: where? · Logs: why?' } }, f: [['svc', 'col', 'acc2', 'OTLP'], ['col', 'm', 'acc2', ''], ['col', 'l', 'acc2', ''], ['col', 't', 'acc2', '']], m: ['?', '?', '?'] },
    { tag: 'CONCEPT', n: 'Metrics', h: 'Metrics: cheap, aggregated, alertable',
      p: ['A metric is a numeric time series with a name and labels: `http_requests_total{service="cart", status="500"}`. Types: **counters** (only go up: requests, errors), **gauges** (current value: queue depth, memory), **histograms** (distribution of values in buckets, for latency percentiles). Storage cost depends on the number of series, not the number of events, so metrics are cheap to keep for months and ideal for dashboards and alerts.', 'Xu’s metrics system design (Module 16) covers collection (pull vs push), time-series storage, downsampling and alerting.'],
      c: ['key', 'Metrics: counters, gauges, histograms. Cost scales with series count; great for alerts and trends.'],
      o: { m: { s: 'good', p: 'rate(errors[5m]) / rate(requests[5m])' }, note: { t: 'Counter · gauge · histogram (p50/p99 from buckets)' } }, m: ['metrics', 'is it broken? trends', 'series count'] },
    { tag: 'CONCEPT', n: 'RED and USE', h: 'What to measure: RED, USE and golden signals',
      p: ['For every **service** use **RED**: **R**ate (requests per second), **E**rrors (failed requests per second), **D**uration (latency distribution). For every **resource** (CPU, disk, network, connection pool, queue) use **USE**: **U**tilisation, **S**aturation (work waiting: queue length), **E**rrors. Google’s **four golden signals**: latency, traffic, errors, saturation.', 'Measure latency as percentiles from histograms (p50, p99, p99.9), separately for successful and failed requests (fast failures can hide slow successes).'],
      c: ['key', 'RED for services, USE for resources, golden signals for both. Percentiles, not averages.'],
      table: [['Method', 'Applies to', 'Signals'], ['RED', 'Request-driven services', 'Rate, Errors, Duration'], ['USE', 'Resources', 'Utilisation, Saturation, Errors'], ['Golden signals', 'Any user-facing system', 'Latency, Traffic, Errors, Saturation']],
      o: { note: { t: 'Dashboards: RED per service · USE per resource' } } },
    { tag: 'PROBLEM', n: 'Cardinality', h: 'Problem: cardinality explosions',
      p: ['Every unique combination of label values is a separate time series. Adding a `user_id` label to a request metric with 10 million users creates 10 million series per metric: memory and cost explode, queries slow down, and the metrics system can fall over. **High-cardinality** dimensions (user ids, request ids, full URLs with ids) belong in logs and traces, not metric labels.', 'Keep labels bounded (service, endpoint template, status class, region), monitor series counts, and drop or aggregate offending labels at the collector.'],
      c: ['warn', 'Series = product of label cardinalities. Never put unbounded ids in metric labels.'],
      o: { m: { s: 'bad', p: '10 M series: OOM' }, note: { t: 'labels: service(50) × endpoint(40) × status(5) × region(4) = 40,000 series · + user_id → ×10 M' } } },
    { tag: 'CONCEPT', n: 'Logs', h: 'Logs: detail, at a price',
      p: ['Logs record individual events with full context. Make them **structured** (JSON with consistent fields: timestamp, level, service, trace_id, user_id, message) so they can be filtered and aggregated. Volume is the cost driver: a service at 10,000 req/s writing 1 KB per request produces 864 GB per day.', 'Control cost with log levels, **sampling** of successful-request logs, retention tiers (hot searchable for 7 days, then cheap object storage), and by emitting metrics instead of logs for things you only count.'],
      c: ['tip', 'Structured logs with trace ids; sample and tier them; count with metrics, not logs.'],
      o: { m: { s: '', p: null }, l: { s: 'hot', p: '864 GB/day' }, note: { t: '{"ts":…,"level":"error","service":"cart","trace_id":"4bf9…","msg":"payment timeout"}' } }, m: ['logs', 'why did this fail?', 'volume'] },
    { tag: 'CONCEPT', n: 'Traces', h: 'Distributed tracing',
      p: ['A **trace** follows one request across services: each unit of work is a **span** with a start time, duration, service, operation and attributes, linked by parent span ids into a tree. **Context propagation** passes the trace id and span id in request headers (W3C `traceparent`) and message metadata, so every service joins the same trace.', 'Traces show where the time went (the 2-second request spent 1.8 s waiting on a database call in service D) and which dependency failed. Because traces are voluminous, they are **sampled**: head-based (decide at the start, e.g. 1%) or tail-based (keep all slow and failed traces, sample the rest).'],
      c: ['key', 'Traces = spans linked by propagated context. Sample, preferably keeping slow and failed requests.'],
      o: { l: { s: '', p: null }, t: { s: 'good', p: 'tail sampling: keep errors + slow' }, note: { t: 'traceparent: 00-4bf92f…-00f067aa0ba902b7-01' } }, m: ['traces', 'where is the time?', 'span volume'] },
    { tag: 'THEORY', n: 'SLOs', h: 'Theory: SLIs, SLOs and error budgets',
      p: ['An **SLI** (service level indicator) measures user experience: the fraction of requests that succeed within 300 ms. An **SLO** (objective) sets a target for it: 99.9% over 28 days. The remaining 0.1% is the **error budget**: about 40 minutes of full outage, or a larger number of partial failures. An **SLA** is a contract with penalties, usually looser than the internal SLO.', 'Error budgets align teams: while budget remains, ship features; when it is exhausted, prioritise reliability work. 100% is the wrong target: users cannot tell 99.999% from 100%, and the cost is enormous.'],
      c: ['key', 'SLI measures, SLO targets, error budget = 1 − SLO. Spend it on change; protect it with reliability work.'],
      table: [['Term', 'Example'], ['SLI', 'Good requests ÷ valid requests'], ['SLO', '99.9% good over 28 days'], ['Error budget', '0.1% ≈ 40 min/28 days'], ['SLA', '99.5% or credits refunded']],
      o: { note: { t: '28 days × 1,440 min × 0.001 ≈ 40 minutes of budget' } } },
    { tag: 'SOLUTION', n: 'Burn rate', h: 'Alert on symptoms and burn rate',
      p: ['Page humans on **symptoms users feel** (SLO violations), not on every cause (CPU at 80% is not an emergency if users are fine). **Burn rate** alerts compare the current error rate with the budget: a burn rate of 1 uses exactly the budget over the window; 14.4 would exhaust a 30-day budget in about 2 days. Google’s recommended multi-window alerts: page if the 1-hour burn rate > 14.4 **and** the 5-minute burn rate > 14.4 (fast, real problems), ticket if the 6-hour burn rate > 6 (slower leaks).', 'Every alert must be actionable, with a runbook. Alert fatigue makes people ignore pages.'],
      c: ['key', 'Page on fast SLO burn (multi-window), ticket on slow burn. Actionable alerts with runbooks.'],
      add: ['al'], o: { al: { s: 'hot', p: '1h burn 16× → page' }, note: { t: 'burn rate = error rate ÷ (1 − SLO) · 14.4 → 2% of monthly budget per hour' } }, f: [['m', 'al', 'warn', 'burn rate']], d: ['+ SLO burn-rate alerts', '+ Runbooks'] },
    { tag: 'CASE', n: 'Debugging', h: 'Case: debugging a latency regression',
      p: ['An SLO burn alert fires: checkout p99 rose from 400 ms to 2 s. Metrics (RED) show it started at 14:05, only in region eu-west, only for the `/checkout` endpoint. Exemplars link a slow histogram bucket to a trace: the trace shows 1.6 s in `inventory.reserve`, waiting on a database lock. Logs for that trace id show “lock wait timeout” after a 14:03 deploy that changed lock ordering. Roll back; latency recovers.', 'Metrics found the **what**, traces the **where**, logs the **why**: correlated by trace id.'],
      c: ['tip', 'Correlate signals: metric → exemplar → trace → logs, all sharing a trace id.'],
      o: { al: { s: '', p: null }, t: { p: '1.6 s in inventory.reserve' }, l: { p: 'lock wait timeout' }, note: { t: 'Metric (when/where) → trace (which span) → logs (why) → rollback' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: observability',
      table: [['Concept', 'Takeaway'], ['Metrics', 'Cheap, aggregated; watch cardinality'], ['Logs', 'Structured, sampled, tiered'], ['Traces', 'Spans + context propagation; tail sampling'], ['RED / USE', 'What to measure'], ['SLO + error budget', 'Targets that balance change and reliability'], ['Burn-rate alerts', 'Page on user-facing symptoms']],
      c: ['key', 'Instrument with metrics, logs and traces linked by ids; alert on SLO burn, not noise.'],
      o: { note: { t: 'Next: deployments.' } } },
  ],
  code: { title: 'PROMQL + YAML · RED QUERIES AND A BURN-RATE ALERT', src: `# Rate, Errors, Duration for one service
sum(rate(http_requests_total{service="checkout"}[5m]))
sum(rate(http_requests_total{service="checkout", status=~"5.."}[5m]))
histogram_quantile(0.99, sum by (le) (rate(http_request_duration_seconds_bucket{service="checkout"}[5m])))

# Multi-window burn-rate alert for a 99.9% SLO (budget 0.001)
- alert: CheckoutErrorBudgetFastBurn
  expr: |
    (sum(rate(http_requests_total{service="checkout",status=~"5.."}[1h])) / sum(rate(http_requests_total{service="checkout"}[1h]))) > (14.4 * 0.001)
    and
    (sum(rate(http_requests_total{service="checkout",status=~"5.."}[5m])) / sum(rate(http_requests_total{service="checkout"}[5m]))) > (14.4 * 0.001)
  labels: { severity: page }
  annotations: { runbook: "https://runbooks.example.com/checkout-errors" }` },
  quiz: [
    ['Which signal is cheapest to retain for months and best for alerting?', ['Logs', 'Metrics', 'Traces', 'Core dumps'], 1, 'Aggregated series.'],
    ['Why should user_id not be a metric label?', ['Privacy only', 'It creates a time series per user, exploding cardinality and cost', 'Prometheus forbids it', 'It is slow to type'], 1, 'Cardinality.'],
    ['An SLO of 99.9% over 28 days gives roughly how much error budget?', ['4 minutes', '40 minutes', '4 hours', '4 days'], 1, '0.1% of 40,320 min.'],
  ],
},

'deployments': {
  min: 16, ref: 'SDI1 ch.1 (multi-DC deploys) · DDIA ch.4 (rolling upgrades, compatibility) · Google SRE book (release engineering)',
  learn: ['Compare recreate, rolling, blue-green and canary deployments', 'Use feature flags to separate deploy from release', 'Automate canary analysis and rollback', 'Handle database schema changes safely (expand/contract)', 'Reduce deployment risk with progressive delivery'],
  met: ['Strategy', 'Blast radius', 'Rollback'],
  nodes: {
    lb: { x: 130, y: 260, l: 'Load balancer', i: 'scale', w: 170, t2: 'lb' },
    v1: { x: 460, y: 140, l: 'v1 fleet', i: 'server', sub: '100%', w: 170, t2: 'service' },
    v2: { x: 460, y: 380, l: 'v2 fleet', i: 'server', sub: '0%', w: 170, t2: 'service' },
    db: { k: 'db', x: 780, y: 260, l: 'Database', i: 'db', sub: 'schema v12', w: 170, t2: 'sql' },
    note: { k: 'text', x: 780, y: 450, w: 380, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Change is risk', h: 'Most outages follow a change',
      p: ['Studies of large services consistently find that a majority of incidents are triggered by changes: code deploys, configuration pushes, schema migrations. You cannot stop changing, so make changes **small, gradual, observable and reversible**.', 'A deployment strategy decides how new versions replace old ones, how many users see a bad version before you notice, and how fast you can undo it.'],
      c: ['key', 'Changes cause most outages: deploy small, gradually, observably and reversibly.'],
      show: ['lb', 'v1', 'db', 'note'], o: { note: { t: 'Blast radius × time to detect × time to roll back = user impact' } }, f: [['lb', 'v1', 'acc2', '100%'], ['v1', 'db', 'acc2', '']], m: ['?', '?', '?'] },
    { tag: 'CONCEPT', n: 'Rolling', h: 'Recreate and rolling deployments',
      p: ['**Recreate**: stop all old instances, start new ones: simple, but downtime. **Rolling**: replace instances a few at a time (e.g. 10% batches), waiting for health checks between batches; no downtime and no extra capacity needed. During the rollout **both versions run at once**, so they must be compatible with each other and with the data (DDIA’s rolling-upgrade compatibility from Module 04).', 'Rollback means rolling forward the old version, which takes as long as the deploy.'],
      c: ['tip', 'Rolling: gradual replacement, no extra capacity; old and new versions coexist and must be compatible.'],
      add: ['v2'], o: { v1: { sub: '60%' }, v2: { sub: '40%', s: 'hot' }, note: { t: 'Batches of 10% with health checks · both versions live mid-rollout' } }, f: [['lb', 'v1', 'acc2', '60%'], ['lb', 'v2', 'acc2', '40%'], ['v2', 'db', 'acc2', '']], m: ['rolling', 'grows per batch', 'redeploy old'] },
    { tag: 'CONCEPT', n: 'Blue-green', h: 'Blue-green deployments',
      p: ['Run two full environments: **blue** (current) and **green** (new). Deploy and test green while blue serves all traffic; then switch the router to green in one step. Rollback is instant: switch back to blue, which is still running. Costs: double capacity during the switch, and the shared database must work with both versions.', 'Switching all users at once means a bug that tests missed affects everyone immediately; canaries reduce that.'],
      c: ['key', 'Blue-green: switch all traffic between two environments; instant rollback, double capacity.'],
      o: { v1: { l: 'Blue (v1)', sub: 'idle, ready for rollback', s: 'dim' }, v2: { l: 'Green (v2)', sub: '100%', s: 'good' }, note: { t: 'Router flip: blue → green · rollback = flip back' } }, f: [['lb', 'v2', 'good', '100%'], ['v2', 'db', 'acc2', '']], m: ['blue-green', '!everyone at once', '+instant'] },
    { tag: 'SOLUTION', n: 'Canary', h: 'Canary releases',
      p: ['Send a small share of traffic (1%, then 5%, 25%, 100%) to the new version, compare its metrics with the baseline (errors, latency, saturation, business metrics like checkout rate), and proceed only if they are equivalent. If the canary is worse, route traffic back and stop. A bug now affects 1% of users for minutes instead of everyone.', '**Automated canary analysis** (e.g. Kayenta, Argo Rollouts, Flagger) runs statistical comparisons between canary and a baseline running the old version with the same traffic share, and promotes or rolls back automatically.'],
      c: ['key', 'Canary: expose a small share, compare against baseline, promote in steps or roll back automatically.'],
      o: { v1: { l: 'v1 fleet', sub: '95%', s: '' }, v2: { l: 'v2 canary', sub: '5%', s: 'hot' }, note: { t: '1% → 5% → 25% → 100% · compare error rate, p99, checkout rate' } }, f: [['lb', 'v1', 'acc2', '95%'], ['lb', 'v2', 'warn', '5%']], d: ['+ Small blast radius', '+ Automated analysis'], m: ['canary', '+1–5%', '+fast'] },
    { tag: 'CONCEPT', n: 'Flags', h: 'Feature flags: deploy is not release',
      p: ['**Feature flags** separate **deploying** code (shipping binaries) from **releasing** features (turning them on for users). Code for a new feature ships dark; the flag enables it for internal users, then 1%, then by segment or region; turning it off is instant, with no deploy. Flags also enable trunk-based development (incomplete features merged behind flags) and A/B experiments.', 'Costs: flag combinations multiply test cases, and stale flags become technical debt: give each flag an owner and an expiry.'],
      c: ['tip', 'Flags make release a runtime decision: gradual, targeted, instantly reversible. Clean them up.'],
      o: { v2: { sub: 'new checkout behind flag (off)' }, note: { t: 'flag new_checkout: staff → 1% → EU 25% → 100% · kill = off' } } },
    { tag: 'PROBLEM', n: 'Schemas', h: 'Problem: schema changes and two versions',
      p: ['Renaming a column in one step breaks every old instance still running mid-deploy, and makes rollback impossible (old code expects the old column). Database changes must be **backward compatible** with the code version before and after, because both run at the same time.', 'Use **expand/contract** (parallel change): 1) **expand**: add the new column (nullable), deploy code that writes both and reads old; 2) **migrate**: backfill in batches, switch reads to new; 3) **contract**: once no code uses the old column, drop it. Each step is independently deployable and reversible.'],
      c: ['warn', 'Never make breaking schema changes in one step. Expand, migrate, contract.'],
      o: { db: { s: 'hot', sub: 'expand: add column email_v2' }, note: { t: '1 add new col · 2 dual-write + backfill · 3 read new · 4 drop old' } }, m: ['expand/contract', 'none', '+each step'] },
    { tag: 'CONCEPT', n: 'Config', h: 'Configuration is code too',
      p: ['Config pushes cause many large outages (a bad regex in a global WAF rule, a wrong flag value, an invalid routing table) because they often bypass the safeguards applied to code and go out everywhere at once. Treat configuration like code: version control, review, validation, automated tests, and **progressive rollout by region or cell** with automatic rollback on health regression.'],
      c: ['warn', 'Global, instant config pushes are dangerous. Validate and roll them out progressively.'],
      o: { db: { s: '', sub: 'schema v13' }, note: { t: 'Config: review → validate → canary region → staged rollout' } } },
    { tag: 'CASE', n: 'Pipeline', h: 'Case: a progressive delivery pipeline',
      p: ['Merge → build once (immutable artifact) → automated tests → deploy to staging → deploy to one canary cell in one region (1% of traffic) with automated analysis for 30 minutes → wave 1 (one region) → wave 2 (half of regions) → wave 3 (all), with bake time between waves and automatic rollback on SLO regression. No deploys during peak events or late on Fridays without an on-call engineer.', 'AWS describes deploying to one availability zone of one region first, then expanding geometrically: blast radius stays small while total rollout time stays reasonable.'],
      c: ['tip', 'Build once, canary first, deploy in waves with bake time, roll back automatically.'],
      o: { v2: { sub: 'wave 2 of 3', s: 'good' }, note: { t: 'canary cell → 1 region → 50% regions → all · bake 30–60 min' } } },
    { tag: 'CASE', n: 'Rollback', h: 'Case: making rollback always possible',
      p: ['Rollback is safe only if: the previous artifact is still available and deployable; schema changes are backward compatible; data written by the new version can be read by the old one (forward compatibility of formats, Module 04); and migrations or one-way side effects (sent emails, external API calls) are not tied to the release. When rollback is impossible, you need roll-forward fixes, which are slower and riskier.'],
      c: ['tip', 'Design every release to be roll-back-able: compatible data, preserved artifacts, flags for behaviour.'],
      o: { v1: { s: 'good', sub: 'kept for rollback' }, note: { t: 'Old code must read data written by new code' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: deployments',
      table: [['Strategy', 'Pros', 'Cons'], ['Rolling', 'No extra capacity', 'Slow rollback; mixed versions'], ['Blue-green', 'Instant switch and rollback', 'Double capacity; all-at-once'], ['Canary', 'Small blast radius, data-driven', 'Needs good metrics/automation'], ['Feature flags', 'Release ≠ deploy', 'Flag debt, combinations'], ['Expand/contract', 'Safe schema changes', 'More steps']],
      c: ['key', 'Ship small changes progressively with automated checks and a guaranteed way back.'],
      o: { note: { t: 'Next: monolith vs microservices.' } } },
  ],
  code: { title: 'YAML · ARGO ROLLOUTS CANARY WITH AUTOMATED ANALYSIS', src: `apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata: { name: checkout }
spec:
  replicas: 20
  strategy:
    canary:
      steps:
        - setWeight: 1
        - analysis: { templates: [{ templateName: error-rate-and-latency }] }
        - setWeight: 5
        - pause: { duration: 15m }
        - analysis: { templates: [{ templateName: error-rate-and-latency }] }
        - setWeight: 25
        - pause: { duration: 30m }
        - setWeight: 100
---
apiVersion: argoproj.io/v1alpha1
kind: AnalysisTemplate
metadata: { name: error-rate-and-latency }
spec:
  metrics:
    - name: error-rate
      successCondition: result[0] < 0.01            # abort and roll back if ≥ 1% errors
      provider: { prometheus: { query: "sum(rate(http_requests_total{app='checkout',version='canary',status=~'5..'}[5m])) / sum(rate(http_requests_total{app='checkout',version='canary'}[5m]))" } }` },
  quiz: [
    ['What is the main advantage of blue-green deployment?', ['No extra capacity', 'Instant switch and instant rollback', 'Small blast radius', 'No database changes'], 1, 'Router flip.'],
    ['What does a canary release limit?', ['Build time', 'How many users a bad version affects before detection', 'Disk usage', 'Code size'], 1, 'Blast radius.'],
    ['Which is the safe way to rename a database column?', ['ALTER TABLE RENAME in the deploy', 'Expand (add new), migrate (dual-write, backfill), contract (drop old)', 'Stop all servers', 'Never rename'], 1, 'Parallel change.'],
  ],
},

'microservices': {
  min: 17, ref: 'SDI1 ch.1 (stateless tiers) · DDIA ch.1, 4 (dataflow through services) · Newman “Building Microservices”',
  learn: ['Compare monoliths, modular monoliths and microservices', 'Draw service boundaries around business capabilities and data ownership', 'Avoid the distributed monolith', 'Use service discovery, API gateways and service meshes', 'Judge when microservices pay off'],
  met: ['Architecture', 'Deploy independence', 'Operational cost'],
  nodes: {
    mono: { x: 200, y: 260, l: 'Monolith', i: 'layers', sub: 'one deployable', w: 190 },
    db0: { k: 'db', x: 200, y: 430, l: 'Shared DB', i: 'db', w: 160, t2: 'sql' },
    gw: { x: 520, y: 260, l: 'API gateway', i: 'route', w: 160, t2: 'gateway' },
    s1: { x: 800, y: 110, l: 'Orders', i: 'server', w: 150 },
    s2: { x: 800, y: 260, l: 'Payments', i: 'dollar', w: 150 },
    s3: { x: 800, y: 410, l: 'Catalogue', i: 'grid', w: 150 },
    note: { k: 'text', x: 520, y: 450, w: 360, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Monolith', h: 'Start with the monolith',
      p: ['A **monolith** is one deployable application with one codebase and usually one database. It is simple to develop, test, deploy and debug: function calls instead of network calls, transactions across all data, one thing to monitor. Most successful products began as monoliths, and many large companies still run them (Shopify’s modular monolith, Stack Overflow).', 'Problems appear with scale of **organisation** more than scale of traffic: hundreds of engineers in one codebase, slow builds, deploy queues, one team’s bug taking down everything, and inability to scale or choose technology per component.'],
      c: ['key', 'Monoliths are simple and fast to evolve; their limits are mostly organisational.'],
      show: ['mono', 'db0', 'note'], o: { note: { t: 'One build · one deploy · in-process calls · one DB transaction' } }, f: [['mono', 'db0', 'acc2', '']], m: ['monolith', 'none', 'low'] },
    { tag: 'CONCEPT', n: 'Microservices', h: 'Microservices',
      p: ['**Microservices** split the system into independently deployable services, each owning a business capability (orders, payments, catalogue) and **its own data**, communicating over the network (REST/gRPC, events). Benefits: teams deploy independently, services scale independently, failures can be isolated, technology can vary per service.', 'Costs: every call is a remote call (latency, partial failure, Module 09), no transactions across services (sagas, Module 13 next lessons), distributed debugging (tracing), data duplication and eventual consistency, and a large platform investment (CI/CD per service, service discovery, observability).'],
      c: ['key', 'Microservices trade in-process simplicity for team and deploy independence; the costs are real.'],
      add: ['gw', 's1', 's2', 's3'], hide: ['mono', 'db0'], o: { note: { t: 'Each service: own codebase, own deploy, own database' } }, f: [['gw', 's1', 'acc2', ''], ['gw', 's2', 'acc2', ''], ['gw', 's3', 'acc2', ''], ['s1', 's2', 'acc2', 'gRPC']], m: ['microservices', '+per service', '!high'] },
    { tag: 'CONCEPT', n: 'Boundaries', h: 'Drawing service boundaries',
      p: ['Good boundaries follow **business capabilities** and **bounded contexts** (domain-driven design): each service owns a coherent model and the data for it, and changes to one capability rarely require changes to others. Signs of good boundaries: high cohesion inside, few and stable interfaces between, and a team that can own it end to end (Conway’s law: system structure mirrors communication structure).', 'Bad boundaries split by technical layer (a “database service”, a “validation service”) or too finely (nano-services), creating chatty calls and coupled releases.'],
      c: ['key', 'Split by business capability and data ownership, sized for one team, not by technical layer.'],
      o: { s1: { sub: 'owns orders data' }, s2: { sub: 'owns payments ledger' }, s3: { sub: 'owns products' }, note: { t: 'Bounded contexts · Conway’s law · team ownership' } } },
    { tag: 'PROBLEM', n: 'Distributed monolith', h: 'Problem: the distributed monolith',
      p: ['Splitting code into services while keeping a **shared database**, synchronous call chains for every request, and coordinated releases gives you the costs of microservices with none of the benefits: a **distributed monolith**. A schema change in the shared database breaks three services; a request synchronously calls six services in a chain, so its availability is the product of theirs; teams must release together.', 'Rules: each service owns its data (others access it only through its API or events), prefer asynchronous events for cross-service propagation, and keep interfaces backward compatible so services deploy independently.'],
      c: ['warn', 'Shared databases and synchronous chains create a distributed monolith: worse than either option.'],
      add: ['db0'], o: { db0: { s: 'bad', l: 'Shared DB', sub: 'everyone writes here' }, note: { t: '6 services × 99.9% in a chain → 99.4% · one schema change breaks three teams' } }, f: [['s1', 'db0', 'bad', ''], ['s2', 'db0', 'bad', ''], ['s3', 'db0', 'bad', '']], m: ['distributed monolith', '!coupled', '!high'] },
    { tag: 'CONCEPT', n: 'Discovery', h: 'Service discovery and communication',
      p: ['Instances come and go (autoscaling, deploys), so services find each other via **service discovery**: a registry (Consul, etcd, Eureka, Kubernetes Services/DNS) maps service names to healthy instances. **Client-side** discovery lets the client pick an instance and load-balance; **server-side** discovery goes through a load balancer or proxy.', 'A **service mesh** (Istio, Linkerd) puts a sidecar proxy next to each instance to handle discovery, load balancing, mTLS, retries, timeouts and telemetry uniformly; an **API gateway** handles external traffic.'],
      c: ['tip', 'Registry + health checks for discovery; mesh sidecars for uniform networking; gateway at the edge.'],
      hide: ['db0'], o: { note: { t: 'orders.svc.cluster.local → healthy pods · sidecars do mTLS, retries, metrics' } } },
    { tag: 'THEORY', n: 'Data', h: 'Theory: data in a microservice world',
      p: ['When each service owns its data, queries that span services become harder: no joins across databases. Options: **API composition** (a service or BFF calls several services and combines results), **CQRS read models** built from events (Module 11: a search or reporting service subscribes to events from many services), and **data duplication** of the few fields a service needs (the orders service stores the product name at purchase time).', 'Consistency across services is eventual and maintained by events and sagas, which is the unbundled-database idea from DDIA applied to organisations.'],
      c: ['key', 'Cross-service queries via composition, event-built read models and deliberate duplication.'],
      o: { s1: { sub: 'stores product name snapshot' }, note: { t: 'Reporting service ← events from orders, payments, catalogue' } } },
    { tag: 'TRADE-OFF', n: 'When', h: 'When are microservices worth it?',
      p: ['They pay off when many teams need to work and deploy independently, when components have very different scaling or reliability needs, and when the organisation can invest in platform tooling. They rarely pay off for small teams, early products whose domain boundaries are still unclear, or systems without strong CI/CD and observability.', 'A **modular monolith** (one deployable, strict internal module boundaries and owned data per module) captures much of the design benefit and keeps the option to extract services later, when the boundaries are proven.'],
      c: ['key', 'Microservices are an organisational scaling tool. Start modular; extract services when boundaries and pain are clear.'],
      table: [['Factor', 'Monolith / modular', 'Microservices'], ['Team size', '1–5 teams', 'Many teams'], ['Domain clarity', 'Evolving', 'Stable boundaries'], ['Ops maturity', 'Basic', 'Strong CI/CD, observability'], ['Latency/failure handling', 'Simple', 'Complex'], ['Independent scaling', 'Limited', 'Per service']],
      o: { note: { t: 'Modular monolith first · extract along proven seams (strangler fig)' } } },
    { tag: 'CASE', n: 'Strangler', h: 'Case: migrating with the strangler fig',
      p: ['Migrating a monolith gradually: put a routing layer (gateway) in front; build a new service for one capability (e.g. notifications); route that capability’s traffic to the new service while everything else still goes to the monolith; move its data ownership (CDC from the monolith’s tables during transition); repeat. The monolith shrinks over time, and each step is reversible.', 'Pick first the capabilities that change often, have clear boundaries, or need independent scaling.'],
      c: ['tip', 'Strangler fig: route one capability at a time to new services until the monolith withers.'],
      add: ['mono'], o: { mono: { sub: 'shrinking', s: 'hot' }, note: { t: 'gateway routes /notifications → new service, rest → monolith' } }, f: [['gw', 'mono', 'acc2', 'most routes'], ['gw', 's3', 'good', 'migrated']] },
    { tag: 'CASE', n: 'Interview', h: 'Case: microservices in design interviews',
      p: ['In interviews, split your design into services along clear responsibilities (upload service, transcoding workers, metadata service, feed service) and explain **why** each split exists (independent scaling, different storage, different SLOs). Mention how they communicate (sync API vs async queue), who owns which data, and how you handle cross-service consistency. Avoid drawing dozens of services without justification.'],
      c: ['tip', 'Justify each service by scaling, storage or ownership differences; state data ownership and communication.'],
      hide: ['mono'], o: { note: { t: 'Upload (sync) → queue → transcoders (async) → metadata service owns video rows' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: monolith vs microservices',
      table: [['Concept', 'Takeaway'], ['Monolith', 'Simple; organisational limits'], ['Microservices', 'Independent deploy/scale; distributed costs'], ['Boundaries', 'Business capabilities, owned data'], ['Distributed monolith', 'Shared DB + sync chains: avoid'], ['Discovery & mesh', 'Registry, sidecars, gateway'], ['Migration', 'Modular first; strangler fig']],
      c: ['key', 'Choose architecture by team structure and domain clarity, not fashion.'],
      o: { note: { t: 'Next: sagas and the outbox pattern.' } } },
  ],
  code: { title: 'YAML · KUBERNETES SERVICE DISCOVERY + ISTIO TRAFFIC POLICY', src: `apiVersion: v1
kind: Service
metadata: { name: payments }
spec:
  selector: { app: payments }          # DNS: payments.default.svc.cluster.local → healthy pods
  ports: [{ port: 80, targetPort: 8080 }]
---
apiVersion: networking.istio.io/v1beta1
kind: DestinationRule
metadata: { name: payments }
spec:
  host: payments
  trafficPolicy:
    connectionPool: { http: { http2MaxRequests: 200, maxRequestsPerConnection: 50 } }   # bulkhead
    outlierDetection: { consecutive5xxErrors: 5, interval: 10s, baseEjectionTime: 30s }
    tls: { mode: ISTIO_MUTUAL }                                                       # mTLS between services` },
  quiz: [
    ['What is a distributed monolith?', ['A large monolith', 'Services that share a database and must be released together, with sync call chains', 'A monolith on several servers', 'A mesh'], 1, 'Worst of both.'],
    ['Good service boundaries follow…', ['Technical layers', 'Business capabilities and data ownership', 'Programming languages', 'Database tables one-to-one'], 1, 'Bounded contexts.'],
    ['The strangler fig pattern…', ['Rewrites everything at once', 'Gradually routes capabilities from a monolith to new services', 'Shares databases', 'Merges services'], 1, 'Incremental migration.'],
  ],
},

'sagas-outbox': {
  min: 17, ref: 'DDIA ch.9 & 12 (alternatives to distributed transactions) · SDI2 ch.11 (payment system) · Garcia-Molina & Salem “Sagas” (1987)',
  learn: ['Explain why multi-service workflows avoid 2PC', 'Design sagas with compensating transactions', 'Compare orchestration and choreography', 'Publish events reliably with the transactional outbox', 'Handle isolation anomalies with semantic locks and pivot steps'],
  met: ['Pattern', 'Atomicity', 'Isolation'],
  nodes: {
    o: { x: 140, y: 260, l: 'Order service', i: 'server', sub: 'saga orchestrator', w: 190 },
    inv: { x: 480, y: 110, l: 'Inventory', i: 'layers', w: 160 },
    pay: { x: 480, y: 260, l: 'Payments', i: 'dollar', w: 160, t2: 'extapi' },
    ship: { x: 480, y: 410, l: 'Shipping', i: 'route', w: 160 },
    ob: { k: 'db', x: 820, y: 180, l: 'Orders DB + outbox', i: 'db', w: 200, t2: 'sql' },
    bus: { x: 820, y: 380, l: 'Event bus', i: 'layers', w: 160, t2: 'stream' },
    note: { k: 'text', x: 820, y: 480, w: 340, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'The problem', h: 'A business transaction across services',
      p: ['Placing an order must reserve stock (Inventory), charge the card (Payments) and create a shipment (Shipping), each service owning its own database. Two-phase commit across them would couple their availability and hold locks across network calls (Module 09), and the payment provider does not take part in your transactions anyway.', 'The alternative is a **saga**: a sequence of **local transactions**, each in one service, where each step publishes an event or reply that triggers the next. If a step fails, previously completed steps are undone by **compensating transactions**.'],
      c: ['key', 'Saga = sequence of local transactions + compensations, instead of one distributed transaction.'],
      show: ['o', 'inv', 'pay', 'ship', 'note'], o: { note: { t: 'reserve stock → charge card → create shipment · failure → compensate backwards' } }, m: ['?', '?', '?'] },
    { tag: 'CONCEPT', n: 'Compensation', h: 'Compensating transactions',
      p: ['Each step that can be followed by a failure needs a **compensating action** that semantically undoes it: release the reserved stock, refund the payment, cancel the shipment. Compensation is not a rollback: the original effect happened and may have been observed (an email sent, a hold shown on the card); it is a new action that restores business consistency.', 'If payment fails after stock was reserved: run “release stock”, mark the order failed. Compensations must be **idempotent** and **retryable**, because they too can fail and be retried.'],
      c: ['key', 'Compensations are new, idempotent actions that semantically undo earlier steps.'],
      o: { inv: { s: 'good', p: 'reserved ✓' }, pay: { s: 'bad', p: 'card declined ✗' }, note: { t: 'payment failed → compensate: release stock → order FAILED' } }, f: [['o', 'inv', 'good', 'reserve'], ['o', 'pay', 'bad', 'charge'], ['o', 'inv', 'warn', 'release (compensate)']], m: ['saga', 'eventual (compensated)', '!none'] },
    { tag: 'CONCEPT', n: 'Orchestration', h: 'Orchestration',
      p: ['An **orchestrator** (here the order service, or a workflow engine like Temporal, AWS Step Functions, Camunda) explicitly drives the saga: it sends commands to each participant, waits for replies, keeps the saga state (step reached, compensations needed) durably, handles timeouts, and triggers compensations. The flow is visible in one place, easy to reason about and monitor.', 'Risk: the orchestrator accumulates too much business logic; keep it to coordination.'],
      c: ['tip', 'Orchestration: central coordinator with explicit, durable workflow state. Clear and observable.'],
      o: { inv: { s: '', p: null }, pay: { s: '', p: null }, o: { s: 'good', sub: 'state: PAYMENT_PENDING' }, note: { t: 'Temporal / Step Functions: durable state, retries, timeouts, compensations' } }, f: [['o', 'inv', 'acc2', '1 reserve'], ['o', 'pay', 'acc2', '2 charge'], ['o', 'ship', 'acc2', '3 ship']], m: ['orchestrated saga', 'compensated', 'none'] },
    { tag: 'CONCEPT', n: 'Choreography', h: 'Choreography',
      p: ['In **choreography** there is no central coordinator: each service reacts to events and emits its own. Order service emits `OrderCreated`; Inventory reserves and emits `StockReserved`; Payments charges and emits `PaymentCompleted` or `PaymentFailed`; Inventory listens for `PaymentFailed` and releases stock.', 'It is loosely coupled and simple for short flows, but the overall process is implicit, spread across services, harder to understand, change and debug; cyclic event dependencies can appear. Orchestration is usually preferred for complex, business-critical flows.'],
      c: ['tip', 'Choreography: services react to events; loosely coupled but the flow is implicit.'],
      add: ['bus'], o: { o: { s: '', sub: 'emits OrderCreated' }, note: { t: 'OrderCreated → StockReserved → PaymentCompleted → ShipmentCreated' } }, f: [['o', 'bus', 'acc2', 'OrderCreated'], ['bus', 'inv', 'acc2', ''], ['inv', 'bus', 'acc2', 'StockReserved'], ['bus', 'pay', 'acc2', '']], m: ['choreographed saga', 'compensated', 'none'] },
    { tag: 'PROBLEM', n: 'Dual write', h: 'Problem: update the DB and publish an event',
      p: ['The order service must insert the order **and** publish `OrderCreated`. If it commits the database transaction and then crashes before publishing, the saga never starts; if it publishes first and the transaction fails, downstream services act on an order that does not exist. Publishing to a broker inside the database transaction is not possible (no shared transaction).'],
      c: ['warn', 'Committing state and publishing an event are two writes; either order can leave them inconsistent.'],
      add: ['ob'], o: { ob: { s: 'good', p: 'order committed' }, bus: { s: 'bad', p: 'event never published' }, note: { t: 'commit ✓ → crash → publish ✗ → saga stuck' } }, f: [['o', 'ob', 'good', 'commit'], ['o', 'bus', 'bad', 'lost']] },
    { tag: 'SOLUTION', n: 'Outbox', h: 'The transactional outbox',
      p: ['Write the event into an **outbox table in the same local transaction** as the state change: `INSERT INTO orders …; INSERT INTO outbox (id, type, payload) …; COMMIT`. Either both happen or neither. A separate **relay** publishes outbox rows to the broker and marks them sent, either by polling the table or, better, by **CDC** on the outbox table (Debezium outbox router).', 'The relay may publish an event twice (crash after publishing, before marking), so delivery is at-least-once: consumers deduplicate by event id (Module 10).'],
      c: ['key', 'Outbox: event row committed atomically with state; a relay (polling or CDC) publishes it; consumers dedup.'],
      o: { ob: { s: 'good', p: 'orders + outbox in one txn' }, bus: { s: 'good', p: 'relayed via CDC' }, note: { t: 'BEGIN; INSERT order; INSERT outbox; COMMIT → Debezium → Kafka' } }, f: [['o', 'ob', 'good', 'one txn'], ['ob', 'bus', 'good', 'CDC relay'], ['bus', 'inv', 'acc2', '']], d: ['+ Atomic state + event', '+ At-least-once relay'], m: ['saga + outbox', '+reliable', 'none'] },
    { tag: 'THEORY', n: 'Isolation', h: 'Theory: sagas lack isolation',
      p: ['Sagas are ACD without the I: other transactions can see intermediate states (stock reserved for an order whose payment later fails), leading to anomalies like lost updates or dirty reads across services. Countermeasures: **semantic locks** (mark records as pending, e.g. order status `PENDING`, so others treat them carefully), **commutative updates** (increments that can be applied in any order), **reread values** before acting, and ordering steps so that risky steps come late.', 'Structure: **compensatable** steps first, then the **pivot** step (the go/no-go point, e.g. charging the card), then **retryable** steps that must eventually succeed (create shipment, send email) and never need compensation.'],
      c: ['key', 'Sagas expose intermediate states: use semantic locks; order steps as compensatable → pivot → retryable.'],
      table: [['Step type', 'Example', 'On failure'], ['Compensatable', 'Reserve stock', 'Release stock'], ['Pivot', 'Charge card', 'Decides commit/abort of saga'], ['Retryable', 'Create shipment, email', 'Retry until success']],
      o: { o: { sub: 'order status PENDING (semantic lock)' }, note: { t: 'compensatable → pivot → retryable' } } },
    { tag: 'CASE', n: 'Durable execution', h: 'Case: durable workflow engines',
      p: ['Writing saga state machines by hand is error-prone (timeouts, retries, persistence, versioning). **Durable execution** engines such as Temporal or AWS Step Functions let you write the workflow as ordinary code; the engine persists each step’s result in an event history and replays it after crashes, so the workflow resumes exactly where it left off. Activities (calls to services) get retries and timeouts; compensations are code in `catch` blocks.', 'Under the hood this is event sourcing for workflow state.'],
      c: ['tip', 'Durable execution engines turn sagas into resumable code with persisted history.'],
      o: { o: { l: 'Workflow (Temporal)', sub: 'history persisted' }, note: { t: 'try: reserve; charge; ship · except: refund; release' } } },
    { tag: 'CASE', n: 'Payments', h: 'Case: Xu’s payment flow as a saga',
      p: ['Xu’s payment system (Vol. 2): the payment service records a payment order (with idempotency key) and, in the same transaction, an outbox event; it calls the payment service provider; on success it updates the wallet and **double-entry ledger** in local transactions; events propagate to downstream services; failures trigger retries (with exponential backoff), and unrecoverable ones go to a dead-letter queue for manual handling; daily **reconciliation** with the PSP’s settlement file catches inconsistencies.', 'Module 17 designs it fully.'],
      c: ['tip', 'Money flows = idempotent steps + outbox + ledger + reconciliation: a saga with audit.'],
      o: { note: { t: 'payment order + outbox → PSP (idempotent) → ledger → events → reconciliation' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: sagas and the outbox',
      table: [['Concept', 'Takeaway'], ['Saga', 'Local transactions + compensations'], ['Orchestration', 'Central, explicit, durable state'], ['Choreography', 'Event-driven, implicit flow'], ['Outbox', 'State + event in one local txn; relay via CDC'], ['Isolation', 'Semantic locks; compensatable → pivot → retryable'], ['Engines', 'Temporal, Step Functions']],
      c: ['key', 'Coordinate services with sagas, publish reliably with outboxes, and design for missing isolation.'],
      o: { note: { t: 'Next: multi-region architecture.' } } },
  ],
  code: { title: 'SQL + PYTHON · OUTBOX WRITE AND AN ORCHESTRATED SAGA', src: `-- Same local transaction: state change + event
BEGIN;
INSERT INTO orders (id, user_id, status, total) VALUES ($1, $2, 'PENDING', $3);
INSERT INTO outbox (id, aggregate_id, type, payload) VALUES (gen_random_uuid(), $1, 'OrderCreated', $4);
COMMIT;   -- Debezium outbox router publishes outbox rows to Kafka; consumers dedup by outbox id

# Orchestrated saga (Temporal-style pseudocode)
@workflow
def place_order(order):
    reserved = charged = False
    try:
        activity(inventory.reserve, order.id, order.items, retry=3)        ; reserved = True   # compensatable
        activity(payments.charge, order.id, order.total, idempotency_key=order.id); charged = True  # pivot
        activity(shipping.create, order.id, retry=forever)                                       # retryable
        activity(orders.mark, order.id, "CONFIRMED")
    except PaymentDeclined:
        if reserved: activity(inventory.release, order.id, retry=forever)                       # compensation
        activity(orders.mark, order.id, "FAILED")` },
  quiz: [
    ['What is a compensating transaction?', ['A database rollback', 'A new action that semantically undoes a completed saga step', 'A retry', 'A lock'], 1, 'Semantic undo.'],
    ['What problem does the transactional outbox solve?', ['Slow queries', 'Atomically updating state and publishing an event', 'Schema migration', 'Load balancing'], 1, 'Dual write.'],
    ['Which ACID property do sagas lack?', ['Atomicity (eventually achieved)', 'Isolation', 'Durability', 'Consistency always'], 1, 'Intermediate states visible.'],
  ],
},

'multi-region': {
  min: 18, ref: 'SDI1 ch.1 (multiple data centers, geoDNS) · DDIA ch.5 (multi-leader, multi-datacenter) · DDIA ch.9 (CAP)',
  learn: ['Explain why systems go multi-region: latency, availability, data residency', 'Route users with GeoDNS and anycast', 'Choose between active-passive and active-active data strategies', 'Partition data by home region and handle cross-region users', 'Plan regional evacuation and capacity'],
  met: ['Strategy', 'Write latency', 'Regional failure'],
  nodes: {
    us: { k: 'user', x: 110, y: 130, n: 2, l: 'US users' },
    eu: { k: 'user', x: 110, y: 390, n: 2, l: 'EU users' },
    dns: { x: 340, y: 260, l: 'GeoDNS / anycast', i: 'globe', w: 170, t2: 'dns' },
    rus: { x: 620, y: 130, l: 'us-east', i: 'server', sub: 'app + DB', w: 170 },
    reu: { x: 620, y: 390, l: 'eu-west', i: 'server', sub: 'app + DB', w: 170 },
    glob: { k: 'db', x: 900, y: 260, l: 'Global data', i: 'db', sub: 'replicated', w: 170, t2: 'nosql' },
    note: { k: 'text', x: 340, y: 470, w: 420, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Why', h: 'Why run in multiple regions?',
      p: ['Three reasons. **Latency**: light in fibre needs ~70–80 ms for a US–Europe round trip; serving users from a nearby region cuts every request’s latency. **Availability**: survive the loss of a whole region (rare but real: power, network, control-plane failures). **Data residency**: laws (GDPR, data localisation rules) may require some data to stay in a jurisdiction.', 'Multi-region is among the most expensive architectural decisions: data replication across high-latency links, conflict handling, doubled infrastructure, complex testing. Be clear which of the three reasons applies.'],
      c: ['key', 'Go multi-region for latency, regional availability or data residency, knowing the cost.'],
      show: ['us', 'eu', 'rus', 'note'], o: { note: { t: 'EU user → us-east: ~80 ms RTT per round trip · 5 round trips = 400 ms' } }, f: [['us', 'rus', 'acc2', ''], ['eu', 'rus', 'bad', '80 ms RTT']], m: ['single region', 'local', '!total outage'] },
    { tag: 'CONCEPT', n: 'Routing', h: 'Routing users to regions',
      p: ['**GeoDNS** answers DNS queries with the IP of the nearest healthy region (based on the resolver’s location); failover changes the answer, limited by DNS TTLs and caching. **Anycast** advertises the same IP from many locations; the internet routes each user to the nearest one (used by CDNs and global load balancers like Google Cloud LB and Cloudflare); failover is fast via routing changes.', 'Users can also be pinned to a **home region** by account (stored in a global directory), regardless of where they connect from.'],
      c: ['tip', 'GeoDNS or anycast for nearest-region routing; home-region pinning for data ownership.'],
      add: ['dns', 'reu'], o: { note: { t: 'GeoDNS TTL 60 s · anycast: same IP, nearest PoP' } }, f: [['us', 'dns', 'acc2', ''], ['eu', 'dns', 'acc2', ''], ['dns', 'rus', 'good', 'US → us-east'], ['dns', 'reu', 'good', 'EU → eu-west']], m: ['routed', '—', '—'] },
    { tag: 'CONCEPT', n: 'Read local', h: 'Read local, write to a primary',
      p: ['The simplest multi-region data setup: one **primary region** for writes; other regions hold **asynchronous read replicas** and serve reads locally. Reads are fast everywhere; writes from far away pay the cross-region round trip; replicas may be stale (read-your-writes needs routing or tokens, Module 06). On primary failure, promote a replica (with RPO = replication lag).', 'Good fit for read-heavy workloads (content, catalogues).'],
      c: ['key', 'Single write region + local read replicas: fast reads, slow remote writes, simple consistency.'],
      o: { rus: { sub: 'PRIMARY (writes)' }, reu: { sub: 'read replica (lag 200 ms)' }, note: { t: 'EU read: 5 ms · EU write: +80 ms to us-east' } }, f: [['eu', 'reu', 'good', 'reads'], ['reu', 'rus', 'warn', 'writes 80 ms']], m: ['primary + replicas', 'remote: +RTT', 'promote replica'] },
    { tag: 'CONCEPT', n: 'Partition by home', h: 'Partition data by home region',
      p: ['Assign each user (or tenant) a **home region** where their data lives and is written; requests are routed there. EU users’ data stays in the EU (helping residency), each region is the single leader for its users, so there are no write conflicts and writes are local for most users. **Global data** (product catalogue, configuration, usernames) is replicated everywhere, often with a single writer.', 'Hard parts: users who travel (route to home region, accept latency), interactions between users in different regions (messages, shared documents), and moving a user’s home.'],
      c: ['key', 'Home-region partitioning: single leader per user, local writes, residency; cross-region interactions need design.'],
      add: ['glob'], o: { rus: { sub: 'leader for US users' }, reu: { sub: 'leader for EU users' }, glob: { p: 'catalogue, usernames' }, note: { t: 'user.home = eu-west → all writes in eu-west' } }, f: [['eu', 'reu', 'good', 'local writes'], ['us', 'rus', 'good', 'local writes'], ['glob', 'rus', 'dim', ''], ['glob', 'reu', 'dim', '']], m: ['home region', '+local', 'that region’s users'] },
    { tag: 'CONCEPT', n: 'Active-active writes', h: 'Active-active writes everywhere',
      p: ['If any region must accept writes for any data, you need **multi-leader replication** with conflict resolution (Module 06: LWW, CRDTs, application merges), or a globally **consensus-replicated** database (Spanner, CockroachDB, YugabyteDB, DynamoDB global tables with LWW). Consensus across regions gives strong consistency but each write pays a cross-region quorum round trip (tens of ms or more).', 'Choose per data type: CRDT-friendly data (counters, sets, documents with merge rules) can be multi-leader; money and uniqueness need consensus or a single home.'],
      c: ['warn', 'Write-anywhere needs conflict resolution (fast, eventually consistent) or global consensus (consistent, slow).'],
      o: { glob: { s: 'hot', l: 'Global DB', sub: 'multi-leader or consensus' }, note: { t: 'Spanner/CockroachDB: commit ≈ RTT to quorum · DynamoDB global tables: LWW' } }, f: [['rus', 'glob', 'acc2', 'write'], ['reu', 'glob', 'acc2', 'write']], m: ['active-active', 'local (LWW) or +quorum RTT', 'others continue'] },
    { tag: 'PROBLEM', n: 'Region loss', h: 'Problem: evacuating a region',
      p: ['eu-west fails. Routing shifts EU users to us-east. Can us-east serve them? Only if (1) it has **capacity** for the extra load (each region needs headroom, or fast scale-up that does not depend on the failed region), (2) it has their **data** (replicated asynchronously: last seconds of writes may be lost or arrive later; residency rules may forbid it), and (3) dependencies (auth, config, secrets) are not homed in the failed region.', 'Practise **regional evacuation** drills; many companies do it regularly to prove it works.'],
      c: ['warn', 'Failover needs capacity, replicated data and no hidden dependencies on the failed region. Drill it.'],
      o: { reu: { s: 'bad', badge: 'REGION DOWN' }, rus: { s: 'hot', sub: 'absorbing EU traffic (+80%)' }, note: { t: 'Need headroom · async data lag = RPO · residency constraints' } }, f: [['eu', 'dns', 'acc2', ''], ['dns', 'rus', 'warn', 'EU → us-east']] },
    { tag: 'THEORY', n: 'Latency budget', h: 'Theory: latency budgets across regions',
      p: ['A cross-region round trip costs ~60–150 ms; inside a region ~1 ms. A request that makes 5 sequential cross-region calls adds 400+ ms. Design so the **request path stays in one region**: co-locate services and their data per region, use asynchronous replication between regions, and avoid synchronous cross-region calls except for rare operations that need global agreement (unique usernames, payments against a global ledger).', 'Also budget for TLS handshakes (terminate TLS at the edge close to users) and CDN for static content.'],
      c: ['key', 'Keep each request’s synchronous path inside one region; cross regions asynchronously.'],
      table: [['Path', 'RTT'], ['Same AZ', '< 1 ms'], ['Cross-AZ', '1–2 ms'], ['US East–West', '60–70 ms'], ['US–Europe', '70–90 ms'], ['US–Asia', '150–200 ms']],
      o: { reu: { s: '', badge: null, sub: 'app + DB' }, rus: { s: '', sub: 'app + DB' }, note: { t: '5 sequential cross-region calls × 80 ms = 400 ms' } } },
    { tag: 'CASE', n: 'Residency', h: 'Case: data residency',
      p: ['A SaaS company sells to EU customers who require their data to stay in the EU. Design: tenant’s home region chosen at signup (EU tenants in eu-west and eu-central, with failover between the two EU regions only); personal data never replicated outside the EU; global services (billing, auth directory) store only non-personal metadata or pseudonymous ids; logs and backups also stay in-region; support engineers access EU data through audited, region-local tooling.', 'Residency affects everything that copies data: replicas, caches, logs, analytics pipelines, backups.'],
      c: ['tip', 'Residency means every copy (replicas, logs, backups, analytics) respects the boundary.'],
      o: { glob: { s: '', l: 'Global directory', sub: 'tenant → home region only' }, note: { t: 'EU tenants: eu-west ⇄ eu-central only · no PII in global services' } } },
    { tag: 'CASE', n: 'Interview', h: 'Case: multi-region in interviews',
      p: ['Xu’s scaling chapter ends with multiple data centres: GeoDNS routing, data replicated across data centres, and the challenges of traffic redirection, data synchronisation and testing/deployment across DCs. In an interview, state the reason (latency? availability? residency?), choose the data strategy (single writer + replicas, home region, or global consensus), and quantify the latency and RPO trade-offs.'],
      c: ['tip', 'State why, pick the data strategy, and quantify latency, RPO and cost.'],
      o: { note: { t: 'Why · data strategy · routing · failover · residency · cost' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: multi-region',
      table: [['Strategy', 'Writes', 'Consistency', 'Region loss'], ['Primary + read replicas', 'One region', 'Strong at primary, stale replicas', 'Promote (RPO = lag)'], ['Home region per user', 'Local for most', 'Strong per user', 'Users of that region affected'], ['Multi-leader', 'Anywhere', 'Eventual + conflicts', 'Others continue'], ['Global consensus', 'Anywhere (+RTT)', 'Strong', 'Majority continues']],
      c: ['key', 'Multi-region is a data problem first: choose who writes where, and keep request paths local.'],
      o: { note: { t: 'Next: security at scale.' } } },
  ],
  code: { title: 'SQL + YAML · HOME-REGION ROUTING AND A REGIONAL TABLE', src: `-- CockroachDB: rows pinned to the user's home region (data residency + local writes)
ALTER DATABASE app SET PRIMARY REGION "us-east1";
ALTER DATABASE app ADD REGION "europe-west1";
ALTER TABLE users SET LOCALITY REGIONAL BY ROW;          -- each row lives in its crdb_region
INSERT INTO users (id, email, crdb_region) VALUES (gen_random_uuid(), 'ada@example.eu', 'europe-west1');

-- Global, rarely written reference data readable locally everywhere
ALTER TABLE currencies SET LOCALITY GLOBAL;

# Edge routing: send each request to the user's home region (looked up in a global directory)
# route(request):
#     region = directory.home_region(request.user_id)     # cached at the edge
#     return upstreams[region] if healthy(region) else upstreams[fallback_in_same_jurisdiction(region)]` },
  quiz: [
    ['Which is NOT a typical reason for going multi-region?', ['Lower latency for distant users', 'Surviving a regional outage', 'Data residency requirements', 'Making single-region writes faster'], 3, 'Writes get no faster.'],
    ['What is the main benefit of partitioning users by home region?', ['No replication needed', 'Each user’s data has a single local leader, avoiding write conflicts and enabling residency', 'Free failover', 'Global consistency'], 1, 'Single leader per user.'],
    ['Why keep a request’s synchronous path within one region?', ['Cheaper storage', 'Each cross-region call adds tens to hundreds of ms', 'Security', 'Simpler DNS'], 1, 'Latency.'],
  ],
},

'security-at-scale': {
  min: 17, ref: 'SDI1 ch.1 & wrap-up (security considerations) · SDI2 ch.11 (payment security) · OWASP API Security Top 10',
  learn: ['Separate authentication from authorisation at scale', 'Use tokens (OAuth 2.0/OIDC, JWT) and service identity (mTLS)', 'Encrypt in transit and at rest; manage keys and secrets', 'Protect against abuse: rate limits, bots, DDoS', 'Apply least privilege, audit logging and defence in depth'],
  met: ['Layer', 'Protects against', 'Mechanism'],
  nodes: {
    u: { k: 'user', x: 110, y: 260, n: 2, l: 'Users' },
    edge: { x: 360, y: 260, l: 'Edge / WAF', i: 'shield', sub: 'TLS, DDoS, bots', w: 170, t2: 'waf' },
    idp: { x: 360, y: 90, l: 'Identity provider', i: 'key', sub: 'OIDC', w: 180, t2: 'auth' },
    gw: { x: 620, y: 260, l: 'API gateway', i: 'route', sub: 'validates tokens', w: 170, t2: 'gateway' },
    svc: { x: 880, y: 160, l: 'Services', i: 'server', sub: 'mTLS + authz', w: 160 },
    data: { k: 'db', x: 880, y: 380, l: 'Data', i: 'db', sub: 'encrypted (KMS)', w: 160, t2: 'sql' },
    note: { k: 'text', x: 620, y: 450, w: 420, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Layers', h: 'Defence in depth',
      p: ['No single control is enough, so secure systems layer them: the **edge** absorbs DDoS and filters malicious traffic; **authentication** establishes who is calling; **authorisation** decides what they may do, close to the data; **encryption** protects data in transit and at rest; **secrets management** keeps credentials out of code; **auditing and monitoring** detect misuse.', 'Xu’s wrap-ups repeatedly list security (authentication, authorisation, encryption, rate limiting) among the topics to raise in a design interview.'],
      c: ['key', 'Layer controls: edge, authN, authZ, encryption, secrets, audit. Assume any one can fail.'],
      show: ['u', 'edge', 'gw', 'svc', 'data', 'note'], o: { note: { t: 'Edge → identity → gateway → service authz → encrypted data → audit' } }, f: [['u', 'edge', 'acc2', 'HTTPS'], ['edge', 'gw', 'acc2', ''], ['gw', 'svc', 'acc2', ''], ['svc', 'data', 'acc2', '']], m: ['?', '?', '?'] },
    { tag: 'CONCEPT', n: 'AuthN', h: 'Authentication with tokens',
      p: ['Users sign in at an **identity provider** (IdP) using OpenID Connect (on top of OAuth 2.0), ideally with MFA or passkeys. The IdP issues short-lived **access tokens** (often JWTs signed by the IdP) and longer-lived refresh tokens. The gateway and services **verify the token signature locally** with the IdP’s public keys (JWKS, cached), check expiry, audience and issuer, without calling the IdP on every request: this scales.', 'Trade-off: a signed JWT cannot be revoked before it expires, so keep lifetimes short (5–15 minutes), or check a revocation list for sensitive actions.'],
      c: ['key', 'OIDC sign-in → short-lived signed tokens verified locally at the gateway and services.'],
      add: ['idp'], o: { idp: { s: 'good', p: 'issues JWT (15 min)' }, gw: { s: 'good', p: 'verify signature (cached JWKS)' }, note: { t: 'Authorization: Bearer eyJhbGciOiJSUzI1NiIs… · exp, aud, iss checked' } }, f: [['u', 'idp', 'acc2', 'login + MFA'], ['u', 'edge', 'acc2', 'Bearer token']], m: ['authN', 'impersonation', 'OIDC + JWT'] },
    { tag: 'CONCEPT', n: 'AuthZ', h: 'Authorisation close to the data',
      p: ['Authentication says who; **authorisation** says what they may do with **which** resource. The most common API vulnerability (OWASP API #1, Broken Object Level Authorization) is checking that the user is logged in but not that **this** order belongs to them: `GET /orders/1043` returns anyone’s order. Every data access must check ownership or permissions.', 'Models: **RBAC** (roles → permissions), **ABAC** (rules over attributes: department, region, time), and **ReBAC** (relationships, as in Google Zanzibar: “user is editor of folder that contains doc”), implemented by policy engines (OPA, Cedar) or authorisation services (SpiceDB, OpenFGA) that scale to billions of relations.'],
      c: ['key', 'Check object-level permissions on every access; use a consistent policy model and engine.'],
      o: { svc: { s: 'good', p: 'can(user, read, order 1043)?' }, note: { t: 'RBAC · ABAC · ReBAC (Zanzibar) · OPA / Cedar / SpiceDB' } }, m: ['authZ', 'data leaks (BOLA)', 'per-object checks'] },
    { tag: 'CONCEPT', n: 'Service identity', h: 'Service-to-service security: zero trust',
      p: ['Inside the network, do not trust callers because of their IP. Give every workload a cryptographic **identity** (SPIFFE IDs, issued automatically) and use **mutual TLS** so both sides authenticate and traffic is encrypted; a service mesh does this transparently. Then authorise service-to-service calls (“orders may call payments.charge, the recommendations service may not”).', 'User context is propagated (a signed token or an internal identity header) so downstream services can make user-level decisions.'],
      c: ['key', 'Zero trust inside: workload identities, mTLS everywhere, explicit service-to-service authorisation.'],
      o: { svc: { sub: 'mTLS (SPIFFE id) + policy' }, note: { t: 'spiffe://prod/ns/orders/sa/orders → allowed: payments.Charge' } }, f: [['gw', 'svc', 'good', 'mTLS']] },
    { tag: 'CONCEPT', n: 'Encryption', h: 'Encryption and key management',
      p: ['**In transit**: TLS 1.3 at the edge and between services (mTLS); HSTS for browsers. **At rest**: disk/database encryption with keys in a **key management service** (AWS KMS, Cloud KMS, HashiCorp Vault) using **envelope encryption**: data encrypted with a data key, the data key encrypted with a master key that never leaves the KMS/HSM. Rotating the master key does not require re-encrypting all data.', 'For especially sensitive fields (card numbers, SSNs), add **application-level** encryption or **tokenisation** (replace the value with a token; the real value lives in a hardened vault), which also shrinks compliance scope (PCI DSS).'],
      c: ['key', 'TLS everywhere; envelope encryption with KMS; tokenise the most sensitive fields.'],
      o: { data: { s: 'good', p: 'envelope encryption (KMS)' }, note: { t: 'data key encrypts rows · KMS master key encrypts data key · rotate master' } }, m: ['encryption', 'eavesdropping, stolen disks', 'TLS + KMS'] },
    { tag: 'CONCEPT', n: 'Secrets', h: 'Secrets management',
      p: ['Database passwords, API keys and signing keys must never live in source code, images or plain environment files in repos. Store them in a **secrets manager** (Vault, AWS Secrets Manager), fetch at runtime with workload identity, **rotate** automatically, and prefer **short-lived dynamic credentials** (Vault issues a database user valid for 1 hour). Scan repositories for leaked secrets, and have a playbook to revoke and rotate when one leaks.'],
      c: ['tip', 'Secrets in a manager, fetched by identity, rotated automatically, ideally short-lived.'],
      o: { svc: { p: 'DB creds from Vault (TTL 1 h)' }, note: { t: 'No secrets in git · dynamic credentials · automatic rotation' } } },
    { tag: 'CONCEPT', n: 'Abuse', h: 'Abuse protection at the edge',
      p: ['Public systems face **DDoS** (volumetric floods absorbed by anycast edge networks and scrubbing; application-layer floods filtered by rate limits and challenges), **credential stuffing** (rate limits per IP and per account, breached-password checks, MFA), **scraping and bots** (bot detection, device signals, CAPTCHAs only where needed), and **enumeration** (non-sequential public ids, uniform error messages).', 'A **WAF** filters known attack patterns (SQL injection, XSS payloads); input validation and parameterised queries in the app remain essential.'],
      c: ['tip', 'Edge absorbs floods; rate limits and bot defences stop abuse; WAF supplements secure code.'],
      o: { edge: { s: 'good', p: 'absorbing 400 Gbps flood' }, note: { t: 'Anycast DDoS absorption · per-IP/account limits · bot scoring · WAF rules' } }, f: [['u', 'edge', 'bad', 'flood']], m: ['edge', 'DDoS, bots, stuffing', 'anycast + limits + WAF'] },
    { tag: 'THEORY', n: 'Least privilege', h: 'Theory: least privilege and blast radius',
      p: ['Every principal (user, service, engineer, CI job) gets only the permissions it needs, for as long as it needs them. Production access is **just-in-time** and audited; break-glass procedures exist for emergencies. Services get narrowly scoped IAM roles (this service may read this bucket, not all buckets). Separate environments and accounts limit the damage of a compromised credential.', '**Audit logs** record who did what, when, to which resource; they are append-only and shipped to a separate account so an attacker cannot erase them.'],
      c: ['key', 'Least privilege, just-in-time access, separated accounts, tamper-resistant audit logs.'],
      o: { note: { t: 'IAM: orders-svc → s3:GetObject on orders-bucket/* only' } } },
    { tag: 'CASE', n: 'Payments', h: 'Case: securing a payment flow',
      p: ['Card data never touches your servers: the client sends it directly to the payment provider’s hosted fields/SDK, which returns a token; your backend charges using the token (shrinking PCI scope). Webhooks from the provider are verified with signatures and replay windows. Internal payment APIs require mTLS and specific service permissions; refunds above a threshold need a second approver; all money movements are recorded in an append-only ledger and audit log.'],
      c: ['tip', 'Tokenise card data at the source, verify webhooks, restrict and audit money movement.'],
      o: { svc: { l: 'Payments service', p: 'charges by token only' }, note: { t: 'client → PSP (card) → token → backend charge(token) · signed webhooks' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: security at scale',
      table: [['Layer', 'Mechanism'], ['Edge', 'Anycast DDoS protection, WAF, bot defence, rate limits'], ['Authentication', 'OIDC, MFA/passkeys, short-lived signed tokens'], ['Authorisation', 'Object-level checks; RBAC/ABAC/ReBAC engines'], ['Service identity', 'mTLS, SPIFFE, service policies'], ['Data', 'TLS, envelope encryption (KMS), tokenisation'], ['Operations', 'Secrets manager, least privilege, audit logs']],
      c: ['key', 'Security is layered and systematic: identity, authorisation, encryption, secrets, abuse defence, audit.'],
      o: { note: { t: 'Next module: classic interview designs.' } } },
  ],
  code: { title: 'PYTHON · JWT VERIFICATION + OBJECT-LEVEL AUTHORISATION', src: `import jwt                                    # PyJWT
from jwt import PyJWKClient

jwks = PyJWKClient("https://idp.example.com/.well-known/jwks.json", cache_keys=True)

def authenticate(auth_header: str) -> dict:
    token = auth_header.removeprefix("Bearer ")
    key = jwks.get_signing_key_from_jwt(token).key           # cached public key, no IdP call per request
    return jwt.decode(token, key, algorithms=["RS256"],
                      audience="api.example.com", issuer="https://idp.example.com")   # checks exp too

def get_order(order_id: str, auth_header: str):
    claims = authenticate(auth_header)
    order = db.orders.find_one({"id": order_id})
    if order is None or order["user_id"] != claims["sub"]:    # object-level check (prevents BOLA)
        raise NotFound()                                       # same response as missing: no enumeration
    return order` },
  quiz: [
    ['What is Broken Object Level Authorization?', ['Weak passwords', 'Returning objects without checking that the caller may access that specific object', 'Expired TLS', 'Missing CSRF tokens'], 1, 'OWASP API #1.'],
    ['Why are short-lived JWT access tokens recommended?', ['They are smaller', 'Signed tokens cannot easily be revoked before expiry, so short lifetimes limit misuse', 'They are faster to sign', 'Browsers require it'], 1, 'Revocation.'],
    ['In envelope encryption, what encrypts the data key?', ['The data itself', 'A master key held in the KMS/HSM', 'The user password', 'TLS'], 1, 'Key hierarchy.'],
  ],
},
};
