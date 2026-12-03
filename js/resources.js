// External "read & watch" links for 162 system design concepts, from the curated list
// “System Design for Engineers: All concepts in One Place” (Jam with AI, Shirin Khosravi Jam & Shantanu Ladhwe, Nov 2026).
// Link titles and URLs are theirs; the lesson mapping (LESSONS) and all other text are Fanout's own.
export const SOURCE = { title: 'System Design for Engineers: All concepts in One Place', by: 'Jam with AI (Shirin Khosravi Jam & Shantanu Ladhwe)', url: 'https://jamwithai.substack.com/p/system-design-for-engineers-all-concepts' };

// [number, concept, essential (⭐), article title, article url, video title, video url]
export const RES = [
[1,"How to Approach a System Design Problem",1,"Steps to solve a system design interview problem","https://www.geeksforgeeks.org/system-design/how-to-answer-a-system-design-interview-problem/","How to answer system design questions (Exponent)","https://www.youtube.com/watch?v=L9TfZdODuFQ"],
[2,"Non-Functional Requirements",1,"Non-functional requirements in system design","https://www.geeksforgeeks.org/system-design/what-are-non-functional-requirements-in-system-design-examples-definition/","Functional vs non-functional requirements (sudoCODE)","https://www.youtube.com/watch?v=xRdjEd-VQTU"],
[3,"Thinking in Trade-offs",1,"Trade-offs in system design","https://www.geeksforgeeks.org/system-design/tradeoffs-in-system-design/","System design trade-offs (ByteByteGo)","https://www.youtube.com/watch?v=1nENigGr-a0"],
[4,"Back-of-the-Envelope Estimation",1,"Back-of-the-envelope estimation in system design","https://www.geeksforgeeks.org/system-design/back-of-the-envelope-estimation-in-system-design/","Back-of-the-envelope estimation (ByteByteGo)","https://www.youtube.com/watch?v=UC5xf8FbdJc"],
[5,"How a Server Handles Many Requests",0,"Thread pools vs event loops","https://rohith-gandhi.com/blog/thread-pools-vs-event-loops","How NGINX handles millions of requests (ByteMonk)","https://www.youtube.com/watch?v=I6dpN0geIb4"],
[6,"Monolith vs Microservices",0,"Monolithic vs microservices architecture","https://www.geeksforgeeks.org/software-engineering/monolithic-vs-microservices-architecture/","Monolith vs microservices: which and when (Alex Hyett)","https://www.youtube.com/watch?v=NdeTGlZ__Do"],
[7,"Core Abstractions (RPC)",0,"RPC mechanism in distributed systems","https://www.geeksforgeeks.org/computer-networks/what-is-rpc-mechanism-in-distributed-system/","What is RPC? (ByteByteGo)","https://www.youtube.com/watch?v=gnchfOojMk4"],
[8,"DNS",0,"What is DNS? (Cloudflare)","https://www.cloudflare.com/learning/dns/what-is-dns/","How a DNS server works (PowerCert)","https://www.youtube.com/watch?v=mpQZVYPuDGU"],
[9,"TCP vs UDP",0,"TCP vs UDP","https://www.geeksforgeeks.org/computer-networks/differences-between-tcp-and-udp/","TCP vs UDP comparison (PowerCert)","https://www.youtube.com/watch?v=uwoD5YsGACg"],
[10,"HTTP, REST and gRPC",0,"gRPC vs REST (AWS)","https://aws.amazon.com/compare/the-difference-between-grpc-and-rest/","REST vs gRPC in microservices (ByteMonk)","https://www.youtube.com/watch?v=AMNWLz_f6qM"],
[11,"Service-to-Service Communication",0,"Synchronous vs asynchronous communication","https://www.geeksforgeeks.org/system-design/synchronous-vs-asynchronous-communication-system-design/","Sync and async communication between microservices (Arpit Bhayani)","https://www.youtube.com/watch?v=ewUw0sUxHI4"],
[12,"Load Balancers",1,"What are load balancers? (AlgoMaster)","https://algomaster.io/learn/system-design/load-balancers","What is a load balancer? (IBM)","https://www.youtube.com/watch?v=sCR3SAVdyCc"],
[13,"Retries, Timeouts and Idempotency",1,"Timeouts, retries and backoff with jitter (AWS Builders’ Library)","https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/","Exponential backoff and jitter explained (CodeLucky)","https://www.youtube.com/watch?v=NByH-cau97A"],
[14,"Protecting Systems Under Load",0,"Backpressure and load shedding","https://www.techdiagrams.net/blog/backpressure-and-load-shedding/","Backpressure simply explained (Software Developer Diaries)","https://www.youtube.com/watch?v=3DTSIlj72Qs"],
[15,"Rate Limiting",1,"Rate limiting algorithms","https://www.geeksforgeeks.org/system-design/rate-limiting-algorithms-system-design/","Design a distributed rate limiter (Hello Interview)","https://www.youtube.com/watch?v=MIJFyUPG4Z4"],
[16,"Content Delivery Networks (CDN)",0,"What is a CDN? (Cloudflare)","https://www.cloudflare.com/learning/cdn/what-is-a-cdn/","What is a CDN? (ByteByteGo)","https://www.youtube.com/watch?v=RI9np1LWzqw"],
[17,"Relational Database Design",0,"What is database normalization? (IBM)","https://www.ibm.com/think/topics/database-normalization","Database normalization 1NF to 5NF (Decomplexify)","https://www.youtube.com/watch?v=GFQaEYEc8_8"],
[18,"Indexing and B-Trees",0,"How database B-tree indexing works (Built In)","https://builtin.com/data-science/b-tree-index","Understanding B-trees (Spanning Tree)","https://www.youtube.com/watch?v=K1a2Bk8NrYQ"],
[19,"Transactions: Locking, Isolation and MVCC",0,"Transaction isolation levels","https://www.geeksforgeeks.org/dbms/transaction-isolation-levels-dbms/","Isolation levels in DBMS (Edredo)","https://www.youtube.com/watch?v=-gxyut1VLcs"],
[20,"Write-Ahead Log and Crash Recovery",0,"Write-ahead logging (PostgreSQL docs)","https://www.postgresql.org/docs/current/wal-intro.html","Write-ahead logs (Ben Dicken)","https://www.youtube.com/watch?v=s3hKYMOpp3E"],
[21,"Scaling Relational Databases",1,"Sharding, partitioning and read replicas compared","https://westpoint.io/insights/scaling-relational-databases-sharding-partitioning-and-read-replicas-compared","7 strategies to scale your database (ByteByteGo)","https://www.youtube.com/watch?v=_1IKwnbscQU"],
[22,"Living with Schemas (Pagination)",0,"Keyset vs offset pagination (Leapcell)","https://leapcell.io/blog/efficient-data-pagination-keyset-vs-offset","Offset vs cursor pagination (PlanetScale)","https://www.youtube.com/watch?v=zwDIN04lIpc"],
[23,"Choosing NoSQL",0,"SQL vs NoSQL (IBM)","https://www.ibm.com/think/topics/sql-vs-nosql","SQL vs NoSQL (IBM)","https://www.youtube.com/watch?v=Q5aTUc7c4jg"],
[24,"Sharding and Partitioning",1,"What is database sharding? (AWS)","https://aws.amazon.com/what-is/database-sharding/","What is database sharding? (Gaurav Sen)","https://www.youtube.com/watch?v=5faMjKuB9bc"],
[25,"Consistent Hashing",1,"Consistent hashing explained (AlgoMaster)","https://blog.algomaster.io/p/consistent-hashing-explained","Consistent hashing (ByteByteGo)","https://www.youtube.com/watch?v=UF9Iqmg94tk"],
[26,"Distributed ID Generation",0,"Snowflake ID (Wikipedia)","https://en.wikipedia.org/wiki/Snowflake_ID","Design a unique ID generator (Nikhil Lohia)","https://www.youtube.com/watch?v=ogOKDhOa_cs"],
[27,"Bloom Filters",0,"Bloom filters (AlgoMaster)","https://algomaster.io/learn/system-design/bloom-filters","Bloom filters (ByteByteGo)","https://www.youtube.com/watch?v=V3pzxngeLqw"],
[28,"Hot and Cold Storage",0,"Cold, warm and hot storage (CTERA)","https://www.ctera.com/blog/differences-hot-warm-cold-file-storage/","Hot storage vs cold storage (Telusko)","https://www.youtube.com/watch?v=90EBp9wkoYM"],
[29,"Caching Layers",1,"Cache-aside, read-through, write-through, write-back","https://system-design.space/en/chapter/caching-strategies/","5 caching strategies (SoftwareDude)","https://www.youtube.com/watch?v=2zIFUqTx_TU"],
[30,"Designing a Distributed Cache",0,"Design a distributed cache","https://www.geeksforgeeks.org/system-design/design-distributed-cache-system-design/","Distributed cache system design interview","https://www.youtube.com/watch?v=iuqZvajTOyA"],
[31,"Distributed Systems Foundations",0,"Fallacies of distributed computing (Wikipedia)","https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing","Why distributed systems are hard (InfoQ)","https://www.youtube.com/watch?v=w9GP7MNbaRc"],
[32,"Consistency Models",1,"Consistency models: linearizability to eventual","https://systemdesigntutorial.com/m22-consistency-models","Data consistency and trade-offs (Gaurav Sen)","https://www.youtube.com/watch?v=m4q7VkgDWrM"],
[33,"Replication",0,"Single-leader, multi-leader, leaderless replication","https://systemdesigntutorial.com/m25-replication-patterns.html","Database replication explained (Exponent)","https://www.youtube.com/watch?v=bI8Ry6GhMSE"],
[34,"CAP and PACELC",0,"PACELC theorem","https://www.geeksforgeeks.org/operating-systems/pacelc-theorem/","CAP theorem and PACELC (SoftwareDude)","https://www.youtube.com/watch?v=BaKtC-VIYrM"],
[35,"Clocks and Ordering",0,"Lamport clocks and vector clocks","https://systemdesigntutorial.com/m23-time-order-clocks.html","Logical time (Martin Kleppmann)","https://www.youtube.com/watch?v=x-D8iFU1d-o"],
[36,"Consensus and Leader Election",0,"Raft consensus algorithm (official site)","https://raft.github.io/","Understand Raft without breaking your brain","https://www.youtube.com/watch?v=IujMVjKvWP4"],
[37,"Distributed Locks and Leases",0,"How to do distributed locking (Martin Kleppmann)","https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html","How distributed locks work with Redis (ByteMonk)","https://www.youtube.com/watch?v=qY4MfWv01pI"],
[38,"Circuit Breakers",1,"Circuit breaker (Martin Fowler)","https://martinfowler.com/bliki/CircuitBreaker.html","Circuit breaker pattern (Defog Tech)","https://www.youtube.com/watch?v=ADHcBxEXvFA"],
[39,"Gossip, Membership and Failure Detection",0,"Gossip protocol explained (High Scalability)","https://highscalability.com/gossip-protocol-explained/","Gossip protocol system design (Piyush Garg)","https://www.youtube.com/watch?v=TUc_hPtxyf8"],
[40,"Designing a Key-Value Store",0,"Dynamo: design of a key-value store","https://medium.com/@nvedansh/dynamo-design-of-a-key-value-store-6c55eb905160","Distributed key-value store design (TechPrep)","https://www.youtube.com/watch?v=Uqk7IQFS-Eo"],
[41,"Distributed Transactions",0,"Distributed transactions: 2PC vs saga","https://luminhkhuong.dev/technical-knowledge/system-design/distributed-transactions/","2PC vs saga pattern (Hello Interview)","https://www.youtube.com/watch?v=DOFflggE_0Q"],
[42,"Keeping Data in Sync",1,"Transactional outbox pattern (AWS)","https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html","What is the transactional outbox pattern? (Confluent)","https://www.youtube.com/watch?v=5YLpjPmsPCA"],
[43,"Exactly-Once Processing and Deduplication",0,"Exactly-once semantics in Kafka (Confluent)","https://www.confluent.io/blog/exactly-once-semantics-are-possible-heres-how-apache-kafka-does-it/","Kafka delivery semantics (Irtiza Hafiz)","https://www.youtube.com/watch?v=V0c0qAP7sWk"],
[44,"Storage Engine Fundamentals",0,"LSM tree vs B-tree storage engines","https://www.vetoralabs.com/system-design/concepts/storage/engines/lsm-vs-btree","Data storage engines: 5 must-know components (Ben Dicken)","https://www.youtube.com/watch?v=K4YMuDzbu_E"],
[45,"Log-Structured Storage (Bitcask)",0,"Bitcask, a log-structured KV store (Arpit Bhayani)","https://arpitbhayani.me/blogs/bitcask/","Bitcask explained (Arpit Bhayani)","https://www.youtube.com/watch?v=0WI_tJRUMqM"],
[46,"LSM Trees",0,"Introduction to LSM trees","https://www.geeksforgeeks.org/dsa/introduction-to-log-structured-merge-lsm-tree/","LSM tree, the secret sauce behind NoSQL (ByteByteGo)","https://www.youtube.com/watch?v=I6jB0nM9SKU"],
[47,"Object Storage vs Databases",0,"Database vs blob storage for files","https://engineeringatscale.substack.com/p/when-to-use-blob-storage-vs-database","Object storage (blobs) explained (Hayk Simonyan)","https://www.youtube.com/watch?v=dEcQK4-pqiw"],
[48,"Designing a Blob Store (S3)",0,"S3 architecture (System Design Newsletter)","https://newsletter.systemdesign.one/p/s3-architecture","Object storage in system design (Hello Interview)","https://www.youtube.com/watch?v=RvaMHMxHjp4"],
[49,"Delegation and Async Work",0,"Choosing between message queues and event streams","https://thenewstack.io/choosing-between-message-queues-and-event-streams/","Stream, event bus or queue? (James Eastham)","https://www.youtube.com/watch?v=e_ldsz7xzmY"],
[50,"Distributed Message Queue",1,"Message queue system design","https://www.systemdesignhandbook.com/guides/message-queue-system-design/","Distributed message queue design","https://www.youtube.com/watch?v=iJLL-KPqBpM"],
[51,"Pub-Sub Systems",0,"Publisher-subscriber pattern (Azure)","https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber","What is the publisher-subscriber model? (Gaurav Sen)","https://www.youtube.com/watch?v=FMhbR_kQeHw"],
[52,"Kafka-Style Log",0,"Kafka architecture","https://www.geeksforgeeks.org/apache-kafka/kafka-architecture/","Kafka tutorial for beginners (TechWorld with Nana)","https://www.youtube.com/watch?v=QkdkLdMBuL0"],
[53,"Distributed Task Scheduler",0,"Design a distributed job scheduler (AlgoMaster)","https://blog.algomaster.io/p/design-a-distributed-job-scheduler","Distributed job scheduler (Jordan has no life)","https://www.youtube.com/watch?v=pzDwYHRzEnk"],
[54,"Workflow Orchestration",0,"DAGs (Apache Airflow docs)","https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/dags.html","Learn Apache Airflow in 10 minutes","https://www.youtube.com/watch?v=5peQThvQmQk"],
[55,"Fanout Patterns",0,"Fan-out on read vs fan-out on write","https://dev.to/na2axl/fan-out-on-read-vs-fan-out-on-write-choosing-the-right-trade-off-for-a-dynamic-feed-1a8a","Fanout on read vs fanout on write (Kartikeya Sharma)","https://www.youtube.com/watch?v=SeeKlGMxyBQ"],
[56,"Flash Sale Inventory Locking",0,"Design a flash sale (AlgoMaster)","https://algomaster.io/learn/system-design-interviews/design-flash-sale","Flash sale system design (TechPrep)","https://www.youtube.com/watch?v=U2Acfwcah80"],
[57,"How Search Engines Work",0,"Inverted index","https://www.geeksforgeeks.org/dbms/inverted-index/","Inverted index (Arpit Bhayani)","https://www.youtube.com/watch?v=iHHqnyThrqE"],
[58,"Relevance Ranking",0,"Okapi BM25 (Wikipedia)","https://en.wikipedia.org/wiki/Okapi_BM25","BM25 explained (ritvikmath)","https://www.youtube.com/watch?v=ruBm9WywevM"],
[59,"Query Understanding and Search Quality",0,"Evaluation metrics for search and recommendation (Weaviate)","https://weaviate.io/blog/retrieval-evaluation-metrics","Ranking metrics: MRR, MAP, NDCG (ritvikmath)","https://www.youtube.com/watch?v=2XegvMul_mE"],
[60,"Scaling Search",0,"Elasticsearch shards and replicas (Elastic)","https://www.elastic.co/search-labs/blog/elasticsearch-shards-and-replicas-guide","What are Elasticsearch shards?","https://www.youtube.com/watch?v=NxpZyQVO0K4"],
[61,"Designing a Web Crawler",0,"Design a web crawler (Hello Interview)","https://www.hellointerview.com/learn/system-design/problem-breakdowns/web-crawler","Design a web crawler (Hello Interview)","https://www.youtube.com/watch?v=krsuaUp__pM"],
[62,"Vector Search and Hybrid Retrieval",0,"Hybrid search explained (Redis)","https://redis.io/blog/hybrid-search-explained/","What is a vector database? (IBM)","https://www.youtube.com/watch?v=gl1r1XV0SLw"],
[63,"Typeahead and Autocomplete",0,"Typeahead system design (System Design School)","https://systemdesignschool.io/problems/typeahead/solution","Design autocomplete for Google search (Tushar Roy)","https://www.youtube.com/watch?v=us0qySiUsGU"],
[64,"Counting at Scale",0,"Distributed counter system design","https://systemdesign.one/distributed-counter-system-design/","Sharded counters (Arpit Vaish)","https://www.youtube.com/watch?v=Z-HZ7vysEj0"],
[65,"HyperLogLog",0,"HyperLogLog in system design","https://www.geeksforgeeks.org/system-design/hyperloglog-algorithm-in-system-design/","HyperLogLog: counting distinct elements (Gaurav Sen)","https://www.youtube.com/watch?v=eV1haPUt0NU"],
[66,"Count-Min Sketch and Top-K",0,"Count-min sketch explained (Vivek Bansal)","https://vivekbansal.substack.com/p/count-min-sketch","Count-min sketch (Tech Dummies)","https://www.youtube.com/watch?v=ibxXO-b14j4"],
[67,"Sampling and Percentiles",0,"Reservoir sampling","https://www.geeksforgeeks.org/dsa/reservoir-sampling/","Reservoir sampling (Eric Laber)","https://www.youtube.com/watch?v=A1iwzSew5QY"],
[68,"Time-Window Aggregation",0,"Windowing in stream processing (RisingWave)","https://risingwave.com/blog/windowing-stream-processing-tumbling-sliding-session/","Tumbling, sliding and session windows (Ease With Data)","https://www.youtube.com/watch?v=yq_gOzSQQY4"],
[69,"Live Reactions at High Throughput",0,"Design Facebook live comments (Hello Interview)","https://www.hellointerview.com/learn/system-design/problem-breakdowns/fb-live-comments","Design live comments (Hello Interview)","https://www.youtube.com/watch?v=LjLx0fCd1k8"],
[70,"Realtime Communication",0,"WebSockets vs SSE vs long polling (RxDB)","https://rxdb.info/articles/websockets-sse-polling-webrtc-webtransport.html","WebSockets vs polling vs SSE (Piyush Garg)","https://www.youtube.com/watch?v=WS352jTTkPU"],
[71,"Modeling a Social Graph",0,"TAO: the power of the graph (Meta Engineering)","https://engineering.fb.com/2013/06/25/core-infra/tao-the-power-of-the-graph/","TAO: Facebook’s social graph store (Gaurav Sen)","https://www.youtube.com/watch?v=Dg07kVN4U28"],
[72,"Feed Generation",0,"Feed system: pull, push and hybrid fanout","https://blog.rajpoot.dev/system-design/design-feed-system-2026/","Design FB news feed (Hello Interview)","https://www.youtube.com/watch?v=Qj4-GruzyDU"],
[73,"Unread Indicators and Live Commentary",0,"Slack channel fan-out and unread counts","https://scalablesystem.dev/system-design/build-slacks-channel-message-fan-out-and-unread-counts","Live streaming events like ESPN and Hotstar (Gaurav Sen)","https://www.youtube.com/watch?v=yKgWAHqmAwk"],
[74,"Geospatial Indexing",0,"Geohashing and quadtrees","https://www.geeksforgeeks.org/system-design/geohashing-and-quadtrees-for-location-based-services/","QuadTrees and Hilbert curves (Gaurav Sen)","https://www.youtube.com/watch?v=OcUKFIjhKu0"],
[75,"Geofencing",0,"Point in polygon (Wikipedia)","https://en.wikipedia.org/wiki/Point_in_polygon","Ray casting algorithm (Inside code)","https://www.youtube.com/watch?v=RSXM9bgqxJM"],
[76,"Matching and Recommendations",0,"Candidate generation overview (Google)","https://developers.google.com/machine-learning/recommendation/overview/candidate-generation","Recommendation system infra basics (Hello Interview)","https://www.youtube.com/watch?v=GncgOIiMII8"],
[77,"Routing and ETA Computation",0,"Traffic prediction with graph neural networks (DeepMind)","https://deepmind.google/blog/traffic-prediction-with-advanced-graph-neural-networks/","Google Maps is unreasonably fast (Veritasium)","https://www.youtube.com/watch?v=kS-CGkiPetQ"],
[78,"Direct-to-Object-Storage Uploads",0,"Large uploads with S3 multipart upload (AWS)","https://aws.amazon.com/blogs/compute/uploading-large-objects-to-amazon-s3-using-multipart-upload-and-transfer-acceleration/","S3 multipart upload with pre-signed URLs (Chandan Maurya)","https://www.youtube.com/watch?v=dfxXEQxJPzI"],
[79,"Image Delivery",0,"Resizing images with CloudFront and Lambda@Edge (AWS)","https://aws.amazon.com/blogs/networking-and-content-delivery/resizing-images-with-amazon-cloudfront-lambdaedge-aws-cdn-blog/","How apps store images (Irtiza Hafiz)","https://www.youtube.com/watch?v=mVmIJ4hvTss"],
[80,"Video Pipeline",0,"Adaptive bitrate streaming explained (Mux)","https://www.mux.com/articles/adaptive-bitrate-streaming-guide","HLS adaptive bitrate streaming (Piyush Garg)","https://www.youtube.com/watch?v=6JTV4PwisoQ"],
[81,"Live Streaming",0,"How WebRTC works (Cloudflare)","https://www.cloudflare.com/learning/video/how-webrtc-works/","WebRTC in 100 seconds (Fireship)","https://www.youtube.com/watch?v=WmR9IMUD_CY"],
[82,"File Sync",0,"How Dropbox sync works","https://akshayghalme.com/blogs/how-dropbox-delta-sync-works/","Block-level deduplication explained (MGDecodes)","https://www.youtube.com/watch?v=GXPpxBk_djA"],
[83,"Observability",0,"Three pillars of observability (IBM)","https://www.ibm.com/think/insights/observability-pillars","Metrics, logs and traces (Tech Upskill)","https://www.youtube.com/watch?v=aJpzr8648XE"],
[84,"SLOs and Error Budgets",0,"Service level objectives (Google SRE book)","https://sre.google/sre-book/service-level-objectives/","SLO vs SLI vs SLA vs error budget","https://www.youtube.com/watch?v=Akri1BlGp10"],
[85,"Incident Response",0,"Managing incidents (Google SRE book)","https://sre.google/sre-book/managing-incidents/","Incident management in SRE","https://www.youtube.com/watch?v=NUmOZ3nnS7I"],
[86,"Safe Deployments and Migrations",0,"Blue-green, canary and rolling deployments (Harness)","https://www.harness.io/blog/blue-green-canary-deployment-strategies","Top 5 deployment strategies (ByteByteGo)","https://www.youtube.com/watch?v=AWVTKBUnoIg"],
[87,"Backups and Disaster Recovery",0,"RTO vs RPO in system design","https://www.geeksforgeeks.org/system-design/recovery-time-objective-rto-vs-recovery-point-objective-rpo-in-system-design/","RPO and RTO explained (AWS)","https://www.youtube.com/watch?v=rD3nBaS3OG4"],
[88,"Multi-Region Architecture",0,"Active-active vs active-passive multi-region design","https://www.designgurus.io/blog/active-active-vs-active-passive-architecture","Active-active vs active-passive (Hussein Nasser)","https://www.youtube.com/watch?v=d-Bfi5qywFo"],
[89,"Data Retention, Deletion and Privacy",0,"Right to erasure: what to delete and when (ICO)","https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/individual-rights/right-to-erasure/","Developing a data retention policy (AIIM)","https://www.youtube.com/watch?v=kVeSL0YR_ys"],
[90,"Security and Abuse Prevention",0,"OWASP Top 10","https://owasp.org/projects/top-ten","OWASP Top 10 security risks (Telusko)","https://www.youtube.com/watch?v=wUaeKEl1RCw"],
[91,"Multi-Tenant Design",0,"SaaS and multitenant architecture (Azure)","https://learn.microsoft.com/en-us/azure/architecture/guide/saas-multitenant-solution-architecture/","Multitenancy explained (IBM)","https://www.youtube.com/watch?v=60ccSmOxpMw"],
[92,"Lessons from System Failures",0,"How Facebook disappeared from the internet (Cloudflare)","https://blog.cloudflare.com/october-2021-facebook-outage/","Why was Facebook down for five hours? (Ben Eater)","https://www.youtube.com/watch?v=-wMU8vmfaYo"],
[93,"How AI Is Changing System Design",0,"System design interviews in the age of AI","https://medium.com/@itlearningai/how-to-prepare-for-system-design-interviews-in-the-age-of-ai-2026-update-cae43717c1da","What do they ask in an AI system design interview?","https://www.youtube.com/watch?v=icd5KdbtwxM"],
[94,"Designing a ChatGPT-Like System",0,"How ChatGPT system design works (Educative)","https://www.educative.io/blog/how-chatgpt-system-design-works","System design of ChatGPT (sudoCODE)","https://www.youtube.com/watch?v=H9Qdm8_JBAs"],
[95,"Data Infrastructure for AI/ML",0,"What is a feature store? (Databricks)","https://www.databricks.com/blog/what-feature-store-complete-guide-ml-feature-engineering","What is a feature store? (Hopsworks)","https://www.youtube.com/watch?v=DESBDukN9gw"],
[96,"LLM-Powered Customer Support Bot",0,"RAG-powered customer support chatbot","https://dev.to/pallavi_sharma_10c1a6f1da/how-to-build-a-rag-powered-customer-support-chatbot-with-python-and-llms-2ebd","AI chatbot architecture: MVP to enterprise","https://www.youtube.com/watch?v=o7uMZkuegEE"],
[97,"AI-Powered Code Assistant",0,"How does GitHub Copilot work? (Educative)","https://www.educative.io/blog/how-does-github-copilot-work","Under the hood of GitHub Copilot (Microsoft)","https://www.youtube.com/watch?v=EzP2HTD6wRM"],
[98,"PostgreSQL",0,"PostgreSQL architectural fundamentals (docs)","https://www.postgresql.org/docs/current/tutorial-arch.html","PostgreSQL internal architecture (Hussein Nasser)","https://www.youtube.com/watch?v=Q56kljmIN14"],
[99,"MySQL",0,"InnoDB architecture (MySQL docs)","https://dev.mysql.com/doc/refman/8.4/en/innodb-architecture.html","MySQL architecture (Code with Lucian)","https://www.youtube.com/watch?v=aKOaQfpW7to"],
[100,"MongoDB",0,"MongoDB architecture (MongoDB)","https://www.mongodb.com/resources/products/fundamentals/mongodb-architecture","MongoDB in 100 seconds (Fireship)","https://www.youtube.com/watch?v=-bt_y4Loofg"],
[101,"Redis",0,"Redis explained (Architecture Notes)","https://architecturenotes.co/p/redis","Redis in 100 seconds (Fireship)","https://www.youtube.com/watch?v=G1rOthIU-uo"],
[102,"Memcached",0,"What is Memcached?","https://www.geeksforgeeks.org/system-design/what-is-memcached/","Memcached (Udacity)","https://www.youtube.com/watch?v=1MAgt0bFdwM"],
[103,"DynamoDB",0,"How DynamoDB works (AWS docs)","https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.html","DynamoDB deep dive (Hello Interview)","https://www.youtube.com/watch?v=2X2SO3Y-af8"],
[104,"Cassandra",0,"Cassandra architecture (Apache docs)","https://cassandra.apache.org/doc/latest/cassandra/architecture/index.html","Cassandra deep dive (Hello Interview)","https://www.youtube.com/watch?v=TD3-INhm60Q"],
[105,"Elasticsearch",0,"Elasticsearch architecture","https://www.geeksforgeeks.org/elasticsearch/elasticsearch-architecture/","What is Elasticsearch? (IBM)","https://www.youtube.com/watch?v=ZP0NmfyfsoM"],
[106,"RabbitMQ",0,"AMQP 0-9-1 model explained (RabbitMQ docs)","https://www.rabbitmq.com/tutorials/amqp-concepts","What is RabbitMQ? (IBM)","https://www.youtube.com/watch?v=7rkeORD4jSw"],
[107,"Amazon SQS",0,"Amazon SQS queue types (AWS docs)","https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-queue-types.html","AWS SQS overview for beginners (Be A Better Dev)","https://www.youtube.com/watch?v=CyYZ3adwboc"],
[108,"Apache Flink",0,"What is Apache Flink? (AWS)","https://aws.amazon.com/what-is/apache-flink/","What is Apache Flink? (Confluent)","https://www.youtube.com/watch?v=PVoc5tRr6to"],
[109,"Apache Spark",0,"Apache Spark architecture (InterviewBit)","https://www.interviewbit.com/blog/apache-spark-architecture/","Learn Apache Spark in 10 minutes (Darshil Parmar)","https://www.youtube.com/watch?v=v_uodKAywXA"],
[110,"AWS Lambda",0,"How Lambda works (AWS docs)","https://docs.aws.amazon.com/lambda/latest/dg/concepts-basics.html","Introduction to AWS Lambda (AWS)","https://www.youtube.com/watch?v=eOBq__h4OJ4"],
[111,"Nginx",0,"NGINX architecture (NGINX blog)","https://blog.nginx.org/nginx-architecture","NGINX explained (TechWorld with Nana)","https://www.youtube.com/watch?v=iInUBOVeBCc"],
[112,"ZooKeeper",0,"What is Apache ZooKeeper?","https://www.geeksforgeeks.org/java/what-is-apache-zookeeper/","ZooKeeper explained in 5 minutes (TechPrep)","https://www.youtube.com/watch?v=iHrsHqSAe18"],
[113,"Docker",0,"What is a container? (Docker)","https://www.docker.com/resources/what-container/","Docker in 100 seconds (Fireship)","https://www.youtube.com/watch?v=Gjnup-PuquQ"],
[114,"Kubernetes",0,"Kubernetes components (docs)","https://kubernetes.io/docs/concepts/overview/components/","Kubernetes explained in 6 minutes (ByteByteGo)","https://www.youtube.com/watch?v=TlHvYWVUZyc"],
[115,"Prometheus",0,"Prometheus overview (docs)","https://prometheus.io/docs/introduction/overview/","How Prometheus monitoring works (TechWorld with Nana)","https://www.youtube.com/watch?v=h4Sl21AKiDg"],
[116,"URL Shortener",0,"URL shortener system design","https://www.geeksforgeeks.org/system-design/system-design-url-shortening-service/","Design a URL shortener (NeetCodeIO)","https://www.youtube.com/watch?v=qSJAvd5Mgio"],
[117,"Product Listing / E-commerce (Amazon)",0,"E-commerce system design","https://www.geeksforgeeks.org/system-design/e-commerce-architecture-system-design-for-e-commerce-website/","E-commerce platform design (TechPrep)","https://www.youtube.com/watch?v=2811UT5r5Jk"],
[118,"Notification System",0,"Design a notification system","https://www.systemdesignhandbook.com/guides/design-a-notification-system/","Notification service design (codeKarle)","https://www.youtube.com/watch?v=CUwt9_l0DOg"],
[119,"Ticket Booking",0,"Design Ticketmaster (Hello Interview)","https://www.hellointerview.com/learn/system-design/problem-breakdowns/ticketmaster","Design Ticketmaster (Hello Interview)","https://www.youtube.com/watch?v=fhdPyoO6aXI"],
[120,"Payment System",0,"Design a payment system","https://www.systemdesignhandbook.com/guides/design-a-payment-system/","Design a payment system (Code with Lucian)","https://www.youtube.com/watch?v=olfaBgJrUBI"],
[121,"Search Service",0,"Search engine system design (Educative)","https://www.educative.io/blog/search-engine-system-design","Design a basic search engine (Interview Pen)","https://www.youtube.com/watch?v=0LTXCcVRQi0"],
[122,"Recommendation System",0,"System design for recommendations and search (Eugene Yan)","https://eugeneyan.com/writing/system-design-for-discovery/","Design an ML recommendation engine (Interview Pen)","https://www.youtube.com/watch?v=FoSCaue3lcg"],
[123,"Chat and Messaging",0,"Design WhatsApp (Hello Interview)","https://www.hellointerview.com/learn/system-design/problem-breakdowns/whatsapp","WhatsApp system design (Gaurav Sen)","https://www.youtube.com/watch?v=vvhC64hQZMk"],
[124,"Social Feed (Twitter)",0,"Designing Twitter","https://www.geeksforgeeks.org/interview-experiences/design-twitter-a-system-design-interview-question/","Design Twitter (NeetCode)","https://www.youtube.com/watch?v=o5n85GRKuzk"],
[125,"Q&A Platform (Quora)",0,"System design: Quora (Educative)","https://www.educative.io/courses/grokking-the-system-design-interview/system-design-quora","Design Quora mock interview (SDE Skills)","https://www.youtube.com/watch?v=LPO9rttyeNU"],
[126,"Nearby Search (Yelp)",0,"Design Yelp (Hello Interview)","https://www.hellointerview.com/learn/system-design/problem-breakdowns/yelp","Design a location-based service (ByteByteGo)","https://www.youtube.com/watch?v=M4lR_Va97cQ"],
[127,"Ride Matching (Uber)",0,"Design Uber (Hello Interview)","https://www.hellointerview.com/learn/system-design/problem-breakdowns/uber","Design Uber (Hello Interview)","https://www.youtube.com/watch?v=lsKU38RKQSo"],
[128,"Google Maps",0,"Designing Google Maps","https://www.geeksforgeeks.org/system-design/designing-google-maps-system-design/","Google Maps system design (codeKarle)","https://www.youtube.com/watch?v=jk3yvVfNvds"],
[129,"Video Platform (YouTube)",0,"Design YouTube (Hello Interview)","https://www.hellointerview.com/learn/system-design/problem-breakdowns/youtube","Design YouTube (NeetCode)","https://www.youtube.com/watch?v=jPKTo1iGQiE"],
[130,"Photo Sharing (Instagram)",0,"Design Instagram (Hello Interview)","https://www.hellointerview.com/learn/system-design/problem-breakdowns/instagram","Designing Instagram (Gaurav Sen)","https://www.youtube.com/watch?v=QmX2NPkJTKg"],
[131,"File Sync (Dropbox)",0,"Design Dropbox (Hello Interview)","https://www.hellointerview.com/learn/system-design/problem-breakdowns/dropbox","Design Dropbox or Google Drive (Hello Interview)","https://www.youtube.com/watch?v=_UZ1ngy-kOI"],
[132,"Collaborative Editor (Google Docs)",0,"Google Docs system design","https://www.systemdesignhandbook.com/guides/google-docs-system-design/","Google Docs: operational transformation (Tech Dummies)","https://www.youtube.com/watch?v=2auwirNBvGg"],
[133,"Online Judge (LeetCode)",0,"Design LeetCode (Hello Interview)","https://www.hellointerview.com/learn/system-design/problem-breakdowns/leetcode","Design LeetCode (Hello Interview)","https://www.youtube.com/watch?v=1xHADtekTNg"],
[134,"Observability Platform",0,"Metrics monitoring and alerting system","https://www.systemdesignsandbox.com/learn/design-metrics-monitoring","Metrics monitoring and alerting design (TechPrep)","https://www.youtube.com/watch?v=T-8DgGQ7wUo"],
[135,"Database Migration",0,"Zero-downtime migrations: expand-contract pattern","https://drcodes.com/posts/zero-downtime-database-migrations-master-the-expand-contract-pattern","Expand-contract pattern (Software Developer Diaries)","https://www.youtube.com/watch?v=ONSCQWLD9d0"],
[136,"Pastebin",0,"Design Pastebin","https://www.systemdesignhandbook.com/guides/design-pastebin/","Design Pastebin (Jordan has no life)","https://www.youtube.com/watch?v=V_yOcipUqUE"],
[137,"Team Chat (Slack)",0,"Slack architecture (System Design One)","https://systemdesign.one/slack-architecture/","Design a Slack-like chat app (ShowOffer)","https://www.youtube.com/watch?v=Zw36jSyMlZI"],
[138,"Video Conferencing (Zoom)",0,"Designing Zoom","https://www.geeksforgeeks.org/system-design/designing-zoom-system-design/","WebRTC vs SFU vs MCU for video calls (Piyush Garg)","https://www.youtube.com/watch?v=Zaz6hYVm-WE"],
[139,"Reddit",0,"Design Reddit","https://www.geeksforgeeks.org/system-design/design-reddit-system-design/","Design Reddit mock interview (Exponent)","https://www.youtube.com/watch?v=KYExYE_9nIY"],
[140,"Dating App (Tinder)",0,"Design Tinder (Hello Interview)","https://www.hellointerview.com/learn/system-design/problem-breakdowns/tinder","Design Tinder (Hello Interview)","https://www.youtube.com/watch?v=18Fg5Akhkqw"],
[141,"Music Streaming (Spotify)",0,"Design Spotify (AlgoMaster)","https://blog.algomaster.io/p/design-spotify-system-design-interview","Design Spotify (IGotAnOffer)","https://www.youtube.com/watch?v=_K-eupuDVEc"],
[142,"Netflix",0,"Netflix system design","https://www.geeksforgeeks.org/system-design/system-design-netflix-a-complete-architecture/","Netflix system design (Tech Dummies)","https://www.youtube.com/watch?v=psQzyFfsUGU"],
[143,"Live Streaming (Twitch)",0,"Design a live streaming app like Twitch","https://www.geeksforgeeks.org/system-design/design-a-live-streaming-app-like-twitch-system-design/","How live streaming platforms work (ByteByteGo)","https://www.youtube.com/watch?v=7AMRfNKwuYo"],
[144,"Email Service (Gmail)",0,"Distributed email service (book notes)","https://books.dwf.dev/docs/system-design/c24","Email system design: SMTP, IMAP, POP3 (ByteMonk)","https://www.youtube.com/watch?v=aria5gmElSc"],
[145,"Hotel Booking (Airbnb)",0,"System design of Airbnb","https://www.geeksforgeeks.org/system-design/system-design-of-airbnb-hotel-reservation-system/","Hotel booking system design (Scaler)","https://www.youtube.com/watch?v=ctDvzgZj6vw"],
[146,"Food Delivery (DoorDash)",0,"Design DoorDash","https://pushkarkumar-dev.github.io/system-design/doordash/","System design of DoorDash (Gaurav Sen)","https://www.youtube.com/watch?v=iRhSAR3ldTw"],
[147,"News Aggregator (Google News)",0,"Design Google News (Hello Interview)","https://www.hellointerview.com/learn/system-design/problem-breakdowns/google-news","News aggregator system design","https://www.youtube.com/watch?v=xRBLqs6Gij4"],
[148,"Ad Click Aggregator",0,"Design an ad click aggregator (Hello Interview)","https://www.hellointerview.com/learn/system-design/problem-breakdowns/ad-click-aggregator","Design an ad click aggregator (Hello Interview)","https://www.youtube.com/watch?v=Zcv_899yqhI"],
[149,"Multi-Tenant E-commerce (Shopify)",0,"Multi-tenant architecture (Shopify)","https://www.shopify.com/blog/multi-tenant-architecture","Shopify e-commerce system design (Success in Tech)","https://www.youtube.com/watch?v=lEL4F_0J3l8"],
[150,"Online Auction (eBay)",0,"Design an online auction","https://www.systemdesignhandbook.com/guides/design-online-auction/","Bidding platform (Jordan has no life)","https://www.youtube.com/watch?v=3aX-lC5_P1M"],
[151,"Digital Wallet",0,"Design a digital wallet (Brijesh Patel)","https://brijesh.work/system-design/digital-wallet/","Digital wallet design with saga (System Design Pal)","https://www.youtube.com/watch?v=8ByEyCd-MEM"],
[152,"Stock Exchange",0,"Design a stock exchange (ByteByteGo)","https://bytebytego.com/guides/design-stock-exchange/","High-throughput stock exchange (Jordan has no life)","https://www.youtube.com/watch?v=dGYfpO3WJ1o"],
[153,"Load Balancer",0,"Load balancer: types, algorithms, examples","https://softwaresystemdesign.com/high-level-design/load-balancer/","Load balancing the right way (Jordan has no life)","https://www.youtube.com/watch?v=PERKHUJYotM"],
[154,"API Gateway",0,"API gateways (AlgoMaster)","https://algomaster.io/learn/system-design/api-gateways","API gateways in system design (Hello Interview)","https://www.youtube.com/watch?v=7-6F3b14baA"],
[155,"Time-Series Database",0,"What is a time series database? (AWS)","https://aws.amazon.com/what-is/time-series-database/","How time series databases work (Hello Interview)","https://www.youtube.com/watch?v=Qd76ZmfRs_Q"],
[156,"Distributed Lock Service (Chubby)",0,"The Chubby lock service (Google paper)","https://static.googleusercontent.com/media/research.google.com/en//archive/chubby-osdi06.pdf","The Chubby distributed lock service (Nabadeep Das)","https://www.youtube.com/watch?v=2YIDaTKwW4Q"],
[157,"Likes Counting System",0,"Designing a scalable likes counting system (AlgoMaster)","https://blog.algomaster.io/p/designing-a-scalable-likes-counting-system","How Facebook and YouTube handle billions of likes (ByteMonk)","https://www.youtube.com/watch?v=LGOnP9Udffo"],
[158,"Leaderboard",0,"Leaderboard system design (System Design One)","https://systemdesign.one/leaderboard-system-design/","Redis sorted sets explained (Redis)","https://www.youtube.com/watch?v=MUKlxdBQZ7g"],
[159,"Top-K / Trending",0,"Top K problem: heavy hitters","https://serhatgiydiren.com/system-design-interview-top-k-problem-heavy-hitters/","Top K problem (heavy hitters)","https://www.youtube.com/watch?v=kx-XDoPjoHw"],
[160,"CI/CD Pipeline",0,"CI/CD pipeline system design","https://www.geeksforgeeks.org/system-design/cicd-pipeline-system-design/","Design a CI/CD system (ShowOffer)","https://www.youtube.com/watch?v=y32PywFi7Ek"],
[161,"Calendar System",0,"Design Google Calendar","https://www.geeksforgeeks.org/system-design/system-design-design-google-calendar/","Design Google Calendar (ShowOffer)","https://www.youtube.com/watch?v=b_gpaGfS9H8"],
[162,"Online Chess",0,"Design an online chess platform (Hello Interview)","https://www.hellointerview.com/learn/system-design/problem-breakdowns/online-chess","Design online chess (ShowOffer)","https://www.youtube.com/watch?v=A7ISCoZab2I"],
];

