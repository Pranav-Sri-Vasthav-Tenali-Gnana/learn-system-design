// Module 12 · Reliability Patterns (SDI1 ch.4 rate limiter algorithms · DDIA ch.1, 8 · Google SRE book themes). Original text.
export default {
'timeouts-retries': {
  min: 16, ref: 'DDIA ch.8 (timeouts) · SDI1 ch.4 (429 handling) · AWS Builders’ Library “Timeouts, retries and backoff with jitter”',
  learn: ['Set timeouts from latency percentiles and deadlines', 'Retry only what is safe and only where it helps', 'Use exponential backoff with jitter and retry budgets', 'Hedge requests to cut tail latency', 'Avoid retry amplification across layers'],
  met: ['Policy', 'Load amplification', 'User latency'],
  nodes: {
    c: { k: 'user', x: 110, y: 260, n: 1, l: 'Client' },
    api: { x: 380, y: 260, l: 'API', i: 'server', sub: 'deadline 1 s', w: 170 },
    dep: { x: 680, y: 260, l: 'Dependency', i: 'db', sub: 'p99 120 ms', w: 170, t2: 'service' },
    note: { k: 'text', x: 680, y: 440, w: 420, l: 'NOTE', t: '—' },
    plot: { k: 'plot', x: 380, y: 90, w: 320, h: 110, l: 'LATENCY DISTRIBUTION', pts: [[10, 20], [25, 60], [40, 85], [55, 60], [70, 30], [85, 12], [95, 5]] },
  },
  steps: [
    { tag: 'SETUP', n: 'Every call', h: 'Every remote call needs a timeout',
      p: ['Without a timeout, a call to a hung dependency waits forever, holding a thread, a connection and memory. Enough of them and the caller runs out of resources and fails too: one slow dependency takes down everything upstream. Every network call (HTTP, database, cache, queue) must have a timeout, including connect timeouts and read timeouts.', 'Default library timeouts are often infinite or minutes long; set them explicitly.'],
      c: ['key', 'No call without a timeout. A hung dependency must not exhaust the caller.'],
      show: ['c', 'api', 'dep', 'note'], o: { dep: { s: 'bad', p: 'hung' }, api: { s: 'hot', p: 'threads exhausted' }, note: { t: '200 threads × waiting forever → API down too' } }, f: [['c', 'api', 'acc2', ''], ['api', 'dep', 'bad', 'waiting…']], m: ['no timeout', '—', '!∞'] },
    { tag: 'CONCEPT', n: 'Choosing', h: 'Choosing timeout values',
      p: ['Base timeouts on the dependency’s measured latency distribution: a timeout near its **p99.9** means you give up on roughly 0.1% of slow-but-successful calls. Too tight causes false failures and retries; too loose holds resources and blows the caller’s own latency budget. Set **connect timeouts** short (tens to hundreds of ms within a region): connecting either works quickly or not at all.', 'Within a request, use **deadline propagation**: the remaining budget shrinks at each hop, and each call’s timeout is the smaller of its own limit and the remaining deadline.'],
      c: ['key', 'Timeout ≈ dependency p99.9, capped by the remaining request deadline. Short connect timeouts.'],
      add: ['plot'], o: { dep: { s: '', p: 'p50 30 ms · p99 120 ms · p99.9 300 ms' }, api: { s: '', p: 'timeout 300 ms' }, note: { t: 'connect 100 ms · read 300 ms · deadline remaining 1 s − elapsed' } }, f: [['api', 'dep', 'acc2', '≤ 300 ms']], m: ['p99.9 timeout', '—', 'bounded'] },
    { tag: 'CONCEPT', n: 'When to retry', h: 'When retrying is safe and useful',
      p: ['Retry **transient** failures: timeouts, connection resets, `503`, `429` (after Retry-After), leader elections. Do not retry **permanent** errors: `400`, `401`, `403`, `404`, validation failures; they will fail again. Retry only **idempotent** operations, or make them idempotent with keys first, because a timeout does not tell you whether the first attempt ran.', 'Cap the number of attempts (2–3 total is typical) and the total time (within the deadline).'],
      c: ['key', 'Retry transient errors on idempotent operations, a few times, within the deadline.'],
      table: [['Error', 'Retry?'], ['Timeout / connection reset', 'Yes (if idempotent)'], ['503 / 429', 'Yes, honour Retry-After'], ['500', 'Maybe (depends on service)'], ['400 / 401 / 403 / 404', 'No'], ['409 conflict', 'Re-read, then decide']],
      o: { note: { t: 'Retry: timeouts, 503, 429 · Never: 4xx validation/auth' } } },
    { tag: 'CONCEPT', n: 'Backoff', h: 'Exponential backoff with jitter',
      p: ['Retrying immediately hammers a struggling service. **Exponential backoff** waits base × 2^attempt (100 ms, 200 ms, 400 ms…) up to a cap. But if thousands of clients failed at the same moment, they retry at the same moments too, in synchronised waves. **Jitter** randomises the wait: “full jitter” picks uniformly between 0 and the exponential value, spreading retries evenly over time.', 'AWS’s analysis showed full jitter completes the work with far fewer total calls than no jitter or equal jitter.'],
      c: ['key', 'Wait = random(0, min(cap, base × 2^attempt)). Jitter breaks synchronised retry waves.'],
      table: [['Attempt', 'Exponential (ms)', 'Full jitter (ms)'], ['1', '100', '0–100'], ['2', '200', '0–200'], ['3', '400', '0–400'], ['4', '800', '0–800']],
      o: { note: { t: 'sleep = random(0, min(10 s, 100 ms × 2^attempt))' } }, f: [['api', 'dep', 'acc2', 'retry after jitter']], m: ['backoff + jitter', 'spread out', 'bounded'] },
    { tag: 'PROBLEM', n: 'Amplification', h: 'Problem: retries multiply across layers',
      p: ['A request passes through 4 layers, each retrying up to 3 times on failure. When the bottom layer fails, the top request can cause 3⁴ = **81** attempts at the bottom. Retries at every layer turn a partial outage into a self-inflicted denial of service, exactly when the system is weakest.', 'Rule: retry at **one** layer (usually closest to the failure or at the edge client), and have other layers fail fast and propagate errors.'],
      c: ['warn', 'Retries at N layers multiply: (attempts)^N. Retry at one layer only.'],
      o: { dep: { s: 'bad', p: '81× load' }, note: { t: '4 layers × 3 attempts each → 3⁴ = 81 calls per user request' } }, f: [['api', 'dep', 'bad', 'retry storm']], m: ['retries everywhere', '!81×', '!worse'] },
    { tag: 'SOLUTION', n: 'Budgets', h: 'Retry budgets and server signals',
      p: ['A **retry budget** caps retries to a fraction of normal requests per client (e.g. retries ≤ 10% of requests over the last minute; Envoy and gRPC support this). When the dependency is healthy, every failure can be retried; when it is failing broadly, retries are limited to 10% extra load instead of multiplying it.', 'Servers help: return `Retry-After`; mark errors as retryable or not; when overloaded, shed load quickly with `503` rather than timing out slowly.'],
      c: ['key', 'Budget retries (≤ ~10% extra load) so they help during blips and do not amplify outages.'],
      o: { dep: { s: 'hot', p: '+10% max from retries' }, note: { t: 'retry if retries_last_min < 0.1 × requests_last_min' } }, f: [['api', 'dep', 'acc2', 'budgeted retry']], d: ['+ Retry budget 10%', '+ Single retry layer'], m: ['budgeted', '+≤ 1.1×', 'bounded'] },
    { tag: 'CONCEPT', n: 'Hedging', h: 'Hedged requests for tail latency',
      p: ['Tail latency (p99) is often caused by one slow replica (GC, noisy neighbour). A **hedged request** sends the request to one replica, and if no response arrives within, say, the p95 latency, sends a second copy to another replica; the first response wins and the other is cancelled. Google’s “The Tail at Scale” showed this cuts p99.9 dramatically for about 5% extra load.', 'Only for idempotent reads, and with a cap on extra load.'],
      c: ['tip', 'Hedge after ~p95: a second copy to another replica cuts the tail for a few % extra load.'],
      o: { note: { t: 'send → wait p95 (40 ms) → send copy to replica 2 → first reply wins' } }, m: ['hedged reads', '+~5%', '+much lower p99'] },
    { tag: 'CASE', n: 'Clients', h: 'Case: well-behaved client libraries',
      p: ['AWS SDKs retry throttling and transient errors with exponential backoff and jitter, cap attempts (3 by default), use an adaptive **token bucket** for retries that refills on success and drains on failure (so failing services get fewer retries), and honour `Retry-After`. gRPC service configs declare per-method retry policies (max attempts, backoff, retryable status codes) and hedging policies.', 'Build retries into shared client libraries so every team gets the same safe behaviour.'],
      c: ['tip', 'Put timeouts, retries, jitter and budgets in shared client libraries, not ad hoc in every service.'],
      o: { note: { t: 'gRPC retryPolicy: maxAttempts 3, initialBackoff 0.1s, backoffMultiplier 2, retryableStatusCodes [UNAVAILABLE]' } } },
    { tag: 'CASE', n: 'Try it', h: 'Try it: tail latency simulator',
      p: ['Open **Playground → Tail latency & fan-out**: see how p99 grows with fan-out, then enable hedging to see how much the tail shrinks and how much extra load it costs. Predict before you click.'],
      c: ['tip', 'Measure the extra load and the p99 improvement of hedging at different hedge delays.'],
      o: { note: { t: 'Playground → Tail latency & fan-out' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: timeouts and retries',
      table: [['Rule', 'Why'], ['Timeout every call', 'Hung calls exhaust callers'], ['Timeout ≈ p99.9, ≤ deadline', 'Few false failures, bounded latency'], ['Retry transient + idempotent', 'Permanent errors repeat; duplicates harm'], ['Backoff + jitter', 'Avoid synchronised waves'], ['One retry layer + budget', 'Prevent amplification'], ['Hedging', 'Cut tail latency cheaply']],
      c: ['key', 'Timeouts bound damage; disciplined retries recover from blips without causing outages.'],
      o: { note: { t: 'Next: circuit breakers and bulkheads.' } } },
  ],
  code: { title: 'PYTHON · RETRIES WITH DEADLINE, FULL JITTER AND A BUDGET', src: `import random, time

class RetryBudget:
    def __init__(self, ratio=0.1, window=60):
        self.ratio, self.window, self.reqs, self.retries = ratio, window, [], []
    def _trim(self, now):
        self.reqs = [t for t in self.reqs if now - t < self.window]
        self.retries = [t for t in self.retries if now - t < self.window]
    def record_request(self): self.reqs.append(time.monotonic())
    def try_spend(self):
        now = time.monotonic(); self._trim(now)
        if len(self.retries) < self.ratio * max(10, len(self.reqs)):
            self.retries.append(now); return True
        return False

RETRYABLE = {408, 429, 502, 503, 504}

def call_with_retries(fn, deadline, budget, base=0.1, cap=2.0, max_attempts=3):
    budget.record_request()
    for attempt in range(max_attempts):
        remaining = deadline - time.monotonic()
        if remaining <= 0: raise TimeoutError("deadline exceeded")
        try:
            return fn(timeout=min(0.3, remaining))          # per-call timeout ≤ remaining deadline
        except Exception as e:
            status = getattr(e, "status", 503)
            if status not in RETRYABLE or attempt == max_attempts - 1 or not budget.try_spend():
                raise
            time.sleep(min(remaining, random.uniform(0, min(cap, base * 2 ** attempt))))   # full jitter` },
  quiz: [
    ['Which error should not be retried?', ['503 Service Unavailable', 'Timeout', '400 Bad Request', '429 Too Many Requests'], 2, 'Permanent.'],
    ['Why add jitter to exponential backoff?', ['To make retries faster', 'To spread retries from many clients over time instead of synchronised waves', 'To encrypt', 'To reduce attempts'], 1, 'Desynchronise.'],
    ['Four layers each make up to 3 attempts. Worst-case attempts at the bottom per request?', ['12', '64', '81', '7'], 2, '3⁴.'],
  ],
},

'circuit-breakers': {
  min: 16, ref: 'Nygard “Release It!” (stability patterns) · SDI1 ch.1 (redundancy) · AWS Well-Architected reliability',
  learn: ['Explain cascading failure through resource exhaustion', 'Describe circuit breaker states: closed, open, half-open', 'Isolate resources with bulkheads', 'Provide fallbacks when a dependency is unavailable', 'Limit blast radius with cells and shuffle sharding'],
  met: ['Breaker', 'Calls to dependency', 'Caller health'],
  nodes: {
    api: { x: 160, y: 260, l: 'Checkout API', i: 'server', sub: '200 threads', w: 180 },
    cb: { x: 460, y: 260, l: 'Circuit breaker', i: 'bolt', sub: 'CLOSED', w: 180, t2: 'service' },
    rec: { x: 780, y: 130, l: 'Recommendations', i: 'sparkle', sub: 'slow', w: 190 },
    pay: { x: 780, y: 390, l: 'Payments', i: 'dollar', sub: 'healthy', w: 170, t2: 'extapi' },
    note: { k: 'text', x: 460, y: 450, w: 420, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'PROBLEM', n: 'Cascades', h: 'How one slow dependency takes everything down',
      p: ['Checkout calls recommendations (nice to have) and payments (essential). Recommendations become slow: each call now waits 10 s until timeout. Requests pile up; all 200 worker threads are soon blocked waiting on recommendations; payment requests cannot get a thread; checkout is down, though payments are perfectly healthy. The failure **cascaded** through shared resources.'],
      c: ['warn', 'Shared resources (threads, connections) let a non-essential slow dependency kill essential paths.'],
      show: ['api', 'rec', 'pay', 'note'], o: { rec: { s: 'bad', p: '10 s responses' }, api: { s: 'bad', p: '200/200 threads blocked' }, note: { t: 'Slow recs → threads exhausted → payments starved' } }, f: [['api', 'rec', 'bad', 'waiting'], ['api', 'pay', 'dim', 'no threads']], m: ['none', '!all waiting', '!down'] },
    { tag: 'SOLUTION', n: 'Breaker', h: 'The circuit breaker',
      p: ['A **circuit breaker** wraps calls to a dependency and tracks failures (errors and timeouts). **Closed**: calls pass through. If the failure rate over a window exceeds a threshold (say 50% of at least 20 calls in 10 s), it trips to **open**: calls fail immediately without touching the dependency (fast failure, often with a fallback). After a cool-down (30 s), it goes **half-open**: a few trial calls are allowed; if they succeed, it closes; if not, it opens again.', 'Effect: the caller stops wasting resources on a dependency that is down, and the dependency gets breathing room to recover.'],
      c: ['key', 'Closed → (failures) → open (fail fast) → (cool-down) → half-open (probe) → closed or open.'],
      add: ['cb'], o: { cb: { s: 'bad', sub: 'OPEN: fail fast' }, api: { s: 'good', p: 'threads free' }, note: { t: 'failure rate 80% > 50% → OPEN for 30 s → half-open probes' } }, f: [['api', 'cb', 'acc2', ''], ['cb', 'rec', 'dim', 'blocked'], ['api', 'pay', 'good', 'ok']], d: ['+ Circuit breaker on recs'], m: ['open', '+0', '+healthy'] },
    { tag: 'CONCEPT', n: 'States', h: 'Breaker states and tuning',
      p: ['Tune: the **window** (count-based last N calls or time-based last T seconds), the **minimum calls** before evaluating (avoid tripping on 1 of 2 failures), the **failure threshold** (error rate and/or slow-call rate), the **open duration**, and the **number of half-open probes**. Count timeouts and 5xx as failures, but not 4xx (those are the caller’s fault).', 'Libraries: Resilience4j (Java), Polly (.NET), Envoy/Istio outlier detection at the proxy level (eject unhealthy hosts from the load balancing pool).'],
      c: ['tip', 'Use minimum volume, rate thresholds, slow-call detection and limited half-open probes.'],
      table: [['State', 'Behaviour', 'Transition'], ['Closed', 'Calls pass; failures counted', '→ Open if failure rate > threshold'], ['Open', 'Fail fast / fallback', '→ Half-open after cool-down'], ['Half-open', 'Few probe calls', '→ Closed if OK, Open if not']],
      o: { cb: { s: 'hot', sub: 'HALF-OPEN: 3 probes' }, note: { t: 'window 10 s · min 20 calls · threshold 50% · open 30 s · 3 probes' } }, f: [['cb', 'rec', 'hot', 'probe']] },
    { tag: 'CONCEPT', n: 'Fallbacks', h: 'Fallbacks',
      p: ['When the breaker is open (or a call fails), what does the user get? **Fallback** options: a cached or default value (popular items instead of personalised recommendations), a degraded feature (hide the widget), a queued action (accept the request and process later), or a clear error for essential features. Fallbacks must be cheap and must not call the same failing dependency.', 'Decide fallbacks per dependency in advance; test them, because untested fallback code tends to fail when needed.'],
      c: ['key', 'Plan a cheap fallback per dependency: cached, default, hidden, queued, or explicit error.'],
      o: { cb: { s: 'bad', sub: 'OPEN' }, rec: { s: 'bad' }, api: { p: 'shows “Popular items” (cached)' }, note: { t: 'Personalised recs down → show cached bestsellers' } }, f: [['api', 'pay', 'good', 'ok']] },
    { tag: 'SOLUTION', n: 'Bulkheads', h: 'Bulkheads: isolate resources',
      p: ['Ships have watertight compartments so one breach does not sink the ship. A **bulkhead** gives each dependency its own limited pool of resources: separate thread pools or concurrency limits (semaphores) and connection pools. If recommendations is slow, it can use at most 20 concurrent calls; further calls fail fast; payments keep their own 100 slots.', 'Bulkheads also apply at larger scales: separate clusters for critical and non-critical traffic, separate queues per customer tier.'],
      c: ['key', 'Bulkheads cap each dependency’s share of resources so one cannot starve the others.'],
      o: { cb: { s: '', sub: 'bulkhead: max 20 concurrent' }, api: { s: 'good', p: 'recs pool 20 · payments pool 100' }, rec: { s: 'hot' }, note: { t: 'Separate pools: recs ≤ 20 in flight, payments ≤ 100' } }, f: [['api', 'cb', 'acc2', '≤ 20'], ['api', 'pay', 'good', '≤ 100']], m: ['bulkhead', 'capped', '+isolated'] },
    { tag: 'THEORY', n: 'Blast radius', h: 'Theory: blast radius, cells and shuffle sharding',
      p: ['**Cell-based architecture** splits the system into independent copies (cells), each serving a subset of customers with its own databases and queues; a bad deploy or a poison request affects one cell, not everyone. A thin routing layer maps customers to cells.', '**Shuffle sharding** (AWS Route 53, Lambda) assigns each customer a random small subset of workers (e.g. 2 of 8). A misbehaving customer can overload only its 2 workers; another customer shares both of those workers with probability 1/28, so almost all customers keep at least one healthy worker.'],
      c: ['tip', 'Limit blast radius structurally: cells for isolation, shuffle sharding to make overlap rare.'],
      table: [['Technique', 'Failure affects'], ['Single shared pool', 'Everyone'], ['Cells (8)', '≈ 1/8 of customers'], ['Shuffle shard (2 of 8 workers)', 'Customers sharing both workers: 1/28']],
      o: { note: { t: 'C(8,2) = 28 combinations → full overlap probability 1/28' } } },
    { tag: 'CASE', n: 'Netflix', h: 'Case: Hystrix and the Netflix approach',
      p: ['Netflix popularised these patterns with **Hystrix** (now in maintenance, succeeded by Resilience4j and service meshes): every dependency call wrapped in a command with a timeout, a bulkhead (thread pool or semaphore), a circuit breaker, and a fallback; real-time dashboards of breaker states; and **chaos engineering** (Chaos Monkey kills instances; latency injection tests fallbacks).', 'The lesson: assume dependencies fail, and make failure handling a default, observable part of every call.'],
      c: ['tip', 'Timeout + bulkhead + breaker + fallback on every dependency call, plus chaos testing.'],
      o: { note: { t: 'Command = timeout + bulkhead + breaker + fallback + metrics' } } },
    { tag: 'CASE', n: 'Mesh', h: 'Case: doing it in the service mesh',
      p: ['With a service mesh (Envoy/Istio/Linkerd), sidecar proxies apply timeouts, retries with budgets, connection pool limits (bulkheads) and **outlier detection** (eject a host after 5 consecutive 5xx for 30 s) uniformly, configured per route, without code changes. Application code still owns fallbacks, because only it knows what a sensible degraded answer is.'],
      c: ['tip', 'Mesh for uniform timeouts, retries, limits and outlier ejection; code for fallbacks.'],
      o: { note: { t: 'Envoy: outlier_detection consecutive_5xx: 5, base_ejection_time: 30s' } } },
    { tag: 'TRADE-OFF', n: 'Pitfalls', h: 'Pitfalls',
      p: ['A breaker per **host** vs per **service**: per-service breakers can trip globally because one bad host fails, while per-host ejection handles that better. Breakers with low minimum volume flap on low traffic. Breakers that open on errors caused by bad input (4xx) block good traffic. Fallbacks that call another overloaded system shift the problem. And open breakers hide outages: alert on breaker state.'],
      c: ['warn', 'Tune minimum volume, count the right errors, alert on open breakers, and avoid fallback cascades.'],
      o: { cb: { s: '', sub: 'CLOSED' }, rec: { s: '' }, note: { t: 'Alert: breaker open > 1 min · eject hosts, not whole services' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: circuit breakers and bulkheads',
      table: [['Pattern', 'Purpose'], ['Timeout', 'Bound waiting'], ['Circuit breaker', 'Stop calling a failing dependency; let it recover'], ['Fallback', 'Degraded but useful answer'], ['Bulkhead', 'Cap resources per dependency'], ['Cells / shuffle sharding', 'Limit blast radius'], ['Outlier detection', 'Eject bad hosts']],
      c: ['key', 'Contain failures: fail fast, isolate resources, degrade gracefully, and limit blast radius.'],
      o: { note: { t: 'Next: rate-limiting algorithms.' } } },
  ],
  code: { title: 'PYTHON · A MINIMAL CIRCUIT BREAKER WITH BULKHEAD', src: `import threading, time

class CircuitBreaker:
    def __init__(self, threshold=0.5, min_calls=20, window=10, open_for=30, probes=3, max_concurrent=20):
        self.threshold, self.min_calls, self.window, self.open_for, self.probes = threshold, min_calls, window, open_for, probes
        self.state, self.opened_at, self.calls, self.trial = "closed", 0.0, [], 0
        self.bulkhead = threading.BoundedSemaphore(max_concurrent)        # bulkhead

    def call(self, fn, fallback):
        now = time.monotonic()
        if self.state == "open":
            if now - self.opened_at < self.open_for: return fallback()   # fail fast
            self.state, self.trial = "half_open", 0
        if self.state == "half_open" and self.trial >= self.probes: return fallback()
        if not self.bulkhead.acquire(blocking=False): return fallback()  # pool full
        try:
            if self.state == "half_open": self.trial += 1
            result = fn(); self._record(True); return result
        except Exception:
            self._record(False); return fallback()
        finally:
            self.bulkhead.release()

    def _record(self, ok):
        now = time.monotonic()
        self.calls = [(t, s) for t, s in self.calls if now - t < self.window] + [(now, ok)]
        if self.state == "half_open":
            self.state = "closed" if ok else "open"; self.opened_at = now; return
        fails = sum(1 for _, s in self.calls if not s)
        if len(self.calls) >= self.min_calls and fails / len(self.calls) >= self.threshold:
            self.state, self.opened_at = "open", now` },
  quiz: [
    ['What does an open circuit breaker do?', ['Retries faster', 'Fails calls immediately (or returns a fallback) without calling the dependency', 'Queues calls forever', 'Restarts the dependency'], 1, 'Fail fast.'],
    ['What is a bulkhead?', ['A firewall', 'A separate, limited resource pool per dependency so one cannot exhaust shared resources', 'A cache', 'A retry policy'], 1, 'Isolation.'],
    ['With shuffle sharding of 2 workers out of 8, how many distinct worker pairs exist?', ['8', '16', '28', '64'], 2, 'C(8,2).'],
  ],
},

'rate-limiting': {
  min: 17, ref: 'SDI1 ch.4 (Design a Rate Limiter: algorithms) · Stripe engineering blog on rate limiters',
  learn: ['Explain why rate limiting is needed', 'Implement token bucket and leaky bucket', 'Compare fixed window, sliding log and sliding window counter', 'Choose keys, limits and responses (429, headers)', 'Distinguish rate limits, concurrency limits and load shedding'],
  met: ['Algorithm', 'Bursts', 'Memory per key'],
  nodes: {
    cl: { k: 'user', x: 110, y: 260, n: 3, l: 'Clients' },
    rl: { x: 420, y: 260, l: 'Rate limiter', i: 'filter', sub: 'per API key', w: 190, t2: 'gateway' },
    api: { x: 760, y: 260, l: 'API servers', i: 'server', w: 170 },
    note: { k: 'text', x: 420, y: 450, w: 440, l: 'NOTE', t: '—' },
    bucket: { k: 'chips', x: 420, y: 100, w: 420, l: 'TOKEN BUCKET (capacity 10, +5/s)', c: ['●', '●', '●', '●', '●', '●', '●', '●', '●', '●'] },
  },
  steps: [
    { tag: 'SETUP', n: 'Why', h: 'Why limit request rates?',
      p: ['A **rate limiter** caps how many requests a client can send in a period: 100 requests per minute per API key, 5 login attempts per minute per IP, 3 posts per hour per user. Reasons (Xu): prevent **resource starvation** caused by abusive clients or bugs (accidental DoS), **reduce cost** (especially paid third-party APIs), and **prevent overload** so legitimate users get service. It is also a fairness and business tool (pricing tiers).'],
      c: ['key', 'Rate limiting protects capacity, cost and fairness by capping each client’s request rate.'],
      show: ['cl', 'rl', 'api', 'note'], o: { note: { t: '100 req/min per API key · 5 login attempts/min per IP' } }, f: [['cl', 'rl', 'acc2', 'requests'], ['rl', 'api', 'good', 'allowed']], m: ['?', '?', '?'] },
    { tag: 'CONCEPT', n: 'Token bucket', h: 'Token bucket',
      p: ['A bucket holds up to **capacity** tokens and is refilled at a constant **rate** (tokens per second). Each request takes one token; if the bucket is empty, the request is rejected. Bursts up to the capacity are allowed after quiet periods, while the long-term rate is bounded by the refill rate. Used by Amazon and Stripe.', 'Implementation needs only two numbers per key: tokens remaining and last refill time. Refill lazily on each request: tokens = min(capacity, tokens + elapsed × rate).'],
      c: ['key', 'Token bucket: capacity = burst size, refill rate = sustained rate. Two numbers per key.'],
      add: ['bucket'], o: { bucket: { hl: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] }, rl: { sub: 'token bucket 10, +5/s' }, note: { t: 'tokens = min(10, tokens + Δt × 5); allow if tokens ≥ 1' } }, f: [['cl', 'rl', 'acc2', 'burst of 10'], ['rl', 'api', 'good', '10 allowed']], m: ['token bucket', '+up to capacity', '2 numbers'] },
    { tag: 'CONCEPT', n: 'Leaky bucket', h: 'Leaky bucket',
      p: ['Requests enter a **FIFO queue** of fixed size and are processed (leak out) at a constant rate; if the queue is full, new requests are dropped. Output is perfectly smooth, which suits systems that need a stable processing rate (Shopify uses it). Downsides: a burst fills the queue with old requests and recent ones are dropped; queued requests wait, adding latency.', 'Parameters: queue size and outflow rate.'],
      c: ['tip', 'Leaky bucket: queue + constant outflow. Smooth output, but bursts wait or are dropped.'],
      o: { bucket: { l: 'LEAKY BUCKET (queue 10, out 5/s)', hl: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] }, rl: { sub: 'leaky bucket' }, note: { t: 'Queue full → drop · processed at exactly 5/s' } }, f: [['rl', 'api', 'acc2', 'steady 5/s']], m: ['leaky bucket', 'queued', 'queue'] },
    { tag: 'CONCEPT', n: 'Fixed window', h: 'Fixed window counter',
      p: ['Divide time into fixed windows (each minute) and count requests per key per window; reject once the count exceeds the limit. Simple, memory-efficient (one counter per key), and easy to implement with Redis `INCR` + `EXPIRE`.', 'Flaw: a burst at the **edge** of two windows. With 100 per minute, a client can send 100 at 12:00:59 and 100 at 12:01:00: 200 requests in 2 seconds, double the intended rate.'],
      c: ['warn', 'Fixed windows allow up to 2× the limit around window boundaries.'],
      hide: ['bucket'], o: { rl: { sub: 'fixed window 100/min' }, api: { s: 'hot', p: '200 req in 2 s at the boundary' }, note: { t: '12:00:59 ×100 + 12:01:00 ×100 = 200 in 2 s' } }, f: [['rl', 'api', 'hot', '2× burst']], m: ['fixed window', '!2× at edges', '1 counter'] },
    { tag: 'CONCEPT', n: 'Sliding log', h: 'Sliding window log',
      p: ['Keep a **timestamp log** of each request per key (a Redis sorted set). On each request, remove timestamps older than the window, count the rest, and allow if under the limit. Exactly accurate for any rolling window.', 'Cost: memory proportional to the limit per key (100 timestamps for 100/min), and rejected requests may also be logged, so heavy abusers consume memory.'],
      c: ['tip', 'Sliding log is exact but stores a timestamp per request.'],
      o: { rl: { sub: 'sliding log (sorted set)' }, api: { s: '', p: null }, note: { t: 'ZREMRANGEBYSCORE key 0 now−60 · ZCARD key < 100 → ZADD now' } }, m: ['sliding log', '+exact', 'one per request'] },
    { tag: 'SOLUTION', n: 'Sliding counter', h: 'Sliding window counter',
      p: ['A hybrid: keep counters for the current and previous fixed windows, and estimate the rolling count as `current + previous × (overlap fraction)`. At 30% into the current minute with 40 requests so far and 90 in the previous minute: 40 + 90 × 0.7 = 103 > 100, so reject.', 'It smooths the boundary problem using two counters per key. It assumes requests in the previous window were evenly spread; Cloudflare reported only 0.003% of requests wrongly allowed or limited with this approach.'],
      c: ['key', 'Sliding window counter: current + previous × overlap. Two counters, near-exact.'],
      o: { rl: { s: 'good', sub: 'sliding window counter' }, note: { t: '40 + 90 × 0.7 = 103 > 100 → 429' } }, f: [['rl', 'cl', 'bad', '429']], d: ['+ Smooth boundaries', '+ 2 counters per key'], m: ['sliding counter', '+smoothed', '2 counters'] },
    { tag: 'TRADE-OFF', n: 'Compare', h: 'Comparing the algorithms',
      table: [['Algorithm', 'Bursts', 'Accuracy', 'Memory/key', 'Notes'], ['Token bucket', 'Up to capacity', 'Good', '2 numbers', 'Most common; tune 2 params'], ['Leaky bucket', 'Queued', 'Smooth output', 'Queue', 'Adds latency'], ['Fixed window', '2× at edges', 'Coarse', '1 counter', 'Simplest'], ['Sliding log', 'None beyond limit', 'Exact', 'Timestamps', 'Memory heavy'], ['Sliding counter', 'Smoothed', 'Approximate', '2 counters', 'Good default']],
      p: ['Token bucket is the usual default for APIs (burst-friendly, cheap). Sliding window counter is a good choice when the semantics “N per rolling minute” matter. Leaky bucket when downstream needs a constant rate.'],
      c: ['key', 'Token bucket for most APIs; sliding counter for rolling-window semantics; leaky bucket for smooth output.'],
      o: { note: { t: 'Default: token bucket per key; per-endpoint overrides' } } },
    { tag: 'CONCEPT', n: 'Responses', h: 'Keys, limits and responses',
      p: ['Choose the **key**: API key, user id, IP (for unauthenticated endpoints), tenant, or combinations; and limits per endpoint (login is stricter than reads). When limiting, return **`429 Too Many Requests`** with headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` (or the IETF `RateLimit` headers) and `Retry-After`. Clients then back off properly.', 'Rejected requests can be dropped or enqueued for later processing (e.g. non-urgent orders).'],
      c: ['tip', 'Limit by the right key; return 429 with remaining/reset/Retry-After headers.'],
      table: [['Header', 'Meaning'], ['X-RateLimit-Limit', 'Allowed per window'], ['X-RateLimit-Remaining', 'Left in window'], ['X-RateLimit-Reset / Retry-After', 'When to try again']],
      o: { note: { t: 'HTTP/1.1 429 · Retry-After: 12 · X-RateLimit-Remaining: 0' } } },
    { tag: 'THEORY', n: 'Kinds of limits', h: 'Theory: rate limits vs concurrency limits vs shedding',
      p: ['Stripe runs four kinds of limiters: a **request rate limiter** per user (token bucket), a **concurrent requests limiter** (at most N in flight per user, which protects against expensive slow endpoints), a **fleet usage load shedder** (reserve capacity for critical requests: when total usage exceeds 90%, non-critical requests are rejected), and a **worker utilisation load shedder** (shed by traffic priority when workers are saturated).', 'Rate limits protect against individual clients; load shedders protect the service as a whole.'],
      c: ['key', 'Per-client rate and concurrency limits plus global priority-based shedding cover different failure modes.'],
      o: { note: { t: 'Rate limit · concurrency limit · fleet shedder · worker shedder (Stripe)' } } },
    { tag: 'CASE', n: 'Try it', h: 'Try it: the rate limiter simulator',
      p: ['Open **Playground → Rate limiter**: run steady, bursty, random and window-edge traffic through the five algorithms. Confirm the fixed window lets 2× through at the edge, see the token bucket absorb a burst, and compare memory per key. Module 14 designs a distributed rate limiter (Redis, race conditions, multi-region).'],
      c: ['tip', 'Predict how many requests each algorithm allows for the edge burst, then verify.'],
      o: { note: { t: 'Playground → Rate limiter · Module 14: Design a Rate Limiter' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: rate limiting',
      table: [['Concept', 'Takeaway'], ['Purpose', 'Starvation, cost, overload, fairness'], ['Token bucket', 'Burst = capacity, rate = refill'], ['Leaky bucket', 'Smooth constant outflow'], ['Fixed window', 'Simple; 2× at edges'], ['Sliding log / counter', 'Exact vs approximate rolling'], ['Responses', '429 + headers + Retry-After']],
      c: ['key', 'Pick the algorithm by burst tolerance, accuracy and memory; communicate limits clearly.'],
      o: { note: { t: 'Next: redundancy, failover and disaster recovery.' } } },
  ],
  code: { title: 'PYTHON · TOKEN BUCKET AND SLIDING WINDOW COUNTER', src: `import time

class TokenBucket:
    def __init__(self, capacity, rate):
        self.capacity, self.rate = capacity, rate
        self.tokens, self.last = capacity, time.monotonic()
    def allow(self, cost=1):
        now = time.monotonic()
        self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.rate)   # lazy refill
        self.last = now
        if self.tokens >= cost:
            self.tokens -= cost; return True
        return False

class SlidingWindowCounter:
    def __init__(self, limit, window=60):
        self.limit, self.window, self.counts = limit, window, {}       # window_start -> count
    def allow(self, now=None):
        now = now or time.time()
        cur = int(now // self.window) * self.window
        overlap = 1 - (now - cur) / self.window                         # share of previous window still inside
        est = self.counts.get(cur, 0) + self.counts.get(cur - self.window, 0) * overlap
        if est >= self.limit: return False
        self.counts[cur] = self.counts.get(cur, 0) + 1
        return True` },
  quiz: [
    ['In a token bucket, what bounds the burst size?', ['The refill rate', 'The bucket capacity', 'The window length', 'The queue length'], 1, 'Capacity.'],
    ['What is the weakness of the fixed window counter?', ['Too much memory', 'Up to 2× the limit can pass around window boundaries', 'Needs timestamps', 'No bursts allowed'], 1, 'Edge bursts.'],
    ['Previous minute 90 requests, current 40, 30% into the minute, limit 100. Sliding counter estimate?', ['130', '103', '67', '40'], 1, '40 + 90 × 0.7.'],
  ],
},

'redundancy-failover': {
  min: 17, ref: 'SDI1 ch.1 (redundancy, multiple data centres) · DDIA ch.5 (failover) · AWS disaster recovery whitepaper',
  learn: ['Compute availability of serial and redundant components', 'Compare active-passive and active-active redundancy', 'Define RPO and RTO and pick a DR strategy', 'Avoid split brain and correlated failures', 'Test failover regularly'],
  met: ['Strategy', 'RPO', 'RTO'],
  nodes: {
    dns: { x: 130, y: 260, l: 'DNS / global LB', i: 'globe', sub: 'health-checked', w: 180, t2: 'dns' },
    r1: { x: 470, y: 140, l: 'Region A (primary)', i: 'server', sub: 'serving', w: 200 },
    r2: { x: 470, y: 380, l: 'Region B (standby)', i: 'server', sub: 'warm', w: 200 },
    db1: { k: 'db', x: 800, y: 140, l: 'DB A', i: 'db', sub: 'leader', w: 150, t2: 'sql' },
    db2: { k: 'db', x: 800, y: 380, l: 'DB B', i: 'db', sub: 'async replica', w: 150, t2: 'sql' },
    note: { k: 'text', x: 470, y: 490, w: 520, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Nines', h: 'Availability arithmetic',
      p: ['Availability is the fraction of time a system works: 99.9% (“three nines”) allows 8.8 hours of downtime a year, 99.99% allows 53 minutes. Components in **series** (a request needs all of them) multiply: three components at 99.9% give 99.7%. Components in **parallel** (any one suffices) fail only if all fail: two independent 99% replicas give 1 − 0.01² = 99.99%.', 'Redundancy is how unreliable parts make a reliable whole, as long as failures are **independent** and failover works.'],
      c: ['key', 'Serial: multiply availabilities. Parallel: 1 − product of unavailabilities, if failures are independent.'],
      show: ['dns', 'r1', 'db1', 'note'], table: [['Availability', 'Downtime/year', 'Downtime/month'], ['99%', '3.65 days', '7.3 h'], ['99.9%', '8.77 h', '43.8 min'], ['99.99%', '52.6 min', '4.4 min'], ['99.999%', '5.3 min', '26 s']], o: { note: { t: 'Series: 0.999³ = 99.7% · Parallel: 1 − 0.01² = 99.99%' } }, f: [['dns', 'r1', 'acc2', ''], ['r1', 'db1', 'acc2', '']], m: ['single region', '—', '—'] },
    { tag: 'CONCEPT', n: 'Active-passive', h: 'Active-passive (failover)',
      p: ['One instance or site serves traffic; a **standby** is ready to take over. **Cold** standby: infrastructure must be started and data restored (slow, cheap). **Warm** standby: running at reduced size with replicated data (minutes). **Hot** standby: fully provisioned and synchronised (seconds). Failover is triggered by health checks: DNS or a global load balancer switches traffic; a replica database is promoted.', 'The standby is idle capacity you pay for, and it is only as good as your last failover test.'],
      c: ['key', 'Active-passive: one serves, one waits. Cold → warm → hot trades cost for recovery speed.'],
      add: ['r2', 'db2'], o: { note: { t: 'Primary A serves · B warm, async replication · DNS failover on health check' } }, f: [['dns', 'r1', 'good', 'all traffic'], ['db1', 'db2', 'dim', 'replication']], m: ['active-passive', 'replication lag', 'minutes'] },
    { tag: 'CONCEPT', n: 'Active-active', h: 'Active-active',
      p: ['Both (or all) sites serve traffic simultaneously. Failure of one means the others absorb its load, so there is no cold capacity and failover is fast (just stop routing to the failed site). But each site must have headroom (two sites at 50% each, or three at 67%), and **writes** are the hard part: either one site is the leader for each piece of data (partitioned by user or key), or you need multi-leader replication with conflict resolution (Module 06).', 'Active-active is common for stateless tiers and read traffic; for writes it requires careful data design.'],
      c: ['key', 'Active-active: all sites serve; needs headroom and a strategy for writes (home region or conflict resolution).'],
      o: { r2: { s: 'good', sub: 'serving 50%' }, r1: { sub: 'serving 50%' }, db2: { sub: 'leader for EU users' }, db1: { sub: 'leader for US users' }, note: { t: 'Each region at ≤ 50% so either can take all traffic' } }, f: [['dns', 'r1', 'good', '50%'], ['dns', 'r2', 'good', '50%']], m: ['active-active', 'per-key', 'seconds'] },
    { tag: 'CONCEPT', n: 'RPO and RTO', h: 'RPO and RTO',
      p: ['**Recovery Point Objective (RPO)**: how much data you can afford to lose, measured in time (with async replication lagging 5 s, RPO ≈ 5 s; with nightly backups, up to 24 h). **Recovery Time Objective (RTO)**: how long you can be down before service is restored.', 'They drive the disaster recovery strategy and its cost: synchronous replication gives RPO 0 but adds write latency; hot standby gives small RTO but doubles cost. Agree on RPO/RTO per system with the business first.'],
      c: ['key', 'RPO = acceptable data loss (time). RTO = acceptable downtime. They decide the DR design.'],
      table: [['Strategy', 'RPO', 'RTO', 'Cost'], ['Backup & restore', 'Hours', 'Hours–days', 'Low'], ['Pilot light', 'Minutes', 'Tens of minutes', 'Low–medium'], ['Warm standby', 'Seconds–minutes', 'Minutes', 'Medium'], ['Multi-site active-active', '≈ 0–seconds', '≈ 0–seconds', 'High']],
      o: { r2: { s: '', sub: 'warm' }, r1: { sub: 'serving' }, db1: { sub: 'leader' }, db2: { sub: 'async replica (lag 5 s)' }, note: { t: 'Async lag 5 s → RPO ≈ 5 s · promote + DNS TTL 60 s → RTO ≈ 2–5 min' } }, m: ['warm standby', '≈ 5 s', '≈ minutes'] },
    { tag: 'PROBLEM', n: 'Split brain', h: 'Problem: split brain during failover',
      p: ['Region B loses contact with region A and promotes its database replica. But A is not dead: it was partitioned and keeps accepting writes. Now two leaders accept conflicting writes: **split brain**. When the partition heals, data has diverged.', 'Defences: require a **quorum** (a third site or witness) to decide failover; **fence** the old primary (revoke its credentials, STONITH “shoot the other node in the head”, epochs/fencing tokens as in Module 09); route writes through the same control plane that performed the failover.'],
      c: ['warn', 'Failover without fencing can create two leaders. Use a quorum/witness and fence the old primary.'],
      o: { db1: { s: 'bad', sub: 'still accepting writes' }, db2: { s: 'bad', sub: 'promoted: 2nd leader' }, note: { t: 'Partition ≠ crash → two leaders → divergent data' } }, f: [['dns', 'r1', 'bad', ''], ['dns', 'r2', 'bad', '']] },
    { tag: 'PROBLEM', n: 'Correlation', h: 'Problem: correlated failures',
      p: ['Redundancy assumes independent failures, but many failures are correlated: the same bad deploy or config pushed to all regions; a shared dependency (DNS provider, identity service, control plane) failing; a software bug triggered by the same input everywhere (leap second); a certificate expiring at the same moment on all replicas; the standby lacking capacity because everyone fails over to the same region at once.', 'Mitigate with **staggered deploys** (one region at a time), independent control planes, diverse providers for critical dependencies, capacity reservations, and expiry monitoring.'],
      c: ['warn', 'Redundant copies fail together when they share code, config, dependencies or timing. Stagger and diversify.'],
      o: { db1: { s: '', sub: 'leader' }, db2: { s: '', sub: 'replica' }, r1: { s: 'bad', p: 'bad config v42' }, r2: { s: 'bad', p: 'bad config v42' }, note: { t: 'Same config pushed everywhere → both regions down' } }, f: [] },
    { tag: 'CONCEPT', n: 'Backups', h: 'Backups are not replication',
      p: ['Replication protects against hardware and site loss, but faithfully replicates **mistakes**: a `DELETE` without `WHERE`, a buggy migration, ransomware encryption. **Backups** (point-in-time snapshots plus WAL archiving for point-in-time recovery) let you go back. Follow the **3-2-1** rule: 3 copies, on 2 different media, 1 off-site (and ideally immutable, so an attacker cannot delete them).', 'A backup you have never restored is not a backup: test restores regularly and measure the time it takes (your real RTO).'],
      c: ['key', 'Replication copies mistakes instantly; backups with point-in-time recovery undo them. Test restores.'],
      o: { r1: { s: '', p: null }, r2: { s: '', p: null }, note: { t: 'PITR: base backup + WAL archive → restore to 14:31:59 before the bad DELETE' } } },
    { tag: 'CASE', n: 'Testing', h: 'Case: practising failover',
      p: ['Teams that never fail over in practice discover broken runbooks during real disasters: stale DNS TTLs, missing permissions, standby without enough capacity, applications with hardcoded endpoints. Practise with **game days** and regular planned failovers (some companies switch the primary region monthly), chaos experiments that kill instances, zones and dependencies, and automated DR drills that measure achieved RPO and RTO.'],
      c: ['tip', 'Failover is a feature: exercise it regularly and measure the real RPO and RTO.'],
      o: { r1: { s: 'hot', p: 'planned failover drill' }, r2: { s: 'good', p: 'takes over in 3 min' }, note: { t: 'Monthly drill: measured RTO 3 min, RPO 4 s' } }, f: [['dns', 'r2', 'good', 'all traffic']] },
    { tag: 'CASE', n: 'Zones', h: 'Case: zones first, then regions',
      p: ['Cloud regions contain several **availability zones** (separate data centres with independent power and networking, a few ms apart). Deploying across 3 zones within a region protects against most hardware and data-centre failures with synchronous replication (low latency), so many systems achieve 99.99% within one region. Multi-region adds protection from regional outages and serves global users with lower latency, at much higher complexity (Module 13).'],
      c: ['tip', 'Multi-AZ by default; multi-region when RTO/RPO, regulation or global latency demand it.'],
      o: { note: { t: '3 AZs × sync replication → survives a zone loss with RPO 0' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: redundancy and failover',
      table: [['Concept', 'Takeaway'], ['Availability math', 'Series multiply; parallel 1 − Πunavailability'], ['Active-passive', 'Cold/warm/hot standby'], ['Active-active', 'All serve; headroom; write strategy'], ['RPO / RTO', 'Data loss vs downtime targets'], ['Split brain', 'Quorum/witness + fencing'], ['Backups', 'Undo mistakes; test restores']],
      c: ['key', 'Redundancy works only with independent failures, safe failover and tested recovery.'],
      o: { note: { t: 'Next: graceful degradation.' } } },
  ],
  code: { title: 'PYTHON · AVAILABILITY CALCULATOR', src: `from math import prod

def series(*a):   return prod(a)                       # all must work
def parallel(*a): return 1 - prod(1 - x for x in a)     # any one suffices (independent failures)

lb, app, db = 0.9999, 0.999, 0.9995
single_region = series(lb, parallel(app, app, app), parallel(db, db))
print(f"one region: {single_region:.5%}")               # ≈ 99.99%

two_regions = parallel(single_region, single_region)    # if failover is perfect and failures independent
print(f"two regions: {two_regions:.7%}")

def downtime_per_year(a): return (1 - a) * 365 * 24 * 60   # minutes
print(round(downtime_per_year(0.999)), "min/year at 99.9%")  # ≈ 526` },
  quiz: [
    ['Three components in series each 99.9% available. Overall?', ['99.9%', '≈ 99.7%', '99.99%', '≈ 97%'], 1, '0.999³.'],
    ['What does RPO measure?', ['Downtime allowed', 'How much data (in time) you can afford to lose', 'Requests per operation', 'Replica count'], 1, 'Recovery point.'],
    ['Why is replication not a substitute for backups?', ['It is slower', 'It replicates mistakes like accidental deletes immediately', 'It is cheaper', 'It needs two regions'], 1, 'Mistakes propagate.'],
  ],
},

'graceful-degradation': {
  min: 15, ref: 'Google SRE book (Handling Overload, Addressing Cascading Failures) · SDI1 ch.1',
  learn: ['Classify features as critical or optional', 'Degrade by serving stale data, defaults or reduced quality', 'Use feature flags and kill switches', 'Apply brownouts and priority-based shedding', 'Design static stability: keep working when control planes fail'],
  met: ['Mode', 'Features on', 'Capacity used'],
  nodes: {
    u: { k: 'user', x: 110, y: 260, n: 3, l: 'Users' },
    page: { x: 400, y: 260, l: 'Product page', i: 'doc', sub: 'full experience', w: 180 },
    core: { k: 'db', x: 720, y: 120, l: 'Catalogue + cart', i: 'db', sub: 'critical', w: 190, t2: 'sql' },
    recs: { x: 720, y: 260, l: 'Recommendations', i: 'sparkle', sub: 'optional', w: 190 },
    rev: { x: 720, y: 400, l: 'Reviews', i: 'chat', sub: 'optional', w: 170 },
    note: { k: 'text', x: 400, y: 450, w: 420, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Partial service', h: 'Better a partial answer than none',
      p: ['**Graceful degradation** means that when parts of the system fail or are overloaded, it keeps providing its most important functions at reduced quality, instead of failing completely. A product page without reviews and recommendations is far better than an error page; a search with slightly stale results is better than a timeout.', 'It requires knowing which features are **critical** and which are **optional**, and designing each optional dependency so its failure is invisible or tolerable.'],
      c: ['key', 'Degrade, do not die: keep critical functions working when optional ones fail.'],
      show: ['u', 'page', 'core', 'recs', 'rev', 'note'], o: { note: { t: 'Critical: catalogue, cart, checkout · Optional: recs, reviews, badges' } }, f: [['u', 'page', 'acc2', ''], ['page', 'core', 'good', ''], ['page', 'recs', 'acc2', ''], ['page', 'rev', 'acc2', '']], m: ['normal', 'all', '70%'] },
    { tag: 'CONCEPT', n: 'Classify', h: 'Classify features by criticality',
      p: ['For every page or API, list its dependencies and label each: **critical** (without it the request cannot succeed: price, stock, payment), **important** (degrades noticeably: search ranking), **optional** (nice to have: recommendations, reviews, personalised banners). Each label implies a timeout budget, a fallback and a priority for shedding.', 'Google SRE practice labels requests by criticality (CRITICAL_PLUS, CRITICAL, SHEDDABLE_PLUS, SHEDDABLE) and propagates the label through RPCs so every server knows what to shed first.'],
      c: ['tip', 'Label dependencies and requests by criticality; it drives timeouts, fallbacks and shedding.'],
      table: [['Dependency', 'Criticality', 'Fallback'], ['Catalogue/price', 'Critical', 'Error (cannot sell without price)'], ['Stock', 'Critical', 'Last known + reserve at checkout'], ['Recommendations', 'Optional', 'Popular items (cached)'], ['Reviews', 'Optional', 'Hide section']],
      o: { core: { s: 'good' }, note: { t: 'Criticality labels propagate with each RPC' } } },
    { tag: 'CONCEPT', n: 'Fallback kinds', h: 'Kinds of degradation',
      p: ['**Stale data**: serve the last cached value when the source is down (stale-while-revalidate, `stale-if-error` in HTTP caching). **Defaults**: generic recommendations, default settings. **Reduced quality**: lower video bitrate, smaller result sets, cheaper ranking model, skip spell-correction. **Reduced functionality**: read-only mode (browse but not edit), queue writes for later. **Hidden features**: omit the widget entirely.'],
      c: ['key', 'Stale, default, cheaper, read-only, or hidden: pick per feature in advance.'],
      o: { recs: { s: 'bad', p: 'down → popular items' }, rev: { s: 'hot', p: 'slow → hidden' }, page: { s: 'good', sub: 'degraded, still selling' }, note: { t: 'recs → cached bestsellers · reviews → hidden' } }, f: [['page', 'core', 'good', ''], ['page', 'recs', 'dim', 'fallback']], m: ['degraded', 'critical only', '45%'] },
    { tag: 'SOLUTION', n: 'Flags', h: 'Feature flags and kill switches',
      p: ['**Feature flags** let operators turn features on or off at runtime without a deploy. **Kill switches** are flags for expensive or risky features that can be disabled instantly during incidents (turn off recommendations, disable a heavy export, stop a background job). They must be fast to flip, safe (reviewed and tested), and not depend on the failing system themselves.', 'Pre-plan **degradation levels** (level 1: hide recommendations; level 2: disable search suggestions; level 3: read-only mode) and document when to use each.'],
      c: ['key', 'Kill switches give operators instant, rehearsed ways to shed optional work.'],
      o: { recs: { s: 'dim', p: 'kill switch OFF' }, note: { t: 'Degradation level 2: recs off, autocomplete off, reviews cached' } }, d: ['+ Kill switches', '+ Documented degradation levels'] },
    { tag: 'CONCEPT', n: 'Brownouts', h: 'Brownouts and priority shedding',
      p: ['A **brownout** deliberately disables optional features for a fraction of requests when load rises, smoothly trading quality for capacity (a controller adjusts the percentage to keep latency on target). **Priority shedding** rejects the lowest-criticality requests first when servers are saturated: background prefetch before user-facing reads, free-tier before paid, retries before first attempts.', 'Both keep the most valuable work flowing while capacity is short.'],
      c: ['tip', 'Brownouts dim optional features gradually; priority shedding drops the least valuable requests first.'],
      o: { page: { sub: 'brownout: recs on 40% of requests' }, note: { t: 'Latency above target → reduce optional feature ratio 100% → 40%' } }, m: ['brownout', 'partial', '85% → 70%'] },
    { tag: 'THEORY', n: 'Static stability', h: 'Theory: static stability',
      p: ['AWS designs data planes to be **statically stable**: they keep working with their last known configuration when the control plane (the system that changes configuration, launches instances, updates routes) is impaired. For example, pre-provision enough capacity in each zone that losing a zone does not require launching new instances; cache credentials and config locally with long expiry; do not make the request path depend on the control plane.', 'Failure modes during recovery often come from systems that need to make many control-plane calls at once (autoscaling storms).'],
      c: ['key', 'Keep the data plane working without the control plane: pre-provision, cache config, avoid recovery-time dependencies.'],
      o: { note: { t: 'Zone fails → other zones already have capacity; no new instance launches needed' } } },
    { tag: 'CASE', n: 'Netflix', h: 'Case: degraded streaming',
      p: ['When personalisation services fail, Netflix shows a generic, pre-computed home page instead of an error; when bandwidth is constrained, adaptive bitrate streaming lowers quality rather than stalling; when a region is impaired, traffic is evacuated to others. The guiding principle: the user should be able to press play.'],
      c: ['tip', 'Identify the one thing users must be able to do, and protect it above everything else.'],
      o: { note: { t: 'Personalisation down → generic rows · bandwidth low → lower bitrate' } } },
    { tag: 'CASE', n: 'Read-only', h: 'Case: read-only mode during a database incident',
      p: ['A forum’s primary database fails over and writes are unavailable for 10 minutes. Instead of showing errors everywhere, the app switches to **read-only mode**: reading threads works from replicas and cache, posting shows “temporarily unavailable, your draft is saved locally”. Users experience a minor inconvenience instead of an outage.', 'Design the UI and APIs so read-only mode is a supported state, not an afterthought.'],
      c: ['tip', 'Read-only mode turns a write outage into a degraded experience.'],
      o: { core: { s: 'hot', sub: 'writes unavailable' }, page: { sub: 'read-only mode' }, note: { t: 'Reads from replicas/cache · writes: “saved locally, try again soon”' } } },
    { tag: 'TRADE-OFF', n: 'Test it', h: 'Degraded modes rot unless exercised',
      p: ['Fallback code runs rarely, so it breaks silently: the cached “popular items” key was renamed, the read-only banner was never translated, the kill switch depends on the service it should switch off. Exercise degraded modes deliberately: chaos experiments that make optional dependencies fail or slow, regular game days that flip kill switches in production for a small share of traffic, and alerts on the **degraded request rate** so you know when users are seeing fallbacks.', 'The cost is a little engineering time and occasional reduced quality during tests; the payoff is that degraded modes work when you need them.'],
      c: ['warn', 'Untested fallbacks fail exactly when needed. Inject failures and flip kill switches regularly.'],
      o: { core: { s: '', sub: 'critical' }, page: { sub: 'chaos test: reviews timeout' }, rev: { s: 'bad', p: 'injected 2 s delay' }, note: { t: 'Weekly: inject failures into optional deps · alert on degraded rate > 1%' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: graceful degradation',
      table: [['Concept', 'Takeaway'], ['Criticality', 'Label dependencies and requests'], ['Fallbacks', 'Stale, default, cheaper, read-only, hidden'], ['Kill switches', 'Instant, rehearsed shedding'], ['Brownouts', 'Gradual quality reduction'], ['Static stability', 'Data plane survives control-plane failure'], ['Protect the core', 'The one thing users must do']],
      c: ['key', 'Plan the degraded modes in advance, so failures shrink the product instead of breaking it.'],
      o: { note: { t: 'Next module: operations and architecture.' } } },
  ],
  code: { title: 'PYTHON · DEGRADATION WITH FLAGS, FALLBACKS AND CRITICALITY', src: `FLAGS = flag_client()                                   # runtime flags (cached locally, safe defaults)

def product_page(product_id, user):
    product = catalogue.get(product_id, timeout=0.2)    # critical: no fallback, propagate error
    page = {"product": product}

    if FLAGS.enabled("recommendations", default=True):
        page["recs"] = call_optional(lambda: recs.for_user(user, timeout=0.08),
                                     fallback=lambda: cache.get("popular_items", []))
    if FLAGS.enabled("reviews", default=True):
        page["reviews"] = call_optional(lambda: reviews.top(product_id, timeout=0.05),
                                        fallback=lambda: None)          # hide section
    return page

def call_optional(fn, fallback):
    try:
        return fn()
    except Exception:
        metrics.increment("degraded")
        return fallback()` },
  quiz: [
    ['What is graceful degradation?', ['Restarting quickly', 'Keeping critical functions working at reduced quality when parts fail', 'Adding servers', 'Retrying forever'], 1, 'Partial service.'],
    ['A brownout…', ['Turns off all features', 'Disables optional features for a fraction of requests to save capacity', 'Is a power failure', 'Is a deploy strategy'], 1, 'Gradual.'],
    ['Static stability means…', ['Never changing code', 'The data plane keeps working with last known config when the control plane fails', 'Fixed capacity', 'No autoscaling'], 1, 'AWS principle.'],
  ],
},
};
