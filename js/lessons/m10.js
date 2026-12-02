// Module 10 · APIs, Messaging & Real Time (DDIA ch.4 dataflow, ch.11 messaging; SDI1 ch.12 chat; SDI2 ch.4 message queue). Original text.
export default {
'api-styles': {
  min: 16, ref: 'DDIA ch.4 (Dataflow Through Services: REST and RPC) · SDI1 ch.3 (API design in the framework)',
  learn: ['Compare REST, RPC (gRPC) and GraphQL', 'Explain why RPC is not a local function call', 'Design resource-oriented APIs with pagination, idempotency and versioning', 'Choose an API style per boundary (public, internal, mobile)', 'Know API gateways and backends-for-frontends'],
  met: ['Style', 'Payload', 'Best for'],
  nodes: {
    web: { x: 110, y: 120, l: 'Web app', i: 'globe', w: 140, t2: 'client' },
    mob: { x: 110, y: 400, l: 'Mobile app', i: 'user', w: 140, t2: 'mobile' },
    gw: { x: 360, y: 260, l: 'API gateway', i: 'route', sub: 'auth, rate limits', w: 170, t2: 'gateway' },
    a: { x: 650, y: 120, l: 'Orders service', i: 'server', w: 170 },
    b: { x: 650, y: 400, l: 'Users service', i: 'server', w: 170 },
    note: { k: 'text', x: 880, y: 260, w: 230, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Dataflow', h: 'Services communicate through APIs',
      p: ['Data flows between processes in three main ways: through **databases** (one process writes, another reads later), through **service calls** (request/response over the network), and through **asynchronous messages** (brokers, covered later in this module). This lesson is about service calls.', 'A service exposes an API: a contract that clients depend on. Because services are deployed independently, the API must evolve compatibly (old clients keep working with new servers and vice versa), exactly the schema-evolution problem from Module 04 applied to network calls.'],
      c: ['key', 'An API is a contract between independently deployed programs. Its evolution must stay compatible.'],
      show: ['web', 'mob', 'a', 'b', 'note'], o: { note: { t: 'Dataflow: via database · via service calls · via message brokers' } }, m: ['?', '?', '?'] },
    { tag: 'CONCEPT', n: 'REST', h: 'REST: resources over HTTP',
      p: ['**REST** is a style built on HTTP: **resources** identified by URLs (`/orders/42`), manipulated with standard methods (`GET` reads, `POST` creates, `PUT` replaces, `PATCH` updates, `DELETE` removes), with status codes, caching headers, content negotiation and links. It is stateless: each request carries what the server needs.', 'Strengths: universal tooling, works through proxies and CDNs, `GET` is cacheable, easy to debug with curl, good for public APIs. Typical payload: JSON. Description: OpenAPI.'],
      c: ['key', 'REST: nouns as URLs, verbs as HTTP methods, stateless, cache-friendly. Default for public APIs.'],
      table: [['Method', 'Safe', 'Idempotent', 'Use'], ['GET', 'Yes', 'Yes', 'Read'], ['PUT', 'No', 'Yes', 'Replace'], ['DELETE', 'No', 'Yes', 'Remove'], ['POST', 'No', 'No (use idempotency keys)', 'Create / actions'], ['PATCH', 'No', 'Not necessarily', 'Partial update']],
      o: { note: { t: 'GET /orders/42 · POST /orders (Idempotency-Key) · PATCH /orders/42' } }, f: [['web', 'a', 'acc2', 'GET /orders/42']], m: ['REST', 'JSON', 'public APIs'] },
    { tag: 'CONCEPT', n: 'RPC', h: 'RPC and gRPC',
      p: ['**Remote procedure call (RPC)** makes a network request look like calling a function: `orders.Get(id)`. **gRPC** (HTTP/2 + Protocol Buffers) generates typed client and server stubs from a `.proto` schema, supports streaming in both directions, deadlines and cancellation, and uses compact binary encoding.', 'Strengths: performance, strong typing, schema evolution rules via field tags, bidirectional streaming. Weaknesses: browsers need gRPC-Web or a proxy; binary payloads are harder to debug; less cache-friendly. It dominates **internal service-to-service** traffic.'],
      c: ['tip', 'gRPC: typed, binary, streaming, fast. Use it inside the data centre; REST/JSON at the edge.'],
      o: { note: { t: 'rpc GetOrder(GetOrderRequest) returns (Order); deadline 200 ms' } }, f: [['a', 'b', 'acc2', 'gRPC GetUser']], m: ['gRPC', 'Protobuf', 'internal calls'] },
    { tag: 'PROBLEM', n: 'Not local', h: 'Problem: a network call is not a function call',
      p: ['RPC frameworks hide the network, but the differences are fundamental. A local call succeeds or throws; a network call may **time out with unknown outcome**. Retrying may execute the action twice, so you need **idempotency**. Latency is variable and thousands of times larger. Parameters must be **encoded** (no pointers, large objects are expensive). Client and server may be in **different languages** with different type systems.', 'Treat remote calls as remote: deadlines on every call, retries with backoff only for idempotent operations, circuit breakers, and explicit error types.'],
      c: ['warn', 'Remote calls fail partially, take variable time and may execute twice. Never pretend they are local.'],
      o: { b: { s: 'hot', p: 'timeout: did it run?' }, note: { t: 'Local call: ns, succeeds/throws · Remote: ms, may time out with unknown outcome' } }, f: [['a', 'b', 'bad', 'timeout']], m: ['any RPC', '—', '!hidden failures'] },
    { tag: 'CONCEPT', n: 'GraphQL', h: 'GraphQL: the client chooses the shape',
      p: ['**GraphQL** exposes a typed schema and a single endpoint; the client sends a query describing exactly the fields it needs, possibly across related objects, and gets back exactly that shape. It fixes **over-fetching** (REST returns fields you do not need) and **under-fetching** (several round trips to assemble a screen).', 'Costs: caching is harder (POST to one URL); expensive queries need **depth/complexity limits**; resolvers can cause **N+1** database queries (solved with batching such as DataLoader); authorisation must be enforced per field. Common for product front ends aggregating many services.'],
      c: ['tip', 'GraphQL: one round trip, exact fields. Guard against costly queries and N+1 resolvers.'],
      add: ['gw'], o: { gw: { sub: 'GraphQL endpoint' }, note: { t: 'query { order(id: 42) { total items { name } customer { name } } }' } }, f: [['mob', 'gw', 'acc2', 'one query'], ['gw', 'a', 'dim', ''], ['gw', 'b', 'dim', '']], m: ['GraphQL', 'JSON (shaped)', 'rich client screens'] },
    { tag: 'TRADE-OFF', n: 'Compare', h: 'Choosing an API style',
      p: ['No style wins everywhere; most companies mix them. Public developer APIs: REST (ubiquitous, cacheable, documented with OpenAPI). Internal microservices: gRPC (performance, contracts, streaming). Product front ends with many views: GraphQL or a backend-for-frontend. Event notifications: webhooks or a message broker rather than polling.', 'Whatever the style, design for evolution: add optional fields, never reuse field numbers or change meanings, version deliberately.'],
      c: ['key', 'REST at the edge, gRPC inside, GraphQL/BFF for rich clients, events for notifications.'],
      table: [['', 'REST', 'gRPC', 'GraphQL'], ['Transport', 'HTTP/1.1–3', 'HTTP/2', 'HTTP'], ['Encoding', 'JSON (text)', 'Protobuf (binary)', 'JSON'], ['Contract', 'OpenAPI (optional)', '.proto (required)', 'Schema (required)'], ['Caching', 'HTTP caches, CDN', 'Custom', 'Custom/persisted queries'], ['Streaming', 'SSE/chunked', 'Native, bidirectional', 'Subscriptions'], ['Best for', 'Public APIs', 'Service-to-service', 'Client-driven UIs']],
      o: { note: { t: 'Most systems: REST + gRPC + events, sometimes GraphQL at the edge' } } },
    { tag: 'CONCEPT', n: 'Design rules', h: 'API design essentials',
      p: ['**Pagination**: cursor-based (`?after=opaque_cursor&limit=50`) is stable under inserts and efficient at depth; offset pagination gets slow and skips/duplicates items when data changes. **Idempotency**: `POST` with an `Idempotency-Key` header stored server-side so retries return the original result. **Versioning**: additive changes without a version bump; breaking changes behind `/v2` or a header, with a deprecation timeline. **Errors**: consistent structure (RFC 9457 Problem Details), correct status codes, retryable vs not.', '**Rate limits** returned with `429` and `Retry-After`; **filtering and field selection** to limit payloads; **long operations** return `202 Accepted` with a status resource.'],
      c: ['tip', 'Cursor pagination, idempotency keys, additive evolution, structured errors, 429 + Retry-After, 202 for long jobs.'],
      o: { note: { t: 'GET /orders?after=eyJpZCI6NDJ9&limit=50 → { data, next_cursor }' } } },
    { tag: 'CONCEPT', n: 'Gateway & BFF', h: 'API gateways and backends-for-frontends',
      p: ['An **API gateway** is the single entry point for external clients: TLS termination, authentication, rate limiting, request routing to services, request/response transformation, and observability. It keeps cross-cutting concerns out of every service.', 'A **backend-for-frontend (BFF)** is a thin service per client type (web, iOS, Android) that aggregates internal calls into exactly what that UI needs, so client teams can iterate without changing core services. Avoid putting business logic in the gateway; it becomes a bottleneck for every team.'],
      c: ['tip', 'Gateway: cross-cutting edge concerns. BFF: per-client aggregation. Keep domain logic in services.'],
      o: { gw: { s: 'good', sub: 'TLS · auth · limits · routing' }, note: { t: 'Gateway (Kong, Envoy, AWS API GW) · BFF per client type' } }, f: [['web', 'gw', 'acc2', ''], ['mob', 'gw', 'acc2', ''], ['gw', 'a', 'acc2', ''], ['gw', 'b', 'acc2', '']] },
    { tag: 'CASE', n: 'Interview', h: 'Case: the API step in an interview',
      p: ['Xu’s framework asks you to define the API early, right after requirements and estimates. Write a few endpoints with method, path, key parameters and response: for a URL shortener `POST /api/v1/data/shorten {longUrl} → shortUrl` and `GET /{short} → 301/302 redirect`. Mention authentication, rate limiting and idempotency for writes.', 'This clarifies scope (what the system must do), drives the data model, and shows the interviewer you think in contracts.'],
      c: ['key', 'In interviews, define 2–5 endpoints right after requirements: they anchor the rest of the design.'],
      o: { note: { t: 'POST /v1/shorten {longUrl} → {shortUrl} · GET /{code} → 302 Location' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: API styles',
      table: [['Idea', 'Takeaway'], ['REST', 'Resources + HTTP verbs, cacheable, public default'], ['gRPC', 'Typed binary RPC, streaming, internal'], ['GraphQL', 'Client-shaped queries; guard cost and N+1'], ['Remote ≠ local', 'Timeouts, retries, idempotency'], ['Design', 'Cursors, idempotency keys, additive versions, Problem Details'], ['Edge', 'Gateway for cross-cutting, BFF per client']],
      c: ['key', 'Choose the style per boundary and design every API for failure and evolution.'],
      o: { note: { t: 'Next: pushing updates to clients in real time.' } } },
  ],
  code: { title: 'PROTO + HTTP · THE SAME OPERATION THREE WAYS', src: `// gRPC (internal)
service Orders {
  rpc GetOrder(GetOrderRequest) returns (Order);
  rpc WatchOrders(WatchRequest) returns (stream OrderEvent);   // server streaming
}
message GetOrderRequest { string id = 1; }
message Order { string id = 1; int64 total_cents = 2; repeated Item items = 3; }

# REST (public)
GET /v1/orders/42                       -> 200 { "id": "42", "total_cents": 1999, ... }
POST /v1/orders  Idempotency-Key: 7f3a  -> 201 Location: /v1/orders/43
GET /v1/orders?after=eyJpZCI6NDJ9&limit=50 -> { "data": [...], "next_cursor": "..." }

# GraphQL (client-shaped)
query { order(id: "42") { totalCents items { name qty } customer { name } } }` },
  quiz: [
    ['Which HTTP method is idempotent?', ['POST', 'PUT', 'PATCH (always)', 'None'], 1, 'Replace twice = same.'],
    ['Why is gRPC popular for internal service calls?', ['Browsers support it natively', 'Typed contracts, compact binary encoding and streaming', 'It is cacheable by CDNs', 'It needs no schema'], 1, 'Performance + contracts.'],
    ['What problem does cursor pagination solve over offsets?', ['Security', 'Stable results under inserts and efficient deep pages', 'Smaller JSON', 'Caching'], 1, 'Offsets drift and slow down.'],
  ],
},

'realtime-push': {
  min: 17, ref: 'SDI1 ch.12 (Design a Chat System: polling, long polling, WebSocket) · SDI2 ch.2 (Nearby Friends)',
  learn: ['Compare short polling, long polling, Server-Sent Events and WebSockets', 'Estimate connection counts and memory for millions of clients', 'Route messages to the server holding a user’s connection', 'Handle reconnects, heartbeats and missed messages', 'Know when to use push notifications instead'],
  met: ['Technique', 'Latency', 'Server cost'],
  nodes: {
    c1: { k: 'user', x: 110, y: 140, n: 1, l: 'Client A' },
    c2: { k: 'user', x: 110, y: 380, n: 1, l: 'Client B' },
    ws1: { x: 420, y: 140, l: 'Connection server 1', i: 'chat', sub: 'holds sockets', w: 200, t2: 'ws' },
    ws2: { x: 420, y: 380, l: 'Connection server 2', i: 'chat', sub: 'holds sockets', w: 200, t2: 'ws' },
    bus: { x: 750, y: 260, l: 'Pub/sub', i: 'layers', sub: 'user → server routing', w: 180, t2: 'topic' },
    note: { k: 'text', x: 750, y: 440, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'The need', h: 'Pushing data to clients',
      p: ['HTTP is client-initiated: the client asks, the server answers. Chat messages, notifications, live scores, collaborative cursors, ride locations and stock prices need the **server to push** updates as they happen. Four techniques, in rising sophistication: short polling, long polling, Server-Sent Events, WebSockets.', 'The challenges are not the protocol but the scale: millions of concurrent connections, routing a message to the right server, and not losing messages when connections drop.'],
      c: ['key', 'Real time means server push. The hard part is holding and routing millions of connections.'],
      show: ['c1', 'c2', 'ws1', 'note'], o: { note: { t: 'Chat · notifications · live dashboards · collaborative editing · locations' } }, m: ['?', '?', '?'] },
    { tag: 'CONCEPT', n: 'Short polling', h: 'Short polling',
      p: ['The client asks “anything new?” every few seconds. Simple and works everywhere, but wasteful: most responses are empty, each poll costs a request (headers, TLS, auth, database lookup), and latency is up to one polling interval. 1 million clients polling every 5 s = 200,000 requests per second, mostly answering “no”.'],
      c: ['warn', 'Short polling: easy, but mostly empty responses and latency up to the interval.'],
      o: { ws1: { l: 'Web server', sub: '“anything new?”', p: '200k req/s, 95% empty' }, note: { t: '1M clients × 1 poll / 5 s = 200,000 req/s' } }, f: [['c1', 'ws1', 'dim', 'poll'], ['c2', 'ws1', 'dim', 'poll']], m: ['short poll', '≤ interval', 'high, wasted'] },
    { tag: 'CONCEPT', n: 'Long polling', h: 'Long polling',
      p: ['The client sends a request that the server **holds open** until there is new data or a timeout (say 30 s), then the client immediately re-requests. Latency is near real time and empty responses are rare.', 'Drawbacks: each waiting client still occupies a connection; the server receiving a new message might not be the one holding the recipient’s request; there is a gap between response and re-request where messages must be buffered; it does not tell the server efficiently when a client disconnects.'],
      c: ['tip', 'Long polling: near real time over plain HTTP, but connection-heavy and awkward for routing.'],
      o: { ws1: { sub: 'holds request ≤ 30 s', p: null }, note: { t: 'Request → held → event → response → re-request' } }, f: [['c1', 'ws1', 'acc2', 'held…']], m: ['long poll', 'low', 'connections held'] },
    { tag: 'CONCEPT', n: 'SSE', h: 'Server-Sent Events',
      p: ['**SSE** is a standard (`EventSource` in browsers): one long-lived HTTP response with `Content-Type: text/event-stream` through which the server writes events as lines. It is one-way (server → client), works through most proxies, and has **built-in reconnection** with `Last-Event-ID`, so the server can resend missed events.', 'Great for notifications, live feeds, dashboards and streaming LLM tokens. For client → server messages, use ordinary HTTP requests alongside.'],
      c: ['tip', 'SSE: simple one-way push over HTTP with automatic reconnect and Last-Event-ID resume.'],
      o: { ws1: { l: 'Connection server 1', sub: 'text/event-stream' }, note: { t: 'id: 42\\nevent: message\\ndata: {...}\\n\\n · reconnect with Last-Event-ID: 42' } }, f: [['ws1', 'c1', 'good', 'events']], m: ['SSE', 'low', 'one connection'] },
    { tag: 'CONCEPT', n: 'WebSocket', h: 'WebSockets',
      p: ['A **WebSocket** starts as an HTTP request with `Upgrade: websocket`, then becomes a persistent, **full-duplex** TCP connection carrying small frames in both directions with minimal overhead. It is the standard for chat, multiplayer games, collaborative editing and trading UIs.', 'Because connections are **stateful**, the servers holding them are not interchangeable: deploys must drain connections gracefully, load balancers must support long-lived connections, and you need to know which server holds which user.'],
      c: ['key', 'WebSockets: persistent bidirectional frames. Stateful servers change how you deploy and route.'],
      add: ['c2', 'ws2'], o: { note: { t: 'GET /chat Upgrade: websocket → 101 Switching Protocols → frames both ways' } }, f: [['c1', 'ws1', 'good', '⇄'], ['c2', 'ws2', 'good', '⇄']], m: ['WebSocket', 'lowest', 'stateful connections'] },
    { tag: 'PROBLEM', n: 'Routing', h: 'Problem: which server holds the recipient?',
      p: ['Client A (on server 1) sends a message to client B (on server 2). Server 1 must get it to server 2. Approaches: a **pub/sub bus** (Redis pub/sub, Kafka, NATS) where each connection server subscribes to channels for its connected users; or a **presence/session registry** (user → server id in Redis) and direct server-to-server forwarding.', 'Xu’s chat design keeps chat servers stateful for connections, stores messages in a key-value store, and uses a message sync queue per recipient so offline users catch up later.'],
      c: ['key', 'Route through pub/sub or a user → server registry; persist messages separately so delivery can be retried.'],
      add: ['bus'], o: { bus: { s: 'good', p: 'user:B → server 2' }, note: { t: 'A → ws1 → publish(user:B) → ws2 (subscribed) → B' } }, f: [['c1', 'ws1', 'acc2', 'msg to B'], ['ws1', 'bus', 'acc2', 'publish'], ['bus', 'ws2', 'acc2', 'deliver'], ['ws2', 'c2', 'good', 'push']] },
    { tag: 'THEORY', n: 'Capacity', h: 'Theory: how many connections per server?',
      p: ['An idle WebSocket costs a file descriptor, kernel socket buffers and some application memory, typically **10–50 KB** per connection with a lean event-driven server (Go, Netty, Erlang). A well-tuned box can hold **hundreds of thousands to over a million** idle connections; message throughput, TLS handshakes and heartbeats usually limit you first.', 'Example: 10 million concurrent users ÷ 500,000 per server = 20 servers, plus headroom for failover (a dead server forces its users to reconnect elsewhere: a **reconnect storm**). Heartbeats every 30 s for 10 M users = 333,000 small frames per second.'],
      c: ['tip', 'Budget memory per connection, connections per box, heartbeat traffic and reconnect storms.'],
      table: [['Quantity', 'Example'], ['Concurrent users', '10 M'], ['Memory per connection', '~20 KB → 200 GB total'], ['Connections per server', '500 k → 20 servers + headroom'], ['Heartbeats (30 s)', '333 k frames/s']],
      o: { note: { t: '10M × 20 KB = 200 GB · 10M ÷ 500k = 20 servers' } } },
    { tag: 'CONCEPT', n: 'Reliability', h: 'Reconnects, heartbeats and missed messages',
      p: ['Mobile networks drop constantly. Clients reconnect with **exponential backoff and jitter** (to avoid stampedes after an outage) and present the **last message id/sequence** they saw; the server replays what they missed from durable storage. **Heartbeats** (ping/pong every 20–60 s) keep NAT mappings alive and detect dead connections; presence (“online”) is derived from them.', 'Never treat the socket as the source of truth: persist first, then push; the push is a low-latency hint and the sync on reconnect guarantees completeness.'],
      c: ['key', 'Persist, then push. On reconnect, sync from the last seen sequence. Heartbeats detect dead links.'],
      o: { ws2: { s: 'hot', p: 'B reconnecting (backoff)' }, note: { t: 'reconnect(last_seq = 1043) → server replays 1044…1051' } }, f: [['ws2', 'c2', 'bad', 'dropped']] },
    { tag: 'CASE', n: 'Push notifications', h: 'Case: when the app is closed',
      p: ['A WebSocket exists only while the app is open (mobile OSes kill background sockets to save battery). To reach a closed app, send a **push notification** through the platform services: Apple Push Notification service (APNs) and Firebase Cloud Messaging (FCM). Your server sends to the provider with a device token; the OS delivers it.', 'Typical rule: connected → push over the socket; not connected → send a mobile push (rate-limited, collapsible). Module 15 designs a full notification system.'],
      c: ['tip', 'Socket while the app is open; APNs/FCM push when it is not.'],
      o: { ws2: { s: '', p: null }, note: { t: 'online → WebSocket frame · offline → APNs / FCM push' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: real-time push',
      table: [['Technique', 'Direction', 'Use'], ['Short polling', 'Client pulls', 'Rare updates, simplicity'], ['Long polling', 'Held request', 'Fallback, legacy'], ['SSE', 'Server → client', 'Feeds, notifications, token streams'], ['WebSocket', 'Both', 'Chat, games, collaboration'], ['Mobile push', 'Via OS', 'App closed']],
      c: ['key', 'Pick by direction and frequency; then design routing, capacity, reconnect and sync.'],
      o: { note: { t: 'Next: message queues.' } } },
  ],
  code: { title: 'JS + PYTHON · SSE AND A WEBSOCKET CLIENT WITH RESUME', src: `// Browser: Server-Sent Events with automatic reconnect + Last-Event-ID
const es = new EventSource("/v1/notifications/stream");
es.addEventListener("message", e => render(JSON.parse(e.data)));

// Browser: WebSocket with backoff and resume from last sequence
let lastSeq = 0, attempt = 0;
function connect() {
  const ws = new WebSocket(\`wss://chat.example.com/ws?after=\${lastSeq}\`);
  ws.onopen = () => { attempt = 0; };
  ws.onmessage = e => { const m = JSON.parse(e.data); lastSeq = m.seq; show(m); };
  ws.onclose = () => {
    const delay = Math.min(30000, 500 * 2 ** attempt++) * (0.5 + Math.random());   // jitter
    setTimeout(connect, delay);
  };
}
connect();

# Server (Python, Starlette): SSE stream
# async def stream(request):
#     last = int(request.headers.get("last-event-id", 0))
#     async def gen():
#         for ev in await missed_since(user, last): yield f"id: {ev.id}\\ndata: {ev.json}\\n\\n"
#         async for ev in subscribe(user):          yield f"id: {ev.id}\\ndata: {ev.json}\\n\\n"
#     return StreamingResponse(gen(), media_type="text/event-stream")` },
  quiz: [
    ['Which technique gives full-duplex communication over one persistent connection?', ['Short polling', 'Long polling', 'Server-Sent Events', 'WebSockets'], 3, 'Bidirectional frames.'],
    ['How does a connection server deliver a message to a user connected to a different server?', ['It cannot', 'Via pub/sub or a user → server registry and forwarding', 'Through DNS', 'By polling the client'], 1, 'Routing layer.'],
    ['What should a client send when reconnecting so it does not miss messages?', ['Its IP', 'The last message sequence/id it received', 'A new user id', 'Nothing'], 1, 'Resume point.'],
  ],
},

'message-queues': {
  min: 17, ref: 'DDIA ch.11 (Messaging Systems) · SDI2 ch.4 (Distributed Message Queue)',
  learn: ['Explain why asynchronous messaging decouples services', 'Distinguish point-to-point queues from publish/subscribe', 'Describe acknowledgements, redelivery and visibility timeouts', 'Use competing consumers, dead-letter queues and delayed messages', 'Know the ordering limits of AMQP/JMS-style brokers'],
  met: ['Pattern', 'Each message goes to', 'Ordering'],
  nodes: {
    p1: { x: 120, y: 160, l: 'Producer', i: 'server', sub: 'orders API', w: 160 },
    p2: { x: 120, y: 360, l: 'Producer', i: 'server', sub: 'billing', w: 160 },
    q: { x: 460, y: 260, l: 'Queue', i: 'layers', sub: 'jobs', w: 180, t2: 'queue' },
    c1: { x: 800, y: 120, l: 'Consumer 1', i: 'gear', w: 160, t2: 'worker' },
    c2: { x: 800, y: 260, l: 'Consumer 2', i: 'gear', w: 160, t2: 'worker' },
    c3: { x: 800, y: 400, l: 'Consumer 3', i: 'gear', w: 160, t2: 'worker' },
    dlq: { x: 460, y: 450, l: 'Dead-letter queue', i: 'x', w: 180, t2: 'queue' },
    note: { k: 'text', x: 460, y: 80, w: 360, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Why async', h: 'Why put a queue between services?',
      p: ['A **message broker** (message queue) is a server that receives messages from **producers** and delivers them to **consumers**. Compared with a direct request, it adds: **buffering** when consumers are slow or down (the producer does not wait); **decoupling** (producers do not know who consumes); **load levelling** (absorb bursts, process at a steady rate); **retries** for failed processing; and **fan-out** to several consumers.', 'The price: the producer usually only knows the message was accepted, not processed; you need idempotent consumers and monitoring of queue depth.'],
      c: ['key', 'Queues buffer, decouple and level load. The producer gets “accepted”, not “done”.'],
      show: ['p1', 'p2', 'q', 'c1', 'note'], o: { note: { t: 'Order placed → enqueue “send receipt”, “update stats”, “notify warehouse”' } }, f: [['p1', 'q', 'acc2', 'publish'], ['p2', 'q', 'acc2', 'publish'], ['q', 'c1', 'acc2', 'deliver']], m: ['queue', 'a consumer', '—'] },
    { tag: 'CONCEPT', n: 'Two patterns', h: 'Point-to-point vs publish/subscribe',
      p: ['**Point-to-point (work queue)**: each message is delivered to **one** of the consumers. Adding consumers increases throughput: the **competing consumers** pattern. Used for background jobs and tasks.', '**Publish/subscribe (fan-out)**: each message is delivered to **every** subscriber (each subscription gets its own copy). Used for events that several services react to (“order placed” → email, analytics, inventory). Many brokers combine both: a topic fans out to several queues, each with competing consumers.'],
      c: ['key', 'Work queue: one consumer per message. Pub/sub: every subscription gets a copy.'],
      add: ['c2', 'c3'], table: [['Pattern', 'Delivery', 'Scale by'], ['Work queue', 'One consumer', 'More consumers'], ['Pub/sub', 'Every subscription', 'More subscriptions'], ['Combined', 'Topic → queue per service', 'Both']],
      o: { note: { t: 'RabbitMQ exchange → queues · SNS topic → SQS queues · Kafka topic → consumer groups' } }, f: [['q', 'c1', 'acc2', 'msg 1'], ['q', 'c2', 'acc2', 'msg 2'], ['q', 'c3', 'acc2', 'msg 3']], m: ['competing consumers', 'one of N', 'per queue, not global'] },
    { tag: 'CONCEPT', n: 'Acks', h: 'Acknowledgements and redelivery',
      p: ['A consumer may crash after receiving a message and before finishing it. So brokers require an explicit **acknowledgement** once processing is done; unacknowledged messages are **redelivered** (when the connection closes, or after a **visibility timeout** in SQS, during which the message is hidden from other consumers).', 'This gives **at-least-once** delivery: a consumer that processed the message but crashed before acking will see it again. Consumers must therefore be **idempotent**.'],
      c: ['key', 'Ack after processing; unacked messages come back. Result: at-least-once, so be idempotent.'],
      o: { c2: { s: 'bad', badge: 'CRASH', p: 'msg 2 not acked' }, q: { p: 'msg 2 redelivered after 30 s' }, note: { t: 'receive → process → ack · crash before ack → visibility timeout → redeliver' } }, f: [['q', 'c3', 'hot', 'msg 2 (again)']], m: ['ack-based', 'one (maybe twice)', 'may reorder'] },
    { tag: 'PROBLEM', n: 'Reordering', h: 'Problem: redelivery reorders messages',
      p: ['With competing consumers, message 2 is redelivered to consumer 3 after message 3 was already processed by consumer 1: the processing order is now 1, 3, 2. Load balancing across consumers and redelivery together break ordering. If messages are causally related (“create account” before “update account”), this matters.', 'Options: one consumer per queue (no parallelism), partition by key so related messages go to the same consumer (log-based brokers, SQS FIFO message groups), or design messages to be order-independent (include versions; ignore older ones).'],
      c: ['warn', 'Competing consumers + redelivery = reordering. Partition by key or make processing order-tolerant.'],
      o: { c2: { s: 'dim', badge: null, p: null }, note: { t: 'Processing order 1, 3, 2: “update” may run before “create”' } }, m: ['competing consumers', 'one', '!not preserved'] },
    { tag: 'CONCEPT', n: 'DLQ', h: 'Dead-letter queues and poison messages',
      p: ['A **poison message** fails every time (malformed payload, bug, missing dependency). Redelivered forever, it wastes capacity and blocks ordered queues. Brokers count deliveries; after **N attempts** (say 5) they move it to a **dead-letter queue (DLQ)** for inspection, alerting and later **redrive** once fixed.', 'Combine with **retry delays** (exponential backoff via delayed messages or retry queues) so transient failures (a dependency briefly down) are retried later rather than immediately.'],
      c: ['tip', 'Cap delivery attempts, park failures in a DLQ, alert on it, and redrive after fixing.'],
      add: ['dlq'], o: { dlq: { s: 'hot', p: '3 poison messages' }, note: { t: 'maxReceiveCount = 5 → DLQ · alert if DLQ depth > 0' } }, f: [['q', 'dlq', 'bad', 'after 5 failures']] },
    { tag: 'CONCEPT', n: 'Features', h: 'Other queue features',
      p: ['**Delayed/scheduled messages** (deliver in 15 minutes: reminders, retries). **Priorities** (separate queues per priority are usually simpler). **Message TTL** (drop stale messages). **Batching** (send/receive many per call to reduce overhead). **Durability**: persistent messages written to disk and replicated (RabbitMQ quorum queues use Raft; SQS stores across availability zones).', 'Traditional brokers delete messages once acknowledged: they are designed for **transient** messages and small queues, and performance degrades if queues grow very long because they were not built to store data long-term.'],
      c: ['tip', 'AMQP/JMS-style brokers delete on ack and prefer short queues; they are not long-term storage.'],
      o: { dlq: { s: '', p: null }, note: { t: 'RabbitMQ · ActiveMQ · Amazon SQS · Azure Service Bus · Google Pub/Sub' } } },
    { tag: 'THEORY', n: 'Little’s law', h: 'Theory: sizing consumers',
      p: ['If messages arrive at λ per second and each takes S seconds to process, you need at least **λ × S** busy consumers on average (Little’s law: concurrency = rate × time). At 2,000 messages/s and 50 ms each: 100 concurrent workers, plus headroom (target ~70% utilisation → ~143).', 'If arrival exceeds capacity, the queue grows without bound: depth increases by (λ − capacity) per second. Monitor **queue depth** and **age of the oldest message**; autoscale consumers on them.'],
      c: ['key', 'Workers ≥ arrival rate × processing time. Watch depth and oldest-message age.'],
      table: [['Input', 'Value'], ['Arrival λ', '2,000 msg/s'], ['Service time S', '50 ms'], ['Busy workers λS', '100'], ['At 70% target', '≈ 143 workers']],
      o: { q: { p: 'depth stable at 2k msg/s' }, note: { t: 'λ × S = 2,000 × 0.05 = 100 workers busy' } } },
    { tag: 'CASE', n: 'Background jobs', h: 'Case: offloading slow work',
      p: ['An image upload API must respond in under 200 ms, but generating thumbnails takes 2 s. The API stores the original in object storage, enqueues `{imageId}` and returns `202 Accepted`. A pool of workers consumes the queue, generates thumbnails idempotently (same output key), updates the database, and emits “thumbnails ready”. Failed jobs retry with backoff; after 5 failures they go to a DLQ with an alert.', 'The user sees a placeholder until a push/notification or the next poll says the thumbnails exist.'],
      c: ['tip', 'Request path does the minimum and enqueues the rest; workers are idempotent and retried.'],
      o: { p1: { sub: 'upload API → 202' }, c1: { sub: 'thumbnailer' }, c2: { sub: 'thumbnailer' }, c3: { sub: 'thumbnailer' }, note: { t: 'API: store + enqueue + 202 · workers: resize (idempotent) + notify' } } },
    { tag: 'CASE', n: 'Xu’s design', h: 'Case: designing a message queue (Xu Vol. 2)',
      p: ['Xu’s distributed message queue design ends up log-based: messages appended to partitioned, replicated on-disk segments; consumers in groups track offsets; producers batch; brokers replicate partitions with in-sync replicas and configurable acks; a coordination service handles broker membership and partition leadership. It supports both queue and pub/sub semantics through consumer groups.', 'The next lesson covers that log-based model, and Module 16 designs it end to end.'],
      c: ['tip', 'Modern queue designs converge on the partitioned, replicated log.'],
      o: { note: { t: 'Producer batches → partition leader → followers (ISR) → consumer groups by offset' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: message queues',
      table: [['Concept', 'Takeaway'], ['Broker', 'Buffer, decouple, level load, fan out'], ['Work queue vs pub/sub', 'One consumer vs every subscription'], ['Ack + redelivery', 'At-least-once → idempotent consumers'], ['Ordering', 'Lost with competing consumers; partition by key'], ['DLQ', 'Cap retries, park and alert'], ['Sizing', 'Workers ≈ λ × S + headroom']],
      c: ['key', 'Queues trade synchronous certainty for resilience; make consumers idempotent and observe depth.'],
      o: { note: { t: 'Next: log-based brokers (Kafka).' } } },
  ],
  code: { title: 'PYTHON · SQS CONSUMER WITH IDEMPOTENCY AND DLQ', src: `import boto3, json
sqs = boto3.client("sqs")
Q = "https://sqs.eu-west-1.amazonaws.com/123/thumbnails"     # redrive policy: maxReceiveCount=5 → DLQ

while True:
    resp = sqs.receive_message(QueueUrl=Q, MaxNumberOfMessages=10, WaitTimeSeconds=20,   # long polling
                               VisibilityTimeout=60)
    for msg in resp.get("Messages", []):
        job = json.loads(msg["Body"])
        if already_done(job["image_id"]):              # idempotency: dedup table / output exists
            sqs.delete_message(QueueUrl=Q, ReceiptHandle=msg["ReceiptHandle"]); continue
        try:
            make_thumbnails(job["image_id"])           # writes deterministic keys → safe to repeat
            mark_done(job["image_id"])
            sqs.delete_message(QueueUrl=Q, ReceiptHandle=msg["ReceiptHandle"])   # the "ack"
        except TransientError:
            pass                                        # not deleted → redelivered after visibility timeout` },
  quiz: [
    ['In a work queue with competing consumers, each message is processed by…', ['Every consumer', 'One consumer', 'No consumer', 'The producer'], 1, 'Load balancing.'],
    ['Why must queue consumers be idempotent?', ['For speed', 'At-least-once delivery can redeliver a message that was already processed', 'Brokers require it', 'To order messages'], 1, 'Redelivery.'],
    ['What is a dead-letter queue for?', ['High-priority messages', 'Messages that repeatedly fail processing, parked for inspection', 'Deleted messages', 'Delayed messages'], 1, 'Poison messages.'],
  ],
},

'log-based-brokers': {
  min: 18, ref: 'DDIA ch.11 (Partitioned Logs) · SDI2 ch.4 (Distributed Message Queue)',
  learn: ['Explain the log abstraction: append-only, ordered, retained', 'Describe topics, partitions, offsets and consumer groups', 'Understand replication with leaders, ISR and acks', 'Size partitions, retention and consumer parallelism', 'Use replay, compaction and the log as a source of truth'],
  met: ['Partitions', 'Consumers active', 'Consumer lag'],
  nodes: {
    prod: { x: 110, y: 260, l: 'Producers', i: 'server', sub: 'key = user_id', w: 160 },
    t0: { x: 440, y: 120, l: 'Partition 0', i: 'layers', sub: 'offsets 0…', w: 200, t2: 'stream' },
    t1: { x: 440, y: 260, l: 'Partition 1', i: 'layers', sub: 'offsets 0…', w: 200, t2: 'stream' },
    t2: { x: 440, y: 400, l: 'Partition 2', i: 'layers', sub: 'offsets 0…', w: 200, t2: 'stream' },
    g1: { x: 800, y: 160, l: 'Group A: consumer 1', i: 'gear', w: 200, t2: 'worker' },
    g2: { x: 800, y: 360, l: 'Group A: consumer 2', i: 'gear', w: 200, t2: 'worker' },
    note: { k: 'text', x: 800, y: 470, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'The log', h: 'A broker built on a log',
      p: ['Traditional brokers delete messages after acknowledgement, so consuming is destructive and you cannot replay. **Log-based brokers** (Apache Kafka, Amazon Kinesis, Apache Pulsar, Redpanda) store messages in an **append-only log** on disk, like a database’s write-ahead log. Producers append to the end; consumers **read sequentially** and remember their position (**offset**). Reading does not delete anything; messages are retained for a configured time or size.', 'This combines the durability of databases with the low-latency notifications of messaging.'],
      c: ['key', 'A log broker appends to durable logs; consumers read by offset; nothing is deleted on read.'],
      show: ['prod', 't0', 'note'], o: { t0: { sub: 'offset 0 1 2 3 4 … 1,042' }, note: { t: 'Append at the end · read from any offset · retain 7 days' } }, f: [['prod', 't0', 'acc2', 'append']], m: ['1', '—', '—'] },
    { tag: 'CONCEPT', n: 'Partitions', h: 'Topics and partitions',
      p: ['A single log on one disk limits throughput, so a **topic** is split into **partitions**, each an independent ordered log hosted on different brokers. Producers choose a partition by **hashing the message key** (all events for user 42 go to the same partition) or round-robin when there is no key.', '**Ordering is guaranteed only within a partition**. Choose the key so that events that must be ordered together share it (user id, order id, account id).'],
      c: ['key', 'Partitions give parallelism; order holds only within a partition; the key decides the partition.'],
      add: ['t1', 't2'], o: { note: { t: 'partition = hash(key) mod 3 · user 42 → always partition 1' } }, f: [['prod', 't0', 'acc2', ''], ['prod', 't1', 'acc2', 'user 42'], ['prod', 't2', 'acc2', '']], m: ['3', '—', '—'] },
    { tag: 'CONCEPT', n: 'Consumer groups', h: 'Consumer groups and offsets',
      p: ['Consumers that share work join a **consumer group**. Each partition is assigned to **exactly one** consumer in the group, so a group can have at most as many active consumers as partitions. Different groups each read the whole topic independently: that is how a log broker does **pub/sub** (one group per downstream service) and **work sharing** (consumers within a group) at once.', 'Consumers periodically **commit offsets** (to an internal topic). After a crash, the replacement resumes from the last committed offset; messages processed after that commit are processed again: at-least-once.'],
      c: ['key', 'One partition → one consumer per group. Groups are independent subscribers. Committed offsets mark progress.'],
      add: ['g1', 'g2'], o: { g1: { sub: 'partitions 0, 1' }, g2: { sub: 'partition 2' }, note: { t: 'Group A: c1 ← p0, p1 · c2 ← p2 · Group B reads everything independently' } }, f: [['t0', 'g1', 'acc2', ''], ['t1', 'g1', 'acc2', ''], ['t2', 'g2', 'acc2', '']], m: ['3', '2', '0'] },
    { tag: 'PROBLEM', n: 'Head-of-line', h: 'Problem: slow messages block a partition',
      p: ['Because a partition is consumed sequentially by one consumer, a single slow message (a 30-second call) **blocks everything behind it** in that partition: head-of-line blocking. And you cannot add more consumers than partitions; extra consumers sit idle.', 'This is why log brokers suit high-throughput streams where each message is cheap to process and order matters, while traditional queues (with per-message acks and competing consumers) suit expensive, independent jobs. Kafka 4.x adds **share groups** (queue-like semantics) to cover both.'],
      c: ['warn', 'One slow message stalls its partition; parallelism is capped by the partition count.'],
      o: { g2: { s: 'bad', p: 'stuck on offset 881 (30 s)' }, t2: { s: 'hot', p: 'lag growing' }, note: { t: 'Expensive, independent jobs → classic queue · ordered cheap events → log' } }, m: ['3', '2', '!growing'] },
    { tag: 'CONCEPT', n: 'Replication', h: 'Replication: leaders, ISR and acks',
      p: ['Each partition has a **leader** replica (on one broker) and **followers** on others (replication factor 3 is typical). Producers write to the leader; followers fetch and append. The **in-sync replicas (ISR)** are those caught up within a lag threshold. Producer setting `acks=all` waits until all ISR members have the message; with `min.insync.replicas=2`, writes fail rather than accept data that only one replica holds.', 'If the leader fails, a controller (KRaft, a Raft-based quorum in modern Kafka) elects a new leader from the ISR, so acknowledged messages are not lost. `acks=1` is faster but can lose recent messages on leader failure.'],
      c: ['key', 'RF 3 + acks=all + min.insync.replicas=2: no acknowledged message lost on one broker failure.'],
      table: [['acks', 'Waits for', 'Risk'], ['0', 'Nothing', 'Loss on any fault'], ['1', 'Leader disk/page cache', 'Loss if leader dies before followers copy'], ['all', 'All in-sync replicas', 'Durable; higher latency']],
      o: { g2: { s: '', p: null }, t2: { s: '', p: null }, t1: { s: 'good', p: 'leader + 2 ISR followers' }, note: { t: 'RF=3 · acks=all · min.insync.replicas=2' } } },
    { tag: 'THEORY', n: 'Sizing', h: 'Theory: throughput, partitions and retention',
      p: ['Sequential disk I/O and batching make logs fast: a single partition handles tens of MB/s. Size the partition count from target throughput ÷ per-partition throughput (both producer and consumer side) and the desired consumer parallelism; partitions can be added later but that changes key → partition mapping.', 'Retention: disk = write rate × retention × replication factor. 50 MB/s for 7 days with RF 3 ≈ 50 × 604,800 × 3 ≈ 91 TB. Consumer **lag** (latest offset − committed offset) is the key health metric: if it grows, consumers are too slow.'],
      c: ['tip', 'Partitions ≥ max(throughput ÷ per-partition rate, consumer parallelism). Disk = rate × retention × RF.'],
      table: [['Input', 'Value'], ['Write rate', '50 MB/s'], ['Per-partition throughput', '10 MB/s → ≥ 5 partitions'], ['Consumers wanted', '24 → 24+ partitions'], ['Retention 7 d × RF 3', '≈ 91 TB']],
      o: { note: { t: '50 MB/s × 604,800 s × 3 ≈ 91 TB' } } },
    { tag: 'CONCEPT', n: 'Replay', h: 'Replay and log compaction',
      p: ['Because consuming is non-destructive, you can **replay**: reset a group’s offsets to yesterday to reprocess after fixing a bug, or start a new consumer (a new search index) from the beginning. Experimentation is cheap, which is a big operational advantage over classic queues.', '**Log compaction** keeps only the **latest value per key** (older records with the same key are removed in the background; a null value is a tombstone). A compacted topic can hold the full current state of a table indefinitely: new consumers read it from offset 0 to rebuild state. This is the basis of change data capture and Kafka Streams state stores (Module 11).'],
      c: ['key', 'Replay by resetting offsets. Compaction keeps the latest value per key, so a topic can hold full state.'],
      o: { t0: { sub: 'compacted: latest per key' }, note: { t: 'kafka-consumer-groups --reset-offsets --to-datetime 2026-12-01T00:00' } } },
    { tag: 'CASE', n: 'Event backbone', h: 'Case: the log as a company’s event backbone',
      p: ['LinkedIn built Kafka so that every system publishes events to the log and every other system (search, recommendations, analytics, monitoring, the data warehouse) consumes them independently, instead of N × M point-to-point pipelines. The log becomes the integration point and the **system of record for events**: derived systems can be rebuilt from it.', 'Costs: operating brokers, schema management (a schema registry with compatibility rules), careful key design, and monitoring lag per consumer group.'],
      c: ['tip', 'One durable log, many independent consumers; schemas registered with compatibility checks.'],
      o: { note: { t: 'Producers → topics (Avro/Protobuf + schema registry) → search, ML, warehouse, alerts' } } },
    { tag: 'CASE', n: 'Choose', h: 'Case: log broker or classic queue?',
      p: ['Choose a **log broker** when: throughput is high; many independent consumers read the same events; per-key ordering matters; replay and long retention are useful (event sourcing, CDC, analytics). Choose a **classic queue** when: messages are independent jobs of variable cost; you want per-message acks, delays and DLQs out of the box; and you want consumers to scale freely regardless of partitions.', 'Many architectures use both: Kafka for events, SQS/RabbitMQ for task queues.'],
      c: ['key', 'Log for ordered, replayable, multi-consumer streams; queue for independent jobs.'],
      table: [['Need', 'Log (Kafka)', 'Queue (SQS/RabbitMQ)'], ['Replay', 'Yes', 'No'], ['Per-key order', 'Yes', 'Limited (FIFO groups)'], ['Many consumers of same data', 'Cheap', 'Fan-out copies'], ['Per-message retry/DLQ', 'Manual', 'Built in'], ['Parallelism', 'Bounded by partitions', 'Unbounded']],
      o: { note: { t: 'Events & CDC → Kafka · email/thumbnail jobs → SQS' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: log-based brokers',
      table: [['Concept', 'Takeaway'], ['Log', 'Append-only, retained, read by offset'], ['Partitions', 'Parallelism; order per partition; key → partition'], ['Consumer groups', 'One consumer per partition; groups independent'], ['Replication', 'Leader + ISR, acks=all'], ['Lag', 'The health metric'], ['Replay & compaction', 'Reprocess; keep latest per key']],
      c: ['key', 'A partitioned, replicated log is both a message bus and a durable source of events.'],
      o: { note: { t: 'Next: delivery semantics and idempotency.' } } },
  ],
  code: { title: 'PYTHON · KAFKA PRODUCER (DURABLE) AND CONSUMER (MANUAL COMMITS)', src: `from confluent_kafka import Producer, Consumer

p = Producer({"bootstrap.servers": "kafka:9092", "acks": "all", "enable.idempotence": True,
              "linger.ms": 5, "compression.type": "zstd"})
p.produce("orders", key=str(order.user_id), value=order.to_json())   # same user → same partition
p.flush()

c = Consumer({"bootstrap.servers": "kafka:9092", "group.id": "receipts",
              "enable.auto.commit": False, "auto.offset.reset": "earliest"})
c.subscribe(["orders"])
while True:
    msg = c.poll(1.0)
    if msg is None or msg.error(): continue
    send_receipt_idempotently(msg.key(), msg.value())     # dedup on order id
    c.commit(message=msg, asynchronous=False)              # commit after processing → at-least-once` },
  quiz: [
    ['In Kafka, ordering is guaranteed…', ['Across the whole topic', 'Within a partition', 'Across consumer groups', 'Never'], 1, 'Per partition.'],
    ['A group has 6 consumers and the topic has 4 partitions. How many consumers are active?', ['6', '4', '2', '1'], 1, 'One per partition.'],
    ['What does log compaction keep?', ['The first value per key', 'The latest value per key', 'Only tombstones', 'Nothing older than 1 hour'], 1, 'Latest state.'],
  ],
},

'delivery-semantics': {
  min: 16, ref: 'DDIA ch.11 (Fault Tolerance: exactly-once, idempotence) · DDIA ch.12 (end-to-end argument) · SDI2 ch.4',
  learn: ['Define at-most-once, at-least-once and exactly-once', 'Explain why exactly-once delivery is really effectively-once processing', 'Make consumers idempotent with dedup keys and conditional writes', 'Use idempotent producers and transactions in Kafka', 'Apply the end-to-end argument to request ids'],
  met: ['Semantics', 'Loss?', 'Duplicates?'],
  nodes: {
    prod: { x: 120, y: 260, l: 'Producer', i: 'server', w: 150 },
    brk: { x: 430, y: 260, l: 'Broker', i: 'layers', w: 160, t2: 'stream' },
    cons: { x: 720, y: 260, l: 'Consumer', i: 'gear', w: 150, t2: 'worker' },
    db: { k: 'db', x: 720, y: 430, l: 'Database', i: 'db', sub: 'effects + dedup', w: 180, t2: 'sql' },
    note: { k: 'text', x: 430, y: 90, w: 460, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Three guarantees', h: 'Delivery guarantees',
      p: ['Each hop (producer → broker, broker → consumer, consumer → side effect) can fail and be retried. The combination defines the guarantee. **At-most-once**: never retry; messages may be lost but never duplicated. **At-least-once**: retry until acknowledged; nothing lost, but duplicates happen. **Exactly-once**: each message affects the result once, despite failures and retries.', 'Most systems are built on at-least-once plus idempotent processing, which together give exactly-once **effects**.'],
      c: ['key', 'At-most-once loses, at-least-once duplicates, exactly-once = at-least-once + idempotence.'],
      show: ['prod', 'brk', 'cons', 'note'], table: [['Semantics', 'Loss', 'Duplicates', 'How'], ['At-most-once', 'Possible', 'No', 'Ack before processing / no retry'], ['At-least-once', 'No', 'Possible', 'Retry until acked'], ['Exactly-once (effective)', 'No', 'No effect', 'Retries + idempotence/atomic commit']], o: { note: { t: 'Every hop: send → (lost? timed out?) → retry?' } }, f: [['prod', 'brk', 'acc2', ''], ['brk', 'cons', 'acc2', '']], m: ['?', '?', '?'] },
    { tag: 'CONCEPT', n: 'At-most-once', h: 'At-most-once',
      p: ['The consumer commits its offset (or acks) **before** processing; if it crashes mid-processing, that message is skipped. Or the producer sends without waiting for acknowledgement (`acks=0`). Cheap and acceptable for metrics samples, logs at low importance, or live location updates where the next update supersedes the lost one.'],
      c: ['tip', 'At-most-once is fine when the next message makes the lost one irrelevant.'],
      o: { cons: { s: 'bad', p: 'crashed after commit' }, note: { t: 'commit offset → process → crash → message never processed' } }, f: [['brk', 'cons', 'bad', 'skipped']], m: ['at-most-once', '!yes', '+no'] },
    { tag: 'CONCEPT', n: 'At-least-once', h: 'At-least-once',
      p: ['The consumer processes **then** commits. A crash between processing and commit means the message is processed again after restart. Producers retry sends that time out, so the broker may store a message twice (unless producers are idempotent). This is the default for most queues and Kafka consumers.', 'If processing has side effects (charging a card, sending an email, incrementing a counter), duplicates are visible unless the effect is idempotent.'],
      c: ['key', 'Process, then commit. Duplicates after crashes are expected and must be harmless.'],
      add: ['db'], o: { cons: { s: 'hot', p: 'processed, crashed before commit' }, db: { s: 'bad', p: 'counter += 1 twice' }, note: { t: 'process → crash → restart from old offset → process again' } }, f: [['brk', 'cons', 'hot', 'redelivered'], ['cons', 'db', 'bad', 'effect ×2']], m: ['at-least-once', '+no', '!yes'] },
    { tag: 'PROBLEM', n: 'Two generals', h: 'Problem: why exactly-once delivery is impossible',
      p: ['A sender cannot know whether a lost acknowledgement means the message was lost or only the ack was lost (the Two Generals problem). To avoid loss it must retry; to avoid duplicates it must not. No protocol over an unreliable network can guarantee a message is **delivered** exactly once.', 'What is achievable is exactly-once **processing**: the duplicate deliveries happen, but the system makes their **effects** idempotent or commits effects and progress atomically. Vendors’ “exactly-once” always means this.'],
      c: ['warn', 'Exactly-once delivery is impossible; exactly-once effects are achievable.'],
      o: { cons: { s: '', p: null }, db: { s: '', p: null }, note: { t: 'Lost ack ≡ lost message from the sender’s view → retry → possible duplicate' } } },
    { tag: 'SOLUTION', n: 'Idempotence', h: 'Idempotent consumers',
      p: ['An operation is **idempotent** if applying it twice has the same effect as once. Natural examples: `SET balance = 100`, `PUT` a document, `DELETE` a key, upsert by primary key. Non-idempotent: `balance += 10`, `INSERT` without a key, send email.', 'Make them idempotent with a **dedup key**: each message carries a unique id; the consumer records processed ids in the **same transaction** as the effect (`INSERT INTO processed(id)` with a unique constraint), skipping duplicates. Or use **conditional writes** with versions (apply only if `version = expected`), or deterministic outputs (same object key).'],
      c: ['key', 'Record the message id in the same transaction as the effect, or make the effect naturally idempotent.'],
      o: { db: { s: 'good', p: 'processed(msg_id) unique → duplicate skipped' }, note: { t: 'BEGIN; INSERT processed(id); UPDATE balance; COMMIT;  (duplicate → unique violation → skip)' } }, f: [['brk', 'cons', 'hot', 'redelivered'], ['cons', 'db', 'good', 'no-op']], d: ['+ Dedup table in the same transaction'], m: ['effectively-once', '+no', '+no effect'] },
    { tag: 'CONCEPT', n: 'Kafka EOS', h: 'Kafka’s idempotent producer and transactions',
      p: ['**Idempotent producer** (`enable.idempotence=true`): each producer gets an id and per-partition sequence numbers; the broker discards duplicates caused by producer retries. **Transactions**: a producer can atomically write to several partitions **and commit consumer offsets** in one transaction; consumers with `isolation.level=read_committed` see only committed results.', 'This gives exactly-once for **read-process-write** pipelines that stay inside Kafka (Kafka Streams uses it). Side effects to external systems (a database, an email API) still need idempotence or an outbox.'],
      c: ['tip', 'Kafka EOS covers Kafka-to-Kafka pipelines; external effects still need idempotence.'],
      o: { brk: { s: 'good', p: 'producerId + seq dedup' }, note: { t: 'beginTransaction → produce outputs → sendOffsetsToTransaction → commit' } } },
    { tag: 'THEORY', n: 'End-to-end', h: 'Theory: the end-to-end argument',
      p: ['DDIA (ch.12) applies the **end-to-end argument**: duplicate suppression at one layer (TCP, the broker, the database transaction) does not protect against duplicates introduced by layers above it, e.g. a user double-clicking “Pay” or a mobile app retrying a POST after a timeout. Only an identifier that flows **from the end client all the way to the final effect** can deduplicate end to end.', 'So: generate a **request id / idempotency key** at the client (a UUID per user action), pass it through every hop, and enforce uniqueness where the effect is recorded.'],
      c: ['key', 'Dedup end to end: a client-generated request id travelling to the final write.'],
      o: { prod: { sub: 'client request id 7f3a' }, db: { p: 'UNIQUE(request_id)' }, note: { t: 'Client → API → queue → worker → DB, all carrying request_id 7f3a' } } },
    { tag: 'CASE', n: 'Counters', h: 'Case: counting views exactly once',
      p: ['A video-views pipeline consumes play events (at-least-once). Naive `views += 1` overcounts after consumer restarts. Fixes: include an event id and dedup within a window (a Redis set with TTL or a Bloom filter for approximate dedup); or aggregate in a Kafka Streams job with exactly-once semantics and write results as idempotent upserts keyed by (video, minute).', 'Decide whether exactness matters: for public view counts approximate may be fine; for ad billing (Module 17) it must be exact and reconciled.'],
      c: ['tip', 'Window aggregates written as idempotent upserts are a robust exactly-once pattern.'],
      o: { db: { p: 'UPSERT views(video, minute) = count' }, note: { t: 'dedup by event_id · aggregate per minute · upsert (idempotent)' } } },
    { tag: 'CASE', n: 'Checklist', h: 'Case: an idempotency checklist',
      p: ['For every message type, ask: what is the unique id? Where is it checked? Is the check in the same transaction as the effect? How long are ids retained (at least the maximum redelivery window)? What happens to effects outside the database (email, payment API): do they accept idempotency keys? Is there a reconciliation process to catch anything that slipped through?'],
      c: ['tip', 'Unique id, checked atomically with the effect, retained long enough, propagated to external APIs, reconciled.'],
      o: { note: { t: 'id · atomic check · retention ≥ redelivery window · external keys · reconciliation' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: delivery semantics',
      table: [['Concept', 'Takeaway'], ['At-most-once', 'Commit first; may lose'], ['At-least-once', 'Process first; may duplicate'], ['Exactly-once delivery', 'Impossible'], ['Exactly-once effects', 'At-least-once + idempotence / atomic commit'], ['Kafka EOS', 'Idempotent producer + transactions inside Kafka'], ['End-to-end', 'Client request id to the final write']],
      c: ['key', 'Design for duplicates: unique ids and idempotent effects make retries safe.'],
      o: { note: { t: 'Next: backpressure and load shedding.' } } },
  ],
  code: { title: 'SQL + PYTHON · IDEMPOTENT CONSUMER', src: `-- dedup table: retained ≥ max redelivery window
CREATE TABLE processed_messages (message_id uuid PRIMARY KEY, processed_at timestamptz DEFAULT now());

def handle(msg, conn):
    with conn.transaction():
        inserted = conn.execute(
            "INSERT INTO processed_messages (message_id) VALUES (%s) ON CONFLICT DO NOTHING",
            (msg.id,)).rowcount
        if inserted == 0:
            return                                   # duplicate delivery: effect already applied
        conn.execute("UPDATE accounts SET balance = balance + %s WHERE id = %s",
                     (msg.amount, msg.account_id))
    # commit the broker offset / ack only after the transaction commits` },
  quiz: [
    ['Committing the offset before processing gives…', ['At-least-once', 'At-most-once', 'Exactly-once', 'No delivery'], 1, 'May skip.'],
    ['Why is exactly-once delivery impossible over an unreliable network?', ['Brokers are slow', 'A sender cannot distinguish a lost message from a lost ack, so it must choose between retrying and not', 'Disks fail', 'Clocks drift'], 1, 'Two generals.'],
    ['Where should the dedup check for a message be made?', ['In the producer only', 'In the same transaction as the effect it guards', 'In the load balancer', 'Nowhere'], 1, 'Atomic with effect.'],
  ],
},

'backpressure': {
  min: 16, ref: 'DDIA ch.11 (Messaging: what if producers outpace consumers) · SDI1 ch.4 (rate limiting)',
  learn: ['Identify what happens when producers outrun consumers', 'Choose between dropping, buffering and backpressure', 'Apply load shedding, admission control and priority', 'Use bounded queues, timeouts and deadlines', 'Prevent retry storms and metastable failures'],
  met: ['Policy', 'Data loss', 'Latency'],
  nodes: {
    p: { x: 120, y: 260, l: 'Producers', i: 'server', sub: '5,000 msg/s', w: 170 },
    q: { x: 450, y: 260, l: 'Buffer', i: 'layers', sub: 'capacity 10,000', w: 180, t2: 'queue' },
    c: { x: 780, y: 260, l: 'Consumers', i: 'gear', sub: '3,000 msg/s', w: 170, t2: 'worker' },
    note: { k: 'text', x: 450, y: 440, w: 460, l: 'NOTE', t: '—' },
    plot: { k: 'plot', x: 450, y: 100, w: 360, h: 120, l: 'QUEUE DEPTH OVER TIME', pts: [[5, 0], [17, 20], [30, 40], [43, 60], [56, 80], [69, 95], [82, 95], [95, 95]] },
  },
  steps: [
    { tag: 'SETUP', n: 'Outrun', h: 'When producers outrun consumers',
      p: ['Producers send 5,000 messages/s; consumers handle 3,000/s. The difference, 2,000/s, must go somewhere. DDIA lists three options: **drop** messages, **buffer** them in a queue, or apply **backpressure** (flow control: block the producer from sending more). Doing nothing is not an option; an unbounded buffer just postpones the failure and turns it into an out-of-memory crash plus enormous latency.'],
      c: ['key', 'Excess load must be dropped, buffered (bounded) or pushed back. Pick deliberately.'],
      show: ['p', 'q', 'c', 'note'], o: { note: { t: '5,000 in − 3,000 out = +2,000 msg/s backlog' } }, f: [['p', 'q', 'acc2', '5k/s'], ['q', 'c', 'acc2', '3k/s']], m: ['?', '?', '?'] },
    { tag: 'CONCEPT', n: 'Buffer', h: 'Buffering absorbs bursts, not sustained overload',
      p: ['A buffer of 10,000 messages fills in 10,000 ÷ 2,000 = **5 seconds**. Buffers are excellent for short **bursts** (the average rate is below capacity); for **sustained** overload they only delay the decision and add latency: a message at the back waits depth ÷ service rate = 10,000 ÷ 3,000 ≈ 3.3 s.', 'Brokers like Kafka buffer on disk, so they can absorb hours of backlog, but latency grows with lag, and the downstream eventually has to catch up.'],
      c: ['warn', 'Buffers smooth bursts; under sustained overload they just add latency until they overflow.'],
      add: ['plot'], o: { q: { s: 'hot', p: 'full after 5 s' }, note: { t: '10,000 ÷ 2,000 = 5 s to fill · wait at back ≈ 3.3 s' } }, m: ['buffer', 'when full', '!grows'] },
    { tag: 'CONCEPT', n: 'Drop', h: 'Dropping and load shedding',
      p: ['**Load shedding** deliberately rejects work when overloaded so that the work you accept completes on time. Reject early and cheaply (at the edge, with `503` or `429` and `Retry-After`), drop the **least valuable** work first (prefetch, analytics, retries before first attempts, free tier before paid), and drop **stale** work (a request whose client has already timed out is pure waste).', 'Google’s SRE book recommends shedding by criticality and per-client quotas; Amazon uses admission control at the front door.'],
      c: ['key', 'Shed early, shed the least valuable and the already-expired; protect goodput.'],
      o: { q: { s: '', p: 'bounded; overflow rejected' }, plot: { pts: [[5, 0], [17, 20], [30, 40], [43, 60], [56, 80], [69, 80], [82, 80], [95, 80]] }, note: { t: '429 Too Many Requests · Retry-After: 2 · drop by priority' } }, f: [['p', 'q', 'bad', 'excess rejected']], m: ['shed', 'yes (chosen)', 'bounded'] },
    { tag: 'CONCEPT', n: 'Backpressure', h: 'Backpressure: slow the sender down',
      p: ['**Backpressure** propagates “slow down” upstream: a bounded queue blocks `put()` when full; TCP’s receive window stops the sender; reactive streams use demand signals (`request(n)`); gRPC and HTTP/2 have flow-control windows. The producer runs at the consumer’s pace and nothing is lost.', 'It only works if the producer **can** slow down: a batch job or pipeline stage can; a user clicking a button or a sensor emitting readings cannot wait forever. At the system’s edge backpressure eventually becomes **rejection**.'],
      c: ['key', 'Backpressure makes producers wait. Inside pipelines it is ideal; at the edge it turns into rejection.'],
      o: { p: { s: 'hot', sub: 'blocked → 3,000 msg/s' }, plot: { pts: [[5, 0], [17, 20], [30, 40], [43, 60], [56, 80], [69, 95], [82, 95], [95, 95]] }, note: { t: 'queue.put() blocks when full → producer slows to consumer rate' } }, f: [['q', 'p', 'warn', 'slow down'], ['q', 'c', 'acc2', '3k/s']], m: ['backpressure', '+none', 'producer waits'] },
    { tag: 'PROBLEM', n: 'Retry storms', h: 'Problem: retry storms',
      p: ['A dependency slows down; clients time out and **retry**; each retry adds load to the already struggling service; more timeouts, more retries. With 3 retries at each of 3 layers, one user request can become 4 × 4 × 4 = **64** backend requests. The service never recovers even after the original cause is gone.', 'Fixes: retry only at one layer; **exponential backoff with jitter**; **retry budgets** (retries ≤ 10% of requests); circuit breakers; and **deadline propagation** so servers do not work on requests whose callers have given up.'],
      c: ['warn', 'Layered retries multiply load. Use backoff + jitter, retry budgets, one retry layer, and deadlines.'],
      o: { c: { s: 'bad', p: 'overloaded by retries' }, p: { s: 'bad', sub: 'retrying ×4' }, note: { t: '3 retries × 3 layers → up to 64× amplification' } }, f: [['p', 'q', 'bad', 'retries']], m: ['retry storm', '—', '!explodes'] },
    { tag: 'THEORY', n: 'Metastable', h: 'Theory: metastable failures',
      p: ['A **metastable failure** is a state where the system stays overloaded even after the trigger disappears, sustained by its own feedback loop: retries, cache misses after a cold start (every request goes to the database, which slows everything), or garbage-collection thrash. The system was stable at its normal load but cannot return to it without intervention.', 'Defences: shed load quickly so the loop breaks, cap retries, warm caches before shifting traffic, and test recovery from overload, not just overload itself.'],
      c: ['tip', 'Overload can become self-sustaining. Design the way back: shed, cap retries, warm caches.'],
      o: { note: { t: 'Trigger gone, overload remains: retries · cold cache · GC thrash' } } },
    { tag: 'CONCEPT', n: 'Deadlines', h: 'Timeouts, deadlines and queue time',
      p: ['Every request should carry a **deadline** (absolute time by which an answer is useless). Each hop subtracts its time and passes the rest on (gRPC propagates deadlines automatically). Servers check the deadline **before starting work**: a request that waited 4 s in a queue for a client with a 2 s timeout should be dropped, not processed.', 'Bounded queues with **LIFO** or **CoDel** (controlled delay) policies keep queue time low under overload: Facebook serves the newest requests first during overload because old ones have likely timed out.'],
      c: ['tip', 'Propagate deadlines; drop expired work before doing it; keep queue wait bounded (CoDel/adaptive LIFO).'],
      o: { c: { s: '', p: 'skip if deadline passed' }, p: { s: '', sub: 'deadline = now + 2 s' }, note: { t: 'deadline 2 s · queued 2.4 s → drop without processing' } } },
    { tag: 'CASE', n: 'Autoscaling', h: 'Case: autoscaling is not instant',
      p: ['Autoscaling consumers on queue depth or lag helps with sustained growth, but new instances take 30 s to several minutes to start, warm up and join. Overload control must handle the gap: buffer what is safe, shed the rest, and scale on **predictive** or **scheduled** signals for known peaks (sales, sports events).', 'Also make sure downstream dependencies can take the extra load when you scale up consumers; scaling a consumer fleet can simply move the bottleneck to the database.'],
      c: ['tip', 'Autoscaling lags; combine with buffering and shedding, and check downstream capacity.'],
      o: { c: { sub: '3 → 6 instances (in 3 min)' }, note: { t: 'Scale on lag + schedule; shed during the gap' } } },
    { tag: 'CASE', n: 'Try it', h: 'Try it: the queue simulator',
      p: ['Open **Playground → Queue & backpressure**. Set producers above consumer capacity and compare the three policies: drop (load shedding), block (backpressure) and dead-letter. Watch depth, latency and losses, and check Little’s law (queue length = arrival rate × wait).'],
      c: ['tip', 'Predict the time to fill the buffer, then verify it.'],
      o: { note: { t: 'Playground → Queue & backpressure' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: backpressure and load shedding',
      table: [['Concept', 'Takeaway'], ['Options', 'Drop, buffer (bounded), backpressure'], ['Buffers', 'For bursts, not sustained overload'], ['Shedding', 'Early, cheap, least valuable, expired first'], ['Retry storms', 'Backoff + jitter, budgets, one layer'], ['Metastable', 'Self-sustaining overload; design recovery'], ['Deadlines', 'Propagate; drop expired work']],
      c: ['key', 'Decide what happens at overload before it happens; that is what keeps goodput up.'],
      o: { note: { t: 'Next module: batch and stream processing.' } } },
  ],
  code: { title: 'PYTHON · BOUNDED QUEUE, DEADLINES AND RETRY BUDGET', src: `import asyncio, random, time

queue: asyncio.Queue = asyncio.Queue(maxsize=10_000)       # bounded → backpressure or shed

async def accept(req):
    if queue.full():
        return 429, {"Retry-After": "2"}                     # shed at the edge, cheaply
    await queue.put(req); return 202, {}

async def worker():
    while True:
        req = await queue.get()
        if time.monotonic() > req.deadline:                  # client already gave up
            continue                                         # drop expired work
        await process(req)

class RetryBudget:                                           # retries ≤ 10% of requests
    def __init__(self, ratio=0.1): self.req, self.ret, self.ratio = 0, 0, ratio
    def can_retry(self): return self.ret < self.ratio * max(1, self.req)

def backoff(attempt, base=0.1, cap=10):                      # exponential + full jitter
    return random.uniform(0, min(cap, base * 2 ** attempt))` },
  quiz: [
    ['A buffer of 10,000 messages receives 2,000 msg/s more than it drains. Time to fill?', ['2 s', '5 s', '10 s', '20 s'], 1, '10,000 ÷ 2,000.'],
    ['Backpressure means…', ['Dropping messages', 'Signalling producers to slow down so they match consumer speed', 'Adding servers', 'Retrying faster'], 1, 'Flow control.'],
    ['Why should a server check a request’s deadline before starting work?', ['To save memory', 'If the client already gave up, the work is wasted and adds load', 'To log it', 'To sort requests'], 1, 'Drop expired work.'],
  ],
},
};