// The 17 parts of the source guide: [title, first concept, last concept]
export const PARTS = [
  ['Foundations and the interview approach', 1, 7], ['Networking, APIs and traffic', 8, 16], ['Relational databases and data modelling', 17, 22],
  ['NoSQL, partitioning and IDs', 23, 28], ['Caching', 29, 30], ['Distributed systems core', 31, 43], ['Storage engines and blob storage', 44, 48],
  ['Async work, queues and streams', 49, 56], ['Search and retrieval', 57, 63], ['Analytics and probabilistic data structures', 64, 69],
  ['Realtime, social and feeds', 70, 73], ['Geospatial and matching', 74, 77], ['Media, files and video', 78, 82], ['Reliability and operations', 83, 92],
  ['AI-era system design', 93, 97], ['Technology deep dives', 98, 115], ['“Design X” walkthroughs', 116, 162],
];

// Concept → Fanout lessons that teach it (our mapping).
export const LESSONS = {
  1: ['interview-framework', 'lld-interview-framework'], 2: ['reliability-scalability', 'interview-framework'], 3: ['reliability-scalability'], 4: ['napkin-math'], 5: ['single-server', 'concurrency-primitives', 'lld-thread-pool'], 6: ['microservices'], 7: ['api-styles', 'dataflow-modes'],
  8: ['request-journey'], 9: ['request-journey'], 10: ['api-styles'], 11: ['dataflow-modes', 'api-styles'], 12: ['load-balancing', 'lb-algorithms'], 13: ['timeouts-retries', 'delivery-semantics', 'design-payment', 'lld-atm', 'lld-notification-lld'], 14: ['backpressure', 'graceful-degradation'], 15: ['rate-limiting', 'design-rate-limiter', 'lld-rate-limiter'], 16: ['cdn'],
  17: ['data-models'], 18: ['b-trees'], 19: ['acid', 'weak-isolation', 'concurrency-primitives', 'lld-kv-store'], 20: ['b-trees', 'acid'], 21: ['leader-follower', 'partitioning-strategies'], 22: ['api-styles'],
  23: ['data-models', 'access-patterns'], 24: ['partitioning-strategies', 'rebalancing-hotspots'], 25: ['consistent-hashing'], 26: ['unique-ids', 'design-unique-id'], 27: ['lsm-trees'], 28: ['design-file-sync', 'design-object-storage'],
  29: ['cache-patterns', 'lld-lru-cache'], 30: ['caching-basics', 'cache-invalidation', 'lld-lru-cache'],
  31: ['partial-failure'], 32: ['consistency-models'], 33: ['leader-follower', 'multi-leader', 'leaderless-quorums'], 34: ['linearizability-cap'], 35: ['clocks-ordering'], 36: ['consensus-raft'], 37: ['clocks-ordering', 'concurrency-primitives'], 38: ['circuit-breakers'], 39: ['design-kv-store'], 40: ['design-kv-store', 'lld-kv-store'], 41: ['distributed-transactions', 'sagas-outbox', 'design-wallet'], 42: ['sagas-outbox', 'cdc-event-sourcing'], 43: ['delivery-semantics', 'design-payment', 'design-ad-click'],
  44: ['lsm-vs-btree'], 45: ['log-hash-index'], 46: ['lsm-trees'], 47: ['design-object-storage', 'design-video-platform'], 48: ['design-object-storage'],
  49: ['message-queues', 'dataflow-modes', 'producer-consumer', 'lld-thread-pool'], 50: ['message-queues', 'design-message-queue'], 51: ['log-based-brokers', 'lld-pubsub'], 52: ['log-based-brokers', 'lld-pubsub'], 53: ['message-queues', 'lld-thread-pool'], 54: ['dataflow-engines'], 55: ['design-news-feed'], 56: ['lost-updates-write-skew', 'design-hotel-booking', 'lld-movie-booking', 'lld-shopping-cart'],
  57: ['inverted-index'], 58: ['inverted-index'], 59: ['inverted-index'], 60: ['inverted-index'], 61: ['design-web-crawler'], 62: ['design-vector-search', 'design-rag'], 63: ['design-autocomplete'],
  64: ['design-ad-click'], 65: ['design-ad-click'], 66: ['design-autocomplete', 'design-ad-click'], 67: ['latency-percentiles'], 68: ['stream-processing'], 69: ['realtime-push'],
  70: ['realtime-push'], 71: ['data-models'], 72: ['design-news-feed'], 73: ['design-chat'],
  74: ['design-proximity'], 75: ['design-proximity'], 76: ['design-news-feed', 'lld-ride-sharing'], 77: ['design-maps'],
  78: ['design-video-platform', 'design-file-sync'], 79: ['cdn'], 80: ['design-video-platform'], 81: ['design-video-platform'], 82: ['design-file-sync'],
  83: ['observability', 'lld-logger'], 84: ['availability-slos', 'observability'], 85: ['observability'], 86: ['deployments'], 87: ['redundancy-failover'], 88: ['multi-region'], 89: ['cdc-event-sourcing', 'lambda-kappa'], 90: ['security-at-scale'], 91: ['security-at-scale'], 92: ['redundancy-failover'],
  93: ['design-llm-serving', 'design-rag', 'design-llm-gateway'], 94: ['design-llm-serving'], 95: ['design-feature-store'], 96: ['design-rag'], 97: ['design-llm-gateway'],
  98: ['b-trees', 'weak-isolation'], 99: ['b-trees'], 100: ['data-models'], 101: ['caching-basics', 'design-leaderboard', 'lld-kv-store'], 102: ['caching-basics'], 103: ['leaderless-quorums'], 104: ['leaderless-quorums', 'design-kv-store'], 105: ['inverted-index'], 106: ['message-queues'], 107: ['message-queues'], 108: ['stream-processing'], 109: ['dataflow-engines'], 110: ['autoscaling-multi-dc'], 111: ['load-balancing'], 112: ['consensus-raft'], 113: ['deployments'], 114: ['deployments', 'microservices'], 115: ['observability', 'design-metrics'],
  116: ['design-url-shortener'], 117: ['microservices', 'lld-shopping-cart'], 118: ['design-notifications', 'lld-notification-lld'], 119: ['design-hotel-booking', 'lld-movie-booking'], 120: ['design-payment'], 121: ['inverted-index'], 122: ['design-feature-store'], 123: ['design-chat'], 124: ['design-news-feed'], 125: ['design-news-feed'], 126: ['design-proximity'], 127: ['design-nearby-friends', 'lld-ride-sharing'], 128: ['design-maps'], 129: ['design-video-platform'], 130: ['design-news-feed'], 131: ['design-file-sync'], 132: ['conflict-resolution'], 133: ['message-queues'], 134: ['design-metrics'], 135: ['deployments'], 136: ['design-url-shortener'], 137: ['design-chat'], 138: ['realtime-push'], 139: ['design-news-feed'], 140: ['design-proximity'], 141: ['design-video-platform'], 142: ['design-video-platform'], 143: ['design-video-platform'], 144: ['design-email'], 145: ['design-hotel-booking'], 146: ['design-nearby-friends'], 147: ['design-news-feed'], 148: ['design-ad-click'], 149: ['security-at-scale'], 150: ['lost-updates-write-skew'], 151: ['design-wallet', 'lld-splitwise'], 152: ['design-stock-exchange'], 153: ['lb-algorithms'], 154: ['api-styles', 'design-llm-gateway'], 155: ['design-metrics'], 156: ['clocks-ordering', 'consensus-raft', 'concurrency-primitives'], 157: ['stream-processing'], 158: ['design-leaderboard'], 159: ['design-autocomplete'], 160: ['deployments'], 161: ['data-models'], 162: ['realtime-push', 'lld-chess'],
};

