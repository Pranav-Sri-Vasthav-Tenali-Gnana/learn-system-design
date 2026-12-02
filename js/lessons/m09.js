// Module 09 · Distributed Systems & Consensus (DDIA ch.8–9, SDI1 ch.7). Original text; books cited as further reading.
export default {
'partial-failure': {
  min: 17, ref: 'DDIA ch.8 (Faults and Partial Failures · Unreliable Networks)',
  learn: ['Explain partial failure and why distributed systems are nondeterministic', 'List what can go wrong with a network request', 'Detect faults with timeouts and choose timeout values', 'Understand network congestion, queueing and unbounded delays', 'Contrast synchronous (circuit) and asynchronous (packet) networks'],
  met: ['Request outcome', 'Detectable?', 'Timeout'],
  nodes: {
    a: { x: 140, y: 250, l: 'Node A', i: 'server', sub: 'sends request', w: 170 },
    net: { x: 470, y: 250, l: 'Network', i: 'globe', sub: 'switches, queues', w: 170, t2: 'lb' },
    b: { x: 800, y: 250, l: 'Node B', i: 'server', sub: 'remote', w: 170 },
    cases: { k: 'chips', x: 470, y: 440, w: 560, l: 'WHAT CAN HAPPEN', c: ['request lost', 'request queued', 'B crashed', 'B paused (GC)', 'B processed, reply lost', 'reply delayed'] },
    note: { k: 'text', x: 470, y: 90, w: 420, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Partial failure', h: 'One computer vs many',
      p: ['A single computer is deterministic in a useful sense: it either works or it fails completely (and when hardware glitches, it is designed to crash rather than return wrong results). In a distributed system, **some parts can be broken while others work**: a **partial failure**. Partial failures are **nondeterministic**: the same operation may work or fail unpredictably, and you may not even know whether it succeeded.', 'This is what makes distributed systems hard. Building reliable systems from unreliable components is possible (TCP over lossy IP, error-correcting codes), but you must assume that anything can go wrong.'],
      c: ['key', 'In distributed systems, some components fail while others run, and you often cannot tell which.'],
      show: ['a', 'net', 'b', 'note'], o: { note: { t: 'Supercomputers restart a job from a checkpoint · internet services must keep running through failures' } }, f: [['a', 'net', 'acc2', 'request'], ['net', 'b', 'acc2', '']], m: ['?', '?', '?'] },
    { tag: 'PROBLEM', n: 'What can go wrong', h: 'Six ways a request can fail',
      p: ['Node A sends a request to B and gets no response. Possible causes: 1) the **request was lost** (unplugged cable); 2) the request is **waiting in a queue** and will arrive later (overloaded network or recipient); 3) **B crashed**; 4) B is **temporarily paused** (a long garbage-collection pause) and will respond later; 5) B **processed the request but the reply was lost**; 6) the reply is **delayed** and will arrive later.', 'From A’s point of view these are **indistinguishable**: it just sees no response. It cannot tell whether the operation happened.'],
      c: ['warn', 'No response tells you nothing about whether the remote operation happened.'],
      add: ['cases'], o: { b: { s: 'bad', p: '?' }, note: { t: 'Sender sees silence in all six cases' } }, f: [['a', 'net', 'bad', '???']], m: ['unknown', '!no', '—'] },
    { tag: 'CONCEPT', n: 'Timeouts', h: 'Detecting faults with timeouts',
      p: ['The usual way to handle this: a **timeout**. After some time with no response, assume the request failed (or the node is dead) and act: retry, fail over, report an error. A timeout cannot tell you whether the request was processed; if you retry, the action may happen twice (idempotency again).', 'Some faults can be detected more precisely: if the machine is up but the process crashed, the OS closes or refuses TCP connections; a process can notify others before exiting; a switch can report a link is down; a load balancer’s health check can mark a node dead. But you cannot count on such signals, and absence of a response remains the general case.'],
      c: ['key', 'Timeouts are the only general fault detector, and they are ambiguous: dead, slow and partitioned look the same.'],
      o: { b: { s: 'hot', p: 'timeout after 2 s' }, note: { t: 'Declare dead after timeout → retry elsewhere (must be idempotent)' } }, m: ['assumed failed', 'by timeout', '2 s'] },
    { tag: 'TRADE-OFF', n: 'How long?', h: 'Choosing a timeout value',
      p: ['**Too long**: users wait, and failover is slow. **Too short**: a node that is merely slow (temporarily overloaded, or pausing) is declared dead. Then its work is moved to other nodes, which adds load to an already loaded system, and actions may be performed twice. Declaring nodes dead prematurely can cause **cascading failures**.', 'If the network had a guaranteed maximum delay d and nodes always responded within r, then 2d + r would be a perfect timeout. Real networks and servers have **unbounded delays**, so timeouts must be chosen experimentally, from measured round-trip distributions, or adjusted automatically (Phi accrual failure detectors in Akka and Cassandra; TCP retransmission timeouts).'],
      c: ['warn', 'Short timeouts cause false failovers and cascades; long ones delay recovery. Measure the latency distribution.'],
      table: [['Timeout', 'Risk'], ['Too short', 'False positives, double work, cascading failure'], ['Too long', 'Slow detection, users waiting'], ['Adaptive', 'Phi accrual detectors adjust to observed jitter']],
      o: { note: { t: 'p99.9 round trip 300 ms → timeout ~1 s; or adaptive (phi accrual)' } } },
    { tag: 'THEORY', n: 'Queueing', h: 'Theory: why delays are unbounded',
      p: ['Packet delays vary mostly because of **queueing**: several nodes sending to the same destination queue at the switch port; the recipient’s CPUs are busy so the OS queues the request; virtual machines are paused while another VM uses the CPU; TCP **flow control** and **congestion control** slow senders down; lost packets are retransmitted after a timeout, which looks like extra delay to the application.', 'In shared environments (public clouds, multi-tenant data centres), **noisy neighbours** using the same links and switches cause highly variable delays. Queues grow fastest when the system is busiest, which is exactly when timeouts fire.'],
      c: ['tip', 'Delay variance comes from queues everywhere: switches, kernels, hypervisors, TCP. It peaks under load.'],
      o: { net: { s: 'hot', p: 'queue at switch port' }, note: { t: 'Switch queue · OS run queue · VM steal time · TCP congestion window · retransmits' } }, f: [['a', 'net', 'acc2', ''], ['net', 'b', 'dim', 'queued']] },
    { tag: 'CONCEPT', n: 'Partitions', h: 'Network partitions happen',
      p: ['A **network partition** (netsplit) cuts the network so that some nodes cannot reach others while each side keeps working. Partitions are not rare: studies of real data centres report network faults regularly, from misconfigured switches, failed links, software upgrades of network devices, even sharks biting undersea cables. A single node can be cut off while still running: it believes it is healthy while everyone else believes it is dead.', 'Software must be designed to tolerate partitions, or at least to fail safely rather than corrupt data (split brain). Deliberately triggering them in tests (Chaos Monkey, Jepsen) is how many bugs are found.'],
      c: ['warn', 'Partitions happen in practice. Test what your system does on each side of one.'],
      o: { net: { s: 'bad', badge: 'PARTITION' }, a: { sub: 'thinks B is dead' }, b: { s: '', p: null, sub: 'thinks A is dead' }, note: { t: 'Both sides alive, neither can reach the other' } }, f: [['a', 'net', 'bad', 'dropped'], ['b', 'net', 'bad', 'dropped']], m: ['both sides alive', 'ambiguous', '—'] },
    { tag: 'THEORY', n: 'Circuits vs packets', h: 'Theory: synchronous vs asynchronous networks',
      p: ['A traditional telephone network is **synchronous**: a call reserves a fixed amount of bandwidth along the whole route (a **circuit**), so there is no queueing and the maximum end-to-end delay is **bounded**. Data centre networks and the internet use **packet switching** instead: no reservation, packets queue, and delays are unbounded.', 'Why? Data traffic is **bursty**: a file transfer wants as much bandwidth as is available, then nothing. Packet switching uses the network far more efficiently and makes transfers as fast as possible on average. The price is variable delay. It is a cost/latency-guarantee trade-off, not a law of nature.'],
      c: ['key', 'Bounded delays need reserved resources (circuits). We chose packet networks for utilisation and accepted unbounded delay.'],
      table: [['', 'Circuit (telephone)', 'Packet (Ethernet/IP)'], ['Resources', 'Reserved per connection', 'Shared, dynamic'], ['Delay', 'Bounded', 'Unbounded (queueing)'], ['Utilisation', 'Low for bursty data', 'High'], ['Suits', 'Constant-rate audio', 'Bursty data transfers']],
      o: { net: { s: '', badge: null }, note: { t: 'Unbounded delay is a design trade-off for utilisation' } }, f: [['a', 'net', 'acc2', ''], ['net', 'b', 'acc2', '']] },
    { tag: 'CASE', n: 'GC pauses', h: 'Case: the process that paused',
      p: ['A database leader running on the JVM hits a 15-second stop-the-world garbage collection. To the rest of the cluster it is indistinguishable from a crash: timeouts fire, a new leader is elected. Then the old leader resumes, unaware that any time passed, and continues writing as if it were still leader. Other causes of pauses: VM migration or suspension, laptop lid closed, swapping to disk, SIGSTOP, slow disk I/O on a network file system.', 'Lesson 2 shows how fencing tokens stop such “zombie” leaders from corrupting data.'],
      c: ['warn', 'A process can pause for seconds at any point, without noticing. Never assume time has not passed.'],
      o: { b: { s: 'bad', badge: 'GC 15 s', sub: 'resumes as “leader”' }, note: { t: 'Paused leader = declared dead = new leader elected = zombie on resume' } }, m: ['zombie leader', 'not by itself', '—'] },
    { tag: 'CASE', n: 'Design for it', h: 'Case: designing for partial failure',
      p: ['Every remote call gets a deadline and a retry policy with backoff and budgets; operations are idempotent; failure detectors are adaptive and require several missed heartbeats; leadership uses leases and fencing; data is replicated with quorums so the system tolerates some nodes being unreachable; chaos tests and Jepsen-style tests partition the network deliberately.', 'Design question to ask for every interaction: “What happens if this request is lost, delayed, or executed but its reply lost?”'],
      c: ['tip', 'Ask of every interaction: lost? delayed? executed but reply lost? Then design the answer.'],
      o: { b: { s: '', badge: null, sub: 'remote' }, note: { t: 'Deadlines · idempotency · retries with budgets · leases + fencing · quorums · chaos tests' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: partial failure and networks',
      table: [['Idea', 'Takeaway'], ['Partial failure', 'Some parts fail, nondeterministically'], ['No response', 'Lost, queued, crashed, paused, reply lost, delayed'], ['Timeouts', 'Only general detector; ambiguous'], ['Delays', 'Unbounded, mostly queueing'], ['Partitions', 'Real and regular; test for them'], ['Packets vs circuits', 'Utilisation over bounded delay']],
      c: ['key', 'Assume messages can be lost or delayed arbitrarily and nodes can pause; design so it does not corrupt data.'],
      o: { note: { t: 'Next: unreliable clocks and ordering.' } } },
  ],
  code: { title: 'PYTHON · A PHI ACCRUAL FAILURE DETECTOR (SKETCH)', src: `import math, statistics, time

class PhiAccrual:
    """Suspicion level grows with time since the last heartbeat, relative to observed intervals."""
    def __init__(self, window=100):
        self.intervals, self.last = [], None
        self.window = window

    def heartbeat(self, now=None):
        now = now or time.monotonic()
        if self.last is not None:
            self.intervals = (self.intervals + [now - self.last])[-self.window:]
        self.last = now

    def phi(self, now=None):
        now = now or time.monotonic()
        if len(self.intervals) < 2: return 0.0
        mean = statistics.mean(self.intervals); std = statistics.stdev(self.intervals) or 1e-3
        t = now - self.last
        # P(next heartbeat arrives later than t) under a normal approximation
        p_later = 0.5 * math.erfc((t - mean) / (std * math.sqrt(2)))
        return -math.log10(max(p_later, 1e-12))

# Declare a node suspect when phi > 8 (≈ 1 in 10^8 chance it is merely late)` },
  quiz: [
    ['A request gets no response. What can the sender conclude?', ['The remote node crashed', 'The request was not processed', 'Nothing certain: lost, delayed, crashed, paused or reply lost', 'The network is down'], 2, 'Indistinguishable.'],
    ['Why can too-short timeouts cause cascading failures?', ['They use CPU', 'Slow nodes are declared dead, their load moves to others, which then become slow too', 'They lose packets', 'They block TCP'], 1, 'False positives.'],
    ['Why do data centre networks have unbounded delays?', ['Bad cables', 'Packet switching with queueing, chosen for bursty traffic and high utilisation', 'Clocks', 'Encryption'], 1, 'Design trade-off.'],
  ],
},

'clocks-ordering': {
  min: 18, ref: 'DDIA ch.8 (Unreliable Clocks · Knowledge, Truth, and Lies) · Lamport (1978)',
  learn: ['Distinguish time-of-day clocks from monotonic clocks', 'Know clock synchronisation limits (NTP drift, skew, leap seconds)', 'Avoid ordering events by timestamps across nodes (LWW pitfalls)', 'Use Lamport timestamps and understand their limits', 'Protect against zombie leaders with leases and fencing tokens'],
  met: ['Clock', 'Safe for', 'Unsafe for'],
  nodes: {
    n1: { x: 160, y: 130, l: 'Node 1', i: 'clock', sub: 'clock +3 ms', w: 170, t2: 'service' },
    n2: { x: 160, y: 380, l: 'Node 2', i: 'clock', sub: 'clock −40 ms', w: 170, t2: 'service' },
    store: { k: 'db', x: 520, y: 260, l: 'Storage', i: 'db', sub: 'LWW by timestamp', w: 190, t2: 'kv' },
    lock: { x: 860, y: 130, l: 'Lock service', i: 'lock', sub: 'leases + tokens', w: 180, t2: 'coord' },
    note: { k: 'text', x: 840, y: 380, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Two clocks', h: 'Every computer has two kinds of clock',
      p: ['A **time-of-day clock** (wall-clock time, `clock_gettime(CLOCK_REALTIME)`, `System.currentTimeMillis()`) returns the current date and time, typically synchronised with NTP. It can **jump backward or forward** when NTP corrects it, and it often ignores leap seconds. A **monotonic clock** (`CLOCK_MONOTONIC`, `System.nanoTime()`) only moves forward; its absolute value is meaningless, but the **difference** between two readings is a reliable elapsed time on that machine.', 'Rule: measure durations (timeouts, latency) with the monotonic clock; use time-of-day only when you need a real date, and never compare it across machines for ordering.'],
      c: ['key', 'Monotonic clocks measure durations; time-of-day clocks tell dates. Neither orders events across machines.'],
      show: ['n1', 'n2', 'note'], table: [['Clock', 'Can jump?', 'Use for'], ['Time-of-day', 'Yes (NTP, manual, leap second)', 'Timestamps for humans'], ['Monotonic', 'No (may be slewed slightly)', 'Timeouts, elapsed time']], o: { note: { t: 'NTP correction: wall clock jumps back 500 ms → negative “duration”' } }, m: ['two clocks', '—', '—'] },
    { tag: 'PROBLEM', n: 'Sync is imperfect', h: 'Clock synchronisation is imperfect',
      p: ['Quartz clocks **drift**: Google assumes up to 200 parts per million, i.e. 6 ms after 30 s without sync, 17 s per day. NTP can only be as accurate as network delays allow: tens of milliseconds over the internet, worse during congestion; a misconfigured NTP server or firewall silently stops sync; **leap seconds** have crashed large systems; VMs pause and their clocks jump on resume; users set device clocks arbitrarily.', 'With effort (GPS receivers, PTP, careful monitoring) you can get microsecond accuracy, as financial regulators require (MiFID II), but most systems run with **unknown skew of milliseconds or more**.'],
      c: ['warn', 'Assume clocks on different machines disagree by an unknown amount that can grow suddenly.'],
      o: { n2: { s: 'bad', p: '40 ms behind' }, note: { t: 'Drift 200 ppm · NTP over WAN ± tens of ms · leap seconds · VM pauses' } } },
    { tag: 'PROBLEM', n: 'LWW danger', h: 'Ordering events by timestamps loses data',
      p: ['Last-write-wins across replicas (Cassandra, Riak) keeps the write with the larger timestamp. Client A writes x = 1 on node 1 (clock ahead by 3 ms) at 42.004; client B, **causally after A** (it read x = 1), increments x to 2 on node 2 (clock behind by 40 ms) at 42.003. Node 2’s write has the **smaller** timestamp, so LWW discards B’s later write. Silently.', 'LWW cannot distinguish writes that happened in quick succession from truly concurrent ones, and a node with a fast clock can make its writes win for as long as its clock is ahead. Ordering by physical timestamps is fundamentally unsafe; logical clocks (version vectors, Lamport timestamps) are the fix.'],
      c: ['warn', 'Timestamp ordering across nodes can discard causally later writes. Use logical clocks for ordering.'],
      add: ['store'], o: { store: { s: 'bad', p: 'keeps x = 1 (B’s x = 2 lost)' }, note: { t: 'A: ts 42.004 (clock +3 ms) · B (after A): ts 42.003 (clock −40 ms) → B loses' } }, f: [['n1', 'store', 'acc2', 'x=1 @42.004'], ['n2', 'store', 'bad', 'x=2 @42.003']], m: ['time-of-day', 'humans', '!ordering'] },
    { tag: 'CONCEPT', n: 'Confidence intervals', h: 'Clock readings have a confidence interval',
      p: ['A clock reading is really a range: “between 10.3 and 10.5 s, with 95% confidence”, depending on drift since the last sync and the sync’s own uncertainty. Most APIs hide this. Google’s **TrueTime** (Spanner) exposes it: `TT.now()` returns `[earliest, latest]`. Spanner implements snapshot isolation across data centres by **waiting out the uncertainty** before committing a read-write transaction, so commit timestamps reflect causality; it keeps the interval around 7 ms using GPS receivers and atomic clocks in every data centre.', 'Without such hardware, systems use **hybrid logical clocks** (CockroachDB) that combine physical time with a logical counter and handle uncertainty by restarting reads.'],
      c: ['tip', 'Treat a timestamp as an interval. Spanner waits out the uncertainty; HLC systems restart reads inside it.'],
      o: { store: { s: '', p: 'commit-wait ≈ ε' }, note: { t: 'TrueTime: [earliest, latest], ε ≈ 1–7 ms · commit waits ε before acknowledging' } } },
    { tag: 'CONCEPT', n: 'Lamport clocks', h: 'Logical clocks: Lamport timestamps',
      p: ['Leslie Lamport (1978): each node keeps a counter; every operation increments it; every message carries the sender’s counter; on receiving a message, a node sets its counter to `max(local, received) + 1`. A **Lamport timestamp** is the pair `(counter, node id)`. Ordering by counter, then node id, gives a **total order consistent with causality**: if A happened before B, A’s timestamp is smaller.', 'Limitation: the order emerges only **after the fact**. To decide right now whether a username is taken, a node would need to know that no other node has assigned a smaller timestamp to the same username, which requires hearing from every node. Lamport timestamps order events but do not make decisions safe in real time; that needs total order broadcast or consensus (lesson 5).'],
      c: ['key', 'Lamport timestamps give a causality-consistent total order, but only in hindsight, so they cannot enforce uniqueness alone.'],
      table: [['Event', 'Node 1 counter', 'Node 2 counter'], ['N1 write', '1', '0'], ['N1 sends to N2', '2', '—'], ['N2 receives', '—', 'max(0, 2) + 1 = 3'], ['N2 write', '—', '4']],
      o: { store: { p: 'order by (counter, node)' }, note: { t: 'receive: c = max(c, msg.c) + 1 → causal order preserved' } } },
    { tag: 'PROBLEM', n: 'Zombie leader', h: 'Problem: the lease that expired during a pause',
      p: ['A node holds a **lease** (a lock with a timeout) on a file in storage: only the lease holder may write. Its code checks “is my lease still valid for 10 more seconds?”, then writes. Between the check and the write, the process pauses for 15 s (GC). The lease expires, another node acquires it and writes. The first node resumes and **writes too**, believing it still holds the lease: corrupted file.', 'This happened to HBase. Checking the clock before acting is not enough, because the process can pause right after the check.'],
      c: ['warn', 'A node cannot know it still holds a lease at the instant its write lands. Pauses happen between check and act.'],
      add: ['lock'], o: { lock: { s: 'hot', p: 'lease → node 2' }, n1: { s: 'bad', badge: 'PAUSED 15 s', sub: 'still thinks it is leader' }, store: { s: 'bad', p: 'two writers' }, note: { t: 'check lease ✓ → pause → lease expires → node 2 writes → node 1 writes too' } }, f: [['n1', 'store', 'bad', 'stale write'], ['n2', 'store', 'acc2', 'valid write']], m: ['lease', 'short ops', '!pauses'] },
    { tag: 'SOLUTION', n: 'Fencing tokens', h: 'Fencing tokens',
      p: ['Every time the lock service grants a lease, it also returns a **fencing token**: a number that increases with every grant (ZooKeeper’s zxid or a node version can serve). Every write to storage must include the token, and the **storage service rejects any write with a token lower than the highest it has already processed**. The zombie’s write carries token 33 after the new holder wrote with token 34, so it is rejected.', 'The key insight: the resource being protected must check the token itself; the client cannot be trusted to know it is a zombie. This also protects against buggy or malicious (non-Byzantine) clients only to the extent the storage enforces it.'],
      c: ['key', 'Monotonic fencing tokens checked by the storage itself stop stale lease holders from writing.'],
      o: { lock: { s: 'good', p: 'token 34 → node 2' }, n1: { s: 'hot', badge: null, sub: 'resumes with token 33' }, store: { s: 'good', p: 'max token 34: reject 33' }, note: { t: 'write(token=33) after write(token=34) → rejected' } }, f: [['n2', 'store', 'good', 'token 34 ✓'], ['n1', 'store', 'bad', 'token 33 ✗']], d: ['+ Monotonic fencing token per lease', '+ Storage rejects stale tokens'], m: ['lease + token', 'safe', 'none'] },
    { tag: 'THEORY', n: 'Majority truth', h: 'Theory: the truth is defined by the majority',
      p: ['A node cannot trust its own judgement: it may believe it is the leader, alive, holding a lease, while the rest of the system has moved on. Distributed algorithms therefore rely on a **quorum**: decisions are made by a majority of nodes, so a single node’s mistaken belief (or its pause) cannot make the system inconsistent. If a quorum declares a node dead, it is dead, even if it disagrees.', 'This also covers **Byzantine faults** only if the algorithm is designed for them: nodes that lie or send corrupted messages (aerospace, blockchains). Most data-centre systems assume nodes are honest but unreliable.'],
      c: ['tip', 'Decisions belong to a quorum, not to any single node’s view of itself.'],
      o: { note: { t: 'Node thinks “I am leader” · quorum says “no” → quorum wins' } } },
    { tag: 'CASE', n: 'Practical rules', h: 'Case: practical rules for time',
      p: ['Use monotonic clocks for timeouts and durations. Do not order cross-node events by wall-clock time; use version numbers, Lamport/hybrid logical clocks, or a single sequencer. Monitor clock offset on every machine and alert on drift; treat a node with a badly skewed clock as faulty. Leases need fencing tokens; locks need epochs. Use ID generators that tolerate clock skew (lesson 7).', 'If a business rule depends on real time (“expires at midnight UTC”), decide which single service is the authority for that time.'],
      c: ['tip', 'Monotonic for durations, logical clocks for ordering, fencing for leases, monitoring for drift.'],
      o: { note: { t: 'Alert if |clock offset| > 100 ms · evict node if > 500 ms' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: clocks and ordering',
      table: [['Concept', 'Takeaway'], ['Time-of-day vs monotonic', 'Dates vs durations'], ['Sync limits', 'Drift, NTP error, leap seconds, pauses'], ['LWW by timestamp', 'Can discard causally later writes'], ['Confidence interval', 'TrueTime / HLC'], ['Lamport timestamps', 'Causal total order, after the fact'], ['Fencing tokens', 'Storage rejects stale lease holders']],
      c: ['key', 'Physical clocks are approximate; use logical clocks for order and fencing for authority.'],
      o: { note: { t: 'Next: linearizability and CAP.' } } },
  ],
  code: { title: 'PYTHON · LAMPORT CLOCK + FENCED STORAGE', src: `class LamportClock:
    def __init__(self, node_id): self.c, self.node = 0, node_id
    def tick(self): self.c += 1; return (self.c, self.node)          # local event / send
    def receive(self, msg_c): self.c = max(self.c, msg_c) + 1; return (self.c, self.node)

class FencedStorage:
    """The protected resource itself enforces monotonic fencing tokens."""
    def __init__(self): self.max_token, self.data = 0, {}
    def write(self, key, value, token):
        if token < self.max_token:
            raise PermissionError(f"stale token {token} < {self.max_token}")
        self.max_token = token
        self.data[key] = value

s = FencedStorage()
s.write("file", "from node 2", token=34)
try:
    s.write("file", "from zombie node 1", token=33)      # paused leader wakes up
except PermissionError as e:
    print("rejected:", e)

# Durations: use a monotonic clock, never wall-clock time
import time
t0 = time.monotonic(); ...; elapsed = time.monotonic() - t0` },
  quiz: [
    ['Which clock should measure a timeout?', ['Time-of-day clock', 'Monotonic clock', 'NTP server time', 'Client device clock'], 1, 'Never jumps backward.'],
    ['Why is last-write-wins by timestamp dangerous across nodes?', ['Timestamps are too long', 'Clock skew can make a causally later write look older, silently discarding it', 'It needs consensus', 'It is slow'], 1, 'Unsafe ordering.'],
    ['How does a fencing token prevent a paused former leader from corrupting data?', ['It restarts the node', 'Storage rejects writes carrying a token lower than one it has already seen', 'It syncs clocks', 'It extends the lease'], 1, 'Checked by the resource.'],
  ],
},

'linearizability-cap': {
  min: 18, ref: 'DDIA ch.9 (Linearizability) · Gilbert & Lynch (2002) · Abadi “PACELC” (2012)',
  learn: ['Define linearizability as “behaves like a single copy”', 'Spot linearizability violations from a timeline', 'Know where linearizability is needed: locks, leader election, uniqueness, cross-channel timing', 'Know which replication methods can be linearizable', 'State CAP correctly and use PACELC to reason about latency'],
  met: ['System', 'Linearizable?', 'During partition'],
  nodes: {
    alice: { k: 'user', x: 110, y: 130, n: 1, l: 'Alice' },
    bob: { k: 'user', x: 110, y: 390, n: 1, l: 'Bob' },
    l: { k: 'db', x: 480, y: 130, l: 'Leader', i: 'db', sub: 'score = 2', w: 170, t2: 'kv' },
    f: { k: 'db', x: 480, y: 390, l: 'Follower', i: 'db', sub: 'score = 1 (lagging)', w: 190, t2: 'kv' },
    note: { k: 'text', x: 850, y: 260, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'One copy', h: 'Linearizability: pretend there is only one copy',
      p: ['Eventual consistency forces applications to cope with stale reads. A much stronger model: **linearizability** (also called atomic consistency, strong consistency, immediate consistency or external consistency). The system appears to have **only one copy of the data**, and every operation takes effect **atomically at some instant** between its start and end. Once any read has returned a new value, all later reads (by anyone) must return that value or a newer one.', 'It is a **recency guarantee**: reads never go back in time, across all clients.'],
      c: ['key', 'Linearizable: behaves like a single copy; once a new value is visible to anyone, it is visible to everyone after.'],
      show: ['alice', 'bob', 'l', 'f', 'note'], o: { note: { t: 'Every operation appears to happen at one instant between its start and end' } }, m: ['?', '?', '?'] },
    { tag: 'PROBLEM', n: 'Violation', h: 'A linearizability violation',
      p: ['The World Cup final ends. Alice refreshes the score page (served by the up-to-date leader) and sees the final score; she shouts it across the room. Bob, hearing her, refreshes his page: his request hits a lagging follower and shows the game still in progress. Bob’s request started **after** Alice’s completed, yet he saw an **older** value. That is not linearizable.', 'Under eventual consistency this is allowed. If it matters, you need linearizability.'],
      c: ['warn', 'Reading an older value after someone else has read a newer one violates linearizability.'],
      o: { l: { s: 'good', p: 'final: 1–0' }, f: { s: 'bad', p: 'still 0–0' }, note: { t: 'Alice reads new (done) → Bob reads later → old ✗' } }, f: [['alice', 'l', 'good', 'final'], ['bob', 'f', 'bad', 'in progress']], m: ['async replicas', '!no', '—'] },
    { tag: 'CONCEPT', n: 'Where needed', h: 'Where linearizability is required',
      p: ['**Locking and leader election**: all nodes must agree who holds the lock; ZooKeeper and etcd provide linearizable operations for this. **Uniqueness constraints**: a username or a seat must be claimed by exactly one user, which is like acquiring a lock on that value; bank balances not going negative are similar. **Cross-channel timing dependencies**: a web server stores an uploaded image in a file store and then enqueues a message asking a worker to resize it; if the worker reads the file store from a lagging replica, it may see the old image or none: the message travelled faster than replication.', 'In each case two communication channels or two clients must agree on the current state.'],
      c: ['key', 'Locks, leader election, uniqueness and cross-channel workflows need linearizability.'],
      table: [['Use', 'Why'], ['Leader election / locks', 'Exactly one holder'], ['Unique usernames, seats', 'Exactly one claim succeeds'], ['Account balance checks', 'No double spending'], ['Image upload + queue', 'Worker must see the stored file']],
      o: { note: { t: 'Upload → store file (replicating…) → enqueue resize → worker reads stale replica ✗' } } },
    { tag: 'CONCEPT', n: 'Which replication', h: 'Which replication methods can be linearizable?',
      p: ['**Single-leader** replication: potentially linearizable if reads go to the leader (or synchronously updated followers) and the system knows for sure who the leader is (split brain breaks it); asynchronous followers are not. **Consensus algorithms** (Raft, ZooKeeper’s Zab): linearizable by design. **Multi-leader**: not linearizable (concurrent writes on several nodes). **Leaderless** quorums: generally not, even with w + r > n, because of clock-based LWW and sloppy quorums; can be made linearizable for reads/writes (but not compare-and-set) with synchronous read repair, at a performance cost.'],
      c: ['tip', 'Linearizable: consensus, single-leader with leader reads. Not: multi-leader, most leaderless setups.'],
      table: [['Replication', 'Linearizable?'], ['Single-leader, reads from leader', 'Potentially (beware split brain)'], ['Consensus (Raft, Zab, Paxos)', 'Yes'], ['Multi-leader', 'No'], ['Leaderless (Dynamo-style)', 'Generally no']],
      o: { note: { t: 'Raft-based stores: linearizable reads via leader + quorum check / ReadIndex' } } },
    { tag: 'THEORY', n: 'CAP', h: 'Theory: the CAP theorem, stated carefully',
      p: ['If your system needs linearizability and some replicas are disconnected by a **network partition**, the disconnected replicas **cannot process requests** (they must wait or return errors): the system is unavailable there. If the system must stay available on both sides of a partition, it **cannot be linearizable**. That is CAP: when a Partition happens, choose **Consistency** (linearizability) or **Availability**.', 'CAP is often misquoted as “pick 2 of 3”. Partitions are not optional, they happen, so the real choice is C or A **during a partition**. The theorem is narrow: one consistency model, one kind of fault, no mention of latency, so it says little about everyday design. Its historical value was to encourage designs beyond strict consistency.'],
      c: ['key', 'CAP: during a partition, linearizable systems lose availability on the minority side; available systems lose linearizability.'],
      table: [['During a partition', 'CP choice', 'AP choice'], ['Behaviour', 'Minority side rejects/waits', 'Both sides serve'], ['Consistency', 'Linearizable', 'Eventual'], ['Examples', 'ZooKeeper, etcd, Spanner', 'Cassandra, Dynamo-style, DNS']],
      o: { l: { s: 'good', sub: 'majority side' }, f: { s: 'bad', sub: 'cut off: reject or stale?' }, note: { t: 'Partition: minority replica must refuse (CP) or answer stale (AP)' } }, f: [['alice', 'l', 'good', ''], ['bob', 'f', 'bad', '?']], m: ['partitioned', 'C or A', 'choose'] },
    { tag: 'CONCEPT', n: 'PACELC', h: 'PACELC: the latency trade-off every day',
      p: ['Even without partitions, linearizability is **slow**: each read or write needs coordination with other replicas, and the response time is at least proportional to the uncertainty of network delays. That is why many systems give it up even when the network is fine (even RAM on a multi-core CPU is not linearizable without memory barriers, for performance). **PACELC**: if **P**artition, choose **A** or **C**; **E**lse, choose **L**atency or **C**onsistency.', 'DynamoDB and Cassandra (default settings) are PA/EL; Spanner and ZooKeeper PC/EC; MongoDB defaults are often described as PA/EC. PACELC reflects the trade-off engineers face daily: consistency costs latency.'],
      c: ['key', 'PACELC: in a partition, A vs C; else, latency vs consistency. Strong consistency always costs latency.'],
      table: [['System', 'Partition', 'Normal'], ['Cassandra / Dynamo (default)', 'A', 'L'], ['Spanner, ZooKeeper, etcd', 'C', 'C'], ['MongoDB (typical)', 'A', 'C']],
      o: { f: { s: '', sub: 'score = 1 (lagging)' }, note: { t: 'Linearizable write across 3 regions ≈ ≥ 1 cross-region RTT every time' } }, m: ['no partition', 'costs latency', '—'] },
    { tag: 'CONCEPT', n: 'Linearizable reads', h: 'How systems serve linearizable reads',
      p: ['A leader cannot simply answer from its local state: it might have been deposed by a newer leader during a partition and not know it. Raft-based systems confirm leadership before answering: the **ReadIndex** protocol records the commit index and confirms with a quorum heartbeat; or the leader holds a **lease** (time-based, relying on bounded clock drift); or the read is put through the log like a write. ZooKeeper reads are served locally (not linearizable) unless the client calls `sync()` first.', 'Every method costs at least a round trip to a quorum or a clock assumption.'],
      c: ['tip', 'Linearizable reads need a quorum check (ReadIndex), a leader lease, or going through the log.'],
      o: { note: { t: 'etcd: linearizable reads by default (ReadIndex); serializable reads opt-in, faster but may be stale' } } },
    { tag: 'CASE', n: 'Uniqueness', h: 'Case: claiming unique usernames globally',
      p: ['A global app lets users pick usernames in any region. With an AP database replicating asynchronously, two users in different regions can claim “ada” simultaneously, and both succeed. Options: route all username claims to a **single linearizable service** (a consensus-backed store or a single-leader database region) and accept the cross-region latency for this rare operation; or allocate username **ranges per region** (not user-friendly); or claim optimistically and resolve conflicts later by renaming one user (bad experience).', 'The usual answer: linearizable for the rare, invariant-critical operation; eventual everywhere else.'],
      c: ['key', 'Use linearizability surgically: for the few operations with global invariants.'],
      o: { note: { t: 'Claims → etcd/Spanner (+80 ms, rare) · profile reads → local replicas (fast)' } } },
    { tag: 'CASE', n: 'Jepsen', h: 'Case: testing consistency claims',
      p: ['Kyle Kingsbury’s **Jepsen** tests run real databases under network partitions, clock skew and process pauses, record client operation histories, and check them against consistency models with a linearizability checker (Knossos, Elle). Many databases have been found to lose acknowledged writes or violate their advertised guarantees under partitions; vendors often fixed bugs afterwards.', 'Read the Jepsen report for any database you plan to rely on for strong guarantees, and test your own system’s failure behaviour similarly.'],
      c: ['tip', 'Check Jepsen analyses before trusting a database’s consistency claims.'],
      o: { note: { t: 'Jepsen: partitions + skew + pauses → record history → check linearizability' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: linearizability and CAP',
      table: [['Idea', 'Takeaway'], ['Linearizability', 'Single-copy illusion, recency guarantee'], ['Needed for', 'Locks, leaders, uniqueness, cross-channel timing'], ['Achievable with', 'Consensus; single-leader with leader reads'], ['CAP', 'During partitions: linearizability or availability'], ['PACELC', 'Otherwise: latency or consistency'], ['Reads', 'ReadIndex, leases or via the log']],
      c: ['key', 'Linearizability is powerful and costly; apply it where invariants need it and measure the latency.'],
      o: { note: { t: 'Next: a map of consistency models.' } } },
  ],
  code: { title: 'BASH + PYTHON · LINEARIZABLE VS STALE READS IN ETCD', src: `# Linearizable read (default): leader confirms leadership with a quorum (ReadIndex)
etcdctl get /usernames/ada
# Serializable read: served by the local member, may be stale, lower latency
etcdctl get /usernames/ada --consistency=s

# Claim a username atomically (compare-and-set via transaction)
etcdctl txn <<'EOF'
create("/usernames/ada") = "0"

put /usernames/ada "user-42"

get /usernames/ada
EOF

# Python (etcd3): the same CAS
# ok, _ = client.transaction(compare=[client.transactions.create('/usernames/ada') == 0],
#                            success=[client.transactions.put('/usernames/ada', 'user-42')],
#                            failure=[])` },
  quiz: [
    ['Which scenario violates linearizability?', ['Two clients read the same value', 'Bob’s read starts after Alice’s read returned a new value, yet Bob sees the old value', 'A write takes 10 ms', 'Replicas use LWW'], 1, 'Recency violation.'],
    ['What does CAP actually say?', ['Pick any 2 of 3 at design time', 'During a network partition, choose between linearizability and availability', 'Consistency is impossible', 'Partitions never happen'], 1, 'Careful statement.'],
    ['PACELC adds which trade-off?', ['Durability vs speed', 'Latency vs consistency when there is no partition', 'Cost vs availability', 'Throughput vs CPU'], 1, 'Everyday trade-off.'],
  ],
},

'consistency-models': {
  min: 16, ref: 'DDIA ch.9 (Ordering Guarantees) · Bailis et al. (2013) · jepsen.io/consistency',
  learn: ['Lay out the main consistency models from strongest to weakest', 'Distinguish linearizability from serializability', 'Explain causal consistency and why it is the strongest model that stays available', 'Know sequential consistency and eventual consistency precisely', 'Pick a model per use case'],
  met: ['Model', 'Available in partition?', 'Cost'],
  nodes: {
    lad: { k: 'chips', x: 500, y: 110, w: 700, l: 'STRONGER ← → WEAKER', c: ['strict serializable', 'linearizable', 'sequential', 'causal', 'PRAM / read-your-writes', 'eventual'] },
    a: { x: 200, y: 330, l: 'Client A', i: 'user', w: 150, t2: 'client' },
    b: { x: 500, y: 330, l: 'Replica set', i: 'db', w: 170, t2: 'kv' },
    c: { x: 800, y: 330, l: 'Client B', i: 'user', w: 150, t2: 'client' },
    note: { k: 'text', x: 500, y: 460, w: 520, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'A spectrum', h: 'Consistency is a spectrum',
      p: ['A **consistency model** is a contract: which results reads may return, given the writes that happened. Stronger models are easier to program against but cost latency and availability; weaker models are cheaper but push anomalies onto the application. The Jepsen project’s map organises them as a hierarchy: stronger models imply weaker ones.', 'This lesson walks down the ladder.'],
      c: ['key', 'Each model is a contract about which reads are allowed. Stronger = simpler to use, costlier to run.'],
      show: ['lad', 'note'], o: { note: { t: 'Choose the weakest model your application can tolerate, per operation' } }, m: ['—', '—', '—'] },
    { tag: 'CONCEPT', n: 'Linearizable', h: 'Linearizability (single object)',
      p: ['A **single-object**, real-time guarantee: each read and write appears to take effect at one instant within its call, and that order respects real time across all clients. It says nothing about multi-object transactions. As we saw, it cannot remain available on the minority side of a partition.', 'Typical providers: etcd, ZooKeeper (with sync), Spanner, CockroachDB (per key), DynamoDB strongly consistent reads within a region.'],
      c: ['tip', 'Linearizability: real-time order on single objects.'],
      o: { lad: { hl: [1] }, note: { t: 'register semantics: read returns the latest completed write (real time)' } }, m: ['linearizable', 'no', 'high'] },
    { tag: 'CONCEPT', n: 'vs serializability', h: 'Linearizability vs serializability',
      p: ['They sound similar and are often confused. **Serializability** (Module 08) is an **isolation** property of **transactions** over many objects: the outcome equals *some* serial order, which need not match real time. **Linearizability** is a **recency** guarantee on **individual objects** in real time. A database can be serializable but not linearizable (SSI reads from a snapshot that may be slightly old), or linearizable per key without multi-key transactions.', 'Both together is **strict serializability** (or strong one-copy serializability): transactions appear in an order consistent with real time. Spanner and FoundationDB provide it.'],
      c: ['key', 'Serializable: transactions, some serial order. Linearizable: single objects, real-time order. Both: strict serializable.'],
      table: [['', 'Serializability', 'Linearizability'], ['Scope', 'Multi-object transactions', 'Single objects'], ['Order', 'Any serial order', 'Real-time order'], ['Category', 'Isolation', 'Consistency/recency'], ['Both', 'Strict serializability', 'Strict serializability']],
      o: { lad: { hl: [0, 1] }, note: { t: '2PL and actual serial execution are usually strictly serializable; SSI is serializable but not linearizable' } } },
    { tag: 'CONCEPT', n: 'Sequential', h: 'Sequential consistency',
      p: ['All clients see all operations in **one total order** that is consistent with each client’s own program order, but that order need not match real time across clients. Bob might see Alice’s write “late” as long as everyone sees the same order and nobody sees operations out of their issuer’s order.', 'Weaker than linearizability (no real-time constraint), stronger than causal (one global order for unrelated operations too). ZooKeeper’s regular reads give clients a sequentially consistent view per session.'],
      c: ['tip', 'Sequential: one agreed order respecting each client’s order, not necessarily real time.'],
      o: { lad: { hl: [2] }, note: { t: 'Everyone sees writes in the same order; it may lag real time' } }, m: ['sequential', 'no', 'medium'] },
    { tag: 'CONCEPT', n: 'Causal', h: 'Causal consistency',
      p: ['Operations that are **causally related** (one depends on, or was influenced by, the other) are seen by everyone in causal order; **concurrent** operations may be seen in different orders by different clients. Questions before answers; a comment after the post it replies to; a permission change before the action it permits.', 'Causal consistency is the **strongest model that remains available during network partitions** (each side can continue serving without violating causality). It needs causal dependency tracking: version vectors, or Lamport-style dependencies attached to writes. Systems: COPS, MongoDB causal sessions, many CRDT-based systems.'],
      c: ['key', 'Causal consistency: respects cause → effect, stays available under partitions. Often the sweet spot.'],
      o: { lad: { hl: [3] }, note: { t: 'Post before its replies; concurrent posts may appear in any order' } }, f: [['a', 'b', 'acc2', 'post'], ['c', 'b', 'good', 'reply after post']], m: ['causal', '+yes', 'tracking metadata'] },
    { tag: 'THEORY', n: 'Causality vs total order', h: 'Theory: total order vs partial order',
      p: ['Linearizability implies a **total order**: any two operations can be compared (one happened first). Causality is a **partial order**: some operations are concurrent and therefore incomparable. A linearizable system is automatically causal (the total order contains the causal order), so linearizability is stronger.', 'The cost of linearizability comes from needing to order everything, including unrelated operations, which requires coordination. Causal consistency orders only what must be ordered, which is why it can stay available and is cheaper. Many systems that appear to need linearizability really only need causality.'],
      c: ['tip', 'Linearizability orders everything (total); causality orders only related operations (partial).'],
      o: { note: { t: 'Concurrent likes on different posts need no ordering; a reply must follow its post' } } },
    { tag: 'CONCEPT', n: 'Session guarantees', h: 'Session guarantees and eventual consistency',
      p: ['Below causal: **PRAM / FIFO consistency** (writes from one client seen in order), and the session guarantees from Module 06: **read-your-writes**, **monotonic reads**, **monotonic writes**, **writes follow reads**. Together the session guarantees give causal consistency within a session.', 'At the bottom, **eventual consistency**: if writes stop, replicas converge. It says nothing about what reads return in the meantime. **Strong eventual consistency** (CRDTs) adds: replicas that received the same updates are in the same state.'],
      c: ['tip', 'Session guarantees are cheap patches over eventual consistency; CRDTs give strong eventual consistency.'],
      o: { lad: { hl: [4, 5] }, note: { t: 'Eventual: converge after writes stop · SEC: same updates → same state' } }, m: ['eventual', '+yes', 'low'] },
    { tag: 'TRADE-OFF', n: 'Pick per operation', h: 'Choosing a model per operation',
      p: ['Usernames, seat reservations, leader election, account balances at withdrawal: **linearizable** or strict serializable. Comments, chat messages, social interactions: **causal** (with session guarantees). Like counts, view counters, recommendations, analytics: **eventual** (often CRDT counters). Many modern databases let you choose per request (Cassandra consistency levels, DynamoDB consistent reads, MongoDB read/write concerns, etcd serializable vs linearizable reads).', 'Measure the latency cost of each choice and document which operations depend on which guarantee.'],
      c: ['key', 'Mix models: strong for invariants, causal for conversations, eventual for counters and feeds.'],
      table: [['Operation', 'Model'], ['Claim username / book seat', 'Linearizable'], ['Transfer money', 'Strict serializable'], ['Chat thread', 'Causal'], ['Like counter', 'Eventual (CRDT)'], ['Feed ranking', 'Eventual']],
      o: { note: { t: 'Per-request knobs: Cassandra CL, DynamoDB ConsistentRead, MongoDB readConcern' } } },
    { tag: 'CASE', n: 'MongoDB sessions', h: 'Case: causal sessions in MongoDB',
      p: ['MongoDB supports **causally consistent sessions**: within a session, with `readConcern: majority` and `writeConcern: majority`, the driver passes an `afterClusterTime` token with each read, so a read on any member waits until that member has applied the session’s earlier operations. The client gets read-your-writes, monotonic reads, monotonic writes and writes-follow-reads, even when reading from secondaries.', 'This shows how causal guarantees are implemented in practice: carry a logical timestamp, and make replicas wait until they have caught up to it.'],
      c: ['tip', 'Causal sessions = carry a cluster-time token; replicas wait until they reach it before answering.'],
      o: { note: { t: 'session.read(after_cluster_time = t_last_write) → secondary waits for t' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: consistency models',
      table: [['Model', 'Guarantee', 'Available in partition?'], ['Strict serializable', 'Transactions in real-time order', 'No'], ['Linearizable', 'Single-object real-time recency', 'No'], ['Sequential', 'One total order, per-client order', 'No'], ['Causal', 'Cause before effect', 'Yes'], ['Session guarantees', 'Per-client sanity', 'Yes'], ['Eventual', 'Converge eventually', 'Yes']],
      c: ['key', 'Know the ladder; use the weakest model that keeps each operation correct.'],
      o: { note: { t: 'Next: consensus and Raft.' } } },
  ],
  code: { title: 'PYTHON · CAUSAL SESSION IN MONGODB', src: `from pymongo import MongoClient, ReadPreference
from pymongo.read_concern import ReadConcern
from pymongo.write_concern import WriteConcern

client = MongoClient("mongodb://rs0.example/?replicaSet=rs0")
coll = client.chat.get_collection(
    "messages",
    read_concern=ReadConcern("majority"),
    write_concern=WriteConcern("majority"),
    read_preference=ReadPreference.SECONDARY_PREFERRED,
)

with client.start_session(causal_consistency=True) as s:
    coll.insert_one({"thread": 7, "text": "How far can you see?"}, session=s)
    # A later read in the same session, even on a secondary, waits until it has applied the insert
    print(list(coll.find({"thread": 7}, session=s)))` },
  quiz: [
    ['What is the difference between serializability and linearizability?', ['None', 'Serializability is about transactions in some serial order; linearizability is real-time recency of single objects', 'Linearizability is weaker', 'Serializability needs clocks'], 1, 'Different properties.'],
    ['Which is the strongest model that stays available during a network partition?', ['Linearizability', 'Causal consistency', 'Sequential consistency', 'Strict serializability'], 1, 'Causal.'],
    ['Strict serializability combines…', ['Eventual and causal', 'Serializability and linearizability', 'Read committed and snapshot', 'CRDTs and LWW'], 1, 'Both.'],
  ],
},

'consensus-raft': {
  min: 20, ref: 'DDIA ch.9 (Fault-Tolerant Consensus) · Ongaro & Ousterhout “Raft” (2014) · Lamport “Paxos Made Simple” (2001)',
  learn: ['Define consensus and its properties', 'Connect consensus to total order broadcast and linearizable storage', 'Explain Raft: terms, leader election, log replication, commit rules', 'Understand why majorities make it safe (quorum intersection)', 'Know the costs and limits: FLP, latency, fixed membership, network sensitivity'],
  met: ['Term', 'Leader', 'Committed index'],
  nodes: {
    n1: { x: 500, y: 90, l: 'Node 1', i: 'server', sub: 'follower', w: 160, t2: 'coord' },
    n2: { x: 820, y: 220, l: 'Node 2', i: 'server', sub: 'follower', w: 160, t2: 'coord' },
    n3: { x: 700, y: 430, l: 'Node 3', i: 'server', sub: 'follower', w: 160, t2: 'coord' },
    n4: { x: 300, y: 430, l: 'Node 4', i: 'server', sub: 'follower', w: 160, t2: 'coord' },
    n5: { x: 180, y: 220, l: 'Node 5', i: 'server', sub: 'follower', w: 160, t2: 'coord' },
    log: { k: 'chips', x: 500, y: 260, w: 260, l: 'LEADER LOG', c: ['1: set x=1', '2: set y=3', '3: del z'] },
    note: { k: 'text', x: 860, y: 470, w: 240, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Agreement', h: 'Consensus: getting nodes to agree',
      p: ['**Consensus** means getting several nodes to agree on something: which node is leader, whether a transaction commits, which user got the username, the order of operations in a log. Properties: **uniform agreement** (no two nodes decide differently), **integrity** (no node decides twice), **validity** (a decided value was proposed by some node), and **termination** (every non-crashed node eventually decides). The first three are safety; termination is liveness.', 'A consensus algorithm tolerates failures as long as a **majority** of nodes is up: 3 nodes tolerate 1 failure, 5 tolerate 2.'],
      c: ['key', 'Consensus = agreement, integrity, validity, termination; tolerates fewer than half of the nodes failing.'],
      show: ['n1', 'n2', 'n3', 'n4', 'n5', 'note'], o: { note: { t: '5 nodes · majority 3 · tolerate 2 failures' } }, m: ['0', 'none', '0'] },
    { tag: 'THEORY', n: 'Equivalences', h: 'Theory: consensus in disguise',
      p: ['Many problems are equivalent to consensus. **Total order broadcast** (atomic broadcast): deliver messages to all nodes, reliably, in the same order. If you can do that, you can build a **replicated log**, hence a state machine replicated on every node (state machine replication), hence a linearizable key-value store, linearizable compare-and-set, locks, leader election, and uniqueness constraints. Conversely each of those can implement consensus.', 'That is why ZooKeeper, etcd and Consul are so widely used: they package consensus as a small linearizable store with watches, so other systems do not have to implement it.'],
      c: ['key', 'Consensus ≡ total order broadcast ≡ linearizable CAS ≡ replicated log. Use a coordination service rather than rolling your own.'],
      table: [['Problem', 'Built on consensus because…'], ['Leader election', 'All must agree on one leader'], ['Atomic commit', 'All must agree commit/abort'], ['Replicated log', 'All must agree on order'], ['Uniqueness / locks', 'Exactly one claim wins']],
      o: { note: { t: 'ZooKeeper (Zab), etcd/Consul (Raft), Chubby (Paxos)' } } },
    { tag: 'CONCEPT', n: 'Raft roles', h: 'Raft: roles and terms',
      p: ['**Raft** was designed to be understandable. Each node is a **follower**, a **candidate** or a **leader**. Time is divided into **terms** numbered 1, 2, 3…, each beginning with an election; at most one leader per term. The leader sends periodic **heartbeats** (empty AppendEntries) to followers. If a follower hears nothing for an **election timeout** (randomised, e.g. 150–300 ms), it becomes a candidate, increments the term, votes for itself and requests votes from the others.', 'Terms act as a **logical clock** and as fencing tokens: any message from an older term is rejected, and a leader that sees a higher term steps down.'],
      c: ['key', 'Terms are epochs: at most one leader per term; stale terms are rejected; randomised timeouts avoid split votes.'],
      add: ['log'], o: { n1: { s: 'good', badge: 'LEADER', sub: 'term 3' }, note: { t: 'Leader heartbeats every 50 ms · followers time out after 150–300 ms' } }, f: [['n1', 'n2', 'dim', 'heartbeat'], ['n1', 'n3', 'dim', ''], ['n1', 'n4', 'dim', ''], ['n1', 'n5', 'dim', '']], m: ['3', 'node 1', '3'] },
    { tag: 'CONCEPT', n: 'Election', h: 'Leader election',
      p: ['Node 1 (leader) crashes. Node 3’s election timeout fires first; it becomes a candidate for **term 4**, votes for itself and sends RequestVote to all. Each node grants **at most one vote per term**, first come first served, and only to a candidate whose log is **at least as up to date** as its own (compare last log term, then length). Node 3 wins with a **majority** (3 of 5) and becomes leader; it starts sending heartbeats, which tells the others to stop campaigning.', 'If two candidates split the vote, nobody wins; randomised timeouts make a quick re-election with a single candidate likely.'],
      c: ['key', 'Win an election with a majority; one vote per node per term; only candidates with an up-to-date log can win.'],
      o: { n1: { s: 'bad', badge: 'DOWN', sub: '' }, n3: { s: 'good', badge: 'LEADER', sub: 'term 4 (3 votes)' }, note: { t: 'RequestVote(term 4, lastLogTerm 3, lastLogIndex 3) → votes from 2, 4 (+ self)' } }, f: [['n3', 'n2', 'acc2', 'vote?'], ['n3', 'n4', 'acc2', 'vote?'], ['n3', 'n5', 'acc2', 'vote?']], m: ['4', 'node 3', '3'] },
    { tag: 'CONCEPT', n: 'Log replication', h: 'Log replication and commit',
      p: ['Clients send commands to the leader. The leader appends the command to its log and sends **AppendEntries** to followers, including the index and term of the preceding entry. A follower accepts only if it has a matching previous entry (the **log matching** property), otherwise the leader backs up and resends earlier entries until logs match, overwriting conflicting uncommitted entries on the follower.', 'Once the entry is stored on a **majority**, the leader marks it **committed**, applies it to its state machine, replies to the client, and tells followers the new commit index so they apply it too. A committed entry is never lost: any future leader must have it (it needed votes from a majority, which overlaps the majority that stored the entry).'],
      c: ['key', 'Commit = stored on a majority. Election restriction + quorum overlap guarantee committed entries survive leader changes.'],
      o: { log: { c: ['1: set x=1', '2: set y=3', '3: del z', '4: set x=5 (committed: 3/5)'], hl: [3] }, note: { t: 'Append → replicate → majority stored → commit → apply → reply' } }, f: [['n3', 'n2', 'good', 'AppendEntries'], ['n3', 'n4', 'good', 'AppendEntries'], ['n3', 'n5', 'dim', 'slow']], m: ['4', 'node 3', '4'] },
    { tag: 'THEORY', n: 'Why majorities', h: 'Theory: why majorities guarantee safety',
      p: ['Any two majorities of the same set **intersect**. The majority that stored a committed entry and the majority that votes for any later leader share at least one node, and that node will only vote for a candidate whose log is at least as up to date, so the new leader has the entry. Likewise two leaders cannot be elected in the same term, because each needs a majority and each node votes once per term.', 'This is the same quorum overlap as w + r > n, but combined with terms and the voting rule it gives agreement, not just probable freshness. Paxos, Multi-Paxos, Zab and Viewstamped Replication rely on the same intersection argument with different mechanics.'],
      c: ['tip', 'Quorum intersection + one vote per term + up-to-date log rule = safety of Raft and Paxos family algorithms.'],
      table: [['Cluster size', 'Majority', 'Failures tolerated'], ['3', '2', '1'], ['5', '3', '2'], ['7', '4', '3'], ['4', '3', '1 (no better than 3)']],
      o: { note: { t: 'Even sizes add cost without adding tolerance: use 3, 5 or 7' } } },
    { tag: 'PROBLEM', n: 'Partition', h: 'Network partition: minority cannot make progress',
      p: ['A partition isolates nodes 1 and 5 (the old leader, now back) from nodes 2, 3 and 4. The majority side (2, 3, 4) elects a leader and keeps committing. The minority side cannot get a majority: an old leader there can accept client requests but **cannot commit** them; when the partition heals, it sees a higher term, steps down, and its uncommitted entries are overwritten.', 'This is CAP in action: the consensus system stays consistent and is **unavailable on the minority side**.'],
      c: ['warn', 'The minority side of a partition cannot commit anything: correct (CP) but unavailable there.'],
      o: { n1: { s: 'hot', badge: 'STALE LEADER', sub: 'term 3, cannot commit' }, n5: { s: 'hot', sub: 'minority' }, note: { t: 'Majority {2,3,4} continues in term 4 · minority {1,5} stalls' } }, f: [['n3', 'n2', 'good', ''], ['n3', 'n4', 'good', ''], ['n1', 'n5', 'bad', 'no majority']], m: ['4', 'node 3', '4'] },
    { tag: 'TRADE-OFF', n: 'Costs', h: 'The costs and limits of consensus',
      p: ['Each commit needs a round trip to a majority, often fsync’d on each node: latency is bounded below by the network and disks (cross-region consensus pays a cross-region RTT per write). Throughput is limited by the leader. Membership is usually fixed, with careful protocols to add or remove nodes (joint consensus). Algorithms depend on timeouts: in networks with variable delays, frequent false elections hurt performance, and partial network failures (a node reachable by some peers but not others) can cause leadership to bounce.', 'And the **FLP result** (1985): no deterministic algorithm can guarantee consensus terminates in a fully asynchronous system with even one crash; practical algorithms use timeouts (partial synchrony) to make progress almost always while never violating safety.'],
      c: ['warn', 'Consensus costs a majority round trip per decision, is leader-bound, and relies on timeouts to stay live (FLP).'],
      o: { n1: { s: 'dim', badge: null, sub: 'follower' }, n5: { s: '', sub: 'follower' }, note: { t: 'Commit latency ≥ RTT to the median-nearest majority + fsync' } }, m: ['4', 'node 3', '—'] },
    { tag: 'CASE', n: 'In practice', h: 'Case: where consensus runs',
      p: ['etcd (Kubernetes state), Consul, ZooKeeper (Kafka’s old controller, HBase, Hadoop HA), Kafka KRaft, CockroachDB and TiKV (one Raft group per range of keys, so thousands of Raft groups per cluster), Spanner (Paxos per split), MongoDB replica sets (Raft-like elections), RabbitMQ quorum queues (Raft).', 'Advice: use consensus for **small, critical metadata** (who is leader, partition assignments, configuration, locks) via a coordination service, and keep bulk data paths out of it, or partition the data into many independent consensus groups as CockroachDB does.'],
      c: ['tip', 'Use consensus for critical metadata; scale data by running many small consensus groups, not one big one.'],
      o: { note: { t: 'etcd · ZooKeeper · Consul · KRaft · CockroachDB/TiKV ranges · Spanner splits' } } },
    { tag: 'CASE', n: 'Try it', h: 'Try it: the Raft simulator',
      p: ['Open **Playground → Raft consensus**. Watch heartbeats; kill the leader and see a randomised timeout trigger an election in a new term; submit commands and watch them commit once a majority stores them; partition the cluster and confirm the minority cannot commit; heal it and watch the stale leader step down and its uncommitted entries vanish.', 'Count how many nodes you can kill before commits stop.'],
      c: ['tip', 'Predict which node wins the next election and when commits stop, then check.'],
      o: { note: { t: 'Playground → Raft consensus' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: consensus and Raft',
      table: [['Concept', 'Takeaway'], ['Consensus', 'Agreement, integrity, validity, termination'], ['Equivalent to', 'Total order broadcast, linearizable CAS, replicated log'], ['Raft terms', 'Epochs; one leader per term'], ['Election', 'Majority votes, up-to-date log, random timeouts'], ['Commit', 'Majority stored; survives leader change'], ['Limits', 'Majority RTT per write, leader-bound, FLP, timeouts']],
      c: ['key', 'Consensus turns unreliable nodes into one reliable log, at the price of a majority round trip.'],
      o: { note: { t: 'Next: distributed transactions and two-phase commit.' } } },
  ],
  code: { title: 'PYTHON · RAFT VOTE AND COMMIT RULES (CORE LOGIC)', src: `def handle_request_vote(node, req):
    if req.term < node.current_term:
        return False                                   # stale candidate
    if req.term > node.current_term:
        node.current_term, node.voted_for, node.role = req.term, None, "follower"
    up_to_date = (req.last_log_term, req.last_log_index) >= (node.last_log_term(), node.last_log_index())
    if node.voted_for in (None, req.candidate_id) and up_to_date:
        node.voted_for = req.candidate_id              # one vote per term
        node.reset_election_timer()
        return True
    return False

def advance_commit_index(leader):
    # highest index N stored on a majority, with log[N].term == current_term
    for n in range(leader.last_log_index(), leader.commit_index, -1):
        replicas = 1 + sum(1 for m in leader.match_index.values() if m >= n)
        if replicas > len(leader.peers_and_self) // 2 and leader.log[n].term == leader.current_term:
            leader.commit_index = n
            break` },
  quiz: [
    ['How many node failures can a 5-node Raft cluster tolerate?', ['1', '2', '3', '4'], 1, 'Majority 3.'],
    ['When is a Raft log entry committed?', ['When the leader writes it', 'When it is stored on a majority of nodes (in the leader’s term)', 'When all nodes store it', 'After a timeout'], 1, 'Majority.'],
    ['Why can’t the minority side of a partition commit writes?', ['It is slower', 'It cannot gather a majority of acknowledgements', 'Clocks differ', 'It has no leader ever'], 1, 'Quorum.'],
  ],
},

'distributed-transactions': {
  min: 17, ref: 'DDIA ch.9 (Distributed Transactions and Consensus) · SDI2 ch.11 (payment systems)',
  learn: ['Explain atomic commit across several nodes', 'Walk through two-phase commit (2PC) and its promises', 'Understand coordinator failure and in-doubt transactions', 'Know XA and heterogeneous transactions and their problems', 'Choose alternatives: consensus-based commit, sagas, outbox, idempotency'],
  met: ['Protocol', 'Blocking on failure', 'Latency'],
  nodes: {
    app: { x: 120, y: 260, l: 'Application', i: 'code', w: 150, t2: 'service' },
    coord: { x: 400, y: 260, l: 'Coordinator', i: 'gear', sub: 'transaction manager', w: 190, t2: 'service' },
    p1: { k: 'db', x: 760, y: 130, l: 'Participant A', i: 'db', sub: 'orders DB', w: 180, t2: 'sql' },
    p2: { k: 'db', x: 760, y: 390, l: 'Participant B', i: 'db', sub: 'payments DB', w: 180, t2: 'sql' },
    note: { k: 'text', x: 400, y: 460, w: 420, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Atomic commit', h: 'Atomic commit across nodes',
      p: ['On one node, atomicity comes from the storage engine: the commit record in the WAL decides. When a transaction spans several nodes (different partitions, or different databases), it is not enough to send “commit” to each: one may commit while another aborts (constraint violation, conflict, crash), leaving the system inconsistent. Once committed, a transaction must not be retracted (others may have seen it).', 'We need **atomic commit**: all nodes commit or all abort. The classic algorithm is **two-phase commit (2PC)**.'],
      c: ['key', 'Atomic commit: all participants commit, or all abort, even across machines.'],
      show: ['app', 'p1', 'p2', 'note'], o: { note: { t: 'Commit A ✓ · commit B ✗ (crash) → inconsistent' } }, f: [['app', 'p1', 'good', 'commit'], ['app', 'p2', 'bad', 'abort']], m: ['naive', 'n/a', '—'] },
    { tag: 'CONCEPT', n: '2PC', h: 'Two-phase commit',
      p: ['A **coordinator** (transaction manager) runs the protocol. During the transaction, the application reads and writes on each **participant**. Then **phase 1 (prepare)**: the coordinator asks every participant “can you commit?”. A participant that answers **yes** must make sure it can commit under all circumstances (data and locks durable on disk), and it gives up the right to abort. **Phase 2 (commit/abort)**: if all said yes, the coordinator writes **commit** to its own log (the commit point) and tells everyone to commit; if any said no or timed out, it tells everyone to abort.', 'Two promises make it work: a participant’s “yes” is irrevocable, and the coordinator’s decision, once logged, is irrevocable and retried until every participant acknowledges.'],
      c: ['key', '2PC: prepare (participants promise) → coordinator logs the decision → commit/abort everywhere, retried until done.'],
      add: ['coord'], o: { coord: { s: 'good', p: 'decision: COMMIT (logged)' }, p1: { p: 'prepared ✓' }, p2: { p: 'prepared ✓' }, note: { t: 'Phase 1: prepare → yes, yes · Phase 2: commit → ack, ack' } }, f: [['app', 'coord', 'acc2', 'commit?'], ['coord', 'p1', 'acc2', 'prepare / commit'], ['coord', 'p2', 'acc2', 'prepare / commit']], m: ['2PC', '?', '2 RTT + fsyncs'] },
    { tag: 'PROBLEM', n: 'Coordinator fails', h: 'Problem: the coordinator crashes after prepare',
      p: ['Participants A and B voted yes and are **prepared**. The coordinator crashes before telling them the decision. They cannot commit (maybe the other said no) and cannot abort (maybe the coordinator decided commit and another participant already committed). They are **in doubt** (uncertain) and must wait, **holding their locks**, until the coordinator recovers and reads its log.', 'This is why 2PC is called a **blocking** atomic commit protocol: a single coordinator failure can stall participants indefinitely. If the coordinator’s log is lost, administrators must decide manually.'],
      c: ['warn', '2PC blocks: prepared participants hold locks until the coordinator returns. Coordinator failure stalls everything.'],
      o: { coord: { s: 'bad', badge: 'CRASHED', p: null }, p1: { s: 'hot', p: 'IN DOUBT (locks held)' }, p2: { s: 'hot', p: 'IN DOUBT (locks held)' }, note: { t: 'Cannot commit, cannot abort → wait for the coordinator' } }, f: [['coord', 'p1', 'bad', '?'], ['coord', 'p2', 'bad', '?']], m: ['2PC', '!blocks', '∞ (until recovery)'] },
    { tag: 'CONCEPT', n: 'XA', h: 'Heterogeneous transactions and XA',
      p: ['**Database-internal** distributed transactions (all participants run the same software, e.g. VoltDB, MySQL Cluster NDB, Spanner, CockroachDB) can be optimised. **Heterogeneous** transactions span different technologies (two databases from different vendors, a database and a message broker) using **X/Open XA**, a standard C API implemented by the JDBC/JMS drivers, with the transaction manager often a library inside the application process.', 'XA problems: the coordinator lives with the application (if that server dies, its log may be lost); it must work with the lowest common denominator (cannot detect deadlocks across systems, does not work with SSI); in-doubt transactions hold locks and can block a database; and it amplifies failures: any participant’s problem fails the whole transaction.'],
      c: ['warn', 'XA spans heterogeneous systems but tends to amplify failures and leave locks held by in-doubt transactions.'],
      o: { coord: { s: 'hot', badge: null, p: 'in app process' }, p1: { s: '', p: 'Postgres (XA)' }, p2: { s: '', p: 'Message broker (XA)' }, note: { t: 'App server dies with in-doubt txns → orphaned locks until manual resolution' } } },
    { tag: 'SOLUTION', n: 'Consensus commit', h: 'Making 2PC fault-tolerant with consensus',
      p: ['The fix for the blocking coordinator: **replicate the coordinator’s state with consensus** so a new coordinator can take over with the decision. Systems like Spanner and CockroachDB run each participant and the transaction record inside Raft/Paxos groups, so the prepare and commit records are themselves replicated; any participant group can learn the outcome from the transaction record. The protocol is still two-phase commit, but no single machine’s failure blocks it.', 'Cost: more round trips (each step is a consensus write), so cross-partition transactions are slower than single-partition ones.'],
      c: ['key', 'Replicate the coordinator’s decision with consensus (Spanner, CockroachDB): 2PC without a single blocking point.'],
      o: { coord: { s: 'good', badge: null, p: 'txn record in Raft group' }, p1: { s: 'good', p: 'Raft group A' }, p2: { s: 'good', p: 'Raft group B' }, note: { t: 'Coordinator state replicated → takeover with the logged decision' } }, f: [['coord', 'p1', 'good', ''], ['coord', 'p2', 'good', '']], d: ['+ Coordinator state replicated with Raft/Paxos'], m: ['2PC + consensus', '+no SPOF', 'more RTTs'] },
    { tag: 'THEORY', n: 'Exactly-once', h: 'Theory: exactly-once processing via atomic commit',
      p: ['One valuable use of distributed transactions: process a message from a queue **exactly once** by atomically committing the message acknowledgement and the database writes produced by processing it. If either fails, both abort, and the message is redelivered and processed again from scratch.', 'This only works if every system involved supports the same atomic commit protocol. Without it, the usual alternatives are idempotent processing (deduplicate by message id in the same local transaction as the effect), and the **transactional outbox** (Module 13): write the outgoing message to an outbox table in the same local transaction, then relay it.'],
      c: ['tip', 'Exactly-once = effect + acknowledgement committed atomically, or idempotent processing with dedup in one local transaction.'],
      o: { note: { t: 'Ack message + write DB atomically · or dedup table + outbox in one local txn' } } },
    { tag: 'TRADE-OFF', n: 'Alternatives', h: 'Alternatives to distributed transactions',
      p: ['**Avoid the need**: put data that must change together in the same partition or service (one local transaction). **Sagas** (Module 13): a sequence of local transactions with **compensating actions** to undo earlier steps if a later one fails; no global locks, but intermediate states are visible and compensation logic must be designed. **Outbox + idempotent consumers**: reliable messaging between services with at-least-once delivery and deduplication. **Reservations**: reserve first (hold funds, hold a seat), confirm later, expire if not confirmed.', 'Most microservice architectures choose sagas and idempotency over 2PC across services; databases use consensus-backed 2PC internally.'],
      c: ['key', 'Across services, prefer local transactions + sagas/outbox/idempotency. Inside one distributed database, consensus-backed 2PC is fine.'],
      table: [['Approach', 'Atomicity', 'Isolation', 'Availability'], ['2PC (XA)', 'Yes', 'Yes (locks)', 'Blocks on coordinator failure'], ['2PC + consensus', 'Yes', 'Yes', 'Good, higher latency'], ['Saga', 'Eventual (compensation)', 'No (intermediate visible)', 'High'], ['Outbox + idempotency', 'Eventual', 'No', 'High']],
      o: { coord: { s: '', p: null }, note: { t: 'Order service → reserve stock → charge card → confirm; failure → compensate' } } },
    { tag: 'CASE', n: 'Payments', h: 'Case: payments without 2PC',
      p: ['Xu’s payment system design (Vol. 2) avoids distributed transactions: the payment service records the payment intent locally, calls the payment service provider (PSP) with an **idempotency key**, updates the order and **ledger** in local transactions, uses a reliable queue for downstream events, retries with backoff, and **reconciles** daily against the PSP’s settlement files to catch anything that slipped through. Money is moved by a sequence of durable, idempotent, auditable steps rather than one atomic commit.', 'Financial correctness comes from idempotency, double-entry ledgers and reconciliation.'],
      c: ['tip', 'Payments: idempotent steps + ledger + reliable messaging + reconciliation, not cross-service 2PC.'],
      o: { p1: { p: 'ledger (local txn)' }, p2: { p: 'PSP call (idempotency key)' }, note: { t: 'Intent → PSP (idempotent) → ledger → events → daily reconciliation' } } },
    { tag: 'CASE', n: 'Spanner', h: 'Case: Spanner’s distributed transactions',
      p: ['Spanner shards data into splits, each replicated with Paxos. A read-write transaction across splits uses 2PC where one split’s Paxos group acts as coordinator; all prepare and commit records are Paxos-replicated, so coordinator failure does not block. Commit timestamps come from TrueTime with commit-wait, giving **external consistency** (strict serializability) globally. Read-only transactions use snapshots at a timestamp without locks.', 'The result: SQL with global ACID transactions, at the cost of ~10 ms+ commit latency within a region and more across regions.'],
      c: ['tip', 'Spanner = Paxos per split + 2PC across splits + TrueTime timestamps → globally strict serializable.'],
      o: { note: { t: 'Paxos groups + 2PC + TrueTime commit-wait → external consistency' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: distributed transactions',
      table: [['Concept', 'Takeaway'], ['Atomic commit', 'All commit or all abort'], ['2PC', 'Prepare (promise) → logged decision → commit'], ['Blocking', 'In-doubt participants hold locks if coordinator dies'], ['XA', 'Heterogeneous, fragile, amplifies failures'], ['With consensus', 'Replicated coordinator: no SPOF'], ['Alternatives', 'Co-locate data, sagas, outbox, idempotency, reconciliation']],
      c: ['key', 'Use consensus-backed 2PC inside a distributed database; across services use local transactions plus sagas and idempotency.'],
      o: { note: { t: 'Next: generating unique IDs.' } } },
  ],
  code: { title: 'SQL · TWO-PHASE COMMIT PRIMITIVES (POSTGRESQL)', src: `-- On each participant (max_prepared_transactions > 0)
BEGIN;
UPDATE accounts SET balance = balance - 100 WHERE id = 'A';
PREPARE TRANSACTION 'transfer-7f3a';       -- phase 1: durable promise, locks kept

-- Coordinator logs "COMMIT transfer-7f3a" durably, then on every participant:
COMMIT PREPARED 'transfer-7f3a';           -- phase 2
-- or, if any participant voted no:
ROLLBACK PREPARED 'transfer-7f3a';

-- Find in-doubt transactions (still holding locks!) after a coordinator crash
SELECT gid, prepared, owner FROM pg_prepared_xacts;` },
  quiz: [
    ['What does a participant promise when it votes yes in 2PC?', ['To abort', 'It will commit if told to, under all circumstances (it cannot abort unilaterally)', 'To become coordinator', 'Nothing'], 1, 'Irrevocable.'],
    ['Why is 2PC called a blocking protocol?', ['It uses locks', 'If the coordinator fails after prepare, participants cannot decide and must wait', 'It is slow', 'It blocks reads only'], 1, 'In-doubt.'],
    ['What do most microservice architectures use instead of 2PC across services?', ['XA everywhere', 'Local transactions with sagas, outbox and idempotent consumers', 'No transactions', 'Global locks'], 1, 'Avoid cross-service 2PC.'],
  ],
},

'unique-ids': {
  min: 16, ref: 'SDI1 ch.7 (Design a Unique ID Generator) · DDIA ch.9 (ordering)',
  learn: ['State the requirements for distributed unique IDs', 'Compare auto-increment, multi-master offsets, UUIDs, ticket servers and Snowflake', 'Lay out a Snowflake ID and compute its capacity', 'Handle clock skew, sequence overflow and worker-id assignment', 'Know UUIDv7 and ULID for sortable IDs'],
  met: ['Approach', 'Sortable?', 'Coordination'],
  nodes: {
    s1: { x: 160, y: 120, l: 'Service 1', i: 'server', w: 150 },
    s2: { x: 160, y: 260, l: 'Service 2', i: 'server', w: 150 },
    s3: { x: 160, y: 400, l: 'Service 3', i: 'server', w: 150 },
    gen: { x: 500, y: 260, l: 'ID generator', i: 'flag', sub: '64-bit', w: 180, t2: 'idgen' },
    layout: { k: 'chips', x: 820, y: 160, w: 360, l: 'SNOWFLAKE 64-BIT LAYOUT', c: ['1 sign', '41 timestamp (ms)', '5 datacenter', '5 machine', '12 sequence'] },
    note: { k: 'text', x: 820, y: 400, w: 360, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Requirements', h: 'Unique IDs at scale',
      p: ['A single database’s `AUTO_INCREMENT` cannot serve a sharded, multi-region system: it is one counter on one machine. Typical requirements (Xu, Vol. 1): IDs must be **unique**; **numeric**, fitting in **64 bits**; **roughly ordered by time** (later IDs larger, useful for sorting and index locality); generated at **10,000+ per second**; and highly available, with no single point of failure.', 'Each design below trades these off differently.'],
      c: ['key', 'Requirements: unique, 64-bit numeric, time-ordered, high rate, no single point of failure.'],
      show: ['s1', 's2', 's3', 'note'], o: { note: { t: '10k+ IDs/s · 64 bits · sortable by time · no SPOF' } }, m: ['?', '?', '?'] },
    { tag: 'CONCEPT', n: 'Multi-master', h: 'Option 1: multi-master auto-increment',
      p: ['Run k database servers, each auto-incrementing by **k** with a different offset: server 1 issues 1, 4, 7…; server 2 issues 2, 5, 8…; server 3 issues 3, 6, 9… Unique without coordination.', 'Problems: IDs do not go up with time across servers (server 3 may be far ahead); adding or removing servers changes k and the scheme; it scales poorly across data centres.'],
      c: ['warn', 'Offset auto-increment is unique but not time-ordered and hard to resize.'],
      add: ['gen'], o: { gen: { sub: 'k servers, step k' }, note: { t: 'server i: i, i+k, i+2k…' } }, f: [['s1', 'gen', 'acc2', ''], ['s2', 'gen', 'acc2', ''], ['s3', 'gen', 'acc2', '']], m: ['multi-master', 'no', 'none'] },
    { tag: 'CONCEPT', n: 'UUID', h: 'Option 2: UUIDs',
      p: ['A **UUID** is a 128-bit identifier. Version 4 is random (122 random bits); the probability of a collision is negligible (generating 1 billion per second for 100 years gives roughly a 50% chance of one duplicate). Every server generates independently: no coordination, trivially scalable.', 'Problems: **128 bits**, not 64; **not time-ordered** (v4), which hurts B-tree index locality (random inserts all over the index, page splits, cache misses); and non-numeric strings by default.'],
      c: ['tip', 'UUIDv4: zero coordination, but 128-bit and random, which fragments B-tree indexes.'],
      hide: ['gen'], o: { note: { t: '550e8400-e29b-41d4-a716-446655440000 (random, 128-bit)' } }, f: [], m: ['UUIDv4', 'no', 'none'] },
    { tag: 'CONCEPT', n: 'Ticket server', h: 'Option 3: a ticket server',
      p: ['A central database (Flickr’s “ticket server”) hands out IDs from an auto-increment column: `REPLACE INTO tickets (stub) VALUES (\'a\'); SELECT LAST_INSERT_ID();`. Simple, numeric, 64-bit, ordered. To avoid one machine per request, clients fetch **ranges** (blocks of 1,000 IDs) and hand them out locally (also called hi/lo or segment allocation).', 'Problems: a single point of failure (Flickr ran two with odd/even offsets); range allocation loses strict time order across clients; cross-region latency to fetch ranges.'],
      c: ['tip', 'Ticket server + range allocation: simple numeric IDs, but central and only roughly ordered.'],
      add: ['gen'], o: { gen: { sub: 'ticket server, ranges of 1,000', p: 'SPOF unless paired' }, note: { t: 'service fetches [41,000 … 41,999] and allocates locally' } }, f: [['s1', 'gen', 'acc2', 'get range'], ['s2', 'gen', 'acc2', 'get range'], ['s3', 'gen', 'acc2', 'get range']], m: ['ticket server', 'roughly', 'central'] },
    { tag: 'SOLUTION', n: 'Snowflake', h: 'Option 4: Snowflake IDs',
      p: ['Twitter’s **Snowflake** packs an ID into 64 bits: **1 sign bit** (always 0), **41 bits of milliseconds** since a custom epoch, **5 bits datacenter id**, **5 bits machine id**, and **12 bits sequence** number (reset every millisecond). Each machine generates IDs independently; IDs are unique (machine id + time + sequence), numeric, 64-bit and **sorted by time** (to the millisecond).', 'The timestamp in the high bits means IDs are time-ordered and also reveal their creation time (useful for debugging, a privacy consideration for public IDs).'],
      c: ['key', 'Snowflake: 41-bit ms timestamp + 10-bit machine + 12-bit sequence = unique, sortable, coordination-free 64-bit IDs.'],
      add: ['layout'], o: { gen: { s: 'good', sub: 'per machine, no coordination', p: null }, layout: { hl: [1, 2, 3, 4] }, note: { t: 'id = (ms − epoch) << 22 | dc << 17 | machine << 12 | seq' } }, d: ['+ Time-ordered', '+ 64-bit', '+ No coordination per ID'], m: ['Snowflake', '+yes (ms)', '+none per ID'] },
    { tag: 'THEORY', n: 'Capacity', h: 'Theory: Snowflake’s numbers',
      p: ['**Timestamp**: 41 bits of milliseconds = 2⁴¹ ms ≈ **69.7 years** from the custom epoch (choose the epoch at launch, not 1970). **Machines**: 5 + 5 bits = 1,024 generators (32 datacenters × 32 machines). **Sequence**: 12 bits = **4,096 IDs per millisecond per machine**, i.e. about 4 million per second per machine. Total capacity is far beyond most needs.', 'You can rebalance bits for your situation: more sequence bits for high-rate generators, fewer machine bits for small fleets, or 42 timestamp bits for 139 years.'],
      c: ['tip', '41 bits ms ≈ 69 years · 10 bits = 1,024 generators · 12 bits = 4,096 IDs/ms per generator.'],
      table: [['Field', 'Bits', 'Capacity'], ['Timestamp (ms)', '41', '≈ 69.7 years'], ['Datacenter', '5', '32'], ['Machine', '5', '32 per DC'], ['Sequence', '12', '4,096 per ms per machine']],
      o: { note: { t: '2⁴¹ ms ÷ (1000 × 3600 × 24 × 365) ≈ 69.7 years' } } },
    { tag: 'PROBLEM', n: 'Edge cases', h: 'Problem: clock skew, overflow and machine ids',
      p: ['**Clock going backwards** (NTP correction): a generator could reissue IDs with an earlier timestamp and duplicate sequence numbers. Fix: remember the last timestamp; if the clock moves back, wait until it catches up (or fail for small jumps, alert for large ones). **Sequence overflow**: more than 4,096 IDs in one ms: wait for the next millisecond. **Machine id assignment**: two generators with the same machine id produce duplicates; assign ids from a coordination service (ZooKeeper sequential nodes, etcd leases) or from deployment config, and fence them.', '**Clock skew across machines** only affects ordering between machines (IDs from different machines within a few ms may be out of order), not uniqueness.'],
      c: ['warn', 'Guard against clocks going backwards and duplicate machine ids; skew only weakens cross-machine ordering.'],
      o: { gen: { s: 'hot', p: 'clock went back 5 ms → wait' }, note: { t: 'if now < last_ms: wait or error · if seq > 4095: wait next ms' } }, m: ['Snowflake', 'roughly across machines', 'machine-id assignment'] },
    { tag: 'CONCEPT', n: 'Sortable UUIDs', h: 'Sortable UUIDs: UUIDv7 and ULID',
      p: ['Newer standards bring time order to 128-bit IDs. **UUIDv7** (RFC 9562, 2024) puts a 48-bit Unix millisecond timestamp first, followed by random bits: sortable, index-friendly, no coordination, standard UUID format. **ULID** is similar (48-bit time + 80 random bits) with a 26-character Crockford base32 text form. **KSUID**, Instagram’s sharded IDs (timestamp + shard id + per-shard sequence inside PostgreSQL), MongoDB ObjectId (4-byte seconds + random + counter) are other variants.', 'If you can afford 128 bits, UUIDv7 is now the easy default; if you need 64-bit numeric, Snowflake-style.'],
      c: ['tip', 'UUIDv7: time-ordered UUIDs with no coordination. Use it unless you need 64-bit numeric IDs.'],
      table: [['ID', 'Bits', 'Ordered', 'Coordination'], ['Auto-increment', '64', 'Yes (one DB)', 'Central'], ['UUIDv4', '128', 'No', 'None'], ['UUIDv7 / ULID', '128', 'Yes (ms)', 'None'], ['Snowflake', '64', 'Yes (ms)', 'Machine ids'], ['Ticket ranges', '64', 'Roughly', 'Central ranges']],
      o: { note: { t: '0190163d-8694-739b-aea5-966c26f8ad91 (UUIDv7: time first)' } } },
    { tag: 'CASE', n: 'Choosing', h: 'Case: choosing an ID scheme',
      p: ['Tweets, messages, orders in a sharded system that sorts by time: Snowflake (64-bit, fits a BIGINT primary key, sorted). Public URLs where IDs should not leak volume or time: random IDs or encrypted/encoded IDs. Records created in many clients offline: UUIDv7/ULID. A single PostgreSQL database: just use `bigserial` or identity columns; do not over-engineer.', 'For URL shorteners (Module 14), the ID generator feeds base62 encoding of numeric IDs.'],
      c: ['key', 'Choose by size limit, ordering need, privacy of the ID, and where IDs are generated.'],
      o: { note: { t: 'Snowflake for sharded time-ordered rows · UUIDv7 for client-generated · bigserial for one DB' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: unique IDs',
      table: [['Scheme', 'Pros', 'Cons'], ['Multi-master offsets', 'Simple', 'Not ordered, hard to resize'], ['UUIDv4', 'No coordination', '128-bit, random index inserts'], ['Ticket server', 'Numeric, simple', 'Central, rough order'], ['Snowflake', '64-bit, ordered, fast', 'Clock and machine-id care'], ['UUIDv7/ULID', 'Ordered, no coordination', '128-bit']],
      c: ['key', 'Snowflake-style IDs give 64-bit, time-ordered uniqueness without per-ID coordination.'],
      o: { note: { t: 'Next module: APIs, messaging and real time.' } } },
  ],
  code: { title: 'PYTHON · SNOWFLAKE GENERATOR', src: `import threading, time

class Snowflake:
    EPOCH = 1_735_689_600_000                         # 2025-01-01 in ms: a custom epoch
    def __init__(self, datacenter: int, machine: int):
        assert 0 <= datacenter < 32 and 0 <= machine < 32
        self.node = (datacenter << 5) | machine
        self.last_ms, self.seq, self.lock = -1, 0, threading.Lock()

    def next_id(self) -> int:
        with self.lock:
            now = int(time.time() * 1000)
            if now < self.last_ms:                    # clock moved backwards
                time.sleep((self.last_ms - now) / 1000); now = self.last_ms
            if now == self.last_ms:
                self.seq = (self.seq + 1) & 0xFFF      # 12-bit sequence
                if self.seq == 0:                     # 4,096 used this ms: wait for the next ms
                    while now <= self.last_ms: now = int(time.time() * 1000)
            else:
                self.seq = 0
            self.last_ms = now
            return ((now - self.EPOCH) << 22) | (self.node << 12) | self.seq

gen = Snowflake(datacenter=1, machine=7)
print(gen.next_id(), gen.next_id())                   # increasing 64-bit integers` },
  quiz: [
    ['How many IDs per millisecond can one Snowflake generator produce with 12 sequence bits?', ['1,024', '4,096', '65,536', '1 million'], 1, '2¹².'],
    ['Why are random UUIDv4 primary keys bad for B-tree indexes?', ['Too short', 'Random inserts scatter across the index, causing page splits and poor cache locality', 'They collide often', 'They are numeric'], 1, 'No locality.'],
    ['What must a Snowflake generator do if the clock moves backwards?', ['Ignore it', 'Wait until time catches up (or fail), to avoid duplicate IDs', 'Reset the sequence to 0 and continue', 'Use a random machine id'], 1, 'Monotonic guard.'],
  ],
},
};
