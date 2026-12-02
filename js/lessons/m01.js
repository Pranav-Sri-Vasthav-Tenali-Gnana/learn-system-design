// Module 01 · Foundations of System Design (DDIA ch.1, SDI1 ch.2–3). Original text; books cited as further reading.
export default {
'request-journey': {
  min: 16, ref: 'DDIA ch.1 · High Performance Browser Networking (Grigorik) ch.1–4',
  learn: ['Trace one page load: DNS, TCP, TLS, load balancer, app, database, download', 'Explain why round trips, not bandwidth, dominate latency for most pages', 'Know where DNS caching happens and what TTLs trade off', 'Understand TCP slow start and the “first 14 KB” rule', 'Choose fixes: CDN, connection reuse, HTTP/2 and HTTP/3, caching, fewer bytes'],
  met: ['DNS lookup', 'Connect (TCP+TLS)', 'Server time', 'Download', 'Total'],
  nodes: {
    user: { k: 'user', x: 90, y: 270, n: 1, l: 'You (Mumbai)', sub: 'browser' },
    dns: { x: 300, y: 90, l: 'DNS resolver', i: 'globe', sub: 'recursive, your ISP', w: 180 },
    auth: { k: 'chips', x: 620, y: 70, w: 300, l: 'DNS HIERARCHY', c: ['root (.)', '.example TLD', 'shop.example authoritative'] },
    edge: { x: 330, y: 400, l: 'CDN edge', i: 'globe', sub: 'nearby PoP', w: 160, t2: 'cdn' },
    lb: { x: 500, y: 270, l: 'Load balancer', i: 'scale', sub: 'Frankfurt region', w: 170 },
    app: { x: 720, y: 270, l: 'App server', i: 'server', sub: 'renders the page', w: 160 },
    db: { k: 'db', x: 900, y: 400, l: 'Database', i: 'db', w: 140 },
    cache: { x: 900, y: 150, l: 'Cache', i: 'bolt', sub: 'Redis', w: 130 },
    note: { k: 'text', x: 680, y: 460, w: 360, l: 'TIMELINE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Hit Enter', h: 'You type shop.example and press Enter',
      p: ['A user in Mumbai opens `https://shop.example`. The shop’s servers run in a data centre in Frankfurt, about 6,500 km away. Half a second later the page appears. Where did that half second go? Almost every system design conversation is, underneath, a conversation about where time and work go, so we start by following one request all the way.', 'The journey has five phases: find the server’s address (**DNS**), open a connection (**TCP**), secure it (**TLS**), ask for the page and wait while the server builds it (**request + server time**), and receive the bytes (**download**). Each phase costs one or more **round trips**, and a round trip between Mumbai and Frankfurt is limited by the speed of light in fibre.'],
      c: ['key', 'Latency is mostly round trips times distance. Count the round trips before you optimise anything else.'],
      show: ['user', 'note'], o: { note: { t: 'Five phases: DNS → TCP → TLS → request + server work → download.' } }, m: ['—', '—', '—', '—', '—'] },
    { tag: 'CONCEPT', n: 'DNS', h: 'Phase 1: DNS turns a name into an address',
      p: ['The browser needs an IP address. It checks its own cache, then the operating system’s, then asks a **recursive resolver** (usually run by the ISP or a public service such as 1.1.1.1 or 8.8.8.8). On a cold cache the resolver walks the hierarchy: a **root** server says who runs `.example`, the **TLD** server says who is authoritative for `shop.example`, and the **authoritative** server returns the address with a **TTL** (time to live) saying how long it may be cached.', 'A cold lookup costs several round trips from the resolver, typically 20–120 ms. A warm one costs nothing because the answer is already cached somewhere on the path. Most lookups are warm; the first visit of the day is not.'],
      c: ['tip', 'DNS answers are cached at every layer for their TTL. Short TTLs let you move traffic quickly; long TTLs make lookups cheaper and more resilient.'],
      add: ['dns', 'auth'], o: { dns: { s: 'acc2' }, note: { t: 'browser cache → OS cache → resolver → root → TLD → authoritative (cold: ~80 ms)' } }, f: [['user', 'dns', 'acc2', 'where is shop.example?'], ['dns', 'auth', 'dim', 'walk the hierarchy']], m: ['!80 ms', '—', '—', '—', '80 ms'] },
    { tag: 'THEORY', n: 'DNS as a tool', h: 'Theory: DNS is also a load balancer and a failover switch',
      p: ['Because the authoritative server chooses which address to return, DNS is the first routing decision in most systems. It can return several addresses (round-robin DNS), the address of the nearest region (**geo DNS** or latency-based routing), or stop returning an address whose health check fails (**DNS failover**). Large providers also use **anycast**: the same IP address is announced from many locations and the internet’s routing delivers each packet to the nearest one, which is how public resolvers and CDNs answer quickly everywhere.',
        'The weakness is caching. A client that cached an address for 300 seconds keeps using it for up to 300 seconds, even if that server just died, and some clients ignore TTLs altogether. That is why DNS is used for coarse, slow decisions (which region) while load balancers make fast, fine-grained ones (which server, this second).'],
      c: ['key', 'DNS steers traffic coarsely and slowly (regions, failover). Load balancers steer it finely and instantly (servers).'],
      table: [['Technique', 'What DNS returns', 'Used for'], ['Round-robin', 'Several A records, rotated', 'Crude spreading'], ['Geo / latency routing', 'The nearest region', 'Multi-region apps'], ['Failover', 'Only healthy endpoints', 'Disaster recovery'], ['Anycast', 'One IP served from many sites', 'CDNs, resolvers']],
      o: { note: { t: 'TTL 60 s = fast failover, more lookups · TTL 1 day = cheap, slow to change' } } },
    { tag: 'CONCEPT', n: 'TCP', h: 'Phase 2: the TCP handshake costs one round trip',
      p: ['With an address, the browser opens a TCP connection: it sends **SYN**, the server replies **SYN-ACK**, and the browser sends **ACK** along with its first data. That is one full **round-trip time (RTT)** before any request can be sent.', 'RTT is bounded by physics. Light in optical fibre travels at about 200,000 km/s, so 6,500 km each way is at least 65 ms round trip, and real routes are longer and pass through routers: Mumbai to Frankfurt is typically 110–130 ms. No amount of server hardware changes this number. Only moving the endpoint closer does.'],
      c: ['warn', 'Bandwidth upgrades do not shorten round trips. For small responses, latency is dominated by RTTs, not by megabits per second.'],
      add: ['lb'], hide: ['auth'], o: { dns: { s: 'dim' }, lb: { s: 'acc2' }, note: { t: 'SYN → SYN-ACK → ACK: 1 RTT ≈ 120 ms Mumbai ↔ Frankfurt' } }, f: [['user', 'lb', 'acc2', 'SYN / SYN-ACK / ACK']], m: ['80 ms', '!120 ms', '—', '—', '200 ms'] },
    { tag: 'CONCEPT', n: 'TLS', h: 'Phase 3: TLS adds another round trip',
      p: ['HTTPS needs a **TLS** handshake on top of TCP: the client and server agree on algorithms, the server proves its identity with a certificate, and both derive session keys. **TLS 1.3** does this in one round trip (TLS 1.2 needed two), and a returning client can use **0-RTT resumption** to send its request immediately.', '**HTTP/3** runs over **QUIC**, which merges the transport and TLS handshakes into a single round trip and avoids TCP’s head-of-line blocking. For a far-away user, removing one round trip saves more time than most code optimisations.'],
      c: ['tip', 'Fewer handshakes = faster pages: TLS 1.3, connection reuse (keep-alive), HTTP/2 multiplexing, and HTTP/3 for mobile and lossy networks.'],
      o: { note: { t: 'TCP 1 RTT + TLS 1.3 1 RTT = 2 RTT ≈ 240 ms before the first request byte' } }, f: [['user', 'lb', 'acc2', 'TLS ClientHello / ServerHello']], m: ['80 ms', '!240 ms', '—', '—', '320 ms'] },
    { tag: 'CONCEPT', n: 'Server work', h: 'Phase 4: the request crosses your system',
      p: ['Now the browser sends `GET /`. The **load balancer** terminates TLS, picks a healthy **app server**, and forwards the request. The app checks the session, looks up the product list in a **cache**, misses, queries the **database**, renders HTML and sends it back. Each internal hop is fast (sub-millisecond inside a data centre), but the work adds up: here 15 ms of app code, 5 ms of cache, 60 ms waiting on a slow database query.', 'The time from sending the request to receiving the first byte of the response is **TTFB** (time to first byte). It includes one network round trip plus all the server-side work. This is the part your backend team controls.'],
      c: ['key', 'TTFB = 1 RTT + server time. Server time is usually dominated by waiting on other systems (databases, caches, other services), not by CPU.'],
      add: ['app', 'db', 'cache'], o: { lb: { s: '' }, app: { s: 'hot' }, db: { s: 'hot', p: '60 ms query' }, note: { t: 'LB 1 ms · app 15 ms · cache miss 5 ms · DB query 60 ms → server time ≈ 80 ms' } }, f: [['user', 'lb', 'acc2', 'GET /'], ['lb', 'app', 'acc2', ''], ['app', 'cache', 'bad', 'miss'], ['app', 'db', 'good', 'SELECT …']], m: ['80 ms', '240 ms', '!200 ms', '—', '520 ms'] },
    { tag: 'PROBLEM', n: 'Download', h: 'Phase 5: the download is slower than bandwidth suggests',
      p: ['The HTML is 60 KB, plus 1.2 MB of images, scripts and styles. On a 50 Mbit/s connection, 1.2 MB should take about 0.2 s. It takes much longer, because TCP does not start at full speed. **Slow start** begins with a small congestion window (typically 10 packets, about 14 KB) and roughly doubles it every round trip while no packets are lost.', 'Delivering 60 KB therefore takes about three round trips (14 KB, 28 KB, 56 KB), and the page’s other resources need more connections and more round trips. With a 120 ms RTT the download phase alone runs past 300 ms. The page appears after about 1.2 seconds.'],
      c: ['warn', 'TCP slow start makes every new connection start slowly. Big pages over long distances pay for it in round trips, not bandwidth.'],
      o: { app: { s: '' }, db: { s: '', p: null }, user: { s: 'bad', sub: 'waiting…' }, note: { t: '14 KB → 28 KB → 56 KB per RTT: 60 KB of HTML needs ~3 RTTs; 1.2 MB of assets needs many more' } }, f: [['app', 'lb', 'good', 'HTML'], ['lb', 'user', 'good', 'slow start']], m: ['80 ms', '240 ms', '200 ms', '!680 ms', '!1.2 s'] },
    { tag: 'THEORY', n: 'Slow start', h: 'Theory: bandwidth-delay product and the 14 KB rule',
      p: ['A connection can have at most one congestion window of data in flight per round trip, so its throughput is roughly **window ÷ RTT**. To fill a 50 Mbit/s pipe at 120 ms RTT you need 50 Mbit/s × 0.12 s ≈ 750 KB in flight: the **bandwidth-delay product**. Starting from 14 KB, slow start needs about six round trips to get there. Short transfers never reach full speed.',
        'Two practical rules follow. Put what the user needs first (critical HTML and CSS) in the first **~14 KB** so it arrives in the first round trip. And **reuse connections**: a warm connection has already grown its window, which is why HTTP keep-alive and HTTP/2 (many requests over one connection) matter so much for latency.'],
      c: ['tip', 'Throughput per connection ≈ congestion window ÷ RTT. Cutting RTT (a closer server) speeds up downloads as well as handshakes.'],
      table: [['Round trip', 'Window', 'Cumulative bytes'], ['1', '14 KB', '14 KB'], ['2', '28 KB', '42 KB'], ['3', '56 KB', '98 KB'], ['4', '112 KB', '210 KB'], ['5', '224 KB', '434 KB']],
      o: { note: { t: 'throughput ≈ cwnd ÷ RTT · bandwidth-delay product = bandwidth × RTT' } } },
    { tag: 'SOLUTION', n: 'Fix it', h: 'Fixes: move bytes closer, reuse connections, do less work',
      p: ['Each phase has its own fix. **CDN edge** servers in Mumbai terminate TCP and TLS within 10 ms and serve cached images and scripts directly, so most bytes never cross the ocean. The edge keeps **warm, long-lived connections** to the origin, so the expensive handshakes happen once, not per user. **HTTP/2** multiplexes all requests over one connection, and **compression** (Brotli, gzip) shrinks text by 70–80%.', 'On the server, a **cache hit** replaces the 60 ms database query with a 1 ms lookup. Popular DNS names are already cached. None of these fixes needs a faster CPU.'],
      c: ['key', 'Most latency wins come from removing round trips and moving data closer to users, not from faster servers.'],
      add: ['edge'], o: { user: { s: 'good', sub: 'page in ~250 ms' }, edge: { s: 'good', p: '10 ms away' }, cache: { s: 'good', p: 'hit: 1 ms' }, db: { s: 'dim' }, dns: { s: 'good', p: 'cached' }, note: { t: 'DNS cached · TCP+TLS to the edge in 2 × 10 ms · assets from edge cache · origin via warm connections' } },
      f: [['user', 'edge', 'good', 'TLS to edge'], ['edge', 'lb', 'acc2', 'warm connection'], ['lb', 'app', 'acc2', ''], ['app', 'cache', 'good', 'hit']], d: ['+ CDN edge near the user', '+ Connection reuse and HTTP/2', '+ Cache hit instead of a DB query', '~ Same servers, same code'], m: ['+0 ms', '+20 ms', '+140 ms', '+90 ms', '+250 ms'] },
    { tag: 'CASE', n: 'Measure it', h: 'Case: measure every phase before you change anything',
      p: ['Browsers expose the timings of every phase (Navigation Timing and Resource Timing APIs, visible in the developer tools’ Network tab), and `curl -w` prints them for one request (see Build it). **Real User Monitoring** (RUM) collects them from actual users, so you see Mumbai’s numbers instead of your office’s.', 'A typical finding: the median user is fine, but users far from the region or on mobile networks spend most of their time in DNS, handshakes and slow start. That points to a CDN or a second region, not to backend tuning.'],
      c: ['tip', 'Always break latency into phases. A number like “page takes 1.2 s” is not actionable; “1 s of it is handshakes and slow start” is.'],
      o: { note: { t: 'dns 0.000 · connect 0.010 · tls 0.020 · ttfb 0.140 · total 0.250 (seconds)' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: one request, five phases',
      table: [['Phase', 'Costs', 'Main fix'], ['DNS', '0–120 ms (cache misses)', 'Caching, TTLs, fast resolvers'], ['TCP', '1 RTT', 'Closer endpoints, connection reuse'], ['TLS', '1 RTT (TLS 1.3)', 'TLS 1.3, resumption, HTTP/3'], ['Server', 'RTT + work (mostly waiting)', 'Caches, fewer and faster queries'], ['Download', 'Several RTTs (slow start)', 'CDN, compression, fewer bytes, HTTP/2']],
      c: ['key', 'Design for round trips: count them, remove them, or make them shorter by moving data closer to users.'],
      o: { note: { t: 'Next: what “fast enough” means: latency distributions and percentiles.' } } },
  ],
  code: { title: 'BASH · TIME EACH PHASE WITH CURL', src: `# Print the duration of each phase for one HTTPS request (seconds, cumulative)
curl -o /dev/null -s -w '
  dns:      %{time_namelookup}
  connect:  %{time_connect}
  tls:      %{time_appconnect}
  ttfb:     %{time_starttransfer}
  total:    %{time_total}
  size:     %{size_download} bytes
' https://example.com/

# Same request twice over one connection: the second skips DNS, TCP and TLS
curl -o /dev/null -s -w '%{time_total}\\n' https://example.com/ -o /dev/null -w '%{time_total}\\n' https://example.com/

# Which address and which protocol did we get?
dig +short example.com
curl -sI --http2 https://example.com/ | head -1` },
  quiz: [
    ['A page is slow for users far from your only region but fine nearby. What is the most likely main cause?', ['Slow database queries', 'Round trips (handshakes, slow start) over a long distance', 'Too little server CPU', 'The browser’s JavaScript engine'], 1, 'Server time is the same for everyone; only network round trips grow with distance.'],
    ['Why does a 60 KB HTML page need about three round trips on a new connection?', ['HTTP sends one packet per round trip', 'TCP slow start begins with a ~14 KB window and roughly doubles it each round trip', 'TLS encrypts in 20 KB blocks', 'DNS limits the response size'], 1, '14 KB + 28 KB + 56 KB covers 60 KB after the third round trip.'],
    ['What does a short DNS TTL buy you, and what does it cost?', ['Faster lookups; less control', 'Faster failover and traffic shifts; more lookups and more dependence on DNS being up', 'Better security; slower pages', 'Nothing: browsers ignore TTLs'], 1, 'Short TTLs make changes propagate quickly but caches expire more often.'],
  ],
},

'reliability-scalability': {
  min: 15, ref: 'DDIA ch.1',
  learn: ['Distinguish faults from failures, and design for fault tolerance', 'Know the three kinds of faults: hardware, software, human', 'Describe load with load parameters, not adjectives', 'Describe performance with throughput and response-time distributions', 'Explain maintainability: operability, simplicity, evolvability'],
  met: ['Users', 'Servers', 'Outage risk', 'Ops toil'],
  nodes: {
    users: { k: 'user', x: 100, y: 260, l: 'Users', sub: 'photo app' },
    app: { x: 340, y: 260, l: 'App server', i: 'server', sub: 'one box', w: 160 },
    app2: { x: 340, y: 380, l: 'App server 2', i: 'server', w: 160 },
    db: { k: 'db', x: 600, y: 260, l: 'Database', i: 'db', sub: 'one disk', w: 160 },
    db2: { k: 'db', x: 600, y: 400, l: 'Replica', i: 'db', sub: 'standby', w: 160 },
    chips: { k: 'chips', x: 690, y: 90, w: 340, l: 'LOAD PARAMETERS', c: ['requests/s', 'read:write ratio', 'active users', 'cache hit rate', 'fan-out'] },
    note: { k: 'text', x: 860, y: 300, w: 230, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Three words', h: 'Reliable, scalable, maintainable',
      p: ['Every design document promises that the system is **reliable**, **scalable** and **maintainable**. Used loosely, the words mean nothing. Used precisely, they tell you what to measure and what to build. This lesson pins them down using a small photo-sharing app: one app server, one database, a few thousand users.', 'Most applications today are **data-intensive** rather than compute-intensive: the hard problems are the amount of data, its complexity and how fast it changes, not CPU cycles. The building blocks (databases, caches, search indexes, stream processors, batch jobs) are standard; the design work is choosing and combining them.'],
      c: ['key', 'Reliability: keeps working correctly when things go wrong. Scalability: has reasonable ways to cope with growth. Maintainability: people can keep running and changing it.'],
      show: ['users', 'app', 'db', 'note'], o: { note: { t: 'One app server, one database. What can go wrong? What happens at 10× users?' } }, f: [['users', 'app', 'acc2', ''], ['app', 'db', 'good', '']], m: ['5k', '1', 'high', 'low'] },
    { tag: 'CONCEPT', n: 'Faults vs failures', h: 'A fault is not a failure',
      p: ['A **fault** is one component deviating from its spec: a disk returns errors, a process crashes, a network link drops packets. A **failure** is the system as a whole no longer providing its service to users. Faults are inevitable; the goal is to stop faults from becoming failures. Systems that do this are **fault-tolerant** (or resilient).', 'Counter-intuitively, it can be smart to **cause** faults deliberately, by killing processes or servers at random in production, so that the fault-tolerance machinery is exercised all the time and stays working. Netflix’s Chaos Monkey made the practice famous.'],
      c: ['key', 'You cannot prevent all faults. You design so that faults do not become failures.'],
      o: { app: { s: 'bad', badge: 'FAULT' }, users: { s: 'bad', sub: 'site down' }, note: { t: 'One process crashed (fault) → the whole site is down (failure). No tolerance.' } }, f: [['users', 'app', 'bad', 'errors']], m: ['5k', '1', '!high', 'low'] },
    { tag: 'THEORY', n: 'Kinds of faults', h: 'Theory: hardware, software and human faults',
      p: ['**Hardware faults** are random and mostly independent. A hard disk’s mean time to failure is roughly 10–50 years, which sounds safe until you run 10,000 of them: then you should expect about one disk to die every day. The classic remedy is redundancy (RAID, dual power supplies, spare machines); at cloud scale, whole virtual machines disappear without warning, so systems must tolerate the loss of entire machines.',
        '**Software faults** are systematic and correlated: the same bug hits every node at once (a leap-second bug, a bad configuration pushed everywhere, a runaway process exhausting a shared resource, a cascading failure where one slow service drags down the next). They are rarer but far more damaging than hardware faults.',
        '**Human faults** (mostly configuration changes) are a leading cause of outages in large services. Remedies: interfaces that make the right thing easy, sandboxes to try changes, thorough testing, fast rollback, gradual rollouts, and detailed monitoring (telemetry) to spot problems early.'],
      c: ['warn', 'Hardware faults are independent; software and human faults are correlated. Redundancy fixes the first kind, not the other two.'],
      table: [['Fault', 'Behaviour', 'Remedies'], ['Hardware', 'Random, independent', 'Redundancy, replacement'], ['Software', 'Systematic, correlated', 'Testing, isolation, gradual rollout'], ['Human', 'Config errors dominate', 'Good tooling, rollback, monitoring']],
      o: { app: { s: '', badge: null }, users: { s: '', sub: '' }, note: { t: '10,000 disks × 1 failure per 30 years ≈ 0.9 failures per day' } }, f: [['users', 'app', 'acc2', ''], ['app', 'db', 'good', '']] },
    { tag: 'SOLUTION', n: 'Redundancy', h: 'Tolerate hardware faults with redundancy',
      p: ['A second app server behind a load balancer means one crash degrades capacity instead of causing an outage. A **replica** of the database, kept up to date continuously, can take over if the primary’s disk dies. Neither change makes any component more reliable; together they make the **system** more reliable.', 'Redundancy has costs: more machines, replication lag, failover logic that must itself be tested, and new failure modes (two servers both believing they are the primary). Later modules cover each of these in depth.'],
      c: ['tip', 'Redundancy turns “one component failed” into “we lost some capacity”. It must be tested regularly or it will not work when needed.'],
      add: ['app2', 'db2'], o: { app2: { s: 'good' }, db2: { s: 'good' }, note: { t: 'Lose any one server: the site stays up.' } }, f: [['users', 'app', 'acc2', ''], ['users', 'app2', 'acc2', ''], ['app', 'db', 'good', ''], ['app2', 'db', 'good', ''], ['db', 'db2', 'dim', 'replication']], d: ['+ Second app server', '+ Database replica'], m: ['5k', '+4', '+low', 'low'] },
    { tag: 'CONCEPT', n: 'Load', h: 'Scalability starts with describing load',
      p: ['“Will it scale?” has no answer. “If load grows in this particular way, what are our options?” does. So first describe the current load with **load parameters**: the numbers that matter for *this* architecture. That might be requests per second to the web servers, the read-to-write ratio of the database, the number of simultaneously active users in a chat room, the cache hit rate, or the **fan-out** of an operation.', 'A famous example is a social network’s home timeline. Posting is relatively rare (thousands per second); reading timelines is very frequent (hundreds of thousands per second). The key load parameter is how many followers each poster has, because that decides how much work one post creates. The same total traffic can be easy or hard depending on that distribution.'],
      c: ['key', 'Load parameters are the few numbers that decide how hard your system’s job is. Pick them for your architecture, then measure them.'],
      add: ['chips'], o: { chips: { hl: [0, 1, 4] }, note: { t: 'Photo app: 200 uploads/s, 20,000 views/s (100:1), average 300 followers' } }, m: ['5k', '4', 'low', 'low'] },
    { tag: 'CONCEPT', n: 'Performance', h: 'Describing performance: throughput and response time',
      p: ['Once load is described, ask two questions. If load increases and resources stay the same, how does performance change? And how much must resources grow to keep performance the same? Batch systems care about **throughput** (records per second, or time to process a dataset). Online systems care about **response time**: the time between the client sending a request and receiving the response.', 'Response time is not one number. The same request takes 20 ms one time and 900 ms the next because of a garbage-collection pause, a lost packet, a cache miss or a queue in front of the disk. So response time is a **distribution**, and it is described with **percentiles** (p50, p95, p99), which the next lesson covers in depth.'],
      c: ['warn', 'An average response time hides the users who wait longest. Use percentiles.'],
      o: { note: { t: 'Same endpoint, 1,000 calls: p50 = 40 ms, p99 = 900 ms. The mean (85 ms) describes nobody.' } } },
    { tag: 'TRADE-OFF', n: 'Coping with load', h: 'Approaches to coping with load',
      p: ['**Scaling up** (vertical: a bigger machine) is simple but expensive at the top end and still a single machine. **Scaling out** (horizontal: more machines, a *shared-nothing* architecture) is cheaper per unit and survives machine loss, but adds distribution complexity. Real systems mix both: a few powerful machines are often simpler than many small ones.', 'Some systems are **elastic**, adding resources automatically when load rises; others are scaled manually. Stateless services are easy to scale out; stateful data systems are much harder. There is no generic scalable architecture: a system that handles 100,000 tiny requests per second looks very different from one that handles 3 requests per minute of 2 GB each, even though their throughput in bytes is similar.'],
      c: ['key', 'An architecture that scales is built around assumptions about which operations are common and which are rare: the load parameters.'],
      o: { note: { t: 'Scale up: simpler, limited, expensive at the top. Scale out: cheaper per unit, more moving parts.' } } },
    { tag: 'CONCEPT', n: 'Maintainability', h: 'Maintainability: most of the cost comes after launch',
      p: ['Most of a system’s cost is not building it but keeping it running: fixing bugs, investigating failures, adapting to new platforms and requirements, paying off technical debt. Three design principles keep that cost down. **Operability**: make it easy for operations teams to keep the system healthy (good monitoring, automation, documentation, predictable behaviour, sensible defaults with the ability to override).', '**Simplicity**: make it easy for new engineers to understand the system. **Evolvability**: make it easy to change, for requirements that were not anticipated. The three are linked: a simple, well-abstracted system is easier both to operate and to change.'],
      c: ['tip', 'Good operability means routine tasks are easy, so people can spend their attention on the unusual ones.'],
      hide: ['chips'], o: { note: { t: 'Operability · Simplicity · Evolvability' } }, m: ['5k', '4', 'low', '+lower'] },
    { tag: 'THEORY', n: 'Complexity', h: 'Theory: essential vs accidental complexity',
      p: ['Some complexity is **essential**: it comes from the problem itself (money must not be created or lost in a transfer). Much is **accidental**: it comes from the implementation, not the problem (tangled dependencies, special cases, inconsistent naming, hacks around performance problems). Accidental complexity is what makes systems hard to change and hard to reason about, and it grows unless someone removes it.',
        'The main tool against accidental complexity is **abstraction**: a clean interface that hides implementation detail. SQL hides on-disk structures and concurrency control; a high-level language hides machine code and registers. Good abstractions are reused widely, so improving them helps every user. Finding them for distributed systems is hard, which is why this course spends time on the abstractions that worked: transactions, consensus, logs.'],
      c: ['key', 'Remove accidental complexity with good abstractions. Keep the essential complexity visible and well-tested.'],
      o: { note: { t: 'Essential: the problem’s rules. Accidental: the mess we added while solving it.' } } },
    { tag: 'CASE', n: 'Photo app plan', h: 'Case: a plan for the photo app',
      p: ['Load parameters: 200 uploads/s, 20,000 views/s at peak, 300 followers on average but some accounts with 2 million. Reliability: two app servers in different racks, a database replica with automated failover, daily restore tests, gradual config rollouts. Scalability: the app tier is stateless and can scale out; image bytes go to object storage behind a CDN; the database is the component to watch.', 'Maintainability: one dashboard per service with latency percentiles and error rates, runbooks for failover, and a rule that every hack gets a ticket to remove it. The plan names the numbers it is designed for, so the team knows when it must be revisited.'],
      c: ['tip', 'Write the load parameters and targets into the design doc. They tell future engineers when the design has been outgrown.'],
      show: ['users', 'app', 'app2', 'db', 'db2', 'note'], o: { note: { t: 'Designed for 20k views/s, p99 < 300 ms, lose any one machine without an outage' } }, f: [['users', 'app', 'acc2', ''], ['users', 'app2', 'acc2', ''], ['app', 'db', 'good', ''], ['app2', 'db', 'good', ''], ['db', 'db2', 'dim', 'replication']], m: ['+50k', '4', '+low', '+low'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: the three goals, made precise',
      table: [['Goal', 'Precise meaning', 'How to get it'], ['Reliability', 'Correct service despite faults', 'Redundancy, isolation, testing, monitoring'], ['Scalability', 'Options for coping with growth', 'Load parameters, measurement, scale out/up'], ['Maintainability', 'People can run and change it', 'Operability, simplicity, evolvability'], ['Fault vs failure', 'Component vs whole system', 'Tolerate faults to prevent failures'], ['Performance', 'Throughput and response-time distribution', 'Percentiles, not averages']],
      c: ['key', 'Name the load parameters, measure percentiles, assume components will fail, and keep the system simple enough to change.'],
      o: { note: { t: 'Next: latency, throughput and percentiles in depth.' } } },
  ],
  code: { title: 'PYTHON · EXPECTED HARDWARE FAULTS', src: `# How many hardware faults should a fleet expect? (exponential lifetimes)
fleet_disks = 10_000
mttf_years = 30                      # mean time to failure of one disk
per_day = fleet_disks / (mttf_years * 365)
print(f"expected disk failures per day: {per_day:.2f}")   # ~0.91

# Probability that BOTH copies of a mirrored disk fail within the same 24 h repair window
p_one_day = 1 / (mttf_years * 365)
p_pair = p_one_day ** 2
print(f"chance a given mirror loses both disks in one day: {p_pair:.2e}")

# Correlated faults break this maths: a firmware bug can kill every disk of one model at once.
# That is why fleets mix hardware models and roll out changes gradually.` },
  quiz: [
    ['What is the difference between a fault and a failure?', ['They are synonyms', 'A fault is one component deviating from spec; a failure is the whole system not serving users', 'A fault is hardware, a failure is software', 'A failure is temporary, a fault is permanent'], 1, 'Fault-tolerant design stops faults from turning into failures.'],
    ['Why does adding a second identical server not protect against a bad configuration push?', ['It does protect fully', 'Configuration and software faults are correlated: the same change hits both servers', 'Two servers always disagree', 'Load balancers block configuration'], 1, 'Redundancy helps with independent faults; gradual rollouts help with correlated ones.'],
    ['Which is a load parameter in the sense of this lesson?', ['“The system is fast”', 'The read-to-write ratio of the database', 'The programming language', 'The number of engineers'], 1, 'Load parameters are measurable numbers that decide how hard the system’s job is.'],
  ],
},

'latency-percentiles': {
  min: 16, ref: 'DDIA ch.1 · SDI1 ch.2',
  learn: ['Separate latency, response time and service time', 'Read p50, p95, p99 and p999, and know why averages mislead', 'Explain tail latency amplification in fan-out requests', 'Use Little’s law and utilisation to reason about queues', 'Measure latency correctly (client side, without coordinated omission)'],
  met: ['p50', 'p99', 'Utilisation', 'Throughput'],
  nodes: {
    client: { k: 'user', x: 90, y: 250, n: 2, l: 'Clients' },
    q: { x: 300, y: 250, l: 'Request queue', i: 'layers', sub: 'waiting', w: 170 },
    srv: { x: 520, y: 250, l: 'Server', i: 'server', sub: '4 workers', w: 160, v: 50 },
    b1: { x: 760, y: 120, l: 'Backend A', i: 'server', w: 150 },
    b2: { x: 760, y: 250, l: 'Backend B', i: 'server', w: 150 },
    b3: { x: 760, y: 380, l: 'Backend C', i: 'server', w: 150 },
    plot: { k: 'plot', x: 300, y: 420, w: 260, h: 150, l: 'LATENCY VS UTILISATION', pts: [[10, 6], [30, 8], [50, 12], [70, 22], [80, 35], [90, 65], [95, 92]] },
    note: { k: 'text', x: 880, y: 470, w: 230, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'One endpoint', h: 'One endpoint, a thousand different speeds',
      p: ['A product page endpoint handles 400 requests per second. The dashboard says “average response time: 85 ms”, yet support tickets say the site is sometimes painfully slow. Both are true. The same request takes different amounts of time each run, because of cache misses, garbage-collection pauses, lost packets retransmitted, a noisy neighbour on the host, or waiting in a queue behind other requests.', 'To talk about speed precisely we need three terms. **Service time** is the time actually spent processing. **Latency** (strictly) is the time a request spends waiting to be handled. **Response time** is what the client sees: service time plus all queueing and network delays. People often say “latency” for response time; just be clear which you mean.'],
      c: ['key', 'Response time = network + queueing + service time. Clients experience all of it.'],
      show: ['client', 'srv', 'note'], o: { note: { t: 'avg 85 ms, but some users wait 2 s. Which number matters?' } }, f: [['client', 'srv', 'acc2', 'GET /product']], m: ['40 ms', '!900 ms', '50%', '400/s'] },
    { tag: 'CONCEPT', n: 'Percentiles', h: 'Percentiles describe the distribution',
      p: ['Sort the response times of the last minute. The **median** (p50) is the middle one: half of requests are faster. The **p95** is the time that 95% of requests beat; **p99** that 99% beat; **p999** that 99.9% beat. The higher percentiles are the **tail**. A p99 of 900 ms means 1 in 100 requests takes at least 900 ms.', 'The mean is pulled around by outliers and describes no actual user. Percentiles answer the questions that matter: how fast is a typical request, and how bad is it for the unlucky ones?'],
      c: ['tip', 'Report p50 for the typical experience and p99 (or p999) for the tail. Put both on the dashboard.'],
      table: [['Percentile', 'Meaning', 'Example'], ['p50', 'Half are faster', '40 ms'], ['p95', '1 in 20 is slower', '250 ms'], ['p99', '1 in 100 is slower', '900 ms'], ['p999', '1 in 1,000 is slower', '2.1 s']],
      o: { note: { t: 'Sorted: 12, 18, 25, 33, 40 (p50) … 250 (p95) … 900 (p99) … 2,100 (p999)' } } },
    { tag: 'PROBLEM', n: 'Why tails matter', h: 'The slowest requests often belong to your best customers',
      p: ['It is tempting to dismiss p99 as “just 1%”. But the customers with the most data (the largest carts, the longest histories, the most followers) make the slowest requests, and they are often the most valuable. Amazon famously set response-time targets at p999 for internal services for this reason.', 'There is also simple arithmetic: a user who loads 20 pages in a session has a 1 − 0.99²⁰ ≈ 18% chance of hitting at least one p99 response. Something rare per request is common per user.'],
      c: ['warn', 'Rare per request is common per user. A 1% tail is felt by a large fraction of sessions.'],
      o: { note: { t: '20 page loads × 1% each → 18% of sessions see a p99-slow page' } }, m: ['40 ms', '!900 ms', '50%', '400/s'] },
    { tag: 'CONCEPT', n: 'Fan-out', h: 'Tail latency amplification',
      p: ['Modern pages are assembled from many backend calls made in parallel: recommendations, prices, stock, reviews, ads. The page is only as fast as the **slowest** of those calls. If one page needs 100 backend calls and each backend is slow 1% of the time, then 1 − 0.99¹⁰⁰ ≈ 63% of pages wait for at least one slow call.', 'This is **tail latency amplification**: the more a request fans out, the more the backends’ tails dominate the user’s median. It is why large systems care so much about the p99 and p999 of internal services, not just their medians.'],
      c: ['key', 'With fan-out, the backends’ p99 becomes the user’s median. Try it in the Tail latency simulator.'],
      add: ['b1', 'b2', 'b3'], o: { b2: { s: 'bad', p: 'p99 hit: 900 ms' }, srv: { s: 'hot' }, note: { t: '1 − 0.99^N: N=10 → 10%, N=100 → 63% of requests are slow' } }, f: [['client', 'srv', 'acc2', ''], ['srv', 'b1', 'good', '12 ms'], ['srv', 'b2', 'bad', '900 ms'], ['srv', 'b3', 'good', '15 ms']], m: ['!900 ms', '!1.1 s', '50%', '400/s'] },
    { tag: 'SOLUTION', n: 'Taming tails', h: 'Techniques that cut the tail',
      p: ['**Hedged requests**: if a backend has not answered by its p95, send the same request to another replica and use whichever answers first; this costs a few percent extra load and removes most of the tail. **Timeouts with fallbacks**: render the page without recommendations rather than wait. **Fewer, larger calls**: batch lookups to reduce fan-out.', 'Reduce variance at the source: avoid long garbage-collection pauses, isolate noisy workloads, keep queues short, and make sure one slow request cannot block others (separate thread pools, **bulkheads**). Tail-tolerant design accepts that some replicas will be slow at any moment and routes around them.'],
      c: ['tip', 'Hedging after the p95 adds ~5% load and removes most of the p99 tail for idempotent reads.'],
      o: { b2: { s: 'hot', p: 'hedged after 30 ms' }, srv: { s: '' }, note: { t: 'Hedge to another replica after p95 · timeout + fallback · batch calls' } }, f: [['client', 'srv', 'acc2', ''], ['srv', 'b1', 'good', ''], ['srv', 'b2', 'dim', 'slow'], ['srv', 'b3', 'good', 'hedge wins']], d: ['+ Hedged requests', '+ Timeouts with fallbacks', '~ Same backends'], m: ['+38 ms', '+180 ms', '52%', '400/s'] },
    { tag: 'THEORY', n: 'Queues', h: 'Theory: utilisation, queueing and the knee of the curve',
      p: ['A server with utilisation **ρ** (fraction of time busy) builds a queue. For the simplest queueing model (random arrivals, random service times, one server) the average time in the system is **service time ÷ (1 − ρ)**. At 50% utilisation, requests take twice their service time; at 90%, ten times; at 95%, twenty times. The curve is flat, then bends sharply: the **knee**.',
        'This is why you cannot run servers at 100% and expect good latency, and why a small traffic increase near saturation causes a dramatic slowdown. Leave headroom (often 50–70% target utilisation for latency-sensitive services), and treat rising queue length as an early warning.'],
      c: ['key', 'Waiting time grows like 1 ÷ (1 − utilisation). Near 100% busy, a little more load means a lot more latency.'],
      hide: ['b1', 'b2', 'b3'], add: ['q', 'plot'], o: { srv: { v: 90, s: 'hot' }, q: { s: 'hot', p: 'growing' }, note: { t: 'ρ = 0.5 → 2× · ρ = 0.9 → 10× · ρ = 0.95 → 20× the service time' } }, f: [['client', 'q', 'acc2', ''], ['q', 'srv', 'acc2', '']], m: ['!120 ms', '!2 s', '!90%', '400/s'] },
    { tag: 'THEORY', n: 'Little’s law', h: 'Theory: Little’s law',
      p: ['For any stable system, the average number of requests inside it **L** equals the arrival rate **λ** times the average time each spends inside **W**: **L = λ × W**. It holds regardless of distributions, which makes it one of the most useful rules in capacity planning.', 'Examples: 400 requests/s each taking 0.1 s means on average 40 requests are in flight, so you need at least 40 concurrent workers (threads, connections) or requests will queue. If a database call slows from 10 ms to 100 ms at the same rate, the number of open connections needed grows tenfold, which is how a slow database exhausts a connection pool and takes down the app servers in front of it.'],
      c: ['tip', 'Concurrency needed = throughput × latency. Use it to size thread pools and connection pools.'],
      table: [['Arrival rate λ', 'Time in system W', 'In flight L = λW'], ['400/s', '0.1 s', '40'], ['400/s', '1 s', '400'], ['2,000/s', '0.05 s', '100']],
      o: { note: { t: 'L = λ × W → 400/s × 0.1 s = 40 concurrent requests' } } },
    { tag: 'TRADE-OFF', n: 'Throughput vs latency', h: 'Throughput and latency pull against each other',
      p: ['Batching raises throughput (one disk write for 100 records, one network round trip for 50 messages) but each item waits for its batch. Larger queues absorb bursts but add waiting time. Higher utilisation saves money but lengthens queues. Every system picks a point on this curve, and different workloads want different points: an analytics pipeline wants throughput, a checkout API wants low tail latency.', 'Design so the two do not interfere: separate latency-sensitive traffic from bulk traffic (different queues, pools or clusters), and cap how much bulk work can run at once.'],
      c: ['key', 'Batching and high utilisation buy throughput with latency. Decide which one each workload needs.'],
      o: { srv: { v: 65, s: '' }, q: { s: '', p: null }, note: { t: 'Interactive: keep ρ ≈ 60%, small queues. Batch: big batches, high ρ.' } }, m: ['45 ms', '300 ms', '65%', '400/s'] },
    { tag: 'CASE', n: 'Measure right', h: 'Case: measuring latency without fooling yourself',
      p: ['Measure on the **client side** (or at the load balancer), because server-side timers miss queueing before the request is accepted. Do not average percentiles across servers or time windows: the average of ten p99s is not the p99. Keep **histograms** (for example HDR histograms or t-digests) and merge those instead.', 'Beware **coordinated omission** in load tests: a tester that waits for each response before sending the next one sends fewer requests exactly when the system is slow, hiding the problem. Good load generators send at a fixed rate regardless of responses and record the time from the *intended* send.'],
      c: ['warn', 'You cannot average percentiles. Aggregate histograms, then compute percentiles from the merged histogram.'],
      o: { note: { t: 'p99(all servers) ≠ mean(p99 of each server). Merge histograms.' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: talking about speed precisely',
      table: [['Idea', 'Rule of thumb'], ['Percentiles', 'p50 typical, p99/p999 tail; never the mean alone'], ['Per-user tail', '1 − 0.99^N of sessions hit a p99'], ['Fan-out', 'The slowest backend call sets the response time'], ['Utilisation', 'Wait ≈ service ÷ (1 − ρ); keep headroom'], ["Little's law", 'In flight = rate × time'], ['Measurement', 'Client side, histograms, no coordinated omission']],
      c: ['key', 'Describe latency as a distribution, budget for the tail, and keep utilisation below the knee.'],
      show: ['client', 'srv', 'plot', 'note'], o: { note: { t: 'Next: back-of-the-envelope estimation.' } }, f: [['client', 'srv', 'acc2', '']] },
  ],
  code: { title: 'PYTHON · PERCENTILES AND LITTLE’S LAW', src: `import random, statistics

# Simulate response times: mostly fast, sometimes slow (a long tail)
times = [random.lognormvariate(3.6, 0.6) for _ in range(100_000)]   # milliseconds
times.sort()
p = lambda q: times[int(q * len(times)) - 1]
print(f"mean {statistics.mean(times):.0f} ms  p50 {p(.50):.0f}  p95 {p(.95):.0f}  p99 {p(.99):.0f}  p999 {p(.999):.0f}")

# Tail amplification: page waits for the slowest of N backend calls
N = 50
page = sorted(max(random.choice(times) for _ in range(N)) for _ in range(20_000))
print(f"page p50 with fan-out {N}: {page[len(page)//2]:.0f} ms")

# Little's law: concurrency = throughput x latency
rate, latency_s = 400, 0.1
print("requests in flight:", rate * latency_s)

# Queueing: time in system for one server at utilisation rho (M/M/1)
service_ms = 10
for rho in (0.5, 0.8, 0.9, 0.95):
    print(f"rho={rho:.2f}: {service_ms / (1 - rho):.0f} ms")` },
  quiz: [
    ['Ten servers each report p99 = 200 ms. What is the p99 of all requests together?', ['Exactly 200 ms', 'It cannot be computed by averaging percentiles; merge the histograms', '2,000 ms', '20 ms'], 1, 'Percentiles do not average. Aggregate the underlying distributions.'],
    ['A request calls 100 backends in parallel; each is slow 1% of the time. Roughly what share of requests are slow?', ['1%', '10%', '63%', '100%'], 2, '1 − 0.99^100 ≈ 0.63.'],
    ['A service gets 500 requests/s and each takes 0.2 s. How many are in flight on average?', ['2.5', '100', '500', '2,500'], 1, 'Little’s law: L = λW = 500 × 0.2 = 100.'],
  ],
},

'napkin-math': {
  min: 15, ref: 'SDI1 ch.2',
  learn: ['Know the powers of two and the latency numbers worth memorising', 'Convert daily volumes to per-second rates quickly', 'Estimate QPS, peak QPS, storage, bandwidth, servers and cache memory', 'Round aggressively and state assumptions', 'Sanity-check estimates against known systems'],
  met: ['Read QPS', 'Write QPS', 'Storage (5 y)', 'Servers'],
  nodes: {
    users: { k: 'user', x: 100, y: 250, l: '300M monthly users', sub: '150M daily' },
    api: { x: 360, y: 250, l: 'API servers', i: 'server', w: 160 },
    db: { k: 'db', x: 620, y: 180, l: 'Post store', i: 'db', w: 150 },
    obj: { x: 620, y: 340, l: 'Media storage', i: 'folder', w: 150, t2: 'obj' },
    cache: { x: 360, y: 400, l: 'Cache', i: 'bolt', w: 140 },
    calc: { k: 'text', x: 860, y: 250, w: 250, l: 'WORKING', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Why estimate', h: 'Why estimate at all?',
      p: ['Before choosing a database or drawing boxes, you need to know roughly how big the problem is. 100 writes per second fits on one database server; 100,000 does not. 10 GB fits in memory; 10 PB needs a distributed storage system. A two-minute estimate decides which half of your design options are even possible.', 'In interviews this step is called **back-of-the-envelope estimation**. Nobody expects exact numbers. They expect clear assumptions, sensible rounding, correct units, and conclusions drawn from the result (“so we need sharding” or “so one machine is enough”).'],
      c: ['key', 'Estimates exist to make decisions. Always end with “therefore…”.'],
      show: ['users', 'calc'], o: { calc: { t: 'Assumptions → rates → storage → bandwidth → machines → decisions' } }, m: ['?', '?', '?', '?'] },
    { tag: 'CONCEPT', n: 'Powers of two', h: 'Units: powers of two and powers of ten',
      p: ['Storage is measured in bytes: 1 KB ≈ 10³ bytes, 1 MB ≈ 10⁶, 1 GB ≈ 10⁹, 1 TB ≈ 10¹², 1 PB ≈ 10¹⁵. (Strictly, 1 KiB = 2¹⁰ = 1,024 bytes; the 2.4% difference never matters in an estimate.) An ASCII character is 1 byte; a UUID is 16 bytes (36 as text); a typical tweet-sized text record with metadata is a few hundred bytes; a compressed photo is 100 KB to a few MB; a minute of HD video is tens of MB.', 'Being fluent with these prefixes lets you multiply quickly: a billion records of 1 KB is a terabyte.'],
      c: ['tip', 'Work in powers of ten and keep the exponents: 10⁹ × 10³ = 10¹² = 1 TB.'],
      table: [['Power', 'Approx.', 'Name'], ['2¹⁰', '10³ (thousand)', 'KB'], ['2²⁰', '10⁶ (million)', 'MB'], ['2³⁰', '10⁹ (billion)', 'GB'], ['2⁴⁰', '10¹² (trillion)', 'TB'], ['2⁵⁰', '10¹⁵', 'PB']],
      o: { calc: { t: '1B records × 1 KB = 10⁹ × 10³ B = 10¹² B = 1 TB' } } },
    { tag: 'CONCEPT', n: 'Latency numbers', h: 'Latency numbers worth knowing',
      p: ['Relative costs matter more than exact values. Memory is about 100 ns per access; a random read from an NVMe SSD is about 20–100 µs; a round trip inside a data centre is about 0.5 ms; a disk seek on a spinning drive is about 10 ms; a round trip between continents is about 150 ms. Reading 1 MB sequentially takes microseconds from memory, tens of microseconds from SSD, and about a millisecond from a spinning disk.', 'Consequences: memory is roughly 1,000× faster than SSD random reads and SSD is about 100× faster than a disk seek; avoid cross-continent round trips in request paths; compress before sending over networks; and read sequentially whenever you can.'],
      c: ['key', 'Memory ≪ SSD ≪ network round trip ≪ disk seek ≪ intercontinental round trip. Each step is roughly 10–100× slower.'],
      table: [['Operation', 'Time'], ['Main memory reference', '~100 ns'], ['SSD random 4 KB read', '~20–100 µs'], ['Round trip in a data centre', '~0.5 ms'], ['HDD seek', '~10 ms'], ['Round trip across continents', '~150 ms']],
      o: { calc: { t: 'Open the Back-of-envelope simulator for the full table on a log scale.' } } },
    { tag: 'CONCEPT', n: 'Rates', h: 'From per day to per second',
      p: ['A day has 86,400 seconds. For estimates, use **10⁵ seconds per day** (the result is 16% low, which is fine and easy to correct for). So 1 million events per day ≈ 10 per second; 1 billion per day ≈ 10,000 per second. A month ≈ 2.5 × 10⁶ s, a year ≈ 3 × 10⁷ s.', 'Traffic is not flat: it has daily cycles and spikes. Multiply the average by a **peak factor** (2–3× for typical consumer apps, much more for events such as sales or sports finals) and design for the peak.'],
      c: ['tip', '1M/day ≈ 12/s. 1B/day ≈ 12k/s. Then × 2 or 3 for the peak.'],
      table: [['Per day', 'Per second (avg)', 'Peak (×2)'], ['1 million', '~12', '~25'], ['100 million', '~1,200', '~2,500'], ['1 billion', '~12,000', '~25,000']],
      o: { calc: { t: 'events/s ≈ events/day ÷ 10⁵ (exact: ÷ 86,400)' } } },
    { tag: 'CASE', n: 'Worked example: QPS', h: 'Worked example: a social feed, step 1 (traffic)',
      p: ['Assumptions (write them down): 300 million monthly active users, 50% use it daily, each posts 2 times per day, each views 100 posts per day, 10% of posts include a photo. Daily users: 150M. Posts per day: 150M × 2 = 300M, so **write QPS ≈ 300M ÷ 10⁵ = 3,000/s** (3,500 exact), peak ≈ 7,000/s.', 'Reads: 150M × 100 = 15 billion post views per day, so **read QPS ≈ 150,000/s**, peak ≈ 300,000/s. The read-to-write ratio is 50:1. Conclusion: reads dominate; plan for heavy caching and read replicas, and make the write path cheap.'],
      c: ['key', 'Read:write ratio is often the most important number you compute: it decides caching, replication and data-model choices.'],
      add: ['api'], o: { users: { sub: '150M daily · 2 posts · 100 views' }, calc: { t: 'writes: 150M × 2 ÷ 10⁵ ≈ 3k/s · reads: 150M × 100 ÷ 10⁵ ≈ 150k/s · ratio 50:1' } }, f: [['users', 'api', 'acc2', '150k reads/s · 3k writes/s']], m: ['150k/s', '3k/s', '?', '?'] },
    { tag: 'CASE', n: 'Storage', h: 'Step 2: storage',
      p: ['Each post’s text and metadata: id 8 B, user id 8 B, text up to 280 characters, timestamps and counters: call it **~300 bytes**, round to 1 KB with indexes and overhead. Text per day: 300M × 1 KB = 300 GB. Photos: 10% × 300M = 30M photos per day × 1 MB = **30 TB per day**.', 'Over 5 years: text ≈ 300 GB × 365 × 5 ≈ 550 TB; media ≈ 30 TB × 1,825 ≈ **55 PB**, before replication (× 3 copies ≈ 165 PB). Conclusion: text metadata needs a sharded database; media belongs in object storage with a CDN, never in the database.'],
      c: ['tip', 'Separate small structured data (database) from large blobs (object storage). The blobs usually dominate total bytes by 100×.'],
      add: ['db', 'obj'], o: { db: { p: '~550 TB / 5 y' }, obj: { p: '~55 PB / 5 y' }, calc: { t: 'text: 300M × 1 KB = 300 GB/day · media: 30M × 1 MB = 30 TB/day · 5 y ≈ 55 PB' } }, f: [['users', 'api', 'acc2', ''], ['api', 'db', 'good', 'metadata'], ['api', 'obj', 'good', 'photos']], m: ['150k/s', '3k/s', '55 PB', '?'] },
    { tag: 'CASE', n: 'Bandwidth & servers', h: 'Step 3: bandwidth and servers',
      p: ['**Ingress** (uploads): 30 TB/day ÷ 10⁵ s ≈ 300 MB/s ≈ 2.4 Gbps. **Egress** (views): if 10% of the 15 billion daily views load a 1 MB photo, that is 1.5 PB/day ≈ 15 GB/s ≈ 120 Gbps on average. That is a CDN’s job; the origin should see only cache misses.', 'Servers: if one API server handles ~1,000 requests/s for this workload, peak 300,000 reads/s needs ~300 servers for reads, plus headroom to lose a zone. With a cache absorbing 90% of reads, the database sees ~30,000 reads/s, which still needs replicas and sharding.'],
      c: ['warn', 'Check units: bytes vs bits (× 8), per day vs per second, and average vs peak. These three cause most estimation mistakes.'],
      add: ['cache'], o: { api: { p: '~300 servers at peak' }, cache: { p: '90% hit' }, calc: { t: 'egress ≈ 1.5 PB/day ≈ 15 GB/s ≈ 120 Gbps · API: 300k/s ÷ 1k/s per server ≈ 300' } }, f: [['users', 'api', 'acc2', ''], ['api', 'cache', 'good', '90% hit'], ['api', 'db', 'good', '10% miss'], ['api', 'obj', 'good', '']], m: ['150k/s', '3k/s', '55 PB', '~300'] },
    { tag: 'CONCEPT', n: 'Cache sizing', h: 'Step 4: cache memory with the 80/20 rule',
      p: ['Access is skewed: a small fraction of items gets most of the traffic. A common assumption is that **20% of items receive 80% of reads**. Cache the hot 20% of a day’s distinct items. If a day sees 15 billion views over, say, 1 billion distinct posts of 1 KB each, the hot 20% is 200 GB of text metadata: a handful of large cache nodes.', 'This is an estimate of the order of magnitude. In production, measure the hit ratio as you vary cache size; the curve flattens, and the right size is where extra memory stops buying meaningful hits.'],
      c: ['tip', 'Cache memory ≈ hot fraction × distinct items per day × item size. Verify with a hit-ratio-vs-size curve.'],
      o: { cache: { p: '~200 GB hot set' }, calc: { t: '1B distinct posts/day × 20% × 1 KB ≈ 200 GB of cache' } } },
    { tag: 'TRADE-OFF', n: 'Pitfalls', h: 'Common estimation mistakes',
      p: ['Mixing bits and bytes (network links are in bits per second, storage in bytes). Forgetting replication (× 3) and indexes (+30–100%). Designing for the average instead of the peak. Using monthly users where daily users are needed. Spending five minutes on arithmetic precision that changes nothing.', 'Good habits: write every assumption on the board, round to one significant figure, keep powers of ten, and say what each result means for the design. If an answer looks absurd (a petabyte of chat messages per day for a small app), recheck the inputs before continuing.'],
      c: ['warn', 'Precision is not the goal. A result within 2–3× is good enough to choose an architecture.'],
      o: { calc: { t: 'bits vs bytes · avg vs peak · DAU vs MAU · replication · indexes' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: estimation in five lines',
      table: [['Quantity', 'Formula'], ['Average QPS', 'daily users × actions per user ÷ 10⁵'], ['Peak QPS', 'average × 2–3 (or more for events)'], ['Storage', 'writes/day × size × days × replicas'], ['Bandwidth', 'requests/s × response size (× 8 for bits)'], ['Servers', 'peak QPS ÷ per-server capacity, plus headroom'], ['Cache', 'hot fraction × daily distinct items × size']],
      c: ['key', 'State assumptions, round hard, compute rates, storage, bandwidth and machines, then draw conclusions.'],
      show: ['users', 'api', 'db', 'obj', 'cache', 'calc'], o: { calc: { t: 'Practise with the Back-of-envelope simulator and the Estimates questions in Test yourself.' } }, f: [['users', 'api', 'acc2', ''], ['api', 'cache', 'good', ''], ['api', 'db', 'good', ''], ['api', 'obj', 'good', '']] },
  ],
  code: { title: 'PYTHON · A REUSABLE ESTIMATOR', src: `DAY = 86_400   # use 1e5 for mental maths

def estimate(dau, reads_per_user, writes_per_user, write_bytes, read_bytes,
             years=5, replicas=3, peak=2, per_server_qps=1_000, hot=0.2):
    reads, writes = dau * reads_per_user, dau * writes_per_user
    r_qps, w_qps = reads / DAY, writes / DAY
    storage = writes * write_bytes * 365 * years * replicas
    egress = r_qps * peak * read_bytes
    servers = (r_qps + w_qps) * peak / per_server_qps
    cache = reads * hot * read_bytes
    return dict(read_qps=r_qps, write_qps=w_qps, peak_qps=(r_qps + w_qps) * peak,
                storage_TB=storage / 1e12, egress_Gbps=egress * 8 / 1e9,
                servers=servers, cache_GB=cache / 1e9)

# Social feed: 150M daily users, 100 views and 2 posts each
for k, v in estimate(150e6, 100, 2, 1_000, 1_000).items():
    print(f"{k:12} {v:,.1f}")` },
  quiz: [
    ['About how many requests per second is 100 million requests per day?', ['~120', '~1,200', '~12,000', '~120,000'], 1, '100M ÷ 86,400 ≈ 1,157/s.'],
    ['Which belongs in object storage rather than the primary database?', ['User email addresses', 'Uploaded photos and videos', 'Order totals', 'Foreign keys'], 1, 'Large immutable blobs go to object storage (with a CDN); the database stores metadata and references.'],
    ['A 10 Gbps link carries at most about how many bytes per second?', ['10 GB/s', '1.25 GB/s', '80 GB/s', '100 MB/s'], 1, 'Divide bits by 8: 10 Gbit/s ÷ 8 = 1.25 GB/s.'],
  ],
},

'availability-slos': {
  min: 15, ref: 'Google SRE book ch.3–4 · SDI1 ch.1',
  learn: ['Compute availability from uptime, MTBF and MTTR', 'Translate nines into allowed downtime', 'Combine availability of components in series and in parallel', 'Define SLIs, SLOs and SLAs, and how they differ', 'Run a service on an error budget'],
  met: ['Availability', 'Downtime / year', 'Error budget left'],
  nodes: {
    users: { k: 'user', x: 90, y: 260, l: 'Users' },
    lb: { x: 290, y: 260, l: 'Load balancer', i: 'scale', w: 160, p: '99.99%' },
    app: { x: 500, y: 260, l: 'App', i: 'server', w: 140, p: '99.9%' },
    app2: { x: 500, y: 390, l: 'App 2', i: 'server', w: 140, p: '99.9%' },
    db: { k: 'db', x: 720, y: 260, l: 'Database', i: 'db', w: 150, p: '99.95%' },
    pay: { x: 720, y: 110, l: 'Payment API', i: 'dollar', w: 150, p: '99.9% (vendor)', t2: 'extapi' },
    note: { k: 'text', x: 880, y: 430, w: 230, l: 'MATHS', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'What is up?', h: 'What does “available” mean?',
      p: ['**Availability** is the fraction of time (or of requests) for which a service does its job. A service that was unusable for 8.8 hours last year was available 99.9% of the time. But “unusable” needs a definition: is a request that took 30 seconds a success? Is a 500 error on 2% of requests an outage? Availability numbers are only meaningful with a precise definition of good and bad.', 'Two classic formulas. Time-based: **uptime ÷ (uptime + downtime)**. From reliability engineering: **MTBF ÷ (MTBF + MTTR)**, where MTBF is the mean time between failures and MTTR the mean time to repair. The second shows the two levers: fail less often, or recover faster.'],
      c: ['key', 'Availability = MTBF ÷ (MTBF + MTTR). Halving repair time helps as much as halving failure frequency.'],
      show: ['users', 'app', 'note'], o: { note: { t: 'MTBF 30 days, MTTR 1 hour → 720 ÷ 721 ≈ 99.86%' } }, f: [['users', 'app', 'acc2', '']], m: ['99.86%', '12 h', '—'] },
    { tag: 'CONCEPT', n: 'Nines', h: 'Counting nines',
      p: ['Availability is often quoted in **nines**: 99% (two nines) allows 3.65 days of downtime a year; 99.9% allows 8.8 hours; 99.99% allows 53 minutes; 99.999% allows 5.3 minutes. Each extra nine is ten times harder and typically much more expensive, because it requires automation (no human can react within 5 minutes a year), redundancy in every layer, and careful change management.', 'Pick the target from user needs and business cost, not ambition. An internal reporting tool does not need the availability of a payments API.'],
      c: ['tip', 'Each additional nine cuts allowed downtime by 10×. Make sure the business needs it before paying for it.'],
      table: [['Availability', 'Per year', 'Per month', 'Per day'], ['99%', '3.65 days', '7.2 h', '14.4 min'], ['99.9%', '8.77 h', '43.8 min', '1.44 min'], ['99.95%', '4.38 h', '21.9 min', '43 s'], ['99.99%', '52.6 min', '4.4 min', '8.6 s'], ['99.999%', '5.3 min', '26 s', '0.9 s']],
      o: { note: { t: 'downtime = (1 − availability) × period' } } },
    { tag: 'PROBLEM', n: 'Serial', h: 'Dependencies in series multiply',
      p: ['A request passes through a load balancer (99.99%), an app server (99.9%) and a database (99.95%), and checkout also needs a payment provider (99.9%). If any one is down, the request fails. For components in **series**, availability multiplies: 0.9999 × 0.999 × 0.9995 × 0.999 ≈ **99.74%**, worse than any single component.', 'This is why adding dependencies to a critical path silently lowers availability, and why a service cannot promise more availability than its hard dependencies provide (unless it can work without them).'],
      c: ['warn', 'Serial dependencies multiply: five components at 99.9% each give about 99.5% overall.'],
      add: ['lb', 'db', 'pay'], o: { note: { t: '0.9999 × 0.999 × 0.9995 × 0.999 ≈ 0.9974 → 23 h downtime/yr' } }, f: [['users', 'lb', 'acc2', ''], ['lb', 'app', 'acc2', ''], ['app', 'db', 'good', ''], ['app', 'pay', 'good', '']], m: ['!99.74%', '!23 h', '—'] },
    { tag: 'SOLUTION', n: 'Parallel', h: 'Redundancy in parallel',
      p: ['Two app servers, either of which can serve traffic, fail together only if both are down. If failures are independent, the pair’s unavailability is the product of the individual unavailabilities: (1 − 0.999)² = 10⁻⁶, so availability is **99.9999%** for that tier. Overall: 0.9999 × 0.999999 × 0.9995 × 0.999 ≈ 99.84%.', 'The big caveat is **independence**. Two servers in the same rack share a power supply; two in the same zone share a network; two running the same buggy release fail together. Real redundancy needs independent failure domains (racks, zones, regions) and staggered deployments.'],
      c: ['key', 'Parallel: A = 1 − (1 − a)ⁿ, but only for independent failures. Correlated failures break the maths.'],
      add: ['app2'], o: { app2: { s: 'good' }, app: { s: 'good' }, note: { t: 'app tier: 1 − (0.001)² = 99.9999% · total ≈ 99.84%' } }, f: [['users', 'lb', 'acc2', ''], ['lb', 'app', 'acc2', ''], ['lb', 'app2', 'acc2', ''], ['app', 'db', 'good', ''], ['app2', 'db', 'good', ''], ['app', 'pay', 'good', '']], d: ['+ Second app server in another zone'], m: ['99.84%', '14 h', '—'] },
    { tag: 'THEORY', n: 'SLI, SLO, SLA', h: 'Theory: SLIs, SLOs and SLAs',
      p: ['A **service level indicator (SLI)** is a measured quantity: the proportion of requests that succeed, or that complete in under 300 ms, measured at the load balancer. A **service level objective (SLO)** is a target for an SLI over a window: “99.9% of checkout requests succeed and complete within 300 ms, over 28 days”. A **service level agreement (SLA)** is a contract with consequences (refunds, credits) if a promise is missed; it is usually looser than the internal SLO so the team has warning before money is at stake.',
        'Good SLIs reflect what users experience (success and latency of their requests), are measured as close to the user as possible, and are expressed as a ratio of good events to total events. CPU usage is not an SLI; it may be a useful signal, but users do not feel it directly.'],
      c: ['key', 'SLI = what you measure. SLO = the target you hold yourself to. SLA = the promise you pay for breaking.'],
      table: [['Term', 'Example', 'Audience'], ['SLI', '% of requests OK in < 300 ms', 'Engineers'], ['SLO', '99.9% over 28 days', 'Team and stakeholders'], ['SLA', '99.5% monthly or service credits', 'Customers, lawyers']],
      o: { note: { t: 'SLI: good ÷ total · SLO: ≥ 99.9% / 28 days · SLA: ≥ 99.5% or credits' } } },
    { tag: 'CONCEPT', n: 'Error budgets', h: 'Error budgets turn reliability into a resource',
      p: ['An SLO of 99.9% implies an **error budget** of 0.1%: about 43 minutes of full outage per 30 days, or 1 failed request in 1,000. While budget remains, the team ships features and takes reasonable risks. When the budget is spent, the agreed policy kicks in: freeze risky launches, prioritise reliability work, until the window recovers.', 'Error budgets end the false choice between speed and stability. Product and operations share one number, and 100% reliability is explicitly not the goal: users cannot tell 99.99% from 100% when their own Wi-Fi is 99% reliable, and chasing it costs velocity.'],
      c: ['tip', 'Spend the error budget on shipping. When it runs out, spend effort on reliability instead.'],
      o: { note: { t: '99.9% → budget 0.1% → 43 min / 30 days. Spent 30 min on one incident → 13 min left' } }, m: ['99.93%', '—', '30%'] },
    { tag: 'THEORY', n: 'Burn rate', h: 'Theory: alerting on burn rate',
      p: ['Alerting on every error wakes people up for noise; alerting on availability over 30 days reacts far too late. **Burn-rate alerts** compare how fast the budget is being consumed with the rate that would exactly exhaust it in the window. A burn rate of 1 uses the budget exactly over 30 days; a burn rate of 14.4 would use 2% of a 30-day budget in one hour.',
        'A common scheme pages a human when a short window and a longer window both show a high burn rate (fast, severe problems), and opens a ticket for slow burns. This keeps alerts tied to user impact and to the SLO the team agreed.'],
      c: ['key', 'Alert on how fast you are spending the error budget, not on raw error counts or CPU.'],
      table: [['Burn rate', 'Budget used', 'Action'], ['14.4 over 1 h (and 5 min)', '2% in an hour', 'Page now'], ['6 over 6 h', '5% in 6 hours', 'Page'], ['1 over 3 days', '10% in 3 days', 'Ticket']],
      o: { note: { t: 'burn rate = observed error rate ÷ (1 − SLO)' } } },
    { tag: 'TRADE-OFF', n: 'Cost of nines', h: 'The price of each extra nine',
      p: ['Going from 99.9% to 99.99% usually means: no single points of failure anywhere (including load balancers, DNS and configuration systems), automated failover measured in seconds, multi-zone or multi-region data replication, deployment practices that limit blast radius (canaries, feature flags), and on-call staff with practised runbooks. It also constrains design choices, for example favouring asynchronous processing so that a slow dependency does not break the request path.', 'Spend availability where users feel it: login and checkout deserve more nines than a recommendations widget, which can simply be hidden when its service is down.'],
      c: ['tip', 'Different features can have different SLOs. Degrade non-critical features instead of failing whole pages.'],
      o: { pay: { p: 'optional: queue + retry' }, note: { t: 'Payment outage → accept order, charge later (async) instead of failing checkout' } }, f: [['users', 'lb', 'acc2', ''], ['lb', 'app', 'acc2', ''], ['lb', 'app2', 'acc2', ''], ['app', 'db', 'good', ''], ['app2', 'db', 'good', ''], ['app', 'pay', 'dim', 'async']], m: ['+99.94%', '+5 h', '60%'] },
    { tag: 'CASE', n: 'Write an SLO', h: 'Case: an SLO for checkout',
      p: ['SLI: the proportion of `POST /checkout` requests, measured at the load balancer, that return a non-5xx status within 800 ms. SLO: 99.9% over a rolling 28 days. Error budget: 0.1% of checkout requests (about 2,000 of 2 million per window). Alerts: page on a burn rate of 14.4 over 1 hour confirmed by 5 minutes; ticket on a burn rate of 1 over 3 days. Policy: if the budget is exhausted, only reliability fixes and urgent security changes ship to checkout until it recovers.', 'The SLA offered to merchants is 99.5% monthly, giving the team a wide margin before contractual penalties apply.'],
      c: ['key', 'An SLO document names the SLI precisely, the target and window, the alerting, and the policy when the budget runs out.'],
      o: { note: { t: 'SLI: non-5xx in < 800 ms at LB · SLO 99.9% / 28 d · SLA 99.5% / month' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: availability in numbers',
      table: [['Idea', 'Formula / rule'], ['Availability', 'MTBF ÷ (MTBF + MTTR)'], ['Series', 'A = a₁ × a₂ × … (gets worse)'], ['Parallel', 'A = 1 − (1 − a)ⁿ, if independent'], ['Downtime', '(1 − A) × period'], ['Error budget', '1 − SLO'], ['Burn rate', 'error rate ÷ (1 − SLO)']],
      c: ['key', 'Measure user-visible SLIs, set SLOs from user needs, spend the error budget deliberately, and remove serial single points of failure.'],
      o: { note: { t: 'Next: the system design interview framework.' } } },
  ],
  code: { title: 'PYTHON · AVAILABILITY MATHS', src: `from math import prod

def series(*a):   return prod(a)
def parallel(a, n): return 1 - (1 - a) ** n
def downtime(avail, hours=24 * 365): return (1 - avail) * hours

lb, app, db, pay = 0.9999, 0.999, 0.9995, 0.999
one_app = series(lb, app, db, pay)
two_apps = series(lb, parallel(app, 2), db, pay)
print(f"one app server : {one_app:.4%}  ({downtime(one_app):.1f} h/year down)")
print(f"two app servers: {two_apps:.4%}  ({downtime(two_apps):.1f} h/year down)")

# MTBF / MTTR
mtbf_h, mttr_h = 30 * 24, 1
print(f"MTBF/MTTR availability: {mtbf_h / (mtbf_h + mttr_h):.4%}")

# Error budget and burn rate for a 99.9% SLO over 30 days
slo = 0.999
budget_minutes = (1 - slo) * 30 * 24 * 60
print(f"error budget: {budget_minutes:.0f} minutes / 30 days")
observed_error_rate = 0.0144
print("burn rate:", observed_error_rate / (1 - slo))   # 14.4 -> page someone` },
  quiz: [
    ['Three components in series each have 99.9% availability. Overall availability is about…', ['99.9%', '99.7%', '99.99%', '97%'], 1, '0.999³ ≈ 0.997.'],
    ['What is the error budget of a 99.95% SLO over 30 days, in minutes of full outage?', ['~2 min', '~22 min', '~43 min', '~216 min'], 1, '0.0005 × 43,200 min ≈ 21.6 min.'],
    ['Which is a good SLI?', ['Average CPU of the database', 'Proportion of requests that succeed within 300 ms, measured at the load balancer', 'Number of deploys per day', 'Lines of code'], 1, 'SLIs measure what users experience, as a ratio of good to total events.'],
  ],
},

'interview-framework': {
  min: 14, ref: 'SDI1 ch.3',
  learn: ['Know what interviewers evaluate in a system design round', 'Scope the problem: functional and non-functional requirements', 'Produce a high-level design, API and data model and get buy-in', 'Choose deep dives that show judgement', 'Wrap up with bottlenecks, failures, monitoring and the next 10×'],
  met: ['Minutes used', 'Requirements', 'Components', 'Signals shown'],
  nodes: {
    s1: { x: 140, y: 110, l: '1. Scope', i: 'search', sub: '5–8 min', w: 160 },
    s2: { x: 360, y: 110, l: '2. Estimate', i: 'chart', sub: '3–5 min', w: 160 },
    s3: { x: 580, y: 110, l: '3. High-level', i: 'graph', sub: '10–15 min', w: 160 },
    s4: { x: 800, y: 110, l: '4. Deep dive', i: 'tool', sub: '10–15 min', w: 160 },
    s5: { x: 800, y: 260, l: '5. Wrap up', i: 'flag', sub: '3–5 min', w: 160 },
    reqs: { k: 'chips', x: 250, y: 300, w: 360, l: 'REQUIREMENTS', c: ['shorten URL', 'redirect', 'custom alias?', 'expiry?', '100M URLs/day', 'p99 < 100 ms', 'high availability'] },
    board: { k: 'text', x: 560, y: 420, w: 420, l: 'WHITEBOARD', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'The round', h: 'What a system design interview tests',
      p: ['A system design interview is 45–60 minutes in which you design something deliberately vague (“design a URL shortener”, “design a chat app”). There is no single correct answer. The interviewer is watching how you work: whether you clarify before building, reason with numbers, communicate trade-offs, collaborate when challenged, and know enough about the building blocks to go deep where it matters.', 'Red flags are as informative as strengths: designing for scale nobody asked for, jumping into one component for 30 minutes, refusing to commit to a choice, or never mentioning failure.'],
      c: ['key', 'You are being evaluated on reasoning, trade-offs and communication, not on reproducing a famous architecture.'],
      show: ['s1', 's2', 's3', 's4', 's5', 'board'], o: { board: { t: 'Signals: clarifies scope · uses numbers · clear diagram · justified trade-offs · handles failure · collaborates' } }, f: [['s1', 's2', 'dim', ''], ['s2', 's3', 'dim', ''], ['s3', 's4', 'dim', ''], ['s4', 's5', 'dim', '']], m: ['0', '0', '0', '0'] },
    { tag: 'CONCEPT', n: 'Scope', h: 'Step 1: understand the problem and agree the scope',
      p: ['Ask questions until you can write down the **functional requirements** (what the system does: create short links, redirect, maybe custom aliases and expiry) and the **non-functional requirements** (scale, latency, availability, consistency, durability, security, cost). Ask about users and access patterns: how many, where, read-heavy or write-heavy, mobile or web, what matters most.', 'Then say explicitly what is **out of scope** (analytics dashboards, user accounts) so you can focus. Write the list where the interviewer can see it. Five minutes here prevents twenty wasted minutes later.'],
      c: ['tip', 'Write requirements down and confirm them: “So we need X, Y and Z, at about N requests per second, and we can skip W. Sound right?”'],
      add: ['reqs'], o: { s1: { s: 'acc' }, reqs: { hl: [0, 1, 4, 5, 6], dim: [2, 3] }, board: { t: 'In scope: shorten, redirect, 100M new URLs/day, p99 < 100 ms. Out: accounts, analytics UI.' } }, f: [], m: ['6', '+7', '0', '1'] },
    { tag: 'CONCEPT', n: 'Estimate', h: 'Step 2: estimate the scale',
      p: ['Turn the requirements into numbers (previous lesson): 100M new URLs per day ≈ 1,200 writes/s; with 10 reads per write ≈ 12,000 reads/s, peak ~25,000/s. Storage: 100M × 365 × 10 years × ~500 bytes ≈ 180 TB. These numbers immediately tell you that reads need caching, that the ID space must hold hundreds of billions of values, and that storage needs to be partitioned.', 'Keep this short. Some interviewers skip it; follow their lead, but always know your read:write ratio and rough QPS.'],
      c: ['key', 'Only compute numbers that change decisions, and say the decision out loud.'],
      o: { s1: { s: 'good' }, s2: { s: 'acc' }, board: { t: 'writes ≈ 1.2k/s · reads ≈ 12k/s (peak 25k) · 365B URLs in 10 y → 7 base62 chars · ~180 TB' } }, f: [['s1', 's2', 'good', '']], m: ['10', '7', '0', '2'] },
    { tag: 'CONCEPT', n: 'High level', h: 'Step 3: high-level design, API and data model',
      p: ['Draw the simplest design that meets the requirements: clients → load balancer → stateless API servers → cache → database, plus an ID generator. Define the **API** (`POST /urls {longUrl} → {code}`, `GET /{code} → 302 Location`) and the **data model** (code → long URL, created_at, expiry). Walk through each main use case on the diagram so the interviewer sees it works end to end.', 'Ask for **buy-in** before going deeper: “This is the overall shape; which part would you like me to go into?” Interviewers often have an area they want to probe.'],
      c: ['tip', 'Draw boxes for real components and label every arrow with what flows along it. Use the Design Board to practise.'],
      o: { s2: { s: 'good' }, s3: { s: 'acc' }, board: { t: 'client → LB → API ×N → cache → KV store · ID generator · POST /urls, GET /{code} (302)' } }, f: [['s1', 's2', 'good', ''], ['s2', 's3', 'good', '']], m: ['22', '7', '+6', '4'] },
    { tag: 'CONCEPT', n: 'Deep dive', h: 'Step 4: deep dive where it matters',
      p: ['Pick two or three components where the interesting trade-offs live and go deep: how IDs are generated (hash vs counter vs pre-allocated ranges, collisions, predictability), how the cache behaves (hit ratio, eviction, hot keys), how the store is partitioned and replicated, what consistency the redirect needs. Compare at least two options for each and choose, with reasons tied to the requirements.', 'This is where depth shows. Saying “use Cassandra” is weak; explaining why a partitioned key-value store fits a pure key lookup workload, and what you give up, is strong.'],
      c: ['key', 'For every choice, name an alternative and say why you rejected it for these requirements.'],
      o: { s3: { s: 'good' }, s4: { s: 'acc' }, board: { t: 'IDs: counter ranges per server → base62 (no collisions) vs hash + retry. Cache: 90% hit at 12k/s.' } }, f: [['s1', 's2', 'good', ''], ['s2', 's3', 'good', ''], ['s3', 's4', 'good', '']], m: ['37', '7', '7', '+6'] },
    { tag: 'CONCEPT', n: 'Wrap up', h: 'Step 5: wrap up like an engineer who will run it',
      p: ['In the last minutes, look critically at your own design: where are the bottlenecks and single points of failure? What happens when the cache cluster restarts, a region goes down, or traffic spikes 10×? How would you monitor it (SLIs, dashboards, alerts)? How would you roll it out? What would you change for the next order of magnitude?', 'A short, honest list of weaknesses and next steps is a strong signal. Pretending the design is perfect is a weak one.'],
      c: ['tip', 'End with: bottlenecks, failure modes, monitoring, and what changes at 10× scale.'],
      o: { s4: { s: 'good' }, s5: { s: 'acc' }, board: { t: 'Risks: hot links → cache + CDN; ID service SPOF → ranges; region loss → replicate KV. Monitor redirect p99 and 5xx.' } }, f: [['s1', 's2', 'good', ''], ['s2', 's3', 'good', ''], ['s3', 's4', 'good', ''], ['s4', 's5', 'good', '']], m: ['45', '7', '7', '+8'] },
    { tag: 'THEORY', n: 'Time budget', h: 'Theory: a time budget for 45 minutes',
      p: ['A rough split keeps you from running out of time with half a design: scope 5–8 minutes, estimates 3–5, high-level design 10–15, deep dives 10–15, wrap-up 3–5. Glance at the clock at each transition. If the interviewer pulls you into a deep dive early, follow them, but make sure a complete end-to-end design exists on the board.',
        'Communication is continuous: think aloud, check in, and treat the interviewer as a teammate. When they challenge a choice, they usually want to see whether you can reason about the trade-off, not that you abandon it immediately.'],
      c: ['key', 'A complete simple design beats half of a sophisticated one.'],
      table: [['Phase', 'Minutes', 'Output'], ['Scope', '5–8', 'Requirements list, out of scope'], ['Estimate', '3–5', 'QPS, storage, ratios'], ['High level', '10–15', 'Diagram, API, data model'], ['Deep dive', '10–15', '2–3 components with trade-offs'], ['Wrap up', '3–5', 'Bottlenecks, failures, monitoring, 10×']],
      o: { board: { t: 'Glance at the clock at every phase change.' } } },
    { tag: 'TRADE-OFF', n: 'Dos and don’ts', h: 'Dos and don’ts',
      p: ['**Do**: clarify before designing; state assumptions; start simple and evolve; use numbers; draw clearly; discuss alternatives and trade-offs; mention failure, security and monitoring; ask for feedback.', '**Don’t**: jump to a memorised architecture; name technologies without reasons; over-engineer for imaginary scale; go silent; argue rather than reason; spend half the interview on one box; claim anything is “infinitely scalable”.'],
      c: ['warn', 'Technology names are not explanations. Say what property you need, then which component provides it.'],
      o: { board: { t: '“We need a store that partitions by key and stays writable when a node fails, so a Dynamo-style KV store fits.”' } } },
    { tag: 'CASE', n: 'Practice loop', h: 'Case: a practice routine',
      p: ['For each design problem in modules 14–18: set a 45-minute timer, write requirements and estimates, build the design on the **Design Board** (or start the matching **Challenge**, which checks requirements as you go), run **Simulate traffic** and **Review**, then compare with the reference design and the lesson. Finally answer the design tasks in **Test yourself** for that lesson and grade yourself against the rubric.', 'Repeat each problem a week later from memory. Recall, not recognition, is what the interview tests.'],
      c: ['tip', 'Practise out loud and under time. Then compare with a reference and note one thing to do differently.'],
      o: { board: { t: 'Timer → requirements → estimates → board → simulate → review → compare → self-grade' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: the framework',
      table: [['Step', 'Key question'], ['1. Scope', 'What exactly are we building, for whom, at what scale?'], ['2. Estimate', 'Which numbers change the design?'], ['3. High level', 'What is the simplest design that works end to end?'], ['4. Deep dive', 'Where are the hard trade-offs, and what did I choose and why?'], ['5. Wrap up', 'What breaks first, how do I know, and what changes at 10×?']],
      c: ['key', 'Clarify, quantify, sketch, deepen, critique. Talk the whole time.'],
      o: { s5: { s: 'good' }, board: { t: 'Next module: scaling a system from one server to millions of users.' } } },
  ],
  code: { title: 'TEXT · A REUSABLE ANSWER TEMPLATE', src: `# 1. Requirements (5-8 min)
#    Functional:   ...
#    Non-functional: scale (DAU, QPS), latency (p99), availability, consistency, durability
#    Out of scope: ...
# 2. Estimates (3-5 min)
#    QPS = DAU x actions / 1e5 ; peak x2-3 ; read:write ; storage ; bandwidth
# 3. High-level design (10-15 min)
#    API:        POST /..., GET /...
#    Data model: entity(key, fields), access patterns
#    Diagram:    client -> LB -> service -> cache -> store ; async: queue -> workers
# 4. Deep dives (10-15 min) - for each: options, choice, why, cost
#    a) ...  b) ...  c) ...
# 5. Wrap up (3-5 min)
#    Bottlenecks / SPOFs, failure scenarios, monitoring (SLIs), rollout, next 10x` },
  quiz: [
    ['What should you do first in a system design interview?', ['Draw the database schema', 'Clarify functional and non-functional requirements and agree the scope', 'Choose Kafka', 'Estimate the cost in dollars'], 1, 'Scope first; everything else depends on it.'],
    ['The interviewer challenges your database choice. Best response?', ['Switch immediately to what they suggest', 'Explain the trade-off you made, consider their point, and decide based on the requirements', 'Insist you are right', 'Ignore it and move on'], 1, 'They are testing reasoning about trade-offs, not obedience.'],
    ['Which is the strongest wrap-up?', ['“The design is complete and scales infinitely.”', '“The ID service and cache warm-up are risks; here is how I would monitor redirect p99 and what I would change at 10×.”', '“We could also use microservices.”', '“I would rewrite it in Rust.”'], 1, 'Honest bottlenecks, monitoring and next steps show ownership.'],
  ],
},
};
