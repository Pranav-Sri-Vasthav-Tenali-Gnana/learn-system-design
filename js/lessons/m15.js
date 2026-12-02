// Module 15 · Classic Designs II (SDI1 ch.10–15). Original walkthroughs; books cited as further reading.
export default {
'design-notifications': {
  min: 20, ref: 'SDI1 ch.10 (Design a Notification System)',
  learn: ['Scope push, SMS and email notifications', 'Use third-party providers (APNs, FCM, SMS, email) correctly', 'Decouple with per-channel queues and workers', 'Guarantee delivery with retries, dedup and logs', 'Respect user settings, rate limits, templates and analytics'],
  met: ['Concern', 'Mechanism', 'Detail'],
  nodes: {
    svc: { x: 100, y: 260, l: 'Services 1…N', i: 'server', sub: 'billing, shipping…', w: 170, t2: 'service' },
    ns: { x: 330, y: 260, l: 'Notification servers', i: 'bolt', sub: 'auth, validate, rate limit', w: 200, t2: 'service' },
    db: { k: 'db', x: 330, y: 450, l: 'User info + settings', i: 'db', sub: 'device tokens, opt-ins', w: 200, t2: 'sql' },
    qi: { x: 580, y: 110, l: 'iOS queue', i: 'layers', w: 140, t2: 'queue' },
    qa: { x: 580, y: 260, l: 'SMS queue', i: 'layers', w: 140, t2: 'queue' },
    qe: { x: 580, y: 410, l: 'Email queue', i: 'layers', w: 140, t2: 'queue' },
    wk: { x: 770, y: 260, l: 'Workers', i: 'gear', sub: 'per channel', w: 150, t2: 'worker' },
    prov: { x: 920, y: 260, l: 'APNs/FCM/SMS/Email', i: 'globe', w: 150, t2: 'notify' },
    note: { k: 'text', x: 770, y: 450, w: 360, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['Ask: Which notification types? (push, SMS, email). Real-time? (soft real-time: as soon as possible, slight delays acceptable under load). Which devices? (iOS, Android, laptops). What triggers notifications? (client apps and server-side scheduling). Can users opt out? (yes). Scale? (10 million mobile push, 1 million SMS, 5 million emails per day).', 'A notification system is a classic “fan-in, fan-out, external dependency” design: many internal producers, several channels, third-party delivery.'],
      c: ['key', 'Push + SMS + email; soft real-time; opt-out; 10 M push, 1 M SMS, 5 M email per day.'],
      show: ['svc', 'note'], o: { note: { t: 'Types · latency · devices · triggers · opt-out · volume' } }, m: ['scope', '3 channels', '16 M/day'] },
    { tag: 'STEP 1', n: 'Providers', h: 'How each channel works',
      p: ['**iOS push**: your provider sends a request with the **device token** and payload to **Apple Push Notification service (APNs)**, which delivers to the device. **Android push**: **Firebase Cloud Messaging (FCM)**. **SMS**: third-party services like Twilio or Nexmo. **Email**: your own mail servers or commercial services (SendGrid, Mailchimp) for better deliverability and analytics.', 'Contact info gathering: when a user installs the app or signs up, store device tokens, phone numbers and emails in the user/device tables.'],
      c: ['tip', 'You never deliver directly: APNs, FCM, SMS gateways and email services do. Store device tokens at install.'],
      add: ['prov'], o: { note: { t: 'device token → APNs/FCM · phone → Twilio · email → SendGrid' } } },
    { tag: 'STEP 2', n: 'Naive', h: 'A first design and its problems',
      p: ['First draft: services call a single notification server, which calls APNs, FCM, SMS and email providers directly. Problems: **single point of failure**; **hard to scale** (databases, caches and processing all in one server); **performance bottleneck** (building HTML emails and waiting on third-party responses is slow, and a slow provider blocks everything).', 'Improvements: move the database and cache out, add more notification servers with auto-scaling, and **decouple with message queues** so each channel is processed independently.'],
      c: ['warn', 'One server calling all providers synchronously is a SPOF and a bottleneck. Decouple with queues.'],
      add: ['ns'], o: { ns: { s: 'bad', p: 'SPOF, blocked by slow providers' }, note: { t: 'Services → one server → providers (synchronous)' } }, f: [['svc', 'ns', 'acc2', ''], ['ns', 'prov', 'bad', 'blocking']], m: ['naive', 'single server', '!SPOF'] },
    { tag: 'STEP 2', n: 'High level', h: 'Improved high-level design',
      p: ['Services call **notification servers** (stateless, horizontally scaled) via an API (`POST /v1/send`): they validate (email, phone), check auth, apply rate limits, fetch user settings and device tokens from the **database/cache**, render templates, and put events onto **one message queue per channel** (iOS, Android, SMS, email). **Workers** per channel pull events and call the third-party provider.', 'Queues isolate channels: an outage at the SMS provider builds up the SMS queue but does not affect email or push.'],
      c: ['key', 'Notification servers → per-channel queues → per-channel workers → providers. Failures isolated per channel.'],
      add: ['db', 'qi', 'qa', 'qe', 'wk'], o: { ns: { s: 'good', p: null }, note: { t: 'Queues buffer bursts and isolate failing providers' } }, f: [['svc', 'ns', 'acc2', 'send'], ['ns', 'db', 'dim', 'settings'], ['ns', 'qi', 'acc2', ''], ['ns', 'qa', 'acc2', ''], ['ns', 'qe', 'acc2', ''], ['qa', 'wk', 'acc2', ''], ['wk', 'prov', 'good', '']], m: ['decoupled', 'per-channel queues', 'isolation'] },
    { tag: 'STEP 3', n: 'Reliability', h: 'Deep dive: never lose a notification',
      p: ['Notifications can be delayed or reordered, but must not be lost. Persist each notification in a **notification log** database before/when enqueuing; workers retry failed sends; if a worker crashes, the message is redelivered (at-least-once from the queue). Track status (pending, sent, delivered, failed) per notification.', '**Exactly-once is impossible** (Module 10): a provider call may succeed while the acknowledgement is lost. Reduce duplicates with a **dedup check by event id** before sending (skip if already sent), and use provider collapse ids where supported.'],
      c: ['key', 'Persist and retry for no loss; dedup by event id to make duplicates rare.'],
      o: { db: { p: 'notification log + status' }, wk: { s: 'good', p: 'dedup by event_id' }, note: { t: 'Persist → enqueue → send → mark sent · crash → redeliver → dedup' } }, d: ['+ Notification log', '+ Dedup by event id'] },
    { tag: 'STEP 3', n: 'Retries', h: 'Deep dive: retries and failing providers',
      p: ['If a provider returns an error, the worker puts the notification back into a **retry queue** with exponential backoff; after several failures it alerts developers (DLQ). Handle provider-specific errors: an **invalid device token** (app uninstalled) means deleting the token, not retrying; rate-limit responses mean slowing down; provider outages may trigger failover to a **secondary provider** (e.g. a second SMS gateway).', 'Monitor queue depth: if it grows, add workers or investigate the provider.'],
      c: ['tip', 'Backoff retries, DLQ alerts, token cleanup, provider failover, queue-depth monitoring.'],
      o: { prov: { s: 'hot', p: 'SMS provider errors' }, qa: { s: 'hot', p: 'depth rising' }, note: { t: 'retry with backoff → DLQ · invalid token → delete · failover provider' } }, f: [['wk', 'qa', 'warn', 'retry']] },
    { tag: 'STEP 3', n: 'Settings', h: 'Deep dive: settings, templates and rate limits',
      p: ['**Notification settings**: users opt in/out per channel and topic; store `(user_id, channel, opt_in)` and check before sending. **Templates**: preformatted messages with parameters (`Your order {{id}} has shipped`) keep content consistent and reduce errors; localise by user language. **Rate limiting** per user: too many notifications cause users to disable them entirely; cap frequency (e.g. max N marketing pushes per day) and aggregate (“5 new likes”).'],
      c: ['tip', 'Respect opt-outs, use localised templates, cap per-user frequency and aggregate.'],
      o: { db: { p: 'opt-ins per channel/topic' }, ns: { p: 'template + per-user cap' }, note: { t: 'Check opt-in · render template (locale) · max 3 marketing pushes/day' } } },
    { tag: 'STEP 3', n: 'Security & tracking', h: 'Deep dive: security, priority and analytics',
      p: ['**Security**: only authenticated/verified internal clients may call the send API (appKey/appSecret or mTLS), to prevent spam. **Priority**: separate queues for urgent transactional messages (password resets, OTPs) from bulk marketing so a campaign never delays a login code. **Events tracking**: record lifecycle events (sent, delivered, opened, clicked, unsubscribed) via provider callbacks and tracking pixels/links, feeding analytics.', 'For scheduled notifications, a scheduler service enqueues events at the right time (respecting time zones and quiet hours).'],
      c: ['tip', 'Authenticate senders, separate urgent from bulk, track lifecycle events, schedule with time zones.'],
      o: { prov: { s: '', p: null }, qa: { s: '', p: null }, qi: { l: 'Urgent queue', p: 'OTP, resets' }, note: { t: 'Urgent vs bulk queues · delivered/opened/clicked events' } } },
    { tag: 'STEP 4', n: 'Wrap up', h: 'Step 4: the final design',
      p: ['Flow: a service calls the notification API → servers authenticate, rate-limit, check settings, fetch tokens/contact info (cached), render templates, persist to the notification log → enqueue per channel and priority → workers send via providers with retries, dedup and backoff → status and analytics events recorded. Components scale independently; queues absorb bursts (e.g. a marketing campaign of 5 M emails).', 'Talking points: reliability (log + retries), monitoring queued notifications, third-party failover, and user experience (frequency caps, quiet hours).'],
      c: ['key', 'Reliable, decoupled fan-out to third parties, respecting users.'],
      o: { qi: { l: 'iOS queue', p: null }, note: { t: 'API → checks → log → per-channel queues → workers → providers → tracking' } }, f: [['svc', 'ns', 'acc2', ''], ['ns', 'qi', 'acc2', ''], ['ns', 'qa', 'acc2', ''], ['ns', 'qe', 'acc2', ''], ['qi', 'wk', 'acc2', ''], ['qe', 'wk', 'acc2', ''], ['wk', 'prov', 'good', '']] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: notification system',
      table: [['Concern', 'Mechanism'], ['Decoupling', 'Per-channel (and priority) queues'], ['Delivery', 'Third-party providers (APNs, FCM, SMS, email)'], ['No loss', 'Notification log + retries'], ['Duplicates', 'Dedup by event id'], ['User respect', 'Opt-outs, templates, frequency caps, quiet hours'], ['Visibility', 'Status tracking, queue monitoring, analytics']],
      c: ['key', 'Queue per channel, persist and retry, dedup, and respect user settings.'],
      o: { note: { t: 'Try the Design Board challenge: “Design a notification system”.' } } },
  ],
  code: { title: 'PYTHON · SEND API AND A CHANNEL WORKER', src: `def send(request, caller):
    authenticate(caller)                                         # only trusted internal services
    user = users.get(request.user_id)
    if not settings.opted_in(user.id, request.channel, request.topic): return "skipped"
    if not freq_cap.allow(user.id, request.topic): return "capped"
    body = templates.render(request.template, user.locale, request.params)
    notif = log.insert(id=request.event_id, user=user.id, channel=request.channel, status="pending")
    queue_for(request.channel, request.priority).publish({"id": notif.id, "to": user.contact(request.channel), "body": body})
    return notif.id

def ios_worker(msg):
    if log.status(msg["id"]) == "sent": return                   # dedup redeliveries
    try:
        apns.send(device_token=msg["to"], payload=msg["body"], collapse_id=msg["id"])
        log.mark(msg["id"], "sent")
    except InvalidToken:
        devices.delete_token(msg["to"]); log.mark(msg["id"], "failed")
    except TransientError:
        retry_queue.publish(msg, delay=backoff(msg))             # DLQ after N attempts` },
  quiz: [
    ['Why use a separate queue per notification channel?', ['Cheaper', 'A failing or slow provider in one channel does not block others', 'Required by APNs', 'For ordering'], 1, 'Isolation.'],
    ['What should a worker do when APNs reports an invalid device token?', ['Retry forever', 'Delete the token and stop retrying', 'Send SMS', 'Ignore'], 1, 'App uninstalled.'],
    ['How do you reduce duplicate notifications from at-least-once queues?', ['Disable retries', 'Check an event id in the notification log before sending', 'Use UDP', 'Send twice'], 1, 'Dedup.'],
  ],
},

'design-news-feed': {
  min: 22, ref: 'SDI1 ch.11 (Design a News Feed System) · DDIA ch.1 (Twitter home timelines)',
  learn: ['Scope feed publishing and retrieval', 'Compare fan-out on write (push) and fan-out on read (pull)', 'Use a hybrid approach for celebrities', 'Design the feed cache and hydration path', 'Discuss ranking, pagination and scaling'],
  met: ['Path', 'Approach', 'Cost'],
  nodes: {
    u: { k: 'user', x: 90, y: 260, n: 2, l: 'Users' },
    lb: { x: 250, y: 260, l: 'LB + web servers', i: 'server', sub: 'auth, rate limit', w: 180, t2: 'service' },
    post: { x: 470, y: 120, l: 'Post service', i: 'doc', w: 160, t2: 'service' },
    fan: { x: 470, y: 260, l: 'Fanout service', i: 'route', w: 160, t2: 'worker' },
    feed: { x: 470, y: 410, l: 'News feed service', i: 'layers', w: 170, t2: 'service' },
    graph: { k: 'db', x: 700, y: 120, l: 'Graph DB', i: 'graph', sub: 'followers', w: 150, t2: 'nosql' },
    mq: { x: 700, y: 260, l: 'Message queue', i: 'layers', w: 150, t2: 'queue' },
    fc: { x: 700, y: 410, l: 'News feed cache', i: 'bolt', sub: 'user → [post ids]', w: 180, t2: 'cache' },
    pdb: { k: 'db', x: 920, y: 120, l: 'Post DB + cache', i: 'db', w: 150, t2: 'nosql' },
    ucache: { x: 920, y: 410, l: 'User cache', i: 'user', w: 140, t2: 'cache' },
    note: { k: 'text', x: 920, y: 260, w: 140, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['Ask: mobile, web or both? (both). Important features? (publish a post; see friends’ posts on the news feed). Ordering? (reverse chronological for simplicity; ranking later). Friends per user? (up to 5,000). Traffic? (10 million DAU). Media? (images and videos).', 'Two flows to design: **feed publishing** (a user posts; data is written and propagated to friends’ feeds) and **news feed building** (aggregating friends’ posts in reverse chronological order).'],
      c: ['key', 'Two flows: publishing and building/retrieving the feed. 10 M DAU, up to 5,000 friends.'],
      show: ['u', 'lb', 'note'], o: { note: { t: 'POST /v1/me/feed · GET /v1/me/feed' } }, m: ['scope', 'publish + read', '10 M DAU'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope estimation',
      p: ['10 M DAU, each reading the feed 10 times a day: 100 M feed reads/day ≈ **1,160/s** average (peak ~3×). Each posts once a day on average: 10 M posts/day ≈ **116/s**. With an average of 200 friends, fan-out on write creates 10 M × 200 = **2 billion feed inserts/day** ≈ 23,000/s.', 'Feed cache: storing the latest 500 post ids per user at 8 bytes each = 4 KB per user × 10 M = **40 GB**: fits in a Redis cluster.'],
      c: ['tip', 'Reads ~1.2k/s, posts ~116/s, fan-out inserts ~23k/s; feed cache of ids ≈ 40 GB.'],
      table: [['Quantity', 'Value'], ['Feed reads', '≈ 1,160/s (peak 3,500)'], ['Posts', '≈ 116/s'], ['Fan-out inserts (200 friends)', '≈ 23,000/s'], ['Feed cache (500 ids × 8 B)', '≈ 40 GB']],
      o: { note: { t: '10 M × 200 = 2 B inserts/day' } }, m: ['estimates', '23k inserts/s', '40 GB cache'] },
    { tag: 'STEP 2', n: 'Publishing', h: 'Feed publishing (high level)',
      p: ['`POST /v1/me/feed` with content and auth token. Web servers authenticate and rate-limit (prevent spam). The **post service** persists the post in the post database and cache. The **fanout service** pushes the new post’s id to friends’ news feeds (stored in the **news feed cache**). The **notification service** informs friends of new content (Module 15 previous lesson).'],
      c: ['key', 'Publish: web → post service (store) → fanout service (friends’ feeds) → notifications.'],
      add: ['post', 'fan', 'pdb', 'fc'], o: { note: { t: 'POST → store post → fan-out ids to friends’ feed caches' } }, f: [['u', 'lb', 'acc2', 'post'], ['lb', 'post', 'acc2', ''], ['post', 'pdb', 'acc2', 'store'], ['lb', 'fan', 'acc2', ''], ['fan', 'fc', 'acc2', 'push ids']], m: ['publish', 'post + fan-out', '—'] },
    { tag: 'STEP 2', n: 'Building', h: 'News feed building (high level)',
      p: ['`GET /v1/me/feed`. The **news feed service** fetches the user’s list of post ids from the news feed cache, then **hydrates** them: fetches post content (post cache), author names and avatars (user cache), like counts, media URLs (served by CDN), and returns the assembled feed as JSON.', 'Storing only ids in the feed cache keeps it small; content lives in its own caches and can be updated (edits, likes) in one place.'],
      c: ['key', 'Read: feed cache (ids) → hydrate posts and users from their caches → JSON; media from CDN.'],
      add: ['feed', 'ucache'], o: { feed: { s: 'good' }, note: { t: 'ids from feed cache → posts + users hydrated → CDN media' } }, f: [['u', 'lb', 'acc2', 'get feed'], ['lb', 'feed', 'acc2', ''], ['feed', 'fc', 'acc2', 'ids'], ['feed', 'pdb', 'dim', 'posts'], ['feed', 'ucache', 'dim', 'users']], m: ['read', 'cache ids + hydrate', 'fast'] },
    { tag: 'STEP 3', n: 'Push vs pull', h: 'Deep dive: fan-out on write vs fan-out on read',
      p: ['**Fan-out on write (push)**: on publish, insert the post id into every follower’s feed. Feeds are precomputed, so reads are fast. Cons: the **hotkey problem**: a user with millions of followers makes publishing slow and expensive; work is wasted on inactive users who never read their feed.', '**Fan-out on read (pull)**: build the feed at read time by fetching recent posts from everyone the user follows and merging. No wasted work for inactive users, no celebrity problem, but reads are slow and expensive. DDIA describes Twitter’s move from pull to push for exactly this reason (reads outnumber writes by orders of magnitude).'],
      c: ['key', 'Push: fast reads, expensive celebrity writes. Pull: cheap writes, slow reads.'],
      table: [['', 'Fan-out on write (push)', 'Fan-out on read (pull)'], ['Read latency', 'Fast (precomputed)', 'Slow (merge at read)'], ['Write cost', 'High (× followers)', 'Low'], ['Celebrities', 'Hotkey problem', 'Fine'], ['Inactive users', 'Wasted work', 'No waste']],
      o: { fan: { s: 'hot', p: 'celebrity: 50 M inserts' }, note: { t: 'Reads ≫ writes → push favoured, except celebrities' } } },
    { tag: 'STEP 3', n: 'Hybrid', h: 'Deep dive: the hybrid approach',
      p: ['Use **push for most users** (fast reads) and **pull for celebrities**: their posts are not fanned out; when a user loads the feed, the service merges their precomputed feed with recent posts from the (few) celebrities they follow, fetched on demand. Consistent hashing spreads requests and data for hot users.', 'Also skip fan-out to inactive users (fetch on demand if they return).'],
      c: ['key', 'Hybrid: push for normal users, pull for celebrities and inactive users.'],
      o: { fan: { s: 'good', p: 'skip celebrities + inactive' }, feed: { p: 'merge: cache ids + celebrity posts' }, note: { t: 'feed = precomputed ∪ recent posts of followed celebrities' } }, d: ['+ Hybrid push/pull'], m: ['hybrid', 'push + pull for celebs', 'balanced'] },
    { tag: 'STEP 3', n: 'Fanout service', h: 'Deep dive: inside the fanout service',
      p: ['On publish: (1) fetch friend/follower ids from the **graph database**; (2) fetch friends’ info from the user cache and **filter** by settings (muted friends, privacy: shared with a subset); (3) send the friend list and new post id to a **message queue**; (4) **fanout workers** consume and insert `<post_id, user_id>` into each friend’s **news feed cache** (only ids, keeping memory small, and a bounded list so old entries drop off: users rarely scroll back thousands of posts).', 'Asynchronous fan-out keeps publishing fast; the poster gets a quick acknowledgement.'],
      c: ['tip', 'Graph DB → filter by settings → queue → workers insert ids into bounded per-user feed lists.'],
      add: ['graph', 'mq'], o: { mq: { s: 'good', p: 'fan-out jobs' }, fc: { p: 'LPUSH + LTRIM 500' }, note: { t: 'friends → filter (mute/privacy) → queue → workers → feed cache' } }, f: [['fan', 'graph', 'dim', 'followers'], ['fan', 'mq', 'acc2', ''], ['mq', 'fc', 'acc2', 'insert ids']] },
    { tag: 'STEP 3', n: 'Caches', h: 'Deep dive: cache architecture',
      p: ['Xu splits caching into five layers: **news feed** (ids per user), **content** (post data; hot posts in a separate hot cache), **social graph** (followers/following), **action** (did the user like/reply/share a post), and **counters** (likes, replies, followers). Each scales independently and has its own eviction and consistency policy.', 'Pagination uses cursors over the feed list (post id/time), not offsets, so new posts at the top do not shift pages.'],
      c: ['tip', 'Separate caches for feed ids, content, graph, actions and counters; cursor pagination.'],
      table: [['Cache', 'Holds'], ['News feed', 'Post ids per user'], ['Content', 'Post bodies (hot cache for viral posts)'], ['Social graph', 'Followers / following'], ['Action', 'Liked / replied / shared flags'], ['Counters', 'Like, reply, follower counts']],
      o: { fc: { p: null }, note: { t: 'GET /v1/me/feed?cursor=<last_post_id>&limit=20' } } },
    { tag: 'STEP 4', n: 'Wrap up', h: 'Step 4: ranking and scaling',
      p: ['Real feeds are **ranked**, not chronological: candidate generation (posts from friends, groups, recommendations) → scoring with an ML model (likelihood of engagement, recency, relationship strength) → filtering and diversity. Ranking runs at read time on a few hundred candidates.', 'Scaling talking points: vertical vs horizontal database scaling, SQL vs NoSQL, master-slave replication and read replicas, consistency models, database sharding, keeping web tiers stateless, caching as much as possible, multiple data centres, decoupling with message queues, and monitoring key metrics (QPS at peak, feed refresh latency).'],
      c: ['key', 'Mention ranking pipelines and Xu’s scaling checklist in the wrap-up.'],
      o: { note: { t: 'candidates → ML score → filter/diversify → page' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: news feed',
      table: [['Decision', 'Choice'], ['Publish', 'Post service + async fan-out'], ['Read', 'Feed ids from cache + hydration'], ['Fan-out', 'Hybrid: push normal users, pull celebrities'], ['Feed cache', 'Bounded id lists (≈ 40 GB)'], ['Caches', 'Feed, content, graph, action, counters'], ['Ranking', 'Candidates → model → page']],
      c: ['key', 'Precompute for the common case, pull for the extremes, cache ids and hydrate.'],
      o: { note: { t: 'Try the Design Board challenge: “Design a news feed”.' } } },
  ],
  code: { title: 'PYTHON + REDIS · HYBRID FAN-OUT AND FEED READ', src: `CELEB_THRESHOLD = 100_000
FEED_LEN = 500

def on_post(author_id, post_id):
    posts.save(post_id)
    if followers.count(author_id) >= CELEB_THRESHOLD:
        return                                        # celebrities: pulled at read time
    for batch in followers.iter_active(author_id, batch=1000):
        fanout_queue.publish({"post": post_id, "users": batch})

def fanout_worker(job):
    pipe = redis.pipeline()
    for uid in job["users"]:
        pipe.lpush(f"feed:{uid}", job["post"]); pipe.ltrim(f"feed:{uid}", 0, FEED_LEN - 1)
    pipe.execute()

def read_feed(user_id, cursor=None, limit=20):
    ids = redis.lrange(f"feed:{user_id}", 0, FEED_LEN - 1)
    for celeb in following.celebrities(user_id):           # pull side of the hybrid
        ids += posts.recent_ids(celeb, limit=20)
    ids = sorted(set(ids), reverse=True)                   # Snowflake ids sort by time
    page = [i for i in ids if cursor is None or i < cursor][:limit]
    return hydrate(page)                                   # posts + users + counters from caches` },
  quiz: [
    ['What is the main drawback of fan-out on write?', ['Slow reads', 'Expensive writes for users with huge follower counts (hotkey problem)', 'No caching', 'Inconsistent ordering'], 1, 'Celebrities.'],
    ['What does the news feed cache store per user in Xu’s design?', ['Full post bodies', 'A bounded list of post ids', 'Images', 'Follower lists'], 1, 'Small.'],
    ['How does the hybrid approach treat celebrities?', ['Pushes to all followers', 'Their posts are pulled and merged at read time', 'Blocks them', 'Caches nothing'], 1, 'Pull for celebs.'],
  ],
},

'design-chat': {
  min: 22, ref: 'SDI1 ch.12 (Design a Chat System)',
  learn: ['Scope one-on-one and group chat with presence', 'Choose connection technology (WebSocket) and stateful vs stateless services', 'Design the message storage and ID scheme', 'Design one-on-one, multi-device and small-group message flows', 'Implement online presence with heartbeats'],
  met: ['Component', 'Technology', 'Why'],
  nodes: {
    a: { k: 'user', x: 90, y: 140, n: 1, l: 'User A' },
    b: { k: 'user', x: 90, y: 390, n: 1, l: 'User B' },
    sd: { x: 300, y: 70, l: 'Service discovery', i: 'key', sub: 'ZooKeeper', w: 170, t2: 'coord' },
    api: { x: 300, y: 260, l: 'API servers', i: 'server', sub: 'login, profile', w: 160, t2: 'service' },
    c1: { x: 520, y: 140, l: 'Chat server 1', i: 'chat', sub: 'WebSocket', w: 170, t2: 'ws' },
    c2: { x: 520, y: 390, l: 'Chat server 2', i: 'chat', sub: 'WebSocket', w: 170, t2: 'ws' },
    idg: { x: 750, y: 70, l: 'ID generator', i: 'flag', w: 150, t2: 'idgen' },
    sync: { x: 750, y: 260, l: 'Message sync queue', i: 'layers', sub: 'per recipient', w: 190, t2: 'queue' },
    kv: { k: 'db', x: 750, y: 440, l: 'KV store', i: 'db', sub: 'chat history', w: 160, t2: 'kv' },
    pres: { x: 930, y: 260, l: 'Presence', i: 'eye', sub: 'heartbeats', w: 130, t2: 'service' },
    push: { x: 930, y: 440, l: 'Push notif.', i: 'bolt', w: 120, t2: 'notify' },
    note: { k: 'text', x: 300, y: 470, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['Ask: one-on-one or group? (both). Mobile or web? (both). Scale? (50 million DAU). Group size limit? (100 people). Features? (1-on-1 chat, group chat, online indicator; text only). Message size limit? (100,000 characters). End-to-end encryption? (not required for now). Chat history retention? (forever). Multiple devices per account? (yes). Push notifications? (yes).', 'Xu’s target looks like Facebook Messenger / WhatsApp / Discord at a simplified scale.'],
      c: ['key', '1-on-1 + groups (≤ 100), online presence, multi-device, history forever, push; 50 M DAU.'],
      show: ['a', 'b', 'note'], o: { note: { t: 'Low latency delivery · small groups · presence · multi-device · forever history' } }, m: ['scope', '50 M DAU', 'groups ≤ 100'] },
    { tag: 'STEP 2', n: 'Protocol', h: 'Choosing how clients connect',
      p: ['Sending can use plain HTTP (keep-alive), but **receiving** requires server push. Short polling wastes resources; long polling has issues (sender and receiver may be on different servers, no good disconnect detection, inefficient for inactive users). **WebSocket** is bidirectional and persistent over one connection, starting as HTTP and upgrading, working through most firewalls (ports 80/443). Use WebSocket for both sending and receiving (Module 10).'],
      c: ['key', 'WebSocket for both directions; HTTP for everything else (login, profiles).'],
      add: ['c1', 'c2'], o: { note: { t: 'Short poll ✗ · long poll ✗ · WebSocket ✓' } }, f: [['a', 'c1', 'good', 'ws'], ['b', 'c2', 'good', 'ws']], m: ['protocol', 'WebSocket', 'bidirectional'] },
    { tag: 'STEP 2', n: 'Components', h: 'High-level design: stateless, stateful, third-party',
      p: ['**Stateless services** (behind a load balancer): login, signup, user profiles, group management; and **service discovery**, which recommends the best chat server for a client (by location, capacity), e.g. with ZooKeeper. **Stateful service**: the **chat servers**, each holding persistent WebSocket connections; a client stays connected to one server as long as it is available. **Third-party**: push notifications for offline users.', 'Scalability: one server could theoretically hold 1 M connections (~10 KB each = 10 GB), but a single server is a SPOF; we distribute.'],
      c: ['key', 'Stateless API + service discovery; stateful chat servers; push notifications for offline users.'],
      add: ['api', 'sd', 'push'], o: { sd: { s: 'good', p: 'assigns chat server 1' }, note: { t: 'Login → discovery picks a chat server → WebSocket to it' } }, f: [['a', 'api', 'acc2', 'login'], ['api', 'sd', 'dim', ''], ['a', 'c1', 'good', 'ws']], m: ['architecture', 'stateless + stateful', 'SPOF avoided'] },
    { tag: 'STEP 2', n: 'Storage', h: 'Storage: key-value for chat history',
      p: ['Two kinds of data: generic data (profiles, settings, friend lists) in relational databases with replication and sharding; and **chat history**, enormous (Facebook Messenger and WhatsApp handle ~60 billion messages a day), mostly **recent** messages read, with random access (search, jump to mentions), and a read:write ratio around 1:1 for 1-on-1 chat.', 'Xu recommends a **key-value store** (horizontal scaling, low latency; Facebook uses HBase, Discord used Cassandra): relational indexes struggle with this volume and long-tail access.'],
      c: ['key', 'Chat history → horizontally scalable key-value/wide-column store, optimised for recent messages.'],
      add: ['kv'], table: [['Table', 'Key', 'Columns'], ['message (1-on-1)', 'message_id', 'from, to, content, created_at'], ['group_message', '(channel_id, message_id)', 'user_id, content, created_at']],
      o: { note: { t: 'Recent messages hot · ~1:1 read/write · key-value scales out' } }, f: [['c1', 'kv', 'acc2', 'store']], m: ['storage', 'KV / wide-column', 'volume + recency'] },
    { tag: 'STEP 3', n: 'Message ids', h: 'Deep dive: message IDs and ordering',
      p: ['Messages need ids that are **unique** and **sortable by time** so clients can order them and fetch newer ones. Options: a global Snowflake generator (Module 14), or a **local sequence number generator** per conversation (ids unique and ordered only within one channel, which is all ordering needs, and easier to implement).', 'The KV key for a group message is `(channel_id, message_id)`, so a channel’s messages are stored together, sorted.'],
      c: ['tip', 'Time-sortable ids; per-conversation sequences suffice for ordering within a channel.'],
      add: ['idg'], o: { idg: { s: 'good', p: 'per-channel sequence / Snowflake' }, note: { t: 'key (channel_id, message_id) → messages stored sorted per channel' } }, f: [['c1', 'idg', 'dim', 'next id']] },
    { tag: 'STEP 3', n: '1-on-1 flow', h: 'Deep dive: one-on-one message flow',
      p: ['User A sends a message to chat server 1 → chat server 1 obtains a message id → sends it to the **message sync queue** → the message is stored in the KV store → if B is **online**, it is forwarded to chat server 2 where B is connected, which pushes it over B’s WebSocket; if B is **offline**, push notification servers send a notification.', 'Persist before or alongside delivery so a reconnecting B can fetch what it missed.'],
      c: ['key', 'Send → id → sync queue → store → online: push via B’s chat server; offline: push notification.'],
      add: ['sync'], o: { c2: { s: 'good', p: 'B online → deliver' }, note: { t: 'A → c1 → id → queue → KV → c2 → B (or APNs/FCM if offline)' } }, f: [['a', 'c1', 'acc2', 'send'], ['c1', 'sync', 'acc2', ''], ['sync', 'kv', 'acc2', 'store'], ['sync', 'c2', 'good', 'deliver'], ['c2', 'b', 'good', 'push']], m: ['1-on-1', 'sync queue + KV', 'online/offline paths'] },
    { tag: 'STEP 3', n: 'Multi-device', h: 'Deep dive: message sync across devices',
      p: ['A user may be logged in on phone and laptop, each with its own WebSocket. Each device keeps **cur_max_message_id**: the latest message id it has. New messages for the device are those where the recipient is the user and `message_id > cur_max_message_id`, so each device fetches exactly what it lacks from the KV store on reconnect.', 'Because ids are sortable, this simple watermark works without per-device server state.'],
      c: ['tip', 'Each device syncs from its own max message id; sortable ids make the query trivial.'],
      o: { b: { l: 'User B (phone + laptop)' }, kv: { p: 'WHERE id > cur_max_message_id' }, note: { t: 'phone max = 1051 · laptop max = 1043 → laptop fetches 1044…1051' } } },
    { tag: 'STEP 3', n: 'Groups', h: 'Deep dive: small group chat',
      p: ['For small groups (≤ 100), when A sends to a group of 3, the message is **copied into each member’s message sync queue** (inbox). Each recipient only checks its own inbox, simplifying sync. With small groups, storing a copy per recipient is acceptable; for large groups (thousands), fan-out on write becomes too expensive and you would fetch from the channel instead (as in the news feed hybrid).'],
      c: ['tip', 'Small groups: copy to each member’s inbox (fan-out on write). Large channels: read from the channel.'],
      o: { sync: { p: 'inbox per member' }, note: { t: 'group of 3 → 3 inbox copies · group of 100 → 100 copies (OK)' } } },
    { tag: 'STEP 3', n: 'Presence', h: 'Deep dive: online presence',
      p: ['Presence servers manage online status (communicating with clients over WebSocket). **Login**: set status online with last_active_at in a KV store. **Logout**: set offline. **Disconnection**: networks are flaky; flipping status on every brief disconnect would be noisy, so clients send **heartbeats** (e.g. every 5 s); if none arrives within 30 s, mark offline.', '**Fan-out**: status changes are published to channels for each friend (pub/sub). Fine for small groups; for large groups (e.g. 100,000 members), fetch status only on demand (entering a group or refreshing the friend list).'],
      c: ['key', 'Heartbeats with a timeout decide presence; publish status changes to friends, on demand for large groups.'],
      add: ['pres'], o: { pres: { s: 'good', p: 'heartbeat every 5 s, offline after 30 s' }, note: { t: 'status → pub/sub channel per friend pair' } }, f: [['b', 'pres', 'dim', 'heartbeat'], ['pres', 'c1', 'dim', 'B online']] },
    { tag: 'STEP 4', n: 'Wrap up', h: 'Step 4: wrap up',
      p: ['Extensions: **media** (photos, videos: compression, cloud storage, thumbnails), **end-to-end encryption** (only sender and recipient can read: Signal protocol), **client-side caching** to reduce data transfer, **load time** improvement (Slack’s geographically distributed network caching users’ data and channels), and **error handling**: a chat server going offline (service discovery assigns a new server and clients reconnect), and **message resend** with retries and queues.'],
      c: ['tip', 'Wrap up with media, E2EE, caching, latency and failure handling.'],
      o: { note: { t: 'Media · E2EE · client cache · reconnect + resend' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: chat system',
      table: [['Concern', 'Design'], ['Connection', 'WebSocket to stateful chat servers'], ['Placement', 'Service discovery (ZooKeeper)'], ['Storage', 'Key-value store, key (channel, message_id)'], ['Ordering', 'Time-sortable / per-channel sequence ids'], ['Delivery', 'Sync queue; push notification if offline'], ['Multi-device', 'cur_max_message_id per device'], ['Presence', 'Heartbeats + pub/sub fan-out']],
      c: ['key', 'Stateful connections, durable ordered storage, per-device sync and heartbeat presence.'],
      o: { note: { t: 'Try the Design Board challenge: “Design a chat system”.' } } },
  ],
  code: { title: 'PYTHON · DELIVERY, MULTI-DEVICE SYNC AND PRESENCE', src: `def on_message(sender, channel_id, text):
    msg_id = seq.next(channel_id)                                    # per-channel sequence
    kv.put((channel_id, msg_id), {"from": sender, "text": text, "ts": now()})
    for member in channels.members(channel_id) - {sender}:
        inbox_queue(member).publish({"channel": channel_id, "id": msg_id})
        server = sessions.server_of(member)                          # user → chat server registry
        if server: server.push(member, channel_id, msg_id)
        else: push_notifications.send(member, preview(text))

def sync(device, user):                                              # on (re)connect
    return kv.scan_inbox(user, after=device.cur_max_message_id)      # ids are time-sortable

HEARTBEAT_TIMEOUT = 30
def on_heartbeat(user):
    presence.set(user, "online", ttl=HEARTBEAT_TIMEOUT)              # expires → offline
    if presence.changed(user): pubsub.publish_to_friends(user, "online")` },
  quiz: [
    ['Why are chat servers stateful?', ['They store history', 'They hold persistent WebSocket connections for specific users', 'They cache profiles', 'They run consensus'], 1, 'Connections.'],
    ['How does a device know which messages it is missing?', ['Server tracks per-device state', 'It compares message ids greater than its cur_max_message_id', 'Timestamps from its clock', 'It re-downloads everything'], 1, 'Watermark.'],
    ['How is presence robust to brief network drops?', ['Instant offline on disconnect', 'Heartbeats with a timeout before marking offline', 'Polling every hour', 'Ignoring disconnects'], 1, 'Grace period.'],
  ],
},

'design-autocomplete': {
  min: 20, ref: 'SDI1 ch.13 (Design A Search Autocomplete System)',
  learn: ['Scope typeahead with top-k suggestions and latency limits', 'Design a trie with cached top-k at each node', 'Separate the data gathering service from the query service', 'Store and serve the trie (cache, document store, KV)', 'Scale with sharding by prefix and handle filtering and freshness'],
  met: ['Component', 'Choice', 'Why'],
  nodes: {
    u: { k: 'user', x: 90, y: 260, n: 1, l: 'User typing' },
    lb: { x: 280, y: 260, l: 'LB + API', i: 'server', w: 150, t2: 'service' },
    tc: { x: 500, y: 160, l: 'Trie cache', i: 'bolt', sub: 'prefix → top k', w: 170, t2: 'cache' },
    tdb: { k: 'db', x: 500, y: 380, l: 'Trie DB', i: 'db', sub: 'snapshots', w: 160, t2: 'kv' },
    logs: { k: 'doc', x: 760, y: 450, l: 'Analytics logs', i: 'doc', sub: 'query, time', w: 170, t2: 'obj' },
    agg: { x: 760, y: 300, l: 'Aggregators', i: 'filter', sub: 'weekly counts', w: 170, t2: 'worker' },
    wk: { x: 760, y: 150, l: 'Trie builders', i: 'gear', w: 160, t2: 'worker' },
    note: { k: 'text', x: 280, y: 450, w: 340, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['Ask: Is matching only at the beginning of a query? (yes, prefix). How many suggestions? (5). How are they chosen? (by historical query popularity). Spell check? (no). Language? (English, lowercase alphabetic). Scale? (10 million DAU).', 'Requirements: **fast** (results within ~100 ms, or typing stutters), **relevant**, **sorted** by popularity, **scalable**, **highly available**.'],
      c: ['key', 'Prefix match, top 5 by popularity, < 100 ms, 10 M DAU, highly available.'],
      show: ['u', 'note'], o: { note: { t: 'typing “din” → dinner, dingo, dinosaur, ding, dine' } }, m: ['scope', 'top 5 by popularity', '< 100 ms'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope estimation',
      p: ['10 M DAU × 10 searches/day × 20 characters typed (one request per keystroke) = 2 billion requests/day ≈ **24,000 QPS**, peak ~48,000. Assuming 20% of daily queries are new: 10 M × 10 × 20 bytes × 0.2 ≈ **0.4 GB of new data per day**.', 'Requests are tiny, very frequent and latency-critical: answers must come from memory.'],
      c: ['tip', '~24k QPS (peak ~48k) of tiny latency-critical requests; ~0.4 GB of new query data per day.'],
      table: [['Quantity', 'Value'], ['Requests/day', '2 billion'], ['QPS', '≈ 24,000 (peak 48,000)'], ['New data/day', '≈ 0.4 GB']],
      o: { note: { t: '10 M × 10 × 20 = 2 × 10⁹ requests/day' } }, m: ['estimates', '24k QPS', 'memory-served'] },
    { tag: 'STEP 2', n: 'High level', h: 'High-level design: two services',
      p: ['**Data gathering service**: collects user input queries and aggregates them in real time or batch (a frequency table: query → count). **Query service**: given a prefix, returns the 5 most frequent queries starting with it.', 'A naive SQL query (`WHERE query LIKE \'din%\' ORDER BY frequency DESC LIMIT 5`) works for small data but becomes a bottleneck at scale. We need a data structure built for prefix lookups: the **trie**.'],
      c: ['key', 'Split gathering (offline aggregation) from querying (fast lookups).'],
      add: ['lb'], o: { note: { t: 'SELECT … LIKE "din%" ORDER BY freq DESC LIMIT 5 → too slow at scale' } }, f: [['u', 'lb', 'acc2', 'prefix']], m: ['services', 'gather + query', 'separated'] },
    { tag: 'STEP 3', n: 'Trie', h: 'Deep dive: the trie',
      p: ['A **trie** (prefix tree) stores strings by characters: each node is a prefix, children extend it by one character, and nodes for complete queries store their frequency. Finding top-k for a prefix: (1) find the prefix node, O(p); (2) traverse the subtree to collect all queries, O(c); (3) sort and take k, O(c log c). Step 2 is too slow for popular short prefixes with huge subtrees.'],
      c: ['tip', 'A trie answers prefix queries, but scanning the subtree for top-k is too slow.'],
      add: ['tc'], o: { tc: { l: 'Trie', sub: 'prefix nodes + frequencies' }, note: { t: 'O(p) + O(c) + O(c log c) per query' } }, f: [['lb', 'tc', 'acc2', 'lookup']] },
    { tag: 'SOLUTION', n: 'Optimise', h: 'Deep dive: two optimisations',
      p: ['**Limit the prefix length**: users rarely type long queries before choosing a suggestion; cap at, say, 50 characters, so finding the node is O(1). **Cache top-k at each node**: store the 5 most popular queries for every prefix node, so a lookup is just: find node, return its cached list: **O(1)**. The trade-off is extra space (k entries per node), well worth it for latency.', 'Now each request is a constant-time lookup in memory.'],
      c: ['key', 'Cap prefix length + store top-k at each node = O(1) lookups at the cost of memory.'],
      o: { tc: { s: 'good', l: 'Trie cache', sub: 'node “din” → [dinner, dingo, …]' }, note: { t: 'find node (≤ 50 chars) → return cached top 5' } }, d: ['+ Prefix cap', '+ Top-k cached per node'], m: ['trie', 'top-k per node', 'O(1)'] },
    { tag: 'STEP 3', n: 'Gathering', h: 'Deep dive: data gathering',
      p: ['Updating the trie on every keystroke-query in real time is impractical (billions of updates per day; top suggestions do not change minute to minute). Instead: **analytics logs** record raw queries (query, timestamp), append-only; **aggregators** periodically (e.g. weekly for most products; more often for real-time apps like Twitter) aggregate into a frequency table; **workers** build a new trie from the aggregated data and store it in the **trie DB**; the **trie cache** (distributed in memory) loads a snapshot from the trie DB weekly.'],
      c: ['key', 'Logs → periodic aggregation → rebuild trie offline → load snapshot into the serving cache.'],
      add: ['logs', 'agg', 'wk', 'tdb'], o: { note: { t: 'Weekly: logs → counts per query/week → build trie → DB → cache' } }, f: [['lb', 'logs', 'dim', 'log query'], ['logs', 'agg', 'acc2', ''], ['agg', 'wk', 'acc2', ''], ['wk', 'tdb', 'acc2', 'snapshot'], ['tdb', 'tc', 'good', 'load']] },
    { tag: 'STEP 3', n: 'Trie storage', h: 'Deep dive: storing the trie',
      p: ['Two options for the trie DB: a **document store** (serialize the whole trie snapshot weekly, e.g. MongoDB), or a **key-value store** mapping every prefix to its node data (`prefix → [top-k queries with counts]`), which maps the trie onto a hash table and is easy to shard.', 'The query service reads from the trie cache; on a cache miss, it falls back to the DB.'],
      c: ['tip', 'Serialize snapshots to a document store, or store prefix → top-k in a key-value store.'],
      o: { tdb: { s: 'good', p: 'prefix → top-k (KV)' }, note: { t: '“din” → [(dinner, 34k), (dingo, 21k), …]' } } },
    { tag: 'STEP 3', n: 'Query service', h: 'Deep dive: optimising the query path',
      p: ['Request: user types → API servers → trie cache → top-k → client. Optimisations: **AJAX requests** (no page reload), **browser caching** (suggestions change rarely: `Cache-Control: max-age=3600` as Google does), **data sampling** (log only 1 in N requests to reduce logging volume), and **debouncing** keystrokes on the client.', '**Filter layer**: before returning results, remove hateful, violent, sexually explicit or dangerous suggestions; remove from the trie physically in the next build.'],
      c: ['tip', 'Browser caching, sampling, debouncing, and a filter layer for unsafe suggestions.'],
      o: { lb: { sub: 'filter layer' }, note: { t: 'Cache-Control: private, max-age=3600 · log 1 in 10 queries' } } },
    { tag: 'STEP 3', n: 'Scale', h: 'Deep dive: scaling the storage',
      p: ['When the trie no longer fits on one server, **shard by prefix**. Naive sharding by first character (a–m, n–z, or 26 shards) is uneven: far more words start with “c” than “x”. Xu proposes a **shard map manager** that groups prefixes by historical data distribution (e.g. “s” alone on one shard, “u”–“z” together on another) so shards hold similar load.', 'Replicate shards for availability and read throughput.'],
      c: ['key', 'Shard by prefix using a data-driven shard map, not raw first letters; replicate for availability.'],
      o: { tc: { p: 'shards via shard map' }, note: { t: 'shard map: {s} → shard 1 · {u, v, w, x, y, z} → shard 7' } } },
    { tag: 'STEP 4', n: 'Wrap up', h: 'Step 4: wrap up',
      p: ['Follow-ups: **multi-language** support (store Unicode characters in trie nodes), **country-specific** suggestions (build different tries per country, served via CDN), **real-time trending** queries (weekly rebuilds miss breaking news: reduce the working dataset by sharding, give recent queries more weight in ranking, and use stream processing (Module 11) to update hot prefixes quickly).'],
      c: ['tip', 'Unicode tries, per-country tries, and streaming updates for trending queries.'],
      o: { note: { t: 'Trending: stream counts with time decay → patch hot prefixes' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: autocomplete',
      table: [['Decision', 'Choice'], ['Data structure', 'Trie with top-k cached per node'], ['Lookup', 'O(1) after prefix cap'], ['Gathering', 'Logs → weekly aggregation → offline build'], ['Storage', 'Trie DB (doc or KV) + in-memory cache'], ['Client', 'AJAX, debouncing, browser cache'], ['Scale', 'Shard map by prefix distribution'], ['Safety', 'Filter layer']],
      c: ['key', 'Precompute answers offline; serve constant-time lookups from memory.'],
      o: { note: { t: 'Open on board to sketch the gathering + query pipelines.' } } },
  ],
  code: { title: 'PYTHON · TRIE WITH TOP-K CACHED AT EACH NODE', src: `import heapq

class Node:
    __slots__ = ("children", "top")
    def __init__(self): self.children, self.top = {}, []            # top: [(freq, query)] size ≤ k

def build(freqs: dict[str, int], k=5, max_len=50) -> Node:
    root = Node()
    for q, f in freqs.items():
        node, q = root, q[:max_len]
        for ch in q:
            node = node.children.setdefault(ch, Node())
            heapq.heappush(node.top, (f, q))                          # keep the k most frequent
            if len(node.top) > k: heapq.heappop(node.top)
    return root

def suggest(root: Node, prefix: str):
    node = root
    for ch in prefix[:50]:
        node = node.children.get(ch)
        if node is None: return []
    return [q for f, q in sorted(node.top, reverse=True)]             # O(1)-ish: k items

trie = build({"dinner": 34000, "dingo": 21000, "dinosaur": 18000, "ding": 9000, "dine": 7000, "dinghy": 500})
print(suggest(trie, "din"))` },
  quiz: [
    ['Why cache the top-k queries at each trie node?', ['To save memory', 'So a lookup returns results without traversing the subtree', 'For spell checking', 'For sharding'], 1, 'O(1) reads.'],
    ['Why not update the trie on every query in real time?', ['Tries cannot be updated', 'Billions of updates per day are costly and top suggestions change slowly', 'It breaks sorting', 'Users prefer stale data'], 1, 'Batch rebuild.'],
    ['Why is sharding by first letter a poor idea?', ['Too many shards', 'Letters have very uneven numbers of queries, causing imbalance', 'Tries need one shard', 'Letters change'], 1, 'Skew.'],
  ],
},

'design-video-platform': {
  min: 22, ref: 'SDI1 ch.14 (Design YouTube)',
  learn: ['Scope upload and streaming for a video platform and estimate CDN cost', 'Design the upload path with pre-signed URLs and object storage', 'Build a transcoding pipeline as a DAG of tasks', 'Stream with adaptive bitrate protocols through CDNs', 'Optimise speed, safety and cost; handle errors'],
  met: ['Path', 'Component', 'Key idea'],
  nodes: {
    up: { k: 'user', x: 90, y: 140, n: 1, l: 'Uploader' },
    view: { k: 'user', x: 90, y: 400, n: 2, l: 'Viewers' },
    api: { x: 300, y: 140, l: 'API servers', i: 'server', sub: 'metadata, pre-signed URL', w: 190, t2: 'service' },
    orig: { k: 'db', x: 520, y: 140, l: 'Original storage', i: 'folder', sub: 'blob', w: 170, t2: 'obj' },
    tq: { x: 520, y: 300, l: 'Transcoding queue', i: 'layers', w: 170, t2: 'queue' },
    tr: { x: 740, y: 300, l: 'Transcoding servers', i: 'gear', sub: 'DAG workers', w: 190, t2: 'worker' },
    ts: { k: 'db', x: 740, y: 140, l: 'Transcoded storage', i: 'folder', w: 180, t2: 'obj' },
    cdn: { x: 520, y: 450, l: 'CDN', i: 'globe', sub: 'popular videos', w: 150, t2: 'cdn' },
    meta: { k: 'db', x: 300, y: 300, l: 'Metadata DB + cache', i: 'db', w: 180, t2: 'sql' },
    note: { k: 'text', x: 830, y: 450, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['Ask: Important features? (upload and watch videos). Clients? (mobile, web, smart TV). DAU? (5 million). Average time per day? (30 minutes). International users? (yes). Resolutions? (most). Encryption? (yes). File size limit? (1 GB). Use cloud services? (yes: building everything from scratch is unrealistic; leverage CDN and blob storage).', 'Requirements: fast uploads, smooth streaming, ability to change quality, low infrastructure cost, high availability, scalability, reliability.'],
      c: ['key', 'Upload + stream; 5 M DAU, 30 min/day; global; adaptive quality; low cost; use cloud CDN and blob storage.'],
      show: ['up', 'view', 'note'], o: { note: { t: 'Upload ≤ 1 GB · stream smoothly · switch quality · cost matters' } }, m: ['scope', 'upload + stream', 'cost-sensitive'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope: storage and CDN cost',
      p: ['5 M DAU, 5 videos watched per day each; 10% of users upload 1 video/day; average video 300 MB. **Storage per day**: 5 M × 10% × 300 MB = **150 TB**. **CDN cost**: serving 5 M × 5 videos × 0.3 GB = 7.5 PB/day; at $0.02 per GB, that is **$150,000 per day**.', 'CDN cost dominates: the design must reduce it (serve only popular videos from the CDN, encode efficiently).'],
      c: ['warn', '150 TB of new video per day and ~$150k/day of CDN egress: cost is the central constraint.'],
      table: [['Quantity', 'Value'], ['Uploads/day', '500,000 × 300 MB'], ['New storage/day', '150 TB'], ['Views/day', '25 M × 0.3 GB = 7.5 PB'], ['CDN @ $0.02/GB', '$150,000/day']],
      o: { note: { t: '5 M × 5 × 0.3 GB × $0.02 = $150,000/day' } }, m: ['estimates', '150 TB/day', '$150k/day CDN'] },
    { tag: 'STEP 2', n: 'Upload', h: 'High-level design: upload flow',
      p: ['Upload consists of two processes in parallel: (a) **upload the actual video**: the client gets a **pre-signed URL** from the API servers and uploads directly to **original storage** (blob storage), avoiding pushing gigabytes through API servers; (b) **update metadata** (title, description, size, format) via API servers into the **metadata DB and cache**.', 'When the upload completes, the storage emits an event that puts a job on the **transcoding queue**.'],
      c: ['key', 'Upload bytes directly to blob storage with a pre-signed URL; metadata via API servers.'],
      add: ['api', 'orig', 'meta', 'tq'], o: { orig: { s: 'good', p: 'PUT via pre-signed URL' }, note: { t: 'API issues pre-signed URL (expires 1 h) → client PUTs to blob storage' } }, f: [['up', 'api', 'acc2', 'metadata'], ['api', 'meta', 'acc2', ''], ['up', 'orig', 'good', 'upload bytes'], ['orig', 'tq', 'acc2', 'new video event']], m: ['upload', 'pre-signed URL', 'direct to blob'] },
    { tag: 'STEP 2', n: 'Transcoding', h: 'Why transcode?',
      p: ['Raw video is huge (an hour of HD at 60 fps can be hundreds of GB) and in arbitrary formats. **Transcoding** (encoding) converts it into compressed formats and multiple **resolutions and bitrates**: devices and browsers support specific formats; viewers on slow networks need low bitrates; adaptive streaming switches between them as bandwidth changes.', 'Formats consist of a **container** (MP4, WebM: holds video, audio and metadata) and **codecs** (H.264, VP9, AV1, HEVC: compression algorithms).'],
      c: ['tip', 'Transcode into several codecs/resolutions/bitrates so every device and network gets a playable stream.'],
      add: ['tr', 'ts'], o: { tr: { s: 'good', p: '360p … 4K, H.264 + VP9/AV1' }, note: { t: 'container (MP4) + codec (H.264/AV1) × resolutions × bitrates' } }, f: [['tq', 'tr', 'acc2', 'job'], ['tr', 'ts', 'good', 'outputs']], m: ['transcode', 'multi-bitrate', 'device + network fit'] },
    { tag: 'STEP 2', n: 'Streaming', h: 'High-level design: streaming flow',
      p: ['Viewers stream from the **CDN** edge closest to them. Streaming protocols split videos into small segments and offer multiple bitrates: **MPEG-DASH**, **Apple HLS**, Microsoft Smooth Streaming, Adobe HDS. The player downloads a manifest, then fetches segments, switching bitrate up or down based on measured bandwidth (**adaptive bitrate streaming**).', 'Videos stream continuously; the player does not wait for the whole file.'],
      c: ['key', 'Segmented adaptive bitrate streaming (HLS/DASH) from CDN edges.'],
      add: ['cdn'], o: { cdn: { s: 'good', p: 'segments + manifests' }, note: { t: 'manifest.m3u8 → segment_720p_0042.ts … switch to 480p when slow' } }, f: [['ts', 'cdn', 'acc2', ''], ['cdn', 'view', 'good', 'HLS/DASH']], m: ['stream', 'CDN + ABR', 'smooth playback'] },
    { tag: 'STEP 3', n: 'DAG', h: 'Deep dive: transcoding as a DAG',
      p: ['Different creators need different processing (thumbnails, watermarks, resolutions). Facebook’s streaming video engine uses a **directed acyclic graph (DAG)** programming model: the original video is split into video, audio and metadata; **video tasks** (inspection, encoding to multiple resolutions, thumbnail generation, watermarking) and **audio encoding** run in parallel; then results are merged.', 'Architecture: **preprocessor** (splits video into GOP-aligned segments, generates the DAG from configuration, caches segments), **DAG scheduler** (splits the DAG into stages of tasks and enqueues them), **resource manager** (task queue, worker queue, running queue; a task scheduler picks the best worker for each task), **task workers**, **temporary storage**, and the **encoded video** output.'],
      c: ['key', 'DAG of parallel tasks: preprocessor → DAG scheduler → resource manager → workers → merge.'],
      table: [['Component', 'Role'], ['Preprocessor', 'Split into GOPs, build DAG, cache segments'], ['DAG scheduler', 'Stages → task queue'], ['Resource manager', 'Match tasks to workers by priority/resources'], ['Task workers', 'Encode, thumbnail, watermark, inspect'], ['Temp storage', 'Intermediate segments/metadata']],
      o: { tr: { sub: 'video ∥ audio ∥ thumbnails → merge' }, note: { t: 'GOP = group of pictures (independent playable chunk)' } } },
    { tag: 'STEP 3', n: 'Speed', h: 'Deep dive: speed optimisations',
      p: ['**Parallel upload**: split the video into chunks (aligned to GOPs) on the client and upload chunks in parallel, resuming failed chunks. **Upload centres close to users**: use CDN edges/regional storage as upload endpoints. **Parallelism everywhere**: put message queues between pipeline stages (download → encode → upload) so each module works independently on different videos and stages scale separately.'],
      c: ['tip', 'Chunked parallel resumable uploads, nearby upload endpoints, queues between all stages.'],
      o: { up: { l: 'Uploader', sub: 'chunked parallel upload' }, note: { t: 'Client splits by GOP → parallel resumable chunks' } } },
    { tag: 'STEP 3', n: 'Safety', h: 'Deep dive: safety',
      p: ['**Pre-signed upload URLs** ensure only authorised users upload to the right location, with expiry. **Protecting content**: DRM systems (Apple FairPlay, Google Widevine, Microsoft PlayReady), **AES encryption** of segments (decrypted on playback by authorised clients), and **visual watermarking** for ownership.'],
      c: ['tip', 'Pre-signed URLs for uploads; DRM, encryption and watermarks to protect content.'],
      o: { note: { t: 'Widevine / FairPlay / PlayReady · AES-128 segments · watermark' } } },
    { tag: 'STEP 3', n: 'Cost', h: 'Deep dive: cost optimisation',
      p: ['Video popularity follows a **long-tail** distribution: a few videos get most views. So: (1) serve only the **most popular** videos from the CDN and less popular ones from high-capacity origin storage servers; (2) encode less popular videos **on demand** or with fewer versions; short videos can be encoded on demand; (3) distribute popular videos **regionally** (some are only popular in one region); (4) build your own CDN and partner with ISPs (Netflix Open Connect places servers inside ISP networks).', 'All of these attack the $150k/day CDN bill.'],
      c: ['key', 'Long tail: CDN for popular, origin for the rest; fewer encodings for unpopular; regional placement; ISP partnerships.'],
      o: { cdn: { p: 'top 20% videos only' }, ts: { p: 'long tail served from origin' }, note: { t: 'CDN only for popular · on-demand encoding for the tail · own CDN/ISP boxes' } }, f: [['ts', 'view', 'dim', 'long tail from origin']], m: ['cost', 'popularity-tiered', '$ ↓'] },
    { tag: 'STEP 3', n: 'Errors', h: 'Deep dive: error handling',
      p: ['**Recoverable** errors (a segment fails to transcode) are retried a few times; non-recoverable ones (malformed video) stop the task and return an error to the client. Component-specific handling: upload errors retry; split errors (old clients cannot split) fall back to server-side splitting; transcoding errors retry; preprocessor/DAG scheduler errors regenerate the DAG; resource manager down → use a replica; task worker down → retry on a new worker; API server down → stateless, route elsewhere; metadata cache/DB down → replicas and promotion.'],
      c: ['tip', 'Retry recoverable errors; fail fast on bad input; every component has a fallback or replica.'],
      o: { tr: { s: 'hot', p: 'segment 17 failed → retry' }, note: { t: 'recoverable → retry · non-recoverable → error to client' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: video platform',
      table: [['Concern', 'Design'], ['Upload', 'Pre-signed URL, chunked parallel, nearby endpoints'], ['Processing', 'Transcoding DAG with queues between stages'], ['Streaming', 'HLS/DASH adaptive bitrate via CDN'], ['Cost', 'CDN for popular, origin for long tail, fewer encodings'], ['Safety', 'Pre-signed URLs, DRM, encryption, watermark'], ['Reliability', 'Retries, replicas, stateless APIs']],
      c: ['key', 'Upload direct to storage, transcode in a DAG, stream adaptively, and optimise the long tail for cost.'],
      o: { note: { t: 'Live streaming, moderation and recommendations are natural follow-ups.' } } },
  ],
  code: { title: 'PYTHON · PRE-SIGNED UPLOAD URL + TRANSCODING DAG CONFIG', src: `import boto3
s3 = boto3.client("s3")

def start_upload(user, video_id, size, parts):
    assert size <= 1_000_000_000                                     # 1 GB limit
    up = s3.create_multipart_upload(Bucket="originals", Key=f"{user}/{video_id}")
    urls = [s3.generate_presigned_url("upload_part", ExpiresIn=3600,
              Params={"Bucket": "originals", "Key": f"{user}/{video_id}",
                      "UploadId": up["UploadId"], "PartNumber": i}) for i in range(1, parts + 1)]
    return {"upload_id": up["UploadId"], "part_urls": urls}          # client uploads chunks in parallel

DAG = {                                                             # per-creator configurable pipeline
    "inspect":    {"after": []},
    "thumbnails": {"after": ["inspect"]},
    "encode_360p": {"after": ["inspect"], "codec": "h264"},
    "encode_1080p": {"after": ["inspect"], "codec": "h264"},
    "encode_1080p_av1": {"after": ["inspect"], "codec": "av1", "only_if": "popular"},
    "audio_aac":  {"after": []},
    "package_hls": {"after": ["encode_360p", "encode_1080p", "audio_aac"]},
}` },
  quiz: [
    ['Why upload videos with pre-signed URLs?', ['Encryption', 'Clients send bytes directly to blob storage, securely and without passing through API servers', 'Faster transcoding', 'CDN caching'], 1, 'Offload + auth.'],
    ['What does adaptive bitrate streaming do?', ['Downloads the whole file first', 'Switches between segment bitrates based on the viewer’s bandwidth', 'Uses one quality', 'Uploads faster'], 1, 'HLS/DASH.'],
    ['Why serve only popular videos from the CDN?', ['CDN cannot store video', 'Views follow a long tail; CDN egress is the dominant cost', 'For security', 'Origin is faster'], 1, 'Cost.'],
  ],
},

'design-file-sync': {
  min: 22, ref: 'SDI1 ch.15 (Design Google Drive)',
  learn: ['Scope a cloud file storage and sync service', 'Use block servers with chunking, compression and encryption', 'Design delta sync and deduplication', 'Model metadata and achieve strong consistency', 'Notify clients with long polling and handle conflicts and offline devices'],
  met: ['Concern', 'Mechanism', 'Benefit'],
  nodes: {
    c: { k: 'user', x: 90, y: 260, n: 2, l: 'Clients (web, desktop, mobile)' },
    lb: { x: 290, y: 260, l: 'LB + API servers', i: 'server', w: 170, t2: 'service' },
    blk: { x: 290, y: 90, l: 'Block servers', i: 'cut', sub: 'chunk, compress, encrypt', w: 190, t2: 'worker' },
    cs: { k: 'db', x: 540, y: 90, l: 'Cloud storage', i: 'folder', sub: 'blocks (S3)', w: 170, t2: 'obj' },
    cold: { k: 'db', x: 780, y: 90, l: 'Cold storage', i: 'folder', sub: 'inactive files', w: 160, t2: 'obj' },
    mc: { x: 540, y: 260, l: 'Metadata cache', i: 'bolt', w: 160, t2: 'cache' },
    mdb: { k: 'db', x: 780, y: 260, l: 'Metadata DB', i: 'db', sub: 'users, files, blocks, versions', w: 200, t2: 'sql' },
    ns: { x: 540, y: 430, l: 'Notification service', i: 'bolt', sub: 'long polling', w: 190, t2: 'ws' },
    oq: { x: 780, y: 430, l: 'Offline backup queue', i: 'layers', w: 190, t2: 'queue' },
    note: { k: 'text', x: 290, y: 450, w: 260, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'STEP 1', n: 'Requirements', h: 'Step 1: requirements',
      p: ['Ask: Features? (upload and download files, file sync, notifications). Mobile and web? (both). Supported formats? (any). Encryption? (files encrypted in storage). File size limit? (10 GB). Users? (10 M DAU, 50 M signed up). Requirements: add files (drag and drop), download, sync across devices, see revisions, share with others, notifications on edits/deletes/shares.', 'Non-functional: **reliability** (data loss is unacceptable), **fast sync**, **bandwidth efficiency** (especially mobile), **scalability**, **high availability**.'],
      c: ['key', 'Upload, download, sync, revisions, sharing, notifications; never lose data; save bandwidth.'],
      show: ['c', 'note'], o: { note: { t: '10 M DAU · files ≤ 10 GB · encrypted at rest · revisions' } }, m: ['scope', 'sync + revisions', 'no data loss'] },
    { tag: 'STEP 1', n: 'Estimates', h: 'Back-of-the-envelope estimation',
      p: ['50 M users with 10 GB free each = **500 PB** allocated. 10 M DAU uploading 2 files/day of 500 KB average: 20 M uploads/day ≈ **240 uploads/s**, peak ~480/s. Most files change slowly; many uploads are edits of existing files, which motivates **delta sync**.'],
      c: ['tip', '500 PB allocated; ~240 uploads/s (peak ~480); optimise for edits of existing files.'],
      table: [['Quantity', 'Value'], ['Allocated storage', '50 M × 10 GB = 500 PB'], ['Uploads/day', '20 M'], ['Upload QPS', '≈ 240 (peak 480)']],
      o: { note: { t: '10 M × 2 ÷ 86,400 ≈ 231 → ~240 QPS' } }, m: ['estimates', '500 PB', '240 uploads/s'] },
    { tag: 'STEP 2', n: 'Start simple', h: 'High-level design: from one server up',
      p: ['Start with one server holding a database and a file directory per user, with APIs: **upload** (simple upload for small files; **resumable upload** for large files: request an upload URL, upload data, resume if interrupted), **download**, and **get revisions** (with limits). When storage fills up, move files to **cloud storage** (S3, replicated across regions), move metadata to a replicated database, add a load balancer and stateless API servers.', 'Then separate **block servers** for file content from API servers for metadata.'],
      c: ['tip', 'Evolve: single server → S3 for files + replicated metadata DB + stateless API tier → block servers.'],
      add: ['lb', 'cs', 'mdb'], o: { note: { t: 'POST /files/upload?uploadType=resumable · GET /files/download · GET /files/list_revisions' } }, f: [['c', 'lb', 'acc2', 'API'], ['lb', 'mdb', 'acc2', 'metadata'], ['lb', 'cs', 'acc2', 'files']], m: ['evolution', 'S3 + metadata DB', 'scalable'] },
    { tag: 'STEP 2', n: 'Blocks', h: 'Block servers and chunking',
      p: ['Files are split into **blocks** (Dropbox uses up to 4 MB), each with a unique hash; a file is reconstructed by joining its blocks in order. **Block servers** split uploaded files into blocks, **compress** each block (e.g. gzip/bzip2 for text), **encrypt** it, and upload it to cloud storage. Metadata records which blocks (by hash) make up each file version.', 'Splitting into blocks is what makes delta sync and deduplication possible.'],
      c: ['key', 'Files = ordered list of content-hashed blocks; block servers chunk, compress, encrypt, store.'],
      add: ['blk'], o: { blk: { s: 'good', p: 'file → blocks (4 MB) → compress → encrypt' }, note: { t: 'version = [hash1, hash2, hash3, …]' } }, f: [['c', 'blk', 'acc2', 'upload'], ['blk', 'cs', 'good', 'blocks']], m: ['storage', 'content-hashed blocks', 'dedup + delta'] },
    { tag: 'STEP 3', n: 'Delta sync', h: 'Deep dive: delta sync and deduplication',
      p: ['**Delta sync**: when a file changes, only the **modified blocks** are uploaded (compare block hashes of the old and new versions). Editing one paragraph of a 1 GB file uploads a few MB. **Deduplication**: identical blocks (same hash) are stored once, within an account or across users, which also makes re-uploads of identical files instant.', 'Both save bandwidth and storage dramatically.'],
      c: ['key', 'Upload only changed blocks; store identical blocks once.'],
      o: { blk: { p: 'only blocks 2 and 5 changed' }, cs: { p: 'dedup by hash' }, note: { t: 'old [h1 h2 h3 h4 h5] → new [h1 h2′ h3 h4 h5′] → upload 2 blocks' } }, f: [['blk', 'cs', 'good', '2 blocks']], d: ['+ Delta sync', '+ Block dedup'] },
    { tag: 'STEP 3', n: 'Consistency', h: 'Deep dive: strong consistency for metadata',
      p: ['Different clients must not see different versions of a file at the same time. Caches are eventually consistent by default; to achieve **strong consistency**, keep cache replicas and the master consistent and **invalidate caches on database writes**. The metadata DB should be a **relational database** with ACID transactions (natively strong consistency), whereas many NoSQL stores do not provide ACID by default.', 'Metadata schema: user, device (push id per device), namespace (root directory), file (latest version), file_version (immutable history rows), block (hash, order).'],
      c: ['key', 'Relational metadata with ACID + cache invalidation on writes = strong consistency.'],
      add: ['mc'], table: [['Table', 'Notable columns'], ['user', 'user_id, name'], ['device', 'device_id, user_id, push_id'], ['namespace', 'id, owner (root dir)'], ['file', 'file_id, namespace, latest_version, checksum'], ['file_version', 'file_id, version_id (immutable)'], ['block', 'block_id (hash), file_version, order']],
      o: { mc: { s: 'good', p: 'invalidated on write' }, note: { t: 'Metadata: relational + ACID; files: blocks in S3' } }, f: [['lb', 'mc', 'acc2', ''], ['mc', 'mdb', 'dim', 'miss']] },
    { tag: 'STEP 3', n: 'Upload flow', h: 'Deep dive: the upload flow',
      p: ['Two requests in parallel: (1) **add file metadata**: the client sends metadata; API servers store it with status **“pending”** and notify the notification service; (2) **upload content**: the client uploads to block servers, which chunk, compress, encrypt and store blocks in cloud storage; when done, cloud storage triggers a callback to API servers, which change the status to **“uploaded”** and notify other clients of the user that the file is ready.'],
      c: ['tip', 'Metadata “pending” → blocks uploaded → callback → “uploaded” → notify other devices.'],
      o: { mdb: { p: 'status: pending → uploaded' }, note: { t: 'metadata (pending) ∥ blocks → callback → uploaded → notify' } }, f: [['c', 'lb', 'acc2', 'metadata'], ['c', 'blk', 'acc2', 'content'], ['cs', 'lb', 'good', 'callback']] },
    { tag: 'STEP 3', n: 'Notifications', h: 'Deep dive: notifying clients',
      p: ['When a file changes on one device, others must learn about it. Options: WebSocket or **long polling**. Xu chooses **long polling** for Drive: communication is mostly server → client (changes), infrequent, and not real-time bidirectional; each client holds a long-poll connection to the notification service, and when it receives a change, it closes the connection, fetches the latest metadata, and downloads the changed blocks.', '**Offline clients**: changes are recorded in an **offline backup queue** so a device that comes back online syncs everything it missed.'],
      c: ['key', 'Long polling for change notifications; an offline backup queue for disconnected devices.'],
      add: ['ns', 'oq'], o: { ns: { s: 'good', p: 'long poll per client' }, oq: { p: 'changes for offline devices' }, note: { t: 'change → notify → client fetches metadata → downloads changed blocks' } }, f: [['lb', 'ns', 'acc2', 'file changed'], ['ns', 'c', 'good', 'notify'], ['ns', 'oq', 'dim', 'offline']] },
    { tag: 'STEP 3', n: 'Conflicts', h: 'Deep dive: sync conflicts',
      p: ['Two users (or devices) modify the same file concurrently. Strategy: **the first version processed wins**; the later one becomes a conflict: the system keeps both, presenting the user with their local copy and the server’s latest version so they can merge or choose (“file (conflicted copy)”).', 'Collaborative editors (Google Docs) avoid this with operational transformation or CRDTs at the content level, but whole-file sync uses versioned conflict copies.'],
      c: ['warn', 'Concurrent edits: first write wins; the other becomes a conflicted copy for the user to resolve.'],
      o: { mdb: { s: 'hot', p: 'conflict: v7 vs local edit' }, note: { t: 'report.docx + report (conflicted copy, laptop).docx' } } },
    { tag: 'STEP 3', n: 'Storage savings', h: 'Deep dive: saving storage space and failure handling',
      p: ['Storage is the biggest cost. Techniques: **block deduplication**; an **intelligent backup strategy** (limit the number of versions kept, keep only valuable versions: frequent small edits do not each need a version); **move infrequently used data to cold storage** (S3 Glacier is far cheaper).', 'Failure handling: load balancers with heartbeat-based failover; block and API servers are stateless and replaceable; cloud storage replicated across regions; metadata cache and DB replicated with promotion; the notification service holds many long-poll connections, so its failure triggers reconnection storms (clients reconnect to other servers); offline backup queues replicated.'],
      c: ['tip', 'Dedup, version limits, cold storage for inactive files; replicas and stateless servers for failures.'],
      add: ['cold'], o: { cold: { s: 'good', p: 'Glacier-class for inactive files' }, mdb: { s: '', p: null }, note: { t: 'keep N versions · cold tier after 90 days inactive' } }, f: [['cs', 'cold', 'dim', 'lifecycle']] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: cloud file sync',
      table: [['Concern', 'Mechanism'], ['Large files', 'Resumable, chunked uploads'], ['Bandwidth', 'Delta sync of changed blocks, compression'], ['Storage', 'Block dedup, version limits, cold storage'], ['Consistency', 'Relational metadata + cache invalidation'], ['Notifications', 'Long polling; offline backup queue'], ['Conflicts', 'First write wins; conflicted copies'], ['Security', 'Encrypt blocks at rest']],
      c: ['key', 'Content-addressed blocks + strongly consistent metadata + change notifications = reliable, efficient sync.'],
      o: { note: { t: 'Open on board to sketch the block and metadata paths.' } } },
  ],
  code: { title: 'PYTHON · CHUNKING WITH DELTA SYNC AND DEDUP', src: `import hashlib, zlib

BLOCK = 4 * 1024 * 1024                                   # 4 MB blocks

def blocks_of(path):
    with open(path, "rb") as f:
        while chunk := f.read(BLOCK):
            yield hashlib.sha256(chunk).hexdigest(), chunk

def sync_file(path, file_id, server):
    new_version = []
    for h, chunk in blocks_of(path):
        new_version.append(h)
        if not server.has_block(h):                       # dedup: skip blocks already stored anywhere
            server.put_block(h, encrypt(zlib.compress(chunk)))
    changed = [h for h in new_version if h not in set(server.latest_version(file_id))]
    server.commit_version(file_id, new_version)           # one ACID transaction in the metadata DB
    return len(changed)                                   # delta sync: usually a handful of blocks` },
  quiz: [
    ['What does delta sync upload when a file changes?', ['The whole file', 'Only the modified blocks', 'Nothing', 'Only metadata'], 1, 'Changed blocks.'],
    ['Why does Xu choose a relational database for metadata?', ['Cheaper', 'ACID transactions give strong consistency', 'Faster for blobs', 'Required by S3'], 1, 'Consistency.'],
    ['How are offline devices brought up to date?', ['They are not', 'Changes are recorded in an offline backup queue and synced when they reconnect', 'Users re-upload', 'Email'], 1, 'Queue.'],
  ],
},
};
