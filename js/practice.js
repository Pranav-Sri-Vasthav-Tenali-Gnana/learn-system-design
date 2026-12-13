// "Practise on NeetCode & takeUforward": for every Fanout lesson, the matching lessons on
// NeetCode (neetcode.io courses) and takeUforward (Prep Hub sheets: LLD, OOPS, Computer Networks, DBMS, OS).
// Titles and URLs are theirs; the lesson mapping is Fanout's own. Collected Dec 2026.
// Most NeetCode lessons need NeetCode Pro and takeUforward lessons need a (Plus) login; both open in a new tab.

// ---- NeetCode ----
const NC_BEG = ['Computer Architecture', 'Application Architecture', 'Design Requirements', 'Networking Basics', 'TCP and UDP', 'DNS', 'HTTP', 'WebSockets', 'API Paradigms', 'API Design', 'Caching', 'CDNs', 'Proxies and Load Balancing', 'Consistent Hashing', 'SQL', 'NoSQL', 'Replication and Sharding', 'CAP Theorem', 'Object Storage', 'Message Queues', 'MapReduce'];
const NC_INT = ['How to Approach', 'Design a Rate Limiter', 'Design TinyUrl', 'Design Twitter', 'Design Discord', 'Design Youtube', 'Design Google Drive', 'Design Google Maps', 'Design a Key-Value Store', 'Design a Distributed Message Queue'];
const NC_DP = ['Design Patterns: Intro', 'Factory Method', 'Singleton', 'Builder', 'Prototype', 'Adapter', 'Decorator', 'Facade', 'Strategy', 'Observer', 'State'];
const NC_OOD = ['Design Connect Four', 'Design Blackjack', 'Design a Parking Lot', 'Design a Bank', 'Design a Movie Recommendation System', 'Design an Elevator System', 'Design Chess'];
const NC_LESSON = { '20-sysdes-concepts': '20 Must-Know System Design Concepts', 'design-youtube': 'Design a YouTube Clone', '8-design-patterns': '8 Design Patterns Every Programmer Should Know' };

const NCB = 'https://neetcode.io/courses/';
const b = i => ['nc', NC_BEG[i], `${NCB}system-design-for-beginners/${i}`, 'System Design for Beginners'];
const iv = i => ['nc', NC_INT[i], `${NCB}system-design-interview/${i}`, 'System Design Interview'];
const dp = i => ['nc', NC_DP[i], `${NCB}design-patterns/${i}`, 'Design Patterns'];
const od = i => ['nc', NC_OOD[i], `${NCB}ood-interview/${i}`, 'OOD Interviews'];
const nl = s => ['nc', NC_LESSON[s], `${NCB}lessons/${s}`, 'Lessons'];

