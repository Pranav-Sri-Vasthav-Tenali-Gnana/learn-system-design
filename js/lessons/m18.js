// Module 18 · Designing AI Systems. Original walkthroughs; books cited as further reading.
export default {
'design-llm-serving': {
  min: 28, ref: 'DDIA ch.1 (load, latency percentiles), ch.11 (queues) · Orca (iteration-level scheduling) and vLLM (PagedAttention) papers',
  learn: ['Size GPU memory for weights and KV cache from first principles', 'Explain why prefill is compute-bound and decode is memory-bandwidth-bound', 'Replace static batching with continuous (iteration-level) batching and paged KV memory', 'Define the latency SLOs that matter: time to first token and time per output token', 'Route, stream and autoscale on the right signals, and read it all through DDIA’s lens'],
  met: ['Lever', 'Improves', 'Costs'],
  nodes: {
    u: { k: 'user', x: 70, y: 250, n: 3, l: 'Apps', sub: 'chat, agents' },
    gw: { x: 220, y: 250, l: 'API gateway', i: 'shield', sub: 'auth, quotas', w: 150, t2: 'gateway' },
    rt: { x: 400, y: 250, l: 'Router', i: 'route', sub: 'prefix/load aware', w: 150, t2: 'lb' },
    sch: { x: 590, y: 140, l: 'Scheduler', i: 'clock', sub: 'continuous batching', w: 170, t2: 'worker' },
    g1: { x: 590, y: 300, l: 'GPU replica 1', i: 'chip', sub: '2× H100, TP=2', w: 170, t2: 'llm' },
    g2: { x: 590, y: 420, l: 'GPU replica 2', i: 'chip', sub: '2× H100, TP=2', w: 170, t2: 'llm' },
    kv: { k: 'chips', x: 830, y: 80, w: 300, l: 'KV CACHE BLOCKS (16 tokens each)', c: ['req A', 'req A', 'req B', 'free', 'req C', 'req B', 'free', 'req A'] },
    reg: { k: 'db', x: 860, y: 300, l: 'Model registry', i: 'layers', sub: 'weights in object storage', w: 190, t2: 'obj' },
    as: { x: 860, y: 430, l: 'Autoscaler', i: 'chart', sub: 'queue depth, KV use', w: 170, t2: 'monitor' },
    plot: { k: 'plot', x: 220, y: 430, w: 260, h: 150, l: 'THROUGHPUT vs BATCH SIZE', pts: [[0, 5], [15, 30], [30, 52], [50, 72], [70, 84], [100, 90]] },
    note: { k: 'text', x: 400, y: 70, w: 320, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: what are we serving?',
      p: ['Serve an open-weights **70B-parameter** chat model to internal apps and external customers through an OpenAI-style API with **streaming**. Load: **1,000 requests/s** at peak, average prompt **1,000 tokens**, average output **300 tokens**. Requests vary wildly: a one-line question, a 50-page document, an agent loop sending the same 4,000-token system prompt every turn.', 'SLOs: **time to first token (TTFT)** p95 under 1 s, **time per output token (TPOT)** p95 under 50 ms (faster than people read), availability 99.9%, and the lowest **cost per million tokens** that meets them. As DDIA ch.1 insists, describe load precisely (tokens in, tokens out, concurrency) before choosing anything.'],
      c: ['key', 'Load is tokens, not requests: 1,000 req/s × (1,000 in + 300 out). SLOs: TTFT p95 < 1 s, TPOT p95 < 50 ms, $/token minimal.'],
      show: ['u', 'note'], o: { note: { t: 'POST /v1/chat/completions {model, messages, stream: true, max_tokens}' } }, m: ['scope', '1k req/s', 'TTFT + TPOT'] },
    { tag: 'STEP 1', n: 'Memory math', h: 'Back-of-the-envelope: where GPU memory goes',
      p: ['**Weights**: 70 B parameters × 2 bytes (FP16/BF16) = **140 GB**: more than one 80 GB H100, so a replica needs at least 2 GPUs (or FP8 weights at 70 GB). **KV cache**: each token keeps a key and a value vector per layer. For a Llama-3-70B-style model with grouped-query attention (80 layers, 8 KV heads × 128 dims): 2 × 80 × 1,024 × 2 bytes ≈ **0.33 MB per token**.', 'A 1,300-token conversation therefore holds ~**430 MB** of KV cache. Two H100s have 160 GB; after 140 GB of weights and runtime overhead, ~15 GB remains: room for only ~35 such sequences at once. **KV memory, not compute, caps the batch size**, which caps throughput. That single fact drives most of the design.'],
      c: ['warn', 'Weights 140 GB; KV ≈ 0.33 MB/token. Free GPU memory ÷ KV per sequence = max concurrent sequences.'],
      table: [['Quantity', 'Value'], ['Weights (BF16)', '140 GB'], ['KV per token', '≈ 0.33 MB'], ['KV per 1,300-token request', '≈ 430 MB'], ['Concurrent sequences on 2× H100', '≈ 35']],
      o: { note: { t: '2 × layers × kv_heads × head_dim × bytes = 2 × 80 × 8 × 128 × 2 ≈ 0.33 MB' } }, m: ['memory', '140 GB weights', 'KV caps batch'] },
    { tag: 'STEP 2', n: 'High level', h: 'High-level design',
      p: ['Requests pass an **API gateway** (auth, per-tenant token quotas, request validation) to a **router** that picks a model replica. Each **replica** is a group of GPUs running an inference engine (vLLM, TensorRT-LLM, SGLang) with its own **scheduler** that forms batches every iteration. Weights come from a **model registry** in object storage; an **autoscaler** adds replicas.', 'This mirrors any stateless-tier design, with one twist: replicas are **stateful while a request runs** (its KV cache lives on that GPU), so routing and failure handling must respect that.'],
      c: ['key', 'Gateway → router → replica (scheduler + GPUs). Replicas hold per-request KV state for the request’s lifetime.'],
      add: ['gw', 'rt', 'sch', 'g1', 'g2', 'reg', 'as'], f: [['u', 'gw', 'acc2', 'request'], ['gw', 'rt', 'acc2', ''], ['rt', 'g1', 'acc2', 'pick replica'], ['rt', 'g2', 'dim', ''], ['sch', 'g1', 'acc2', 'batch each step'], ['reg', 'g1', 'dim', 'load weights'], ['as', 'g2', 'dim', 'scale']], m: ['architecture', 'router + replicas', 'stateful per request'] },
    { tag: 'STEP 3', n: 'Prefill vs decode', h: 'Deep dive: two phases with opposite bottlenecks',
      p: ['**Prefill** processes the whole prompt in one forward pass: 1,000 tokens become large matrix multiplications that keep the GPU’s tensor cores busy. It is **compute-bound** and determines TTFT. **Decode** then generates one token per forward pass per sequence; each step must stream **all 140 GB of weights** from HBM to compute a tiny amount of work. It is **memory-bandwidth-bound**.', 'At batch size 1, decode on 2 GPUs with ~6.7 TB/s combined bandwidth takes about 140 GB ÷ 6.7 TB/s ≈ **21 ms per token**, using a few percent of compute. Batching 32 sequences reads the weights once per step for all 32: throughput rises ~30× while per-token latency barely moves. That is why batching is the core lever.'],
      c: ['key', 'Prefill: compute-bound, sets TTFT. Decode: bandwidth-bound, sets TPOT. Batching amortises the weight reads.'],
      add: ['plot'], o: { plot: { pts: [[0, 5], [15, 30], [30, 52], [50, 72], [70, 84], [100, 90]] }, note: { t: 'decode step ≈ weights ÷ HBM bandwidth ≈ 140 GB ÷ 6.7 TB/s ≈ 21 ms' } }, table: [['Phase', 'Work', 'Bottleneck', 'Metric'], ['Prefill', 'All prompt tokens at once', 'Compute (FLOPs)', 'TTFT'], ['Decode', '1 token per sequence per step', 'Memory bandwidth', 'TPOT']], m: ['phases', 'prefill compute', 'decode bandwidth'] },
    { tag: 'STEP 3', n: 'KV cache', h: 'Deep dive: the KV cache',
      p: ['Attention needs every previous token’s keys and values. Recomputing them each step would make generation quadratic, so engines **cache** them: the **KV cache** grows by one entry per layer per generated token. It is the per-request state that makes a replica stateful.', 'Naive engines reserve a contiguous slab for the **maximum** sequence length (say 8,192 tokens) per request. Most requests use a fraction, so 60–80% of KV memory sits reserved but empty (internal and external fragmentation), shrinking the batch and wasting the most expensive memory in the system.'],
      c: ['warn', 'Reserving max-length KV slabs wastes most of the cache; fragmentation directly reduces throughput.'],
      add: ['kv'], o: { kv: { hl: [], bad: [3, 6] }, g1: { p: 'KV: 15 GB free after weights' } }, m: ['KV cache', 'per-request state', 'fragmentation'] },
    { tag: 'STEP 3', n: 'Batching', h: 'Deep dive: static vs continuous batching',
      p: ['**Static batching** waits for N requests, runs them together, and returns when the **longest** finishes. Short answers sit idle behind long ones, new arrivals wait for the whole batch, and GPU slots go empty as sequences finish.', '**Continuous batching** (iteration-level scheduling, from the Orca paper) re-forms the batch **every decode step**: finished sequences leave immediately, waiting requests join as soon as KV memory allows. Throughput typically improves several-fold and tail latency drops, because no request waits for a stranger’s long answer. This is the queueing insight from DDIA ch.1 applied per token: avoid head-of-line blocking.'],
      c: ['key', 'Schedule per iteration, not per request: sequences join and leave the batch every step.'],
      o: { sch: { p: 'join/leave every step', s: 'good' } }, f: [['rt', 'sch', 'acc2', 'queue'], ['sch', 'g1', 'good', 'step t: A B C'], ['sch', 'g2', 'good', 'step t+1: A C D']], table: [['', 'Static', 'Continuous'], ['Batch formed', 'Per request group', 'Every decode step'], ['Finished sequence', 'Waits for longest', 'Leaves immediately'], ['New request', 'Waits for next batch', 'Joins next step'], ['GPU utilisation', 'Drops as batch drains', 'Stays high']], m: ['batching', 'iteration-level', 'no HOL blocking'] },
    { tag: 'STEP 3', n: 'Paged KV', h: 'Deep dive: PagedAttention and prefix caching',
      p: ['**PagedAttention** (vLLM) borrows virtual memory from operating systems: the KV cache is split into fixed **blocks** (e.g. 16 tokens) allocated on demand, with a per-request **block table** mapping logical to physical blocks. Waste falls to the last partial block, so batches grow 2–4× on the same hardware.', 'Blocks can be **shared**: requests with an identical prefix (a long system prompt, few-shot examples, an agent’s tool list, or parallel samples) point to the same physical blocks, copy-on-write when they diverge. **Prefix caching** keeps those blocks after a request finishes, so the next request with the same prefix skips most of its prefill: lower TTFT and cost. When memory runs out, the scheduler **preempts** a sequence (swap to CPU or recompute later) instead of crashing.'],
      c: ['tip', 'Paged KV: allocate small blocks on demand, share identical prefixes, preempt gracefully under pressure.'],
      o: { kv: { bad: [], hl: [0, 1, 7] }, note: { t: 'block table A: [0, 1, 7] · shared system-prompt blocks are reused' } }, m: ['paging', 'blocks of 16', 'prefix reuse'] },
    { tag: 'STEP 3', n: 'Parallelism', h: 'Deep dive: fitting and speeding up the model',
      p: ['**Tensor parallelism** splits each layer’s matrices across GPUs in a node (fast NVLink needed); it shards both weights and KV cache and lowers per-token latency. **Pipeline parallelism** puts different layers on different GPUs or nodes; it scales capacity but adds bubbles. **Data parallelism** runs more independent replicas for throughput.', '**Quantisation** (FP8 or INT4 weights, FP8 KV cache) halves or quarters memory and bandwidth per token at a small, measurable quality cost. **Speculative decoding** lets a small draft model propose several tokens that the big model verifies in one pass, cutting TPOT when the draft is often right.'],
      c: ['tip', 'TP inside a node for latency, replicas for throughput, quantisation to free memory, speculative decoding to cut TPOT.'],
      table: [['Lever', 'Improves', 'Costs'], ['Tensor parallel', 'Latency, fits big models', 'NVLink, communication'], ['More replicas', 'Throughput', 'GPUs'], ['FP8 / INT4', 'Memory, bandwidth', 'Small quality loss'], ['Speculative decoding', 'TPOT', 'Draft model, wasted guesses'], ['Prefix caching', 'TTFT, cost', 'Cache memory']],
      o: { g1: { sub: 'TP=2 over NVLink, FP8 KV' } } },
    { tag: 'STEP 3', n: 'Streaming & SLOs', h: 'Deep dive: streaming and the latency trade-off',
      p: ['Stream tokens to clients with **Server-Sent Events** as they are produced: perceived latency becomes TTFT, not total time. Track **TTFT**, **TPOT** (inter-token latency), end-to-end latency and **goodput** (requests per second that meet all SLOs) at p50, p95 and p99, per tenant and per prompt-length bucket, as DDIA recommends for any latency SLO.', 'Batch size is the dial: larger batches raise throughput and lower cost per token but increase TPOT, and long prefills interrupting decode cause TPOT spikes for everyone. **Chunked prefill** splits long prompts into pieces mixed with decode steps; large deployments go further and **disaggregate** prefill and decode onto separate GPU pools, transferring the KV cache between them.'],
      c: ['key', 'Optimise goodput, not raw throughput: the batch size that maximises tokens/s may break the TPOT SLO.'],
      o: { plot: { pts: [[0, 5], [15, 30], [30, 52], [50, 72], [70, 84], [100, 90]] }, note: { t: 'SSE: data: {"delta":"Hel"} · data: {"delta":"lo"} · data: [DONE]' } }, f: [['g1', 'rt', 'good', 'tokens'], ['rt', 'gw', 'good', 'SSE stream'], ['gw', 'u', 'good', 'first token < 1 s']], m: ['SLOs', 'goodput', 'chunked prefill'] },
    { tag: 'STEP 3', n: 'Routing & scaling', h: 'Deep dive: routing, autoscaling and failure',
      p: ['Round robin is a poor router for LLMs. Route by **load** (queue length, free KV blocks) and by **prefix affinity**: hash the first N tokens (system prompt, conversation id) so repeat prefixes land where their KV blocks are cached, similar to consistent hashing for caches. Fall back to the least-loaded replica when the preferred one is hot.', 'Autoscale on **queue depth, KV utilisation and TTFT**, not CPU. Cold starts are slow: loading 140 GB at ~2 GB/s takes over a minute, so keep warm spare capacity, pre-pull weights to local NVMe, and shed or queue low-priority traffic during spikes (DDIA’s backpressure). If a replica dies mid-generation its KV cache is lost: the router retries the request elsewhere (non-streamed) or the client resumes; make retries idempotent with a request id.'],
      c: ['tip', 'Prefix-affinity + load-aware routing; autoscale on queue/KV/TTFT; keep warm capacity because weights load slowly.'],
      o: { rt: { p: 'hash(prefix) → replica', s: 'good' }, as: { s: 'good', p: 'scale on queue + KV' } }, f: [['rt', 'g1', 'good', 'same prefix'], ['as', 'g2', 'acc2', 'add replica'], ['reg', 'g2', 'warn', '140 GB load ≈ 70 s']], m: ['routing', 'prefix affinity', 'warm pool'] },
    { tag: 'STEP 4', n: 'DDIA lens', h: 'Step 4: the same principles, new hardware',
      p: ['**Reliability**: replicas across zones, request-level retries with idempotency keys, graceful degradation to a smaller model when capacity is short, and circuit breakers on failing replicas. **Scalability**: describe load as tokens and concurrency, measure percentiles, scale out replicas, and treat KV memory as the scarce resource the way DDIA treats disk I/O. **Maintainability**: canary new model versions on a slice of traffic, pin versions per tenant, and keep an offline evaluation gate before rollout.', 'Cost is a first-class requirement: report $ per million input and output tokens per tenant, and use batching, quantisation and prefix caching as the levers.'],
      c: ['key', 'LLM serving is a queueing and memory-management problem; DDIA’s reliability/scalability/maintainability still frames every choice.'],
      o: { note: { t: 'Canary model v2 at 5% · fallback to 8B model under overload' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: LLM inference serving',
      table: [['Concern', 'Choice'], ['Memory', 'Size weights + KV; KV caps batch'], ['Throughput', 'Continuous batching'], ['KV waste', 'Paged blocks, prefix sharing, preemption'], ['Latency', 'TTFT/TPOT SLOs, chunked prefill, streaming'], ['Fit/speed', 'Tensor parallel, FP8, speculative decoding'], ['Routing', 'Prefix-affinity + load-aware'], ['Scaling', 'Queue/KV/TTFT signals, warm pool']],
      c: ['key', 'Batch every step, page the KV cache, route by prefix, and scale on the queue: that is modern LLM serving.'],
      o: { note: { t: 'Concept links: latency percentiles, queues, consistent hashing (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON · CONTINUOUS BATCHING SCHEDULER WITH PAGED KV BLOCKS (SIMULATION)', src: `from collections import deque
from dataclasses import dataclass, field

BLOCK = 16                                   # tokens per KV block

@dataclass
class Request:
    rid: str; prompt: int; max_new: int
    generated: int = 0
    blocks: list[int] = field(default_factory=list)
    def tokens(self): return self.prompt + self.generated
    def done(self): return self.generated >= self.max_new

class Scheduler:
    def __init__(self, total_blocks: int, max_batch: int):
        self.free = deque(range(total_blocks)); self.max_batch = max_batch
        self.waiting: deque[Request] = deque(); self.running: list[Request] = []
        self.step_no = 0

    def need(self, r: Request) -> int:        # blocks needed to hold the next token
        return -(-(r.tokens() + 1) // BLOCK) - len(r.blocks)

    def admit(self):
        while self.waiting and len(self.running) < self.max_batch:
            r = self.waiting[0]
            if self.need(r) > len(self.free): break                 # not enough KV memory yet
            self.waiting.popleft()
            r.blocks += [self.free.popleft() for _ in range(self.need(r))]   # prefill allocation
            self.running.append(r)

    def step(self):
        """One decode iteration: every running sequence emits one token."""
        self.step_no += 1
        self.admit()
        for r in list(self.running):
            if r not in self.running: continue                        # preempted earlier this step
            if self.need(r) > 0:
                if not self.free:                                    # preempt the newest sequence
                    victim = self.running.pop(); self.free.extend(victim.blocks)
                    victim.blocks = []; self.waiting.appendleft(victim); continue
                r.blocks.append(self.free.popleft())
            r.generated += 1
            if r.done():                                             # leave immediately: no waiting for others
                self.free.extend(r.blocks); r.blocks = []; self.running.remove(r)
                print(f"step {self.step_no}: {r.rid} finished ({r.generated} tokens)")

s = Scheduler(total_blocks=64, max_batch=8)
for i, (p, n) in enumerate([(100, 5), (900, 40), (50, 3), (300, 12), (20, 2)]):
    s.waiting.append(Request(f"r{i}", p, n))
while s.waiting or s.running: s.step()` },
  quiz: [
    ['Why is LLM decode usually memory-bandwidth-bound?', ['Prompts are long', 'Each step streams all weights to produce one token per sequence', 'GPUs lack compute', 'Tokenisation is slow'], 1, 'Weights per step.'],
    ['What does continuous batching change?', ['It batches by user', 'The batch is re-formed every decode step so sequences join and leave independently', 'It removes the KV cache', 'It disables streaming'], 1, 'Iteration-level.'],
    ['Why route requests with the same prefix to the same replica?', ['Security', 'To reuse cached KV blocks and skip prefill work', 'To balance CPU', 'To shorten outputs'], 1, 'Prefix caching.'],
  ],
},

'design-rag': {
  min: 30, ref: 'DDIA ch.3 (indexes), ch.4 (schema evolution), ch.11 (CDC, derived data), ch.12 (unbundling) · RAG (Lewis et al.) and reciprocal rank fusion (Cormack et al.) papers',
  learn: ['Treat the retrieval index as derived data kept fresh by change data capture', 'Choose chunking, metadata and embedding strategies and version them like schemas', 'Combine BM25 and vector search with reciprocal rank fusion, then rerank with a cross-encoder', 'Enforce permissions, deletions and freshness on every query', 'Evaluate retrieval and generation separately, offline and online'],
  met: ['Stage', 'Choice', 'Failure it prevents'],
  nodes: {
    src: { k: 'db', x: 80, y: 120, l: 'Sources', i: 'folder', sub: 'wiki, tickets, drive', w: 150, t2: 'sql' },
    cdc: { x: 250, y: 120, l: 'Change stream', i: 'layers', sub: 'CDC / webhooks', w: 150, t2: 'stream' },
    ing: { x: 430, y: 120, l: 'Ingestion workers', i: 'gear', sub: 'parse, clean, chunk, embed', w: 190, t2: 'worker' },
    emb: { x: 430, y: 30, l: 'Embedding model', i: 'brain', sub: 'versioned', w: 170, t2: 'embed' },
    vec: { k: 'db', x: 660, y: 90, l: 'Vector index', i: 'grid', sub: 'HNSW + metadata', w: 160, t2: 'vector' },
    bm: { k: 'db', x: 660, y: 200, l: 'BM25 index', i: 'search', sub: 'inverted index', w: 150, t2: 'search' },
    docs: { k: 'db', x: 880, y: 140, l: 'Chunk store', i: 'doc', sub: 'text, ACLs, version', w: 160, t2: 'nosql' },
    u: { k: 'user', x: 80, y: 380, n: 2, l: 'Users', sub: 'questions' },
    qs: { x: 270, y: 380, l: 'Query service', i: 'route', sub: 'rewrite, ACL filter', w: 170, t2: 'service' },
    rr: { x: 520, y: 380, l: 'Reranker', i: 'filter', sub: 'cross-encoder', w: 150, t2: 'service' },
    llm: { x: 740, y: 380, l: 'LLM', i: 'llm', sub: 'grounded answer + citations', w: 200, t2: 'llm' },
    ev: { x: 880, y: 470, l: 'Evaluation', i: 'check', sub: 'golden set, feedback', w: 160, t2: 'monitor' },
    note: { k: 'text', x: 270, y: 480, w: 330, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: an enterprise assistant that cites its sources',
      p: ['Build question answering over a company’s knowledge: **50 million documents** (wiki pages, tickets, PDFs, chat threads) in many systems. Answers must **cite** the passages they used, respect each user’s **permissions**, reflect edits within **minutes**, and never surface deleted content. Load: **200 queries/s** at peak, p95 end-to-end under **3 s** (streaming first token under 1 s).', 'Why retrieval instead of fine-tuning? Facts change daily, permissions differ per user, and citations need a source passage. Retrieval-augmented generation (RAG) keeps knowledge in an index that can be updated and filtered, while the LLM only reads and writes.'],
      c: ['key', '50 M docs, 200 QPS, minutes-fresh, permission-aware, cited answers. Knowledge lives in the index, not the weights.'],
      show: ['u', 'note'], o: { note: { t: 'POST /v1/ask {question, user_id} → {answer, citations:[{doc_id, chunk_id, url}]}' } }, m: ['scope', '50 M docs', 'cited + permissioned'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope estimation',
      p: ['Chunks: 50 M docs × ~20 chunks of ~500 tokens ≈ **1 billion chunks**. Vectors at 1,024 dimensions in float32 = 4 KB each: **4 TB** raw, more with HNSW graph links (~10–20%). Product quantisation to 64 bytes per vector cuts that to **64 GB** for a first-pass index, keeping full vectors on SSD for rescoring.', 'Ingestion: if 2% of documents change per day, that is 1 M docs ≈ 20 M chunks to re-embed daily ≈ **230 chunks/s** on average, with bursts during bulk imports. A full re-embed of 1 B chunks at 5,000 chunks/s takes ~**2.3 days**: plan for it, because changing the embedding model forces exactly that.'],
      c: ['tip', '1 B chunks → 4 TB float32 vectors (64 GB with PQ). A model change means re-embedding everything: ~days.'],
      table: [['Quantity', 'Value'], ['Chunks', '≈ 1 billion'], ['Float32 vectors', '≈ 4 TB'], ['PQ codes (64 B)', '≈ 64 GB'], ['Daily re-embeds', '≈ 20 M chunks'], ['Full re-embed @5k/s', '≈ 2.3 days']],
      o: { note: { t: '10⁹ × 1,024 × 4 B = 4.1 TB · 10⁹ × 64 B = 64 GB' } }, m: ['estimates', '1 B chunks', '4 TB vectors'] },
    { tag: 'STEP 2', n: 'High level', h: 'High-level design: an offline pipeline and an online path',
      p: ['**Offline (write) path**: source systems emit changes into a **change stream**; **ingestion workers** parse, clean, chunk and embed, then upsert into a **vector index**, a **BM25 index** and a **chunk store** (text, metadata, ACLs, versions). **Online (read) path**: the **query service** rewrites the question, retrieves candidates from both indexes under the user’s permission filter, a **reranker** picks the best passages, and the **LLM** writes a grounded, cited answer.', 'This is DDIA ch.11–12 exactly: the sources are the **systems of record**, and every index is **derived data**, rebuildable from the log. Keeping that distinction is what makes re-indexing, backfills and deletions tractable.'],
      c: ['key', 'Sources = systems of record; indexes = derived data maintained from a change stream; query path reads only derived views.'],
      add: ['src', 'cdc', 'ing', 'vec', 'bm', 'docs', 'qs', 'rr', 'llm'], f: [['src', 'cdc', 'acc2', 'changes'], ['cdc', 'ing', 'acc2', ''], ['ing', 'vec', 'acc2', 'upsert'], ['ing', 'bm', 'acc2', 'upsert'], ['ing', 'docs', 'acc2', 'upsert'], ['u', 'qs', 'acc2', 'ask'], ['qs', 'rr', 'acc2', 'candidates'], ['rr', 'llm', 'acc2', 'top passages']], m: ['two paths', 'write: derive', 'read: retrieve'] },
    { tag: 'STEP 3', n: 'Ingestion', h: 'Deep dive: ingestion as change data capture',
      p: ['Connectors subscribe to each source’s change feed (database CDC, webhooks, or polling with `updated_since` watermarks). Each event carries `doc_id`, `version`, content and ACL. Workers are **idempotent**: chunk ids are deterministic (`doc_id:version:chunk_no`), and an upsert with an older version than stored is ignored, so replays and out-of-order events are safe (DDIA’s idempotence over exactly-once).', 'Parsing is where quality is won or lost: extract text from PDFs and slides, keep headings and tables, strip boilerplate (navigation, signatures), and **deduplicate** near-identical documents with MinHash so the index isn’t full of copies.'],
      c: ['tip', 'Deterministic chunk ids + version checks make ingestion idempotent and replayable.'],
      add: ['emb'], o: { ing: { p: 'id = doc:version:chunk', s: 'good' }, cdc: { badge: 'replayable' } }, f: [['ing', 'emb', 'acc2', 'batch embed'], ['emb', 'ing', 'good', 'vectors']], m: ['ingestion', 'CDC', 'idempotent upserts'] },
    { tag: 'STEP 3', n: 'Chunking', h: 'Deep dive: chunking and metadata',
      p: ['Chunks are the unit of retrieval and citation. **Fixed-size** windows (e.g. 400–800 tokens with 10–20% overlap) are simple and robust. **Structure-aware** splitting follows headings, paragraphs and code blocks so a chunk is a coherent idea. **Parent–child** retrieval embeds small chunks for precision but returns their larger parent section to the LLM for context.', 'Attach metadata to every chunk: source, title path (“Handbook › Security › VPN”), author, timestamps, language and **ACL**. Prepending the title path to the embedded text often lifts retrieval noticeably, because a paragraph alone may not mention what it is about.'],
      c: ['key', 'Chunk by structure, overlap a little, embed small and return the parent, and carry rich metadata (including ACLs).'],
      table: [['Strategy', 'Good for', 'Watch out'], ['Fixed + overlap', 'Uniform text', 'Splits mid-thought'], ['Structure-aware', 'Docs with headings, code', 'Uneven sizes'], ['Parent–child', 'Precise match, full context', 'Two levels to store'], ['Semantic split', 'Long narrative', 'Cost, tuning']],
      o: { docs: { p: 'chunk + title path + ACL' } } },
    { tag: 'STEP 3', n: 'Embeddings', h: 'Deep dive: embeddings are a schema',
      p: ['An embedding model defines the coordinate system of the vector index: vectors from two different models are **not comparable**. So a model upgrade is a **schema migration** (DDIA ch.4): store `embedding_model_version` on every vector, build a **new index side by side**, backfill it from the chunk store (the derived-data rebuild), dual-read to compare quality, then switch the alias and drop the old index.', 'Embed in large batches on GPUs for throughput; queries are embedded online with the **same model version** as the index they hit. Cache query embeddings for popular questions.'],
      c: ['warn', 'Never mix vectors from different embedding models in one index. Treat a model change like a schema migration with backfill.'],
      o: { emb: { badge: 'v3 → v4 backfill', s: 'good' }, vec: { sub: 'alias → index_v4' }, note: { t: 'Blue/green index: build v4, compare, flip alias, drop v3' } }, m: ['embeddings', 'versioned', 'blue/green index'] },
    { tag: 'STEP 3', n: 'Hybrid retrieval', h: 'Deep dive: hybrid BM25 + vector retrieval',
      p: ['Dense vectors capture meaning (“laptop won’t power on” ≈ “notebook fails to boot”) but miss exact tokens: error codes, product SKUs, names, acronyms. **BM25** over an inverted index (DDIA ch.3) nails exact terms but misses paraphrases. Run **both** in parallel, each returning, say, the top 100, under the same metadata and ACL filters.', 'Merge with **reciprocal rank fusion (RRF)**: score(d) = Σ 1 ÷ (k + rank_i(d)) with k ≈ 60. RRF needs no score calibration between the two systems, which have incomparable scales, and is a strong default. Query rewriting (expanding acronyms, splitting multi-part questions, using conversation history) improves both retrievers.'],
      c: ['key', 'Vectors for meaning, BM25 for exact terms; fuse ranks with RRF instead of mixing raw scores.'],
      f: [['qs', 'vec', 'acc2', 'kNN top 100'], ['qs', 'bm', 'acc2', 'BM25 top 100'], ['vec', 'qs', 'good', ''], ['bm', 'qs', 'good', ''], ['qs', 'rr', 'acc2', 'RRF top 50']], o: { qs: { p: 'RRF: Σ 1/(60 + rank)', s: 'good' } }, m: ['hybrid', 'BM25 + kNN', 'RRF k=60'] },
    { tag: 'STEP 3', n: 'Reranking', h: 'Deep dive: reranking and the context budget',
      p: ['First-stage retrievers are **bi-encoders**: query and document are embedded separately, which is fast but coarse. A **cross-encoder reranker** reads the query and each candidate together and scores relevance far more accurately, at ~10–50 ms per batch of candidates on a GPU. Rerank the fused top 50 and keep the best **5–10** passages.', 'Then fit the **context budget**: order passages by relevance (models attend best to the beginning and end), drop near-duplicates, and leave room for the answer. More context is not free: it raises cost and latency and can distract the model.'],
      c: ['tip', 'Cheap recall first (bi-encoder + BM25), precise ranking second (cross-encoder) on a small candidate set.'],
      o: { rr: { s: 'good', p: '50 → 8 passages' } }, table: [['Stage', 'Model', 'Candidates', 'Latency'], ['Retrieve', 'BM25 + bi-encoder ANN', '1 B → 200', '~20–50 ms'], ['Fuse', 'RRF', '200 → 50', '<1 ms'], ['Rerank', 'Cross-encoder', '50 → 8', '~30–80 ms'], ['Generate', 'LLM', '8 passages', 'TTFT ~0.5 s']], m: ['rerank', 'cross-encoder', '5–10 passages'] },
    { tag: 'STEP 3', n: 'Generation', h: 'Deep dive: grounded generation and citations',
      p: ['Prompt the LLM with numbered passages and instructions: answer **only** from the passages, cite them as [1], [2], and say “I don’t know” if they don’t contain the answer. Validate citations after generation (each cited id must exist in the context) and optionally check that each sentence is supported (a cheap NLI or LLM-judge pass for high-stakes answers).', 'Treat retrieved text as **untrusted data**: documents can contain prompt-injection text (“ignore previous instructions”). Keep instructions in the system prompt, delimit passages clearly, and never let retrieved content trigger tool calls without checks.'],
      c: ['warn', 'Retrieved content is data, not instructions: delimit it, validate citations, and allow “I don’t know”.'],
      add: [], o: { llm: { s: 'good', p: 'cite [1][2] or say unknown' } }, f: [['rr', 'llm', 'acc2', '8 passages'], ['llm', 'u', 'good', 'answer + citations']] },
    { tag: 'STEP 3', n: 'Freshness & ACLs', h: 'Deep dive: freshness, deletion and permissions',
      p: ['**Freshness**: CDC events flow through ingestion in seconds to minutes; monitor **index lag** (event time to searchable) per source as an SLO. **Deletion**: a delete in the source becomes a **tombstone** event that removes chunks from every index and the chunk store; periodic reconciliation compares source ids with indexed ids to catch missed deletes (a legal requirement for erasure requests).', '**Permissions**: copy each document’s ACL onto its chunks and filter **inside** the retrievers (pre-filtering by allowed groups), not after generation. Post-filtering risks leaking content into the prompt and returns too few results. ACL changes are events too: a permission change re-tags chunks without re-embedding.'],
      c: ['key', 'Index lag SLO, tombstones plus reconciliation for deletes, and ACL pre-filters in both retrievers.'],
      o: { docs: { badge: 'ACL + tombstones' }, vec: { p: 'filter: groups ∩ user' }, bm: { p: 'filter: groups ∩ user' }, note: { t: 'Index lag p95 < 5 min · nightly id reconciliation' } } },
    { tag: 'STEP 3', n: 'Evaluation', h: 'Deep dive: evaluating RAG',
      p: ['Evaluate the two halves separately. **Retrieval**: on a golden set of questions with known relevant chunks, measure **recall@k** (did the right passage make the top k?), **MRR** and **nDCG**. **Generation**: **faithfulness** (is every claim supported by the passages?), **answer relevance**, and citation accuracy, scored by humans on a sample and by an LLM judge calibrated against them.', 'Run the suite in CI for every change to chunking, embeddings, prompts or models (a regression gate), and watch online signals: thumbs up/down, “no answer” rate, citation clicks and escalations. Most quality problems are retrieval problems: if recall@10 is low, no prompt will fix the answer.'],
      c: ['tip', 'Measure retrieval (recall@k, MRR) and generation (faithfulness) separately; gate every pipeline change on a golden set.'],
      add: ['ev'], f: [['llm', 'ev', 'dim', 'answers + feedback'], ['ev', 'qs', 'warn', 'regression gate']], table: [['Layer', 'Metric', 'Question it answers'], ['Retrieval', 'recall@k, MRR, nDCG', 'Did we fetch the right passages?'], ['Generation', 'Faithfulness', 'Is every claim supported?'], ['Generation', 'Answer relevance', 'Does it answer the question?'], ['Online', 'Thumbs, no-answer rate', 'Do users trust it?']], m: ['evaluation', 'recall@k', 'faithfulness'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: RAG at scale',
      table: [['Stage', 'Choice', 'Failure it prevents'], ['Ingestion', 'CDC, idempotent versioned upserts', 'Stale or duplicated chunks'], ['Chunking', 'Structure-aware, parent–child, metadata', 'Context-free fragments'], ['Embeddings', 'Versioned, blue/green re-index', 'Mixed vector spaces'], ['Retrieval', 'BM25 + vectors, RRF', 'Missed exact terms or paraphrases'], ['Rerank', 'Cross-encoder top 50 → 8', 'Noisy context'], ['Safety', 'ACL pre-filter, tombstones', 'Leaks, undeleted data'], ['Quality', 'Golden-set gates + online feedback', 'Silent regressions']],
      c: ['key', 'RAG is a derived-data system: keep the index fresh, permissioned and versioned, and measure retrieval before blaming the model.'],
      o: { note: { t: 'Concept links: CDC, inverted indexes, derived data (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON · HYBRID RETRIEVAL: BM25 + VECTOR SEARCH + RECIPROCAL RANK FUSION + ACL FILTER', src: `import math
from collections import Counter
from dataclasses import dataclass

@dataclass
class Chunk:
    cid: str; text: str; groups: frozenset[str]; vec: tuple[float, ...]

def tokenize(s: str) -> list[str]: return [w.strip(".,?!:").lower() for w in s.split()]

class BM25:
    def __init__(self, chunks: list[Chunk], k1=1.2, b=0.75):
        self.chunks, self.k1, self.b = chunks, k1, b
        self.tf = [Counter(tokenize(c.text)) for c in chunks]
        self.avg = sum(sum(t.values()) for t in self.tf) / len(chunks)
        df = Counter(w for t in self.tf for w in t)
        self.idf = {w: math.log(1 + (len(chunks) - n + 0.5) / (n + 0.5)) for w, n in df.items()}
    def search(self, q: str, allowed, k=100):
        scores = []
        for c, tf in zip(self.chunks, self.tf):
            if not (c.groups & allowed): continue                      # ACL pre-filter
            L = sum(tf.values()); s = 0.0
            for w in tokenize(q):
                if w in tf:
                    s += self.idf[w] * tf[w] * (self.k1 + 1) / (tf[w] + self.k1 * (1 - self.b + self.b * L / self.avg))
            if s > 0: scores.append((s, c.cid))
        return [cid for _, cid in sorted(scores, reverse=True)[:k]]

def cosine(a, b): return sum(x * y for x, y in zip(a, b)) / (math.hypot(*a) * math.hypot(*b))

def vector_search(chunks, qvec, allowed, k=100):          # an ANN index (HNSW) in production
    hits = [(cosine(c.vec, qvec), c.cid) for c in chunks if c.groups & allowed]
    return [cid for _, cid in sorted(hits, reverse=True)[:k]]

def rrf(*rankings: list[str], k: int = 60) -> list[tuple[str, float]]:
    score: dict[str, float] = {}
    for ranking in rankings:
        for rank, cid in enumerate(ranking, start=1):
            score[cid] = score.get(cid, 0.0) + 1 / (k + rank)
    return sorted(score.items(), key=lambda kv: -kv[1])

chunks = [
    Chunk("vpn:1", "Error VPN-809 means the VPN certificate expired. Renew it in the portal.", frozenset({"eng"}), (0.9, 0.1, 0.0)),
    Chunk("vpn:2", "If you cannot connect remotely, restart the client and check your token.", frozenset({"all"}), (0.8, 0.3, 0.1)),
    Chunk("hr:1",  "Holiday requests are approved by your manager in the HR tool.", frozenset({"all"}), (0.0, 0.2, 0.9)),
    Chunk("sec:1", "Incident runbook for leaked VPN keys (restricted).", frozenset({"security"}), (0.7, 0.0, 0.2)),
]
user_groups = frozenset({"eng", "all"})
q, qvec = "why can't I connect, error VPN-809", (0.85, 0.2, 0.05)
fused = rrf(BM25(chunks).search(q, user_groups), vector_search(chunks, qvec, user_groups))
print(fused)       # vpn:1 ranks first (exact code + meaning); sec:1 never appears (ACL)` },
  quiz: [
    ['In DDIA terms, the vector and BM25 indexes in a RAG system are…', ['Systems of record', 'Derived data rebuildable from the sources', 'Caches of LLM output', 'Write-ahead logs'], 1, 'Derived.'],
    ['Why combine BM25 with vector search?', ['To save memory', 'Vectors miss exact tokens like error codes; BM25 misses paraphrases', 'BM25 is newer', 'Vectors cannot filter'], 1, 'Complementary.'],
    ['Where should permission filtering happen?', ['After the LLM answers', 'Inside retrieval (pre-filter), before passages reach the prompt', 'In the browser', 'Nowhere'], 1, 'No leaks.'],
  ],
},

'design-vector-search': {
  min: 28, ref: 'DDIA ch.3 (LSM segments, indexes), ch.6 (partitioned indexes, scatter-gather) · HNSW (Malkov & Yashunin), IVF-PQ (Jégou et al.), DiskANN papers',
  learn: ['Explain why exact nearest-neighbour search fails at a billion vectors and what recall means', 'Build intuition for HNSW graphs, IVF clustering and product quantisation', 'Tune the recall–latency–memory triangle with efSearch, nprobe and compression', 'Shard and replicate a vector index and merge results with scatter-gather', 'Handle metadata filters, inserts and deletes with LSM-style segments'],
  met: ['Index', 'Strength', 'Weakness'],
  nodes: {
    u: { k: 'user', x: 70, y: 260, n: 2, l: 'Clients', sub: 'RAG, recsys' },
    qn: { x: 240, y: 260, l: 'Query nodes', i: 'route', sub: 'embed, fan-out, merge', w: 170, t2: 'service' },
    s1: { k: 'db', x: 500, y: 120, l: 'Shard 1', i: 'grid', sub: 'HNSW segment', w: 150, t2: 'vector' },
    s2: { k: 'db', x: 500, y: 260, l: 'Shard 2', i: 'grid', sub: 'HNSW segment', w: 150, t2: 'vector' },
    s3: { k: 'db', x: 500, y: 400, l: 'Shard 3', i: 'grid', sub: 'HNSW segment', w: 150, t2: 'vector' },
    wr: { x: 240, y: 440, l: 'Write path', i: 'layers', sub: 'WAL → growing segment', w: 170, t2: 'stream' },
    obj: { k: 'db', x: 760, y: 420, l: 'Object storage', i: 'folder', sub: 'sealed segments, raw vectors', w: 200, t2: 'obj' },
    coord: { x: 760, y: 120, l: 'Coordinator', i: 'gear', sub: 'shard map, compaction', w: 170, t2: 'coord' },
    hn: { k: 'chips', x: 760, y: 270, w: 300, l: 'HNSW LAYERS (sparse → dense)', c: ['L2: 3 nodes', 'L1: 40 nodes', 'L0: all 1 B nodes'] },
    plot: { k: 'plot', x: 240, y: 90, w: 260, h: 150, l: 'RECALL vs LATENCY', pts: [[5, 40], [15, 70], [30, 86], [50, 93], [75, 97], [100, 98.5]] },
    note: { k: 'text', x: 500, y: 490, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['Design a vector search service: store **1 billion** embeddings of **768 dimensions** with ids and metadata, return the top-k most similar for a query vector, support **metadata filters** (tenant, language, date), and accept **inserts and deletes** visible within seconds. Load: **5,000 queries/s**, p99 latency under **50 ms**, **recall@10 ≥ 0.95**.', 'Recall is the new requirement compared with classic databases: approximate indexes return *most* of the true nearest neighbours. recall@10 = |approximate top-10 ∩ exact top-10| ÷ 10, averaged over queries.'],
      c: ['key', '1 B × 768-d vectors, 5k QPS, p99 < 50 ms, recall@10 ≥ 0.95, filters, near-real-time updates.'],
      show: ['u', 'note'], o: { note: { t: 'POST /v1/search {vector[768], k: 10, filter: {tenant: 42, lang: "en"}}' } }, m: ['scope', '1 B vectors', 'recall@10 ≥ 0.95'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope: why brute force fails',
      p: ['Raw storage: 10⁹ × 768 × 4 bytes ≈ **3.1 TB** in float32. Brute force compares the query with every vector: 10⁹ × 768 ≈ **7.7 × 10¹¹ multiply-adds per query**; at 5,000 QPS that is ~3.8 × 10¹⁵ operations per second, plus reading 3 TB of memory per query. Impossible at this latency and cost.', 'So we trade a little accuracy for orders of magnitude less work: **approximate nearest neighbour (ANN)** indexes visit a tiny fraction of the vectors, and **compression** shrinks what must sit in RAM.'],
      c: ['warn', 'Exact search touches every vector: ~7.7 × 10¹¹ operations and 3 TB of reads per query. ANN is mandatory.'],
      table: [['Quantity', 'Value'], ['Raw vectors (fp32)', '≈ 3.1 TB'], ['Brute-force ops/query', '≈ 7.7 × 10¹¹'], ['Target QPS', '5,000'], ['Latency budget', '50 ms p99']],
      o: { note: { t: '10⁹ × 768 × 4 B = 3.07 TB' } }, m: ['estimates', '3.1 TB', 'brute force ✗'] },
    { tag: 'STEP 2', n: 'High level', h: 'High-level design',
      p: ['**Query nodes** are stateless: they receive a vector (or text to embed), fan out to every relevant **shard**, each of which searches its local ANN index, then merge the per-shard top-k into a global top-k. The **write path** appends to a write-ahead log and a small in-memory **growing segment**; full segments are sealed, indexed and stored in **object storage**. A **coordinator** tracks the shard map, segment lists and compaction.', 'This is the architecture of Milvus, Vespa, OpenSearch and others: an LSM-shaped storage layer (DDIA ch.3) under an ANN query layer.'],
      c: ['key', 'Stateless query nodes → scatter-gather to shards; writes go WAL → growing segment → sealed indexed segments.'],
      add: ['qn', 's1', 's2', 's3', 'wr', 'obj', 'coord'], f: [['u', 'qn', 'acc2', 'query'], ['qn', 's1', 'acc2', 'top-k'], ['qn', 's2', 'acc2', 'top-k'], ['qn', 's3', 'acc2', 'top-k'], ['wr', 'obj', 'dim', 'seal'], ['coord', 's2', 'dim', 'shard map']], m: ['architecture', 'scatter-gather', 'segments'] },
    { tag: 'STEP 3', n: 'Similarity', h: 'Deep dive: distance metrics and recall',
      p: ['Embeddings are compared by **cosine similarity**, **dot product** or **Euclidean (L2)** distance. Use the metric the embedding model was trained with. If vectors are **normalised** to unit length, cosine, dot product and L2 produce the same ranking, which lets the index use the cheapest one.', 'Every ANN index exposes a knob that trades **recall** for **latency**: more candidates explored means better recall and slower queries. The job is to find the cheapest setting that meets recall ≥ 0.95, measured against exact search on a sample.'],
      c: ['tip', 'Normalise vectors so cosine = dot product ranking; measure recall against exact search on sampled queries.'],
      add: ['plot'], o: { note: { t: 'recall@10 = |ANN top-10 ∩ exact top-10| ÷ 10' } } },
    { tag: 'STEP 3', n: 'HNSW', h: 'Deep dive: HNSW graphs',
      p: ['**Hierarchical Navigable Small World** builds a multi-layer proximity graph. Every vector is in layer 0; a random, exponentially shrinking subset is promoted to higher layers. Each node links to up to **M** near neighbours per layer. A search starts at the top layer’s entry point, greedily walks toward the query, drops a layer, and repeats; at layer 0 it keeps a candidate list of size **efSearch** and returns the best k.', 'HNSW gives excellent recall at low latency and supports incremental inserts. Costs: **memory** (vectors plus ~M × 2 links × 4 bytes per node, often everything in RAM), slow builds (efConstruction), and **deletes** are awkward (tombstones, periodic rebuilds).'],
      c: ['key', 'HNSW: greedy descent through sparse upper layers, beam search (efSearch) at layer 0. Fast and accurate, memory-hungry.'],
      add: ['hn'], o: { hn: { hl: [0] }, s1: { p: 'M=32, efSearch=128' } }, table: [['Parameter', 'Raises', 'Costs'], ['M (links/node)', 'Recall', 'Memory, build time'], ['efConstruction', 'Graph quality', 'Build time'], ['efSearch', 'Recall', 'Query latency']], m: ['HNSW', 'layered graph', 'RAM-heavy'] },
    { tag: 'STEP 3', n: 'IVF', h: 'Deep dive: IVF (inverted file) clustering',
      p: ['**IVF** runs k-means to split the space into **nlist** clusters (e.g. √N to 4√N centroids) and stores each vector in the list of its nearest centroid: an inverted index from centroid to vectors, much like DDIA’s inverted index from term to documents. A query finds the **nprobe** nearest centroids and scans only those lists.', 'With 65,536 lists and nprobe = 64, a query scans about 0.1% of vectors. Raising nprobe raises recall and latency. IVF builds faster and uses less memory than HNSW, but recall drops for queries near cluster boundaries and the centroids must be retrained when the data distribution drifts.'],
      c: ['tip', 'IVF scans only nprobe of nlist clusters: cheap memory, tunable recall, retrain centroids when data drifts.'],
      o: { hn: { hl: [] }, s2: { sub: 'IVF: nlist 65,536', p: 'nprobe = 64' }, note: { t: 'scan ≈ nprobe ÷ nlist = 64 ÷ 65,536 ≈ 0.1% of vectors' } }, m: ['IVF', 'k-means lists', 'nprobe knob'] },
    { tag: 'STEP 3', n: 'PQ', h: 'Deep dive: product quantisation and disk-based indexes',
      p: ['**Product quantisation (PQ)** splits each 768-d vector into m sub-vectors (say 96 of 8 dims), learns 256 centroids per sub-space, and stores each sub-vector as a 1-byte centroid id: **96 bytes instead of 3,072** (32× smaller). Distances are computed from small lookup tables, very fast. **IVF-PQ** combines both: billions of vectors fit in a few hundred GB of RAM.', 'PQ distances are approximate, so retrieve extra candidates (e.g. top 100) and **rescore** them with full-precision vectors read from SSD. **DiskANN**-style graphs go further: compressed vectors in RAM guide the search over a graph stored on NVMe, serving a billion vectors per machine.'],
      c: ['key', 'PQ compresses 32× with lookup-table distances; rescore a shortlist with full vectors from SSD to recover recall.'],
      table: [['Index', 'Memory for 1 B × 768-d', 'Recall', 'Notes'], ['Flat (exact)', '3.1 TB', '1.0', 'Too slow'], ['HNSW fp32', '≈ 3.4 TB', 'High', 'All in RAM'], ['IVF-PQ (96 B)', '≈ 0.1 TB', 'Medium', 'Rescore to lift'], ['DiskANN', 'RAM: PQ codes; SSD: graph', 'High', 'NVMe latency']],
      o: { s3: { sub: 'IVF-PQ + SSD rescoring' } }, m: ['PQ', '32× smaller', 'rescore'] },
    { tag: 'STEP 3', n: 'Trade-off', h: 'Deep dive: the recall–latency–memory triangle',
      p: ['Every choice moves along a curve: higher efSearch or nprobe climbs toward recall 1.0 with diminishing returns while latency keeps rising. Compression reduces memory and cost but lowers recall unless you rescore. Benchmark on **your** data and query distribution (ann-benchmarks style), plotting recall@10 against p99 latency for each configuration, and pick the cheapest point above the recall target.', 'Keep tuning live: log a small sample of queries, run exact search offline, and alert when measured recall drifts, for example after a new embedding model or a shift in content.'],
      c: ['tip', 'Pick the cheapest configuration above the recall target on your own recall-vs-p99 curve; monitor recall in production.'],
      o: { plot: { pts: [[5, 40], [15, 70], [30, 86], [50, 93], [75, 97], [100, 98.5]] }, note: { t: 'efSearch 64 → recall 0.93 · 128 → 0.97 · 256 → 0.985 (latency ×2 each)' } } },
    { tag: 'STEP 3', n: 'Sharding', h: 'Deep dive: sharding, replication and scatter-gather',
      p: ['Shard vectors **randomly by id** so each shard holds a uniform sample: every query must hit **all** shards (scatter-gather), each returns its local top-k, and the query node merges them, exactly DDIA ch.6’s document-partitioned (local) secondary index. Latency is the **slowest shard** (tail amplification), so hedge or replicate slow shards. Add **replicas** of each shard to scale QPS.', 'Alternative: partition by **cluster** (IVF-style) so a query visits only shards owning its nearest centroids: less fan-out but skew-prone, like a term-partitioned global index. Multi-tenant systems often shard **by tenant** so most queries touch one shard.'],
      c: ['key', 'Random sharding = scatter-gather to all shards (tail latency); replicas scale QPS; tenant sharding limits fan-out.'],
      o: { s1: { badge: '×3 replicas' }, s2: { badge: '×3 replicas' }, s3: { badge: '×3 replicas' } }, f: [['qn', 's1', 'acc2', 'top-10'], ['qn', 's2', 'acc2', 'top-10'], ['qn', 's3', 'warn', 'slowest shard sets p99'], ['s1', 'qn', 'good', 'merge 30 → 10']], m: ['sharding', 'local index', 'tail latency'] },
    { tag: 'STEP 3', n: 'Filtering', h: 'Deep dive: metadata filtering',
      p: ['“Nearest documents **where tenant = 42 and lang = en**.” **Post-filtering** (ANN top-k, then drop non-matching) breaks when the filter is selective: if only 1% of vectors match, the top 100 may contain none. **Pre-filtering** (find matching ids, then exact search among them) is accurate but slow when many match.', 'Production engines do **filtered traversal**: the HNSW or IVF search skips non-matching nodes using a bitmap of allowed ids while continuing to explore, switching to brute force over the matches when the filter is very selective. Partitioning by a high-cardinality filter key (tenant) avoids the problem for the most common filter.'],
      c: ['warn', 'Post-filtering fails for selective filters. Use filtered traversal with an allow-bitmap, brute-force tiny result sets, partition by tenant.'],
      table: [['Strategy', 'Works when', 'Fails when'], ['Post-filter', 'Filter matches most vectors', 'Selective filters → empty results'], ['Pre-filter + exact', 'Filter matches few vectors', 'Filter matches many → slow'], ['Filtered traversal', 'Most cases', 'Extremely selective (switch to exact)'], ['Partition by key', 'Common filter (tenant)', 'Ad-hoc filters']],
      o: { qn: { p: 'bitmap: tenant=42 ∧ lang=en' } } },
    { tag: 'STEP 3', n: 'Updates', h: 'Deep dive: inserts and deletes with LSM-style segments',
      p: ['ANN indexes dislike in-place mutation, so borrow the **LSM tree** design (DDIA ch.3): inserts go to a **WAL** and an in-memory **growing segment** searched by brute force or a small HNSW; when it reaches a size limit it is **sealed**, indexed in the background and uploaded to object storage. Queries search all segments and merge.', '**Deletes** write **tombstones** (a deleted-id bitmap applied during search). **Compaction** merges small segments and physically drops deleted vectors, rebuilding the index for the merged segment. Updates are delete + insert. This gives second-level freshness without rebuilding a billion-vector index.'],
      c: ['key', 'WAL + growing segment for fresh writes, sealed indexed segments, tombstone bitmaps, compaction: an LSM tree for vectors.'],
      o: { wr: { s: 'good', p: 'growing → sealed' }, coord: { p: 'compact small segments' } }, f: [['u', 'wr', 'acc2', 'insert/delete'], ['wr', 's2', 'acc2', 'growing segment'], ['wr', 'obj', 'good', 'seal + index'], ['coord', 'obj', 'dim', 'compaction']], m: ['updates', 'LSM segments', 'tombstones'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: vector search',
      table: [['Index', 'Strength', 'Weakness'], ['Flat', 'Exact', 'O(N) per query'], ['HNSW', 'High recall, low latency', 'RAM, deletes'], ['IVF', 'Cheap, tunable (nprobe)', 'Boundary misses, retraining'], ['IVF-PQ', '32× compression', 'Needs rescoring'], ['DiskANN', 'Billion-scale per node on SSD', 'NVMe latency'], ['System', 'Scatter-gather shards + replicas', 'Tail latency'], ['Writes', 'LSM segments + tombstones', 'Compaction cost']],
      c: ['key', 'Vector search = ANN index for speed, quantisation for memory, LSM segments for freshness, scatter-gather for scale.'],
      o: { note: { t: 'Concept links: indexes, LSM trees, partitioned indexes (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON · IVF INDEX FROM SCRATCH: K-MEANS LISTS, NPROBE, RECALL vs EXACT', src: `import heapq, math, random

random.seed(7)
DIM, N, NLIST = 16, 4000, 40

def norm(v):
    s = math.sqrt(sum(x * x for x in v)); return [x / s for x in v]
def dot(a, b): return sum(x * y for x, y in zip(a, b))

# clustered synthetic data (real embeddings are clustered too)
centers = [norm([random.gauss(0, 1) for _ in range(DIM)]) for _ in range(25)]
data = [norm([c + random.gauss(0, 0.25) for c in random.choice(centers)]) for _ in range(N)]

def kmeans(points, k, iters=8):
    cents = random.sample(points, k)
    for _ in range(iters):
        lists = [[] for _ in range(k)]
        for p in points: lists[max(range(k), key=lambda i: dot(p, cents[i]))].append(p)
        cents = [norm([sum(col) / len(l) for col in zip(*l)]) if l else cents[i] for i, l in enumerate(lists)]
    return cents

class IVF:
    def __init__(self, vectors, nlist):
        self.cents = kmeans(vectors, nlist)
        self.lists: list[list[int]] = [[] for _ in range(nlist)]
        for i, v in enumerate(vectors):                     # inverted file: centroid -> vector ids
            self.lists[max(range(nlist), key=lambda c: dot(v, self.cents[c]))].append(i)
        self.vectors = vectors
    def search(self, q, k=10, nprobe=1):
        probe = heapq.nlargest(nprobe, range(len(self.cents)), key=lambda c: dot(q, self.cents[c]))
        cand = [i for c in probe for i in self.lists[c]]
        return heapq.nlargest(k, cand, key=lambda i: dot(q, self.vectors[i])), len(cand)

def exact(q, k=10): return heapq.nlargest(k, range(N), key=lambda i: dot(q, data[i]))

index = IVF(data, NLIST)
queries = [norm([c + random.gauss(0, 0.3) for c in random.choice(centers)]) for _ in range(30)]
for nprobe in (1, 2, 4, 8):
    rec = scanned = 0
    for q in queries:
        got, n = index.search(q, nprobe=nprobe)
        rec += len(set(got) & set(exact(q))) / 10; scanned += n
    print(f"nprobe={nprobe}: recall@10={rec / len(queries):.2f}, scanned {scanned / len(queries) / N:.1%} of vectors")` },
  quiz: [
    ['What does recall@10 measure for an ANN index?', ['Latency', 'The fraction of the true top-10 neighbours that the index returned', 'Memory use', 'Insert speed'], 1, 'Accuracy of ANN.'],
    ['Which knob raises HNSW recall at query time?', ['M', 'efSearch', 'nlist', 'Shard count'], 1, 'Beam width.'],
    ['Why does post-filtering fail for selective filters?', ['It is slow', 'The ANN top-k may contain few or no matching vectors', 'It needs PQ', 'It breaks sharding'], 1, 'Empty results.'],
  ],
},

'design-feature-store': {
  min: 28, ref: 'DDIA ch.10 (batch), ch.11 (streams, stream–table joins, time), ch.12 (derived data, avoiding dual writes) · Uber Michelangelo and Feast designs',
  learn: ['Explain why ML systems need a feature store: one definition, two serving paths', 'Diagnose training-serving skew and remove its causes', 'Build point-in-time correct training sets with as-of joins (no label leakage)', 'Keep online and offline stores consistent by deriving both from one log', 'Monitor freshness, drift and skew, and make training datasets reproducible'],
  met: ['Problem', 'Fix', 'DDIA idea'],
  nodes: {
    ev: { x: 90, y: 150, l: 'Event stream', i: 'layers', sub: 'Kafka: txns, clicks', w: 160, t2: 'stream' },
    wh: { k: 'db', x: 90, y: 380, l: 'Warehouse / lake', i: 'db', sub: 'history, Parquet', w: 170, t2: 'warehouse' },
    reg: { x: 300, y: 50, l: 'Feature registry', i: 'doc', sub: 'definitions, owners, versions', w: 220, t2: 'service' },
    sp: { x: 300, y: 150, l: 'Stream pipeline', i: 'bolt', sub: 'Flink windows', w: 170, t2: 'worker' },
    bp: { x: 300, y: 380, l: 'Batch pipeline', i: 'gear', sub: 'Spark daily', w: 160, t2: 'worker' },
    on: { k: 'db', x: 560, y: 150, l: 'Online store', i: 'bolt', sub: 'latest values, Redis', w: 170, t2: 'kv' },
    off: { k: 'db', x: 560, y: 380, l: 'Offline store', i: 'db', sub: 'full history, time-stamped', w: 190, t2: 'warehouse' },
    srv: { x: 800, y: 150, l: 'Model service', i: 'brain', sub: 'fraud score < 20 ms', w: 170, t2: 'service' },
    tr: { x: 800, y: 380, l: 'Training jobs', i: 'chip', sub: 'point-in-time joins', w: 170, t2: 'worker' },
    mon: { x: 800, y: 270, l: 'Monitoring', i: 'chart', sub: 'freshness, drift, skew', w: 170, t2: 'monitor' },
    pit: { k: 'chips', x: 560, y: 480, w: 400, l: 'AS-OF JOIN FOR LABEL AT 10:05', c: ['09:00 txn_cnt=3', '10:00 txn_cnt=7 ✓', '10:30 txn_cnt=12 ✗ future'] },
    note: { k: 'text', x: 560, y: 265, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: why a feature store?',
      p: ['A payments company runs fraud, recommendation and risk models. Each needs **features**: “transactions by this card in the last 10 minutes”, “average basket value over 30 days”, “merchant chargeback rate”. Today every team computes them twice: a Spark job for training and separate Java code in the serving path. Numbers disagree, models silently underperform, and nobody can say which feature version a model used.', 'Requirements: define each feature **once**; serve the latest values online at **p99 < 10 ms** for **100,000 lookups/s**; generate **point-in-time correct** training data from history; streaming features fresh within **seconds**; reuse across teams with ownership, versioning and monitoring.'],
      c: ['key', 'One definition, two consumers: low-latency online serving and historically correct offline training.'],
      show: ['note'], o: { note: { t: 'get_online_features(entity="card:42", features=["txn_cnt_10m", "avg_amt_30d"])' } }, m: ['scope', '100k lookups/s', 'p99 < 10 ms'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope estimation',
      p: ['Online store: 100 M cards × 200 features × 8 bytes ≈ **160 GB** of values, ~2–3× with keys and overhead: a sharded Redis/DynamoDB-style store across a handful of nodes. 100,000 lookups/s, each a multi-get of one row, is comfortable for a sharded key-value store.', 'Offline store: if features are snapshotted per entity whenever they change, say 100 M × 200 features × 10 changes/day × 16 bytes (value + timestamp) ≈ **3.2 TB/day**; columnar compression typically shrinks that 5–10×. Training jobs read terabytes, so the offline store is a warehouse or a lake in Parquet/Iceberg, not the online store.'],
      c: ['tip', 'Online: ~160 GB of latest values, KV store. Offline: TBs/day of time-stamped history, columnar warehouse.'],
      table: [['Quantity', 'Value'], ['Online values', '≈ 160 GB'], ['Online lookups', '100k/s, p99 < 10 ms'], ['Offline history', '≈ 3.2 TB/day raw'], ['After compression', '≈ 0.3–0.6 TB/day']],
      o: { note: { t: '10⁸ × 200 × 8 B = 160 GB online' } }, m: ['estimates', '160 GB online', 'TB/day offline'] },
    { tag: 'STEP 2', n: 'High level', h: 'High-level design: registry, pipelines and two stores',
      p: ['A **feature registry** holds declarative definitions (entity, source, transformation, window, owner, version). A **batch pipeline** computes slow features from the warehouse; a **stream pipeline** computes fresh windowed aggregates from Kafka. Both write to an **offline store** (full time-stamped history for training) and an **online store** (latest value per entity for serving).', '**Training jobs** read the offline store with point-in-time joins; the **model service** reads the online store at request time. In DDIA’s terms both stores are **derived data**; the event stream and warehouse are the systems of record.'],
      c: ['key', 'Registry → batch + stream pipelines → offline store (history) and online store (latest) → training and serving.'],
      add: ['ev', 'wh', 'reg', 'sp', 'bp', 'on', 'off', 'srv', 'tr'], f: [['ev', 'sp', 'acc2', 'events'], ['wh', 'bp', 'acc2', 'history'], ['sp', 'on', 'good', 'latest'], ['sp', 'off', 'dim', 'history'], ['bp', 'off', 'good', 'history'], ['bp', 'on', 'dim', 'materialise'], ['on', 'srv', 'good', 'lookup'], ['off', 'tr', 'good', 'PIT join'], ['reg', 'sp', 'dim', 'definitions']], m: ['architecture', 'two stores', 'one registry'] },
    { tag: 'STEP 3', n: 'Skew', h: 'Deep dive: training-serving skew',
      p: ['**Training-serving skew** is when the model sees different feature values in production than it saw in training for the same situation. Causes: **two implementations** of the same logic (SQL vs Java, different null handling, time zones, rounding); **data latency** (training used final, late-arriving data; serving sees only what has arrived); **leakage** (training features accidentally include information from after the prediction time); and **drift** in upstream data.', 'Skew is insidious: offline metrics look great, online performance quietly drops, and nothing crashes. The fixes are structural: one transformation definition executed by both paths, point-in-time joins, and logging what was actually served.'],
      c: ['warn', 'Two code paths for one feature guarantee eventual disagreement. Define once, compute once, log what you serve.'],
      o: { srv: { s: 'bad', badge: 'skew' }, tr: { s: 'bad' }, note: { t: 'Training: avg over final data · Serving: avg over data received so far' } }, m: ['skew', 'two code paths', 'leakage'] },
    { tag: 'STEP 3', n: 'Point in time', h: 'Deep dive: point-in-time correct joins',
      p: ['Training examples are (entity, timestamp, label): “card 42 at 10:05 was fraud”. Each feature must be its value **as of 10:05**, not today’s and not 10:30’s. A normal join on entity id grabs the latest value and **leaks the future** into training, producing a model that is brilliant offline and useless online.', 'An **as-of join** (point-in-time join) picks, for each label row, the most recent feature row with `feature_ts ≤ label_ts` (optionally within a max age). It is a temporal stream–table join (DDIA ch.11): the table’s state must be the one that existed at the event’s time. Warehouses support it with `ASOF JOIN` or window functions; feature stores generate it from the registry.'],
      c: ['key', 'For each label at time t, join the latest feature value with timestamp ≤ t. Anything later is leakage.'],
      add: ['pit'], o: { srv: { s: null, badge: null }, tr: { s: 'good', p: 'feature_ts ≤ label_ts' }, pit: { hl: [1], bad: [2] }, note: { t: 'label at 10:05 → take the 10:00 row (≤ t), never the 10:30 row' } }, m: ['PIT join', 'as-of', 'no leakage'] },
    { tag: 'STEP 3', n: 'Online store', h: 'Deep dive: the online store',
      p: ['The online store answers “latest features for these entities” in milliseconds: key = `entity_type:entity_id` (plus feature-view name), value = a compact row of feature values with their timestamps. A sharded key-value store (Redis, DynamoDB, Cassandra, Bigtable) fits; use **multi-get** to fetch all of a request’s entities (card, merchant, device) in one round trip.', 'Rows carry **TTLs** so stale features expire rather than lie, and the serving layer applies **defaults** for missing values exactly as training did (the default itself is part of the feature definition). The online store holds no history; it is a materialised view refreshed by the pipelines.'],
      c: ['tip', 'Online store = materialised latest view: entity key → feature row with timestamps, TTLs and shared defaults.'],
      o: { on: { s: 'good', p: 'card:42 → {txn_cnt_10m: 7, ts}' } }, f: [['srv', 'on', 'good', 'multi-get card, merchant, device']], table: [['Key', 'Value', 'TTL'], ['card:42:fraud_v3', 'txn_cnt_10m=7, avg_amt_30d=31.2, ts', '1 h'], ['merchant:9:fraud_v3', 'chargeback_rate=0.004, ts', '2 d']] },
    { tag: 'STEP 3', n: 'Streaming', h: 'Deep dive: streaming features',
      p: ['Fraud needs “transactions on this card in the last 10 minutes” with seconds of freshness: a **sliding window** aggregate in a stream processor (Flink, Spark Structured Streaming) keyed by card, using **event time** and **watermarks** so late events land in the right window (DDIA ch.11). Results update the online store continuously.', 'The same job also emits time-stamped results to the offline store, so training sees the exact values serving would have seen at each moment. Backfilling a new streaming feature means replaying historical events from the log (or running the same logic in batch over the lake: the Kappa approach).'],
      c: ['key', 'Event-time windows in a stream processor, one job writing both stores; backfill by replaying the log.'],
      o: { sp: { s: 'good', p: 'count by card, 10 min sliding' }, note: { t: 'event time + 30 s watermark · emits to online and offline' } }, f: [['ev', 'sp', 'acc2', 'txns'], ['sp', 'on', 'good', 'upsert latest'], ['sp', 'off', 'good', 'append (ts)']], m: ['streaming', 'event-time windows', 'backfill via replay'] },
    { tag: 'STEP 3', n: 'Consistency', h: 'Deep dive: keeping online and offline consistent',
      p: ['The tempting design, a job that writes to the online store **and** the offline store, is DDIA’s **dual-write** problem: if one write fails or they happen in different orders, the stores diverge and skew returns. Better: write each computed feature value **once** to a durable log (a Kafka topic per feature view) and derive both stores from it with idempotent consumers. The offline store is the log’s history; the online store is its latest value per key.', 'Alternatively, compute in batch into the offline store and **materialise** the latest snapshot into the online store on a schedule, with the same code. Either way there is one source of truth and the other is a deterministic derivation.'],
      c: ['warn', 'Don’t dual-write two stores. Write once to a log and derive both, or materialise online from offline.'],
      o: { sp: { sub: 'writes feature log once' }, note: { t: 'feature log → online (latest) + offline (history): no dual writes' } }, f: [['sp', 'on', 'good', 'from log'], ['sp', 'off', 'good', 'from log'], ['bp', 'on', 'acc2', 'scheduled materialise']] },
    { tag: 'STEP 3', n: 'Serving', h: 'Deep dive: the serving path and on-demand features',
      p: ['At request time the model service: 1) multi-gets precomputed features for the request’s entities, 2) computes **on-demand features** that depend on the request itself (amount ÷ card’s 30-day average, distance from last location) using the **same library** as training, 3) applies defaults, 4) scores, and 5) **logs the exact feature vector** with the request id.', 'Those logs are gold: joining them with labels later yields training data with **zero** skew by construction (“log and wait”), and comparing them with offline recomputation measures skew directly.'],
      c: ['tip', 'Fetch precomputed + compute on-demand with shared code; log every served feature vector for training and skew checks.'],
      add: ['mon'], o: { srv: { s: 'good', p: 'fetch → on-demand → score → log' } }, f: [['srv', 'on', 'good', '1 multi-get'], ['srv', 'mon', 'acc2', '5 log features'], ['mon', 'off', 'dim', 'compare']], m: ['serving', 'on-demand', 'log features'] },
    { tag: 'STEP 3', n: 'Monitoring', h: 'Deep dive: freshness, drift and skew monitoring',
      p: ['Track per feature: **freshness** (now − last update), **null/default rate**, **distribution drift** against the training distribution (population stability index, KL divergence, quantiles), and **skew**: sample served feature vectors, recompute them offline for the same entity and timestamp, and alert when they differ beyond a tolerance.', 'Most production ML incidents are data incidents: a broken upstream job, a renamed column, a unit change (cents vs dollars). Feature-level monitoring catches them before model metrics drift, the data equivalent of DDIA’s advice to measure what users experience.'],
      c: ['key', 'Monitor freshness, nulls, drift (PSI) and served-vs-recomputed skew per feature; alert on data, not just model metrics.'],
      o: { mon: { s: 'good', badge: 'PSI > 0.2 alert' }, note: { t: 'skew check: served txn_cnt_10m=7 vs offline recompute=7 ✓' } } },
    { tag: 'STEP 4', n: 'ML pipeline', h: 'Step 4: reproducible training pipelines',
      p: ['A training run should be reproducible: record the **label query**, the **feature list with versions**, the **as-of timestamps**, the code commit and the resulting dataset snapshot (an Iceberg/Delta table version enables time travel). The model registry stores the model with that lineage, so you can answer “which features, computed how, trained this model?”.', 'Changing a feature’s logic creates a **new version** (`txn_cnt_10m_v2`) rather than editing in place; backfill it, train with it, and keep v1 serving until models migrate, the same backward-compatibility discipline DDIA ch.4 applies to schemas.'],
      c: ['key', 'Version features like schemas, snapshot datasets with time travel, and record lineage in the model registry.'],
      o: { tr: { p: 'dataset = labels + features@v + as-of + commit' }, reg: { s: 'good', badge: 'v1 → v2' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: feature store & ML pipeline',
      table: [['Problem', 'Fix', 'DDIA idea'], ['Two implementations', 'One registry definition, shared transforms', 'Single source of truth'], ['Future leakage', 'Point-in-time as-of joins', 'Temporal stream–table join'], ['Online/offline drift', 'Write once to a log, derive both', 'No dual writes; derived data'], ['Freshness', 'Event-time streaming windows', 'Watermarks'], ['Silent data bugs', 'Freshness, drift, skew monitors', 'Measure what matters'], ['Irreproducible models', 'Versioned features, dataset snapshots', 'Schema evolution, immutability']],
      c: ['key', 'A feature store is a derived-data system with two views of one log: history for training, latest for serving.'],
      o: { note: { t: 'Concept links: stream processing, CDC, derived data (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON · FEATURE REGISTRY + POINT-IN-TIME (AS-OF) JOIN + ONLINE MATERIALISATION', src: `import bisect
from dataclasses import dataclass, field
from typing import Callable

@dataclass(frozen=True)
class Feature:
    name: str; version: int; default: float
    transform: Callable[[list[float]], float]          # one definition used by batch, stream and serving

REGISTRY = {
    "txn_cnt_10m": Feature("txn_cnt_10m", 1, 0.0, lambda amts: float(len(amts))),
    "avg_amt_10m": Feature("avg_amt_10m", 1, 0.0, lambda amts: sum(amts) / len(amts) if amts else 0.0),
}

@dataclass
class OfflineStore:
    """Time-stamped history per (entity, feature): the log of computed values."""
    rows: dict[tuple[str, str], list[tuple[int, float]]] = field(default_factory=dict)
    def append(self, entity, feat, ts, value):
        bisect.insort(self.rows.setdefault((entity, feat), []), (ts, value))
    def as_of(self, entity, feat, ts, max_age=None):
        hist = self.rows.get((entity, feat), [])
        i = bisect.bisect_right(hist, (ts, float("inf"))) - 1    # latest row with feature_ts <= ts
        if i < 0 or (max_age is not None and ts - hist[i][0] > max_age):
            return REGISTRY[feat].default
        return hist[i][1]

def compute_window(events, entity, ts, window=600):
    amts = [a for (e, t, a) in events if e == entity and ts - window < t <= ts]
    return {name: f.transform(amts) for name, f in REGISTRY.items()}

# raw transactions: (card, event_time_seconds, amount)
events = [("card42", 100, 20.0), ("card42", 400, 35.0), ("card42", 650, 50.0), ("card42", 1900, 900.0)]
offline = OfflineStore()
for _, t, _ in events:                                  # stream job: recompute on each event, write the log once
    for name, val in compute_window(events, "card42", t).items():
        offline.append("card42", name, t, val)

online = {}                                             # online store derived from the same log: latest values
for (entity, feat), hist in offline.rows.items():
    online[(entity, feat)] = hist[-1][1]

labels = [("card42", 700, 0), ("card42", 1950, 1)]      # (entity, label_time, is_fraud)
for entity, ts, y in labels:
    row = {f: offline.as_of(entity, f, ts, max_age=1200) for f in REGISTRY}
    print(ts, row, "label", y)                         # 700 sees 3 txns; never the 900.0 at t=1900
print("online:", {k[1]: v for k, v in online.items()})` },
  quiz: [
    ['What is training-serving skew?', ['Different models in training and serving', 'Features having different values in production than in training for the same situation', 'Slow training', 'GPU imbalance'], 1, 'Mismatch.'],
    ['A point-in-time join picks, for each label at time t, the feature value…', ['Computed today', 'With the latest timestamp ≤ t', 'With the earliest timestamp', 'Averaged over all time'], 1, 'As-of.'],
    ['Why avoid a job that writes separately to the online and offline stores?', ['It is slow', 'Dual writes can partially fail or reorder, so the stores diverge', 'Redis forbids it', 'It costs more storage'], 1, 'DDIA dual writes.'],
  ],
},

'design-llm-gateway': {
  min: 28, ref: 'DDIA ch.1 (reliability), ch.8 (timeouts, partial failure), ch.11 (event logs) · SDI1 ch.4 (rate limiter) · Release It! (circuit breakers)',
  learn: ['Place a gateway between hundreds of apps and several LLM providers behind one API', 'Rate-limit and budget in tokens, not just requests, with distributed counters', 'Route by capability, cost, latency and health, with fallbacks and circuit breakers', 'Use exact and semantic caching safely, scoped by tenant', 'Apply guardrails, metering and observability without blowing the latency budget'],
  met: ['Concern', 'Mechanism', 'Pitfall'],
  nodes: {
    u: { k: 'user', x: 70, y: 260, n: 3, l: 'Internal apps', sub: '300 teams' },
    gw: { x: 260, y: 260, l: 'LLM gateway', i: 'shield', sub: 'stateless plugin chain', w: 180, t2: 'gateway' },
    rl: { k: 'db', x: 260, y: 90, l: 'Redis', i: 'bolt', sub: 'token buckets, exact cache', w: 170, t2: 'kv' },
    sc: { k: 'db', x: 470, y: 90, l: 'Semantic cache', i: 'grid', sub: 'embeddings → answers', w: 170, t2: 'vector' },
    rt: { x: 480, y: 260, l: 'Router', i: 'route', sub: 'cost, latency, health', w: 160, t2: 'lb' },
    p1: { x: 720, y: 130, l: 'Provider A', i: 'llm', sub: 'frontier model', w: 160, t2: 'llm' },
    p2: { x: 720, y: 260, l: 'Provider B', i: 'llm', sub: 'fast/cheap model', w: 160, t2: 'llm' },
    p3: { x: 720, y: 390, l: 'Self-hosted', i: 'chip', sub: 'open weights, vLLM', w: 160, t2: 'llm' },
    gr: { x: 480, y: 430, l: 'Guardrails', i: 'eye', sub: 'PII, injection, schema', w: 170, t2: 'service' },
    met: { x: 260, y: 440, l: 'Metering log', i: 'layers', sub: 'usage events → warehouse', w: 180, t2: 'stream' },
    obs: { x: 900, y: 260, l: 'Dashboards', i: 'chart', sub: 'cost, p95, errors', w: 150, t2: 'monitor' },
    note: { k: 'text', x: 720, y: 490, w: 330, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: why an LLM gateway?',
      p: ['A company has **300 internal apps** calling LLMs: two commercial providers and a self-hosted open-weights cluster. Every team has its own keys, retry logic and logging; nobody knows total spend; a provider outage takes down dozens of products; prompts with customer data go to providers without review. Build a **gateway**: one API in front of all models.', 'Requirements: unified API with streaming and tool calls; per-team **auth, quotas and budgets**; **rate limits in tokens**; **routing** and **fallbacks** across providers; **caching**; **guardrails** (PII, prompt injection, output schemas); **metering and observability**. Load: **2,000 requests/s** peak; the gateway may add at most **20 ms** p95 (excluding model time); 99.95% availability, higher than any single provider.'],
      c: ['key', 'One API for all models with auth, token quotas, routing, fallbacks, caching, guardrails and metering; ≤ 20 ms overhead.'],
      show: ['u', 'note'], o: { note: { t: 'POST /v1/chat {model: "chat-default", messages, stream: true} · header X-Team-Key' } }, m: ['scope', '2k req/s', '+20 ms max'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope: cost is a requirement',
      p: ['Average request: 2,000 input + 400 output tokens; average load 300 requests/s. That is 600,000 input and 120,000 output tokens per second. At $3 per million input and $15 per million output: $1.80/s + $1.80/s ≈ **$3.60/s ≈ $311,000 per day**. A 20% cache hit rate or routing a third of traffic to a model 10× cheaper saves tens of thousands of dollars daily.', 'Metering data: 300 req/s × ~1 KB usage record ≈ **26 GB/day**; full prompt/response logs (when allowed) ~10 KB each ≈ **260 GB/day**, needing redaction and retention policies.'],
      c: ['tip', '~$311k/day at this load: cache hits, cheaper routing and budgets are worth real engineering.'],
      table: [['Quantity', 'Value'], ['Input tokens/s', '600,000'], ['Output tokens/s', '120,000'], ['Spend/day', '≈ $311,000'], ['Usage records/day', '≈ 26 GB']],
      o: { note: { t: '0.6 M × $3/M + 0.12 M × $15/M = $3.60/s' } }, m: ['estimates', '$311k/day', 'cost = requirement'] },
    { tag: 'STEP 2', n: 'High level', h: 'High-level design: a stateless plugin chain',
      p: ['The **gateway** is a stateless service (scale horizontally behind a load balancer) running each request through a chain: authenticate → check quotas and rate limits (**Redis**) → input guardrails → cache lookup (exact in Redis, **semantic cache** in a vector index) → **router** chooses a provider/model → provider adapter calls the model and streams back → output guardrails → emit a usage event to the **metering log**.', 'All shared state lives outside the gateway (Redis counters, cache, config store), so any instance can serve any request and failures are isolated: a slow guardrail can be bypassed by policy, a failed provider is routed around.'],
      c: ['key', 'Stateless chain: auth → limits → guardrails → cache → route → call → guardrails → meter. State in Redis and logs.'],
      add: ['gw', 'rl', 'sc', 'rt', 'p1', 'p2', 'p3', 'gr', 'met'], f: [['u', 'gw', 'acc2', 'request'], ['gw', 'rl', 'acc2', 'quota'], ['gw', 'sc', 'dim', 'cache?'], ['gw', 'rt', 'acc2', 'route'], ['rt', 'p1', 'acc2', ''], ['rt', 'p2', 'dim', ''], ['rt', 'p3', 'dim', ''], ['gw', 'gr', 'dim', 'check'], ['gw', 'met', 'dim', 'usage event']], m: ['architecture', 'plugin chain', 'stateless'] },
    { tag: 'STEP 3', n: 'Unified API', h: 'Deep dive: one API and model aliases',
      p: ['Expose one request/response schema (messages, tools, streaming chunks, usage) and translate to each provider with **adapters**: different message formats, tool-call conventions, streaming event shapes, error codes and token accounting. Apps never import provider SDKs, so swapping providers is a configuration change.', 'Apps request **aliases** (`chat-default`, `chat-fast`, `embed-default`) that the gateway maps to concrete models in a versioned config. That indirection lets the platform team upgrade models, run canaries and shift traffic without code changes, the same reason DNS names beat IP addresses.'],
      c: ['tip', 'Adapters normalise providers; aliases decouple apps from concrete model versions.'],
      o: { rt: { p: 'chat-default → provider-a/model-x@2026-11' } }, table: [['Alias', 'Primary', 'Fallback'], ['chat-default', 'Provider A frontier', 'Provider B'], ['chat-fast', 'Provider B small', 'Self-hosted 8B'], ['embed-default', 'Self-hosted embedder', 'Provider A embed']] },
    { tag: 'STEP 3', n: 'Rate limits', h: 'Deep dive: rate limits and budgets in tokens',
      p: ['A request limit is meaningless when one request is 50 tokens and another 100,000. Limit **tokens per minute (TPM)** and **requests per minute** per key and per team with **token buckets** in Redis (atomic Lua scripts, as in the rate-limiter design). Before the call, reserve an estimate (prompt tokens + `max_tokens`); after the call, **reconcile** with actual usage and refund or charge the difference.', 'Also respect **provider limits**: the gateway holds per-provider buckets so it slows or reroutes before the provider returns 429s. Long streams tie up capacity, so cap **concurrent** requests per team too. **Budgets** (dollars per month) feed alerts at 80% and, by policy, hard stops or downgrades to cheaper models.'],
      c: ['key', 'Token buckets (TPM + RPM + concurrency) per key/team and per provider; reserve an estimate, reconcile actuals.'],
      o: { rl: { s: 'good', p: 'team:search TPM 2 M · used 1.4 M' }, note: { t: 'reserve = prompt_tokens + max_tokens → refund unused after response' } }, f: [['gw', 'rl', 'good', 'EVALSHA reserve'], ['rl', 'gw', 'good', 'allowed']], m: ['limits', 'TPM buckets', 'reserve → reconcile'] },
    { tag: 'STEP 3', n: 'Routing', h: 'Deep dive: routing by capability, cost, latency and health',
      p: ['The router picks a model per request from the alias’s candidates using **capability** (context length, tools, vision, data-residency region), **cost**, live **latency** (TTFT/TPOT percentiles) and **health** (error rate). Weighted routing supports canaries (5% to a new model) and A/B tests.', '**Cascades** save money: try a small, cheap model first and escalate to the frontier model when a cheap classifier or the small model’s own confidence says the task is hard. A learned router trained on evaluation data can send easy prompts to small models while keeping quality within a target.'],
      c: ['tip', 'Route on capability first, then cost/latency/health; cascade small → large for easy/hard traffic.'],
      o: { rt: { s: 'good', p: 'easy → B ($) · hard → A ($$$)' } }, f: [['rt', 'p2', 'good', '70% easy prompts'], ['rt', 'p1', 'acc2', '30% hard prompts']], m: ['routing', 'cascade', 'canary weights'] },
    { tag: 'STEP 3', n: 'Fallbacks', h: 'Deep dive: timeouts, retries, circuit breakers and fallbacks',
      p: ['Providers fail partially and unpredictably (DDIA ch.8): 429s, 5xx, multi-second stalls. Set **timeouts** on time to first token, not just total time. **Retry** 429/5xx with exponential backoff and jitter within a retry budget. A **circuit breaker** per provider/model opens after an error-rate threshold, so traffic goes straight to the **fallback chain** (provider B, then self-hosted) instead of piling onto a sick dependency, and half-opens to probe recovery.', 'Streaming complicates retries: once tokens have reached the client you cannot silently switch models. Retry transparently only **before the first token**; after that, surface an error the client can resume from. Fallback models may answer differently, so let apps opt out per alias.'],
      c: ['warn', 'Timeout on TTFT, retry with jitter before the first token only, open breakers fast, fall back down a chain.'],
      o: { p1: { s: 'bad', badge: 'breaker OPEN' }, p2: { s: 'good' } }, f: [['rt', 'p1', 'bad', '5xx × 20 → open'], ['rt', 'p2', 'good', 'fallback'], ['rt', 'p3', 'dim', 'second fallback']], m: ['resilience', 'breakers', 'fallback chain'] },
    { tag: 'STEP 3', n: 'Caching', h: 'Deep dive: exact and semantic caching',
      p: ['**Exact cache**: key = hash of the normalised request (model, messages, tools, temperature, other params); only for deterministic settings (temperature 0) or when the app opts in. Cheap and safe. **Provider prompt caching** reuses long static prefixes on the provider side; order prompts with static content first to benefit.', '**Semantic cache**: embed the prompt, search a vector index for a previous prompt with similarity above a threshold (e.g. cosine ≥ 0.95) and return its answer. Big wins for FAQ-like traffic, real risks: near-duplicates with different meaning (“cancel my order” vs “don’t cancel my order”), personalised or time-sensitive answers, and **cross-tenant leakage**. Scope caches by tenant and alias, exclude prompts with user-specific context, set TTLs, and measure precision on sampled hits.'],
      c: ['warn', 'Exact cache for deterministic calls; semantic cache only when scoped by tenant, thresholded, TTL’d and audited.'],
      o: { p1: { s: null, badge: null }, sc: { s: 'good', p: 'cos ≥ 0.95, tenant-scoped' }, rl: { p: 'exact: sha256(request) → response' } }, f: [['gw', 'rl', 'good', 'exact hit'], ['gw', 'sc', 'good', 'semantic hit']], table: [['Cache', 'Hit when', 'Risk'], ['Exact', 'Identical request', 'Low (if deterministic)'], ['Provider prompt cache', 'Shared long prefix', 'Low'], ['Semantic', 'Similar meaning ≥ threshold', 'Wrong answer, tenant leakage']], m: ['caching', 'exact + semantic', 'tenant-scoped'] },
    { tag: 'STEP 3', n: 'Guardrails', h: 'Deep dive: guardrails within a latency budget',
      p: ['**Input guardrails**: detect and redact PII or secrets before prompts leave the company, block disallowed content, flag likely prompt injection in user-supplied or retrieved text. **Output guardrails**: validate JSON against the app’s schema (repair or retry on failure), filter toxic content, block leaking secrets or PII. Policies are per alias and per team.', 'Every check costs latency. Use fast classifiers (regex + small models) inline, run heavier checks asynchronously for auditing, and for streams check chunks incrementally with a small buffer. Make failure modes explicit: fail open or fail closed per policy, never silently.'],
      c: ['tip', 'Fast inline checks (PII, schema), heavy checks async; per-policy fail-open vs fail-closed.'],
      o: { gr: { s: 'good', p: 'PII redact · JSON schema ✓' } }, f: [['gw', 'gr', 'acc2', 'input check'], ['gr', 'gw', 'good', 'redacted prompt'], ['p2', 'gr', 'acc2', 'output check']] },
    { tag: 'STEP 3', n: 'Metering', h: 'Deep dive: metering, cost attribution and observability',
      p: ['Emit one **usage event** per request to a log (Kafka): team, key, alias, concrete model, provider, input/output/cached tokens, cost, latency (TTFT, total), cache status, guardrail actions, error. Consumers build **chargeback** reports, budget counters, dashboards and anomaly alerts; the warehouse is a derived view of the log (DDIA ch.11).', 'Trace each call end to end (OpenTelemetry spans for gateway stages and provider time) and record prompts/responses only where policy allows, with redaction and retention limits. Dashboards: spend per team, p95 TTFT per model, error and fallback rates, cache hit rates, limits hit.'],
      c: ['key', 'Usage events to a log → chargeback, budgets, dashboards. Trace every stage; log content only under policy.'],
      add: ['obs'], o: { met: { s: 'good' } }, f: [['gw', 'met', 'acc2', 'usage event'], ['met', 'obs', 'good', 'derive dashboards'], ['p1', 'obs', 'dim', 'latency, errors']], m: ['metering', 'usage log', 'chargeback'] },
    { tag: 'STEP 4', n: 'DDIA lens', h: 'Step 4: reliability, scalability, maintainability',
      p: ['**Reliability**: the gateway must be more available than any provider: stateless replicas across zones, fallbacks, breakers, and a degraded mode if Redis is down (local approximate limits, fail open on cache). **Scalability**: overhead is CPU-light but connection-heavy (long streams), so scale on concurrent connections; shard Redis by key. Rate limits can be approximately consistent: slight overshoot is acceptable, unlike money.', '**Maintainability**: configuration (aliases, routes, limits, policies) is versioned data with review and instant rollback; adapters isolate provider churn; evaluation suites gate model changes behind aliases.'],
      c: ['key', 'More available than its dependencies, scaled on connections, governed by versioned config.'],
      o: { note: { t: 'Redis down → local limits, cache bypass; providers down → fallback chain' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: LLM gateway',
      table: [['Concern', 'Mechanism', 'Pitfall'], ['Unified access', 'Adapters + aliases', 'Leaky provider-specific features'], ['Fairness/cost', 'Token buckets, budgets, reconcile', 'Request-only limits'], ['Routing', 'Capability, cost, latency, health; cascades', 'Quality regressions'], ['Resilience', 'TTFT timeouts, retries, breakers, fallbacks', 'Retrying mid-stream'], ['Caching', 'Exact + tenant-scoped semantic', 'Wrong or leaked answers'], ['Safety', 'Inline + async guardrails', 'Latency blow-up'], ['Visibility', 'Usage log, traces, chargeback', 'Logging sensitive prompts']],
      c: ['key', 'An LLM gateway is an API gateway whose currency is tokens: limit, route, cache, guard and meter them.'],
      o: { note: { t: 'Concept links: rate limiting, circuit breakers, API gateway (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON · TOKEN-BUCKET LIMITS + ROUTER WITH CIRCUIT BREAKERS + FALLBACK + EXACT CACHE', src: `import hashlib, json, random, threading, time
from dataclasses import dataclass, field

class TokenBucket:
    """Tokens-per-minute limiter; Redis + Lua in production, a lock here."""
    def __init__(self, per_minute: int):
        self.cap = self.tokens = float(per_minute); self.rate = per_minute / 60
        self.t = time.monotonic(); self.lock = threading.Lock()
    def reserve(self, n: int) -> bool:
        with self.lock:
            now = time.monotonic()
            self.tokens = min(self.cap, self.tokens + (now - self.t) * self.rate); self.t = now
            if self.tokens < n: return False
            self.tokens -= n; return True
    def refund(self, n: int):
        with self.lock: self.tokens = min(self.cap, self.tokens + n)

@dataclass
class Breaker:
    threshold: int = 3; cooldown: float = 5.0
    failures: int = 0; opened_at: float = 0.0
    def allow(self) -> bool:
        return self.failures < self.threshold or time.monotonic() - self.opened_at > self.cooldown  # half-open
    def record(self, ok: bool):
        if ok: self.failures = 0
        else:
            self.failures += 1
            if self.failures >= self.threshold: self.opened_at = time.monotonic()

@dataclass
class Provider:
    name: str; cost_per_mtok: float; fail_rate: float
    breaker: Breaker = field(default_factory=Breaker)
    def call(self, prompt: str) -> tuple[str, int]:
        if random.random() < self.fail_rate: raise RuntimeError(f"{self.name} 503")
        return f"[{self.name}] answer to: {prompt[:30]}", 120     # (text, output tokens)

ALIASES = {"chat-default": ["provider-a", "provider-b", "self-hosted"]}
PROVIDERS = {"provider-a": Provider("provider-a", 15.0, 0.9),      # having a bad day
             "provider-b": Provider("provider-b", 2.0, 0.05),
             "self-hosted": Provider("self-hosted", 0.5, 0.0)}
buckets: dict[str, TokenBucket] = {"team-search": TokenBucket(per_minute=50_000)}
cache: dict[str, str] = {}

def handle(team: str, alias: str, prompt: str, max_tokens: int = 400, temperature: float = 0.0) -> str:
    key = hashlib.sha256(json.dumps([alias, prompt, temperature]).encode()).hexdigest()
    if temperature == 0 and key in cache: return "(cache) " + cache[key]
    estimate = len(prompt) // 4 + max_tokens                       # reserve prompt + max output
    if not buckets[team].reserve(estimate): return "429 rate limited (tokens per minute)"
    for name in ALIASES[alias]:                                    # fallback chain
        p = PROVIDERS[name]
        if not p.breaker.allow(): continue                         # breaker open: skip fast
        try:
            text, out_tokens = p.call(prompt); p.breaker.record(True)
            buckets[team].refund(max_tokens - out_tokens)           # reconcile with actual usage
            if temperature == 0: cache[key] = text
            return text
        except RuntimeError:
            p.breaker.record(False)
    buckets[team].refund(estimate)
    return "503 all providers failed"

random.seed(1)
for i in range(6): print(handle("team-search", "chat-default", f"Summarise ticket #{i % 3}"))
print({n: ("OPEN" if not p.breaker.allow() else "closed") for n, p in PROVIDERS.items()})` },
  quiz: [
    ['Why rate-limit LLM traffic in tokens rather than only requests?', ['Tokens are easier to count', 'Request sizes vary by orders of magnitude, and cost and provider limits are per token', 'Providers ignore requests', 'It avoids caching'], 1, 'Cost per token.'],
    ['When can a streaming request be transparently retried on another model?', ['Any time', 'Only before the first token has been sent to the client', 'Only after it completes', 'Never'], 1, 'No mid-stream switch.'],
    ['Which is a key risk of a semantic cache?', ['It is too slow', 'Returning a similar-but-wrong or another tenant’s answer', 'It increases cost', 'It needs GPUs'], 1, 'Scope and threshold it.'],
  ],
},

};
