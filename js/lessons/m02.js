// Module 02 · Scaling from Zero to Millions (SDI1 ch.1). Original text; books cited as further reading.
export default {
'single-server': {
  min: 14, ref: 'SDI1 ch.1',
  learn: ['Describe the single-server setup and its request flow', 'Explain why the web tier and data tier should be separated first', 'Choose between relational and non-relational stores for a first version', 'Recognise the first bottlenecks as traffic grows', 'Plan the order of scaling steps from one box to many'],
  met: ['Users', 'Machines', 'Single points of failure', 'Headroom'],
  nodes: {
    users: { k: 'user', x: 90, y: 260, l: 'Users', sub: 'web + mobile' },
    dns: { x: 300, y: 90, l: 'DNS', i: 'globe', sub: 'api.app.example', w: 150, t2: 'dns' },
    box: { x: 420, y: 270, l: 'One server', i: 'server', sub: 'web + app + DB', w: 190, v: 35 },
    web: { x: 420, y: 270, l: 'Web / app server', i: 'server', sub: 'stateless code', w: 190, v: 40 },
    db: { k: 'db', x: 720, y: 270, l: 'Database server', i: 'db', sub: 'PostgreSQL', w: 190, v: 30 },
    note: { k: 'text', x: 800, y: 450, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'One box', h: 'Everything on one server',
      p: ['Every big system started small. A new app runs on a single machine: the web server, the application code and the database all share one VM. Users resolve `api.app.example` through **DNS** to the server’s IP address, send HTTPS requests, and get HTML pages or JSON for the mobile app.', 'This is the right design for day one. It is cheap, simple to deploy and easy to debug. The point of this module is not that one server is wrong, but to know which part breaks first as traffic grows, and what to do about it in which order.'],
      c: ['key', 'Start simple. Scale the part that is actually the bottleneck, when measurements say so.'],
      show: ['users', 'dns', 'box', 'note'], o: { note: { t: 'DNS → one IP → one VM running web server, app and database' } }, f: [['users', 'dns', 'dim', 'lookup'], ['users', 'box', 'acc2', 'HTTPS']], m: ['1k', '1', '!1 (everything)', '65%'] },
    { tag: 'CONCEPT', n: 'Request flow', h: 'How a request flows through the single server',
      p: ['1) The client looks up the domain in DNS (cached most of the time). 2) It opens an HTTPS connection to the IP. 3) The web server (e.g. NGINX) hands the request to the application (a Python, Java or Node process). 4) The app runs queries against the local database. 5) It renders the response and sends it back.', 'Two kinds of traffic arrive: **web** traffic (server-rendered HTML) and **API** traffic from mobile apps (usually JSON over HTTPS). Both hit the same process and the same database.'],
      c: ['tip', 'Even with one server, keep the app stateless and the data in the database. It makes every later step easier.'],
      o: { box: { s: 'acc' }, note: { t: '1 DNS → 2 TLS → 3 web server → 4 app + SQL → 5 response' } } },
    { tag: 'PROBLEM', n: 'Contention', h: 'Problem: the app and the database fight for one machine',
      p: ['As traffic grows, the application and the database compete for the same CPU, memory and disk. A burst of expensive page renders starves the database of CPU; a big query evicts the app’s memory; a backup saturates the disk. Each tier would like different hardware (the database wants memory and fast disks; the app wants CPU), and you cannot scale them independently.', 'Worse, the box is one **single point of failure**: a kernel update, a full disk or a hardware fault takes down everything at once.'],
      c: ['warn', 'One machine = one failure domain and no independent scaling. It is the first thing to change.'],
      o: { box: { s: 'hot', v: 88 }, users: { s: 'bad', sub: 'slow pages' }, note: { t: 'CPU 88%: page renders and queries compete; one reboot = full outage' } }, m: ['20k', '1', '!1', '!12%'] },
    { tag: 'SOLUTION', n: 'Split tiers', h: 'Separate the web tier from the data tier',
      p: ['Move the database to its own server. Now the web/app tier and the data tier can be sized, tuned and scaled independently: more CPU for the app, more memory and faster disks for the database. The app connects to the database over the private network, which adds well under a millisecond per query inside one data centre.', 'This also clarifies responsibilities: the app tier holds code and no data, so it can be replaced or multiplied freely; the data tier holds the state and gets the careful treatment (backups, replication, upgrades).'],
      c: ['key', 'Stateless compute in one tier, state in another. Most scaling patterns depend on this split.'],
      hide: ['box'], add: ['web', 'db'], o: { users: { s: '', sub: 'web + mobile' }, web: { s: 'good' }, db: { s: 'good' }, note: { t: 'App tier: CPU-heavy, stateless · Data tier: memory + disk, stateful' } }, f: [['users', 'web', 'acc2', 'HTTPS'], ['web', 'db', 'good', 'SQL (private network)']], d: ['+ Dedicated database server', '~ App server no longer stores data'], m: ['20k', '2', '!2', '40%'] },
    { tag: 'THEORY', n: 'Which database?', h: 'Theory: relational or non-relational for version one?',
      p: ['**Relational databases** (PostgreSQL, MySQL) store data in tables with a schema, support joins and multi-row transactions, and have decades of tooling. They are the default for most applications because most data has relations (users, orders, items) and correctness matters.',
        '**Non-relational** stores (key-value, document, wide-column, graph) trade some of that for specific strengths: very low latency for key lookups, flexible schemas, very large scale through built-in partitioning, or graph traversal. They make sense when the data is naturally unstructured or the access pattern is simple and huge (store and fetch by key, billions of rows, massive write rates).',
        'Choosing non-relational on day one “for scale” usually costs flexibility you need while the product is still changing. Module 04 compares the models in depth.'],
      c: ['tip', 'Default to a relational database unless the access pattern or scale clearly needs something else.'],
      table: [['Need', 'Good fit'], ['Joins, transactions, evolving queries', 'Relational'], ['Super-low-latency key lookups', 'Key-value'], ['Self-contained JSON documents', 'Document store'], ['Huge write volume, simple queries', 'Wide-column'], ['Highly connected data', 'Graph']],
      o: { note: { t: 'Default: relational. Switch when the access pattern demands it.' } } },
    { tag: 'PROBLEM', n: 'Next bottleneck', h: 'Problem: the app tier is still one server',
      p: ['Traffic keeps growing. The single app server reaches high CPU at peak; latency climbs (remember the queueing knee). If it crashes, users get connection errors until someone restarts it. Users also connect to it directly by IP, so you cannot add a second app server without changing DNS and waiting for caches to expire.', 'Meanwhile the database is fine at 30% load. Measure before you act: here the app tier is the bottleneck, not the database.'],
      c: ['warn', 'Measure which tier is saturated. Scaling the wrong tier costs money and changes nothing.'],
      o: { web: { s: 'hot', v: 92 }, db: { v: 30 }, users: { s: 'bad', sub: 'p99 2 s at peak' }, note: { t: 'App CPU 92% at peak, DB 30%: scale the app tier next' } }, m: ['80k', '2', '!2', '!8%'] },
    { tag: 'SOLUTION', n: 'The path', h: 'The path from one server to millions',
      p: ['The rest of this module follows the classic sequence, each step removing the current bottleneck or single point of failure: put a **load balancer** in front of several app servers; make the app tier **stateless** so any server can handle any request; add **replicas** to the database for reads and failover; add a **cache** for hot reads and a **CDN** for static files; move slow work to **queues and workers**; add **monitoring and automation**; spread across **data centres**; and finally **shard** the database when writes outgrow one machine.', 'You will not need all of these on day one, and the order depends on your measurements. But knowing the sequence lets you prepare cheaply: stateless code, data in the database, static files on object storage from the start.'],
      c: ['key', 'LB → stateless app servers → DB replicas → cache + CDN → queues → multi-DC → sharding. Each step removes a measured bottleneck.'],
      o: { web: { s: '', v: 40 }, users: { s: '', sub: '' }, note: { t: 'LB · stateless tier · replicas · cache · CDN · queue · multi-DC · sharding' } }, m: ['80k', '2', '2', '40%'] },
    { tag: 'TRADE-OFF', n: 'Cost of growth', h: 'What each step costs',
      p: ['Every step adds machines, network hops and failure modes. A load balancer is a new component to operate; replicas introduce replication lag; caches introduce staleness and invalidation bugs; queues introduce eventual completion and retries; multiple data centres introduce data synchronisation; sharding makes some queries and transactions much harder.', 'That is why premature scaling is a real cost, not just wasted money: it slows the team down. Grow the architecture with the load, one justified step at a time.'],
      c: ['warn', 'Every scaling step buys capacity with complexity. Do not buy capacity you do not need yet.'],
      o: { note: { t: 'Capacity ↑ · Complexity ↑ · Failure modes ↑ · Team speed ↓ (if premature)' } } },
    { tag: 'CASE', n: 'Prepare cheaply', h: 'Case: cheap choices on day one that pay off later',
      p: ['Keep sessions out of server memory (signed cookies or a shared store) so app servers are interchangeable. Store uploads in object storage, not on the server’s disk. Use a managed database with automated backups. Put configuration in environment variables, not in files on the box. Make deployments scripted and repeatable (a container image or similar). Add basic metrics and logs from the start.', 'None of these costs much on day one, and each one removes a painful migration later.'],
      c: ['tip', 'Stateless app, managed database, object storage for files, scripted deploys, metrics. Cheap now, priceless later.'],
      o: { web: { s: 'good', sub: 'stateless, containerised' }, db: { s: 'good', sub: 'managed, backed up' }, note: { t: 'No local sessions · no local uploads · config from env · scripted deploys · metrics' } }, m: ['80k', '2', '2', '+60%'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: the first split',
      table: [['Stage', 'Change', 'Why'], ['Day one', 'Everything on one box', 'Simple, cheap, fast to change'], ['First split', 'Database on its own server', 'Independent scaling, less contention'], ['Default store', 'Relational unless proven otherwise', 'Flexibility while the product changes'], ['Next', 'Load balancer + more app servers', 'App tier saturates first, SPOF'], ['Always', 'Measure, then scale the bottleneck', 'Avoid paying for complexity early']],
      c: ['key', 'Split stateless compute from state first, keep the app stateless, and scale whatever the measurements say is the bottleneck.'],
      o: { note: { t: 'Next: vertical vs horizontal scaling.' } } },
  ],
  code: { title: 'YAML · TWO TIERS WITH DOCKER COMPOSE', src: `# docker-compose.yml: app tier and data tier as separate services
services:
  app:
    image: shop/app:1.4.2
    environment:
      DATABASE_URL: postgres://app:secret@db:5432/shop   # config from env, not files
      SESSION_STORE: redis://cache:6379/0                 # no sessions in app memory
      UPLOAD_BUCKET: s3://shop-uploads                    # no uploads on local disk
    ports: ["8080:8080"]
    deploy: { replicas: 1 }      # stateless: can become 2, 10, 100
  db:
    image: postgres:16
    volumes: ["pgdata:/var/lib/postgresql/data"]          # state lives here only
  cache:
    image: redis:7
volumes:
  pgdata: {}` },
  quiz: [
    ['What is usually the first architectural split as a single-server app grows?', ['Sharding the database', 'Moving the database to its own server, separate from the web/app tier', 'Adding a CDN', 'Rewriting in another language'], 1, 'Separating compute from state enables independent scaling and tuning.'],
    ['Why default to a relational database for a new product?', ['It is always faster', 'Joins, transactions and flexible queries suit evolving, related data', 'NoSQL cannot store JSON', 'It never needs scaling'], 1, 'Choose non-relational when access patterns clearly require it.'],
    ['App CPU is 92% and database CPU 30% at peak. What do you scale?', ['The database', 'The app tier', 'DNS', 'Nothing'], 1, 'Scale the measured bottleneck.'],
  ],
},

'vertical-horizontal': {
  min: 14, ref: 'SDI1 ch.1 · DDIA ch.1',
  learn: ['Compare scaling up and scaling out on cost, limits and failure', 'Know the hard ceilings of a single machine', 'Explain why horizontal scaling needs statelessness or partitioning', 'Use Amdahl’s law and the Universal Scalability Law to reason about speed-up', 'Pick a sensible mix of both'],
  met: ['Capacity', 'Cost / month', 'Failure blast radius', 'Ceiling'],
  nodes: {
    users: { k: 'user', x: 90, y: 260, l: 'Users' },
    big: { x: 400, y: 260, l: 'Big server', i: 'server', sub: '16 vCPU, 64 GB', w: 190, h: 70, v: 85 },
    s1: { x: 400, y: 110, l: 'Server 1', i: 'server', sub: '4 vCPU', w: 150, v: 55 },
    s2: { x: 400, y: 220, l: 'Server 2', i: 'server', sub: '4 vCPU', w: 150, v: 55 },
    s3: { x: 400, y: 330, l: 'Server 3', i: 'server', sub: '4 vCPU', w: 150, v: 55 },
    s4: { x: 400, y: 440, l: 'Server 4', i: 'server', sub: '4 vCPU', w: 150, v: 55 },
    lb: { x: 230, y: 260, l: 'LB', i: 'scale', w: 90 },
    plot: { k: 'plot', x: 780, y: 200, w: 300, h: 200, l: 'THROUGHPUT VS NODES', pts: [[10, 12], [25, 30], [40, 46], [55, 60], [70, 70], [85, 76], [95, 78]] },
    note: { k: 'text', x: 780, y: 440, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Two directions', h: 'Two ways to add capacity',
      p: ['When a server runs out of capacity you can make it bigger (**vertical scaling**, scaling up: more CPU, memory, faster disks) or add more servers and split the work (**horizontal scaling**, scaling out). Both are legitimate; the skill is knowing when each is right.', 'In the cloud, scaling up is often a restart onto a larger instance type. Scaling out needs a way to distribute requests (a load balancer) and an application that can run as many copies.'],
      c: ['key', 'Scale up: bigger machine. Scale out: more machines plus a way to divide the work.'],
      show: ['users', 'big', 'note'], o: { note: { t: 'Up: 4 → 16 vCPU on one box. Out: 1 → 4 boxes of 4 vCPU.' } }, f: [['users', 'big', 'acc2', '']], m: ['4k/s', '$600', '!100%', '!one box'] },
    { tag: 'CONCEPT', n: 'Scale up', h: 'Scaling up: simple and surprisingly far',
      p: ['A modern server can have well over a hundred CPU cores, terabytes of memory and many fast NVMe drives. A single well-tuned PostgreSQL or MySQL instance on such hardware can handle tens of thousands of transactions per second. Scaling up needs no code change: no distribution, no network partitions between your own components, no data movement.', 'For stateful components such as databases, scaling up is often the first and best move, because scaling them out (sharding) is much harder than scaling out a stateless web tier.'],
      c: ['tip', 'For databases, scale up first. It is the cheapest complexity-wise.'],
      o: { big: { s: 'good', sub: '64 vCPU, 512 GB', v: 40 }, note: { t: 'One big box: no code changes, no distributed-systems problems' } }, m: ['16k/s', '$2,400', '!100%', 'high'] },
    { tag: 'PROBLEM', n: 'Limits', h: 'The limits of scaling up',
      p: ['Three limits always arrive. **Ceiling**: there is a largest machine you can buy or rent, and your growth may exceed it. **Cost**: price grows faster than capacity near the top end; the biggest instances cost far more per core than mid-sized ones. **Failure domain**: one machine is one failure; when it is down (hardware fault, kernel patch, resize restart) everything is down, and maintenance needs downtime.', 'Also, a bigger machine does not cut network latency to far-away users, and a single box can only be in one data centre.'],
      c: ['warn', 'Scaling up has a hard ceiling, super-linear cost at the top, and keeps a single point of failure.'],
      o: { big: { s: 'bad', badge: 'MAX SIZE', v: 95 }, note: { t: 'Largest instance reached · price per core 2–3× · restart = outage' } }, m: ['!16k/s', '!$9,000', '!100%', '!reached'] },
    { tag: 'SOLUTION', n: 'Scale out', h: 'Scaling out: many commodity machines',
      p: ['Run several identical servers behind a **load balancer** that spreads requests across them. Capacity grows by adding servers, roughly linearly if the work divides cleanly; cost grows linearly with commodity instances; and losing one server removes a fraction of capacity rather than the whole service. Servers can be spread across racks and availability zones.', 'This works effortlessly for **stateless** tiers, where any server can handle any request. For **stateful** tiers (databases, caches, queues), scaling out requires replication and partitioning, which later modules cover.'],
      c: ['key', 'Scaling out turns capacity and fault tolerance into “add another machine”, but only once the tier is stateless or partitioned.'],
      hide: ['big'], add: ['lb', 's1', 's2', 's3', 's4'], o: { note: { t: '4 × 4 vCPU behind an LB: lose one → 75% capacity, not 0%' } }, f: [['users', 'lb', 'acc2', ''], ['lb', 's1', 'acc2', ''], ['lb', 's2', 'acc2', ''], ['lb', 's3', 'acc2', ''], ['lb', 's4', 'acc2', '']], d: ['+ Load balancer', '+ 4 commodity servers', '- One giant server'], m: ['16k/s', '+$1,600', '+25%', '+add more'] },
    { tag: 'THEORY', n: 'Amdahl', h: 'Theory: Amdahl’s law limits speed-up',
      p: ['Not all work parallelises. If a fraction **s** of each job is serial (must run on one node, or holds a global lock), the maximum speed-up with **N** nodes is **1 ÷ (s + (1 − s) ÷ N)**. With 5% serial work, 100 nodes give only about 17× speed-up, and infinitely many give at most 20×.',
        'For request-serving systems the “serial part” is any shared resource every request touches: a single database primary, a global counter, a lock. Horizontal scaling of the app tier helps only until that shared resource saturates, which is why the database becomes the bottleneck after the app tier is scaled out.'],
      c: ['warn', 'Speed-up is capped by the serial fraction: 1 ÷ s. Find and remove the shared bottleneck.'],
      table: [['Serial fraction', 'N = 10', 'N = 100', 'N = ∞'], ['1%', '9.2×', '50×', '100×'], ['5%', '6.9×', '17×', '20×'], ['10%', '5.3×', '9.2×', '10×'], ['25%', '3.1×', '3.9×', '4×']],
      add: ['plot'], o: { note: { t: 'speed-up(N) = 1 ÷ (s + (1 − s) ÷ N)' } } },
    { tag: 'THEORY', n: 'USL', h: 'Theory: coordination can make more nodes slower',
      p: ['The **Universal Scalability Law** adds a second penalty to Amdahl: **coherence** cost, the work nodes spend keeping each other in sync (cache coherence, distributed locks, chatty consensus). Contention flattens the throughput curve; coherence makes it bend **down**: past some point, adding nodes reduces throughput.',
        'Practical lesson: design for little coordination between nodes. Shared-nothing, partitioned designs where each node owns independent work scale close to linearly; designs where every node talks to every other node peak early.'],
      c: ['key', 'Contention flattens the scaling curve; coordination between nodes can bend it downward. Share nothing where you can.'],
      o: { plot: { pts: [[10, 12], [25, 30], [40, 46], [55, 58], [70, 62], [85, 58], [95, 50]] }, note: { t: 'X(N) = λN ÷ (1 + σ(N−1) + κN(N−1)) · σ contention, κ coherence' } } },
    { tag: 'TRADE-OFF', n: 'Compare', h: 'Scale up vs scale out, side by side',
      p: ['Neither wins universally. Scaling up is simpler and avoids distributed-systems problems but has a ceiling and a single failure domain. Scaling out is more resilient and cheaper per unit at large scale but needs stateless design or partitioning, a load balancer, and operational maturity.', 'Real architectures mix them: a horizontally scaled stateless tier in front of a vertically scaled (and replicated) database, until the database too must be partitioned.'],
      c: ['tip', 'Scale out stateless tiers early and cheaply; scale up stateful tiers until you must partition them.'],
      table: [['', 'Scale up', 'Scale out'], ['Code changes', 'None', 'Stateless or partitioned design'], ['Ceiling', 'Largest machine', 'Very high'], ['Cost curve', 'Super-linear at top', 'Roughly linear'], ['Failure', 'Whole service', 'Fraction of capacity'], ['Ops complexity', 'Low', 'Higher (LB, many nodes)']],
      hide: ['plot'], o: { note: { t: 'Typical: scaled-out app tier + scaled-up, replicated database' } } },
    { tag: 'CONCEPT', n: 'Right-sizing', h: 'Right-sizing nodes',
      p: ['Scaling out does not mean using tiny machines. Very small nodes waste a larger fraction on per-node overhead (operating system, agents, JVM heap), increase the number of things to manage, and increase coordination. Very large nodes make each failure expensive and leave little room for spreading across zones.', 'A common rule: choose node sizes so that losing one node (or one zone) leaves enough capacity to carry the peak, and so that there are at least three nodes per tier across availability zones.'],
      c: ['tip', 'Size nodes so that N − 1 (or one zone down) still carries the peak.'],
      o: { s4: { s: 'bad', badge: 'DOWN' }, s1: { v: 73 }, s2: { v: 73 }, s3: { v: 73 }, note: { t: '4 nodes at 55% → one fails → 3 nodes at 73%: still under the knee' } }, f: [['users', 'lb', 'acc2', ''], ['lb', 's1', 'acc2', ''], ['lb', 's2', 'acc2', ''], ['lb', 's3', 'acc2', '']], m: ['16k/s', '$1,600', '+25%', 'high'] },
    { tag: 'CASE', n: 'Real mix', h: 'Case: the typical progression',
      p: ['Stage 1: one medium VM. Stage 2: database on a large dedicated VM (scale up), app on two small VMs behind a load balancer (scale out). Stage 3: app tier autoscaled from 4 to 40 instances; database on the largest sensible instance with read replicas. Stage 4: database partitioned (sharded) by customer once write volume exceeds one machine.', 'At each stage the cheapest move was taken: scale up while possible for state, scale out early for stateless compute.'],
      c: ['key', 'Scale out what is easy (stateless) early; scale up what is hard (state) until you must partition it.'],
      o: { s4: { s: '', badge: null }, s1: { v: 55 }, s2: { v: 55 }, s3: { v: 55 }, note: { t: '1 VM → DB scaled up + app scaled out → autoscaled app + replicas → sharded DB' } }, f: [['users', 'lb', 'acc2', ''], ['lb', 's1', 'acc2', ''], ['lb', 's2', 'acc2', ''], ['lb', 's3', 'acc2', ''], ['lb', 's4', 'acc2', '']] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: up or out',
      table: [['Concept', 'Takeaway'], ['Scale up', 'Simple; ceiling, cost and single failure domain'], ['Scale out', 'Resilient, linear cost; needs stateless or partitioned design'], ['Amdahl', 'Serial fraction s caps speed-up at 1/s'], ['USL', 'Coordination can make more nodes slower'], ['Node size', 'N − 1 must carry the peak'], ['Typical mix', 'Scale out stateless, scale up stateful']],
      c: ['key', 'Know the ceiling of up, the prerequisites of out, and the shared bottlenecks that cap both.'],
      o: { note: { t: 'Next: load balancers in depth.' } } },
  ],
  code: { title: 'PYTHON · AMDAHL AND USL', src: `def amdahl(n, serial):
    return 1 / (serial + (1 - serial) / n)

def usl(n, contention, coherence):
    # relative throughput of n nodes vs 1 node
    return n / (1 + contention * (n - 1) + coherence * n * (n - 1))

for n in (1, 4, 16, 64, 256):
    print(f"n={n:4}  amdahl(5%)={amdahl(n, .05):6.1f}x   usl(5%, 0.1%)={usl(n, .05, .001):6.1f}x")

# Peak of the USL curve: n* = sqrt((1 - contention) / coherence)
from math import sqrt
print("USL peak at about", round(sqrt((1 - .05) / .001)), "nodes")` },
  quiz: [
    ['Which is a limit of vertical scaling?', ['It needs a load balancer', 'There is a largest machine, cost rises steeply at the top, and it stays one failure domain', 'It requires sharding', 'It cannot use SSDs'], 1, 'Ceiling, cost and failure domain.'],
    ['With 10% serial work, what is the maximum speed-up from adding nodes?', ['2×', '10×', '100×', 'Unlimited'], 1, 'Amdahl: 1 ÷ 0.1 = 10×.'],
    ['Why is scaling out a stateless web tier easy but scaling out a database hard?', ['Databases are slower', 'Stateless servers are interchangeable; databases must replicate and partition state', 'Web servers are cheaper', 'Databases cannot run on Linux'], 1, 'State is what makes distribution hard.'],
  ],
},

'load-balancing': {
  min: 15, ref: 'SDI1 ch.1 · DDIA ch.1',
  learn: ['Explain what a load balancer does and where it sits', 'Compare layer 4 and layer 7 load balancing', 'Configure health checks, connection draining and TLS termination', 'Remove the load balancer as a single point of failure', 'Know global vs local load balancing'],
  met: ['Servers in rotation', 'Errors', 'p99 latency', 'SPOF'],
  nodes: {
    users: { k: 'user', x: 90, y: 260, l: 'Users' },
    lb: { x: 320, y: 260, l: 'Load balancer', i: 'scale', sub: 'public IP, TLS', w: 180 },
    lb2: { x: 320, y: 400, l: 'Standby LB', i: 'scale', sub: 'shares a virtual IP', w: 180 },
    a: { x: 620, y: 120, l: 'App A', i: 'server', sub: 'private IP', w: 150 },
    b: { x: 620, y: 260, l: 'App B', i: 'server', sub: 'private IP', w: 150 },
    c: { x: 620, y: 400, l: 'App C', i: 'server', sub: 'private IP', w: 150 },
    note: { k: 'text', x: 870, y: 260, w: 240, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'One entry point', h: 'A single front door for many servers',
      p: ['Users connect to the **load balancer’s** public address. The load balancer forwards each connection or request to one of the app servers on the private network. The app servers are no longer reachable directly from the internet, which also improves security.', 'Now you can add or remove app servers without users noticing, and a failed server simply stops receiving traffic. The load balancer is the piece that makes horizontal scaling and redundancy of the app tier possible.'],
      c: ['key', 'Clients see one stable address. Behind it, servers come and go.'],
      show: ['users', 'lb', 'a', 'b', 'c', 'note'], o: { note: { t: 'Public: LB only. Private: app servers. Add/remove servers freely.' } }, f: [['users', 'lb', 'acc2', 'HTTPS'], ['lb', 'a', 'acc2', ''], ['lb', 'b', 'acc2', ''], ['lb', 'c', 'acc2', '']], m: ['3', '0%', '120 ms', '!LB'] },
    { tag: 'CONCEPT', n: 'L4 vs L7', h: 'Layer 4 vs layer 7 load balancing',
      p: ['A **layer 4** (transport) load balancer routes TCP or UDP connections using addresses and ports only. It does not look inside the traffic, so it is extremely fast and protocol-agnostic, and each connection sticks to one backend for its lifetime.', 'A **layer 7** (application) load balancer understands HTTP (or gRPC): it terminates the connection, reads the request, and can route by path, host, header or cookie (`/api` to the API fleet, `/images` to the media fleet), retry failed requests, add headers, compress, and balance individual requests over long-lived HTTP/2 connections. It costs more CPU and adds a little latency.'],
      c: ['tip', 'L4: fast, simple, per connection. L7: smart routing per request, retries, TLS termination; slightly more cost.'],
      table: [['', 'Layer 4', 'Layer 7'], ['Sees', 'IP, port', 'HTTP method, path, headers, cookies'], ['Unit balanced', 'Connection', 'Request'], ['Features', 'Speed, any protocol', 'Routing rules, retries, auth, rewrites'], ['Examples', 'AWS NLB, IPVS, Maglev', 'NGINX, Envoy, HAProxy (HTTP mode), AWS ALB']],
      o: { lb: { sub: 'L7: routes by path' }, note: { t: 'L7 rule: /api → API fleet · /static → CDN origin · /ws → WebSocket fleet' } } },
    { tag: 'PROBLEM', n: 'Dead server', h: 'Problem: a server dies and the LB keeps sending to it',
      p: ['App B crashes. Without any health information, the load balancer keeps sending one third of requests to it, and those users see errors or timeouts. Worse, a server can be **half-dead**: the process is up and accepts connections, but every request fails because its database connection pool is broken.', 'The load balancer needs to know, continuously, which backends can actually serve traffic.'],
      c: ['warn', 'Without health checks, a dead backend turns into a steady stream of user-facing errors.'],
      o: { b: { s: 'bad', badge: 'DOWN' }, users: { s: 'bad', sub: '33% errors' }, note: { t: '1 of 3 backends dead → 33% of requests fail' } }, f: [['users', 'lb', 'acc2', ''], ['lb', 'a', 'acc2', ''], ['lb', 'b', 'bad', '502'], ['lb', 'c', 'acc2', '']], m: ['3', '!33%', '!timeouts', '!LB'] },
    { tag: 'SOLUTION', n: 'Health checks', h: 'Health checks remove bad backends automatically',
      p: ['**Active health checks**: the LB calls each backend every few seconds (`GET /healthz`) and takes it out of rotation after, say, 3 consecutive failures; it puts it back after 2 successes. **Passive health checks** (outlier detection): the LB watches real traffic and ejects a backend that returns too many 5xx responses or times out.', 'Make the health endpoint meaningful but cheap: it should fail if the instance cannot serve requests (cannot reach its database, out of disk), but should not call every dependency deeply, or one slow shared dependency can mark *all* servers unhealthy at once and take the whole service down.'],
      c: ['key', 'Health checks should reflect “can this instance serve?”, not “is every dependency perfect?”. Shallow enough to avoid mass ejection.'],
      o: { b: { s: 'dim', badge: 'OUT' }, users: { s: 'good', sub: '0% errors' }, note: { t: 'healthz every 5 s · out after 3 fails · back after 2 passes' } }, f: [['users', 'lb', 'acc2', ''], ['lb', 'a', 'acc2', ''], ['lb', 'c', 'acc2', ''], ['lb', 'b', 'dim', 'health check ✗']], d: ['+ Active health checks', '+ Outlier detection on 5xx'], m: ['+2', '+0%', '140 ms', '!LB'] },
    { tag: 'CONCEPT', n: 'Draining', h: 'Connection draining for safe deploys',
      p: ['To deploy a new version, you take servers out of rotation one at a time. If you kill a server immediately, in-flight requests fail. **Connection draining** (deregistration delay) tells the LB to stop sending *new* requests to the server while letting existing ones finish, for up to a configured time (e.g. 30 s). Only then is the process stopped.', 'The application should also shut down gracefully: on SIGTERM, stop accepting new work, finish in-flight requests, close database connections, then exit. Together these make rolling deploys invisible to users.'],
      c: ['tip', 'Drain, then stop. Graceful shutdown in the app plus draining in the LB gives zero-error deploys.'],
      o: { b: { s: 'hot', badge: 'DRAINING', sub: 'finishing 14 requests' }, note: { t: 'Deploy: drain B (no new requests) → wait for in-flight → stop → start v2 → healthy → next' } }, f: [['users', 'lb', 'acc2', ''], ['lb', 'a', 'acc2', ''], ['lb', 'c', 'acc2', '']] },
    { tag: 'CONCEPT', n: 'TLS termination', h: 'TLS termination and other jobs of an L7 LB',
      p: ['The LB usually **terminates TLS**: it holds the certificates and does the expensive handshakes, then talks to backends over the private network (plain HTTP, or re-encrypted with internal TLS/mTLS where policy requires). Certificates are managed in one place instead of on every server.', 'Other common jobs: HTTP/2 and HTTP/3 to clients while speaking HTTP/1.1 or gRPC to backends, compression, request size limits, basic rate limiting, adding `X-Forwarded-For` so backends know the client’s IP, and WebSocket upgrades. Anything beyond routing and protection usually belongs in an API gateway or the services.'],
      c: ['tip', 'Terminate TLS once at the edge; re-encrypt internally if your security model requires zero-trust.'],
      o: { b: { s: '', badge: null, sub: 'private IP' }, lb: { sub: 'TLS termination, HTTP/2' }, note: { t: 'Client ⇄ LB: TLS 1.3, HTTP/2 · LB ⇄ app: HTTP/1.1 or mTLS' } }, f: [['users', 'lb', 'acc2', 'TLS'], ['lb', 'a', 'acc2', 'HTTP'], ['lb', 'b', 'acc2', 'HTTP'], ['lb', 'c', 'acc2', 'HTTP']] },
    { tag: 'PROBLEM', n: 'LB is a SPOF', h: 'Problem: the load balancer is now the single point of failure',
      p: ['All traffic passes through one load balancer. If it fails, everything is down, however many app servers you have. A load balancer is also a capacity limit: one instance can only handle so many connections and TLS handshakes per second.', 'The front door must be as redundant as the rooms behind it.'],
      c: ['warn', 'Redundant servers behind a single load balancer still have a single point of failure.'],
      o: { lb: { s: 'bad', badge: 'SPOF' }, note: { t: 'LB down → 100% outage, even with 3 healthy app servers' } }, m: ['3', '0%', '140 ms', '!LB'] },
    { tag: 'SOLUTION', n: 'Redundant LBs', h: 'Make the load balancer redundant',
      p: ['Classic approach: an **active-passive pair** sharing a **virtual IP** (VRRP/keepalived). The standby watches the active one with heartbeats and takes over the IP within seconds if it fails. Alternative: **active-active** LBs, with traffic spread across them by DNS (several addresses), by anycast, or by an upstream router using ECMP (equal-cost multi-path).', 'Managed cloud load balancers are already distributed across zones and scale automatically; you configure them, you do not run them. Even then, design for zone failure: backends in several zones and a load balancer with nodes in each.'],
      c: ['key', 'Active-passive with a floating IP, or active-active behind DNS/anycast/ECMP. Managed LBs give you this by default.'],
      add: ['lb2'], o: { lb: { s: 'good', badge: 'ACTIVE' }, lb2: { s: 'good', badge: 'STANDBY' }, note: { t: 'Heartbeat between LBs · VIP moves to the standby in ~1–3 s' } }, f: [['users', 'lb', 'acc2', 'VIP'], ['lb', 'lb2', 'dim', 'heartbeat'], ['lb', 'a', 'acc2', ''], ['lb', 'b', 'acc2', ''], ['lb', 'c', 'acc2', '']], d: ['+ Standby load balancer', '+ Floating virtual IP'], m: ['3', '0%', '120 ms', '+none'] },
    { tag: 'THEORY', n: 'Global LB', h: 'Theory: global vs local load balancing',
      p: ['**Local** load balancers spread traffic across servers within one data centre or region. **Global** load balancing decides which *region* a user goes to, using DNS (geo or latency-based answers), anycast (one IP announced from many sites) or a global HTTP proxy layer at the edge. It considers proximity, region health and capacity.',
        'Large providers stack the layers: anycast or DNS picks a nearby edge; an edge proxy terminates TLS and picks a healthy region; inside the region an L4 tier (e.g. consistent-hashing packet forwarders like Google’s Maglev) spreads connections to L7 proxies, which route requests to services.'],
      c: ['key', 'Global: which region. Local: which server. Big systems layer DNS/anycast → edge proxies → L4 → L7 → service.'],
      table: [['Layer', 'Decides', 'Mechanism'], ['Global', 'Region / edge', 'GeoDNS, anycast, edge proxies'], ['Regional L4', 'Which L7 proxy', 'ECMP, consistent hashing'], ['L7', 'Which service instance', 'Path rules, health, algorithms']],
      o: { note: { t: 'User → nearest edge (anycast) → healthy region → L4 → L7 → instance' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: load balancers',
      table: [['Feature', 'Purpose'], ['Single entry point', 'Hide and swap backends freely'], ['L4 vs L7', 'Speed vs request-aware routing'], ['Health checks', 'Remove failed backends automatically'], ['Draining', 'Zero-error deploys'], ['TLS termination', 'Central certificates, cheaper backends'], ['Redundant LBs', 'No single point of failure at the door'], ['Global LB', 'Route users to the right region']],
      c: ['key', 'A load balancer enables scale-out and redundancy, but only if it is itself redundant and health-aware.'],
      o: { note: { t: 'Next: which backend does the LB pick? Algorithms.' } } },
  ],
  code: { title: 'NGINX · L7 LOAD BALANCER WITH HEALTH CHECKS', src: `upstream app {
    least_conn;                                   # algorithm (next lesson)
    server 10.0.1.11:8080 max_fails=3 fail_timeout=10s;
    server 10.0.1.12:8080 max_fails=3 fail_timeout=10s;
    server 10.0.1.13:8080 max_fails=3 fail_timeout=10s;
    keepalive 64;                                 # reuse upstream connections
}
server {
    listen 443 ssl http2;
    ssl_certificate     /etc/ssl/app.pem;         # TLS terminated here
    ssl_certificate_key /etc/ssl/app.key;
    location /api/ {
        proxy_pass http://app;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_next_upstream error timeout http_502;   # retry another backend
        proxy_connect_timeout 2s;  proxy_read_timeout 10s;
    }
    location /healthz { return 200; }
}` },
  quiz: [
    ['What can a layer 7 load balancer do that a layer 4 one cannot?', ['Forward TCP connections', 'Route requests by URL path or header', 'Use IP addresses', 'Run on Linux'], 1, 'L7 understands HTTP.'],
    ['Why should a health check not deeply test every shared dependency?', ['It is too slow to write', 'One slow shared dependency could mark every instance unhealthy at once', 'Health checks cannot make network calls', 'It increases TLS cost'], 1, 'Mass ejection turns a partial problem into a full outage.'],
    ['How is a single load balancer usually made redundant?', ['Bigger hardware', 'An active-passive pair with a floating virtual IP, or active-active behind DNS/anycast/ECMP', 'More app servers', 'Longer timeouts'], 1, 'The front door needs redundancy too.'],
  ],
},

'lb-algorithms': {
  min: 15, ref: 'SDI1 ch.1 · The Power of Two Choices (Mitzenmacher)',
  learn: ['Compare round robin, weighted, random, least connections and least time', 'Explain why power of two choices works so well', 'Use hashing for affinity and know its costs', 'Handle slow starts and heterogeneous servers', 'Pick an algorithm for a workload'],
  met: ['Algorithm', 'Max queue', 'p99', 'Imbalance'],
  nodes: {
    lb: { x: 200, y: 260, l: 'Load balancer', i: 'scale', w: 170 },
    a: { x: 560, y: 110, l: 'Server A', i: 'server', sub: 'fast (2×)', w: 170, v: 30 },
    b: { x: 560, y: 260, l: 'Server B', i: 'server', sub: 'normal', w: 170, v: 60 },
    c: { x: 560, y: 410, l: 'Server C', i: 'server', sub: 'slow (½×)', w: 170, v: 95 },
    note: { k: 'text', x: 860, y: 260, w: 250, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'The choice', h: 'Every request: which server?',
      p: ['A load balancer makes one decision per connection or request: which healthy backend gets it? The answer matters most when servers differ (mixed instance types, a noisy neighbour, a server warming its cache) or when requests differ (a cheap health check vs a heavy report).', 'Good algorithms keep every server’s queue short. Bad ones let one server build a long queue while others idle, which shows up directly in the p99. Try each algorithm in the **Load balancer** simulator as you read.'],
      c: ['key', 'The goal is short queues everywhere, not equal request counts.'],
      show: ['lb', 'a', 'b', 'c', 'note'], o: { note: { t: 'A is 2× faster than B; C is half as fast.' } }, f: [['lb', 'a', 'acc2', ''], ['lb', 'b', 'acc2', ''], ['lb', 'c', 'acc2', '']], m: ['—', '—', '—', '—'] },
    { tag: 'CONCEPT', n: 'Round robin', h: 'Round robin: simple and blind',
      p: ['Send request 1 to A, 2 to B, 3 to C, 4 to A, and so on. It needs almost no state and is perfectly fair in request counts. That is also its weakness: it ignores how busy and how fast each server is. With mixed hardware, the slow server C gets the same share as fast A, its queue grows, and requests landing there are slow.', 'Round robin works well when servers are identical and requests cost about the same.'],
      c: ['warn', 'Round robin balances request counts, not load. Uneven servers or requests break it.'],
      o: { c: { s: 'bad', v: 99, p: 'queue 60' }, a: { v: 25 }, b: { v: 50 }, note: { t: 'Each gets 33% of requests. C can only handle ~14% → queue explodes.' } }, f: [['lb', 'a', 'acc2', '33%'], ['lb', 'b', 'acc2', '33%'], ['lb', 'c', 'bad', '33%']], m: ['round robin', '!60', '!900 ms', '!high'] },
    { tag: 'CONCEPT', n: 'Weighted', h: 'Weighted round robin: account for capacity',
      p: ['Give each server a **weight** proportional to its capacity (A = 4, B = 2, C = 1) and hand out requests in that proportion. Smooth weighted round robin (as used by NGINX) interleaves the picks so that A’s share is spread out rather than sent in bursts.', 'Weights fix *static* differences such as instance sizes. They do not fix *dynamic* ones: a server slowed by a garbage-collection pause, a hot partition or a noisy neighbour keeps receiving its full weight.'],
      c: ['tip', 'Use weights for known capacity differences; combine with health checks and outlier detection for the rest.'],
      o: { a: { v: 55 }, b: { v: 55 }, c: { s: '', v: 55, p: null }, note: { t: 'Weights 4 : 2 : 1 → 57% : 29% : 14% of requests' } }, f: [['lb', 'a', 'acc2', '57%'], ['lb', 'b', 'acc2', '29%'], ['lb', 'c', 'acc2', '14%']], m: ['weighted RR', '+4', '+90 ms', '+low'] },
    { tag: 'CONCEPT', n: 'Least connections', h: 'Least connections: follow the actual load',
      p: ['Send each new request to the server with the fewest **active** connections (or in-flight requests). A slow or overloaded server holds its connections longer, so it automatically receives fewer new ones. No weights to maintain; it adapts to whatever is happening right now.', 'Variants: **least outstanding requests** for HTTP/2 and gRPC (many requests per connection), and **least time / peak EWMA**, which combine in-flight count with measured latency (used in Envoy, Linkerd, NGINX Plus).'],
      c: ['key', 'Least connections adapts to slow servers automatically. A strong default for uneven work.'],
      o: { c: { v: 60 }, a: { v: 58 }, b: { v: 60 }, note: { t: 'Pick min(active): slow servers hold connections → get fewer new ones' } }, m: ['least conn', '+3', '+80 ms', '+low'] },
    { tag: 'THEORY', n: 'Two choices', h: 'Theory: the power of two random choices',
      p: ['Least connections needs an up-to-date global view of every server’s load, which is hard when there are many load balancer instances. **Power of two choices** (P2C) is a remarkable compromise: pick **two** servers at random and send the request to the less loaded of the two.',
        'With purely random assignment of n requests to n servers, the busiest server gets about log n ÷ log log n requests. With two choices, it drops to about log log n, an exponential improvement, using only two load samples per decision. It also avoids the **herd effect**: when many load balancers with slightly stale data all pick the “least loaded” server, they all pick the same one and overload it; random sampling spreads them out.'],
      c: ['key', 'Two random samples, pick the better one: near-optimal balance, little state, no herding.'],
      table: [['Algorithm', 'State needed', 'Busiest server (n balls into n bins)'], ['Random', 'None', '~log n ÷ log log n'], ['Two choices', '2 load samples', '~log log n'], ['Least loaded (global)', 'All loads, fresh', 'Best, but herds when stale']],
      o: { note: { t: 'P2C: sample 2 at random → send to the lighter one' } } },
    { tag: 'CONCEPT', n: 'Hashing', h: 'Hash-based routing for affinity',
      p: ['Sometimes the *same* client or key should reach the *same* server: sticky sessions, a per-user in-memory cache, or a sharded backend. **IP hash** or **header/cookie hash** computes hash(key) mod N to pick the server. This gives **affinity** without shared state in the load balancer.', 'Costs: load follows the key distribution, so a heavy client creates a hot spot; and changing N remaps almost every key with naive modulo hashing. **Consistent hashing** (Module 07) reduces the remapping to roughly 1/N of keys when a server joins or leaves.'],
      c: ['warn', 'Hashing gives affinity but inherits key skew. Use consistent hashing so server changes move few keys.'],
      o: { a: { v: 40 }, b: { s: 'bad', v: 96, p: 'heavy client' }, c: { v: 20 }, note: { t: 'hash(client IP) mod 3: a big corporate NAT lands entirely on B' } }, f: [['lb', 'a', 'acc2', ''], ['lb', 'b', 'bad', 'hot key'], ['lb', 'c', 'acc2', '']], m: ['ip hash', '!45', '!600 ms', '!high'] },
    { tag: 'PROBLEM', n: 'Cold start', h: 'Problem: a new server is fast at nothing',
      p: ['A freshly started server has cold caches, an un-JIT-compiled runtime and empty connection pools. With least connections, it looks idle, so it receives a flood of requests at once and is overwhelmed exactly when it is slowest. After a deploy this can cascade across the fleet.', 'The fix is **slow start** (warm-up): ramp a new server’s weight from a small value to full over 30–120 seconds, optionally after a warm-up request script.'],
      c: ['tip', 'Ramp traffic to new instances gradually (slow start) and warm caches before they take full load.'],
      o: { b: { s: 'hot', v: 90, sub: 'just started', p: 'cold caches' }, note: { t: 'New instance: weight 5% → 100% over 60 s' } }, m: ['least conn', '!30', '!700 ms', 'med'] },
    { tag: 'TRADE-OFF', n: 'Choosing', h: 'Choosing an algorithm',
      p: ['Identical servers and cheap, uniform requests: round robin is fine. Known capacity differences: weighted round robin. Variable request cost or unpredictable slowdowns: least outstanding requests or P2C with latency awareness (a good default in modern proxies). Need affinity: consistent hashing on a key, with a fallback when the target is unhealthy.', 'Whatever you choose, combine it with health checks, outlier ejection and slow start; algorithm choice matters less than removing broken servers quickly.'],
      c: ['key', 'Default to least-outstanding or P2C; use hashing only when you need affinity; always pair with health checks.'],
      table: [['Workload', 'Algorithm'], ['Uniform servers and requests', 'Round robin'], ['Mixed instance sizes', 'Weighted round robin'], ['Variable costs, slowdowns', 'Least outstanding / P2C (+ latency)'], ['Affinity needed', 'Consistent hashing'], ['Many LB instances', 'P2C (no global state)']],
      o: { b: { s: '', v: 60, sub: 'normal', p: null }, note: { t: 'Algorithm + health checks + outlier ejection + slow start' } }, f: [['lb', 'a', 'acc2', ''], ['lb', 'b', 'acc2', ''], ['lb', 'c', 'acc2', '']], m: ['P2C', '+3', '+75 ms', '+low'] },
    { tag: 'CASE', n: 'gRPC', h: 'Case: long-lived connections break L4 balancing',
      p: ['A team moves to gRPC over HTTP/2 behind an L4 load balancer. Each client opens one long-lived connection and multiplexes thousands of requests on it. The L4 balancer balances *connections*, so a few busy clients pin all their traffic to a few servers, while newly added servers sit idle for hours.', 'Fix: balance *requests*, not connections, using an L7 proxy (Envoy) or client-side load balancing in the gRPC library with a service-discovery list, plus periodic connection recycling (max connection age).'],
      c: ['warn', 'With HTTP/2 and gRPC, balance requests at L7 or in the client. Connection-level balancing pins traffic.'],
      o: { a: { v: 95, s: 'bad', p: '2 big clients' }, b: { v: 10 }, c: { v: 5, sub: 'new, idle' }, note: { t: 'L4 + long-lived HTTP/2: imbalance for hours → L7 or client-side LB' } }, f: [['lb', 'a', 'bad', 'pinned'], ['lb', 'b', 'dim', ''], ['lb', 'c', 'dim', '']], m: ['L4 + gRPC', '!—', '!1.2 s', '!extreme'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: load-balancing algorithms',
      table: [['Algorithm', 'Strength', 'Weakness'], ['Round robin', 'Simple, fair counts', 'Blind to load and speed'], ['Weighted RR', 'Static capacity differences', 'Blind to dynamic slowdowns'], ['Least connections', 'Adapts to load', 'Needs fresh global state'], ['Power of two', 'Near-optimal, stateless, no herding', 'Slight randomness'], ['Hashing', 'Affinity', 'Skew, remapping (use consistent)']],
      c: ['key', 'Balance load, not counts. P2C or least-outstanding by default, hashing for affinity, and always slow start plus health checks.'],
      o: { a: { v: 55, s: '', p: null }, b: { v: 55 }, c: { v: 55, sub: 'slow (½×)' }, note: { t: 'Next: making the app tier stateless.' } }, f: [['lb', 'a', 'acc2', ''], ['lb', 'b', 'acc2', ''], ['lb', 'c', 'acc2', '']] },
  ],
  code: { title: 'PYTHON · RANDOM VS POWER OF TWO CHOICES', src: `import random

def simulate(n_servers, n_requests, choose):
    load = [0] * n_servers
    for _ in range(n_requests):
        load[choose(load)] += 1
    return max(load)

random_pick = lambda load: random.randrange(len(load))
def two_choices(load):
    a, b = random.randrange(len(load)), random.randrange(len(load))
    return a if load[a] <= load[b] else b

n = 10_000
print("busiest server, random:     ", simulate(n, n, random_pick))   # ~7-8
print("busiest server, two choices:", simulate(n, n, two_choices))   # ~3-4

# Smooth weighted round robin (as in nginx)
def swrr(weights):
    cur = [0] * len(weights)
    while True:
        cur = [c + w for c, w in zip(cur, weights)]
        i = max(range(len(cur)), key=cur.__getitem__)
        cur[i] -= sum(weights)
        yield i
g = swrr([4, 2, 1]); print([next(g) for _ in range(7)])   # [0, 1, 0, 2, 0, 1, 0]` },
  quiz: [
    ['Servers differ in speed and requests differ in cost. Which algorithm adapts best without manual tuning?', ['Round robin', 'Least connections / least outstanding requests', 'IP hash', 'Static weights'], 1, 'It follows actual in-flight load.'],
    ['Why does power of two choices avoid the herd effect?', ['It uses more servers', 'Random sampling means load balancers with stale data do not all pick the same “least loaded” server', 'It disables health checks', 'It caches responses'], 1, 'Randomness spreads decisions.'],
    ['What is slow start in load balancing?', ['TCP congestion control', 'Gradually ramping traffic to a newly added server while it warms up', 'A slow algorithm', 'Delaying health checks'], 1, 'Prevents cold servers from being flooded.'],
  ],
},

'stateless-tier': {
  min: 14, ref: 'SDI1 ch.1 · 12-Factor App',
  learn: ['Define stateless vs stateful services', 'Compare sticky sessions, shared session stores and client-side tokens', 'Move uploads, caches and jobs out of app servers', 'Design for disposable instances', 'Know when stateful services are worth it'],
  met: ['Any server can serve?', 'Lost sessions on deploy', 'Scale-out effort'],
  nodes: {
    users: { k: 'user', x: 90, y: 260, l: 'Users' },
    lb: { x: 280, y: 260, l: 'Load balancer', i: 'scale', w: 160 },
    a: { x: 520, y: 140, l: 'App A', i: 'server', sub: 'sessions in memory', w: 180 },
    b: { x: 520, y: 380, l: 'App B', i: 'server', sub: 'sessions in memory', w: 180 },
    store: { x: 800, y: 260, l: 'Session store', i: 'bolt', sub: 'Redis', w: 170, t2: 'cache' },
    s3: { x: 800, y: 110, l: 'Object storage', i: 'folder', sub: 'uploads', w: 170, t2: 'obj' },
    note: { k: 'text', x: 800, y: 440, w: 260, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'State on servers', h: 'Where does a user’s session live?',
      p: ['A user logs in and the app stores their session (user id, cart, CSRF token) in the server process’s memory. That works with one server. With two servers behind a load balancer, the next request may land on App B, which has never heard of this session: the user is suddenly logged out, or their cart is empty.', 'The servers are **stateful**: each holds data that other servers do not have, so they are not interchangeable.'],
      c: ['key', 'A stateful server holds data that only it knows. Stateful servers cannot be freely added, removed or swapped.'],
      show: ['users', 'lb', 'a', 'b', 'note'], o: { a: { s: 'good', p: 'session 42' }, b: { s: 'bad', p: 'who is 42?' }, note: { t: 'Login on A, next request on B → logged out' } }, f: [['users', 'lb', 'acc2', ''], ['lb', 'a', 'good', 'login'], ['lb', 'b', 'bad', 'next request']], m: ['!no', '!all', '!hard'] },
    { tag: 'CONCEPT', n: 'Sticky sessions', h: 'Option 1: sticky sessions',
      p: ['The load balancer pins each user to one server, usually with a cookie it sets (or by hashing the client IP). Every request from that user goes to the same server, so the in-memory session is always there. It is quick to set up and requires no code change.', 'But it undermines horizontal scaling: load is unevenly spread (some servers get the heavy users), adding servers does not help existing users, and when a server dies or is deployed, all of its users lose their sessions.'],
      c: ['warn', 'Sticky sessions hide state; they do not remove it. Deploys and failures still log users out.'],
      o: { a: { p: 'users 1–5000' }, b: { s: '', p: 'users 5001–9000' }, note: { t: 'LB cookie pins each user. Deploy A → 5,000 users logged out.' } }, f: [['users', 'lb', 'acc2', 'cookie: srv=A'], ['lb', 'a', 'good', 'always A']], m: ['no', '!on deploy', 'medium'] },
    { tag: 'SOLUTION', n: 'Shared store', h: 'Option 2: a shared session store',
      p: ['Move sessions out of the app process into a fast shared store such as **Redis** or Memcached (or a database table). Any server reads the session by its id from the cookie. Now the app servers are **stateless**: they can be added, removed, restarted and deployed freely, and the load balancer can use any algorithm.', 'The session store must itself be highly available (replicated) and fast (sub-millisecond reads in the same zone), because every request touches it.'],
      c: ['key', 'Shared store = stateless app servers. The state moves to a component designed to hold state.'],
      add: ['store'], o: { a: { s: 'good', sub: 'stateless', p: null }, b: { s: 'good', sub: 'stateless', p: null }, store: { s: 'good', p: 'session:42' }, note: { t: 'Cookie: sid=42 → any server → GET session:42 from Redis' } }, f: [['users', 'lb', 'acc2', ''], ['lb', 'a', 'acc2', ''], ['lb', 'b', 'acc2', ''], ['a', 'store', 'good', 'get/set'], ['b', 'store', 'good', 'get/set']], d: ['+ Redis session store', '- Sessions in app memory'], m: ['+yes', '+none', '+easy'] },
    { tag: 'CONCEPT', n: 'Tokens', h: 'Option 3: client-side tokens',
      p: ['Instead of storing the session on the server, give the client a **signed token** (a signed cookie, or a JWT) containing the user id, expiry and permissions. Each server verifies the signature with a shared key and trusts the contents. No session store lookup is needed.', 'Trade-offs: tokens can be large (sent on every request), and **revocation** is hard: a stolen token stays valid until it expires. Common practice: short-lived access tokens (5–15 minutes) plus refresh tokens checked against a server-side store, or a small revocation list.'],
      c: ['tip', 'Signed tokens remove the session lookup but make revocation harder. Keep them short-lived.'],
      o: { store: { s: 'dim', p: 'revocations only' }, note: { t: 'Cookie: access=eyJ… (user 42, exp 15 min, signed) → verify locally' } }, f: [['users', 'lb', 'acc2', 'signed token'], ['lb', 'a', 'acc2', ''], ['lb', 'b', 'acc2', '']], m: ['yes', 'none', 'easy'] },
    { tag: 'THEORY', n: 'Comparison', h: 'Theory: comparing the three options',
      p: ['All three are used in production; they put the state in different places. Sticky sessions keep it on the app server (simplest, weakest). A shared store keeps it in a dedicated, replicated service (flexible, one extra hop, easy revocation). Tokens keep it on the client (no lookup, harder revocation, size limits).',
        'Many systems combine them: a signed token carries identity; a shared store keeps larger or sensitive session data and the revocation list; sticky routing may still be used as an optimisation for per-user caches, but never as the only copy of the state.'],
      c: ['key', 'Never let the only copy of important state live in one app server’s memory.'],
      table: [['', 'Sticky', 'Shared store', 'Signed token'], ['State lives in', 'App server memory', 'Redis / DB', 'Client'], ['Survives server loss', 'No', 'Yes', 'Yes'], ['Extra lookup', 'No', 'Yes (~0.5 ms)', 'No'], ['Revocation', 'Easy', 'Easy', 'Hard'], ['LB algorithm', 'Constrained', 'Any', 'Any']],
      o: { note: { t: 'App memory (fragile) · shared store (robust) · client token (lookup-free)' } } },
    { tag: 'PROBLEM', n: 'Other state', h: 'Problem: sessions are not the only hidden state',
      p: ['Uploads written to the server’s local disk disappear when the instance is replaced, and other servers cannot serve them. In-process caches mean each server has a different view and warm-up after every deploy. Cron jobs scheduled on “the first server” run twice when there are two. Websocket connections and in-memory rate-limit counters also tie users to servers.', 'Each of these makes servers different from each other, which breaks the promise that any server can be replaced at any time.'],
      c: ['warn', 'Local disk, in-process caches, local cron and in-memory counters are all hidden state.'],
      o: { a: { s: 'bad', sub: 'uploads on /var/data' }, b: { s: 'bad', sub: 'cron runs here too' }, note: { t: 'Image uploaded to A’s disk → request on B → 404' } }, m: ['!no', 'none', '!hard'] },
    { tag: 'SOLUTION', n: 'Externalise', h: 'Externalise all state',
      p: ['Uploads go straight to **object storage** (often via presigned URLs, so bytes never touch the app servers). Shared caches live in Redis or Memcached; per-process caches are fine only as a disposable optimisation. Scheduled jobs run in a scheduler or a queue with a single consumer per job (or with a distributed lock). Rate-limit counters live in a shared store.', 'Configuration comes from the environment or a config service, not from files edited on one box. Logs stream to a central system instead of local files.'],
      c: ['key', 'Treat app servers as disposable: anything that must survive goes to a service built to keep it.'],
      add: ['s3'], o: { a: { s: 'good', sub: 'stateless' }, b: { s: 'good', sub: 'stateless' }, s3: { s: 'good' }, note: { t: 'Uploads → S3 · caches → Redis · jobs → scheduler/queue · logs → central' } }, f: [['users', 'lb', 'acc2', ''], ['lb', 'a', 'acc2', ''], ['lb', 'b', 'acc2', ''], ['a', 'store', 'good', ''], ['b', 'store', 'good', ''], ['a', 's3', 'good', 'uploads'], ['users', 's3', 'acc2', 'presigned PUT']], m: ['+yes', '+none', '+easy'] },
    { tag: 'CONCEPT', n: 'Disposability', h: 'Disposable instances',
      p: ['A stateless instance starts fast, shuts down gracefully on SIGTERM, and can be killed at any time without data loss. This is what makes **autoscaling**, rolling deploys, spot/preemptible instances and automatic replacement of unhealthy machines practical.', 'Test it: kill a random instance during peak traffic in a staging environment. If users notice anything beyond a few retried requests, some state is still hiding on the servers.'],
      c: ['tip', 'If you cannot kill any app instance at any moment without user impact, the tier is not yet stateless.'],
      o: { b: { s: 'bad', badge: 'KILLED' }, a: { s: 'good' }, note: { t: 'Kill B at peak → LB retries → users unaffected' } }, f: [['users', 'lb', 'acc2', ''], ['lb', 'a', 'acc2', ''], ['a', 'store', 'good', ''], ['a', 's3', 'good', '']] },
    { tag: 'TRADE-OFF', n: 'Stateful is OK', h: 'When stateful services are worth it',
      p: ['Some services are stateful on purpose: databases, caches, stream processors, game servers holding a match, chat servers holding WebSocket connections. Being stateful there buys latency (data in memory next to compute) or is inherent (an open connection).', 'Treat them differently: route consistently (consistent hashing or a directory), replicate or checkpoint their state, drain them carefully, and keep them separate from the stateless tier so the stateless majority stays easy to operate.'],
      c: ['key', 'Make the many things stateless and the few necessary stateful things explicit, replicated and carefully routed.'],
      o: { b: { s: 'good', badge: null }, note: { t: 'Stateless: web/API · Stateful by design: DB, cache, WebSocket, stream processors' } }, f: [['users', 'lb', 'acc2', ''], ['lb', 'a', 'acc2', ''], ['lb', 'b', 'acc2', ''], ['a', 'store', 'good', ''], ['b', 'store', 'good', ''], ['a', 's3', 'good', '']] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: the stateless tier',
      table: [['State', 'Where it should live'], ['Sessions', 'Shared store or signed short-lived tokens'], ['Uploads', 'Object storage (presigned URLs)'], ['Shared cache', 'Redis / Memcached'], ['Scheduled jobs', 'Scheduler or queue, not local cron'], ['Config & logs', 'Environment/config service; central logging'], ['Inherently stateful', 'Separate tier, replicated, consistent routing']],
      c: ['key', 'Stateless app servers are interchangeable and disposable, which is what makes scaling out and safe deploys easy.'],
      o: { note: { t: 'Next: autoscaling and multiple data centres.' } } },
  ],
  code: { title: 'PYTHON · SESSIONS IN REDIS (FASTAPI)', src: `import json, secrets
import redis
from fastapi import FastAPI, Request, Response

app = FastAPI()
r = redis.Redis(host="sessions", port=6379)      # shared store, replicated
TTL = 60 * 60 * 24                                # 1 day

@app.post("/login")
def login(resp: Response):
    sid = secrets.token_urlsafe(32)
    r.setex(f"session:{sid}", TTL, json.dumps({"user_id": 42, "cart": []}))
    resp.set_cookie("sid", sid, httponly=True, secure=True, samesite="lax")
    return {"ok": True}

@app.get("/me")
def me(req: Request):
    raw = r.get(f"session:{req.cookies.get('sid', '')}")   # any server can answer
    return json.loads(raw) if raw else {"error": "not logged in"}` },
  quiz: [
    ['What makes an app server “stateless”?', ['It has no database', 'It keeps no data that another server would need to serve the next request', 'It never restarts', 'It uses UDP'], 1, 'All durable state lives elsewhere.'],
    ['Main drawback of sticky sessions?', ['Too much encryption', 'Uneven load and lost sessions when a server dies or is deployed', 'They need Redis', 'They require JWTs'], 1, 'State still lives in one server’s memory.'],
    ['Main drawback of long-lived signed tokens?', ['They need a database lookup', 'Revocation is hard: a stolen token stays valid until expiry', 'They cannot hold a user id', 'They are unsigned'], 1, 'Use short lifetimes and refresh tokens.'],
  ],
},

'autoscaling-multi-dc': {
  min: 16, ref: 'SDI1 ch.1 · DDIA ch.5',
  learn: ['Configure autoscaling on the right metric with sensible limits', 'Account for warm-up, cool-down and scaling lag', 'Design for zone failure inside a region', 'Route users across data centres with geo-DNS and failover', 'Know the data and operational challenges of multi-DC'],
  met: ['Instances', 'Utilisation', 'Regions', 'Zone-failure impact'],
  nodes: {
    users: { k: 'user', x: 90, y: 260, l: 'Users', sub: 'worldwide' },
    dns: { x: 270, y: 90, l: 'Geo DNS', i: 'globe', sub: 'health-checked', w: 160, t2: 'dns' },
    lbus: { x: 470, y: 180, l: 'LB · us-east', i: 'scale', w: 150 },
    asg: { x: 690, y: 180, l: 'App fleet', i: 'server', sub: 'autoscaled 4–40', w: 170, v: 55 },
    dbus: { k: 'db', x: 900, y: 180, l: 'DB primary', i: 'db', w: 150 },
    lbeu: { x: 470, y: 380, l: 'LB · eu-west', i: 'scale', w: 150 },
    asgeu: { x: 690, y: 380, l: 'App fleet EU', i: 'server', sub: 'autoscaled', w: 170, v: 50 },
    dbeu: { k: 'db', x: 900, y: 380, l: 'DB replica EU', i: 'db', w: 150 },
    note: { k: 'text', x: 270, y: 450, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Daily cycle', h: 'Traffic is not flat',
      p: ['Traffic follows the sun: low at night, peaks in the evening, spikes on launches and sales. A fixed fleet sized for the peak is idle most of the day; a fleet sized for the average falls over at peak. **Autoscaling** adjusts the number of stateless instances to the load automatically.', 'Autoscaling only works for the stateless tier we built in the previous lesson: new instances must be able to serve immediately, and removed ones must be able to vanish without losing data.'],
      c: ['key', 'Autoscaling turns “provision for the peak” into “provision for the current load plus headroom”.'],
      show: ['users', 'lbus', 'asg', 'dbus', 'note'], o: { note: { t: 'Night: 4 instances · evening peak: 28 · flash sale: 40' } }, f: [['users', 'lbus', 'acc2', ''], ['lbus', 'asg', 'acc2', ''], ['asg', 'dbus', 'good', '']], m: ['10 fixed', '!20–95%', '1', '!total'] },
    { tag: 'CONCEPT', n: 'Policies', h: 'Scaling policies and metrics',
      p: ['**Target tracking**: keep a metric near a target (e.g. average CPU at 50%, or requests per instance at 800/s); the autoscaler adds or removes instances to stay there. **Step scaling**: add N instances when a metric crosses thresholds. **Scheduled scaling**: scale up before known peaks (9 am, a TV advert). **Predictive** scaling uses past patterns to scale ahead of time.', 'Choose a metric that tracks load and recovers when you add capacity: requests per instance or CPU usually work; queue depth works for workers. Latency alone is a poor scaling metric because it can rise for reasons more instances will not fix (a slow database).'],
      c: ['tip', 'Scale on a load metric (RPS per instance, CPU, queue depth), keep a target with headroom, and set min/max limits.'],
      o: { asg: { sub: 'target: 800 RPS/instance', v: 55 }, note: { t: 'min 4 · max 40 · target 800 RPS per instance · scale-in cool-down 5 min' } }, m: ['4–40', '+50–65%', '1', '!total'] },
    { tag: 'PROBLEM', n: 'Lag', h: 'Problem: scaling is not instant',
      p: ['Between a spike starting and new capacity serving traffic there is a delay: metrics must be collected and averaged (1–3 minutes), instances must boot (30 s to several minutes), the application must start and warm up, and the load balancer must see them healthy. A sudden 5× spike can overwhelm the existing fleet before help arrives.', 'Scaling in too eagerly causes **flapping**: remove instances, load rises, add them back. Cool-down periods and asymmetric policies (scale out fast, scale in slowly) prevent it.'],
      c: ['warn', 'Autoscaling reacts in minutes. Keep headroom, pre-scale for known events, and shed load for the gap.'],
      o: { asg: { s: 'hot', v: 98, sub: 'booting 12 more…' }, users: { s: 'bad', sub: 'spike 5×' }, note: { t: 'Spike at t=0 · metric alarm t=60 s · instances healthy t=180 s' } }, f: [['users', 'lbus', 'bad', 'spike'], ['lbus', 'asg', 'bad', ''], ['asg', 'dbus', 'good', '']], m: ['8 → 20', '!98%', '1', '!total'] },
    { tag: 'SOLUTION', n: 'Faster scaling', h: 'Make scaling fast and safe',
      p: ['Use pre-baked images or containers so instances start in seconds; keep warm pools of stopped instances; scale on leading indicators (request rate) rather than lagging ones; scale out aggressively and in conservatively; and protect the system during the gap with **load shedding** (reject low-priority requests early) and queues.', 'Remember downstream limits: doubling the app fleet doubles database connections and queries. Autoscaling the stateless tier can simply move the bottleneck to the database, so cap the fleet size accordingly and use connection pooling.'],
      c: ['key', 'Fast boot, scale out quickly, scale in slowly, shed load during the gap, and respect downstream capacity.'],
      o: { asg: { s: 'good', v: 60, sub: 'containers ready in 20 s' }, users: { s: '', sub: 'worldwide' }, note: { t: 'Warm pool + container images → healthy in ~30 s · shed low-priority traffic meanwhile' } }, f: [['users', 'lbus', 'acc2', ''], ['lbus', 'asg', 'acc2', ''], ['asg', 'dbus', 'good', '']], d: ['+ Warm pool, fast images', '+ Load shedding during spikes'], m: ['8 → 20', '+60%', '1', '!total'] },
    { tag: 'CONCEPT', n: 'Zones', h: 'Availability zones: redundancy inside a region',
      p: ['A cloud **region** contains several **availability zones**: separate data centres with independent power, cooling and networking, a few kilometres apart and connected with low-latency links (typically under 2 ms round trip). Spreading instances, load balancer nodes and database replicas across at least two (ideally three) zones protects against the loss of one building.', 'Size for it: with three zones, losing one removes a third of capacity, so each zone needs enough headroom to absorb the others’ load (N + 1 at the zone level). Synchronous database replication across zones is usually affordable because of the short distances.'],
      c: ['key', 'Multi-zone is the baseline for production. Size each zone so the remaining zones carry the peak.'],
      o: { asg: { sub: 'spread over 3 zones' }, dbus: { sub: 'sync standby in zone b' }, note: { t: '3 zones × ~50% headroom each → survive one zone at peak' } }, m: ['20', '60%', '1', '+⅓ capacity'] },
    { tag: 'CONCEPT', n: 'Multi-region', h: 'Multiple regions: geo-routing',
      p: ['A second **region** (data centre on another continent) brings users closer (lower latency), survives a full regional outage, and can satisfy data-residency rules. **Geo DNS** or latency-based routing sends each user to the nearest healthy region; health checks remove a failed region from DNS answers.', 'Inside each region the setup repeats: load balancers, an autoscaled app fleet, caches and a database. The hard part is not the compute; it is the data.'],
      c: ['tip', 'Geo-routing gives latency and disaster tolerance. Compute is easy to duplicate; data is not.'],
      add: ['dns', 'lbeu', 'asgeu', 'dbeu'], o: { note: { t: 'EU users → eu-west (25 ms) instead of us-east (90 ms)' } }, f: [['users', 'dns', 'dim', 'nearest region'], ['users', 'lbus', 'acc2', 'Americas'], ['users', 'lbeu', 'acc2', 'Europe'], ['lbus', 'asg', 'acc2', ''], ['lbeu', 'asgeu', 'acc2', ''], ['asg', 'dbus', 'good', ''], ['asgeu', 'dbeu', 'good', 'reads'], ['dbus', 'dbeu', 'dim', 'async replication']], d: ['+ Second region', '+ Geo DNS with health checks'], m: ['2 × 20', '55%', '+2', '+partial'] },
    { tag: 'PROBLEM', n: 'Data across DCs', h: 'Problem: where do writes go?',
      p: ['Reads can be served from a local replica, but writes must go somewhere. With a single primary in us-east, every EU write crosses the Atlantic (~80 ms) and EU replicas lag behind. Synchronous replication across regions would make every write pay a cross-ocean round trip. Letting both regions accept writes (**multi-leader**) creates conflicts when the same record changes on both sides.', 'There are standard patterns (Module 06 covers them): single primary with remote replicas; partitioning users by home region; multi-leader with conflict resolution; or globally distributed consensus databases that pay the latency on purpose.'],
      c: ['warn', 'Multi-region compute is easy; multi-region writes force a choice between latency, consistency and conflict handling.'],
      o: { dbeu: { s: 'hot', p: 'lag 400 ms' }, asgeu: { sub: 'writes go to us-east' }, note: { t: 'EU write → us-east primary (+80 ms) · EU replica lags → stale reads' } }, f: [['users', 'lbus', 'acc2', ''], ['users', 'lbeu', 'acc2', ''], ['lbus', 'asg', 'acc2', ''], ['lbeu', 'asgeu', 'acc2', ''], ['asg', 'dbus', 'good', ''], ['asgeu', 'dbus', 'bad', 'writes +80 ms'], ['asgeu', 'dbeu', 'good', 'reads'], ['dbus', 'dbeu', 'dim', 'async']], m: ['2 × 20', '55%', '2', 'partial'] },
    { tag: 'THEORY', n: 'Active-active', h: 'Theory: active-passive vs active-active regions',
      p: ['**Active-passive**: one region serves traffic; the other runs a warm (or pilot-light) copy with replicated data and takes over on disaster. Simpler data story, but the passive region is idle cost and failover is a rarely exercised, risky operation. **Active-active**: both regions serve traffic all the time. Better latency and utilisation, and failover is just shifting traffic, but data must be partitioned by region or reconciled across regions.',
        'Two numbers define the disaster plan: **RPO** (recovery point objective: how much recent data you can lose, set by replication lag) and **RTO** (recovery time objective: how long until service is restored, set by detection and failover speed).'],
      c: ['key', 'Choose active-passive or active-active from your RPO, RTO, latency needs and tolerance for data conflicts.'],
      table: [['', 'Active-passive', 'Active-active'], ['Serving', 'One region', 'All regions'], ['Latency for far users', 'High', 'Low'], ['Cost', 'Idle standby', 'Fully used'], ['Data', 'One writer, simple', 'Partition or reconcile'], ['Failover', 'Rare, risky switch', 'Shift traffic (practised daily)']],
      o: { dbeu: { s: '', p: null }, note: { t: 'RPO = data you may lose · RTO = time to recover' } } },
    { tag: 'CASE', n: 'Region outage', h: 'Case: losing us-east',
      p: ['us-east fails. Health checks fail; geo DNS stops returning us-east addresses (TTL 60 s). American users are routed to eu-west, adding ~90 ms of latency. The EU replica is promoted to primary; writes from the last few hundred milliseconds of replication lag are lost (the RPO). eu-west autoscaling doubles its fleet to absorb the extra traffic, limited by how fast it can boot instances and by the database’s capacity.', 'Lessons usually learned: pre-provision headroom or reserved capacity in the surviving region, rehearse the promotion, and make the application tolerate higher latency and briefly read-only modes.'],
      c: ['warn', 'Region failover is only as good as the surviving region’s spare capacity and the last time you rehearsed it.'],
      o: { lbus: { s: 'bad', badge: 'DOWN' }, asg: { s: 'bad' }, dbus: { s: 'bad' }, dbeu: { s: 'good', badge: 'PROMOTED' }, asgeu: { s: 'hot', v: 85, sub: 'scaling 20 → 40' }, note: { t: 'DNS shifts all users to EU · replica promoted · RPO ≈ replication lag' } }, f: [['users', 'dns', 'dim', ''], ['users', 'lbeu', 'acc2', 'everyone'], ['lbeu', 'asgeu', 'acc2', ''], ['asgeu', 'dbeu', 'good', 'reads + writes']], m: ['40', '!85%', '1 of 2', '+survived'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: elastic and geographically redundant',
      table: [['Topic', 'Practice'], ['Autoscaling', 'Target a load metric, min/max, fast boot, scale in slowly'], ['Scaling gap', 'Headroom, warm pools, load shedding, scheduled pre-scaling'], ['Zones', '≥ 3 zones, N + 1 at zone level'], ['Regions', 'Geo DNS + health checks'], ['Data', 'Single primary, region-partitioned, or multi-leader'], ['Disaster plan', 'RPO, RTO, rehearsed failover']],
      c: ['key', 'Elastic stateless fleets across zones are routine; multi-region is mostly a data problem, decided by RPO, RTO and latency.'],
      show: ['users', 'dns', 'lbus', 'asg', 'dbus', 'lbeu', 'asgeu', 'dbeu', 'note'], o: { lbus: { s: '', badge: null }, asg: { s: '', v: 55 }, dbus: { s: '', badge: null }, dbeu: { s: '', badge: null }, asgeu: { s: '', v: 50 }, note: { t: 'Next module: caching and CDNs.' } }, f: [['users', 'lbus', 'acc2', ''], ['users', 'lbeu', 'acc2', ''], ['lbus', 'asg', 'acc2', ''], ['lbeu', 'asgeu', 'acc2', ''], ['asg', 'dbus', 'good', ''], ['asgeu', 'dbeu', 'good', ''], ['dbus', 'dbeu', 'dim', 'replication']] },
  ],
  code: { title: 'YAML · KUBERNETES HORIZONTAL POD AUTOSCALER', src: `apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: { name: web }
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: web }
  minReplicas: 4                 # floor: survive a zone loss at night
  maxReplicas: 40                # ceiling: protect the database
  metrics:
    - type: Pods
      pods:
        metric: { name: http_requests_per_second }
        target: { type: AverageValue, averageValue: "800" }
  behavior:
    scaleUp:                     # react fast
      stabilizationWindowSeconds: 0
      policies: [{ type: Percent, value: 100, periodSeconds: 30 }]
    scaleDown:                   # shrink slowly to avoid flapping
      stabilizationWindowSeconds: 300
      policies: [{ type: Percent, value: 10, periodSeconds: 60 }]` },
  quiz: [
    ['Why is latency alone a poor autoscaling metric?', ['It is hard to measure', 'It can rise for reasons more instances will not fix, such as a slow database', 'It never changes', 'Autoscalers cannot read it'], 1, 'Scale on load metrics; alert on latency.'],
    ['What does RPO measure?', ['Recovery time', 'How much recent data you may lose in a disaster', 'Requests per operation', 'Replica count'], 1, 'RPO is set by replication lag and backup frequency.'],
    ['Why is multi-region harder than multi-zone?', ['Regions have no load balancers', 'Cross-region latency makes synchronous writes expensive and forces trade-offs between consistency, latency and conflicts', 'Zones are cheaper', 'DNS does not work across regions'], 1, 'Data is the hard part.'],
  ],
},
};