// ---- takeUforward ----
// Lesson pages need ?source=<sheet> to open inside the sheet (without it they show an upgrade wall).
const TUF = 'https://takeuforward.org/learning/';
const SHEETS = {
  lld: ['design', 'low-level-design', 'LLD'],
  oops: ['design', 'oops', 'OOPS'],
  cn: ['core-subject', 'computer-networks-by-striver', 'Computer Networks'],
  db: ['core-subject', 'dbms-databases-and-sql-explained-deeply', 'DBMS'],
  os: ['core-subject', 'operating-system-by-striver', 'Operating Systems'],
};
const T = {
  // LLD
  'introduction-to-low-level-design': 'Introduction to Low Level Design', 'software-design-principles': 'Software Design Principles',
  'single-responsibility-principle': 'Single Responsibility Principle', 'open-closed-principle': 'Open/Closed Principle', 'liskov-substitution-principle': 'Liskov Substitution Principle',
  'interface-segregation-principle': 'Interface Segregation Principle', 'dependency-inversion-principle': 'Dependency Inversion Principle',
  'unified-modeling-language': 'Unified Modeling Language (UML)', 'class-uml-diagrams': 'Class UML Diagrams', 'introduction-to-design-patterns': 'Introduction to Design Patterns',
  'singleton-design-pattern': 'Singleton Pattern', 'factory-method': 'Factory Method', 'builder-pattern': 'Builder Pattern', 'abstract-factory': 'Abstract Factory', 'prototype-pattern': 'Prototype Pattern',
  'adapter-pattern': 'Adapter Pattern', 'decorator-pattern': 'Decorator Pattern', 'facade-pattern': 'Facade Pattern', 'composite-pattern': 'Composite Pattern', 'proxy-pattern': 'Proxy Pattern',
  'bridge-pattern': 'Bridge Pattern', 'flyweight-pattern': 'Flyweight Pattern', 'iterator-pattern': 'Iterator Pattern', 'observer-pattern': 'Observer Pattern', 'strategy-pattern': 'Strategy Pattern',
  'command-pattern': 'Command Pattern', 'template-method': 'Template Method', 'state-pattern': 'State Pattern', 'chain-of-responsibility': 'Chain of Responsibility', 'visitor-pattern': 'Visitor Pattern',
  'mediator-pattern': 'Mediator Pattern', 'memento-pattern': 'Memento Pattern', 'multithreading-and-concurrency': 'Multithreading and Concurrency', 'creating-and-managing-threads': 'Creating and Managing Threads',
  'thread-pools-and-executors': 'Thread Pools and Executors', 'thread-safety-and-synchronization': 'Thread Safety and Synchronization', 'locks-and-synchronization-mechanism': 'Locks and Synchronization Mechanisms',
  'deadlock-and-prevention-techniques': 'Deadlock and Prevention Techniques', 'producer-consumer-problem': 'Producer-Consumer Problem', 'dependency-injection': 'Dependency Injection',
  'exception-handling-lld': 'Exception Handling in LLD', 'building-resilient-systems': 'Building Resilient Systems', 'all-about-api-s': 'All About APIs', 'database-design-and-integration': 'Database Design and Integration',
  'how-to-approach-a-lld-interview': 'How to Approach an LLD Interview', 'parking-lot-lld-part-1': 'Parking Lot (Part 1)', 'parking-lot-lld-part-2': 'Parking Lot (Part 2)',
  'designing-logging-framework-part-1': 'Logging Framework (Part 1)', 'designing-logging-framework-part-2': 'Logging Framework (Part 2)', 'traffic-signal-system-design': 'Traffic Signal System: Design',
  'vending-machine-design': 'Vending Machine: Design', 'vending-machine-code': 'Vending Machine: Code', 'task-management-system-design': 'Task Management System: Design',
  'pubsub-system-design': 'Pub/Sub System: Design', 'pubsub-system-code': 'Pub/Sub System: Code', 'atm-machine-design': 'ATM Machine: Design', 'atm-machine-code': 'ATM Machine: Code',
  'hotel-management-system-design': 'Hotel Management System: Design', 'hotel-management-system-code': 'Hotel Management System: Code', 'elevator-system-design': 'Elevator System: Design', 'elevator-system-code': 'Elevator System: Code',
  'digital-wallet-design': 'Digital Wallet: Design', 'digital-wallet-code': 'Digital Wallet: Code', 'types-of-locking-mechanism': 'Types of Locking Mechanism', 'ride-booking-app-design': 'Ride Booking App: Design',
  'ride-booking-app-code': 'Ride Booking App: Code', 'music-streaming-platform-design': 'Music Streaming Platform: Design', 'streaming-protocols': 'Streaming Protocols',
  // OOPS
  'what-is-oops': 'What is OOPS', 'classes-and-objects': 'Classes and Objects', 'encapsulation': 'Encapsulation', 'inheritance': 'Inheritance', 'polymorphism': 'Polymorphism', 'abstraction': 'Abstraction',
  'interfaces': 'Interfaces', 'association-aggregation-and-composition': 'Association, Aggregation and Composition', 'design-principles': 'Design Principles', 'object-lifecycle': 'Object Lifecycle',
  // Computer Networks
  'clients-servers-and-peers': 'Clients, Servers and Peers', 'how-data-moves-in-packets': 'How Data Moves in Packets', 'tcpip-model': 'TCP/IP Model', 'port-and-sockets': 'Ports and Sockets', 'udp': 'UDP',
  'tcp-i-connection-setup-and-numbering': 'TCP I: Connection Setup and Numbering', 'tcp-ii-reliability-flow-control-and-sliding-window': 'TCP II: Reliability, Flow Control and Sliding Window',
  'tcp-iii-congestion-control-and-connection-closing': 'TCP III: Congestion Control and Connection Closing', 'when-to-choose-tcpudp': 'When to Choose TCP or UDP',
  'http-request-response-model': 'HTTP Request-Response Model', 'http-methods-and-status-codes': 'HTTP Methods and Status Codes', 'http-versions': 'HTTP Versions', 'http3-and-quic': 'HTTP/3 and QUIC',
  'https-and-tls': 'HTTPS and TLS', 'cookies-sessions-and-tokens': 'Cookies, Sessions and Tokens', 'rest-apis': 'REST APIs', 'websockets': 'WebSockets', 'email-protocols': 'Email Protocols',
  'dns': 'DNS', 'dns-record-types': 'DNS Record Types', 'border-gateway-protocol': 'Border Gateway Protocol (BGP)', 'nat-and-why-we-need-it': 'NAT and Why We Need It',
  'cia-triad': 'CIA Triad', 'aaa-framework': 'AAA Framework', 'firewalls-and-types': 'Firewalls and Types', 'firewall-type-comparison-l3-l4-and-l7': 'Firewalls: L3 vs L4 vs L7', 'zero-trust-architecture': 'Zero Trust Architecture',
  'hash-functions': 'Hash Functions', 'mac-and-hmac': 'MAC and HMAC', 'digital-signatures': 'Digital Signatures', 'certificate-authority-and-chain-of-trust': 'Certificate Authority and Chain of Trust',
  'tls-handshake-and-forward-secrecy': 'TLS Handshake and Forward Secrecy', 'packet-flow-opening-a-website-over-wi-fi': 'Packet Flow: Opening a Website',
  'introduction-to-network-performance': 'Introduction to Network Performance', 'metrics-deep-dive': 'Network Metrics Deep Dive', 'data-transfer-and-bottlenecks-bdp': 'Data Transfer and Bottlenecks (BDP)',
  'latency-sources-delay-and-ttfb': 'Latency Sources, Delay and TTFB', 'congestion-bufferbloat-and-congestion-collapse-loop': 'Congestion, Bufferbloat and Congestion Collapse',
  'qos-traffic-shaping-and-policing': 'QoS, Traffic Shaping and Policing', 'rate-limiting': 'Rate Limiting', 'fixed-window-counter-rate-limiting-algo': 'Fixed Window Counter',
  'sliding-window-log-rate-limiting-algo': 'Sliding Window Log', 'sliding-window-counter-rate-limiting-algo': 'Sliding Window Counter', 'token-bucket-rate-limiting-algo': 'Token Bucket',
  'leaky-bucket-rate-limiting-algo': 'Leaky Bucket', 'concurrency-limiter-rate-limiting-algo': 'Concurrency Limiter', 'load-balancing-fundamentals': 'Load Balancing Fundamentals',
  'l4-vs-l7-load-balancers': 'L4 vs L7 Load Balancers', 'load-balancing-algorithms': 'Load Balancing Algorithms', 'cdn-caching-and-lifestyle': 'CDN Caching and Lifecycle',
  // DBMS
  'how-databases-work': 'How Databases Work', 'database-design-fundamentals': 'Database Design Fundamentals', 'schema-design': 'Schema Design', 'entity-and-attributes': 'Entities and Attributes',
  'relationships-cardinality-and-optionality': 'Relationships, Cardinality and Optionality', 'everything-about-keys': 'Everything About Keys', 'normalisation-and-their-forms': 'Normalisation and Normal Forms',
  'design-based-on-requirements': 'Design Based on Requirements', 'query-lifecycle': 'Query Lifecycle', 'indexing-in-sql': 'Indexing in SQL', 'ddl-vs-dml': 'DDL vs DML', 'alter': 'ALTER',
  'like-and-not-like': 'LIKE and NOT LIKE', 'upsert': 'UPSERT', 'storage-keys-and-query-performance': 'Storage, Keys and Query Performance', 'where-rows-actually-live': 'Where Rows Actually Live',
  'how-a-b-tree-is-built-with-data': 'How a B-Tree Is Built', 'why-the-wrong-primary-key-can-quietly-destroy-you': 'Why the Wrong Primary Key Can Hurt You', 'index-strategy-at-scale': 'Index Strategy at Scale',
  'where-rows-live-and-how-indexes-find-them': 'Where Rows Live and How Indexes Find Them', 'how-joins-grouping-and-distinct-work': 'How Joins, Grouping and DISTINCT Work',
  // OS
  'threads-vs-processes': 'Threads vs Processes', 'thread-pools': 'Thread Pools', 'concurrency-vs-parallelism': 'Concurrency vs Parallelism', 'race-conditions-in-operating-systems': 'Race Conditions',
  'critical-section-problem-and-mutual-exclusion': 'Critical Section and Mutual Exclusion', 'compare-and-swap': 'Compare-and-Swap', 'locks-mutexes-and-types-of-locks': 'Locks, Mutexes and Types of Locks',
  'semaphores': 'Semaphores', 'producer-consumer-problem-pre': 'Producer-Consumer Problem', 'condition-variables-in-os': 'Condition Variables', 'readers-writers-problem': 'Readers-Writers Problem',
  'deadlock-in-operating-systems': 'Deadlock', 'deadlock-prevention': 'Deadlock Prevention', 'inter-process-communication-ipc': 'Inter-Process Communication (IPC)', 'message-queues': 'Message Queues (IPC)',
  'lru-page-replacement': 'LRU Page Replacement', 'lfu-and-mfu-page-replacement': 'LFU and MFU Page Replacement', 'fifo-page-replacement': 'FIFO Page Replacement',
  'second-chance-and-clock-page-replacement': 'Second Chance and Clock Replacement', 'cpu-affinity-cache-locality-and-numa': 'CPU Affinity, Cache Locality and NUMA',
  'directory-structure-in-operating-system': 'Directory Structure', 'inode-fcb-and-file-metadata': 'Inodes, FCB and File Metadata', 'hard-link-vs-soft-link': 'Hard Link vs Soft Link',
  'caching-and-buffering-in-file-systems': 'Caching and Buffering in File Systems', 'journaling-and-crash-consistency': 'Journaling and Crash Consistency',
  'backup-recovery-and-network-file-systems': 'Backup, Recovery and Network File Systems', 'hdd-vs-ssd': 'HDD vs SSD', 'disk-access-time': 'Disk Access Time', 'raid-in-operating-system': 'RAID',
  'polling-vs-interrupts-and-blocking-vs-non-blocking-io': 'Blocking vs Non-Blocking I/O', 'event-based-io-and-network-io-path': 'Event-Based I/O and the Network I/O Path',
};
const tu = sheet => (...slugs) => slugs.map(s => { const [kind, src, name] = SHEETS[sheet]; if (!T[s]) throw new Error('no title for ' + s); return ['tuf', T[s], `${TUF}${kind}/${s}?source=${src}`, name]; });
const lld = tu('lld'), oops = tu('oops'), cn = tu('cn'), db = tu('db'), os = tu('os');

