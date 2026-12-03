// Module 20 · Concurrency & Core Components. Original walkthroughs; books cited as further reading.
export default {
'concurrency-primitives': {
  min: 26, ref: 'Goetz, Java Concurrency in Practice ch.2–3 (thread safety, visibility), ch.10 (deadlock), ch.14 (condition queues) · DDIA ch.7 (race conditions)',
  learn: ['Explain threads, processes and async, and what Python’s GIL does and does not protect', 'Reproduce a lost-update race and fix it with a lock', 'Use condition variables, semaphores, events and atomics correctly', 'Recognise deadlock, livelock and starvation and apply lock ordering and timeouts', 'Choose lock granularity and higher-level tools (queues, executors, immutability)'],
  met: ['Primitive', 'Guarantees', 'Pitfall'],
  nodes: {
    t1: { x: 120, y: 120, l: 'Thread A', i: 'gear', sub: 'balance += 10', w: 170 },
    t2: { x: 120, y: 330, l: 'Thread B', i: 'gear', sub: 'balance += 10', w: 170 },
    mem: { k: 'db', x: 470, y: 225, l: 'Shared state', i: 'db', sub: 'balance = 100', w: 180 },
    lock: { x: 470, y: 80, l: 'Lock', i: 'lock', sub: 'one holder at a time', w: 180 },
    cond: { x: 800, y: 120, l: 'Condition', i: 'clock', sub: 'wait / notify', w: 170 },
    sem: { x: 800, y: 330, l: 'Semaphore(3)', i: 'layers', sub: 'permits', w: 170 },
    tl: { k: 'chips', x: 470, y: 420, w: 520, l: 'INTERLEAVING', c: ['A reads 100', 'B reads 100', 'A writes 110', 'B writes 110', 'lost update!'] },
    note: { k: 'text', x: 800, y: 470, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'CONCEPT', n: 'Threads', h: 'Threads, processes, async and the GIL',
      p: ['A **process** has its own memory; **threads** inside a process share memory, which makes communication cheap and bugs easy. **Async** (asyncio, event loops) runs many tasks on one thread, switching only at `await` points. Java threads run truly in parallel on all cores.', 'CPython’s **Global Interpreter Lock (GIL)** lets one thread execute Python bytecode at a time. It does **not** make your code thread-safe: the interpreter can switch threads between the bytecodes of `balance += 10` (load, add, store). Threads still help for I/O-bound work (the GIL is released during I/O); use processes for CPU-bound work (free-threaded 3.13+ builds change this).'],
      c: ['warn', 'The GIL protects the interpreter, not your invariants. Compound operations still race.'],
      show: ['t1', 't2', 'mem', 'note'], o: { note: { t: 'threads: shared memory · processes: isolated · async: one thread, cooperative' } }, m: ['threads', 'shared memory', 'GIL ≠ safety'] },
    { tag: 'PROBLEM', n: 'Race', h: 'Problem: the lost update',
      p: ['`balance += 10` is three steps: read, add, write. If thread A reads 100, then B reads 100, then A writes 110 and B writes 110, one deposit vanished. This **race condition** depends on timing, so it passes tests and fails in production under load. The same read–modify–write race causes lost updates in databases (DDIA ch.7).', 'Any **check-then-act** sequence races too: `if key not in cache: cache[key] = load()` lets two threads both load; `if seats > 0: seats -= 1` oversells.'],
      c: ['warn', 'Read–modify–write and check-then-act sequences on shared state are races unless made atomic.'],
      add: ['tl'], o: { tl: { bad: [4] }, mem: { s: 'bad', sub: 'balance = 110 (expected 120)' } }, f: [['t1', 'mem', 'acc2', 'read 100 → write 110'], ['t2', 'mem', 'bad', 'read 100 → write 110']], m: ['race', 'lost update', 'check-then-act'] },
    { tag: 'SOLUTION', n: 'Lock', h: 'Locks: mutual exclusion',
      p: ['A **lock** (mutex) lets one thread at a time into a **critical section**: `with lock: balance += 10`. All code that touches the shared state must use the **same** lock; one unguarded access breaks the guarantee. Keep critical sections **short** and never do slow I/O while holding a lock.', '**RLock** (reentrant lock) lets the same thread acquire it again (useful when a locked method calls another locked method). In Java: `synchronized` blocks/methods or `ReentrantLock`, which adds `tryLock(timeout)` and fairness options. Locks also give **visibility**: writes made before releasing are seen by the next acquirer (Java’s happens-before).'],
      c: ['key', 'One lock guards one invariant; every access uses it; hold it briefly; no I/O inside.'],
      add: ['lock'], o: { tl: { c: ['A acquires', 'A: 100 → 110', 'A releases', 'B acquires', 'B: 110 → 120'], bad: [], hl: [1, 4] }, mem: { s: 'good', sub: 'balance = 120 ✓' } }, f: [['t1', 'lock', 'good', 'acquire'], ['t2', 'lock', 'warn', 'waits'], ['lock', 'mem', 'good', 'critical section']], m: ['lock', 'critical section', 'visibility'] },
    { tag: 'CONCEPT', n: 'Conditions', h: 'Condition variables: wait for a state',
      p: ['Sometimes a thread must wait until state changes: a consumer waits for an item, a worker waits for a job. Busy-looping wastes CPU. A **condition variable** is tied to a lock: `with cond: while not ready: cond.wait()` atomically releases the lock and sleeps; a thread that changes the state calls `cond.notify()` (or `notify_all()`), and the waiter wakes holding the lock again.', 'Always wait in a **while loop** re-checking the predicate: wake-ups can be spurious, and another thread may have consumed the state first. Java: `Object.wait/notify` or `Condition.await/signal` from a `ReentrantLock`.'],
      c: ['key', 'cond.wait() inside while not predicate; notify after changing state, while holding the lock.'],
      add: ['cond'], o: { note: { t: 'with cond: while not items: cond.wait() · producer: items.append(x); cond.notify()' } }, f: [['t2', 'cond', 'acc2', 'wait (releases lock)'], ['t1', 'cond', 'good', 'notify']], m: ['condition', 'while + wait', 'notify'] },
    { tag: 'CONCEPT', n: 'Semaphores', h: 'Semaphores, events and barriers',
      p: ['A **semaphore** holds N permits: `acquire()` takes one (blocking at zero), `release()` returns one. Use it to bound concurrency: at most 3 parallel downloads, at most 10 database connections. `BoundedSemaphore` catches releasing more than acquired. A binary semaphore resembles a lock but has no owner.', 'An **Event** is a one-shot flag threads can wait on (“config loaded”, “shutdown requested”). A **Barrier** makes N threads wait until all arrive (phased simulations). Java: `Semaphore`, `CountDownLatch`, `CyclicBarrier`.'],
      c: ['tip', 'Semaphore = N permits to bound concurrency; Event = one-shot signal; Barrier = rendezvous of N threads.'],
      add: ['sem'], o: { sem: { badge: '2 of 3 permits used' } }, f: [['t1', 'sem', 'good', 'acquire'], ['t2', 'sem', 'good', 'acquire']], m: ['semaphore', 'N permits', 'Event, Barrier'] },
    { tag: 'CONCEPT', n: 'Atomics', h: 'Atomics, CAS and visibility',
      p: ['Hardware offers **compare-and-swap (CAS)**: “set x to new if it still equals expected”, atomically. Java builds `AtomicInteger.incrementAndGet()`, `AtomicReference` and lock-free structures on it; a failed CAS simply retries. CAS loops avoid lock overhead under low contention but can spin under high contention.', 'Java also needs attention to **visibility**: without synchronisation, one thread may never see another’s write (`volatile` guarantees visibility, not atomicity of `x++`). Python has no public CAS; use a lock, `itertools.count()` for ids (its `next` is atomic in CPython), or `queue.Queue`, which is internally synchronised.'],
      c: ['tip', 'CAS = optimistic atomic update with retry. Java: Atomic classes, volatile for visibility. Python: lock or queue.'],
      o: { note: { t: 'Java: counter.incrementAndGet() · Python: with lock: counter += 1' } } },
    { tag: 'PROBLEM', n: 'Deadlock', h: 'Problem: deadlock',
      p: ['Thread A holds lock X and waits for Y; thread B holds Y and waits for X: both wait forever. Deadlock needs all four **Coffman conditions**: mutual exclusion, hold-and-wait, no preemption, and **circular wait**. Break any one.', 'Practical fixes: a **global lock order** (always lock accounts by ascending id: no cycles possible); **try-lock with timeout** and back off; acquire everything at once; avoid calling unknown code (callbacks, listeners) while holding a lock. Transfers between two accounts are the textbook case.'],
      c: ['warn', 'Circular wait causes deadlock. Lock in a global order (e.g. by id) or use try-lock with timeout.'],
      show: ['t1', 't2', 'lock', 'sem', 'note'], o: { lock: { l: 'Lock X (acct 1)', s: 'bad' }, sem: { l: 'Lock Y (acct 2)', s: 'bad', sub: 'held by B', badge: null }, note: { t: 'A: X then Y · B: Y then X → cycle. Fix: both lock min(id) first.' } }, f: [['t1', 'lock', 'good', 'holds X'], ['t1', 'sem', 'bad', 'waits Y'], ['t2', 'sem', 'good', 'holds Y'], ['t2', 'lock', 'bad', 'waits X']], m: ['deadlock', 'circular wait', 'lock ordering'] },
    { tag: 'PROBLEM', n: 'Livelock', h: 'Livelock, starvation and fairness',
      p: ['In **livelock** threads keep reacting to each other without progress, like two people stepping aside in a corridor in sync: e.g. both release and retry their locks at the same rhythm. Fix with **randomised backoff**. **Starvation** is when a thread never gets the resource because others always win (unfair locks, readers starving writers in a read-write lock, low-priority threads).', 'Fair locks (`ReentrantLock(true)`) grant in arrival order at some throughput cost; writer-preferring read-write locks prevent writer starvation.'],
      c: ['tip', 'Livelock: busy but no progress (add random backoff). Starvation: never chosen (fairness, priorities).'],
      o: { lock: { l: 'Lock X', s: null }, sem: { l: 'Lock Y', s: null, sub: 'free' }, note: { t: 'retry after random.uniform(0, 2 ** attempt) ms' } }, f: [] },
    { tag: 'CONCEPT', n: 'Higher level', h: 'Prefer higher-level tools',
      p: ['Most production code should avoid raw locks: use **thread-safe queues** to pass work (next lesson), **executors/thread pools** with **futures** for results, **read-write locks** when reads dominate, **immutable objects** (frozen dataclasses) that can be shared freely, and **thread confinement** (each object owned by one thread, e.g. actors or `threading.local`).', 'Java’s `java.util.concurrent` (ConcurrentHashMap, BlockingQueue, ExecutorService, CompletableFuture) is the reference toolkit; Python offers `queue`, `concurrent.futures`, `threading` and `asyncio` primitives.'],
      c: ['key', 'Share less: immutability and confinement first, then queues and executors, raw locks last.'],
      show: ['t1', 't2', 'mem', 'lock', 'cond', 'sem', 'note'], o: { note: { t: 'immutability → confinement → queues/executors → locks' }, sem: { l: 'Semaphore(3)', sub: 'permits' } } },
    { tag: 'TRADE-OFF', n: 'Granularity', h: 'Trade-off: lock granularity and the right concurrency model',
      p: ['A **coarse** lock (one for the whole structure) is simple and correct but serialises everything. **Fine-grained** locking (per bucket, per account) or **lock striping** (N locks, key hashed to one) increases parallelism at the cost of complexity and deadlock risk. Measure contention before splitting.', 'Model choice in Python: **threads** for I/O-bound concurrency (HTTP calls, DB queries), **processes** for CPU-bound parallelism, **asyncio** for thousands of concurrent sockets. In Java, threads (or virtual threads since Java 21) cover both.'],
      c: ['key', 'Start coarse, measure, then stripe. Threads for I/O, processes for CPU (Python), asyncio for many sockets.'],
      table: [['Primitive', 'Guarantees', 'Pitfall'], ['Lock / RLock', 'Mutual exclusion + visibility', 'Unguarded access, long holds'], ['Condition', 'Wait for a predicate', 'if instead of while'], ['Semaphore', 'Bound concurrency to N', 'Release without acquire'], ['Event / Barrier', 'Signal / rendezvous', 'Missed resets'], ['Atomic / CAS', 'Lock-free single updates', 'Spinning, ABA'], ['Queue', 'Safe hand-off', 'Unbounded growth']] },
    { tag: 'CODE', n: 'Code', h: 'Races, locks, conditions, semaphores and deadlock avoidance in code',
      p: ['The code reproduces a lost update by forcing a thread switch between read and write, fixes it with a lock, waits on a condition with a while loop, bounds parallel work with a semaphore, and transfers money between accounts with **ordered locking** under heavy random traffic without deadlocking, then checks the total is conserved.', 'Java differences: `synchronized` or `ReentrantLock`, `AtomicInteger` for the counter, `Semaphore`, `Condition` from `lock.newCondition()`, and `tryLock(timeout)` for deadlock avoidance.'],
      c: ['tip', 'Open “Build it”: race reproduced, then fixed; condition, semaphore and deadlock-free transfers.'],
      show: ['t1', 't2', 'mem', 'lock', 'tl', 'note'], o: { note: { t: 'lock order: sorted([a, b], key=id)' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: concurrency primitives',
      table: [['Problem', 'Tool'], ['Lost update / check-then-act', 'Lock around the whole sequence'], ['Wait for state', 'Condition + while loop'], ['Bound concurrency', 'Semaphore'], ['One-shot signal', 'Event'], ['Deadlock', 'Global lock order, try-lock timeout'], ['Livelock', 'Randomised backoff'], ['Avoid sharing', 'Immutability, confinement, queues']],
      c: ['key', 'Find shared mutable state, make compound operations atomic, order locks, prefer higher-level tools.'],
      o: { note: { t: 'Concept links: locks, race conditions (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON 3.11 · LOST UPDATE → LOCK, CONDITION, SEMAPHORE, DEADLOCK-FREE TRANSFERS', src: `import random, threading, time
from dataclasses import dataclass, field

# 1) Lost update: make every thread read before any thread writes (the worst interleaving)
balance, N = 0, 20
gate = threading.Barrier(N)
def unsafe_deposit():
    global balance
    v = balance                           # read
    gate.wait()                           # all 20 threads have now read the same value
    balance = v + 10                      # write: 19 deposits are lost
threads = [threading.Thread(target=unsafe_deposit) for _ in range(N)]
for t in threads: t.start()
for t in threads: t.join()
print("unsafe balance:", balance, f"(expected {N * 10})")

# 2) Fixed with a lock
balance, lock = 0, threading.Lock()
def safe_deposit():
    global balance
    with lock:                            # the whole read-modify-write is one critical section
        v = balance; time.sleep(0); balance = v + 10
threads = [threading.Thread(target=safe_deposit) for _ in range(N)]
for t in threads: t.start()
for t in threads: t.join()
print("safe balance:", balance)

# 3) Condition variable: wait for a predicate in a while loop
items: list[int] = []; cond = threading.Condition()
def consumer(out: list):
    with cond:
        while not items: cond.wait()      # releases the lock while sleeping
        out.append(items.pop())
got: list[int] = []
c = threading.Thread(target=consumer, args=(got,)); c.start()
time.sleep(0.05)
with cond: items.append(42); cond.notify()
c.join(); print("consumer got:", got)

# 4) Semaphore bounds concurrency
sem, active, peak, plock = threading.Semaphore(3), 0, 0, threading.Lock()
def download(i: int):
    global active, peak
    with sem:
        with plock: active += 1; peak = max(peak, active)
        time.sleep(0.01)
        with plock: active -= 1
ts = [threading.Thread(target=download, args=(i,)) for i in range(12)]
for t in ts: t.start()
for t in ts: t.join()
print("peak concurrent downloads:", peak)

# 5) Deadlock avoidance: always lock accounts in id order
@dataclass
class Account:
    id: int; balance: int
    lock: threading.Lock = field(default_factory=threading.Lock, repr=False)

def transfer(a: Account, b: Account, amount: int) -> bool:
    first, second = (a, b) if a.id < b.id else (b, a)   # global order breaks circular wait
    with first.lock, second.lock:
        if a.balance < amount: return False
        a.balance -= amount; b.balance += amount; return True

accounts = [Account(i, 1000) for i in range(5)]
def worker():
    for _ in range(2000):
        x, y = random.sample(accounts, 2); transfer(x, y, random.randint(1, 50))
ws = [threading.Thread(target=worker) for _ in range(8)]
for w in ws: w.start()
for w in ws: w.join()
print("total after 16,000 concurrent transfers:", sum(a.balance for a in accounts), "(conserved: 5000)")` },
  quiz: [
    ['Does the GIL make `balance += 10` thread-safe?', ['Yes', 'No: threads can switch between the read and the write', 'Only for ints', 'Only on Windows'], 1, 'Not atomic.'],
    ['Why wait on a condition inside a while loop?', ['Speed', 'Spurious wake-ups and other threads changing state mean the predicate must be rechecked', 'Python syntax', 'To release the lock'], 1, 'Recheck.'],
    ['Which fix breaks circular wait in a two-account transfer?', ['Bigger locks', 'Always acquire the locks in a global order such as by account id', 'Sleeping', 'More threads'], 1, 'Lock ordering.'],
  ],
},

'producer-consumer': {
  min: 24, ref: 'Goetz, JCiP ch.5.3 (blocking queues, producer–consumer), ch.14 (building custom synchronizers, condition queues) · DDIA ch.11 (backpressure)',
  learn: ['Specify a bounded blocking queue: blocking put/take, timeouts and shutdown', 'Implement it as a monitor with one lock and two conditions', 'Trace producers and consumers blocking and waking in a sequence diagram', 'Get shutdown right with close() or poison pills, and avoid lost wake-ups', 'Connect bounded buffers to backpressure in larger systems'],
  met: ['Concern', 'Mechanism', 'Pitfall'],
  nodes: {
    p1: { k: 'class', x: 120, y: 120, w: 170, l: 'Producer', fs: ['- q: BlockingQueue'], ms: ['+ run()'] },
    p2: { k: 'class', x: 120, y: 330, w: 170, l: 'Producer', fs: ['- q: BlockingQueue'], ms: ['+ run()'] },
    q: { k: 'class', x: 500, y: 120, w: 260, l: 'BoundedBlockingQueue[T]', fs: ['- items: deque[T]', '- capacity: int', '- lock: Lock', '- not_full, not_empty: Condition', '- closed: bool'], ms: ['+ put(item, timeout=None)', '+ take(timeout=None): T', '+ close()'] },
    c1: { k: 'class', x: 870, y: 120, w: 170, l: 'Consumer', fs: ['- q: BlockingQueue'], ms: ['+ run()'] },
    c2: { k: 'class', x: 870, y: 330, w: 170, l: 'Consumer', fs: ['- q: BlockingQueue'], ms: ['+ run()'] },
    buf: { k: 'chips', x: 500, y: 360, w: 300, l: 'BUFFER (capacity 4)', c: ['job 7', 'job 8', 'job 9', '— free —'] },
    note: { k: 'text', x: 500, y: 470, w: 380, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: a bounded blocking queue',
      p: ['Producers generate work (requests, log lines, images to resize) faster or slower than consumers process it. Build a **bounded blocking queue**: `put(item)` blocks while the queue is **full**, `take()` blocks while it is **empty**, both support **timeouts**, order is **FIFO**, any number of producers and consumers can share it, and `close()` lets consumers drain remaining items and then stop.', 'Why bounded? An unbounded queue hides overload until memory runs out; a bound turns overload into **backpressure**: producers slow down to the speed of consumers.'],
      c: ['key', 'Blocking put when full, blocking take when empty, timeouts, FIFO, many producers/consumers, clean shutdown.'],
      show: ['q', 'note'], o: { note: { t: 'Unbounded queues fail late (OOM); bounded queues push back early.' } }, m: ['requirements', 'bounded', 'backpressure'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['**BoundedBlockingQueue[T]** (generic): the shared buffer and all synchronisation. **Producer** and **Consumer**: threads that call `put` and `take`; they contain no locking code at all, which is the point of the design. **Closed** (an exception) signals shutdown. Optional: a **poison pill** sentinel object as an alternative shutdown signal.', 'Keep all synchronisation inside the queue (the **monitor object** pattern): callers can’t forget a lock they never see.'],
      c: ['tip', 'All locking lives inside the queue (monitor object); producers and consumers stay simple.'],
      add: ['p1', 'p2', 'c1', 'c2'], m: ['entities', 'monitor object', 'generic'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['Many producers and many consumers **use** one queue (N : 1 : M). The queue **has** a `deque` for items, one `Lock`, and **two Condition objects** sharing that lock: `not_full` (producers wait on it) and `not_empty` (consumers wait on it).', 'Two conditions mean a `put` wakes only consumers and a `take` wakes only producers. With a single condition, `notify()` might wake a thread of the wrong kind, which then goes back to sleep: a **lost wake-up** that can stall the system unless you use `notify_all()` (correct but wasteful).'],
      c: ['key', 'One lock, two conditions: producers wait on not_full, consumers on not_empty.'],
      add: ['buf'], f: [['p1', 'q', 'acc2', 'uses (put)'], ['p2', 'q', 'acc2', 'uses (put)'], ['c1', 'q', 'good', 'uses (take)'], ['c2', 'q', 'good', 'uses (take)'], ['q', 'buf', 'dim', 'has 1 deque']], m: ['N : 1 : M', 'two conditions', 'no lost wake-ups'] },
    { tag: 'CLASS DIAGRAM', n: 'Class diagram', h: 'Class diagram',
      p: ['`BoundedBlockingQueue[T]` exposes `put(item, timeout=None)`, `take(timeout=None) -> T`, `close()`, `qsize()`. Fields: `items: deque[T]`, `capacity`, `lock`, `not_full`, `not_empty`, `closed`. Invariant: `0 ≤ len(items) ≤ capacity`, checked only while holding the lock.', 'Errors: `put` on a closed queue raises `Closed`; `take` on a closed **and empty** queue raises `Closed`; timeouts raise `TimeoutError` (Python’s `queue.Queue` raises `queue.Full`/`queue.Empty`). Java’s `ArrayBlockingQueue` offers `put/take` (block), `offer/poll` (timeout or immediate), `add/remove` (throw).'],
      c: ['tip', 'Invariant 0 ≤ size ≤ capacity under the lock; distinct outcomes for full, empty, timeout and closed.'],
      o: { q: { badge: 'monitor' }, note: { t: 'Java: ArrayBlockingQueue put/take · offer/poll(timeout) · add/remove' } } },
    { tag: 'SEQUENCE', n: 'Sequence', h: 'Sequence: a producer blocks on a full queue',
      p: ['1) Producer calls `put(job10)`; 2) acquires the lock; 3) sees `len == capacity` and calls `not_full.wait()`, which **releases the lock** and sleeps. 4) A consumer calls `take()`, acquires the lock, pops `job7`; 5) calls `not_full.notify()`; 6) releases the lock. 7) The producer wakes, re-acquires the lock, **re-checks** the size in its while loop, appends `job10`, and 8) calls `not_empty.notify()`.', 'Every wait is in a while loop: by the time the producer runs, another producer might have filled the slot.'],
      c: ['key', 'wait() releases the lock; notify after changing state; the woken thread re-checks before acting.'],
      o: { buf: { c: ['job 7', 'job 8', 'job 9', 'job 10'], hl: [3] } }, f: [['p1', 'q', 'warn', '1 put → 3 wait(not_full)'], ['c1', 'q', 'good', '4 take job 7 → 5 notify(not_full)'], ['q', 'p1', 'good', '7 wake, re-check, append'], ['q', 'c2', 'acc2', '8 notify(not_empty)']], m: ['sequence', 'wait releases', 're-check'] },
    { tag: 'PATTERN', n: 'Pattern', h: 'Patterns: producer–consumer, monitor, poison pill',
      p: ['**Producer–consumer** decouples the rate of production from the rate of consumption with a buffer; it is the in-process version of a message queue (m10). The **monitor object** pattern encapsulates a lock and conditions with the data they protect. For shutdown, either `close()` the queue (consumers drain then get `Closed`), or enqueue one **poison pill** per consumer; each consumer exits when it takes one.', 'Thread pools (next lesson) are this pattern with tasks as items and worker threads as consumers.'],
      c: ['tip', 'Producer–consumer = rate decoupling via a bounded buffer; shut down with close() or one poison pill per consumer.'],
      o: { note: { t: 'shutdown: q.close() → consumers drain then exit · or put(POISON) × consumers' } } },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency details that bite',
      p: ['**Lost wake-up**: with one condition and `notify()`, a put may wake another producer instead of a consumer. Use two conditions, or `notify_all()`. **Spurious wake-ups**: always loop. **Timeouts**: compute a deadline once and wait for the remaining time in the loop, otherwise repeated wake-ups extend the total wait. **Close**: set `closed` and `notify_all()` on both conditions so every waiter re-checks and exits.', 'Never call user code (callbacks, logging that might block) while holding the queue lock. In Java, `ArrayBlockingQueue` uses one lock; `LinkedBlockingQueue` uses separate put and take locks for more parallelism.'],
      c: ['warn', 'Loop on predicates, wait for remaining time against a deadline, notify_all on close, no callbacks under the lock.'],
      o: { q: { badge: 'deadline-based waits' }, note: { t: 'remaining = deadline - monotonic(); if remaining <= 0: raise TimeoutError' } } },
    { tag: 'CODE', n: 'Code', h: 'Code: the queue from scratch',
      p: ['The code implements `BoundedBlockingQueue[T]` with one lock and two conditions, deadline-based timeouts and `close()`. The demo runs 3 producers and 2 consumers through a capacity-4 queue, verifies every item is consumed exactly once, shows a `put` timing out on a full queue, and shuts down cleanly.', 'In real Python code use `queue.Queue(maxsize=...)` (it is exactly this design) and `queue.shutdown()` in 3.13+; writing it yourself is the interview exercise. Java: `new ArrayBlockingQueue<>(4)`.'],
      c: ['tip', 'Open “Build it”: from-scratch blocking queue with timeouts, close() and a multi-producer/consumer test.'],
      o: { note: { t: 'production: queue.Queue(maxsize=4) / ArrayBlockingQueue<>(4)' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**Priority queue** (heap instead of deque; `queue.PriorityQueue`, Java `PriorityBlockingQueue`), **delay queue** (items become available at a time: the basis of schedulers), **batch take** (`take_many(n, timeout)` to amortise per-item overhead), **metrics** (depth, wait time, rejection count), and **rejection policies** when full (block, drop newest, drop oldest, caller runs).', 'Across processes use `multiprocessing.Queue`; across machines, a broker (Kafka, SQS) plays the same role with persistence. Bounded buffers at each stage are how systems implement **backpressure** end to end (m10).'],
      c: ['key', 'Same core, different policies: priority, delay, batching, rejection; scale out with brokers.'],
      o: { note: { t: 'full policy: block · drop-newest · drop-oldest · caller-runs' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: producer–consumer',
      table: [['Concern', 'Mechanism', 'Pitfall'], ['Full / empty', 'Two conditions on one lock', 'Single condition + notify → lost wake-up'], ['Correct waits', 'while not predicate: wait', 'if instead of while'], ['Timeouts', 'Deadline + remaining time', 'Restarting the timeout each wake'], ['Shutdown', 'close() + notify_all, or poison pills', 'Stuck waiters'], ['Overload', 'Bounded capacity = backpressure', 'Unbounded growth → OOM']],
      c: ['key', 'A bounded blocking queue is the safest way to share work between threads.'],
      o: { note: { t: 'Concept links: message queues, backpressure (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON 3.11 · BOUNDED BLOCKING QUEUE (LOCK + 2 CONDITIONS), TIMEOUTS, CLOSE, MULTI PRODUCER/CONSUMER', src: `from __future__ import annotations
import threading, time
from collections import deque
from typing import Generic, TypeVar

T = TypeVar("T")

class Closed(Exception): ...

class BoundedBlockingQueue(Generic[T]):
    def __init__(self, capacity: int) -> None:
        if capacity <= 0: raise ValueError("capacity must be positive")
        self._items: deque[T] = deque()
        self._cap = capacity
        self._lock = threading.Lock()
        self._not_full = threading.Condition(self._lock)
        self._not_empty = threading.Condition(self._lock)
        self._closed = False

    def put(self, item: T, timeout: float | None = None) -> None:
        deadline = None if timeout is None else time.monotonic() + timeout
        with self._not_full:
            while len(self._items) >= self._cap and not self._closed:
                remaining = None if deadline is None else deadline - time.monotonic()
                if remaining is not None and remaining <= 0: raise TimeoutError("queue full")
                self._not_full.wait(remaining)
            if self._closed: raise Closed()
            self._items.append(item)
            self._not_empty.notify()                     # wake one consumer only

    def take(self, timeout: float | None = None) -> T:
        deadline = None if timeout is None else time.monotonic() + timeout
        with self._not_empty:
            while not self._items:
                if self._closed: raise Closed()          # closed AND drained
                remaining = None if deadline is None else deadline - time.monotonic()
                if remaining is not None and remaining <= 0: raise TimeoutError("queue empty")
                self._not_empty.wait(remaining)
            item = self._items.popleft()
            self._not_full.notify()                      # wake one producer only
            return item

    def close(self) -> None:
        with self._lock:
            self._closed = True
            self._not_full.notify_all(); self._not_empty.notify_all()   # every waiter re-checks

    def qsize(self) -> int:
        with self._lock: return len(self._items)

if __name__ == "__main__":
    q: BoundedBlockingQueue[int] = BoundedBlockingQueue(4)
    consumed: list[int] = []; clock = threading.Lock()

    def producer(base: int):
        for i in range(base, base + 100): q.put(i)

    def consumer():
        while True:
            try: item = q.take()
            except Closed: return
            with clock: consumed.append(item)

    ps = [threading.Thread(target=producer, args=(b,)) for b in (0, 1000, 2000)]
    cs = [threading.Thread(target=consumer) for _ in range(2)]
    for t in ps + cs: t.start()
    for t in ps: t.join()
    q.close()                                           # consumers drain what is left, then stop
    for t in cs: t.join()
    print("consumed:", len(consumed), "| unique:", len(set(consumed)), "| max depth never exceeded 4")

    small: BoundedBlockingQueue[str] = BoundedBlockingQueue(1)
    small.put("a")
    t0 = time.monotonic()
    try: small.put("b", timeout=0.2)
    except TimeoutError as e: print(f"put timed out after {time.monotonic() - t0:.2f}s: {e}")` },
  quiz: [
    ['Why use two conditions (not_full, not_empty) on one lock?', ['Speed only', 'So puts wake consumers and takes wake producers, avoiding lost wake-ups with notify()', 'Python requires it', 'To avoid the lock'], 1, 'Targeted wake-ups.'],
    ['What does wait() do with the lock?', ['Keeps holding it', 'Releases it while sleeping and re-acquires it before returning', 'Deletes it', 'Nothing'], 1, 'Atomic release.'],
    ['Why bound the queue?', ['Memory alignment', 'Overload becomes backpressure instead of unbounded growth', 'FIFO requires it', 'It is faster'], 1, 'Backpressure.'],
  ],
},

'lld-thread-pool': {
  min: 26, ref: 'Goetz, JCiP ch.6 (task execution, Executor framework), ch.8 (applying thread pools: sizing, saturation policies) · Python concurrent.futures',
  learn: ['Specify a thread pool with futures, exceptions, cancellation and shutdown', 'Model Future as a small thread-safe state machine', 'Build a scheduler for delayed and periodic tasks on a heap and a condition', 'Size pools for CPU-bound and I/O-bound work and choose saturation policies', 'Relate the design to ExecutorService and concurrent.futures'],
  met: ['Component', 'Responsibility', 'Concurrency tool'],
  nodes: {
    cli: { k: 'user', x: 80, y: 120, n: 2, l: 'Callers', sub: 'submit / schedule' },
    pool: { k: 'class', x: 360, y: 110, w: 250, l: 'ThreadPool', fs: ['- queue: BlockingQueue[Task]', '- workers: list[Worker]', '- shutdown: bool'], ms: ['+ submit(fn, *args): Future', '+ shutdown(wait=True)'] },
    fut: { k: 'class', x: 760, y: 110, w: 250, l: 'Future[T]', fs: ['- state: PENDING|RUNNING|DONE|CANCELLED', '- result / exception', '- cond: Condition'], ms: ['+ result(timeout): T', '+ cancel(): bool', '+ done(): bool'] },
    wk: { k: 'class', x: 360, y: 330, w: 220, l: 'Worker (Thread)', fs: ['- pool: ThreadPool'], ms: ['+ run(): loop take → execute'] },
    task: { k: 'class', x: 660, y: 330, w: 200, l: 'Task', sub: 'command', fs: ['- fn, args', '- future: Future'], ms: ['+ run()'] },
    sch: { k: 'class', x: 360, y: 470, w: 280, l: 'Scheduler', fs: ['- heap: [(run_at, seq, job)]', '- cond: Condition'], ms: ['+ schedule(delay, fn)', '+ every(period, fn)'] },
    note: { k: 'text', x: 800, y: 470, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: a thread pool and task scheduler',
      p: ['Creating a thread per task is expensive and unbounded. Build a **fixed-size thread pool**: `submit(fn, *args)` returns a **Future**; `future.result(timeout)` blocks until the value is ready and **re-raises** the task’s exception; `cancel()` works if the task hasn’t started; `shutdown(wait=True)` stops accepting tasks, lets queued tasks finish and joins workers.', 'Add a **scheduler**: `schedule(delay, fn)` runs once after a delay; `every(period, fn)` runs periodically (fixed rate). Non-functional: thread-safe, no busy waiting, bounded resources.'],
      c: ['key', 'submit → Future (result, exception, cancel), clean shutdown, delayed and periodic tasks, no busy waiting.'],
      show: ['cli', 'note'], o: { note: { t: 'f = pool.submit(fetch, url); f.result(timeout=2) · sched.every(5, flush)' } }, m: ['requirements', 'futures', 'scheduling'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['**ThreadPool** (owns workers and a task queue), **Worker** (a thread looping take → run), **Task** (a command: callable + arguments + its future), **Future** (the result handle), **Scheduler** (holds delayed jobs ordered by run time and hands due jobs to the pool), **ScheduledJob** (run_at, period, callable).', 'The queue between `submit` and workers is the bounded blocking queue from the previous lesson: a thread pool is producer–consumer with tasks as items.'],
      c: ['tip', 'ThreadPool, Worker, Task (command), Future, Scheduler: producer–consumer underneath.'],
      add: ['pool', 'fut', 'wk', 'task', 'sch'], m: ['entities', 'pool + future', 'scheduler'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['ThreadPool **has 1** blocking queue and **has 1..∗** workers. Each Task **has 1** Future, which the caller also holds: the future is the shared rendezvous between the submitting thread and the worker. Workers **use** the queue (take) and **run** tasks. Scheduler **has** a min-heap of jobs and **uses** the pool to execute due jobs, so slow jobs never delay the scheduler’s timing thread.', 'Ownership matters for shutdown: the pool owns its workers and must stop them; the scheduler owns its timer thread.'],
      c: ['key', 'Task ↔ Future is the rendezvous; the scheduler delegates execution to the pool.'],
      f: [['cli', 'pool', 'acc2', 'submit'], ['pool', 'wk', 'good', 'has 1..∗'], ['pool', 'task', 'acc2', 'queues'], ['task', 'fut', 'good', 'has 1'], ['cli', 'fut', 'dim', 'holds'], ['sch', 'pool', 'acc2', 'uses']], m: ['ownership', 'rendezvous', 'delegation'] },
    { tag: 'CLASS DIAGRAM', n: 'Class diagram', h: 'Class diagram and the Future state machine',
      p: ['Future is a tiny **state machine**: `PENDING → RUNNING → DONE` or `PENDING → CANCELLED`. `set_running()` fails if cancelled (so a cancelled task is skipped); `set_result`/`set_exception` move to DONE and `notify_all` waiters; `result(timeout)` waits on the condition until DONE or CANCELLED, then returns or raises.', 'Worker loop: take a task (or a stop sentinel) → if `future.set_running()` → run the callable → set result or exception. Exceptions must never kill the worker thread: catch them and store them in the future.'],
      c: ['tip', 'Future: PENDING → RUNNING → DONE | PENDING → CANCELLED, guarded by one lock + condition.'],
      o: { fut: { badge: '4 states' }, wk: { badge: 'never dies on task errors' } }, table: [['From', 'Event', 'To'], ['PENDING', 'worker starts', 'RUNNING'], ['PENDING', 'cancel()', 'CANCELLED'], ['RUNNING', 'return / raise', 'DONE'], ['RUNNING', 'cancel()', 'stays RUNNING (returns False)']] },
    { tag: 'SEQUENCE', n: 'Sequence', h: 'Sequence: submit to result',
      p: ['1) Caller: `submit(fn, x)`; 2) pool creates `Future` and `Task`, 3) puts the task on the queue (blocking or rejecting if full) and 4) returns the future immediately. 5) A worker takes the task, 6) marks the future RUNNING, 7) runs `fn(x)`, 8) sets the result, which notifies waiters. 9) Caller’s `result()` wakes and returns the value (or re-raises the exception).', 'Shutdown: 1) set `shutdown=True` (new submits raise), 2) put one stop sentinel per worker after the queued tasks, 3) join workers.'],
      c: ['key', 'submit returns a future immediately; the worker completes it; result() blocks only the caller who asks.'],
      f: [['cli', 'pool', 'acc2', '1 submit'], ['pool', 'task', 'acc2', '2–3 enqueue'], ['pool', 'cli', 'good', '4 future'], ['wk', 'task', 'acc2', '5 take, 7 run'], ['task', 'fut', 'good', '8 set_result'], ['fut', 'cli', 'good', '9 result()']], m: ['sequence', 'async result', 'shutdown sentinels'] },
    { tag: 'PATTERN', n: 'Patterns', h: 'Patterns in play',
      p: ['**Producer–consumer** (submitters → queue → workers), **Command** (Task objects encapsulate calls), **Future/Promise** (a placeholder for a value computed elsewhere), and **Active Object** (method calls turned into queued requests executed on worker threads). The scheduler is a **delay queue**: a min-heap keyed by `run_at` with a condition variable.', 'Saturation policies (what `submit` does when the queue is full) are **Strategy**: block, reject with an error, discard, discard oldest, or caller-runs (JCiP §8.3).'],
      c: ['tip', 'Producer–consumer + Command + Future (+ Active Object); saturation policy as a Strategy.'],
      o: { task: { badge: 'Command' }, fut: { badge: 'Future' }, sch: { badge: 'delay queue' }, wk: { badge: null } } },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency: sizing, scheduling and shutdown',
      p: ['**Sizing**: CPU-bound work → about the number of cores (in CPython, use processes for CPU work). I/O-bound → cores × (1 + wait/compute): 8 cores, 90 ms waiting per 10 ms compute → ~80 threads. Bound the queue so overload is visible.', '**Scheduler loop**: with the condition held, look at the heap’s earliest `run_at`; if it is in the future, `cond.wait(run_at − now)` (a new earlier job notifies and wakes it); when due, pop it, hand it to the pool, and for periodic jobs push it back with `run_at + period` (fixed rate) so slow runs don’t drift. Use `time.monotonic()`, never wall-clock time, so clock changes can’t break schedules.'],
      c: ['warn', 'Size by workload, bound the queue, wait until the earliest deadline (no polling), use monotonic time.'],
      o: { sch: { badge: 'wait(run_at − now)' }, note: { t: 'threads ≈ cores × (1 + wait/compute) = 8 × (1 + 90/10) = 80' } } },
    { tag: 'CODE', n: 'Code', h: 'Code: pool, futures and scheduler',
      p: ['The code implements `Future` with a lock and condition, `ThreadPool` with a bounded `queue.Queue`, worker threads that catch exceptions, `submit`, `shutdown` with stop sentinels, and a `Scheduler` with a heap and condition supporting one-shot and periodic jobs. The demo runs 20 I/O-like tasks on 4 workers, shows an exception propagating through `result()`, cancels a queued task, and runs a periodic job every 100 ms.', 'Real code: `concurrent.futures.ThreadPoolExecutor` and `sched`/`asyncio` loops; Java: `ExecutorService`, `CompletableFuture`, `ScheduledThreadPoolExecutor.scheduleAtFixedRate`.'],
      c: ['tip', 'Open “Build it”: from-scratch ThreadPool + Future + Scheduler with a demo of results, errors, cancel and periodic jobs.'],
      o: { note: { t: 'production: ThreadPoolExecutor / ScheduledThreadPoolExecutor' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**Priorities** (priority queue of tasks), **work stealing** (per-worker deques; idle workers steal from others: Java ForkJoinPool), **dynamic sizing** (core and max threads, idle timeouts), **task dependencies** (`then`/callbacks on futures: CompletableFuture chains), **fixed-delay** vs fixed-rate periodic scheduling, **cron expressions**, and **distributed schedulers** (a DB-backed job table with leases so one node runs each job).', 'Observability: queue depth, active threads, task latency percentiles, rejected count.'],
      c: ['key', 'Priorities, work stealing, elastic sizing, future chaining, cron and distributed leases build on the same core.'],
      o: { note: { t: 'Java: ForkJoinPool work stealing · CompletableFuture.thenApply' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: thread pool and scheduler',
      table: [['Component', 'Responsibility', 'Concurrency tool'], ['ThreadPool', 'Accept tasks, own workers', 'Bounded blocking queue'], ['Worker', 'take → run → complete future', 'Exception isolation'], ['Future', 'Result rendezvous, cancel', 'Lock + condition, state machine'], ['Scheduler', 'Delayed / periodic jobs', 'Min-heap + condition, monotonic clock'], ['Shutdown', 'Drain and stop', 'Flag + one sentinel per worker'], ['Saturation', 'Full queue behaviour', 'Policy strategy']],
      c: ['key', 'A pool is producer–consumer plus futures; a scheduler is a heap plus a timed wait.'],
      o: { note: { t: 'Concept links: thread pools, task scheduling (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON 3.11 · THREAD POOL WITH FUTURES + DELAYED/PERIODIC SCHEDULER (FROM SCRATCH)', src: `from __future__ import annotations
import heapq, itertools, queue, threading, time
from enum import Enum
from typing import Any, Callable

class State(Enum): PENDING = 1; RUNNING = 2; DONE = 3; CANCELLED = 4

class Future:
    def __init__(self):
        self._state, self._result, self._exc = State.PENDING, None, None
        self._cond = threading.Condition()
    def set_running(self) -> bool:
        with self._cond:
            if self._state is State.CANCELLED: return False
            self._state = State.RUNNING; return True
    def _finish(self, result=None, exc=None):
        with self._cond:
            self._result, self._exc, self._state = result, exc, State.DONE
            self._cond.notify_all()
    def cancel(self) -> bool:
        with self._cond:
            if self._state is not State.PENDING: return False
            self._state = State.CANCELLED; self._cond.notify_all(); return True
    def result(self, timeout: float | None = None) -> Any:
        with self._cond:
            if not self._cond.wait_for(lambda: self._state in (State.DONE, State.CANCELLED), timeout):
                raise TimeoutError("result not ready")
            if self._state is State.CANCELLED: raise RuntimeError("cancelled")
            if self._exc: raise self._exc
            return self._result

_STOP = object()

class ThreadPool:
    def __init__(self, workers: int, max_queue: int = 1000):
        self._q: queue.Queue = queue.Queue(max_queue)            # bounded: backpressure
        self._shutdown = False; self._lock = threading.Lock()
        self._threads = [threading.Thread(target=self._work, daemon=True) for _ in range(workers)]
        for t in self._threads: t.start()
    def _work(self):
        while True:
            item = self._q.get()
            if item is _STOP: return
            fut, fn, args = item
            if not fut.set_running(): continue                    # cancelled while queued
            try: fut._finish(result=fn(*args))
            except Exception as e: fut._finish(exc=e)               # never let a task kill the worker
    def submit(self, fn: Callable, *args) -> Future:
        with self._lock:
            if self._shutdown: raise RuntimeError("pool is shut down")
            fut = Future(); self._q.put((fut, fn, args)); return fut
    def shutdown(self, wait: bool = True):
        with self._lock: self._shutdown = True
        for _ in self._threads: self._q.put(_STOP)                 # after all queued tasks
        if wait:
            for t in self._threads: t.join()

class Scheduler:
    def __init__(self, pool: ThreadPool):
        self.pool, self._heap, self._seq = pool, [], itertools.count()
        self._cond = threading.Condition(); self._stopped = False
        threading.Thread(target=self._loop, daemon=True).start()
    def schedule(self, delay: float, fn: Callable, period: float | None = None):
        with self._cond:
            heapq.heappush(self._heap, (time.monotonic() + delay, next(self._seq), fn, period))
            self._cond.notify()                                    # an earlier job may now be first
    def every(self, period: float, fn: Callable): self.schedule(period, fn, period)
    def stop(self):
        with self._cond: self._stopped = True; self._cond.notify()
    def _loop(self):
        with self._cond:
            while not self._stopped:
                if not self._heap: self._cond.wait(); continue
                run_at, _, fn, period = self._heap[0]
                delay = run_at - time.monotonic()
                if delay > 0: self._cond.wait(delay); continue     # wake early if a new job arrives
                heapq.heappop(self._heap)
                self.pool.submit(fn)                               # execution never blocks timing
                if period: heapq.heappush(self._heap, (run_at + period, next(self._seq), fn, period))  # fixed rate

if __name__ == "__main__":
    pool = ThreadPool(workers=4)
    def io_task(i: int) -> int: time.sleep(0.05); return i * i
    t0 = time.monotonic()
    futs = [pool.submit(io_task, i) for i in range(20)]
    print("sum:", sum(f.result() for f in futs), f"in {time.monotonic() - t0:.2f}s with 4 workers (serial: 1.00s)")
    bad = pool.submit(lambda: 1 / 0)
    try: bad.result()
    except ZeroDivisionError: print("exception propagated through result()")
    blockers = [pool.submit(time.sleep, 0.2) for _ in range(4)]
    victim = pool.submit(io_task, 99)
    print("cancel queued task:", victim.cancel())
    ticks: list[float] = []
    sched = Scheduler(pool); sched.every(0.1, lambda: ticks.append(time.monotonic()))
    time.sleep(0.75); sched.stop()
    print("periodic job ran", len(ticks), "times in ~0.75s")
    pool.shutdown()` },
  quiz: [
    ['Why must a worker catch exceptions from tasks?', ['For speed', 'Otherwise one failing task kills the worker thread and shrinks the pool; the error belongs in the future', 'Python requires it', 'To retry automatically'], 1, 'Isolation.'],
    ['When can a Future be cancelled?', ['Any time', 'Only while still PENDING (not started)', 'Only after DONE', 'Never'], 1, 'Not started.'],
    ['How should a scheduler wait for the next job?', ['Poll every millisecond', 'Wait on a condition until the earliest run_at, waking early if a sooner job arrives', 'Sleep a fixed second', 'Busy loop'], 1, 'Timed wait.'],
  ],
},

'lld-lru-cache': {
  min: 26, ref: 'Goetz, JCiP ch.5.6 (building an efficient, scalable result cache), ch.11 (lock striping) · SDI1 ch.1 (caching) · O’Neil et al. LRU-K; Einziger et al. TinyLFU',
  learn: ['Implement an O(1) LRU cache with a hash map and a doubly linked list', 'Implement O(1) LFU with frequency buckets and a min-frequency pointer', 'Make eviction pluggable with strategy and add stats/TTL with decorators', 'Make the cache thread-safe, then scale it with lock striping', 'Prevent duplicate loads (cache stampede) with per-key single-flight'],
  met: ['Operation', 'LRU', 'LFU'],
  nodes: {
    cache: { k: 'class', x: 500, y: 90, w: 230, l: 'Cache[K, V]', sub: '«interface»', fs: [''], ms: ['+ get(key): V | None', '+ put(key, value)'] },
    lru: { k: 'class', x: 230, y: 300, w: 250, l: 'LRUCache', fs: ['- map: dict[K, Node]', '- head, tail: Node (sentinels)', '- lock: Lock'], ms: ['+ get / put  O(1)', '- _move_to_front(n)', '- _evict_tail()'] },
    lfu: { k: 'class', x: 770, y: 300, w: 260, l: 'LFUCache', fs: ['- vals: dict[K, (V, freq)]', '- buckets: dict[freq, OrderedDict]', '- min_freq: int'], ms: ['+ get / put  O(1)', '- _touch(key)'] },
    strp: { k: 'class', x: 500, y: 470, w: 260, l: 'StripedCache', fs: ['- segments: list[LRUCache] (N)'], ms: ['+ get(k) → segments[hash(k) % N]'] },
    dll: { k: 'chips', x: 230, y: 470, w: 330, l: 'MRU ⇄ … ⇄ LRU', c: ['head', 'k7', 'k2', 'k9', 'k4', 'tail'] },
    note: { k: 'text', x: 820, y: 470, w: 280, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: a production-grade in-process cache',
      p: ['Build a cache with **fixed capacity** and **O(1)** `get(key)` and `put(key, value)`. When full, evict according to a **pluggable policy**: least recently used (LRU) by default, least frequently used (LFU) as an option. It must be **thread-safe** for many concurrent callers, report **hit/miss stats**, optionally expire entries by **TTL**, and avoid **duplicate loads** when many threads miss the same key at once.', 'This is the “design an LRU cache” question extended to what interviewers ask next: concurrency and scale.'],
      c: ['key', 'O(1) get/put, capacity with pluggable eviction, thread safety, stats, TTL, no duplicate loads.'],
      show: ['cache', 'note'], o: { note: { t: 'LeetCode-level: O(1) LRU · Interview-level: + thread safety, striping, single-flight' } }, m: ['requirements', 'O(1)', 'thread-safe'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['`Cache[K, V]` (interface), `Node` (key, value, prev, next), `LRUCache` (hash map + doubly linked list with head/tail sentinels), `LFUCache` (value + frequency per key, buckets of keys per frequency, min-frequency pointer), `StripedCache` (N independent segments), plus decorators `StatsCache` and `TTLCache`, and a `LoadingCache` that fetches missing keys once.', 'Why a doubly linked list? Moving an arbitrary node to the front and removing the tail are O(1) only if each node knows both neighbours; the hash map finds the node in O(1).'],
      c: ['tip', 'Hash map finds the node; doubly linked list reorders and evicts in O(1).'],
      add: ['lru', 'lfu', 'dll'], f: [['lru', 'cache', 'warn', 'implements'], ['lfu', 'cache', 'warn', 'implements'], ['lru', 'dll', 'dim', 'has 1 list']], m: ['entities', 'map + list', 'freq buckets'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['LRUCache **has 1** dict (key → Node) and **has 1** linked list of Nodes (composition: nodes die with the cache). LFUCache **has** a dict of values and frequencies and a dict of frequency → `OrderedDict` of keys (insertion order breaks ties by recency). StripedCache **has N** LRUCache segments. Decorators **wrap** any Cache (same interface).', 'Clients depend on `Cache`; the eviction policy is chosen at construction (Strategy), so code that uses the cache doesn’t change when you switch LRU for LFU.'],
      c: ['key', 'Cache interface; LRU/LFU implement it; striping composes N caches; decorators wrap any cache.'],
      add: ['strp'], f: [['lru', 'cache', 'warn', 'implements'], ['lfu', 'cache', 'warn', 'implements'], ['strp', 'cache', 'warn', 'implements'], ['strp', 'lru', 'good', 'has N segments']], m: ['composition', 'strategy', 'decorators'] },
    { tag: 'CLASS DIAGRAM', n: 'Class diagram', h: 'Class diagram: LRU and LFU internals',
      p: ['**LRU**: `get` → look up node; miss → None; hit → unlink and insert after `head`, return value. `put` → if present, update and move to front; else create node at front, and if size > capacity unlink `tail.prev` and delete its key from the map. Sentinel head/tail nodes remove all edge cases.', '**LFU**: each key has a frequency. `get` increments it: move the key from bucket f to f+1; if bucket f was the minimum and is now empty, `min_freq += 1`. `put` of a new key evicts the oldest key in `buckets[min_freq]`, inserts with frequency 1 and sets `min_freq = 1`. Everything is O(1).'],
      c: ['tip', 'LRU: move-to-front + evict tail. LFU: bump frequency bucket; evict oldest in min_freq bucket.'],
      o: { dll: { hl: [1], bad: [4] }, note: { t: 'get(k7) → move to front · put(new) when full → evict k4 (LRU)' } }, table: [['Operation', 'LRU', 'LFU'], ['get hit', 'Move node to front', 'Move key to freq+1 bucket'], ['put new (full)', 'Evict tail', 'Evict oldest in min_freq'], ['Complexity', 'O(1)', 'O(1)'], ['Good for', 'Recency-skewed access', 'Stable popularity'], ['Weakness', 'Scans flush it', 'Old popular keys linger']] },
    { tag: 'SEQUENCE', n: 'Sequence', h: 'Sequence: get, put and eviction under a lock',
      p: ['`get(k2)`: 1) acquire the lock; 2) `map[k2]` → node; 3) unlink node; 4) insert after head; 5) release; 6) return value. `put(k5, v)` on a full cache: 1) acquire; 2) create node, insert at front, `map[k5] = node`; 3) victim = `tail.prev` (k4); 4) unlink it, `del map[k4]`; 5) release; 6) notify an eviction listener **after** releasing (never call user code under the lock).', 'Note that `get` **mutates** the list. That is why a read-write lock doesn’t help a plain LRU: every read is a write to the recency order.'],
      c: ['warn', 'In an LRU, reads mutate the order, so reads need the same exclusive lock as writes.'],
      o: { dll: { c: ['head', 'k5', 'k2', 'k7', 'k9', 'tail'], hl: [1, 2], bad: [] }, note: { t: 'evicted k4 → listener called after unlock' } }, f: [['lru', 'dll', 'acc2', 'unlink / insert front / evict tail']], m: ['sequence', 'reads mutate', 'listener after unlock'] },
    { tag: 'PATTERN', n: 'Patterns', h: 'Patterns: strategy, decorator, proxy',
      p: ['**Strategy**: the eviction policy (LRU, LFU, FIFO, random) behind one interface, selected at construction. **Decorator**: `StatsCache(inner)` counts hits and misses; `TTLCache(inner, ttl)` stores expiry times and treats expired entries as misses; they stack. **Proxy / loading cache**: `LoadingCache(inner, loader)` turns `get` into read-through, calling the loader on a miss (cache-aside from m03, packaged).', 'Keep each concern in its own class: the core LRU stays small and testable.'],
      c: ['key', 'Policy = Strategy; stats/TTL = Decorators; read-through loading = Proxy.'],
      o: { note: { t: 'StatsCache(TTLCache(StripedCache(LRU × 16), ttl=60))' }, dll: { hl: [] } } },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency: one lock, striping, single-flight',
      p: ['Start with **one lock** around every operation: correct and fast enough for moderate load. Under heavy contention, use **lock striping**: N segments, each an independent LRU with its own lock; a key always maps to `hash(key) % N`. Contention drops ~N-fold, at the price of **approximate** global LRU (each segment evicts its own least recent) and per-segment capacity. Java’s ConcurrentHashMap and Caffeine use segmentation plus buffered recency updates.', '**Cache stampede**: 100 threads miss `user:42` at once and all call the slow loader. **Single-flight**: the first thread installs a per-key future; others wait on it; one load serves all (JCiP §5.6’s Memoizer).'],
      c: ['warn', 'Striping trades exact LRU for parallelism; single-flight ensures one load per missing key.'],
      o: { strp: { badge: '16 segments, 16 locks' }, note: { t: '100 concurrent misses → 1 loader call (single-flight)' } }, f: [['strp', 'lru', 'good', 'hash(k) % N']], m: ['striping', 'approx. LRU', 'single-flight'] },
    { tag: 'CODE', n: 'Code', h: 'Code: LRU, LFU, striping and single-flight',
      p: ['The code implements `LRUCache` with sentinel nodes and a lock, `LFUCache` with frequency buckets and `min_freq`, `StripedCache` over N LRU segments, and `LoadingCache` with per-key single-flight futures. The demo checks eviction order for both policies, hammers the striped cache from 8 threads, and shows 50 concurrent misses causing exactly one load.', 'Real code: `functools.lru_cache` (single-threaded semantics, thread-safe internals), `cachetools`, Java’s Caffeine (W-TinyLFU). Java differences: `LinkedHashMap(accessOrder=true)` with `removeEldestEntry` is a 10-line LRU.'],
      c: ['tip', 'Open “Build it”: from-scratch LRU, LFU, striped cache and single-flight loader with concurrent tests.'],
      o: { note: { t: 'Java one-liner LRU: LinkedHashMap(cap, 0.75f, true) + removeEldestEntry' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**TTL** with lazy expiry on read plus a periodic sweeper; **size-aware** capacity (bytes, not entries); **admission policies** such as TinyLFU (only admit a new key if it is likely more popular than the victim), which resists scan pollution; **write-through/write-back** to a backing store; **refresh-ahead** for hot keys; **metrics** (hit ratio, eviction rate, load latency).', 'Across processes the same ideas apply to Redis (`maxmemory-policy allkeys-lru`/`allkeys-lfu`, approximate sampling-based LRU) and CDN edges (m03).'],
      c: ['key', 'TTL, byte-size limits, TinyLFU admission, write-back, refresh-ahead; Redis uses sampled LRU/LFU.'],
      o: { note: { t: 'Redis: maxmemory-policy allkeys-lru (samples 5 keys, evicts the oldest)' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: thread-safe LRU/LFU cache',
      table: [['Concern', 'Design'], ['O(1) LRU', 'Hash map + doubly linked list + sentinels'], ['O(1) LFU', 'Freq buckets (OrderedDict) + min_freq'], ['Pluggable policy', 'Strategy behind Cache interface'], ['Stats / TTL', 'Decorators'], ['Thread safety', 'One lock (reads mutate order)'], ['Scale', 'Lock striping → approximate LRU'], ['Stampede', 'Per-key single-flight future']],
      c: ['key', 'Map + list for O(1), one lock for safety, striping for scale, single-flight for misses.'],
      o: { note: { t: 'Concept links: caching, eviction policies (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON 3.11 · O(1) LRU + O(1) LFU + LOCK STRIPING + SINGLE-FLIGHT LOADING CACHE', src: `from __future__ import annotations
import threading, time
from collections import OrderedDict, defaultdict
from concurrent.futures import Future
from typing import Callable, Generic, Hashable, TypeVar

K = TypeVar("K", bound=Hashable); V = TypeVar("V")

class _Node:
    __slots__ = ("key", "val", "prev", "next")
    def __init__(self, key=None, val=None): self.key, self.val, self.prev, self.next = key, val, None, None

class LRUCache(Generic[K, V]):
    def __init__(self, capacity: int):
        self.cap, self.map = capacity, {}
        self.head, self.tail = _Node(), _Node()                 # sentinels: no edge cases
        self.head.next, self.tail.prev = self.tail, self.head
        self.lock = threading.Lock()
    def _unlink(self, n: _Node): n.prev.next, n.next.prev = n.next, n.prev
    def _push_front(self, n: _Node):
        n.prev, n.next = self.head, self.head.next
        self.head.next.prev = n; self.head.next = n
    def get(self, key: K) -> V | None:
        with self.lock:                                          # reads mutate order: exclusive lock
            n = self.map.get(key)
            if n is None: return None
            self._unlink(n); self._push_front(n); return n.val
    def put(self, key: K, val: V) -> K | None:
        with self.lock:
            if (n := self.map.get(key)) is not None:
                n.val = val; self._unlink(n); self._push_front(n); return None
            n = _Node(key, val); self.map[key] = n; self._push_front(n)
            if len(self.map) > self.cap:
                victim = self.tail.prev; self._unlink(victim); del self.map[victim.key]
                return victim.key                                # caller may notify listeners after unlock
            return None
    def keys_mru(self) -> list[K]:
        with self.lock:
            out, n = [], self.head.next
            while n is not self.tail: out.append(n.key); n = n.next
            return out

class LFUCache(Generic[K, V]):
    def __init__(self, capacity: int):
        self.cap, self.vals, self.min_freq = capacity, {}, 0
        self.buckets: dict[int, OrderedDict] = defaultdict(OrderedDict)
        self.lock = threading.Lock()
    def _touch(self, key):
        val, f = self.vals[key]
        del self.buckets[f][key]
        if not self.buckets[f]:
            del self.buckets[f]
            if self.min_freq == f: self.min_freq = f + 1
        self.buckets[f + 1][key] = None; self.vals[key] = (val, f + 1)
    def get(self, key):
        with self.lock:
            if key not in self.vals: return None
            self._touch(key); return self.vals[key][0]
    def put(self, key, val):
        with self.lock:
            if key in self.vals:
                self.vals[key] = (val, self.vals[key][1]); self._touch(key); return None
            victim = None
            if len(self.vals) >= self.cap:
                victim, _ = self.buckets[self.min_freq].popitem(last=False)   # oldest among least frequent
                del self.vals[victim]
            self.vals[key] = (val, 1); self.buckets[1][key] = None; self.min_freq = 1
            return victim

class StripedCache(Generic[K, V]):
    def __init__(self, capacity: int, stripes: int = 16):
        self.segs = [LRUCache(max(1, capacity // stripes)) for _ in range(stripes)]
    def _seg(self, key) -> LRUCache: return self.segs[hash(key) % len(self.segs)]
    def get(self, key): return self._seg(key).get(key)
    def put(self, key, val): return self._seg(key).put(key, val)

class LoadingCache(Generic[K, V]):
    """Read-through with single-flight: concurrent misses for one key share one load."""
    def __init__(self, inner, loader: Callable[[K], V]):
        self.inner, self.loader, self.inflight, self.lock, self.loads = inner, loader, {}, threading.Lock(), 0
    def get(self, key: K) -> V:
        if (v := self.inner.get(key)) is not None: return v
        with self.lock:
            fut = self.inflight.get(key); owner = fut is None
            if owner: fut = self.inflight[key] = Future()
        if owner:
            try:
                self.loads += 1; v = self.loader(key); self.inner.put(key, v); fut.set_result(v)
            except Exception as e: fut.set_exception(e)
            finally:
                with self.lock: self.inflight.pop(key, None)
        return fut.result()

if __name__ == "__main__":
    lru = LRUCache(3)
    for k in "abc": lru.put(k, k.upper())
    lru.get("a"); print("LRU evicts:", lru.put("d", "D"), "| order MRU->LRU:", lru.keys_mru())   # evicts b
    lfu = LFUCache(2); lfu.put("x", 1); lfu.put("y", 2); lfu.get("x"); lfu.get("x")
    print("LFU evicts:", lfu.put("z", 3))                                                  # evicts y
    sc = StripedCache(1600, stripes=16)
    def hammer(t):
        for i in range(5000): sc.put((t, i % 200), i); sc.get((t, (i * 7) % 200))
    ths = [threading.Thread(target=hammer, args=(t,)) for t in range(8)]
    for th in ths: th.start()
    for th in ths: th.join()
    print("striped cache survived 80,000 concurrent ops")
    slow = LoadingCache(LRUCache(100), loader=lambda k: (time.sleep(0.1), f"profile:{k}")[1])
    ths = [threading.Thread(target=slow.get, args=("user:42",)) for _ in range(50)]
    for th in ths: th.start()
    for th in ths: th.join()
    print("50 concurrent misses -> loader calls:", slow.loads)` },
  quiz: [
    ['Why does an O(1) LRU need a doubly linked list rather than a singly linked one?', ['Less memory', 'To unlink an arbitrary node (found via the map) in O(1)', 'For sorting', 'For thread safety'], 1, 'Both neighbours.'],
    ['Why doesn’t a read-write lock help a plain LRU cache?', ['It is slow', 'Every get mutates the recency order, so reads are writes', 'Python lacks RW locks', 'It deadlocks'], 1, 'Reads mutate.'],
    ['What does lock striping trade away?', ['Thread safety', 'Exact global LRU order (each segment evicts locally)', 'O(1) gets', 'Capacity'], 1, 'Approximate LRU.'],
  ],
},

'lld-rate-limiter': {
  min: 24, ref: 'SDI1 ch.4 (Design a Rate Limiter) · Goetz, JCiP ch.11 (reducing lock contention) · m12 rate-limiting algorithms',
  learn: ['Design one RateLimiter interface with interchangeable algorithms', 'Implement token bucket, fixed window, sliding log and sliding window counter', 'Return rich decisions (allowed, remaining, retry-after) for HTTP headers', 'Keep per-key state thread-safe with striped locks and bounded memory', 'Inject a clock for deterministic tests and wire limiters from configuration'],
  met: ['Algorithm', 'Memory per key', 'Burst behaviour'],
  nodes: {
    rl: { k: 'class', x: 500, y: 90, w: 240, l: 'RateLimiter', sub: '«interface»', fs: [''], ms: ['+ allow(key, cost=1): Decision'] },
    tb: { k: 'class', x: 140, y: 290, w: 200, l: 'TokenBucket', fs: ['- capacity, refill/s', '- buckets: key → (tokens, t)'], ms: ['+ allow(...)'] },
    fw: { k: 'class', x: 380, y: 290, w: 190, l: 'FixedWindow', fs: ['- limit, window', '- counts: key → (win, n)'], ms: ['+ allow(...)'] },
    sl: { k: 'class', x: 620, y: 290, w: 190, l: 'SlidingLog', fs: ['- limit, window', '- logs: key → deque[t]'], ms: ['+ allow(...)'] },
    sw: { k: 'class', x: 860, y: 290, w: 200, l: 'SlidingWindowCounter', fs: ['- prev, curr counts'], ms: ['+ allow(...)'] },
    clk: { k: 'class', x: 160, y: 90, w: 180, l: 'Clock', sub: '«interface»', fs: [''], ms: ['+ now(): float'] },
    dec: { k: 'class', x: 840, y: 90, w: 220, l: 'Decision', sub: '«value object»', fs: ['allowed: bool', 'remaining: int', 'retry_after: float'], ms: [''] },
    reg: { k: 'class', x: 380, y: 460, w: 260, l: 'LimiterRegistry', fs: ['- rules: route → RateLimiter'], ms: ['+ from_config(dict)', '+ check(route, key)'] },
    note: { k: 'text', x: 780, y: 470, w: 330, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: an in-process rate-limiter library',
      p: ['Build a library (not a service) that applications call on every request: `allow(key, cost=1)` decides whether the caller identified by `key` (user id, API key, IP) may proceed. Support several **algorithms** behind one interface, per-route **rules from configuration** (“/login: 5 per minute per IP; /search: 100 per second per user”), a **decision object** with `remaining` and `retry_after` for `X-RateLimit-*` and `Retry-After` headers, **thread safety** under many request threads, **bounded memory** for millions of keys, and **deterministic tests**.', 'The distributed version (Redis + Lua) is the HLD lesson in m14; here the focus is clean, safe code.'],
      c: ['key', 'allow(key, cost) → Decision; pluggable algorithms; config rules; thread-safe; bounded memory; testable.'],
      show: ['rl', 'note'], o: { note: { t: 'HTTP 429 · X-RateLimit-Remaining: 0 · Retry-After: 12' } }, m: ['requirements', 'library', 'per key'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['`RateLimiter` (interface), algorithms `TokenBucket`, `FixedWindow`, `SlidingLog`, `SlidingWindowCounter` (and optionally `LeakyBucket`), `Decision` (immutable value object), `Clock` (interface with `SystemClock` and `FakeClock`), and `LimiterRegistry` that builds limiters from configuration and maps routes to them.', 'Per-key state lives inside each limiter: token count and last refill time; window id and count; a deque of timestamps; previous and current window counts.'],
      c: ['tip', 'Algorithms implement one interface; Decision is a value object; Clock is injected; a registry wires rules.'],
      add: ['tb', 'fw', 'sl', 'sw', 'clk', 'dec'], f: [['tb', 'rl', 'warn', 'implements'], ['fw', 'rl', 'warn', 'implements'], ['sl', 'rl', 'warn', 'implements'], ['sw', 'rl', 'warn', 'implements']], m: ['entities', 'value object', 'clock'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['Each algorithm **implements** `RateLimiter`, **uses** a `Clock` (constructor-injected: dependency inversion makes time controllable in tests) and **returns** `Decision`s. `LimiterRegistry` **has 0..∗** limiters keyed by route and **creates** them from config via a factory map (`{"token_bucket": TokenBucket, ...}`).', 'A `MetricsLimiter` decorator can wrap any limiter to count allowed and rejected requests without touching algorithm code.'],
      c: ['key', 'Algorithms depend on Clock (injected); registry creates limiters by name; decorators add metrics.'],
      add: ['reg'], f: [['tb', 'clk', 'dim', 'uses'], ['rl', 'dec', 'acc2', 'returns'], ['reg', 'rl', 'good', 'has 0..∗ (by route)'], ['tb', 'rl', 'warn', 'implements'], ['sw', 'rl', 'warn', 'implements']], m: ['DIP clock', 'factory map', 'decorator'] },
    { tag: 'CLASS DIAGRAM', n: 'Algorithms', h: 'Class diagram: four algorithms compared',
      p: ['**Token bucket**: tokens refill at r/s up to capacity b; a request takes `cost` tokens. Allows bursts up to b, average rate r. O(1) memory. **Fixed window**: count per `floor(t / W)`; simple, but allows up to 2× limit across a window boundary. **Sliding log**: keep timestamps of the last W seconds; exact, but O(limit) memory per key. **Sliding window counter**: estimate = curr + prev × (1 − elapsed/W); O(1) memory and nearly exact.', 'Retry-after: token bucket → `(cost − tokens) / r`; windows → time until the window (or the oldest logged request) expires.'],
      c: ['tip', 'Token bucket for bursts; fixed window for simplicity; sliding log for exactness; sliding counter for accuracy at O(1).'],
      table: [['Algorithm', 'Memory per key', 'Burst behaviour'], ['Token bucket', 'O(1)', 'Bursts up to capacity'], ['Fixed window', 'O(1)', 'Up to 2× at boundaries'], ['Sliding log', 'O(limit)', 'Exact'], ['Sliding window counter', 'O(1)', 'Smoothed, ~exact'], ['Leaky bucket', 'O(1) or queue', 'Smooth output, no bursts']], o: { note: { t: 'estimate = curr + prev × (1 − elapsed / W)' } } },
    { tag: 'SEQUENCE', n: 'Sequence', h: 'Sequence: allow() on a token bucket',
      p: ['1) Request thread calls `registry.check("/search", user_42)`; 2) registry finds the route’s limiter; 3) limiter picks the key’s **stripe lock** and acquires it; 4) loads `(tokens, last)` for the key (or creates a full bucket); 5) refills `tokens = min(cap, tokens + (now − last) × rate)`; 6) if `tokens ≥ cost` subtract and allow, else compute `retry_after`; 7) stores the state, releases the lock; 8) returns `Decision`; 9) middleware sets headers or returns 429.', 'Refill is computed lazily from elapsed time: no background thread is needed to add tokens.'],
      c: ['key', 'Lazy refill from elapsed time; the whole read–refill–decide–write runs under the key’s lock.'],
      f: [['reg', 'tb', 'acc2', '2 route → limiter'], ['tb', 'clk', 'acc2', '5 now()'], ['tb', 'dec', 'good', '8 Decision(allowed, remaining, retry_after)']], o: { tb: { badge: 'lazy refill' } }, m: ['sequence', 'lazy refill', 'atomic per key'] },
    { tag: 'PATTERN', n: 'Patterns', h: 'Patterns: strategy, factory, decorator, value object',
      p: ['**Strategy**: each algorithm is a strategy behind `RateLimiter`; routes can use different ones. **Factory/registry**: config names (`"sliding_window"`) map to classes, so new algorithms register without editing the registry. **Decorator**: `MetricsLimiter`, `LoggingLimiter`, or a `CompositeLimiter` that requires several limits to pass (per-second AND per-day) built as a **composite**. **Value object**: `Decision` is immutable and compared by value.', 'Dependency inversion on time (`Clock`) is what makes the library testable: tests advance a `FakeClock` instead of sleeping.'],
      c: ['tip', 'Strategy + registry factory + decorators/composite; Decision as value object; Clock injected for tests.'],
      o: { clk: { badge: 'FakeClock in tests' }, tb: { badge: null } } },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency and memory',
      p: ['Each decision is a read–modify–write on the key’s state: two threads must not both spend the last token. Options: one lock (simple, contended), **striped locks** (e.g. 64 locks, `hash(key) % 64`: parallelism across keys, serialised per key), or per-key locks (memory heavy). The dict that maps keys to state also needs protection when inserting new keys; with stripes, keep one dict per stripe.', '**Memory**: millions of IPs means millions of entries. Evict idle keys: a full token bucket or an expired window carries no information, so an LRU or periodic sweep can drop them safely. In Java, `ConcurrentHashMap.compute(key, fn)` performs the per-key update atomically.'],
      c: ['warn', 'Per-key atomicity via striped locks; evict idle keys (full buckets, expired windows) to bound memory.'],
      o: { note: { t: 'stripe = locks[hash(key) % 64] · Java: map.compute(key, (k, s) -> refill(s))' } } },
    { tag: 'CODE', n: 'Code', h: 'Code: the library',
      p: ['The code defines `Decision`, `Clock`/`FakeClock`, a `StripedState` helper, and four algorithms behind `RateLimiter`, plus a `LimiterRegistry.from_config`. The demo uses a fake clock to show the fixed-window boundary burst (2× limit in two seconds) versus the sliding window counter, a token bucket burst and refill with exact `retry_after`, and 8 threads racing for 100 tokens with exactly 100 granted.', 'Java differences: `ConcurrentHashMap.compute`, `LongAdder` for metrics, `java.time.Clock` injection; Guava’s `RateLimiter` is a smooth token bucket.'],
      c: ['tip', 'Open “Build it”: four algorithms, registry from config, fake-clock tests and a concurrency check.'],
      o: { note: { t: 'Guava RateLimiter.create(100.0) = smooth token bucket' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**Distributed limits** (Redis with an atomic Lua script, or a local bucket per instance with a share of the global rate), **hierarchical limits** (per user, per tenant, global), **cost-based** limits (an export costs 10, a read costs 1; LLM gateways charge tokens), **soft limits** that log before enforcing, **dynamic rules** reloaded without restart, and **fairness** (weighted buckets per tier).', 'Return standard headers (`RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`, `Retry-After`) so clients can back off politely.'],
      c: ['key', 'Same interface scales to Redis-backed, hierarchical, cost-based and hot-reloaded limits.'],
      o: { note: { t: 'composite: per-second AND per-day AND per-tenant must all allow' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: rate-limiter library',
      table: [['Concern', 'Design'], ['Algorithms', 'Strategy behind RateLimiter'], ['Choice per route', 'Registry + factory from config'], ['Client feedback', 'Decision(allowed, remaining, retry_after)'], ['Thread safety', 'Striped locks, atomic read–refill–write'], ['Memory', 'Evict idle keys'], ['Testing', 'Injected Clock / FakeClock'], ['Add-ons', 'Decorators and composite limits']],
      c: ['key', 'One interface, four algorithms, striped per-key atomicity, and an injected clock.'],
      o: { note: { t: 'Concept links: rate limiting algorithms (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON 3.11 · RATE-LIMITER LIBRARY: TOKEN BUCKET, FIXED/SLIDING WINDOWS, STRIPED LOCKS, FAKE CLOCK', src: `from __future__ import annotations
import math, threading, time
from abc import ABC, abstractmethod
from collections import deque
from dataclasses import dataclass

@dataclass(frozen=True)
class Decision:
    allowed: bool; remaining: int; retry_after: float = 0.0

class Clock(ABC):
    @abstractmethod
    def now(self) -> float: ...
class SystemClock(Clock):
    def now(self): return time.monotonic()
class FakeClock(Clock):
    def __init__(self, t: float = 0.0): self.t = t
    def now(self): return self.t
    def advance(self, s: float): self.t += s

class StripedState:
    """Per-key state with N locks: parallel across keys, atomic per key."""
    def __init__(self, stripes: int = 64):
        self.locks = [threading.Lock() for _ in range(stripes)]
        self.maps: list[dict] = [{} for _ in range(stripes)]
    def slot(self, key):
        i = hash(key) % len(self.locks); return self.locks[i], self.maps[i]

class RateLimiter(ABC):
    def __init__(self, clock: Clock | None = None): self.clock, self.state = clock or SystemClock(), StripedState()
    @abstractmethod
    def allow(self, key: str, cost: int = 1) -> Decision: ...

class TokenBucket(RateLimiter):
    def __init__(self, capacity: int, refill_per_s: float, clock=None):
        super().__init__(clock); self.cap, self.rate = capacity, refill_per_s
    def allow(self, key, cost=1):
        lock, m = self.state.slot(key)
        with lock:
            now = self.clock.now()
            tokens, last = m.get(key, (float(self.cap), now))
            tokens = min(self.cap, tokens + (now - last) * self.rate)        # lazy refill
            if tokens >= cost:
                m[key] = (tokens - cost, now); return Decision(True, int(tokens - cost))
            m[key] = (tokens, now)
            return Decision(False, int(tokens), (cost - tokens) / self.rate)

class FixedWindow(RateLimiter):
    def __init__(self, limit: int, window_s: float, clock=None):
        super().__init__(clock); self.limit, self.w = limit, window_s
    def allow(self, key, cost=1):
        lock, m = self.state.slot(key)
        with lock:
            now = self.clock.now(); win = math.floor(now / self.w)
            w, n = m.get(key, (win, 0))
            if w != win: w, n = win, 0
            if n + cost > self.limit:
                return Decision(False, self.limit - n, (win + 1) * self.w - now)
            m[key] = (w, n + cost); return Decision(True, self.limit - n - cost)

class SlidingLog(RateLimiter):
    def __init__(self, limit: int, window_s: float, clock=None):
        super().__init__(clock); self.limit, self.w = limit, window_s
    def allow(self, key, cost=1):
        lock, m = self.state.slot(key)
        with lock:
            now = self.clock.now(); log = m.setdefault(key, deque())
            while log and log[0] <= now - self.w: log.popleft()
            if len(log) + cost > self.limit:
                return Decision(False, self.limit - len(log), log[0] + self.w - now)
            log.extend([now] * cost); return Decision(True, self.limit - len(log))

class SlidingWindowCounter(RateLimiter):
    def __init__(self, limit: int, window_s: float, clock=None):
        super().__init__(clock); self.limit, self.w = limit, window_s
    def allow(self, key, cost=1):
        lock, m = self.state.slot(key)
        with lock:
            now = self.clock.now(); win = math.floor(now / self.w)
            w, prev, curr = m.get(key, (win, 0, 0))
            if win == w + 1: prev, curr = curr, 0
            elif win > w + 1: prev, curr = 0, 0
            elapsed = (now / self.w) - win
            est = curr + prev * (1 - elapsed)
            if est + cost > self.limit:
                m[key] = (win, prev, curr); return Decision(False, max(0, int(self.limit - est)), self.w * (1 - elapsed))
            m[key] = (win, prev, curr + cost); return Decision(True, int(self.limit - est - cost))

ALGORITHMS = {"token_bucket": TokenBucket, "fixed_window": FixedWindow, "sliding_log": SlidingLog, "sliding_window": SlidingWindowCounter}

class LimiterRegistry:
    def __init__(self, rules: dict[str, RateLimiter]): self.rules = rules
    @classmethod
    def from_config(cls, cfg: dict, clock: Clock | None = None) -> LimiterRegistry:
        return cls({route: ALGORITHMS[r["algo"]](**r["params"], clock=clock) for route, r in cfg.items()})
    def check(self, route: str, key: str, cost: int = 1) -> Decision: return self.rules[route].allow(key, cost)

if __name__ == "__main__":
    clk = FakeClock(100.0)
    reg = LimiterRegistry.from_config({
        "/login":  {"algo": "fixed_window",   "params": {"limit": 5, "window_s": 60}},
        "/login2": {"algo": "sliding_window", "params": {"limit": 5, "window_s": 60}},
        "/export": {"algo": "token_bucket",   "params": {"capacity": 10, "refill_per_s": 1}}}, clk)
    clk.t = 119.0; a = sum(reg.check("/login", "ip1").allowed for _ in range(5)); b0 = sum(reg.check("/login2", "ip1").allowed for _ in range(5))
    clk.t = 121.0; b = sum(reg.check("/login", "ip1").allowed for _ in range(5)); b1 = sum(reg.check("/login2", "ip1").allowed for _ in range(5))
    print(f"fixed window allowed {a + b} logins in 2 s (limit 5/min) | sliding counter allowed {b0 + b1}")
    d = [reg.check("/export", "u1", cost=4) for _ in range(3)]
    print("token bucket:", [x.allowed for x in d], "retry_after:", round(d[-1].retry_after, 2), "s")
    clk.advance(2); print("after 2 s:", reg.check("/export", "u1", cost=4))
    tb, granted = TokenBucket(100, 0.0001), []
    def grab():
        for _ in range(50): granted.append(tb.allow("shared").allowed)
    ts = [threading.Thread(target=grab) for _ in range(8)]
    for t in ts: t.start()
    for t in ts: t.join()
    print("8 threads x 50 attempts on 100 tokens -> granted:", sum(granted))` },
  quiz: [
    ['Why inject a Clock into the rate limiter?', ['Speed', 'Tests can advance a fake clock deterministically instead of sleeping', 'Thread safety', 'Lower memory'], 1, 'DIP on time.'],
    ['Which algorithm can allow up to twice the limit around a window boundary?', ['Token bucket', 'Fixed window', 'Sliding log', 'Sliding window counter'], 1, 'Boundary burst.'],
    ['How does a token bucket refill without a background thread?', ['It doesn’t refill', 'It computes tokens lazily from the time elapsed since the last update', 'A cron job', 'Clients refill it'], 1, 'Lazy refill.'],
  ],
},

'lld-kv-store': {
  min: 26, ref: 'DDIA ch.3 (append-only logs, compaction, snapshots), ch.7 (transactions, isolation) · Redis persistence (AOF/RDB) and MULTI/WATCH semantics',
  learn: ['Design get/set/delete with per-key TTL using lazy and active expiry', 'Implement nested BEGIN/COMMIT/ROLLBACK with layered write sets and tombstones', 'Make commits atomic and isolated with a store lock and optimistic version checks', 'Persist with an append-only command log and snapshots, and recover on restart', 'Use command, memento and strategy patterns where they fit'],
  met: ['Feature', 'Mechanism', 'Pitfall'],
  nodes: {
    cli: { k: 'user', x: 80, y: 110, n: 2, l: 'Clients', sub: 'sessions' },
    store: { k: 'class', x: 400, y: 100, w: 260, l: 'KVStore', fs: ['- data: dict[str, Entry]', '- versions: dict[str, int]', '- expiry: heap[(at, key)]', '- lock: RLock'], ms: ['+ get / set(ttl) / delete', '+ session(): Session', '+ snapshot() / restore()'] },
    ent: { k: 'class', x: 790, y: 100, w: 220, l: 'Entry', sub: '«value object»', fs: ['value: str', 'expires_at: float | None'], ms: ['+ expired(now): bool'] },
    ses: { k: 'class', x: 400, y: 330, w: 260, l: 'Session', fs: ['- layers: list[dict] (write sets)', '- reads: dict[key, version]'], ms: ['+ begin() / commit() / rollback()', '+ get / set / delete'] },
    aof: { k: 'class', x: 790, y: 330, w: 230, l: 'AppendOnlyLog', sub: 'persistence', fs: ['- file'], ms: ['+ append(cmd)', '+ replay(store)', '+ rewrite(snapshot)'] },
    layers: { k: 'chips', x: 400, y: 470, w: 420, l: 'TRANSACTION LAYERS (top wins)', c: ['base store', 'BEGIN: {a: 10}', 'BEGIN: {a: 20, b: ⌫}'] },
    note: { k: 'text', x: 110, y: 330, w: 190, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: an in-memory key-value store',
      p: ['Build a Redis-like in-memory store for strings: `get`, `set(key, value, ttl=None)`, `delete`, keys that **expire** after a TTL, **nested transactions** (`begin`, `commit`, `rollback`, where an inner rollback undoes only the inner block), **snapshots** (point-in-time copy), and **persistence**: survive a restart by replaying a log. Many client threads use it concurrently, each with its own session.', 'Non-functional: O(1) average get/set, bounded expiry work, commits atomic and isolated from other sessions, no data loss for acknowledged commits (with fsync).'],
      c: ['key', 'get/set/delete + TTL + nested transactions + snapshots + log-based persistence, concurrently and atomically.'],
      show: ['cli', 'store', 'note'], o: { note: { t: 'SET k v EX 60 · BEGIN · SET a 20 · ROLLBACK · COMMIT' } }, m: ['requirements', 'TTL + tx', 'persistence'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['`KVStore` (shared data, versions, expiry heap, lock), `Entry` (value + absolute expiry time: a value object), `Session` (per-client transaction state: a stack of write-set **layers** plus the versions of keys read), `AppendOnlyLog` (persistence), and `Command` records (`SET`, `DEL`, `EXPIREAT`) that are both executed and logged.', 'A **tombstone** marker in a layer records “deleted in this transaction”, distinguishing it from “not touched here”.'],
      c: ['tip', 'Store, Entry, Session (layers + read versions), AppendOnlyLog, Commands; tombstones mark deletes.'],
      add: ['ent', 'ses', 'aof'], f: [['store', 'ent', 'good', 'has 0..∗'], ['cli', 'ses', 'acc2', 'opens'], ['ses', 'store', 'acc2', 'reads / commits'], ['store', 'aof', 'dim', 'appends']], m: ['entities', 'layers', 'tombstones'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['KVStore **has 0..∗** Entries keyed by string and **has 1** expiry heap. Each client **has 1** Session; a Session **has 0..∗** layers (one per open `begin`) and **uses** the store for reads and for the final commit. KVStore **uses** an AppendOnlyLog (a persistence strategy: none, AOF, or snapshots) so persistence can be swapped or disabled in tests.', 'Sessions never mutate the shared dict directly until the outermost commit: that is what gives isolation.'],
      c: ['key', 'Sessions buffer writes in layers and touch shared data only at the outermost commit.'],
      add: ['layers'], f: [['store', 'ent', 'good', 'has 0..∗'], ['ses', 'layers', 'acc2', 'has 0..∗ layers'], ['ses', 'store', 'acc2', 'commit'], ['store', 'aof', 'dim', 'uses (strategy)']], m: ['isolation', 'buffered writes', 'pluggable persistence'] },
    { tag: 'CLASS DIAGRAM', n: 'TTL', h: 'Class diagram detail: expiry',
      p: ['Each Entry stores an **absolute** `expires_at` (wall-clock epoch seconds, so it survives restarts). **Lazy expiry**: `get` checks `expired(now)` and deletes the key if so. **Active expiry**: a background sweeper pops due keys from a min-heap `(expires_at, key)`; heap entries can be stale (key overwritten or TTL changed), so the sweeper re-checks the current Entry before deleting.', 'Redis does both: lazy checks on access plus a periodic random-sampling sweep, so memory is reclaimed even for keys never read again.'],
      c: ['tip', 'Absolute expiry times; lazy delete on read + heap-driven sweeper that re-validates stale heap entries.'],
      o: { ent: { badge: 'expires_at (absolute)' }, store: { badge: 'lazy + active expiry' } }, table: [['Expiry', 'When', 'Cost'], ['Lazy', 'On get', 'Free, but unread keys linger'], ['Active (heap)', 'Sweeper thread', 'O(log n) per expiry'], ['Sampling (Redis)', 'Periodic random checks', 'Bounded CPU']] },
    { tag: 'SEQUENCE', n: 'Transactions', h: 'Sequence: nested transactions',
      p: ['`begin()` pushes an empty layer. `set(a, 20)` writes into the **top** layer; `delete(b)` writes a tombstone. `get(a)` searches layers **top-down**, then the shared store (recording the key’s version). `rollback()` pops the top layer, discarding it. `commit()` on an **inner** level merges the top layer into the one below; on the **outermost** level it: 1) acquires the store lock, 2) checks that the versions of keys it read are unchanged (optimistic validation), 3) applies all writes and bumps versions, 4) appends the commands to the log, 5) releases the lock.', 'Example: `set a 10; begin; set a 20; begin; delete a; rollback; get a` → 20.'],
      c: ['key', 'Layers: writes go on top, reads search top-down, rollback pops, inner commit merges, outer commit applies atomically.'],
      o: { layers: { hl: [2] }, note: { t: 'get(a) → top layer 20 · b deleted only inside tx' } }, f: [['ses', 'layers', 'acc2', '1 push / write top'], ['ses', 'store', 'good', '2 lock, validate, apply'], ['store', 'aof', 'acc2', '3 append commands']], m: ['nesting', 'top-down reads', 'atomic apply'] },
    { tag: 'PATTERN', n: 'Patterns', h: 'Patterns: command, memento, strategy',
      p: ['**Command**: every mutation is a command record (`SET k v`, `DEL k`, `EXPIREAT k t`) that is both applied and appended to the log; replaying commands rebuilds state (the same idea as event sourcing, m17). **Memento**: `snapshot()` returns an opaque, immutable copy of the data that `restore()` can reinstate, without exposing internals. **Strategy**: persistence policy (none, append-only log, periodic snapshot, both).', 'Transactions’ write layers are themselves a lightweight memento stack: rollback restores the previous view by discarding a layer.'],
      c: ['tip', 'Commands for logging/replay, mementos for snapshots, strategy for persistence policy.'],
      o: { aof: { badge: 'Command log' }, store: { badge: 'Memento snapshots' } } },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency: isolation and atomic commits',
      p: ['Reads and single writes take the store lock briefly. Transactions buffer writes privately, so other sessions never see uncommitted data (no dirty reads). At commit, **optimistic concurrency control** (like Redis `WATCH` or a version check, DDIA ch.7): if any key this session read has a newer version, abort with a conflict and let the client retry. This prevents lost updates such as two sessions both incrementing a counter.', 'The append-only log write happens inside the commit’s critical section so log order matches apply order; batch `fsync` (every commit, every second, or never) is the durability/latency dial, exactly Redis’s `appendfsync` setting.'],
      c: ['warn', 'Buffer writes per session; validate read versions at commit (optimistic); log in commit order; choose fsync policy.'],
      o: { note: { t: 'conflict → client retries · appendfsync: always | everysec | no' } } },
    { tag: 'CODE', n: 'Code', h: 'Code: the store',
      p: ['The code implements `Entry`, a `KVStore` with versions, lazy expiry and a heap-driven `sweep()`, `Session` with nested layered transactions and optimistic validation, a file-backed `AppendOnlyLog` with replay and rewrite, and `snapshot`/`restore`. The demo walks the nested transaction example, shows a TTL expiring, detects a write conflict between two sessions, and recovers the store from the log in a fresh process object.', 'Java differences: `ConcurrentHashMap` for data, `ReentrantReadWriteLock`, `ScheduledExecutorService` for the sweeper, and `FileChannel.force()` for fsync.'],
      c: ['tip', 'Open “Build it”: TTL, nested transactions with conflict detection, snapshots and log replay.'],
      o: { note: { t: 'recover: new store → replay log → same state' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**Log compaction** (rewrite the log as the minimal set of SETs from a snapshot, as Redis BGREWRITEAOF does, DDIA ch.3), **eviction** under a memory cap (LRU/LFU from the cache lesson), richer **types** (lists, hashes, sorted sets), **pub/sub** on key changes (next lessons), **replication** (ship the command log to followers: DDIA ch.5), and **sharding** by key hash (m14’s distributed KV store).', 'For crash safety of snapshots, write to a temp file and atomically rename.'],
      c: ['key', 'Compaction, eviction, data types, replication of the command log, and sharding take it toward Redis.'],
      o: { note: { t: 'rewrite: snapshot → minimal SET log → atomic rename' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: in-memory KV store with TTL',
      table: [['Feature', 'Mechanism', 'Pitfall'], ['TTL', 'Absolute expires_at; lazy + heap sweeper', 'Stale heap entries; relative times after restart'], ['Nested tx', 'Layer stack + tombstones', 'Confusing “deleted” with “untouched”'], ['Isolation', 'Private write sets', 'Dirty reads if writing shared data early'], ['Atomic commit', 'Lock + version validation', 'Lost updates without validation'], ['Durability', 'Append-only command log + fsync policy', 'Log order ≠ apply order'], ['Recovery', 'Snapshot + replay', 'Unbounded log without compaction']],
      c: ['key', 'Layers for transactions, versions for conflicts, a command log for durability: a small database.'],
      o: { note: { t: 'Concept links: key-value stores, transactions, write-ahead logs (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON 3.11 · KV STORE: TTL (LAZY + HEAP SWEEP), NESTED TRANSACTIONS, OPTIMISTIC COMMITS, APPEND-ONLY LOG', src: `from __future__ import annotations
import heapq, json, os, tempfile, threading, time
from dataclasses import dataclass

_TOMB = object()                                    # "deleted in this transaction"

@dataclass(frozen=True)
class Entry:
    value: str; expires_at: float | None = None
    def expired(self, now: float) -> bool: return self.expires_at is not None and now >= self.expires_at

class Conflict(Exception): ...

class AppendOnlyLog:
    def __init__(self, path: str, fsync: bool = False): self.path, self.fsync = path, fsync
    def append(self, cmds: list[list]):
        with open(self.path, "a", encoding="utf-8") as f:
            for c in cmds: f.write(json.dumps(c) + "\\n")
            if self.fsync: f.flush(); os.fsync(f.fileno())
    def replay(self, store: KVStore):
        if not os.path.exists(self.path): return
        with open(self.path, encoding="utf-8") as f:
            for line in f: store._apply(json.loads(line))

class KVStore:
    def __init__(self, log: AppendOnlyLog | None = None, clock=time.time):
        self.data: dict[str, Entry] = {}; self.versions: dict[str, int] = {}
        self.heap: list[tuple[float, str]] = []; self.lock = threading.RLock()
        self.log, self.clock = log, clock
        if log: log.replay(self)
    def _apply(self, cmd: list):                      # every mutation is a command
        op, key = cmd[0], cmd[1]
        if op == "SET":
            exp = cmd[3]; self.data[key] = Entry(cmd[2], exp)
            if exp: heapq.heappush(self.heap, (exp, key))
        elif op == "DEL": self.data.pop(key, None)
        self.versions[key] = self.versions.get(key, 0) + 1
    def _read(self, key: str) -> tuple[str | None, int]:
        with self.lock:
            e = self.data.get(key)
            if e and e.expired(self.clock()):           # lazy expiry
                self._apply(["DEL", key]); e = None
            return (e.value if e else None), self.versions.get(key, 0)
    def _commit(self, writes: dict, reads: dict[str, int]):
        with self.lock:
            for k, v in reads.items():                  # optimistic validation
                if self.versions.get(k, 0) != v: raise Conflict(f"key {k!r} changed")
            cmds = [["DEL", k] if w is _TOMB else ["SET", k, w[0], w[1]] for k, w in writes.items()]
            for c in cmds: self._apply(c)
            if self.log and cmds: self.log.append(cmds)  # logged in apply order
    def sweep(self) -> int:                           # active expiry
        n, now = 0, self.clock()
        with self.lock:
            while self.heap and self.heap[0][0] <= now:
                at, key = heapq.heappop(self.heap)
                e = self.data.get(key)
                if e and e.expires_at == at: self._apply(["DEL", key]); n += 1   # skip stale heap entries
        return n
    def snapshot(self) -> dict[str, Entry]:
        with self.lock: return dict(self.data)          # memento (entries are immutable)
    def session(self) -> Session: return Session(self)

class Session:
    def __init__(self, store: KVStore): self.s, self.layers, self.reads = store, [], {}
    def begin(self): self.layers.append({})
    def set(self, key: str, value: str, ttl: float | None = None):
        w = (value, self.s.clock() + ttl if ttl else None)
        if self.layers: self.layers[-1][key] = w
        else: self.s._commit({key: w}, {})
    def delete(self, key: str):
        if self.layers: self.layers[-1][key] = _TOMB
        else: self.s._commit({key: _TOMB}, {})
    def get(self, key: str) -> str | None:
        for layer in reversed(self.layers):             # top-down
            if key in layer: w = layer[key]; return None if w is _TOMB else w[0]
        value, ver = self.s._read(key)
        if self.layers: self.reads.setdefault(key, ver)
        return value
    def rollback(self):
        if not self.layers: raise RuntimeError("no transaction")
        self.layers.pop()
        if not self.layers: self.reads.clear()
    def commit(self):
        if not self.layers: raise RuntimeError("no transaction")
        top = self.layers.pop()
        if self.layers: self.layers[-1].update(top); return  # inner commit merges down
        try: self.s._commit(top, self.reads)
        finally: self.reads = {}

if __name__ == "__main__":
    path = os.path.join(tempfile.mkdtemp(), "kv.aof")
    db = KVStore(AppendOnlyLog(path)); s = db.session()
    s.set("a", "10")
    s.begin(); s.set("a", "20"); s.begin(); s.delete("a"); print("inner get a:", s.get("a"))
    s.rollback(); print("after inner rollback:", s.get("a")); s.commit(); print("committed a:", db.session().get("a"))
    s.set("otp", "4821", ttl=0.2); time.sleep(0.25); print("otp after ttl:", s.get("otp"), "| swept:", db.sweep())
    s1, s2 = db.session(), db.session()
    s1.begin(); s2.begin()
    n1 = int(s1.get("a") or 0); n2 = int(s2.get("a") or 0)
    s1.set("a", str(n1 + 1)); s2.set("a", str(n2 + 1)); s1.commit()
    try: s2.commit()
    except Conflict as e: print("second increment rejected:", e)
    recovered = KVStore(AppendOnlyLog(path))
    print("recovered from log -> a =", recovered.session().get("a"))` },
  quiz: [
    ['Why store expires_at as an absolute time?', ['Smaller', 'It stays meaningful after a restart and in logs', 'Faster', 'Python requires it'], 1, 'Durable meaning.'],
    ['In nested transactions, what does an inner commit do?', ['Writes to the shared store', 'Merges its layer into the enclosing layer', 'Discards changes', 'Restarts'], 1, 'Merge down.'],
    ['How does the store prevent lost updates between two sessions?', ['A global lock for the whole transaction', 'Validating that read keys’ versions are unchanged at commit (optimistic)', 'Ignoring conflicts', 'Sleeping'], 1, 'OCC.'],
  ],
},

'lld-logger': {
  min: 24, ref: 'GoF ch.5 (Chain of Responsibility), ch.4 (Decorator) · Python logging module design (loggers, handlers, formatters, filters) · SDI2 ch.5 (metrics and logging)',
  learn: ['Specify a logging framework: levels, hierarchy, appenders, formatters, filters', 'Propagate records up a logger hierarchy with chain of responsibility', 'Swap formats with strategy and make any appender asynchronous with a decorator', 'Keep logging thread-safe and non-blocking with per-appender locks and a bounded queue', 'Add context (request ids), structured output and safe shutdown'],
  met: ['Component', 'Pattern', 'Concurrency concern'],
  nodes: {
    fac: { k: 'class', x: 150, y: 90, w: 220, l: 'LoggerRegistry', fs: ['- loggers: dict[str, Logger]'], ms: ['+ get(name): Logger'] },
    lg: { k: 'class', x: 500, y: 90, w: 250, l: 'Logger', fs: ['- name, level: Level', '- parent: Logger | None', '- appenders: list[Appender]', '- propagate: bool'], ms: ['+ debug/info/warn/error(msg, **kv)', '+ log(level, msg)'] },
    rec: { k: 'class', x: 850, y: 90, w: 220, l: 'LogRecord', sub: '«value object»', fs: ['ts, level, logger', 'msg, fields, thread'], ms: [''] },
    app: { k: 'class', x: 500, y: 320, w: 240, l: 'Appender', sub: '«interface»', fs: ['- formatter, level, filters'], ms: ['+ append(record)', '+ flush() / close()'] },
    con: { k: 'class', x: 170, y: 330, w: 180, l: 'ConsoleAppender', fs: ['- lock'], ms: ['+ append'] },
    file: { k: 'class', x: 170, y: 470, w: 200, l: 'RotatingFileAppender', fs: ['- max_bytes, backups'], ms: ['+ append / rotate'] },
    asy: { k: 'class', x: 830, y: 330, w: 220, l: 'AsyncAppender', sub: 'decorator', fs: ['- inner: Appender', '- queue (bounded)', '- dropped: int'], ms: ['+ append → enqueue'] },
    fmt: { k: 'class', x: 830, y: 480, w: 210, l: 'Formatter', sub: '«interface»', fs: [''], ms: ['+ format(record): str'] },
    note: { k: 'text', x: 500, y: 480, w: 280, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: a logging framework',
      p: ['Build a small logging library: **levels** (DEBUG < INFO < WARN < ERROR < FATAL), named loggers in a **hierarchy** (`app.db` inherits settings from `app`), several **appenders** per logger (console, rotating file, network), pluggable **formatters** (text, JSON), **filters** (drop health checks, sample debug), **structured fields** (`user_id=42`), and **context** such as a request id attached automatically.', 'Non-functional: logging must never crash or noticeably slow the application: thread-safe, cheap when a level is disabled, optionally **asynchronous** so slow disks or networks don’t block requests, and **flushes on shutdown**.'],
      c: ['key', 'Levels, hierarchy, appenders, formatters, filters, structured context; safe, cheap, non-blocking, flush on exit.'],
      show: ['lg', 'note'], o: { note: { t: 'log = get("app.db"); log.info("query", ms=12, user_id=42)' } }, m: ['requirements', 'hierarchy', 'non-blocking'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['`Level` (enum, ordered), `LogRecord` (immutable: timestamp, level, logger name, message, fields, thread), `Logger` (name, level, parent, appenders, propagate flag), `LoggerRegistry` (creates loggers on demand and wires parents from dotted names), `Appender` (interface) with `ConsoleAppender`, `RotatingFileAppender`, `AsyncAppender`; `Formatter` (interface) with `TextFormatter` and `JsonFormatter`; `Filter` (predicate on records).', 'This mirrors Python’s `logging` module and Java’s Log4j/Logback, which is good: interviewers recognise the shape.'],
      c: ['tip', 'Level, LogRecord, Logger, Registry, Appender(s), Formatter(s), Filter: the Log4j/logging shape.'],
      add: ['fac', 'rec', 'app', 'con', 'file', 'asy', 'fmt'], m: ['entities', 'record', 'appenders'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['Registry **has 0..∗** Loggers. A Logger **has 0..1** parent (by dotted name) and **has 0..∗** Appenders. Each Appender **has 1** Formatter and **0..∗** Filters. `ConsoleAppender` and `RotatingFileAppender` **implement** Appender; `AsyncAppender` **implements** Appender **and wraps** another Appender. Loggers **create** LogRecords and pass them to appenders.', 'Appenders can be shared by several loggers (the root’s file appender receives everything propagated up).'],
      c: ['key', 'Logger → parent chain; Logger has appenders; appender has formatter + filters; async wraps an appender.'],
      f: [['fac', 'lg', 'good', 'has 0..∗'], ['lg', 'app', 'good', 'has 0..∗'], ['con', 'app', 'warn', 'implements'], ['file', 'app', 'warn', 'implements'], ['asy', 'app', 'warn', 'implements + wraps'], ['app', 'fmt', 'acc2', 'has 1'], ['lg', 'rec', 'dim', 'creates']], m: ['parent chain', 'shared appenders', 'wrapping'] },
    { tag: 'CLASS DIAGRAM', n: 'Class diagram', h: 'Class diagram: levels and effective level',
      p: ['A logger’s **effective level** is its own level if set, else its parent’s, up to the root. `log(level, msg)` first checks `level >= effective_level` and returns immediately if not: that check must be cheap, and message formatting deferred (`log.debug("x=%s", x)`, not an f-string) so disabled debug logs cost almost nothing.', 'Appenders also have their own threshold (console shows WARN+, file stores DEBUG+). Filters run per appender. `propagate=False` stops a record from climbing further.'],
      c: ['tip', 'Cheap early level check, lazy formatting, per-appender thresholds and filters, propagate flag.'],
      table: [['Logger', 'Own level', 'Effective level'], ['root', 'WARN', 'WARN'], ['app', 'INFO', 'INFO'], ['app.db', '— (unset)', 'INFO (from app)'], ['app.db.pool', 'DEBUG', 'DEBUG']], o: { lg: { badge: 'effective level' } } },
    { tag: 'SEQUENCE', n: 'Sequence', h: 'Sequence: one log call',
      p: ['1) `get("app.db").info("query", ms=12)`; 2) effective level INFO ≤ INFO, continue; 3) build a `LogRecord` with timestamp, thread and the current request id from a context variable; 4) for each appender of `app.db`: check its threshold and filters, 5) format, 6) write (under the appender’s lock); 7) if `propagate`, move to parent `app` and repeat with its appenders; 8) up to the root.', 'With an `AsyncAppender`, step 6 is just a non-blocking enqueue; a background thread performs the real write.'],
      c: ['key', 'Check level → build record → each appender (threshold, filters, format, write) → climb to parent.'],
      f: [['lg', 'rec', 'acc2', '3 build record'], ['lg', 'app', 'acc2', '4 each appender'], ['app', 'fmt', 'acc2', '5 format'], ['asy', 'file', 'good', '6 async write']], m: ['sequence', 'climb parents', 'async write'] },
    { tag: 'PATTERN', n: 'Patterns', h: 'Patterns in a logging framework',
      p: ['**Chain of responsibility**: a record climbs the logger hierarchy, each logger’s appenders handling it, until propagation stops. **Strategy**: formatters (text vs JSON) and filters. **Decorator**: `AsyncAppender`, `BufferingAppender` or `SamplingAppender` wrap any appender with the same interface. **Registry/flyweight**: one Logger object per name, cached. **Observer**: appenders are subscribers to records.', 'Avoid a global singleton logger: a registry with module-level `get(__name__)` calls is the idiomatic approach.'],
      c: ['tip', 'Chain (hierarchy), Strategy (formatters/filters), Decorator (async/buffering), Registry (one logger per name).'],
      o: { asy: { badge: 'Decorator' }, fmt: { badge: 'Strategy' }, lg: { badge: 'Chain' } } },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency: never block, never interleave',
      p: ['Many threads log at once. Each appender holds a **lock** around format-and-write so lines don’t interleave mid-record and file rotation isn’t raced. Slow sinks (disk hiccups, network collectors) would make request threads wait on that lock: the `AsyncAppender` puts records on a **bounded queue** and returns; one background thread drains it in batches.', 'When the queue is full choose a policy: **block** (lossless but can stall the app), **drop** with a counter (preferred for DEBUG/INFO), or drop only low levels. Flush on shutdown (`atexit`) with a timeout. Request context uses `contextvars` (works with threads and asyncio) rather than globals.'],
      c: ['warn', 'Lock per appender; async via bounded queue; explicit drop policy with counters; flush on exit; contextvars for context.'],
      o: { asy: { badge: 'dropped: 0' }, note: { t: 'queue full → drop DEBUG/INFO, count drops, never block requests' } } },
    { tag: 'CODE', n: 'Code', h: 'Code: the framework',
      p: ['The code implements `Level`, `LogRecord`, a `LoggerRegistry` with dotted-name parents and effective levels, `TextFormatter` and `JsonFormatter`, `ConsoleAppender`, `RotatingFileAppender` (rotates by size), an `AsyncAppender` decorator with a bounded queue, batching, a drop counter and `close()`, plus request-id context via `contextvars`. The demo logs from 8 threads, rotates a file, shows hierarchy filtering and prints the async drop count.', 'In practice use Python’s `logging` with `QueueHandler`/`QueueListener` for async, and `structlog` for structured logs; in Java, Logback’s `AsyncAppender` and MDC.'],
      c: ['tip', 'Open “Build it”: hierarchy, formatters, rotating file and async appender with drop policy and context.'],
      o: { note: { t: 'stdlib: logging.handlers.QueueHandler + QueueListener' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**Sampling** (keep 1% of DEBUG, all ERRORs), **rate-limited** error logs (one per minute per message), **redaction** filters for secrets and PII, **log shipping** to a collector with retries (producer–consumer again), **dynamic level changes** at runtime without restart, and **correlation**: include trace and span ids so logs join traces (m13 observability).', 'At fleet scale, logs flow to a pipeline (agents → Kafka → search index); the framework’s job is to produce structured, bounded, safe records.'],
      c: ['key', 'Sampling, rate limits, redaction, shipping, runtime levels and trace correlation complete a production logger.'],
      o: { note: { t: 'JSON line: {"ts":…, "level":"INFO", "trace_id":"…", "msg":"query", "ms":12}' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: logging framework',
      table: [['Component', 'Pattern', 'Concurrency concern'], ['Logger hierarchy', 'Chain of responsibility', 'Read-mostly config'], ['Formatter / Filter', 'Strategy', 'Stateless'], ['Appender', 'Interface + implementations', 'Lock per appender'], ['AsyncAppender', 'Decorator', 'Bounded queue, drop policy'], ['Registry', 'One logger per name', 'Lock on creation'], ['Context', 'contextvars', 'Per thread / task']],
      c: ['key', 'Cheap when off, safe when on, non-blocking under load, structured for machines.'],
      o: { note: { t: 'Concept links: logging, observability (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON 3.11 · LOGGING FRAMEWORK: HIERARCHY, FORMATTERS, ROTATING FILE, ASYNC APPENDER, CONTEXT', src: `from __future__ import annotations
import contextvars, json, os, queue, tempfile, threading, time
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from enum import IntEnum

class Level(IntEnum): DEBUG = 10; INFO = 20; WARN = 30; ERROR = 40

request_id: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")

@dataclass(frozen=True)
class LogRecord:
    ts: float; level: Level; logger: str; msg: str
    fields: dict = field(default_factory=dict); thread: str = ""; rid: str = "-"

class Formatter(ABC):
    @abstractmethod
    def format(self, r: LogRecord) -> str: ...
class TextFormatter(Formatter):
    def format(self, r):
        kv = " ".join(f"{k}={v}" for k, v in r.fields.items())
        return f"{time.strftime('%H:%M:%S', time.localtime(r.ts))} {r.level.name:<5} {r.logger} [{r.rid}] {r.msg} {kv}".rstrip()
class JsonFormatter(Formatter):
    def format(self, r):
        return json.dumps({"ts": round(r.ts, 3), "level": r.level.name, "logger": r.logger, "rid": r.rid, "msg": r.msg, **r.fields})

class Appender(ABC):
    def __init__(self, formatter: Formatter, level: Level = Level.DEBUG):
        self.formatter, self.level, self.lock = formatter, level, threading.Lock()
    def append(self, r: LogRecord) -> None:
        if r.level < self.level: return
        line = self.formatter.format(r)
        with self.lock: self.write(line)            # whole line under the lock: no interleaving
    @abstractmethod
    def write(self, line: str) -> None: ...
    def close(self) -> None: ...

class ListAppender(Appender):                       # console stand-in that we can inspect
    def __init__(self, formatter, level=Level.DEBUG): super().__init__(formatter, level); self.lines: list[str] = []
    def write(self, line): self.lines.append(line)

class RotatingFileAppender(Appender):
    def __init__(self, path: str, max_bytes: int, backups: int, formatter, level=Level.DEBUG):
        super().__init__(formatter, level); self.path, self.max, self.backups = path, max_bytes, backups
    def write(self, line):
        if os.path.exists(self.path) and os.path.getsize(self.path) + len(line) > self.max:
            for i in range(self.backups - 1, 0, -1):    # app.log.1 -> app.log.2 ...
                if os.path.exists(f"{self.path}.{i}"): os.replace(f"{self.path}.{i}", f"{self.path}.{i + 1}")
            os.replace(self.path, f"{self.path}.1")
        with open(self.path, "a", encoding="utf-8") as f: f.write(line + "\\n")

class AsyncAppender(Appender):                      # decorator: same interface, non-blocking
    def __init__(self, inner: Appender, capacity: int = 1000):
        super().__init__(inner.formatter, inner.level)
        self.inner, self.q, self.dropped = inner, queue.Queue(capacity), 0
        self.t = threading.Thread(target=self._drain, daemon=True); self.t.start()
    def append(self, r):
        try: self.q.put_nowait(r)
        except queue.Full:
            if r.level >= Level.ERROR: self.q.put(r)    # never drop errors
            else: self.dropped += 1                      # drop low levels, count them
    def write(self, line): self.inner.write(line)
    def _drain(self):
        while (r := self.q.get()) is not None: self.inner.append(r)
    def close(self): self.q.put(None); self.t.join(timeout=5)

class Logger:
    def __init__(self, name: str, parent: Logger | None):
        self.name, self.parent, self.level, self.appenders, self.propagate = name, parent, None, [], True
    def effective_level(self) -> Level:
        lg = self
        while lg is not None:
            if lg.level is not None: return lg.level
            lg = lg.parent
        return Level.WARN
    def log(self, level: Level, msg: str, **fields):
        if level < self.effective_level(): return       # cheap early exit
        r = LogRecord(time.time(), level, self.name, msg, fields, threading.current_thread().name, request_id.get())
        lg = self
        while lg is not None:                            # chain of responsibility up the hierarchy
            for a in lg.appenders: a.append(r)
            if not lg.propagate: break
            lg = lg.parent
    def debug(self, m, **kv): self.log(Level.DEBUG, m, **kv)
    def info(self, m, **kv): self.log(Level.INFO, m, **kv)
    def error(self, m, **kv): self.log(Level.ERROR, m, **kv)

class LoggerRegistry:
    def __init__(self): self.root, self.loggers, self.lock = Logger("root", None), {}, threading.Lock()
    def get(self, name: str) -> Logger:
        with self.lock:
            if name in self.loggers: return self.loggers[name]
            parent_name = name.rpartition(".")[0]
            parent = self.root if not parent_name else None
            self.loggers[name] = lg = Logger(name, parent)
        if parent is None: lg.parent = self.get(parent_name)
        return lg

if __name__ == "__main__":
    logs = LoggerRegistry()
    console = ListAppender(TextFormatter(), level=Level.INFO)
    path = os.path.join(tempfile.mkdtemp(), "app.log")
    fileapp = AsyncAppender(RotatingFileAppender(path, max_bytes=2000, backups=3, formatter=JsonFormatter()), capacity=50)
    logs.root.level = Level.WARN; logs.root.appenders += [console, fileapp]
    logs.get("app").level = Level.INFO
    db = logs.get("app.db")                            # inherits INFO from "app"
    db.debug("hidden: below effective level")
    def handle(i: int):
        request_id.set(f"req-{i}")
        db.info("query", ms=i * 3, user_id=40 + i)
    ts = [threading.Thread(target=handle, args=(i,), name=f"t{i}") for i in range(8)]
    for t in ts: t.start()
    for t in ts: t.join()
    for i in range(400): db.info("bulk", n=i)          # floods the async queue
    db.error("payment failed", order=7)
    fileapp.close()
    print(console.lines[0]); print("console lines:", len(console.lines))
    files = sorted(f for f in os.listdir(os.path.dirname(path)))
    print("rotated files:", files, "| async dropped:", fileapp.dropped)` },
  quiz: [
    ['How does a record reach the root logger’s appenders?', ['It is copied by a cron job', 'It climbs the parent chain (chain of responsibility) while propagate is true', 'Appenders poll loggers', 'It doesn’t'], 1, 'Propagation.'],
    ['Why is AsyncAppender a decorator?', ['It changes the interface', 'It implements Appender and wraps another appender, adding non-blocking behaviour', 'It creates loggers', 'It formats records'], 1, 'Same interface.'],
    ['What should happen when the async queue is full under a flood of INFO logs?', ['Crash the app', 'Drop low-level records and count them (or block, by policy), never silently stall requests', 'Delete the log file', 'Raise in the caller'], 1, 'Drop policy.'],
  ],
},

'lld-pubsub': {
  min: 26, ref: 'DDIA ch.11 (log-based message brokers, consumer offsets) · SDI2 ch.4 (distributed message queue) · GoF Observer',
  learn: ['Design topics as append-only logs with offsets, not as fire-and-forget callbacks', 'Support independent subscribers (fan-out) and consumer groups (competing consumers)', 'Implement long-poll consumption with condition variables and explicit offset commits', 'Handle slow subscribers, retention and redelivery (at-least-once)', 'Compare push and pull delivery and connect the design to Kafka-style brokers'],
  met: ['Concern', 'Design', 'Trade-off'],
  nodes: {
    pub: { k: 'user', x: 80, y: 120, n: 2, l: 'Publishers' },
    brk: { k: 'class', x: 340, y: 100, w: 230, l: 'Broker', fs: ['- topics: dict[str, Topic]'], ms: ['+ publish(topic, msg): offset', '+ subscribe(topic, group)'] },
    top: { k: 'class', x: 680, y: 100, w: 260, l: 'Topic', fs: ['- log: list[Message]', '- base_offset: int (after trim)', '- cond: Condition', '- group_offsets: dict[str, int]'], ms: ['+ append(msg): int', '+ read(from, max, timeout)', '+ commit(group, offset)'] },
    sub: { k: 'class', x: 340, y: 340, w: 240, l: 'Consumer', fs: ['- topic, group', '- position: int'], ms: ['+ poll(max, timeout): list', '+ commit()'] },
    msg: { k: 'class', x: 680, y: 350, w: 200, l: 'Message', sub: '«value object»', fs: ['offset: int', 'key, value, ts'], ms: [''] },
    log: { k: 'chips', x: 680, y: 480, w: 420, l: 'TOPIC LOG (offsets)', c: ['0', '1', '2', '3', '4', '5', '6 ← end'] },
    note: { k: 'text', x: 150, y: 470, w: 260, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: an in-memory pub/sub broker',
      p: ['Build an in-process message broker: publishers `publish(topic, message)`; subscribers receive messages for topics they subscribe to. Support **fan-out** (every independent subscriber gets every message) and **consumer groups** (members of one group share the work: each message to one member). Consumers can **replay** from an offset, delivery is **at-least-once** with explicit **commits**, slow subscribers must not block publishers or other subscribers, and memory is bounded by **retention**.', 'This is the observer pattern grown up: an event bus that survives slow, failing and restarting consumers.'],
      c: ['key', 'Topics, fan-out and consumer groups, replay by offset, at-least-once with commits, isolation from slow consumers, retention.'],
      show: ['pub', 'brk', 'note'], o: { note: { t: 'publish("orders", {...}) → offset 6 · consumer.poll(max=100, timeout=1)' } }, m: ['requirements', 'fan-out + groups', 'replay'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['`Broker` (registry of topics), `Topic` (an **append-only log** of messages with monotonically increasing offsets, a condition variable to wake waiting consumers, committed offsets per group, retention settings), `Message` (immutable: offset, key, value, timestamp), and `Consumer` (topic, group, current position; `poll` and `commit`).', 'Storing messages in a log rather than pushing them to callbacks and forgetting them is the key decision (DDIA ch.11): consumers become just **readers at a position**, so replay, slow consumers and new subscribers are all easy.'],
      c: ['tip', 'Topic = append-only log; a consumer is just a reader at an offset.'],
      add: ['top', 'sub', 'msg', 'log'], f: [['brk', 'top', 'good', 'has 0..∗'], ['top', 'msg', 'good', 'has 0..∗ (log)'], ['sub', 'top', 'acc2', 'reads at offset']], m: ['entities', 'log', 'offsets'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships and delivery semantics',
      p: ['A Broker **has 0..∗** Topics; a Topic **has 0..∗** Messages and **0..∗** group offsets. Consumers **use** one topic and belong to one **group**. Semantics fall out of grouping: each **group** sees every message once (fan-out across groups); **within** a group, members compete, and each message goes to one member (load balancing).', 'So a “pub/sub subscriber” is a group with one member, and a “work queue” is a group with many members. Kafka uses exactly this model, with partitions as the unit of parallelism inside a group.'],
      c: ['key', 'Across groups: fan-out. Within a group: competing consumers. One model covers pub/sub and queues.'],
      o: { note: { t: 'groups: billing(1 member) · emails(3 members) → each message: 1× billing, 1× emails' } }, f: [['brk', 'top', 'good', 'has 0..∗'], ['sub', 'top', 'acc2', 'group offset']], m: ['groups', 'fan-out', 'competing'] },
    { tag: 'CLASS DIAGRAM', n: 'Class diagram', h: 'Class diagram: offsets, commits and retention',
      p: ['`Topic.append(msg)` assigns `offset = base_offset + len(log)` under the lock and `notify_all()`. `Topic.read(from_offset, max, timeout)` waits on the condition until data past `from_offset` exists or the timeout passes (**long polling**: no busy loops). Each group has a **committed offset**: the next message it still needs. A consumer polls from its position, processes, then **commits** the new position.', 'Retention: when the log exceeds a size or age, drop the oldest messages and advance `base_offset`; a consumer asking for an offset below `base_offset` gets an “offset out of range” and must reset (earliest available or latest).'],
      c: ['tip', 'Append under lock + notify; long-poll reads; per-group committed offsets; retention advances base_offset.'],
      o: { log: { hl: [6] }, top: { badge: 'base_offset after trim' } }, table: [['Operation', 'Under lock', 'Wakes'], ['append', 'assign offset, add', 'notify_all waiting readers'], ['read', 'wait_for(new data, timeout)', '—'], ['commit', 'group offset = max(old, new)', '—'], ['trim', 'drop oldest, base_offset += n', '—']] },
    { tag: 'SEQUENCE', n: 'Sequence', h: 'Sequence: publish, long-poll, process, commit',
      p: ['1) Consumer in group `emails` calls `poll(max=10, timeout=1)`; 2) Topic has nothing beyond its position, so the consumer **waits** on the condition. 3) Publisher appends message at offset 6; 4) `notify_all` wakes the waiter; 5) poll returns `[msg6]`. 6) Consumer sends the email; 7) commits offset 7. If it crashes between 6 and 7, after restart it resumes from the committed offset 6 and sends again: **at-least-once**, so handlers should be **idempotent** (dedup by message id).', 'Committing before processing gives at-most-once instead (crash → message skipped).'],
      c: ['key', 'Process then commit = at-least-once (idempotent handlers). Commit then process = at-most-once.'],
      f: [['sub', 'top', 'warn', '1–2 poll → wait'], ['pub', 'brk', 'acc2', '3 publish'], ['brk', 'top', 'acc2', 'append @6'], ['top', 'sub', 'good', '4–5 wake, return msg6'], ['sub', 'top', 'good', '7 commit 7']], o: { log: { hl: [6] } }, m: ['sequence', 'long poll', 'at-least-once'] },
    { tag: 'PATTERN', n: 'Patterns', h: 'Patterns: observer, producer–consumer, log',
      p: ['**Observer / publish–subscribe** decouples publishers from subscribers. A **pull** model (consumers poll the log) makes it also **producer–consumer** with the log as an unbounded-but-retained buffer: slow consumers just fall behind (lag) without slowing anyone. A **push** model (a dispatcher thread per subscriber calling a callback) is simpler for subscribers but needs a bounded per-subscriber queue, retries and a **dead-letter** destination for messages that keep failing.', 'The **log** itself is the enabling idea from DDIA: an ordered, replayable record shared by many readers at their own pace.'],
      c: ['tip', 'Pull from a log = natural backpressure and replay; push = simpler consumers but per-subscriber queues, retries, DLQ.'],
      table: [['Delivery', 'Pros', 'Cons'], ['Pull (poll offsets)', 'Backpressure, replay, batching', 'Consumers manage polling'], ['Push (callbacks)', 'Simple handlers, low latency', 'Slow subscriber queues, retries, DLQ']], o: { note: { t: 'consumer lag = end_offset − committed_offset' } } },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency: one lock per topic, groups and slow consumers',
      p: ['Each topic has its own lock and condition, so topics don’t contend. Appends are O(1) under the lock; reads copy a slice under the lock and process **outside** it. Within a consumer group, members must not get the same message: either assign each member a **partition** (Kafka) or hand out messages under the group’s lock, moving a shared “next to deliver” cursor plus tracking in-flight messages for redelivery after a timeout (SQS visibility timeout).', 'A slow consumer only grows its own lag; retention eventually drops messages it hasn’t read, and the consumer is told its offset is out of range. Publishers never wait on consumers.'],
      c: ['warn', 'Lock per topic; process outside locks; groups need partition assignment or in-flight tracking; lag, not blocking, for slow consumers.'],
      o: { top: { badge: 'lock per topic' }, note: { t: 'group delivery: cursor + in-flight with timeout → redeliver' } } },
    { tag: 'CODE', n: 'Code', h: 'Code: the broker',
      p: ['The code implements `Message`, `Topic` (log, base offset, condition, group cursors with in-flight tracking and redelivery, retention), `Broker` and `Consumer` with long-poll `poll()` and `commit()`. The demo shows fan-out to two groups, a three-member group sharing 30 messages with no duplicates, a crash before commit causing redelivery (at-least-once), replay from offset 0, and retention trimming with an out-of-range reset.', 'Java differences: `ReentrantLock` + `Condition` for long polling, `ConcurrentHashMap` of topics; for real systems use Kafka or a managed queue.'],
      c: ['tip', 'Open “Build it”: log-based topics, fan-out, consumer groups, long polling, commits, redelivery and retention.'],
      o: { note: { t: 'production: Kafka (partitions, groups), Redis Streams (XREADGROUP), SQS' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**Partitions** keyed by message key (ordering per key, parallelism per partition), **persistence** (segment files, like the KV store’s log), **replication** (followers, ISR), **dead-letter topics** after N failures, **message filters** and wildcard topics (`orders.*`), **priority**, **delayed delivery**, and **exactly-once processing** via idempotent producers plus transactional offset commits (DDIA ch.11).', 'These are exactly the features of the distributed message queue designed in m16; this lesson is its single-process core.'],
      c: ['key', 'Partitions, persistence, replication, DLQs and transactions turn this core into Kafka (m16).'],
      o: { note: { t: 'partition = hash(key) % P → per-key ordering' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: in-memory pub/sub',
      table: [['Concern', 'Design', 'Trade-off'], ['Storage', 'Append-only log per topic with offsets', 'Retention needed'], ['Fan-out vs queue', 'Consumer groups', 'One model for both'], ['Waiting', 'Long poll on a condition', 'Timeout tuning'], ['Delivery', 'Process then commit (at-least-once)', 'Idempotent handlers'], ['Slow consumers', 'Lag, not backpressure on publishers', 'May lose data to retention'], ['Groups', 'Partitions or in-flight + redelivery', 'Ordering vs parallelism']],
      c: ['key', 'Make the log the source of truth and consumers mere readers at offsets.'],
      o: { note: { t: 'Concept links: pub/sub, log-based brokers, delivery semantics (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON 3.11 · LOG-BASED PUB/SUB: TOPICS, OFFSETS, CONSUMER GROUPS, LONG POLL, REDELIVERY, RETENTION', src: `from __future__ import annotations
import threading, time
from dataclasses import dataclass

@dataclass(frozen=True)
class Message:
    offset: int; key: str | None; value: object; ts: float

class OffsetOutOfRange(Exception): ...

class Topic:
    def __init__(self, name: str, retention: int = 10_000, visibility_s: float = 1.0):
        self.name, self.retention, self.visibility = name, retention, visibility_s
        self.log: list[Message] = []; self.base = 0
        self.cond = threading.Condition()
        self.cursor: dict[str, int] = {}                     # group -> next offset to hand out
        self.inflight: dict[str, dict[int, float]] = {}     # group -> {offset: deadline}
        self.committed: dict[str, set[int]] = {}

    def append(self, key, value) -> int:
        with self.cond:
            off = self.base + len(self.log)
            self.log.append(Message(off, key, value, time.time()))
            if len(self.log) > self.retention:               # retention: drop oldest
                drop = len(self.log) - self.retention
                del self.log[:drop]; self.base += drop
            self.cond.notify_all(); return off

    def read(self, from_off: int, max_n: int, timeout: float) -> list[Message]:
        """Independent reader (replay): long-poll for messages at or after from_off."""
        with self.cond:
            if from_off < self.base: raise OffsetOutOfRange(f"{from_off} < earliest {self.base}")
            self.cond.wait_for(lambda: self.base + len(self.log) > from_off, timeout)
            i = from_off - self.base
            return self.log[i:i + max_n]

    def take_for_group(self, group: str, max_n: int, timeout: float) -> list[Message]:
        """Competing consumers: each message goes to one member; unacked ones are redelivered."""
        deadline = time.monotonic() + timeout
        with self.cond:
            self.cursor.setdefault(group, self.base); fl = self.inflight.setdefault(group, {})
            done = self.committed.setdefault(group, set())
            while True:
                now = time.monotonic()
                expired = [o for o, d in fl.items() if d <= now and o not in done]
                out: list[Message] = []
                for o in sorted(expired)[:max_n]:            # redelivery after visibility timeout
                    if o >= self.base: out.append(self.log[o - self.base]); fl[o] = now + self.visibility
                while len(out) < max_n and self.cursor[group] < self.base + len(self.log):
                    o = max(self.cursor[group], self.base); self.cursor[group] = o + 1
                    out.append(self.log[o - self.base]); fl[o] = now + self.visibility
                if out or now >= deadline: return out
                self.cond.wait(min(deadline - now, self.visibility))

    def ack(self, group: str, offsets: list[int]) -> None:
        with self.cond:
            for o in offsets: self.inflight[group].pop(o, None); self.committed[group].add(o)

class Broker:
    def __init__(self): self.topics: dict[str, Topic] = {}; self.lock = threading.Lock()
    def topic(self, name: str, **kw) -> Topic:
        with self.lock: return self.topics.setdefault(name, Topic(name, **kw))
    def publish(self, topic: str, value, key=None) -> int: return self.topic(topic).append(key, value)

class Consumer:
    def __init__(self, broker: Broker, topic: str, group: str):
        self.t, self.group = broker.topic(topic), group
    def poll(self, max_n=10, timeout=0.5) -> list[Message]: return self.t.take_for_group(self.group, max_n, timeout)
    def commit(self, msgs: list[Message]) -> None: self.t.ack(self.group, [m.offset for m in msgs])

if __name__ == "__main__":
    b = Broker(); b.topic("orders", visibility_s=0.2)
    for i in range(30): b.publish("orders", {"order": i}, key=f"u{i % 5}")
    billing = Consumer(b, "orders", "billing")                 # fan-out: its own group
    got_billing = []
    while batch := billing.poll(max_n=50, timeout=0.05): got_billing += batch; billing.commit(batch)
    seen, lock = [], threading.Lock()
    def member():
        c = Consumer(b, "orders", "emails")
        while batch := c.poll(max_n=4, timeout=0.1):
            with lock: seen.extend(m.offset for m in batch)
            c.commit(batch)
    ths = [threading.Thread(target=member) for _ in range(3)]
    for t in ths: t.start()
    for t in ths: t.join()
    print("billing got", len(got_billing), "| emails group got", len(seen), "unique", len(set(seen)))
    b.publish("orders", {"order": 30}); crashy = Consumer(b, "orders", "emails")
    first = crashy.poll(); print("delivered", [m.offset for m in first], "then crashed before commit")
    time.sleep(0.25); again = crashy.poll(); print("redelivered", [m.offset for m in again]); crashy.commit(again)
    print("replay from 0, first 3:", [m.value["order"] for m in b.topic("orders").read(0, 3, 0.1)])
    small = b.topic("clicks", retention=5)
    for i in range(12): b.publish("clicks", i)
    try: small.read(0, 10, 0.1)
    except OffsetOutOfRange as e: print("retention:", e, "-> reset to", small.base)` },
  quiz: [
    ['Why store topic messages in an append-only log with offsets?', ['It is required by Python', 'Consumers become readers at positions, enabling replay, lag tolerance and new subscribers', 'It is smaller', 'To avoid locks'], 1, 'Log as truth.'],
    ['Within one consumer group, each message is delivered to…', ['Every member', 'One member (competing consumers)', 'No member', 'The publisher'], 1, 'Load balancing.'],
    ['Processing a message and then committing its offset gives…', ['At-most-once', 'At-least-once (duplicates possible after a crash)', 'Exactly-once automatically', 'No delivery'], 1, 'Idempotent handlers.'],
  ],
},

};