// lesson id → concept numbers
export const BY_LESSON = {};
for (const [n, ids] of Object.entries(LESSONS)) for (const id of ids) (BY_LESSON[id] ||= []).push(+n);

// Visual starting points and next-step reading recommended by the same guide.
export const START_HERE = [
  ['AI System Design: 7 Patterns Explained in 17 Minutes', 'https://www.youtube.com/watch?v=0jCss9xfOiw', 'One AI app from 1 to 10,000 users: gateway, rate limiting, caching, queues, circuit breakers, load balancing, autoscaling.'],
  ['How a Production AI Agent System Actually Works', 'https://www.youtube.com/watch?v=sKzL0wSN9vQ', 'From demo to an application real users can rely on, layer by layer.'],
  ['AI Agent Memory: 7 Types Explained in 12 Minutes', 'https://www.youtube.com/watch?v=bK1clrG-boc', 'What an agent should remember, and where that memory lives.'],
];
export const NEXT_STEPS = [
  ['System Design for AI Engineers: 7 patterns you should know in your interviews', 'https://jamwithai.substack.com/p/system-design-for-ai-engineers-7'],
  ['20 AI Engineering Concepts Explained', 'https://jamwithai.substack.com/p/20-ai-engineering-concepts-explained'],
  ['All GPU related concepts simply explained', 'https://jamwithai.substack.com/p/all-gpu-related-concepts-simply-explained'],
  ['LLM Inference 101', 'https://jamwithai.substack.com/p/llm-inference-101'],
];