// lesson id → [NeetCode links, takeUforward links]
export const PRACTICE = {
  // m01 Foundations
  'request-journey': [[b(3), b(4), b(5), b(6), nl('20-sysdes-concepts')], [...cn('packet-flow-opening-a-website-over-wi-fi', 'dns', 'tcp-i-connection-setup-and-numbering', 'https-and-tls', 'http-request-response-model', 'latency-sources-delay-and-ttfb')]],
  'reliability-scalability': [[b(1), b(2), nl('20-sysdes-concepts')], [...lld('building-resilient-systems')]],
  'latency-percentiles': [[b(2), b(0)], [...cn('introduction-to-network-performance', 'metrics-deep-dive', 'latency-sources-delay-and-ttfb', 'data-transfer-and-bottlenecks-bdp', 'congestion-bufferbloat-and-congestion-collapse-loop')]],
  'napkin-math': [[b(0), b(2), iv(0)], [...cn('metrics-deep-dive', 'data-transfer-and-bottlenecks-bdp'), ...os('hdd-vs-ssd', 'disk-access-time')]],
  'availability-slos': [[b(2), nl('20-sysdes-concepts')], [...lld('building-resilient-systems')]],
  'interview-framework': [[iv(0), b(2), nl('20-sysdes-concepts')], []],
  // m02 Scaling
  'single-server': [[b(1), b(0)], [...cn('clients-servers-and-peers'), ...os('event-based-io-and-network-io-path')]],
  'vertical-horizontal': [[b(1), b(12), nl('20-sysdes-concepts')], [...cn('load-balancing-fundamentals'), ...os('concurrency-vs-parallelism')]],
  'load-balancing': [[b(12)], [...cn('load-balancing-fundamentals', 'l4-vs-l7-load-balancers')]],
  'lb-algorithms': [[b(12), b(13)], [...cn('load-balancing-algorithms')]],
  'stateless-tier': [[b(6), b(1)], [...cn('cookies-sessions-and-tokens')]],
  'autoscaling-multi-dc': [[b(1), b(12), b(5)], [...cn('load-balancing-fundamentals', 'dns', 'border-gateway-protocol')]],
  // m03 Caching & CDNs
  'caching-basics': [[b(10), b(0)], [...os('cpu-affinity-cache-locality-and-numa', 'caching-and-buffering-in-file-systems'), ...cn('cdn-caching-and-lifestyle')]],
  'cache-patterns': [[b(10)], [...os('caching-and-buffering-in-file-systems')]],
  'eviction-policies': [[b(10)], [...os('lru-page-replacement', 'lfu-and-mfu-page-replacement', 'fifo-page-replacement', 'second-chance-and-clock-page-replacement')]],
  'cache-invalidation': [[b(10), b(11)], [...cn('cdn-caching-and-lifestyle')]],
  'cache-stampede': [[b(10), iv(3)], [...cn('cdn-caching-and-lifestyle')]],
  'cdn': [[b(11), b(5)], [...cn('cdn-caching-and-lifestyle', 'dns', 'dns-record-types')]],
  // m04 Data models & encoding
  'data-models': [[b(14), b(15)], [...db('database-design-fundamentals', 'schema-design', 'entity-and-attributes', 'relationships-cardinality-and-optionality', 'normalisation-and-their-forms')]],
  'access-patterns': [[b(15), b(14)], [...db('design-based-on-requirements', 'everything-about-keys', 'index-strategy-at-scale')]],
  'encoding-formats': [[b(8), b(9)], [...lld('all-about-api-s')]],
  'schema-evolution': [[b(9)], [...db('ddl-vs-dml', 'alter')]],
  'dataflow-modes': [[b(8), b(19)], [...lld('all-about-api-s', 'database-design-and-integration'), ...os('inter-process-communication-ipc')]],
  // m05 Storage engines
  'log-hash-index': [[b(15), b(14)], [...db('where-rows-actually-live', 'storage-keys-and-query-performance'), ...os('journaling-and-crash-consistency')]],
  'lsm-trees': [[b(15), iv(8)], [...db('storage-keys-and-query-performance'), ...os('hdd-vs-ssd')]],
  'b-trees': [[b(14)], [...db('indexing-in-sql', 'how-a-b-tree-is-built-with-data', 'where-rows-live-and-how-indexes-find-them', 'why-the-wrong-primary-key-can-quietly-destroy-you')]],
  'lsm-vs-btree': [[b(14), b(15)], [...db('how-a-b-tree-is-built-with-data'), ...os('hdd-vs-ssd', 'disk-access-time')]],
  'oltp-olap': [[b(14), b(20)], [...db('query-lifecycle', 'how-joins-grouping-and-distinct-work')]],
  'inverted-index': [[b(15)], [...db('indexing-in-sql', 'like-and-not-like')]],
  // m06 Replication
  'leader-follower': [[b(16), b(17)], []],
  'replication-lag': [[b(16), b(17)], []],
  'multi-leader': [[b(16), b(17)], []],
  'leaderless-quorums': [[b(16), b(17), iv(8)], []],
  'conflict-resolution': [[b(17), iv(8)], []],
  // m07 Partitioning
  'partitioning-strategies': [[b(16), b(13)], []],
  'consistent-hashing': [[b(13), iv(8)], [...cn('load-balancing-algorithms')]],
  'partitioned-indexes': [[b(16)], [...db('indexing-in-sql')]],
  'rebalancing-hotspots': [[b(13), b(16), iv(3)], []],
  'request-routing': [[b(13), b(12), b(5)], [...cn('l4-vs-l7-load-balancers')]],
  // m08 Transactions
  'acid': [[b(14)], [...db('how-databases-work'), ...os('journaling-and-crash-consistency')]],
  'weak-isolation': [[b(14)], [...os('race-conditions-in-operating-systems', 'readers-writers-problem')]],
  'lost-updates-write-skew': [[b(14)], [...db('upsert'), ...os('race-conditions-in-operating-systems', 'compare-and-swap'), ...lld('types-of-locking-mechanism')]],
  'serializability': [[b(14)], [...os('critical-section-problem-and-mutual-exclusion', 'locks-mutexes-and-types-of-locks', 'deadlock-in-operating-systems'), ...lld('types-of-locking-mechanism')]],
  // m09 Distributed systems
  'partial-failure': [[b(3), b(4), b(17)], [...cn('tcp-ii-reliability-flow-control-and-sliding-window'), ...lld('building-resilient-systems')]],
  'clocks-ordering': [[b(17)], [...lld('types-of-locking-mechanism')]],
  'linearizability-cap': [[b(17), b(16)], []],
  'consistency-models': [[b(17), b(16)], []],
  'consensus-raft': [[b(17), iv(8)], []],
  'distributed-transactions': [[b(17), b(14)], [...lld('digital-wallet-design')]],
  'unique-ids': [[iv(2)], []],
  // m10 APIs, messaging & real time
  'api-styles': [[b(8), b(9), b(6)], [...cn('rest-apis', 'http-methods-and-status-codes', 'http-versions', 'http3-and-quic'), ...lld('all-about-api-s')]],
  'realtime-push': [[b(7), b(6), iv(4)], [...cn('websockets'), ...lld('streaming-protocols')]],
  'message-queues': [[b(19), iv(9)], [...lld('producer-consumer-problem', 'pubsub-system-design'), ...os('message-queues')]],
  'log-based-brokers': [[b(19), iv(9)], [...lld('pubsub-system-design', 'pubsub-system-code')]],
  'delivery-semantics': [[b(19), iv(9)], [...cn('tcp-ii-reliability-flow-control-and-sliding-window')]],
  'backpressure': [[b(19)], [...cn('tcp-ii-reliability-flow-control-and-sliding-window', 'qos-traffic-shaping-and-policing', 'congestion-bufferbloat-and-congestion-collapse-loop'), ...lld('producer-consumer-problem')]],
  // m11 Batch & stream
  'batch-mapreduce': [[b(20)], []],
  'dataflow-engines': [[b(20)], []],
  'stream-processing': [[b(19), b(20)], []],
  'cdc-event-sourcing': [[b(19), b(16)], []],
  'stream-joins-state': [[b(19), b(20)], []],
  'lambda-kappa': [[b(20), b(19)], []],
  // m12 Reliability patterns
  'timeouts-retries': [[b(6), b(4)], [...cn('tcp-iii-congestion-control-and-connection-closing'), ...lld('building-resilient-systems', 'exception-handling-lld')]],
  'circuit-breakers': [[], [...lld('building-resilient-systems', 'exception-handling-lld')]],
  'rate-limiting': [[iv(1)], [...cn('rate-limiting', 'fixed-window-counter-rate-limiting-algo', 'sliding-window-log-rate-limiting-algo', 'sliding-window-counter-rate-limiting-algo', 'token-bucket-rate-limiting-algo', 'leaky-bucket-rate-limiting-algo', 'concurrency-limiter-rate-limiting-algo')]],
  'redundancy-failover': [[b(16), b(12), b(2)], [...lld('building-resilient-systems'), ...os('raid-in-operating-system', 'backup-recovery-and-network-file-systems')]],
  'graceful-degradation': [[b(2)], [...lld('building-resilient-systems'), ...cn('qos-traffic-shaping-and-policing', 'concurrency-limiter-rate-limiting-algo')]],
  // m13 Operations & architecture
  'observability': [[b(1)], [...lld('designing-logging-framework-part-1'), ...cn('metrics-deep-dive')]],
  'deployments': [[b(1)], []],
  'microservices': [[b(1), b(8)], [...lld('all-about-api-s')]],
  'sagas-outbox': [[b(19), b(14)], [...lld('digital-wallet-design')]],
  'multi-region': [[b(16), b(17), b(5), b(11)], [...cn('dns', 'border-gateway-protocol')]],
  'security-at-scale': [[b(6), b(9)], [...cn('https-and-tls', 'tls-handshake-and-forward-secrecy', 'certificate-authority-and-chain-of-trust', 'cookies-sessions-and-tokens', 'aaa-framework', 'firewall-type-comparison-l3-l4-and-l7', 'zero-trust-architecture')]],
  // m14 Classic designs I
  'design-rate-limiter': [[iv(1)], [...cn('rate-limiting', 'token-bucket-rate-limiting-algo', 'sliding-window-counter-rate-limiting-algo', 'leaky-bucket-rate-limiting-algo')]],
  'design-kv-store': [[iv(8), b(13), b(17)], []],
  'design-unique-id': [[iv(2)], []],
  'design-url-shortener': [[iv(2)], [...db('indexing-in-sql')]],
  'design-web-crawler': [[b(19), b(5)], [...cn('dns', 'http-request-response-model')]],
  // m15 Classic designs II
  'design-notifications': [[b(19), b(7)], [...lld('pubsub-system-design', 'observer-pattern')]],
  'design-news-feed': [[iv(3), b(10)], []],
  'design-chat': [[iv(4), b(7)], [...cn('websockets')]],
  'design-autocomplete': [[b(10), b(15)], []],
  'design-video-platform': [[iv(5), nl('design-youtube'), b(18), b(11)], [...lld('music-streaming-platform-design', 'streaming-protocols')]],
  'design-file-sync': [[iv(6), b(18)], []],
  // m16 Location & infrastructure
  'design-proximity': [[iv(7), b(15)], []],
  'design-nearby-friends': [[iv(7), b(7)], [...cn('websockets')]],
  'design-maps': [[iv(7)], []],
  'design-message-queue': [[iv(9), b(19)], [...lld('pubsub-system-design', 'pubsub-system-code')]],
  'design-metrics': [[b(1), b(20)], [...cn('metrics-deep-dive')]],
  // m17 Money, data & scale
  'design-ad-click': [[b(20), b(19)], []],
  'design-hotel-booking': [[b(14)], [...lld('hotel-management-system-design', 'hotel-management-system-code', 'types-of-locking-mechanism')]],
  'design-email': [[b(18), b(15)], [...cn('email-protocols')]],
  'design-object-storage': [[b(18), iv(6)], [...os('raid-in-operating-system')]],
  'design-leaderboard': [[b(10), b(15)], []],
  'design-payment': [[b(14), b(19)], [...lld('digital-wallet-design')]],
  'design-wallet': [[od(3), b(14)], [...lld('digital-wallet-design', 'digital-wallet-code', 'types-of-locking-mechanism')]],
  'design-stock-exchange': [[b(19), b(4)], []],
  // m18 AI systems (building blocks: neither site has AI system design lessons yet)
  'design-llm-serving': [[b(12), b(19), b(10)], [...cn('load-balancing-algorithms', 'rate-limiting')]],
  'design-rag': [[b(15), b(10)], []],
  'design-vector-search': [[b(15), b(13), b(16)], []],
  'design-feature-store': [[b(20), b(15), b(10)], []],
  'design-llm-gateway': [[b(12), iv(1), b(10)], [...cn('rate-limiting', 'token-bucket-rate-limiting-algo', 'l4-vs-l7-load-balancers')]],
  // m19 LLD foundations
  'lld-interview-framework': [[od(0), dp(0)], [...lld('introduction-to-low-level-design', 'how-to-approach-a-lld-interview')]],
  'oop-principles': [[dp(0)], [...oops('what-is-oops', 'classes-and-objects', 'encapsulation', 'inheritance', 'polymorphism', 'abstraction', 'interfaces', 'association-aggregation-and-composition')]],
  'solid-principles': [[dp(0)], [...lld('software-design-principles', 'single-responsibility-principle', 'open-closed-principle', 'liskov-substitution-principle', 'interface-segregation-principle', 'dependency-inversion-principle', 'dependency-injection'), ...oops('design-principles')]],
  'uml-modelling': [[od(0)], [...lld('unified-modeling-language', 'class-uml-diagrams')]],
  'creational-patterns': [[dp(1), dp(2), dp(3), dp(4), nl('8-design-patterns')], [...lld('introduction-to-design-patterns', 'singleton-design-pattern', 'factory-method', 'builder-pattern', 'abstract-factory', 'prototype-pattern')]],
  'structural-patterns': [[dp(5), dp(6), dp(7), nl('8-design-patterns')], [...lld('adapter-pattern', 'decorator-pattern', 'facade-pattern', 'composite-pattern', 'proxy-pattern', 'bridge-pattern', 'flyweight-pattern')]],
  'behavioral-patterns': [[dp(8), dp(9), dp(10), nl('8-design-patterns')], [...lld('iterator-pattern', 'observer-pattern', 'strategy-pattern', 'command-pattern', 'template-method', 'state-pattern', 'chain-of-responsibility', 'visitor-pattern', 'mediator-pattern', 'memento-pattern')]],
  // m20 Concurrency & core components
  'concurrency-primitives': [[], [...lld('multithreading-and-concurrency', 'creating-and-managing-threads', 'thread-safety-and-synchronization', 'locks-and-synchronization-mechanism', 'deadlock-and-prevention-techniques'), ...os('locks-mutexes-and-types-of-locks', 'semaphores', 'condition-variables-in-os', 'compare-and-swap')]],
  'producer-consumer': [[], [...lld('producer-consumer-problem'), ...os('producer-consumer-problem-pre', 'condition-variables-in-os', 'semaphores')]],
  'lld-thread-pool': [[], [...lld('thread-pools-and-executors'), ...os('thread-pools', 'threads-vs-processes')]],
  'lld-lru-cache': [[b(10)], [...os('lru-page-replacement', 'lfu-and-mfu-page-replacement'), ...lld('locks-and-synchronization-mechanism')]],
  'lld-rate-limiter': [[iv(1)], [...cn('token-bucket-rate-limiting-algo', 'fixed-window-counter-rate-limiting-algo', 'sliding-window-log-rate-limiting-algo', 'leaky-bucket-rate-limiting-algo'), ...lld('thread-safety-and-synchronization')]],
  'lld-kv-store': [[iv(8)], [...lld('thread-safety-and-synchronization'), ...os('readers-writers-problem')]],
  'lld-logger': [[dp(2)], [...lld('designing-logging-framework-part-1', 'designing-logging-framework-part-2', 'singleton-design-pattern', 'chain-of-responsibility')]],
  'lld-pubsub': [[dp(9)], [...lld('pubsub-system-design', 'pubsub-system-code', 'observer-pattern')]],
  // m21 LLD classics I
  'lld-parking-lot': [[od(2)], [...lld('parking-lot-lld-part-1', 'parking-lot-lld-part-2')]],
  'lld-elevator': [[od(5)], [...lld('elevator-system-design', 'elevator-system-code', 'state-pattern')]],
  'lld-vending-machine': [[dp(10)], [...lld('vending-machine-design', 'vending-machine-code', 'state-pattern')]],
  'lld-library': [[od(2)], [...lld('how-to-approach-a-lld-interview', 'task-management-system-design')]],
  'lld-snake-ladder': [[od(0), od(1)], [...lld('how-to-approach-a-lld-interview')]],
  'lld-chess': [[od(6), od(0)], [...lld('command-pattern', 'memento-pattern')]],
  // m22 LLD classics II
  'lld-splitwise': [[od(3)], [...lld('digital-wallet-design', 'strategy-pattern')]],
  'lld-movie-booking': [[od(4)], [...lld('hotel-management-system-design', 'types-of-locking-mechanism')]],
  'lld-atm': [[od(3)], [...lld('atm-machine-design', 'atm-machine-code', 'state-pattern', 'chain-of-responsibility')]],
  'lld-ride-sharing': [[dp(8)], [...lld('ride-booking-app-design', 'ride-booking-app-code', 'strategy-pattern')]],
  'lld-shopping-cart': [[dp(8), dp(6)], [...lld('strategy-pattern', 'decorator-pattern')]],
  'lld-file-system': [[], [...lld('composite-pattern'), ...os('directory-structure-in-operating-system', 'inode-fcb-and-file-metadata', 'hard-link-vs-soft-link')]],
  'lld-notification-lld': [[dp(9), dp(1)], [...lld('observer-pattern', 'factory-method', 'pubsub-system-design')]],
};

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SITE = { nc: 'NeetCode', tuf: 'takeUforward' };
const link = ([, t, u, where]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a> <small>${esc(where)}</small>`;
const note = `<p class="note">External sites; open in a new tab. Most NeetCode lessons need NeetCode Pro, and takeUforward lessons need a login (some need Plus).</p>`;

// Card shown on each lesson page.
export function lessonPracticeHTML(lessonId) {
  const p = PRACTICE[lessonId];
  if (!p) return '';
  const [nc, tuf] = p;
  const group = (k, xs) => xs.length ? `<div class="pr-group"><b class="pr-site pr-${k}">${SITE[k]}</b><ul>${xs.map(x => `<li>${link(x)}</li>`).join('')}</ul></div>` : '';
  return `<div class="card learn practice"><h3>PRACTISE ON NEETCODE & TAKEUFORWARD</h3>${group('nc', nc)}${group('tuf', tuf)}${note}</div>`;
}

// Full guide page (Cheatsheets → NeetCode & takeUforward).
export function practiceGuideHTML(modules) {
  const all = Object.values(PRACTICE);
  const count = k => new Set(all.flatMap(p => p[k === 'nc' ? 0 : 1].map(x => x[2]))).size;
  return `<p>Every Fanout lesson, with the matching lessons on <a href="https://neetcode.io/courses" target="_blank" rel="noopener noreferrer">NeetCode</a> (${count('nc')} lessons from System Design for Beginners, System Design Interview, Design Patterns and OOD Interviews) and <a href="https://takeuforward.org/prep-hub?open=system-design" target="_blank" rel="noopener noreferrer">takeUforward</a> (${count('tuf')} lessons from the LLD, OOPS, Computer Networks, DBMS and OS sheets). Do the Fanout lesson first, then use these to hear it explained another way or to practise.</p>${note}
    ${modules.map(m => `<h3>${esc(m.t)}</h3><ul class="res-guide">${m.ls.map(([id, t]) => { const p = PRACTICE[id] || [[], []]; return `<li><b><a href="#/${id}/1">${esc(t)}</a></b>${p[0].length ? `<br>NeetCode: ${p[0].map(x => link(x)).join(' · ')}` : ''}${p[1].length ? `<br>takeUforward: ${p[1].map(x => link(x)).join(' · ')}` : ''}</li>`; }).join('')}</ul>`).join('')}`;
}