// Follow-up questions that tend to catch people (rephrased), and where to study them.
export const FOLLOWUPS = [
  ['The payment service crashed after charging the card but before saving the order.', [41, 42], ['distributed-transactions', 'sagas-outbox', 'design-payment']],
  ['Two workers both believe they hold the same lock.', [37], ['clocks-ordering', 'consensus-raft']],
  ['One celebrity account is overloading a single shard.', [24, 55, 72], ['rebalancing-hotspots', 'design-news-feed']],
  ['Our retries made the outage worse.', [13, 14, 38], ['timeouts-retries', 'backpressure', 'circuit-breakers']],
  ['Users still see old data after an update.', [29, 32, 33], ['cache-invalidation', 'replication-lag', 'consistency-models']],
  ['The same message was processed twice.', [13, 43], ['delivery-semantics', 'message-queues']],
  ['A user asked us to delete all of their data.', [89], ['cdc-event-sourcing', 'lambda-kappa']],
  ['Our inference API slowed down during a traffic spike.', [14, 15, 93], ['backpressure', 'rate-limiting', 'design-llm-serving']],
];

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const byNum = Object.fromEntries(RES.map(r => [r[0], r]));
const ext = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`;
const credit = `<p class="note">Links curated in <a href="${SOURCE.url}" target="_blank" rel="noopener noreferrer">“${esc(SOURCE.title)}”</a> by ${esc(SOURCE.by)}. External sites; opens in a new tab.</p>`;

// Card shown on each lesson page.
export function lessonResourcesHTML(lessonId) {
  const nums = BY_LESSON[lessonId];
  if (!nums?.length) return '';
  return `<div class="card learn reswatch"><h3>READ & WATCH</h3><ul class="res-list">${nums.map(n => { const r = byNum[n]; return `<li><b>${r[2] ? '⭐ ' : ''}${esc(r[1])}</b><span>📖 ${ext(r[4], r[3])}</span><span>🎥 ${ext(r[6], r[5])}</span></li>`; }).join('')}</ul>${credit}</div>`;
}

// Full guide page (Cheatsheets → Read & watch).
export function resourcesGuideHTML(titleOf = id => id) {
  const lessonLinks = ids => ids.map(id => `<a href="#/${id}/1">${esc(titleOf(id))}</a>`).join(' · ');
  const stars = RES.filter(r => r[2]);
  return `<p>For every concept: one article to read and one video to watch, plus the Fanout lessons that teach it with animations and practice questions. ${RES.length} concepts in ${PARTS.length} parts, ordered so each builds on the last.</p>${credit}
    <h3>Prefer to start visually?</h3><ul>${START_HERE.map(([t, u, d]) => `<li>🎥 ${ext(u, t)}: ${esc(d)}</li>`).join('')}</ul>
    <h3>How to use this list</h3><ul><li><b>Short on time:</b> do the ⭐ essentials below first; most other concepts build on them.</li><li><b>Interview prep:</b> pick a “Design X” from the last part, sketch your answer on the <a href="#/board">Design Board</a> for 20 minutes, then compare with the walkthrough and the Fanout lesson; study whatever surprised you.</li><li><b>Learning for work:</b> go part by part and build small versions: a rate limiter, a cache in front of a slow API. Then break them on purpose (the <a href="#/playground">simulators</a> help).</li></ul>
    <h3>Short on time? Start with the ${stars.length} essentials</h3><ul>${stars.map(r => `<li>⭐ <b>${esc(r[1])}</b> · ${lessonLinks(LESSONS[r[0]] || [])}</li>`).join('')}</ul>
    <h3>When the follow-up question catches you</h3><ul>${FOLLOWUPS.map(([q, ns, ls]) => `<li><b>“${esc(q)}”</b> → concepts ${ns.map(n => `#${n}`).join(', ')} · lessons: ${lessonLinks(ls)}</li>`).join('')}</ul>
    ${PARTS.map(([t, a, b], i) => `<h3>Part ${i + 1}: ${esc(t)}</h3><ol start="${a}" class="res-guide">${RES.filter(r => r[0] >= a && r[0] <= b).map(r => `<li><b>${r[2] ? '⭐ ' : ''}${esc(r[1])}</b><br>📖 ${ext(r[4], r[3])} · 🎥 ${ext(r[6], r[5])}<br><small>In Fanout: ${lessonLinks(LESSONS[r[0]] || [])}</small></li>`).join('')}</ol>`).join('')}
    <h3>Next steps (AI engineering)</h3><ul>${NEXT_STEPS.map(([t, u]) => `<li>📖 ${ext(u, t)}</li>`).join('')}</ul>`;
}
