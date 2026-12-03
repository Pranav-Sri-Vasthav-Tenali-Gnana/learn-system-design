// Module 22 · LLD Classics II. Original walkthroughs; books cited as further reading.
export default {
'lld-splitwise': {
  min: 26, ref: 'GoF Strategy, Observer · minimum cash flow / debt simplification (greedy with heaps) · common machine-coding round',
  learn: ['Model users, groups, expenses and splits with money in integer cents', 'Implement equal, exact, percentage and share splits as validated strategies', 'Distribute rounding remainders fairly so every expense sums exactly', 'Maintain net balances and simplify debts to at most n − 1 payments', 'Keep a group’s ledger consistent under concurrent expense additions'],
  met: ['Split type', 'Input', 'Validation'],
  nodes: {
    svc: { k: 'class', x: 500, y: 90, w: 270, l: 'ExpenseService', fs: ['- groups: dict[id, Group]', '- strategies: dict[type, SplitStrategy]'], ms: ['+ add_expense(group, payer, amount, split)', '+ balances(group)', '+ simplify(group): list[Payment]'] },
    grp: { k: 'class', x: 160, y: 300, w: 230, l: 'Group', fs: ['- members: list[User]', '- expenses: list[Expense]', '- net: dict[user, cents]', '- lock'], ms: ['+ apply(expense)'] },
    exp: { k: 'class', x: 450, y: 320, w: 230, l: 'Expense', sub: '«value object»', fs: ['payer, amount_cents', 'shares: dict[user, cents]', 'description, ts'], ms: [''] },
    strat: { k: 'class', x: 840, y: 90, w: 230, l: 'SplitStrategy', sub: '«interface»', fs: [''], ms: ['+ shares(amount, users, params)'] },
    kinds: { k: 'chips', x: 840, y: 300, w: 270, l: 'SPLIT STRATEGIES', c: ['Equal', 'Exact', 'Percent', 'Shares'] },
    user: { k: 'class', x: 160, y: 110, w: 180, l: 'User', fs: ['- id, name, email'], ms: [''] },
    pay: { k: 'class', x: 760, y: 460, w: 230, l: 'Payment', sub: '«value object»', fs: ['from, to, cents'], ms: [''] },
    note: { k: 'text', x: 400, y: 470, w: 330, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: share expenses fairly',
      p: ['Users belong to **groups** (a trip, a flat). Anyone can add an **expense**: who paid, how much, and how to split it: **equally**, by **exact amounts**, by **percentages**, or by **shares** (2 : 1 : 1). The app shows each member’s **net balance** (“you are owed $42”), pairwise debts, and a **simplified** settlement plan with as few payments as possible; members can record **settle-up** payments. Every expense must split to the exact cent.', 'Non-functional: correct money arithmetic, audit history of expenses, concurrent edits by group members, notifications when you are added to an expense.'],
      c: ['key', 'Groups, expenses with four split types, exact-cent splits, net balances, simplified settlements, settle-ups.'],
      show: ['svc', 'note'], o: { note: { t: 'add_expense(trip, payer=Ana, 90.00, Equal(Ana, Bo, Cy)) → Bo owes 30, Cy owes 30' } }, m: ['scope', 'split types', 'exact cents'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['`User`, `Group` (members, expenses, net balances, a lock), `Expense` (immutable record: payer, amount in **cents**, a `shares` map user → cents that must sum to the amount), `SplitStrategy` interface with `EqualSplit`, `ExactSplit`, `PercentSplit`, `ShareSplit`, `Payment` (from, to, cents) for settle-ups and simplification output, and `ExpenseService` as the facade. Notifications go through an observer.', 'Store **net balance per user** (positive = owed money, negative = owes): it is O(n) space and is all that simplification needs. Pairwise views can be derived.'],
      c: ['tip', 'Expense = payer + shares summing exactly; Group keeps net balance per member; strategies compute shares.'],
      add: ['grp', 'exp', 'strat', 'kinds', 'user', 'pay'], f: [['svc', 'strat', 'dim', 'uses'], ['kinds', 'strat', 'warn', 'implements']], m: ['entities', 'net balances', 'cents'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['Group **has 2..∗** Users and **0..∗** Expenses (append-only history) and a net-balance map. Expense **refers to** one payer and **1..∗** participants via its shares. ExpenseService **uses** a SplitStrategy chosen by split type (a registry) and **produces** Payments when simplifying. Settle-ups are recorded as special expenses (payer = debtor, single share = creditor), so the same ledger logic applies.', 'Keeping expenses append-only (corrections are new reversing expenses) preserves an audit trail, the double-entry idea from the payment lesson.'],
      c: ['key', 'Group ◆ expenses (append-only) + net map; strategies by type; settle-ups reuse the expense path.'],
      f: [['svc', 'grp', 'good', 'has 0..∗'], ['grp', 'user', 'acc2', 'members 2..∗'], ['grp', 'exp', 'good', 'history 0..∗'], ['svc', 'strat', 'dim', 'uses by type'], ['svc', 'pay', 'acc2', 'produces']], m: ['append-only', 'registry', 'settle-up = expense'] },
    { tag: 'CLASS DIAGRAM', n: 'Splits', h: 'Class diagram: split strategies and rounding',
      p: ['Each strategy returns `shares: dict[user, cents]` summing **exactly** to the amount, or raises. **Equal**: amount ÷ n, with the remainder cents given one each to the first r users (deterministic order) so $100 / 3 = 33.34, 33.33, 33.33. **Exact**: amounts given must sum to the total. **Percent**: percentages must sum to 100; compute floor shares and distribute leftover cents by largest remainder. **Shares** (weights): same largest-remainder method with weights.', 'Validation lives in the strategy, so the service never stores an expense that doesn’t add up.'],
      c: ['warn', 'Never use floats; distribute leftover cents by largest remainder so shares always sum to the total.'],
      table: [['Split type', 'Input', 'Validation'], ['Equal', 'Participants', 'n ≥ 1; remainder cents spread'], ['Exact', 'Cents per user', 'Sum == amount'], ['Percent', '% per user', 'Sum == 100; largest remainder'], ['Shares', 'Weights per user', 'Weights > 0; largest remainder']], o: { kinds: { hl: [0, 1, 2, 3] } } },
    { tag: 'SEQUENCE', n: 'Sequence', h: 'Sequence: adding an expense',
      p: ['1) `add_expense(trip, payer=Ana, 9000, "percent", {Ana: 50, Bo: 25, Cy: 25})`; 2) service looks up `PercentSplit`; 3) strategy validates and returns `{Ana: 4500, Bo: 2250, Cy: 2250}`; 4) service builds an immutable `Expense`; 5) acquires the group lock; 6) appends it and updates nets: payer +9000, each participant −share (Ana net +4500, Bo −2250, Cy −2250); 7) releases; 8) notifies participants (observer).', 'Invariant after every expense: the sum of all net balances in a group is **zero**.'],
      c: ['key', 'Strategy computes shares → immutable Expense → under lock: append + update nets (Σ nets = 0) → notify.'],
      f: [['svc', 'strat', 'acc2', '2–3 shares'], ['svc', 'exp', 'acc2', '4 build'], ['svc', 'grp', 'good', '5–6 apply under lock'], ['grp', 'user', 'dim', '8 notify']], o: { note: { t: 'nets: Ana +45.00 · Bo −22.50 · Cy −22.50 · Σ = 0' } }, m: ['sequence', 'Σ nets = 0', 'notify'] },
    { tag: 'PATTERN', n: 'Simplify', h: 'Pattern and algorithm: simplifying debts',
      p: ['Pairwise debts across many expenses form a tangled graph (A owes B, B owes C, C owes A…). Only **net balances** matter: anyone with a positive net must receive that much, negative must pay it. **Greedy minimum cash flow**: put creditors in a max-heap and debtors in a max-heap (by amount owed); repeatedly match the largest debtor with the largest creditor, transfer min(debt, credit), and push back whoever still has a balance. Each step zeroes at least one person, so there are **at most n − 1 payments**.', 'Finding the true minimum number of payments is NP-hard (it relates to partitioning into zero-sum subsets); greedy is the standard, practical answer. **Strategy** for splits and simplification, **Observer** for notifications, **Facade** for the service.'],
      c: ['tip', 'Use net balances; match largest debtor with largest creditor via heaps; ≤ n − 1 payments (exact minimum is NP-hard).'],
      add: [], o: { pay: { badge: '≤ n − 1 payments' }, note: { t: 'nets +60, +20, −30, −50 → D pays A 50; C pays A 10; C pays B 20' } }, f: [['svc', 'pay', 'good', 'greedy heaps']], m: ['min cash flow', 'heaps', 'NP-hard optimum'] },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency: one ledger per group',
      p: ['Several members add expenses to the same group at once from their phones. Updating nets is read–modify–write on shared state, so apply each expense **under the group’s lock**; different groups proceed in parallel. Compute shares (pure, validated) **before** taking the lock to keep the critical section tiny. Simplification reads a consistent **snapshot** of nets under the lock, then runs the heap algorithm outside it.', 'In a database-backed version: insert the expense and its share rows in one transaction and update balances with atomic increments (`UPDATE … SET net = net + ?`), or recompute balances from the append-only expense log (event sourcing) when needed. Client retries use an idempotency key per expense.'],
      c: ['warn', 'Lock per group for append + nets; compute shares before the lock; snapshot for simplification; idempotency keys.'],
      o: { grp: { badge: 'lock per group' }, note: { t: 'idempotency: expense client_id → ignore duplicate submits' } } },
    { tag: 'CODE', n: 'Code', h: 'Code',
      p: ['The code implements the four split strategies with exact-cent largest-remainder rounding, an immutable `Expense`, `Group` with a lock and net balances (asserting Σ = 0), settle-ups as expenses, pairwise-free debt simplification with two heaps, and an idempotent `add_expense`. The demo runs a trip with mixed splits, prints nets and the simplified plan (≤ n − 1 payments), settles one debt, and adds 200 expenses from 8 threads to show the ledger still sums to zero.', 'Java differences: `long` cents (or `BigDecimal`), `PriorityQueue` with comparators for the heaps, `ReentrantLock` per group.'],
      c: ['tip', 'Open “Build it”: split strategies, exact rounding, nets, greedy simplification and a concurrent ledger test.'],
      o: { note: { t: '$100.00 ÷ 3 → 33.34 + 33.33 + 33.33 = 100.00' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**Multi-currency** (store currency per expense, convert at a recorded rate when simplifying), **itemised receipts** (split each line separately), **recurring expenses** (rent), **editing/deleting** expenses as reversing entries, **reminders** for unsettled debts, **payment integrations** (settle via UPI/PayPal: payment strategy), and **friends outside groups** (a two-person implicit group).', 'At scale this becomes a ledger service: append-only expense events, balances as a materialised view per group (DDIA derived data).'],
      c: ['key', 'Multi-currency, itemisation, recurrence, reversals and payment integrations extend the same ledger.'],
      o: { note: { t: 'edit = reversing expense + new expense (audit trail kept)' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: Splitwise',
      table: [['Concern', 'Design'], ['Money', 'Integer cents; largest-remainder rounding'], ['Split types', 'Strategies with validation'], ['Ledger', 'Append-only expenses + net balance per user (Σ = 0)'], ['Settle-up', 'Recorded as an expense'], ['Simplify', 'Greedy max-heaps, ≤ n − 1 payments'], ['Concurrency', 'Lock per group; shares computed outside'], ['Notifications', 'Observer']],
      c: ['key', 'Exact cents, validated split strategies, net balances and greedy settlement.'],
      o: { note: { t: 'Patterns reused from m19: Strategy, Observer, Facade.' } } },
  ],
  code: { title: 'PYTHON 3.11 · SPLITWISE: SPLIT STRATEGIES, EXACT-CENT ROUNDING, NET BALANCES, GREEDY DEBT SIMPLIFICATION', src: `from __future__ import annotations
import heapq, threading
from abc import ABC, abstractmethod
from dataclasses import dataclass, field

def largest_remainder(total: int, weights: dict[str, float]) -> dict[str, int]:
    """Split total cents by weights so the parts sum exactly to total."""
    s = sum(weights.values()); raw = {u: total * w / s for u, w in weights.items()}
    out = {u: int(v) for u, v in raw.items()}
    for u in sorted(raw, key=lambda u: (-(raw[u] - out[u]), u))[: total - sum(out.values())]: out[u] += 1
    return out

class SplitStrategy(ABC):
    @abstractmethod
    def shares(self, amount: int, params: dict) -> dict[str, int]: ...
class EqualSplit(SplitStrategy):
    def shares(self, amount, params): return largest_remainder(amount, {u: 1 for u in params["users"]})
class ExactSplit(SplitStrategy):
    def shares(self, amount, params):
        if sum(params["cents"].values()) != amount: raise ValueError("exact amounts must sum to the total")
        return dict(params["cents"])
class PercentSplit(SplitStrategy):
    def shares(self, amount, params):
        if abs(sum(params["pct"].values()) - 100) > 1e-9: raise ValueError("percentages must sum to 100")
        return largest_remainder(amount, params["pct"])
class ShareSplit(SplitStrategy):
    def shares(self, amount, params):
        if any(w <= 0 for w in params["weights"].values()): raise ValueError("weights must be positive")
        return largest_remainder(amount, params["weights"])

@dataclass(frozen=True)
class Expense:
    id: str; payer: str; amount: int; shares: tuple[tuple[str, int], ...]; note: str = ""

@dataclass
class Group:
    name: str; members: set[str]
    expenses: list[Expense] = field(default_factory=list)
    net: dict[str, int] = field(default_factory=dict)
    lock: threading.Lock = field(default_factory=threading.Lock, repr=False)
    def apply(self, e: Expense):
        with self.lock:
            if any(x.id == e.id for x in self.expenses[-50:]): return      # idempotent retry
            self.expenses.append(e)
            self.net[e.payer] = self.net.get(e.payer, 0) + e.amount
            for u, c in e.shares: self.net[u] = self.net.get(u, 0) - c
            assert sum(self.net.values()) == 0
    def snapshot(self) -> dict[str, int]:
        with self.lock: return dict(self.net)

class ExpenseService:
    STRATEGIES = {"equal": EqualSplit(), "exact": ExactSplit(), "percent": PercentSplit(), "shares": ShareSplit()}
    def add_expense(self, g: Group, eid: str, payer: str, amount: int, kind: str, params: dict, note: str = "") -> Expense:
        shares = self.STRATEGIES[kind].shares(amount, params)                # validated before locking
        if not set(shares) | {payer} <= g.members: raise ValueError("unknown member")
        e = Expense(eid, payer, amount, tuple(sorted(shares.items())), note); g.apply(e); return e
    def settle(self, g: Group, eid: str, debtor: str, creditor: str, cents: int):
        g.apply(Expense(eid, debtor, cents, ((creditor, cents),), "settle-up"))
    @staticmethod
    def simplify(g: Group) -> list[tuple[str, str, int]]:
        net = g.snapshot()
        cred = [(-v, u) for u, v in net.items() if v > 0]; debt = [(v, u) for u, v in net.items() if v < 0]
        heapq.heapify(cred); heapq.heapify(debt); plan = []
        while cred and debt:
            c, cu = heapq.heappop(cred); d, du = heapq.heappop(debt)       # largest creditor, largest debtor
            x = min(-c, -d); plan.append((du, cu, x))
            if -c - x: heapq.heappush(cred, (c + x, cu))
            if -d - x: heapq.heappush(debt, (d + x, du))
        return plan

def usd(c: int) -> str: return f"{'-' if c < 0 else ''}{abs(c) // 100}.{abs(c) % 100:02d}"

if __name__ == "__main__":
    svc, trip = ExpenseService(), Group("trip", {"ana", "bo", "cy", "di"})
    print("equal 100.00/3:", {u: usd(c) for u, c in EqualSplit().shares(10000, {"users": ["ana", "bo", "cy"]}).items()})
    svc.add_expense(trip, "e1", "ana", 12000, "equal", {"users": ["ana", "bo", "cy", "di"]}, "hotel")
    svc.add_expense(trip, "e2", "bo", 9000, "percent", {"pct": {"ana": 50, "bo": 25, "cy": 25}}, "dinner")
    svc.add_expense(trip, "e3", "cy", 4000, "shares", {"weights": {"cy": 2, "di": 1, "bo": 1}}, "taxi")
    svc.add_expense(trip, "e3", "cy", 4000, "shares", {"weights": {"cy": 2, "di": 1, "bo": 1}}, "taxi")  # retry ignored
    print("nets:", {u: usd(c) for u, c in sorted(trip.snapshot().items())})
    plan = svc.simplify(trip); print("simplified:", [(a, b, usd(c)) for a, b, c in plan], f"({len(plan)} payments, n-1 = 3)")
    a, b, c = plan[0]; svc.settle(trip, "s1", a, b, c); print("after settle-up:", {u: usd(v) for u, v in sorted(trip.snapshot().items())})
    flat = Group("flat", {f"u{i}" for i in range(8)})
    def roommate(i):
        for k in range(25): svc.add_expense(flat, f"{i}-{k}", f"u{i}", 1001 + k, "equal", {"users": sorted(flat.members)})
    ts = [threading.Thread(target=roommate, args=(i,)) for i in range(8)]
    for t in ts: t.start()
    for t in ts: t.join()
    print("flat: expenses", len(flat.expenses), "| sum of nets:", sum(flat.snapshot().values()))` },
  quiz: [
    ['Why store money as integer cents?', ['Smaller', 'Floats can’t represent cents exactly; integer cents keep every split exact', 'Faster', 'Required by Python'], 1, 'Exactness.'],
    ['How should $100.00 be split three ways?', ['33.33 each (99.99 total)', '33.34, 33.33, 33.33 (remainder cents distributed)', '33.333…', '34, 33, 33 dollars'], 1, 'Largest remainder.'],
    ['How many payments does greedy simplification need at most for n people?', ['n²', 'n − 1', 'n', '2n'], 1, 'Each step zeroes someone.'],
  ],
},

'lld-movie-booking': {
  min: 26, ref: 'DDIA ch.7 (preventing lost updates, conditional writes) · GoF Strategy, State, Observer · SDI2 ch.7 (reservation systems)',
  learn: ['Model movies, theatres, screens, shows and per-show seat state', 'Hold seats with a time-limited lock during payment, all-or-nothing for multi-seat selections', 'Move bookings through PENDING → CONFIRMED / EXPIRED / CANCELLED safely', 'Prevent double booking under heavy concurrency, in memory and in a database', 'Price seats with strategies and handle late payment callbacks'],
  met: ['Concern', 'Mechanism', 'Pitfall'],
  nodes: {
    svc: { k: 'class', x: 500, y: 90, w: 270, l: 'BookingService', fs: ['- shows: dict[id, Show]', '- pricing: PricingStrategy', '- hold_ttl = 10 min'], ms: ['+ hold(show, seats, user): Booking', '+ confirm(booking, payment_ref)', '+ expire_holds()'] },
    show: { k: 'class', x: 160, y: 300, w: 240, l: 'Show', fs: ['- movie, screen, start', '- seats: dict[id, ShowSeat]', '- lock'], ms: ['+ try_hold(ids, booking)', '+ release(ids)'] },
    ss: { k: 'class', x: 160, y: 470, w: 230, l: 'ShowSeat', fs: ['- seat_id, type', '- status, held_by, hold_until'], ms: [''] },
    bk: { k: 'class', x: 470, y: 320, w: 230, l: 'Booking', fs: ['- id, user, show', '- seats, amount', '- status: BookingStatus'], ms: [''] },
    price: { k: 'class', x: 830, y: 90, w: 220, l: 'PricingStrategy', sub: '«interface»', fs: [''], ms: ['+ price(show, seat): cents'] },
    pay: { k: 'class', x: 830, y: 320, w: 220, l: 'PaymentGateway', sub: '«interface»', fs: [''], ms: ['+ charge(ref, cents)', '+ refund(ref)'] },
    seats: { k: 'chips', x: 500, y: 470, w: 400, l: 'SHOW SEATS (row C)', c: ['C1 ✓', 'C2 ✓', 'C3 held', 'C4 held', 'C5 booked', 'C6 ✓'] },
    note: { k: 'text', x: 850, y: 470, w: 260, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: book seats for a show',
      p: ['Users browse a **city → movies → theatres → shows**, view a show’s **seat map**, select several seats, and get them **held** for 10 minutes while paying; payment success **confirms** the booking, failure or timeout **releases** the seats. Seat types (regular, premium, recliner) and times (weekend, evening) affect **price**. Users can **cancel** (refund by policy). The hard requirement: **no seat is ever sold twice**, even when thousands of fans click the same seats when a blockbuster opens.', 'Out of scope: food add-ons, offers (extensions), the payment provider itself.'],
      c: ['key', 'Browse → seat map → hold N seats (10 min) → pay → confirm or release. Never double-sell a seat.'],
      show: ['svc', 'note'], o: { note: { t: 'hold(show 42, [C3, C4], ana) → Booking PENDING until 10:10' } }, m: ['scope', 'hold + pay', 'no double booking'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['Catalogue: `Movie`, `Theatre`, `Screen` (with a fixed layout of `Seat`s: id, row, type). Scheduling: `Show` (movie, screen, start time) owning a **`ShowSeat` per seat**: the per-show status (AVAILABLE, HELD, BOOKED) with `held_by` and `hold_until`. Transactions: `Booking` (user, show, seats, amount, status PENDING / CONFIRMED / EXPIRED / CANCELLED) and `Payment`. Policies: `PricingStrategy`, `CancellationPolicy`. `BookingService` is the facade.', 'The key distinction: a **Seat** is physical and permanent; a **ShowSeat** is that seat’s state for one show (the Book vs BookItem idea again).'],
      c: ['tip', 'Seat (physical) vs ShowSeat (per-show status); Booking has its own lifecycle; policies as strategies.'],
      add: ['show', 'ss', 'bk', 'price', 'pay', 'seats'], m: ['entities', 'Seat vs ShowSeat', 'booking lifecycle'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['Theatre **has 1..∗** Screens; Screen **has 1..∗** Seats; Show **refers to** one Movie and one Screen and **has 1..∗** ShowSeats (one per seat of the screen). Booking **refers to** one Show and **1..∗** ShowSeats, and **has 0..1** Payment. BookingService **uses** PricingStrategy and PaymentGateway and notifies users (observer: tickets by email/SMS).', 'Seat-state changes happen only through the Show (it owns its ShowSeats and their lock): the aggregate boundary that makes concurrency control simple.'],
      c: ['key', 'Show is the aggregate: it owns its ShowSeats and the lock that guards them.'],
      f: [['svc', 'show', 'good', 'has 0..∗'], ['show', 'ss', 'good', '◆ has 1..∗'], ['bk', 'show', 'acc2', 'refers to 1'], ['svc', 'price', 'dim', 'uses'], ['svc', 'pay', 'dim', 'uses']], m: ['aggregate', 'Show owns seats', 'observer'] },
    { tag: 'CLASS DIAGRAM', n: 'States', h: 'Class diagram: seat and booking state machines',
      p: ['**ShowSeat**: AVAILABLE → HELD (by booking B until T) → BOOKED (B confirmed) or back to AVAILABLE (B expired/failed/cancelled before payment); BOOKED → AVAILABLE only through a cancellation. **Booking**: PENDING → CONFIRMED (payment succeeded before `hold_until`) / EXPIRED (timer) / FAILED (payment declined); CONFIRMED → CANCELLED (refund per policy).', 'A HELD seat whose `hold_until` has passed is effectively available: a lazy check on access plus a periodic sweeper (the same lazy + active expiry as the KV store).'],
      c: ['tip', 'Seat: AVAILABLE ⇄ HELD → BOOKED. Booking: PENDING → CONFIRMED | EXPIRED | FAILED → CANCELLED.'],
      table: [['ShowSeat from', 'Event', 'To'], ['AVAILABLE', 'hold (all-or-nothing)', 'HELD'], ['HELD', 'payment confirmed in time', 'BOOKED'], ['HELD', 'hold expires / payment fails', 'AVAILABLE'], ['BOOKED', 'cancellation', 'AVAILABLE']], o: { seats: { hl: [2, 3], bad: [4] } } },
    { tag: 'SEQUENCE', n: 'Sequence', h: 'Sequence: hold, pay, confirm',
      p: ['1) `hold(show, [C3, C4], ana)`; 2) under the show’s lock, check **every** requested seat is available (or its hold expired); if any isn’t, fail the whole request; 3) mark all as HELD by booking B until now + 10 min; 4) compute the amount with the pricing strategy; 5) return Booking B (PENDING). 6) Client pays via the gateway with B’s id as **idempotency key**; 7) gateway callback → `confirm(B)`; 8) under the lock: if B is still PENDING and its hold is valid, seats → BOOKED, B → CONFIRMED; 9) send tickets.', 'If the callback arrives **after** expiry and the seats were resold, confirm fails and the payment is **refunded**: an explicit, tested path.'],
      c: ['key', 'All-or-nothing hold under the show lock; confirm only if the hold is still valid; late payments are refunded.'],
      f: [['svc', 'show', 'acc2', '2–3 try_hold (all or nothing)'], ['svc', 'price', 'acc2', '4 price'], ['svc', 'pay', 'acc2', '6 charge(key = B)'], ['pay', 'svc', 'good', '7 callback → confirm'], ['svc', 'show', 'good', '8 HELD → BOOKED']], m: ['sequence', 'all-or-nothing', 'late payment → refund'] },
    { tag: 'PATTERN', n: 'Patterns', h: 'Patterns',
      p: ['**Strategy**: pricing (base by seat type × time-of-day multiplier, dynamic demand pricing), cancellation policy (full refund > 24 h, 50% > 2 h, none after), payment methods. **State**: booking and seat lifecycles (enums with guarded transitions are enough here). **Observer**: tickets, reminders, seat-map live updates to other viewers. **Facade**: BookingService. **Repository**: shows and bookings storage.', 'Offers and coupons are **decorators** on pricing (10% off with a card, buy-2-get-1) composed per booking.'],
      c: ['tip', 'Strategies (pricing, cancellation, payment), state enums, observers for tickets and live seat maps, decorators for offers.'],
      o: { price: { badge: 'Strategy (+ offer decorators)' }, bk: { badge: 'State' } } },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency: no double booking',
      p: ['Thousands of users select overlapping seats at once. In memory: one **lock per show** around check-and-hold; the check covers all requested seats and the update marks them all, so two users can never both hold C3 (and partial overlaps fail cleanly). Per-seat locks would allow more parallelism but require acquiring seat locks in a **sorted order** to avoid deadlock; a per-show lock is simpler and fast enough.', 'In a database, use a **conditional update**: `UPDATE show_seats SET status=\'HELD\', booking_id=?, hold_until=? WHERE show_id=? AND seat_id IN (…) AND (status=\'AVAILABLE\' OR hold_until < now())` and require the affected row count to equal the number of seats, else roll back (DDIA ch.7 compare-and-set). A unique constraint on (show_id, seat_id) for confirmed tickets is the final backstop.'],
      c: ['warn', 'Per-show lock (or conditional UPDATE … WHERE status = AVAILABLE with row-count check) for all-or-nothing holds.'],
      o: { show: { badge: 'lock per show' }, note: { t: 'DB: rows updated must == seats requested, else ROLLBACK' } } },
    { tag: 'CODE', n: 'Code', h: 'Code',
      p: ['The code implements seats and show seats, a `Show` with a lock and all-or-nothing `try_hold`, `Booking` states, a `PricingStrategy` (seat type × weekend multiplier) with a coupon decorator, a fake idempotent payment gateway, `confirm` with late-payment refunds, lazy hold expiry plus a sweeper, and cancellation with a refund policy. The demo holds and confirms seats, shows an overlapping hold failing, expires a hold and refunds a late payment, then has 50 threads race for 10 seats with no double booking.', 'Java differences: `enum SeatStatus`, `ReentrantLock` per show, `java.time.Instant` for holds, `@Transactional` with conditional updates in Spring.'],
      c: ['tip', 'Open “Build it”: all-or-nothing seat holds with TTL, confirm/refund paths and a 50-thread race.'],
      o: { note: { t: '50 users × 2 seats racing for 10 seats → 5 bookings, 0 double-sold' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**Virtual waiting room** for blockbuster openings (admit users at a controlled rate: rate limiter + queue), **live seat maps** pushed to viewers (WebSocket observers), **seat suggestions** (best available block of N adjacent seats), **food and add-ons** in the booking, **offers** as pricing decorators, **group bookings** spanning payment splits, and **multi-city scale** (shard shows by theatre/city; the per-show aggregate stays single-shard).', 'The HLD view is the hotel-booking lesson (m17): same idempotency and conditional-update core.'],
      c: ['key', 'Waiting rooms, live seat maps, best-block suggestions and offers build on the same per-show aggregate.'],
      o: { note: { t: 'best block: find N adjacent AVAILABLE seats nearest the centre' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: BookMyShow',
      table: [['Concern', 'Mechanism', 'Pitfall'], ['Per-show state', 'ShowSeat per seat per show', 'Mutating Seat itself'], ['Payment window', 'HELD with hold_until (lazy + sweeper)', 'Holds that never expire'], ['Multi-seat', 'All-or-nothing under show lock', 'Partial holds'], ['DB safety', 'Conditional UPDATE + row count; unique constraint', 'Read-then-write races'], ['Late payment', 'Confirm fails → refund', 'Charging without seats'], ['Pricing', 'Strategy + offer decorators', 'if-chains per offer']],
      c: ['key', 'Hold all-or-nothing with a TTL, confirm only valid holds, refund the rest.'],
      o: { note: { t: 'Patterns reused from m19: Strategy, State, Observer, Decorator.' } } },
  ],
  code: { title: 'PYTHON 3.11 · MOVIE BOOKING: PER-SHOW SEAT STATE, ALL-OR-NOTHING HOLDS WITH TTL, CONFIRM / REFUND, PRICING STRATEGY', src: `from __future__ import annotations
import itertools, threading, time
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from enum import Enum

class SeatStatus(Enum): AVAILABLE = 1; HELD = 2; BOOKED = 3
class BookingStatus(Enum): PENDING = 1; CONFIRMED = 2; EXPIRED = 3; CANCELLED = 4

@dataclass
class ShowSeat:
    seat_id: str; kind: str; status: SeatStatus = SeatStatus.AVAILABLE
    held_by: int | None = None; hold_until: float = 0.0
    def free(self, now: float) -> bool:
        return self.status is SeatStatus.AVAILABLE or (self.status is SeatStatus.HELD and self.hold_until <= now)

@dataclass
class Booking:
    id: int; user: str; show_id: int; seats: list[str]; amount: int; hold_until: float
    status: BookingStatus = BookingStatus.PENDING; payment_ref: str | None = None

class Show:
    def __init__(self, sid: int, movie: str, weekend: bool, layout: dict[str, str]):
        self.id, self.movie, self.weekend, self.lock = sid, movie, weekend, threading.Lock()
        self.seats = {s: ShowSeat(s, k) for s, k in layout.items()}
    def try_hold(self, ids: list[str], booking_id: int, until: float, now: float) -> bool:
        with self.lock:                                       # all-or-nothing
            if any(not self.seats[i].free(now) for i in ids): return False
            for i in ids:
                s = self.seats[i]; s.status, s.held_by, s.hold_until = SeatStatus.HELD, booking_id, until
            return True
    def book(self, ids, booking_id, now) -> bool:
        with self.lock:
            if any(self.seats[i].held_by != booking_id or self.seats[i].status is not SeatStatus.HELD or self.seats[i].hold_until <= now for i in ids):
                return False
            for i in ids: self.seats[i].status = SeatStatus.BOOKED
            return True
    def release(self, ids, booking_id):
        with self.lock:
            for i in ids:
                s = self.seats[i]
                if s.held_by == booking_id: s.status, s.held_by = SeatStatus.AVAILABLE, None

class PricingStrategy(ABC):
    @abstractmethod
    def price(self, show: Show, seat: ShowSeat) -> int: ...
class StandardPricing(PricingStrategy):
    BASE = {"regular": 1000, "premium": 1500, "recliner": 2500}
    def price(self, show, seat): return int(self.BASE[seat.kind] * (1.25 if show.weekend else 1.0))
class PercentOff(PricingStrategy):                            # decorator: offers stack on any pricing
    def __init__(self, inner: PricingStrategy, pct: int): self.inner, self.pct = inner, pct
    def price(self, show, seat): return self.inner.price(show, seat) * (100 - self.pct) // 100

class FakeGateway:
    def __init__(self): self.charges: dict[str, int] = {}; self.refunds: list[str] = []
    def charge(self, key: str, cents: int) -> str: self.charges.setdefault(key, cents); return f"pay_{key}"
    def refund(self, ref: str): self.refunds.append(ref)

class BookingService:
    def __init__(self, pricing: PricingStrategy, gateway: FakeGateway, hold_s: float = 600, clock=time.monotonic):
        self.shows: dict[int, Show] = {}; self.bookings: dict[int, Booking] = {}
        self.pricing, self.gw, self.hold_s, self.clock = pricing, gateway, hold_s, clock
        self.ids = itertools.count(1); self.lock = threading.Lock()
    def hold(self, show_id: int, seat_ids: list[str], user: str) -> Booking | None:
        show, now = self.shows[show_id], self.clock()
        with self.lock: bid = next(self.ids)
        until = now + self.hold_s
        if not show.try_hold(sorted(seat_ids), bid, until, now): return None
        amount = sum(self.pricing.price(show, show.seats[s]) for s in seat_ids)
        b = Booking(bid, user, show_id, sorted(seat_ids), amount, until)
        with self.lock: self.bookings[bid] = b
        return b
    def confirm(self, booking_id: int) -> bool:
        b = self.bookings[booking_id]
        ref = self.gw.charge(f"b{b.id}", b.amount)            # idempotent by key
        if b.status is BookingStatus.CONFIRMED: return True
        if b.status is BookingStatus.PENDING and self.shows[b.show_id].book(b.seats, b.id, self.clock()):
            b.status, b.payment_ref = BookingStatus.CONFIRMED, ref; return True
        b.status = BookingStatus.EXPIRED; self.gw.refund(ref); return False   # late payment: refund
    def expire_holds(self):
        now = self.clock()
        for b in list(self.bookings.values()):
            if b.status is BookingStatus.PENDING and b.hold_until <= now:
                b.status = BookingStatus.EXPIRED; self.shows[b.show_id].release(b.seats, b.id)

if __name__ == "__main__":
    t = [0.0]
    svc = BookingService(PercentOff(StandardPricing(), 10), FakeGateway(), hold_s=600, clock=lambda: t[0])
    layout = {f"C{i}": ("recliner" if i > 8 else "premium" if i > 4 else "regular") for i in range(1, 11)}
    svc.shows[42] = Show(42, "Dune", weekend=True, layout=layout)
    b1 = svc.hold(42, ["C5", "C6"], "ana"); print("ana holds", b1.seats, "amount", b1.amount)
    print("bo overlapping hold:", svc.hold(42, ["C6", "C7"], "bo"))
    print("ana confirm:", svc.confirm(b1.id))
    b2 = svc.hold(42, ["C9"], "cy"); t[0] += 601; svc.expire_holds()
    b3 = svc.hold(42, ["C9"], "di"); print("di gets C9 after cy's hold expired:", b3 is not None)
    print("cy pays late -> confirmed?", svc.confirm(b2.id), "| refunds:", svc.gw.refunds)
    race = BookingService(StandardPricing(), FakeGateway()); race.shows[1] = Show(1, "Opening night", False, {f"S{i}": "regular" for i in range(10)})
    wins = []
    def fan(i):
        seats = [f"S{(i % 9)}", f"S{(i % 9) + 1}"]
        if (b := race.hold(1, seats, f"u{i}")) and race.confirm(b.id): wins.append(b.seats)
    ths = [threading.Thread(target=fan, args=(i,)) for i in range(50)]
    for th in ths: th.start()
    for th in ths: th.join()
    sold = [s for w in wins for s in w]
    print("bookings:", len(wins), "| seats sold:", len(sold), "| double-sold:", len(sold) - len(set(sold)))` },
  quiz: [
    ['Why model ShowSeat separately from Seat?', ['To save memory', 'A physical seat has a different status for every show', 'Seats move', 'For pricing only'], 1, 'Per-show state.'],
    ['A user selects 4 seats and one is already held. The hold should…', ['Hold the 3 free seats', 'Fail entirely (all-or-nothing)', 'Steal the seat', 'Wait forever'], 1, 'Atomic.'],
    ['Payment succeeds after the hold expired and the seats were resold. What happens?', ['Double booking', 'Confirmation fails and the payment is refunded', 'The other user is cancelled', 'Nothing'], 1, 'Late payment path.'],
  ],
},

'lld-atm': {
  min: 26, ref: 'GoF State, Chain of Responsibility, Command · DDIA ch.9 (atomicity across systems), ch.11 (idempotence) · common machine-coding round',
  learn: ['Model an ATM session as a state machine from card insertion to ejection', 'Dispense cash through a chain of cassette handlers with limited note counts', 'Coordinate the ATM and the bank with authorise, debit and reversal, idempotently', 'Handle failures: wrong PINs, insufficient funds, dispense jams, network timeouts', 'Keep cassettes and accounts consistent under concurrency'],
  met: ['State', 'Allowed actions', 'Next state'],
  nodes: {
    atm: { k: 'class', x: 500, y: 90, w: 270, l: 'ATM', fs: ['- state: ATMState', '- session: Session | None', '- dispenser: CashDispenser', '- bank: BankService'], ms: ['+ insert_card(card)', '+ enter_pin(pin)', '+ withdraw(amount)', '+ eject()'] },
    st: { k: 'chips', x: 160, y: 110, w: 260, l: 'ATM STATES', c: ['Idle', 'CardInserted', 'Authenticated', 'Dispensing', 'OutOfService'] },
    bank: { k: 'class', x: 850, y: 90, w: 230, l: 'BankService', sub: '«interface»', fs: [''], ms: ['+ verify_pin(card, pin)', '+ debit(acct, amt, txn_id)', '+ reverse(txn_id)'] },
    disp: { k: 'class', x: 500, y: 320, w: 240, l: 'CashDispenser', fs: ['- chain: Cassette → Cassette …'], ms: ['+ plan(amount): notes', '+ dispense(notes)'] },
    cas: { k: 'chips', x: 500, y: 470, w: 420, l: 'CASSETTE CHAIN (count)', c: ['$100 × 20', '$50 × 10', '$20 × 40', '$10 × 25'] },
    ses: { k: 'class', x: 160, y: 330, w: 220, l: 'Session', fs: ['- card, account', '- pin_attempts', '- withdrawn_today'], ms: [''] },
    log: { k: 'class', x: 850, y: 330, w: 220, l: 'TransactionLog', sub: 'journal', fs: ['- entries: txn_id, type, amount, status'], ms: ['+ append(entry)'] },
    note: { k: 'text', x: 160, y: 470, w: 220, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: an ATM',
      p: ['A customer **inserts a card**, enters a **PIN** (3 wrong attempts retain the card), chooses **withdraw**, **deposit** or **balance**, and **ejects** the card. Withdrawals must respect the account balance, a **daily limit** (say $1,000) and the machine’s available notes: amounts the cassettes can’t make exactly are refused. The ATM talks to the **bank** over a network that can fail; money must never be lost on either side: if the account is debited but cash isn’t dispensed, the debit is **reversed**. Operators refill cassettes and put the machine **out of service**.', 'Clarify: one customer at a time per machine; the bank is the source of truth for balances.'],
      c: ['key', 'Card → PIN (3 tries) → transactions → eject; limits; exact notes; bank debit with reversal on failure.'],
      show: ['atm', 'note'], o: { note: { t: 'insert_card → enter_pin → withdraw(380) → eject' } }, m: ['scope', 'session', 'reversal'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['`ATM` (context: current state, session, dispenser, bank client, journal), `ATMState` implementations (`Idle`, `CardInserted`, `Authenticated`, `Dispensing`, `OutOfService`), `Card`, `Session` (card, account, PIN attempts, amount withdrawn today), `CashDispenser` with a **chain** of `Cassette`s (denomination, count), `BankService` interface (verify PIN, debit, credit, reverse), `Transaction` records and a local `TransactionLog` (journal) for reconciliation.', 'Every transaction gets a unique `txn_id` generated by the ATM, used as the idempotency key with the bank.'],
      c: ['tip', 'ATM context + state classes, Session, CashDispenser with cassette chain, BankService, journal; txn_id per transaction.'],
      add: ['st', 'bank', 'disp', 'cas', 'ses', 'log'], m: ['entities', 'state classes', 'txn_id'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['ATM **has 1** current state, **has 0..1** Session, **has 1** CashDispenser, **uses 1** BankService and **has 1** TransactionLog. CashDispenser **has 1..∗** Cassettes linked as a chain (largest denomination first). Session **refers to** one Card and account. States **use** the ATM to perform actions and switch state.', 'The bank client is an interface (adapter to the bank’s network protocol), so tests use a fake bank that can simulate timeouts.'],
      c: ['key', 'ATM has state, session, dispenser (cassette chain), bank client (adapter) and journal.'],
      f: [['atm', 'st', 'dim', 'has 1 state'], ['atm', 'ses', 'acc2', 'has 0..1'], ['atm', 'disp', 'good', 'has 1'], ['disp', 'cas', 'good', 'chain 1..∗'], ['atm', 'bank', 'acc2', 'uses'], ['atm', 'log', 'dim', 'appends']], m: ['composition', 'chain', 'adapter'] },
    { tag: 'CLASS DIAGRAM', n: 'States', h: 'Class diagram: the ATM state machine',
      p: ['**Idle**: insert_card → CardInserted; everything else rejected. **CardInserted**: enter_pin → verify with the bank; correct → Authenticated; wrong → attempts + 1, and after 3 the card is retained → Idle; eject → Idle. **Authenticated**: withdraw / deposit / balance → perform (withdraw passes through Dispensing) → back to Authenticated; eject → Idle. **OutOfService**: everything rejected except operator actions.', 'Write the state × action table first, exactly like the vending machine: it is the interviewer’s favourite artefact for this problem.'],
      c: ['tip', 'Idle → CardInserted → Authenticated ⇄ Dispensing → … → Idle; OutOfService blocks customers.'],
      table: [['State', 'Allowed actions', 'Next state'], ['Idle', 'insert card', 'CardInserted'], ['CardInserted', 'enter PIN, eject', 'Authenticated / Idle (retain after 3 fails)'], ['Authenticated', 'withdraw, deposit, balance, eject', 'Dispensing / Authenticated / Idle'], ['Dispensing', '(none from customer)', 'Authenticated'], ['OutOfService', 'operator only', 'Idle']], o: { st: { hl: [0, 1, 2] } } },
    { tag: 'SEQUENCE', n: 'Withdraw', h: 'Sequence: a withdrawal with failure handling',
      p: ['1) `withdraw(380)` in Authenticated; 2) check the daily limit locally; 3) **plan** notes with the dispenser chain (can the cassettes make 380 exactly?) without removing anything; 4) generate `txn_id`, journal it as PENDING; 5) `bank.debit(account, 380, txn_id)` (idempotent); 6) on success → Dispensing: physically dispense the planned notes; 7) on success journal COMPLETED; **if dispensing fails** (jam) → `bank.reverse(txn_id)` and journal REVERSED; **if the debit times out** → retry with the same `txn_id`, or reverse it if still unknown; 8) back to Authenticated.', 'Plan before debit (don’t take money you can’t dispense), debit before dispense (don’t hand out cash the account can’t cover), reverse on failure: a mini **saga** between the ATM and the bank.'],
      c: ['key', 'Plan notes → journal → idempotent debit → dispense → complete; on jam: reverse; on timeout: retry same txn_id.'],
      f: [['atm', 'disp', 'acc2', '3 plan(380)'], ['atm', 'log', 'dim', '4 PENDING'], ['atm', 'bank', 'acc2', '5 debit(txn_id)'], ['atm', 'disp', 'good', '6 dispense'], ['atm', 'bank', 'warn', 'jam → reverse(txn_id)']], m: ['saga', 'idempotent debit', 'reversal'] },
    { tag: 'PATTERN', n: 'Chain', h: 'Pattern: chain of responsibility for cash',
      p: ['Each `Cassette` knows its denomination, its count and the **next** cassette. To plan an amount, a cassette takes as many notes as it can (up to its count) and passes the remainder to the next; if the last cassette can’t finish, the plan fails. Because counts are limited, greedy can fail where a combination exists (owing $60 with $50 × 1 and $20 × 3: greedy takes 50 and is stuck with 10; 20 × 3 works), so the chain **backtracks** by trying fewer notes at a higher denomination.', 'Other patterns: **State** for the session, **Command** for transactions (journal entries, reversal = compensating command), **Adapter** for the bank protocol, **Observer** for low-cash alerts to operators.'],
      c: ['tip', 'Cassette chain plans notes with backtracking; Command journal + compensating reversals; State for the session.'],
      o: { cas: { hl: [0, 1, 2] }, note: { t: '$380 = 3 × $100 + 1 × $50 + 1 × $20 + 1 × $10' } }, f: [['disp', 'cas', 'good', 'plan along chain']] },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency: machine, cassettes and accounts',
      p: ['One customer uses a machine at a time, but events still overlap: a card reader, the keypad, an operator refill over the management network, a timeout timer. Serialise all ATM operations with **one machine lock**; refills are allowed only in Idle or OutOfService.', 'The real concurrency problem is at the **bank**: the same account can be debited from two ATMs, a card terminal and online banking at once. The bank applies `debit` atomically (conditional update `balance >= amount`, or a row lock) and **deduplicates by txn_id**, so ATM retries after timeouts never double-debit (DDIA ch.11, idempotence).'],
      c: ['warn', 'Machine lock locally; at the bank, atomic conditional debits and dedup by txn_id across all channels.'],
      o: { bank: { badge: 'atomic debit + dedup by txn_id' }, atm: { badge: 'single lock' } } },
    { tag: 'CODE', n: 'Code', h: 'Code',
      p: ['The code implements the ATM state classes, a `Session` with PIN attempts and a daily limit, a `CashDispenser` whose cassette chain plans with backtracking and only removes notes on dispense, a `FakeBank` with atomic debits deduplicated by `txn_id`, reversal and simulated timeouts, and a journal. The demo withdraws $380, shows a greedy-defeating $60 plan, refuses an amount that notes can’t make, survives a dispense jam with a reversal, retries a timed-out debit without double-debiting, and retains a card after three wrong PINs.', 'Java differences: `interface ATMState`, `synchronized` ATM methods, `UUID` for txn ids.'],
      c: ['tip', 'Open “Build it”: ATM state machine, backtracking cassette chain, idempotent bank debits and reversals.'],
      o: { note: { t: 'journal: PENDING → COMPLETED | REVERSED (reconciled with the bank daily)' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**Deposits** with envelope or note-reader verification (credit pending until counted), **cardless withdrawal** with one-time codes, **multi-currency** cassettes, **receipts**, **fraud checks** (velocity, location), **network outage mode** (offline limits with later reconciliation), and **remote monitoring** (cash levels, faults → operator alerts).', 'End-of-day **reconciliation** compares the ATM journal with the bank’s records and cassette counts, exactly like payment reconciliation (m17).'],
      c: ['key', 'Deposits, cardless codes, offline mode and reconciliation reuse the same states, journal and saga.'],
      o: { note: { t: 'reconcile: journal vs bank vs cassette counts' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: ATM',
      table: [['Concern', 'Design'], ['Session flow', 'State pattern: Idle → CardInserted → Authenticated ⇄ Dispensing'], ['PIN', '3 attempts, then retain card'], ['Cash', 'Cassette chain with backtracking; plan before debit'], ['Bank', 'Idempotent debit by txn_id; reverse on failure'], ['Failures', 'Jam → reversal; timeout → retry same id'], ['Concurrency', 'Machine lock; bank atomic conditional debits'], ['Audit', 'Journal + daily reconciliation']],
      c: ['key', 'State for the session, chain for cash, idempotent saga with the bank.'],
      o: { note: { t: 'Patterns reused from m19: State, Chain of Responsibility, Command, Adapter.' } } },
  ],
  code: { title: 'PYTHON 3.11 · ATM: STATE MACHINE, BACKTRACKING CASSETTE CHAIN, IDEMPOTENT BANK DEBIT + REVERSAL', src: `from __future__ import annotations
import itertools, threading
from dataclasses import dataclass

class ATMError(Exception): ...

class Cassette:
    def __init__(self, note: int, count: int, nxt: Cassette | None = None): self.note, self.count, self.next = note, count, nxt
    def plan(self, amount: int) -> dict[int, int] | None:
        """Chain of responsibility with backtracking: try the most notes here, fewer if the rest can't finish."""
        if amount == 0: return {}
        for n in range(min(self.count, amount // self.note), -1, -1):
            rest = amount - n * self.note
            sub = {} if rest == 0 else (self.next.plan(rest) if self.next else None)
            if sub is not None: return ({self.note: n} if n else {}) | sub
        return None

class CashDispenser:
    def __init__(self, cassettes: list[tuple[int, int]]):
        head = None
        for note, cnt in sorted(cassettes):                       # build chain largest-first
            head = Cassette(note, cnt, head)
        self.head, self.jam_next = head, False
    def plan(self, amount: int) -> dict[int, int] | None: return self.head.plan(amount)
    def dispense(self, notes: dict[int, int]):
        if self.jam_next: self.jam_next = False; raise ATMError("dispenser jam")
        c = self.head
        while c: c.count -= notes.get(c.note, 0); c = c.next

class FakeBank:
    def __init__(self, balances: dict[str, int], pins: dict[str, str]):
        self.bal, self.pins, self.seen, self.lock, self.timeout_next = balances, pins, {}, threading.Lock(), False
    def verify_pin(self, card: str, pin: str) -> bool: return self.pins.get(card) == pin
    def debit(self, acct: str, amount: int, txn_id: str) -> str:
        with self.lock:
            if txn_id in self.seen: return self.seen[txn_id]       # idempotent retry
            if self.bal[acct] < amount: self.seen[txn_id] = "DECLINED"; return "DECLINED"
            self.bal[acct] -= amount; self.seen[txn_id] = "OK"
        if self.timeout_next: self.timeout_next = False; raise TimeoutError("bank response lost")
        return "OK"
    def reverse(self, acct: str, amount: int, txn_id: str):
        with self.lock:
            if self.seen.get(txn_id) == "OK": self.bal[acct] += amount; self.seen[txn_id] = "REVERSED"

@dataclass
class Session:
    card: str; attempts: int = 0; authed: bool = False; today: int = 0

class ATM:
    DAILY_LIMIT, MAX_ATTEMPTS = 1000, 3
    def __init__(self, bank: FakeBank, dispenser: CashDispenser):
        self.bank, self.disp, self.state, self.session = bank, dispenser, "IDLE", None
        self.journal: list[tuple[str, str, int, str]] = []; self.ids = itertools.count(1); self.lock = threading.Lock()
    def insert_card(self, card: str):
        with self.lock:
            if self.state != "IDLE": raise ATMError(f"cannot insert card in {self.state}")
            self.session, self.state = Session(card), "CARD_INSERTED"
    def enter_pin(self, pin: str) -> bool:
        with self.lock:
            if self.state != "CARD_INSERTED": raise ATMError("insert card first")
            if self.bank.verify_pin(self.session.card, pin): self.state = "AUTHENTICATED"; return True
            self.session.attempts += 1
            if self.session.attempts >= self.MAX_ATTEMPTS: self.session, self.state = None, "IDLE"; raise ATMError("card retained")
            return False
    def withdraw(self, amount: int) -> dict[int, int]:
        with self.lock:
            if self.state != "AUTHENTICATED": raise ATMError("not authenticated")
            s = self.session
            if s.today + amount > self.DAILY_LIMIT: raise ATMError("daily limit exceeded")
            notes = self.disp.plan(amount)                          # plan before debiting
            if notes is None: raise ATMError(f"cannot dispense {amount} with available notes")
            txn = f"atm7-{next(self.ids)}"; self.journal.append((txn, "WITHDRAW", amount, "PENDING"))
            try: res = self.bank.debit(s.card, amount, txn)
            except TimeoutError: res = self.bank.debit(s.card, amount, txn)   # retry with the same id
            if res != "OK": self.journal.append((txn, "WITHDRAW", amount, res)); raise ATMError("insufficient funds")
            self.state = "DISPENSING"
            try: self.disp.dispense(notes)
            except ATMError:
                self.bank.reverse(s.card, amount, txn); self.journal.append((txn, "WITHDRAW", amount, "REVERSED"))
                self.state = "AUTHENTICATED"; raise
            s.today += amount; self.journal.append((txn, "WITHDRAW", amount, "COMPLETED")); self.state = "AUTHENTICATED"
            return notes
    def eject(self):
        with self.lock: self.session, self.state = None, "IDLE"

if __name__ == "__main__":
    bank = FakeBank({"card-1": 2000}, {"card-1": "4321"})
    atm = ATM(bank, CashDispenser([(100, 20), (50, 1), (20, 3), (10, 25)]))
    atm.insert_card("card-1"); print("pin ok:", atm.enter_pin("4321"))
    print("withdraw 380:", atm.withdraw(380))                   # uses the only $50
    print("withdraw 60 :", atm.withdraw(60), "(no $50 left, two $20s remain)")
    try: atm.withdraw(65)
    except ATMError as e: print("refused:", e)
    atm.disp.jam_next = True
    try: atm.withdraw(100)
    except ATMError as e: print("jam:", e, "| balance restored to", bank.bal["card-1"])
    bank.timeout_next = True
    print("timeout then retry:", atm.withdraw(200), "| balance", bank.bal["card-1"], "(debited once)")
    atm.eject(); atm.insert_card("card-1")
    for p in ("0000", "1111", "2222"):
        try: atm.enter_pin(p)
        except ATMError as e: print("third wrong PIN:", e)
    print("journal:", [(t, st) for t, _, _, st in atm.journal][-4:])` },
  quiz: [
    ['Why plan the notes before debiting the account?', ['Speed', 'So the ATM never debits money it cannot physically dispense', 'Bank requirement only', 'To save notes'], 1, 'Plan first.'],
    ['What happens if the dispenser jams after a successful debit?', ['The customer loses the money', 'The ATM reverses the debit using the same transaction id', 'The ATM retries forever', 'Nothing'], 1, 'Compensation.'],
    ['How does the bank avoid double-debiting when the ATM retries after a timeout?', ['It ignores retries randomly', 'It deduplicates by the ATM’s transaction id (idempotency)', 'It locks the card', 'It debits twice and refunds later'], 1, 'Idempotence.'],
  ],
},

'lld-ride-sharing': {
  min: 26, ref: 'GoF Strategy, State, Observer · SDI2 ch.1–2 (proximity, nearby updates) · DDIA ch.7 (compare-and-set)',
  learn: ['Model riders, drivers, trips and locations with clear lifecycles', 'Find nearby drivers with a grid index instead of scanning every driver', 'Plug in matching and pricing strategies (nearest, rating, surge)', 'Guarantee a driver is never assigned two trips at once', 'Walk the trip lifecycle from request to payment, including cancellations'],
  met: ['Trip state', 'Trigger', 'Side effect'],
  nodes: {
    svc: { k: 'class', x: 500, y: 90, w: 270, l: 'RideService', fs: ['- index: DriverIndex', '- matcher: MatchingStrategy', '- pricing: PricingStrategy'], ms: ['+ request(rider, pickup, drop)', '+ accept / start / complete(trip)', '+ cancel(trip, by)'] },
    drv: { k: 'class', x: 160, y: 300, w: 230, l: 'Driver', fs: ['- id, rating, vehicle', '- location', '- status: OFFLINE|AVAILABLE|ON_TRIP', '- lock'], ms: ['+ try_claim(trip_id)'] },
    trip: { k: 'class', x: 470, y: 320, w: 230, l: 'Trip', fs: ['- rider, driver', '- pickup, drop', '- status: TripStatus', '- fare'], ms: ['+ transition(to)'] },
    idx: { k: 'class', x: 160, y: 110, w: 220, l: 'DriverIndex', fs: ['- cells: dict[cell, set[id]]'], ms: ['+ update(driver, loc)', '+ nearby(loc, radius)'] },
    match: { k: 'class', x: 840, y: 90, w: 230, l: 'MatchingStrategy', sub: '«interface»', fs: [''], ms: ['+ rank(trip, drivers)'] },
    price: { k: 'class', x: 840, y: 320, w: 230, l: 'PricingStrategy', sub: '«interface»', fs: [''], ms: ['+ estimate(trip)', '+ final(trip)'] },
    life: { k: 'chips', x: 500, y: 470, w: 500, l: 'TRIP LIFECYCLE', c: ['REQUESTED', 'MATCHED', 'ARRIVING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] },
    note: { k: 'text', x: 130, y: 470, w: 230, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: the core of a ride-hailing app',
      p: ['A **rider** requests a ride from pickup to drop-off and sees a fare **estimate**; the system finds **nearby available drivers**, offers the trip to the best one, who **accepts** within 15 seconds (else the next driver gets the offer); the driver arrives, **starts** and **completes** the trip; the **fare** is computed (base + distance + time, × surge) and charged; both sides **rate** each other. Either side can **cancel** with rules (cancellation fee after the driver has been assigned for 2 minutes).', 'This is the LLD view: classes, states, strategies and concurrency inside one service. The HLD (location streams, geo-sharding) is covered in m16.'],
      c: ['key', 'Request → estimate → match nearby → offer/accept → arrive → start → complete → fare → rate; cancellations.'],
      show: ['svc', 'note'], o: { note: { t: 'request(rider, pickup, drop) → estimate $14.20 → driver d7 accepts' } }, m: ['scope', 'trip lifecycle', 'LLD view'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['`Rider`, `Driver` (rating, vehicle type, current location, status OFFLINE / AVAILABLE / ON_TRIP, a lock), `Location` (lat, lng; a value object with a distance function), `Trip` (rider, driver, pickup, drop, status, timestamps, estimated and final fare), `DriverIndex` (grid cells → driver ids for proximity), `MatchingStrategy` (nearest, best-rated within radius, lowest ETA), `PricingStrategy` (standard, surge, shared ride), `Payment`, `Rating`, and `RideService` as the facade.', 'Enums: `DriverStatus`, `TripStatus`, `VehicleType`.'],
      c: ['tip', 'Rider, Driver (status + lock), Location, Trip (status), DriverIndex, Matching/Pricing strategies.'],
      add: ['drv', 'trip', 'idx', 'match', 'price', 'life'], m: ['entities', 'status enums', 'index'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['A Trip **refers to 1** Rider and **0..1** Driver (none until matched). A Driver **has 0..1** active Trip. RideService **uses** the DriverIndex to find candidates, the MatchingStrategy to rank them and the PricingStrategy for estimates and final fares; it **notifies** riders and drivers (observer: push notifications) on every trip transition.', 'Location updates flow into the DriverIndex frequently (every few seconds per driver), so the index is optimised for cheap updates, not just queries.'],
      c: ['key', 'Trip → rider and (later) driver; service composes index + matching + pricing; observers notify both apps.'],
      f: [['svc', 'idx', 'dim', 'uses'], ['svc', 'match', 'dim', 'uses'], ['svc', 'price', 'dim', 'uses'], ['trip', 'drv', 'acc2', 'refers to 0..1'], ['idx', 'drv', 'acc2', 'indexes']], m: ['composition', 'strategies', 'observers'] },
    { tag: 'CLASS DIAGRAM', n: 'Lifecycle', h: 'Class diagram: trip and driver state machines',
      p: ['**Trip**: REQUESTED → MATCHED (a driver accepted) → ARRIVING → IN_PROGRESS (driver starts) → COMPLETED (fare charged); REQUESTED/MATCHED/ARRIVING → CANCELLED (fee rules depend on who and when). Illegal transitions (completing a trip that never started) raise. **Driver**: OFFLINE ⇄ AVAILABLE → ON_TRIP (claimed by a trip) → AVAILABLE (trip completed or cancelled).', 'A transition table on `TripStatus` (the enum style from m19) is enough; each transition also records a timestamp, used for pricing (trip duration) and cancellation fees (time since match).'],
      c: ['tip', 'Trip: REQUESTED → MATCHED → ARRIVING → IN_PROGRESS → COMPLETED, or → CANCELLED. Driver: AVAILABLE ⇄ ON_TRIP.'],
      table: [['Trip state', 'Trigger', 'Side effect'], ['REQUESTED', 'rider requests', 'estimate fare, find drivers'], ['MATCHED', 'driver accepts', 'driver → ON_TRIP, notify rider'], ['IN_PROGRESS', 'driver starts', 'record start time'], ['COMPLETED', 'driver ends', 'final fare, charge, driver → AVAILABLE'], ['CANCELLED', 'either party', 'fee rules, driver → AVAILABLE']], o: { life: { hl: [0, 1, 3, 4] } } },
    { tag: 'SEQUENCE', n: 'Matching', h: 'Sequence: request, match, accept',
      p: ['1) `request(rider, pickup, drop)` creates Trip T (REQUESTED) and an estimate; 2) `index.nearby(pickup, 3 km)` returns candidate driver ids from the pickup’s grid cell and its neighbours; 3) the MatchingStrategy filters AVAILABLE drivers of the right vehicle type and ranks them (by distance, rating or ETA); 4) the service **offers** T to the top driver with a 15-second timeout; 5) on accept, `driver.try_claim(T)` atomically flips AVAILABLE → ON_TRIP; 6) T → MATCHED and both apps are notified. If the driver declines, times out, or the claim fails (they took another trip), offer the next candidate.', 'Proximity uses the grid/geohash idea from m16: cell = (floor(lat / size), floor(lng / size)); search the cell plus its 8 neighbours.'],
      c: ['key', 'Nearby via grid cells → filter + rank (strategy) → offer with timeout → atomic claim → MATCHED.'],
      f: [['svc', 'idx', 'acc2', '2 nearby(pickup)'], ['svc', 'match', 'acc2', '3 rank'], ['svc', 'drv', 'warn', '5 try_claim (atomic)'], ['svc', 'trip', 'good', '6 MATCHED']], m: ['grid index', 'offer + timeout', 'atomic claim'] },
    { tag: 'PATTERN', n: 'Patterns', h: 'Patterns: strategies everywhere',
      p: ['**Strategy**: matching (NearestDriver, BestRatedWithinRadius, LowestETA), pricing (Standard, Surge with a multiplier from the demand/supply ratio in the pickup cell, Shared/Pool), cancellation fees, payment methods. **State**: trip and driver lifecycles. **Observer**: rider and driver apps, receipts, analytics. **Facade**: RideService. **Repository**: trips and users storage.', 'Fare formula example (standard): base $2.50 + $1.20/km + $0.30/min, minimum $6, times surge (e.g. 1.6×), rounded to cents. Estimates use the route distance and predicted time; the final fare uses actuals.'],
      c: ['tip', 'Matching, pricing, cancellation and payment are strategies; trip/driver are state machines; apps observe.'],
      o: { match: { badge: 'Strategy' }, price: { badge: 'Strategy (surge)' }, note: { t: 'fare = max(6, 2.5 + 1.2·km + 0.3·min) × surge' } } },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency: one driver, one trip',
      p: ['Two riders’ requests are matched in parallel and both pick driver d7 as the best candidate. If both send offers and d7’s app accepts twice (or two service instances process accepts), d7 could be double-booked. Make the claim a **compare-and-set** on driver status: under d7’s lock, `if status == AVAILABLE: status = ON_TRIP; current_trip = T` and return success; the loser moves to the next candidate. In a database: `UPDATE drivers SET status=\'ON_TRIP\', trip_id=? WHERE id=? AND status=\'AVAILABLE\'` and check rows affected.', 'The DriverIndex receives thousands of location updates per second; guard each grid cell with its own lock (or use a concurrent structure) so updates and queries in different cells don’t contend. Offers are sent to one driver at a time per trip to avoid races, with timeouts handled by a scheduler.'],
      c: ['warn', 'Driver claim = compare-and-set on status (lock or conditional UPDATE); per-cell locks for the index.'],
      o: { drv: { badge: 'CAS: AVAILABLE → ON_TRIP' }, note: { t: 'two trips, one driver → exactly one claim succeeds' } } },
    { tag: 'CODE', n: 'Code', h: 'Code',
      p: ['The code implements `Location` with haversine distance, a grid `DriverIndex` with per-cell locks, `Driver.try_claim` as a compare-and-set, `Trip` with a transition table and timestamps, `NearestDriver` and `BestRated` matching strategies, a `SurgePricing` strategy (minimum fare, surge from demand/supply), cancellation fee rules, and `RideService` running request → offer → claim → start → complete with an injected clock. The demo completes a trip with a fare, cancels one with a fee, and has 30 concurrent requests compete for 10 drivers with no driver double-booked.', 'Java differences: `enum TripStatus` with an `EnumMap` transition table, `AtomicReference<DriverStatus>.compareAndSet` for claims.'],
      c: ['tip', 'Open “Build it”: grid index, matching and surge pricing strategies, atomic driver claims and a 30-request race.'],
      o: { note: { t: 'Java: status.compareAndSet(AVAILABLE, ON_TRIP)' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**Pool/shared rides** (match multiple riders with compatible routes; pricing split), **scheduled rides**, **driver incentives**, **ETA prediction** (ML model as a strategy), **dispatch batching** (match many requests to many drivers at once by solving an assignment problem instead of greedy one-by-one), **safety features** (trip sharing, SOS), **ratings** affecting matching, and **geo-sharding** the index by city (HLD, m16).', 'Batch matching improves global efficiency: greedy nearest-first can strand a rider whose only nearby driver was taken by someone with other options.'],
      c: ['key', 'Pooling, scheduling, ML ETAs and batched assignment extend the same states and strategies.'],
      o: { note: { t: 'batch matching: Hungarian / min-cost assignment every 2 s' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: ride-sharing LLD',
      table: [['Concern', 'Design'], ['Lifecycles', 'TripStatus and DriverStatus state machines'], ['Proximity', 'Grid cells + 8 neighbours (per-cell locks)'], ['Matching', 'Strategy: nearest, best-rated, lowest ETA'], ['Offers', 'One driver at a time, 15 s timeout'], ['No double booking', 'Compare-and-set claim on driver status'], ['Pricing', 'Strategy: base + km + min, minimum, surge'], ['Notifications', 'Observer to rider and driver apps']],
      c: ['key', 'State machines for trips and drivers, strategies for matching and pricing, CAS for claims.'],
      o: { note: { t: 'Patterns reused from m19: Strategy, State, Observer, Facade.' } } },
  ],
  code: { title: 'PYTHON 3.11 · RIDE-SHARING: GRID INDEX, MATCHING + SURGE PRICING STRATEGIES, TRIP STATES, ATOMIC DRIVER CLAIMS', src: `from __future__ import annotations
import itertools, math, threading
from abc import ABC, abstractmethod
from collections import defaultdict
from dataclasses import dataclass, field
from enum import Enum

class DriverStatus(Enum): OFFLINE = 0; AVAILABLE = 1; ON_TRIP = 2
class TripStatus(Enum): REQUESTED = 1; MATCHED = 2; IN_PROGRESS = 3; COMPLETED = 4; CANCELLED = 5
ALLOWED = {TripStatus.REQUESTED: {TripStatus.MATCHED, TripStatus.CANCELLED},
           TripStatus.MATCHED: {TripStatus.IN_PROGRESS, TripStatus.CANCELLED},
           TripStatus.IN_PROGRESS: {TripStatus.COMPLETED}, TripStatus.COMPLETED: set(), TripStatus.CANCELLED: set()}

@dataclass(frozen=True)
class Location:
    lat: float; lng: float
    def km_to(self, o: Location) -> float:                    # haversine
        p1, p2 = math.radians(self.lat), math.radians(o.lat); dp, dl = p2 - p1, math.radians(o.lng - self.lng)
        return 6371 * 2 * math.asin(math.sqrt(math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2))

@dataclass(eq=False)
class Driver:
    id: str; rating: float; loc: Location; status: DriverStatus = DriverStatus.AVAILABLE
    trip: int | None = None; lock: threading.Lock = field(default_factory=threading.Lock, repr=False)
    def try_claim(self, trip_id: int) -> bool:                # compare-and-set on status
        with self.lock:
            if self.status is not DriverStatus.AVAILABLE: return False
            self.status, self.trip = DriverStatus.ON_TRIP, trip_id; return True
    def release(self):
        with self.lock: self.status, self.trip = DriverStatus.AVAILABLE, None

class DriverIndex:
    CELL = 0.01                                               # ~1.1 km of latitude
    def __init__(self): self.cells: dict[tuple, set[str]] = defaultdict(set); self.locks = defaultdict(threading.Lock); self.where = {}
    def _cell(self, l: Location): return (int(l.lat // self.CELL), int(l.lng // self.CELL))
    def update(self, d: Driver, loc: Location):
        old, new = self.where.get(d.id), self._cell(loc)
        if old != new:
            if old is not None:
                with self.locks[old]: self.cells[old].discard(d.id)
            with self.locks[new]: self.cells[new].add(d.id)
            self.where[d.id] = new
        d.loc = loc
    def nearby(self, loc: Location) -> set[str]:              # the cell plus its 8 neighbours
        r, c = self._cell(loc); out = set()
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                with self.locks[(r + dr, c + dc)]: out |= self.cells.get((r + dr, c + dc), set())
        return out

class MatchingStrategy(ABC):
    @abstractmethod
    def rank(self, pickup: Location, drivers: list[Driver]) -> list[Driver]: ...
class NearestDriver(MatchingStrategy):
    def rank(self, pickup, drivers): return sorted(drivers, key=lambda d: pickup.km_to(d.loc))
class BestRated(MatchingStrategy):
    def rank(self, pickup, drivers): return sorted(drivers, key=lambda d: (-d.rating, pickup.km_to(d.loc)))

class PricingStrategy(ABC):
    @abstractmethod
    def fare(self, km: float, minutes: float, surge: float) -> int: ...
class StandardPricing(PricingStrategy):
    def fare(self, km, minutes, surge): return round(max(600, 250 + 120 * km + 30 * minutes) * surge)   # cents

@dataclass
class Trip:
    id: int; rider: str; pickup: Location; drop: Location
    status: TripStatus = TripStatus.REQUESTED; driver: Driver | None = None
    times: dict = field(default_factory=dict); fare: int | None = None
    def to(self, s: TripStatus, now: float):
        if s not in ALLOWED[self.status]: raise ValueError(f"illegal {self.status.name} -> {s.name}")
        self.status = s; self.times[s] = now

class RideService:
    def __init__(self, matcher: MatchingStrategy, pricing: PricingStrategy, clock):
        self.index, self.drivers, self.matcher, self.pricing, self.clock = DriverIndex(), {}, matcher, pricing, clock
        self.ids, self.trips = itertools.count(1), {}
    def add_driver(self, d: Driver): self.drivers[d.id] = d; self.index.update(d, d.loc)
    def request(self, rider: str, pickup: Location, drop: Location, accepts=lambda d: True) -> Trip:
        t = Trip(next(self.ids), rider, pickup, drop); self.trips[t.id] = t; t.times[TripStatus.REQUESTED] = self.clock()
        cands = [self.drivers[i] for i in self.index.nearby(pickup) if self.drivers[i].status is DriverStatus.AVAILABLE]
        for d in self.matcher.rank(pickup, cands):            # offer one driver at a time
            if accepts(d) and d.try_claim(t.id):
                t.driver = d; t.to(TripStatus.MATCHED, self.clock()); return t
        t.to(TripStatus.CANCELLED, self.clock()); return t     # no driver found
    def start(self, t: Trip): t.to(TripStatus.IN_PROGRESS, self.clock())
    def complete(self, t: Trip, surge: float = 1.0) -> int:
        t.to(TripStatus.COMPLETED, self.clock())
        minutes = (t.times[TripStatus.COMPLETED] - t.times[TripStatus.IN_PROGRESS]) / 60
        t.fare = self.pricing.fare(t.pickup.km_to(t.drop), minutes, surge); t.driver.release(); return t.fare
    def cancel(self, t: Trip) -> int:
        fee = 500 if t.status is TripStatus.MATCHED and self.clock() - t.times[TripStatus.MATCHED] > 120 else 0
        t.to(TripStatus.CANCELLED, self.clock())
        if t.driver: t.driver.release()
        return fee

if __name__ == "__main__":
    now = [0.0]; svc = RideService(NearestDriver(), StandardPricing(), clock=lambda: now[0])
    base = Location(12.9716, 77.5946)
    for i in range(10): svc.add_driver(Driver(f"d{i}", 4.5 + (i % 5) / 10, Location(base.lat + 0.001 * i, base.lng + 0.001 * i)))
    t = svc.request("ana", base, Location(13.0358, 77.5970))
    print("matched", t.driver.id, "| status", t.status.name)
    svc.start(t); now[0] += 25 * 60
    print("fare with 1.6x surge: $%.2f" % (svc.complete(t, surge=1.6) / 100))
    t2 = svc.request("bo", base, Location(12.95, 77.60)); now[0] += 180
    print("bo cancels after 3 min, fee (cents):", svc.cancel(t2))
    claimed, lock = [], threading.Lock()
    def rider(i):
        tr = svc.request(f"r{i}", base, Location(12.99, 77.61))
        if tr.status is TripStatus.MATCHED:
            with lock: claimed.append(tr.driver.id)
    ths = [threading.Thread(target=rider, args=(i,)) for i in range(30)]
    for th in ths: th.start()
    for th in ths: th.join()
    print("30 requests, 10 drivers -> matched", len(claimed), "| double-booked:", len(claimed) - len(set(claimed)))` },
  quiz: [
    ['How does the service find nearby drivers efficiently?', ['Scan every driver', 'Look up the pickup’s grid cell and its 8 neighbours in a cell → drivers index', 'Ask riders', 'Sort all drivers by name'], 1, 'Grid index.'],
    ['Two trips pick the same best driver. What guarantees only one gets them?', ['Luck', 'An atomic compare-and-set on the driver’s status (AVAILABLE → ON_TRIP)', 'A bigger server', 'Notifications'], 1, 'CAS claim.'],
    ['Nearest-driver vs best-rated matching should be modelled as…', ['if-chains', 'Interchangeable MatchingStrategy implementations', 'Driver subclasses', 'Singletons'], 1, 'Strategy.'],
  ],
},

'lld-shopping-cart': {
  min: 26, ref: 'GoF Strategy, Decorator, Chain of Responsibility, State · DDIA ch.7 (preventing oversell with atomic updates)',
  learn: ['Model catalogue, cart, inventory, orders and payments as separate responsibilities', 'Build a pricing pipeline: line discounts, cart promotions, coupons and tax', 'Validate and stack coupons with clear rules', 'Check out safely: reserve stock all-or-nothing, pay idempotently, confirm or release', 'Snapshot prices in orders and move orders through a state machine'],
  met: ['Stage', 'Responsibility', 'Pattern'],
  nodes: {
    cart: { k: 'class', x: 160, y: 100, w: 230, l: 'Cart', fs: ['- user_id', '- items: dict[sku, qty]', '- coupons: list[str]'], ms: ['+ add(sku, qty)', '+ remove(sku)'] },
    co: { k: 'class', x: 500, y: 90, w: 270, l: 'CheckoutService', fs: ['- catalog, inventory, pricing', '- payments, orders'], ms: ['+ quote(cart): PriceBreakdown', '+ checkout(cart, payment, key): Order'] },
    inv: { k: 'class', x: 860, y: 100, w: 230, l: 'Inventory', fs: ['- stock: dict[sku, int]', '- locks per sku'], ms: ['+ reserve(items): bool (all-or-nothing)', '+ release(items)'] },
    pipe: { k: 'class', x: 500, y: 320, w: 260, l: 'PricingPipeline', fs: ['- rules: list[PricingRule]'], ms: ['+ price(cart): PriceBreakdown'] },
    rules: { k: 'chips', x: 160, y: 330, w: 260, l: 'PRICING RULES (in order)', c: ['line discounts', 'BOGO', 'cart threshold', 'coupon', 'tax'] },
    ord: { k: 'class', x: 860, y: 330, w: 230, l: 'Order', fs: ['- lines (price snapshot)', '- totals', '- status: OrderStatus'], ms: ['+ transition(to)'] },
    st: { k: 'chips', x: 760, y: 475, w: 420, l: 'ORDER STATES', c: ['CREATED', 'PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED'] },
    note: { k: 'text', x: 300, y: 475, w: 330, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: cart, discounts and checkout',
      p: ['Users browse a **catalogue**, add products to a **cart** (quantities, remove, persist across sessions), see a **price breakdown** with **discounts** (10% off a category, buy-one-get-one, $20 off orders over $200), apply **coupons** (expiry, minimum order, one per order unless stackable), and **tax**. **Checkout** turns the cart into an **order**: stock is reserved so nothing is oversold, payment is taken exactly once, and the order moves through CREATED → PAID → SHIPPED → DELIVERED (or CANCELLED with stock returned).', 'Money in integer cents; prices shown at checkout are the prices charged.'],
      c: ['key', 'Cart → price breakdown (discounts, coupons, tax) → reserve stock → pay once → order lifecycle.'],
      show: ['cart', 'co', 'note'], o: { note: { t: 'quote(cart) → subtotal, discounts[], coupon, tax, total' } }, m: ['scope', 'pricing pipeline', 'no oversell'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['`Product` (sku, name, category, price), `Catalog`, `Cart` (user, sku → qty, applied coupon codes), `Inventory` (sku → available stock, per-sku locks), `PricingRule` interface (line discount, BOGO, cart threshold, coupon, tax) composed into a `PricingPipeline`, `Coupon` (code, kind, value, expiry, minimum, stackable), `PriceBreakdown` (value object: subtotal, adjustments, tax, total), `Order` (lines with **snapshotted** unit prices, totals, status), `PaymentGateway`, and `CheckoutService` as the facade.', 'The cart holds **references** (sku, qty), not prices: prices are computed fresh at quote time and frozen into the order at checkout.'],
      c: ['tip', 'Cart holds sku + qty only; pricing is a pipeline of rules; orders snapshot prices.'],
      add: ['inv', 'pipe', 'rules', 'ord', 'st'], m: ['entities', 'pipeline', 'snapshot'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['A User **has 1** Cart; Cart **has 0..∗** items referencing Products by sku. CheckoutService **uses** Catalog, Inventory, PricingPipeline, PaymentGateway and an order repository. PricingPipeline **has 1..∗** ordered PricingRules. An Order **has 1..∗** OrderLines (composition) and **0..1** Payment. Observers (email, analytics, warehouse) react to order transitions.', 'Separating Cart (mutable, cheap, possibly anonymous) from Order (immutable lines, legal record) keeps each simple.'],
      c: ['key', 'Cart (mutable intent) vs Order (immutable record); service composes catalog, inventory, pricing, payments.'],
      f: [['co', 'cart', 'acc2', 'reads'], ['co', 'pipe', 'dim', 'uses'], ['co', 'inv', 'dim', 'uses'], ['pipe', 'rules', 'good', 'has 1..∗ (ordered)'], ['co', 'ord', 'good', 'creates']], m: ['cart vs order', 'ordered rules', 'observers'] },
    { tag: 'CLASS DIAGRAM', n: 'Pricing', h: 'Class diagram: the pricing pipeline',
      p: ['Each `PricingRule.apply(ctx)` reads the cart context (lines, subtotal so far) and appends **adjustments** (negative amounts with labels). Order matters and is explicit: **line-level** rules first (10% off electronics, BOGO on socks), then **cart-level** promotions computed on the discounted subtotal ($20 off over $200), then the **coupon**, then **tax** on the final taxable amount. The breakdown lists every adjustment so users see why they pay what they pay.', 'Coupon validation is its own small **chain**: exists → not expired → minimum order met → not already used by this user → stackable with what’s applied; the first failing check returns a clear reason.'],
      c: ['tip', 'Ordered rules (line → cart → coupon → tax) appending labelled adjustments; coupon checks as a chain.'],
      table: [['Stage', 'Responsibility', 'Pattern'], ['Line discounts', '% off category, BOGO', 'Strategy per rule'], ['Cart promotions', 'Threshold discounts', 'Strategy'], ['Coupon', 'Validate then apply', 'Chain of responsibility'], ['Tax', 'Rate on taxable amount', 'Strategy (by region)'], ['Pipeline', 'Order and compose rules', 'Composite / pipeline']], o: { rules: { hl: [0, 1, 2, 3, 4] } } },
    { tag: 'SEQUENCE', n: 'Checkout', h: 'Sequence: checkout',
      p: ['1) `checkout(cart, payment, idempotency_key)`: if an order already exists for the key, return it; 2) quote the cart through the pipeline (fresh prices); 3) `inventory.reserve(lines)`: **all-or-nothing**, else fail with the out-of-stock skus; 4) create Order (CREATED) with snapshotted unit prices and totals; 5) `payments.charge(order.total, key)`; 6) success → order PAID, cart cleared, observers notified (email, warehouse); 7) failure → `inventory.release(lines)`, order CANCELLED.', 'Reservation **before** payment avoids charging for items you can’t ship; release on failure avoids stranded stock. In production, reservations carry an expiry in case the process dies mid-checkout.'],
      c: ['key', 'Idempotency check → quote → reserve all-or-nothing → order (snapshot) → charge → PAID or release + CANCELLED.'],
      f: [['co', 'pipe', 'acc2', '2 quote'], ['co', 'inv', 'warn', '3 reserve (all-or-nothing)'], ['co', 'ord', 'acc2', '4 create (snapshot)'], ['co', 'ord', 'good', '6 PAID / 7 CANCELLED']], m: ['sequence', 'reserve then pay', 'idempotent'] },
    { tag: 'PATTERN', n: 'Patterns', h: 'Patterns',
      p: ['**Strategy**: each pricing rule, tax calculator and payment method. **Decorator** is an alternative formulation of stacked discounts (`Tax(Coupon(Threshold(Base)))`), though an explicit ordered pipeline is easier to reason about and display. **Chain of responsibility**: coupon validation. **State**: order lifecycle with guarded transitions. **Observer**: order events to email, analytics and fulfilment. **Facade**: CheckoutService. **Memento-like snapshot**: order lines freeze prices.', 'New promotions arrive weekly in real shops, so OCP matters: a new rule class registered in configuration, no edits to the pipeline.'],
      c: ['tip', 'Rules as strategies in an ordered pipeline, coupon checks as a chain, order states, observers for fulfilment.'],
      o: { pipe: { badge: 'Strategy pipeline' }, ord: { badge: 'State' } } },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency: never oversell',
      p: ['Ten users check out the last three units at once. `reserve` must check and decrement stock **atomically** for all lines of an order: lock the involved skus **in sorted order** (no deadlocks between orders with overlapping skus), verify every quantity is available, decrement all, release the locks. If any line lacks stock, decrement nothing.', 'In a database: `UPDATE inventory SET stock = stock - ? WHERE sku = ? AND stock >= ?` for each line inside one transaction, rolling back if any update affects zero rows. Checkout retries use the **idempotency key** so a double-clicked “Pay” creates one order and one charge. Carts themselves are per user and rarely contended.'],
      c: ['warn', 'Reserve with sorted per-sku locks (or conditional UPDATEs in one transaction); idempotency key for checkout.'],
      o: { inv: { badge: 'sorted sku locks' }, note: { t: '10 buyers, 3 units → 3 orders, 7 out-of-stock, stock never < 0' } } },
    { tag: 'CODE', n: 'Code', h: 'Code',
      p: ['The code implements `Product`, `Catalog`, `Cart`, `Inventory` with all-or-nothing reservations under sorted locks, pricing rules (`CategoryPercentOff`, `BuyXGetY`, `CartThreshold`, `CouponRule` with validation, `FlatTax`) in a `PricingPipeline` producing a labelled breakdown, `Order` with snapshotted lines and a state machine, a fake idempotent gateway, and `CheckoutService` with idempotent checkout and release on payment failure. The demo prints a full breakdown, rejects an expired coupon, and races 10 buyers for 3 units.', 'Java differences: `interface PricingRule`, `BigDecimal` or `long` cents, `ReentrantLock` per sku ordered by sku string.'],
      c: ['tip', 'Open “Build it”: pricing pipeline with BOGO, thresholds, coupons and tax; safe checkout and a race test.'],
      o: { note: { t: 'breakdown: subtotal, −electronics 10%, −BOGO, −$20 over $200, −coupon, +tax' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**Wishlists** and **saved-for-later**, **price-drop alerts** (observer), **flash sales** with limited quantities per user, **gift cards** as a payment method (strategy), **split shipments** (an order fulfilled by several warehouses), **returns and refunds** (partial, with restocking), **reservation expiry** (stock held for 15 minutes in a pending order), and **cart merging** when an anonymous user logs in.', 'At scale: carts in a key-value store, inventory per warehouse with reservations, orders in a transactional database, events to fulfilment via a queue (outbox pattern, m13).'],
      c: ['key', 'Wishlists, flash sales, gift cards, split shipments and returns extend the same pipeline and states.'],
      o: { note: { t: 'merge carts on login: sum quantities, cap by stock' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: shopping cart',
      table: [['Concern', 'Design'], ['Cart', 'sku → qty, no prices'], ['Pricing', 'Ordered rules: line → cart → coupon → tax, labelled adjustments'], ['Coupons', 'Validation chain, stacking rules'], ['Stock', 'All-or-nothing reserve, sorted locks / conditional UPDATEs'], ['Payment', 'Idempotency key; release stock on failure'], ['Order', 'Price snapshot + state machine'], ['Fulfilment', 'Observers / events']],
      c: ['key', 'Price with an explicit pipeline, reserve before paying, snapshot what you sold.'],
      o: { note: { t: 'Patterns reused from m19: Strategy, Decorator, Chain of Responsibility, State, Observer.' } } },
  ],
  code: { title: 'PYTHON 3.11 · SHOPPING CART: PRICING PIPELINE (DISCOUNTS, BOGO, COUPON, TAX), ALL-OR-NOTHING STOCK, IDEMPOTENT CHECKOUT', src: `from __future__ import annotations
import threading
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import date
from enum import Enum

@dataclass(frozen=True)
class Product:
    sku: str; name: str; category: str; price: int          # cents

@dataclass
class Cart:
    user: str; items: dict[str, int] = field(default_factory=dict); coupon: str | None = None
    def add(self, sku: str, qty: int = 1): self.items[sku] = self.items.get(sku, 0) + qty

@dataclass
class Ctx:                                                  # pricing context passed along the pipeline
    lines: list[tuple[Product, int]]; user: str; coupon: str | None; today: date
    adjustments: list[tuple[str, int]] = field(default_factory=list)
    def subtotal(self) -> int: return sum(p.price * q for p, q in self.lines)
    def running(self) -> int: return self.subtotal() + sum(a for _, a in self.adjustments)

class PricingRule(ABC):
    @abstractmethod
    def apply(self, ctx: Ctx) -> None: ...
class CategoryPercentOff(PricingRule):
    def __init__(self, category: str, pct: int): self.cat, self.pct = category, pct
    def apply(self, ctx):
        off = sum(p.price * q for p, q in ctx.lines if p.category == self.cat) * self.pct // 100
        if off: ctx.adjustments.append((f"{self.pct}% off {self.cat}", -off))
class BuyXGetY(PricingRule):
    def __init__(self, sku: str, x: int, y: int): self.sku, self.x, self.y = sku, x, y
    def apply(self, ctx):
        for p, q in ctx.lines:
            if p.sku == self.sku and (free := (q // (self.x + self.y)) * self.y):
                ctx.adjustments.append((f"buy {self.x} get {self.y} {p.name}", -free * p.price))
class CartThreshold(PricingRule):
    def __init__(self, over: int, off: int): self.over, self.off = over, off
    def apply(self, ctx):
        if ctx.running() >= self.over: ctx.adjustments.append((f"{self.off // 100} off over {self.over // 100}", -self.off))
@dataclass(frozen=True)
class Coupon:
    code: str; pct: int; expires: date; min_order: int
class CouponRule(PricingRule):
    def __init__(self, coupons: dict[str, Coupon]): self.coupons, self.used = coupons, set()
    def validate(self, ctx) -> Coupon:                      # chain of checks, first failure wins
        c = self.coupons.get(ctx.coupon or "")
        if c is None: raise ValueError("unknown coupon")
        if ctx.today > c.expires: raise ValueError("coupon expired")
        if ctx.running() < c.min_order: raise ValueError("order below coupon minimum")
        if (ctx.user, c.code) in self.used: raise ValueError("coupon already used")
        return c
    def apply(self, ctx):
        if ctx.coupon:
            c = self.validate(ctx); ctx.adjustments.append((f"coupon {c.code}", -(ctx.running() * c.pct // 100)))
class FlatTax(PricingRule):
    def __init__(self, pct: int): self.pct = pct
    def apply(self, ctx): ctx.adjustments.append((f"tax {self.pct}%", ctx.running() * self.pct // 100))

class Inventory:
    def __init__(self, stock: dict[str, int]):
        self.stock = dict(stock); self.locks = {s: threading.Lock() for s in stock}
    def reserve(self, items: dict[str, int]) -> bool:
        locks = [self.locks[s] for s in sorted(items)]          # sorted order: no deadlocks
        for l in locks: l.acquire()
        try:
            if any(self.stock[s] < q for s, q in items.items()): return False   # all-or-nothing
            for s, q in items.items(): self.stock[s] -= q
            return True
        finally:
            for l in reversed(locks): l.release()
    def release(self, items: dict[str, int]):
        for s, q in items.items():
            with self.locks[s]: self.stock[s] += q

class OrderStatus(Enum): CREATED = 1; PAID = 2; CANCELLED = 3

@dataclass
class Order:
    id: str; lines: tuple[tuple[str, int, int], ...]; adjustments: tuple; total: int; status: OrderStatus = OrderStatus.CREATED

class CheckoutService:
    def __init__(self, catalog: dict[str, Product], inventory: Inventory, rules: list[PricingRule], today: date):
        self.catalog, self.inv, self.rules, self.today = catalog, inventory, rules, today
        self.orders: dict[str, Order] = {}; self.lock = threading.Lock()
    def quote(self, cart: Cart) -> Ctx:
        ctx = Ctx([(self.catalog[s], q) for s, q in sorted(cart.items.items())], cart.user, cart.coupon, self.today)
        for r in self.rules: r.apply(ctx)
        return ctx
    def checkout(self, cart: Cart, key: str, pay_ok: bool = True) -> Order | None:
        with self.lock:
            if key in self.orders: return self.orders[key]       # idempotent retry
        ctx = self.quote(cart)
        if not self.inv.reserve(cart.items): return None        # out of stock
        o = Order(key, tuple((p.sku, q, p.price) for p, q in ctx.lines), tuple(ctx.adjustments), ctx.running())
        if pay_ok: o.status = OrderStatus.PAID; cart.items.clear()
        else: self.inv.release(dict((s, q) for s, q, _ in o.lines)); o.status = OrderStatus.CANCELLED
        with self.lock: self.orders[key] = o
        return o

def usd(c: int) -> str: return f"{'-' if c < 0 else ''}\${abs(c) / 100:.2f}"

if __name__ == "__main__":
    catalog = {p.sku: p for p in [Product("tv", "TV", "electronics", 25000), Product("sock", "Socks", "apparel", 500),
                                  Product("cable", "HDMI cable", "electronics", 1500)]}
    coupons = CouponRule({"SAVE5": Coupon("SAVE5", 5, date(2027, 12, 31), 10000), "OLD": Coupon("OLD", 10, date(2026, 1, 1), 0)})
    rules = [CategoryPercentOff("electronics", 10), BuyXGetY("sock", 2, 1), CartThreshold(20000, 2000), coupons, FlatTax(8)]
    shop = CheckoutService(catalog, Inventory({"tv": 3, "sock": 100, "cable": 50}), rules, date(2027, 6, 1))
    cart = Cart("ana"); cart.add("tv"); cart.add("sock", 3); cart.add("cable"); cart.coupon = "SAVE5"
    q = shop.quote(cart)
    print("subtotal", usd(q.subtotal()), *[f"| {l} {usd(a)}" for l, a in q.adjustments], "| total", usd(q.running()))
    cart.coupon = "OLD"
    try: shop.quote(cart)
    except ValueError as e: print("coupon rejected:", e)
    cart.coupon = None
    o1 = shop.checkout(cart, "ana-1"); print("order", o1.id, o1.status.name, usd(o1.total), "| retry same key ->", shop.checkout(cart, "ana-1") is o1)
    results = []
    def buyer(i):
        c = Cart(f"u{i}"); c.add("tv")
        results.append(shop.checkout(c, f"u{i}-1") is not None)
    ts = [threading.Thread(target=buyer, args=(i,)) for i in range(10)]
    for t in ts: t.start()
    for t in ts: t.join()
    print("10 buyers, 2 TVs left -> orders:", sum(results), "| stock now:", shop.inv.stock["tv"])` },
  quiz: [
    ['Why does the cart store sku and quantity but not prices?', ['Less memory', 'Prices are computed fresh at quote time and frozen into the order at checkout', 'Prices never change', 'Security only'], 1, 'Snapshot at checkout.'],
    ['Why reserve stock before charging payment?', ['Faster payments', 'So the shop never charges for items it can’t supply; release on payment failure', 'Banks require it', 'To apply coupons'], 1, 'Order of operations.'],
    ['How do you avoid deadlocks when reserving several skus at once?', ['Random order', 'Acquire per-sku locks in a consistent sorted order', 'One lock per user', 'No locks'], 1, 'Lock ordering.'],
  ],
},

'lld-file-system': {
  min: 26, ref: 'GoF Composite, Visitor, Iterator · Goetz, JCiP ch.13 (read-write locks) · UNIX file system concepts (inodes, permissions)',
  learn: ['Model directories and files as a composite tree with a shared Node interface', 'Resolve absolute and relative paths, and implement mkdir -p, ls, read/write, rm and mv', 'Check UNIX-style permissions on every operation', 'Search the tree with an iterator or visitor (by name pattern, size, type)', 'Allow many concurrent readers with a read-write lock and keep renames atomic'],
  met: ['Operation', 'Path work', 'Lock'],
  nodes: {
    fs: { k: 'class', x: 500, y: 90, w: 270, l: 'FileSystem', fs: ['- root: Directory', '- rw: ReadWriteLock'], ms: ['+ mkdir(path, parents)', '+ write / read(path)', '+ ls(path) / rm(path) / mv(a, b)', '+ find(path, predicate)'] },
    node: { k: 'class', x: 500, y: 300, w: 240, l: 'Node', sub: '«abstract»', fs: ['- name, owner, mode', '- parent: Directory', '- created, modified'], ms: ['+ size(): int', '+ path(): str'] },
    dir: { k: 'class', x: 220, y: 450, w: 240, l: 'Directory', sub: 'composite', fs: ['- children: dict[name, Node]'], ms: ['+ add / remove / get(name)', '+ size() = Σ children'] },
    file: { k: 'class', x: 780, y: 450, w: 220, l: 'File', sub: 'leaf', fs: ['- content: bytearray'], ms: ['+ write / append / read', '+ size()'] },
    perm: { k: 'class', x: 160, y: 110, w: 220, l: 'Permission', sub: '«value object»', fs: ['owner rwx · others rwx'], ms: ['+ allows(user, op)'] },
    tree: { k: 'chips', x: 850, y: 110, w: 260, l: 'TREE', c: ['/', 'home', 'ana', 'notes.md', 'src', 'app.py'] },
    note: { k: 'text', x: 500, y: 200, w: 340, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: an in-memory file system',
      p: ['Support a UNIX-like tree: **mkdir** (with `-p` to create parents), **create/write/append/read** files, **ls** (sorted entries; for a file, just the file), **rm** (files; directories only if empty unless recursive), **mv** (rename or move, refusing to move a directory into itself), **find** by name pattern or size, and **du** (total size of a subtree). Paths are absolute (`/home/ana/notes.md`) or relative to a working directory, with `.` and `..`. Each node has an **owner** and **permissions** (read, write, execute for owner and others).', 'Non-functional: many concurrent readers, safe concurrent writers, and operations proportional to path depth, not to the total number of files.'],
      c: ['key', 'mkdir -p, write/append/read, ls, rm (recursive), mv, find, du; paths with . and ..; owners and permissions.'],
      show: ['fs', 'note'], o: { note: { t: 'mkdir("/home/ana/src", parents=True) · write("/home/ana/notes.md", "hi")' } }, m: ['scope', 'tree ops', 'permissions'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['`Node` (abstract: name, parent, owner, permission bits, timestamps, `size()`, `path()`), `Directory` (children map name → Node), `File` (content bytes), `Permission` (value object), `User`, `Path` utilities (split, normalise `.`/`..`), and `FileSystem` (root, working directory per session, the read-write lock, and the public operations).', 'Children are a **dict** keyed by name, so lookup at each level is O(1) and a path resolves in O(depth); `ls` sorts the keys.'],
      c: ['tip', 'Node (abstract) → Directory (children dict) and File (bytes); FileSystem facade with path resolution and locking.'],
      add: ['node', 'dir', 'file', 'perm', 'tree'], f: [['dir', 'node', 'warn', 'extends'], ['file', 'node', 'warn', 'extends']], m: ['entities', 'dict children', 'O(depth) paths'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['Directory **has 0..∗** Nodes (composition: deleting a directory deletes its subtree) and every Node **has 0..1** parent (only the root has none). Directory and File **extend** Node. Each Node **has 1** Permission and **refers to** an owner. FileSystem **has 1** root Directory.', 'Parent pointers make `path()` and `..` cheap; keep them consistent in `mv` (remove from old parent, set new parent, add to new parent) as one atomic operation.'],
      c: ['key', 'Composite: Directory ◆ 0..∗ Nodes; parent pointers for path() and ..; mv updates both sides atomically.'],
      f: [['dir', 'node', 'good', '◆ has 0..∗ children'], ['file', 'node', 'warn', 'extends'], ['node', 'perm', 'acc2', 'has 1'], ['fs', 'dir', 'good', 'root']], m: ['composite', 'parent pointers', 'atomic mv'] },
    { tag: 'CLASS DIAGRAM', n: 'Paths', h: 'Class diagram: resolving paths',
      p: ['`resolve(path, cwd)`: start at the root for absolute paths or at `cwd` for relative ones; split on `/`; skip empty parts and `.`; for `..` move to the parent (the root’s parent is itself); otherwise look up the child, failing with “no such file or directory” if missing or “not a directory” if a file appears mid-path. Each traversed directory needs **execute** (search) permission.', '`mkdir -p` walks the same way but **creates** missing directories; `write` resolves the parent directory, then creates or replaces the file; `rm -r` detaches a subtree from its parent (the garbage collector frees it).'],
      c: ['tip', 'Walk components from root or cwd: skip “.”, climb on “..”, look up names, check execute permission at each step.'],
      table: [['Operation', 'Path work', 'Lock'], ['read, ls, find, du', 'Resolve', 'Read lock'], ['write, append', 'Resolve parent, create/replace', 'Write lock'], ['mkdir -p', 'Resolve, create missing', 'Write lock'], ['rm -r', 'Resolve, detach subtree', 'Write lock'], ['mv a b', 'Resolve both, re-link', 'Write lock (atomic)']], o: { tree: { hl: [0, 1, 2, 3] } } },
    { tag: 'SEQUENCE', n: 'mv', h: 'Sequence: moving a directory',
      p: ['`mv("/home/ana/src", "/home/bo/code")`: 1) acquire the **write** lock; 2) resolve the source node and the destination’s parent `/home/bo`; 3) check write permission on both parent directories; 4) refuse if the destination parent is the source or inside it (walk the destination’s parents and look for the source) or if the target name exists; 5) remove `src` from `ana`, rename it `code`, set its parent to `bo`, add it to `bo`’s children; 6) update modified times; 7) release.', 'Because the whole re-link happens under the write lock, no reader ever sees the directory in two places or in none.'],
      c: ['key', 'mv = resolve both → permission checks → no move into own subtree → re-link under the write lock.'],
      f: [['fs', 'dir', 'acc2', '2 resolve src + dst parent'], ['fs', 'perm', 'acc2', '3 check write'], ['fs', 'node', 'good', '5 re-link (atomic)']], m: ['mv', 'cycle check', 'atomic re-link'] },
    { tag: 'PATTERN', n: 'Patterns', h: 'Patterns: composite, iterator, visitor',
      p: ['**Composite**: `size()` on a File returns its length; on a Directory it sums its children, so `du` works on any node. **Iterator**: a generator `walk(node)` yields every node depth-first, so `find` is a filter over `walk` (`name matches *.py and size > 1 KB`). **Visitor**: operations like “size report”, “export as JSON” or “count by extension” can be visitors with `visit_file` / `visit_dir`, adding new operations without touching node classes (the node types rarely change).', '**Strategy** for search predicates, **Proxy** for permission checks around nodes, **Command** for undoable operations in a shell.'],
      c: ['tip', 'Composite for sizes, iterator (generator walk) for find, visitor for new tree-wide operations.'],
      o: { dir: { badge: 'Composite' }, note: { t: 'find("/", lambda n: n.name.endswith(".py")) = filter(pred, walk(root))' } } },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency: many readers, careful writers',
      p: ['Reads (ls, read, find, du) vastly outnumber writes. A **read-write lock** lets many readers in at once and gives writers exclusive access: correct and simple. Python has no built-in RW lock, so build one from a condition (readers count, writer flag, writer preference to avoid writer starvation); Java has `ReentrantReadWriteLock`.', 'Finer-grained alternatives: per-directory locks with **hand-over-hand** locking during traversal (lock child, then release parent), which allows writes in different subtrees in parallel but makes `mv` across subtrees need two locks in a fixed order (by path). Start with the global RW lock; refine only if contention appears.'],
      c: ['warn', 'Global read-write lock (writer-preferring) first; per-directory hand-over-hand locking only if needed.'],
      o: { fs: { badge: 'RW lock' }, note: { t: 'readers: shared · writers: exclusive · prefer writers to avoid starvation' } } },
    { tag: 'CODE', n: 'Code', h: 'Code',
      p: ['The code implements `Node`, `Directory`, `File`, permission bits with owner/other checks, a writer-preferring `RWLock`, path resolution with `.` and `..`, `mkdir -p`, write/append/read, sorted `ls`, `rm` (recursive flag), `mv` with the into-own-subtree check, a generator-based `walk`, `find` with predicates, and `du` via the composite. The demo builds a tree, lists and finds files, shows a permission denial, moves a directory, and runs readers and writers concurrently.', 'Java differences: `abstract class Node`, `TreeMap<String, Node>` for sorted children, `ReentrantReadWriteLock`.'],
      c: ['tip', 'Open “Build it”: composite tree, path resolution, permissions, find/du and a read-write lock.'],
      o: { note: { t: 'Java: TreeMap children → ls already sorted' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**Symbolic links** (a node holding a target path; resolution follows links with a loop limit), **hard links** (several names for one inode: separate the name entry from the inode object), **quotas** per user (track sizes on write), **file handles** with offsets for streaming reads/writes, **versioning/snapshots** (copy-on-write trees), **persistence** (serialise the tree; or a write-ahead log like the KV store), and **watchers** (observer for file-change notifications).', 'Separating directory entries (name → inode id) from inodes (metadata + content) is how real file systems support hard links and cheap renames.'],
      c: ['key', 'Symlinks, hard links (inodes), quotas, handles, snapshots and watchers extend the composite core.'],
      o: { note: { t: 'inode model: DirEntry(name → inode_id) · Inode(meta, blocks)' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: in-memory file system',
      table: [['Concern', 'Design'], ['Structure', 'Composite: Directory (dict children) and File'], ['Paths', 'Resolve from root or cwd; ., ..; O(depth)'], ['Permissions', 'Owner/other rwx checked per operation'], ['Search', 'Generator walk + predicates; visitors for reports'], ['Sizes', 'Composite size() = Σ children'], ['Concurrency', 'Writer-preferring read-write lock'], ['mv', 'Cycle check + atomic re-link']],
      c: ['key', 'A composite tree with path resolution, permission checks and a read-write lock.'],
      o: { note: { t: 'Patterns reused from m19: Composite, Iterator, Visitor, Proxy.' } } },
  ],
  code: { title: 'PYTHON 3.11 · IN-MEMORY FILE SYSTEM: COMPOSITE TREE, PATHS, PERMISSIONS, FIND/DU, READ-WRITE LOCK', src: `from __future__ import annotations
import fnmatch, threading
from abc import ABC, abstractmethod
from typing import Callable, Iterator

class FSError(Exception): ...

class RWLock:
    """Many readers or one writer; waiting writers block new readers (no writer starvation)."""
    def __init__(self): self.c = threading.Condition(); self.readers = 0; self.writer = False; self.waiting_w = 0
    def r_acquire(self):
        with self.c:
            while self.writer or self.waiting_w: self.c.wait()
            self.readers += 1
    def r_release(self):
        with self.c:
            self.readers -= 1
            if not self.readers: self.c.notify_all()
    def w_acquire(self):
        with self.c:
            self.waiting_w += 1
            while self.writer or self.readers: self.c.wait()
            self.waiting_w -= 1; self.writer = True
    def w_release(self):
        with self.c: self.writer = False; self.c.notify_all()

class Node(ABC):
    def __init__(self, name: str, owner: str, mode: int, parent: Directory | None):
        self.name, self.owner, self.mode, self.parent = name, owner, mode, parent
    def allows(self, user: str, op: str) -> bool:           # mode bits: owner rwx (6..8), others rwx (0..2)
        bit = {"r": 4, "w": 2, "x": 1}[op]
        return user == "root" or bool((self.mode >> (6 if user == self.owner else 0)) & bit)
    def path(self) -> str:
        parts, n = [], self
        while n.parent is not None: parts.append(n.name); n = n.parent
        return "/" + "/".join(reversed(parts))
    @abstractmethod
    def size(self) -> int: ...

class File(Node):
    def __init__(self, name, owner, mode=0o644, parent=None): super().__init__(name, owner, mode, parent); self.data = bytearray()
    def size(self): return len(self.data)

class Directory(Node):
    def __init__(self, name, owner, mode=0o755, parent=None): super().__init__(name, owner, mode, parent); self.children: dict[str, Node] = {}
    def size(self): return sum(c.size() for c in self.children.values())     # composite

def walk(n: Node) -> Iterator[Node]:                         # iterator over the composite
    yield n
    if isinstance(n, Directory):
        for name in sorted(n.children): yield from walk(n.children[name])

class FileSystem:
    def __init__(self): self.root = Directory("", "root", 0o755); self.lock = RWLock()
    def _resolve(self, path: str, user: str, create_dirs: bool = False) -> Node:
        node: Node = self.root
        for part in [p for p in path.split("/") if p not in ("", ".")]:
            if not isinstance(node, Directory): raise FSError(f"not a directory: {node.path()}")
            if not node.allows(user, "x"): raise FSError(f"permission denied: {node.path()}")
            if part == "..": node = node.parent or self.root; continue
            nxt = node.children.get(part)
            if nxt is None:
                if not create_dirs: raise FSError(f"no such file or directory: {path}")
                if not node.allows(user, "w"): raise FSError(f"permission denied: {node.path()}")
                nxt = node.children[part] = Directory(part, user, parent=node)
            node = nxt
        return node
    def _split(self, path: str) -> tuple[str, str]:
        head, _, name = path.rstrip("/").rpartition("/"); return head or "/", name
    def mkdir(self, path: str, user: str, parents: bool = False):
        self.lock.w_acquire()
        try:
            head, name = self._split(path); d = self._resolve(head, user, create_dirs=parents)
            if name in d.children: raise FSError(f"exists: {path}")
            if not d.allows(user, "w"): raise FSError(f"permission denied: {d.path()}")
            d.children[name] = Directory(name, user, parent=d)
        finally: self.lock.w_release()
    def write(self, path: str, user: str, text: str, append: bool = False):
        self.lock.w_acquire()
        try:
            head, name = self._split(path); d = self._resolve(head, user)
            f = d.children.get(name)
            if f is None:
                if not d.allows(user, "w"): raise FSError(f"permission denied: {d.path()}")
                f = d.children[name] = File(name, user, parent=d)
            if not isinstance(f, File) or not f.allows(user, "w"): raise FSError(f"cannot write {path}")
            if not append: f.data.clear()
            f.data += text.encode()
        finally: self.lock.w_release()
    def read(self, path: str, user: str) -> str:
        self.lock.r_acquire()
        try:
            f = self._resolve(path, user)
            if not isinstance(f, File) or not f.allows(user, "r"): raise FSError(f"cannot read {path}")
            return f.data.decode()
        finally: self.lock.r_release()
    def ls(self, path: str, user: str) -> list[str]:
        self.lock.r_acquire()
        try:
            n = self._resolve(path, user)
            return sorted(n.children) if isinstance(n, Directory) else [n.name]
        finally: self.lock.r_release()
    def rm(self, path: str, user: str, recursive: bool = False):
        self.lock.w_acquire()
        try:
            n = self._resolve(path, user)
            if n is self.root: raise FSError("cannot remove /")
            if isinstance(n, Directory) and n.children and not recursive: raise FSError(f"directory not empty: {path}")
            if not n.parent.allows(user, "w"): raise FSError(f"permission denied: {n.parent.path()}")
            del n.parent.children[n.name]
        finally: self.lock.w_release()
    def mv(self, src: str, dst: str, user: str):
        self.lock.w_acquire()
        try:
            n = self._resolve(src, user); head, name = self._split(dst); d = self._resolve(head, user)
            p: Node | None = d
            while p is not None:                                # refuse moving a directory into itself
                if p is n: raise FSError("cannot move a directory into itself")
                p = p.parent
            if name in d.children: raise FSError(f"exists: {dst}")
            if not (n.parent.allows(user, "w") and d.allows(user, "w")): raise FSError("permission denied")
            del n.parent.children[n.name]; n.name, n.parent = name, d; d.children[name] = n   # atomic re-link
        finally: self.lock.w_release()
    def find(self, path: str, user: str, pred: Callable[[Node], bool]) -> list[str]:
        self.lock.r_acquire()
        try: return [n.path() for n in walk(self._resolve(path, user)) if pred(n)]
        finally: self.lock.r_release()
    def du(self, path: str, user: str) -> int:
        self.lock.r_acquire()
        try: return self._resolve(path, user).size()
        finally: self.lock.r_release()

if __name__ == "__main__":
    fs = FileSystem()
    fs.mkdir("/home", "root"); fs.root.children["home"].mode = 0o777
    fs.mkdir("/home/ana/src/util", "ana", parents=True)
    fs.write("/home/ana/notes.md", "ana", "# notes\\n"); fs.write("/home/ana/notes.md", "ana", "more\\n", append=True)
    fs.write("/home/ana/src/app.py", "ana", "print('hi')\\n" * 50); fs.write("/home/ana/src/util/io.py", "ana", "pass\\n")
    print("ls /home/ana:", fs.ls("/home/ana", "ana"), "| read:", repr(fs.read("/home/ana/./src/../notes.md", "ana")))
    print("find *.py:", fs.find("/home", "ana", lambda n: fnmatch.fnmatch(n.name, "*.py")), "| du /home/ana:", fs.du("/home/ana", "ana"))
    fs.root.children["home"].children["ana"].mode = 0o700
    try: fs.read("/home/ana/notes.md", "bo")
    except FSError as e: print("bo:", e)
    try: fs.mv("/home/ana/src", "/home/ana/src/util/src", "ana")
    except FSError as e: print("mv:", e)
    fs.mv("/home/ana/src", "/home/ana/code", "ana"); print("after mv:", fs.ls("/home/ana", "ana"))
    errors = []
    def reader():
        for _ in range(200): fs.ls("/home/ana/code", "ana")
    def writer(i):
        for k in range(50): fs.write(f"/home/ana/code/w{i}-{k}.txt", "ana", "x")
    ts = [threading.Thread(target=reader) for _ in range(4)] + [threading.Thread(target=writer, args=(i,)) for i in range(2)]
    for t in ts: t.start()
    for t in ts: t.join()
    print("files in /home/ana/code after concurrent writes:", len(fs.ls("/home/ana/code", "ana")))` },
  quiz: [
    ['Which pattern lets du() work on both files and directories?', ['Singleton', 'Composite: a directory’s size is the sum of its children’s sizes', 'Adapter', 'Builder'], 1, 'Composite.'],
    ['Why store children in a dict keyed by name?', ['Sorting', 'O(1) lookup per path component, so resolution is O(depth)', 'Less memory', 'Permissions'], 1, 'Fast resolution.'],
    ['What must mv refuse?', ['Renaming files', 'Moving a directory into its own subtree', 'Moving files between directories', 'Moving empty directories'], 1, 'Cycles.'],
  ],
},

'lld-notification-lld': {
  min: 26, ref: 'GoF Observer, Strategy, Template Method, Chain of Responsibility · SDI1 ch.10 (notification system) · m20 producer–consumer and rate limiter',
  learn: ['Turn domain events into notifications with observers, templates and user preferences', 'Hide email, SMS and push providers behind a Channel interface with adapters', 'Apply a policy chain: preferences, quiet hours, priority, rate limits, dedup', 'Deliver asynchronously with a queue, worker pool, retries with backoff and channel fallbacks', 'Track delivery status and keep sends idempotent'],
  met: ['Stage', 'Decision', 'Pattern'],
  nodes: {
    ev: { k: 'user', x: 80, y: 110, n: 2, l: 'Domain events', sub: 'order shipped, OTP…' },
    svc: { k: 'class', x: 400, y: 100, w: 270, l: 'NotificationService', fs: ['- templates, prefs, policies', '- queue: BlockingQueue'], ms: ['+ notify(user, type, data, key)', '+ on_event(event)  (observer)'] },
    pol: { k: 'chips', x: 400, y: 260, w: 420, l: 'POLICY CHAIN', c: ['dedup', 'preferences', 'quiet hours', 'rate limit', 'channel order'] },
    tpl: { k: 'class', x: 830, y: 100, w: 230, l: 'TemplateRenderer', fs: ['- templates[type][channel][locale]'], ms: ['+ render(type, ch, locale, data)'] },
    wk: { k: 'class', x: 400, y: 410, w: 260, l: 'DeliveryWorker (×N)', fs: ['- retry: RetryPolicy'], ms: ['+ run(): take → send → retry / fallback'] },
    ch: { k: 'class', x: 830, y: 330, w: 220, l: 'Channel', sub: '«interface»', fs: [''], ms: ['+ send(user, message): result'] },
    chs: { k: 'chips', x: 830, y: 470, w: 280, l: 'CHANNEL ADAPTERS', c: ['Email (SES)', 'SMS (Twilio)', 'Push (FCM)', 'In-app'] },
    note: { k: 'text', x: 110, y: 470, w: 200, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: a notification service library',
      p: ['Product code raises events (order shipped, password reset, weekly digest); the service turns them into messages on **channels**: email, SMS, push, in-app. Messages come from **templates** with variables and **locales**. Users set **preferences** per category and channel (marketing off, orders on) and **quiet hours**; **critical** messages (OTP, security alerts) bypass quiet hours. Per-user **rate limits** prevent spam; **duplicates** (the same event processed twice) must not send twice; failed sends **retry** with backoff, then **fall back** to another channel; every attempt is **tracked**.', 'This is the LLD of one service (the HLD with queues across services is m15).'],
      c: ['key', 'Events → templated messages on channels, filtered by preferences/quiet hours/rate limits, deduped, retried, tracked.'],
      show: ['ev', 'svc', 'note'], o: { note: { t: 'notify(user=42, type="order_shipped", data={...}, key="evt-981")' } }, m: ['scope', 'channels', 'policies'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['`Notification` (id, user, type, category, priority, data, idempotency key), `Template` and `TemplateRenderer` (type × channel × locale → text with placeholders), `UserPreferences` (enabled channels per category, quiet hours, locale, timezone), `Channel` interface with adapters (`EmailChannel`, `SmsChannel`, `PushChannel`, `InAppChannel`), `Policy` objects (dedup, preference filter, quiet hours, rate limit), `RetryPolicy` (backoff schedule, max attempts, fallback order), `DeliveryRecord` (attempts, status), a `BlockingQueue` and a pool of `DeliveryWorker`s, and `NotificationService` as the facade.', 'Priority is an enum: CRITICAL, HIGH, NORMAL, LOW (digests).'],
      c: ['tip', 'Notification, templates, preferences, Channel adapters, policy objects, retry policy, queue + workers, delivery records.'],
      add: ['pol', 'tpl', 'wk', 'ch', 'chs'], f: [['chs', 'ch', 'warn', 'implement']], m: ['entities', 'adapters', 'policies'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['NotificationService **observes** domain events (or is called directly), **uses** the TemplateRenderer and PreferenceStore, runs each notification through a **chain of policies**, and **enqueues** deliveries. DeliveryWorkers **take** from the queue and **use** Channels (via the interface) and the RetryPolicy, writing DeliveryRecords. Each Channel adapter **wraps** a provider SDK.', 'The queue decouples the caller (an order service shouldn’t wait for an SMS provider) and smooths bursts: producer–consumer from m20 again.'],
      c: ['key', 'Service → policy chain → queue → workers → channel adapters; records for every attempt.'],
      f: [['ev', 'svc', 'acc2', 'events'], ['svc', 'pol', 'acc2', 'filter'], ['svc', 'tpl', 'dim', 'render'], ['svc', 'wk', 'good', 'enqueue'], ['wk', 'ch', 'acc2', 'send'], ['chs', 'ch', 'warn', 'implement']], m: ['decoupling', 'queue', 'adapters'] },
    { tag: 'CLASS DIAGRAM', n: 'Policies', h: 'Class diagram: the policy chain',
      p: ['Each policy implements `check(notification, ctx) -> Decision` (allow, drop with reason, or delay until a time) and runs in order, a **chain of responsibility**: 1) **Dedup**: if the idempotency key was seen, drop; 2) **Preferences**: drop channels the user disabled for this category (critical security messages may override); 3) **Quiet hours**: delay NORMAL/LOW messages until the window ends in the user’s timezone; CRITICAL passes; 4) **Rate limit**: e.g. at most 5 non-critical notifications per user per hour (token bucket from m20); 5) **Channel order**: decide primary and fallback channels by priority.', 'Policies are small, testable classes, and new rules (do-not-disturb during a trip, digest batching) slot into the chain.'],
      c: ['tip', 'Dedup → preferences → quiet hours (delay) → rate limit → channel order; each a small policy in a chain.'],
      table: [['Stage', 'Decision', 'Pattern'], ['Dedup', 'Drop repeated idempotency keys', 'Chain link'], ['Preferences', 'Remove disabled channels', 'Chain link'], ['Quiet hours', 'Delay non-critical', 'Chain link'], ['Rate limit', 'Drop or delay over quota', 'Chain + token bucket'], ['Delivery', 'Primary + fallbacks, retries', 'Strategy (RetryPolicy)']], o: { pol: { hl: [0, 1, 2, 3, 4] } } },
    { tag: 'SEQUENCE', n: 'Sequence', h: 'Sequence: from event to delivered message',
      p: ['1) Order service publishes `OrderShipped(user 42)`; 2) the service (an observer) builds a Notification with key `evt-981`; 3) the policy chain allows it: push first, email as fallback; 4) the renderer produces the push text in the user’s locale; 5) the delivery is **enqueued** and `notify` returns immediately. 6) A worker takes it and calls `PushChannel.send`; 7) the provider times out → the RetryPolicy schedules attempt 2 after 1 s, attempt 3 after 2 s; 8) all fail → **fallback** to email, which succeeds; 9) the DeliveryRecord shows push FAILED ×3, email SENT.', 'Workers pass the idempotency key to providers that support it so a retry after an ambiguous timeout doesn’t produce two SMS.'],
      c: ['key', 'Event → policies → render → enqueue → worker sends → retry with backoff → fallback channel → record.'],
      f: [['ev', 'svc', 'acc2', '1–2 event → notification'], ['svc', 'pol', 'acc2', '3 policies'], ['svc', 'tpl', 'acc2', '4 render'], ['svc', 'wk', 'good', '5 enqueue'], ['wk', 'ch', 'warn', '6–8 send, retry, fallback']], m: ['sequence', 'async', 'fallback'] },
    { tag: 'PATTERN', n: 'Patterns', h: 'Patterns',
      p: ['**Observer**: domain events trigger notifications without the order service knowing channels. **Adapter**: each Channel wraps a vendor SDK behind one interface. **Strategy**: retry/backoff policies, channel selection, template engines. **Chain of responsibility**: the policy pipeline. **Template Method**: a base Channel can fix the send skeleton (validate → format → call provider → map result) with provider-specific steps. **Producer–consumer**: queue + worker pool. **Factory**: channels created from configuration.', 'Keep each concern swappable: changing the SMS provider is a new adapter; adding WhatsApp is a new channel plus templates.'],
      c: ['tip', 'Observer in, chain of policies, adapters out, strategies for retries/selection, producer–consumer in between.'],
      o: { ch: { badge: 'Adapter + Template Method' }, pol: { badge: 'Chain' }, svc: { badge: 'Observer' } } },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency: workers, dedup and per-user limits',
      p: ['A pool of workers drains a **bounded queue** (backpressure when providers are slow). Shared state needs care: the **dedup** set (check-and-add atomically, with an expiry window), **rate-limit buckets** per user (striped locks, m20), and **delivery records** (one writer per notification). Retries must not block a worker for seconds: schedule them on a **delay queue** (the scheduler from m20) instead of sleeping in the worker.', 'Ordering: messages to one user may arrive out of order across channels; when order matters (OTP replaced by a new OTP), include sequence numbers or route a user’s messages to one worker (partition by user id).'],
      c: ['warn', 'Bounded queue, atomic dedup with TTL, striped rate-limit buckets, retries via a delay queue, partition by user if order matters.'],
      o: { wk: { badge: 'retries via delay queue' }, note: { t: 'never time.sleep() in a worker for backoff' } } },
    { tag: 'CODE', n: 'Code', h: 'Code',
      p: ['The code implements `Priority`, `Notification`, a `TemplateRenderer` with locales, `UserPreferences`, policy classes (`Dedup`, `Preferences`, `QuietHours`, `RateLimit`), `Channel` adapters with simulated failures, a `RetryPolicy` with exponential backoff and fallbacks driven by a delay heap, and a `NotificationService` with a bounded queue and worker threads. The demo shows a localised message, a duplicate dropped, marketing blocked by preferences, a quiet-hours delay vs a critical OTP, a rate limit kicking in, and a push failure falling back to email.', 'Java differences: `interface Channel`, `ExecutorService` workers, `ScheduledExecutorService` for retries, `ConcurrentHashMap.newKeySet()` for dedup.'],
      c: ['tip', 'Open “Build it”: policy chain, templates, channel adapters, worker pool, backoff retries and fallbacks.'],
      o: { note: { t: 'Java: scheduler.schedule(retry, backoff, MILLISECONDS)' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**Digest batching** (collect LOW messages and send one summary daily: an aggregator policy), **A/B-tested templates**, **delivery receipts and analytics** (opens, clicks via provider webhooks), **unsubscribe links** and compliance (CAN-SPAM, GDPR consent), **multi-tenant** templates and limits, **provider failover** (two SMS vendors behind one channel with a circuit breaker), and **persistence** (outbox table so events aren’t lost if the service crashes before enqueueing).', 'At scale it becomes the HLD in m15: Kafka topics per priority, worker fleets per channel, and a preferences service.'],
      c: ['key', 'Digests, A/B templates, receipts, compliance, provider failover and an outbox build on the same pipeline.'],
      o: { note: { t: 'outbox: write notification row in the same DB tx as the order update' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: notification service (LLD)',
      table: [['Concern', 'Design'], ['Trigger', 'Observer on domain events'], ['Content', 'Templates per type × channel × locale'], ['Filtering', 'Policy chain: dedup, preferences, quiet hours, rate limit'], ['Delivery', 'Bounded queue + worker pool'], ['Failures', 'Backoff via delay queue, fallback channels'], ['Providers', 'Channel adapters'], ['Tracking', 'Delivery records; idempotency keys']],
      c: ['key', 'Observe events, filter with a policy chain, deliver asynchronously through adapters with retries and fallbacks.'],
      o: { note: { t: 'Patterns reused from m19–m20: Observer, Chain, Adapter, Strategy, producer–consumer, rate limiter.' } } },
  ],
  code: { title: 'PYTHON 3.11 · NOTIFICATION SERVICE: POLICY CHAIN, TEMPLATES, CHANNEL ADAPTERS, WORKERS, BACKOFF + FALLBACK', src: `from __future__ import annotations
import heapq, itertools, queue, threading, time
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from enum import IntEnum

class Priority(IntEnum): LOW = 0; NORMAL = 1; HIGH = 2; CRITICAL = 3

@dataclass(frozen=True)
class Notification:
    key: str; user: str; type: str; category: str; priority: Priority; data: dict

@dataclass
class Prefs:
    locale: str = "en"; disabled: set[tuple[str, str]] = field(default_factory=set)   # (category, channel)
    quiet: tuple[int, int] | None = None                                              # (start_hour, end_hour)

TEMPLATES = {("order_shipped", "en"): "Your order {order} is on its way!", ("order_shipped", "fr"): "Votre commande {order} est en route !",
             ("otp", "en"): "Your code is {code}", ("promo", "en"): "{pct}% off today only"}

class Policy(ABC):
    @abstractmethod
    def check(self, n: Notification, prefs: Prefs, channels: list[str], hour: int) -> tuple[str, list[str]]: ...
class Dedup(Policy):
    def __init__(self): self.seen, self.lock = set(), threading.Lock()
    def check(self, n, prefs, channels, hour):
        with self.lock:                                       # atomic check-and-add
            if n.key in self.seen: return "drop: duplicate", []
            self.seen.add(n.key); return "ok", channels
class Preferences(Policy):
    def check(self, n, prefs, channels, hour):
        keep = [c for c in channels if (n.category, c) not in prefs.disabled or n.priority is Priority.CRITICAL]
        return ("ok", keep) if keep else ("drop: user opted out", [])
class QuietHours(Policy):
    def check(self, n, prefs, channels, hour):
        if prefs.quiet and n.priority < Priority.CRITICAL and (prefs.quiet[0] <= hour or hour < prefs.quiet[1]):
            return f"delay: quiet hours until {prefs.quiet[1]}:00", []
        return "ok", channels
class RateLimit(Policy):
    def __init__(self, per_hour: int): self.per_hour, self.count, self.lock = per_hour, {}, threading.Lock()
    def check(self, n, prefs, channels, hour):
        if n.priority is Priority.CRITICAL: return "ok", channels
        with self.lock:
            k = (n.user, hour); self.count[k] = self.count.get(k, 0) + 1
            return ("ok", channels) if self.count[k] <= self.per_hour else ("drop: rate limited", [])

class Channel(ABC):
    def __init__(self, fail_times: int = 0): self.fail_times, self.sent = fail_times, []
    def send(self, user: str, text: str) -> bool:              # template method: validate -> call provider
        if not text: return False
        return self._provider(user, text)
    def _provider(self, user, text) -> bool:
        if self.fail_times: self.fail_times -= 1; return False
        self.sent.append((user, text)); return True
class Push(Channel): ...
class Email(Channel): ...
class Sms(Channel): ...

class NotificationService:
    ORDER = {Priority.CRITICAL: ["sms", "push"], Priority.HIGH: ["push", "email"], Priority.NORMAL: ["push", "email"], Priority.LOW: ["email"]}
    def __init__(self, channels: dict[str, Channel], workers: int = 3, backoff=(0.01, 0.02)):
        self.channels, self.prefs = channels, {}
        self.policies: list[Policy] = [Dedup(), Preferences(), QuietHours(), RateLimit(per_hour=3)]
        self.q: queue.Queue = queue.Queue(1000); self.backoff = backoff
        self.delayed: list = []; self.dlock = threading.Lock(); self.seq = itertools.count(); self.log: list[str] = []
        for _ in range(workers): threading.Thread(target=self._work, daemon=True).start()
        threading.Thread(target=self._timer, daemon=True).start()
    def notify(self, n: Notification, hour: int) -> str:
        p = self.prefs.setdefault(n.user, Prefs()); chans = self.ORDER[n.priority]
        for pol in self.policies:                              # chain of responsibility
            verdict, chans = pol.check(n, p, chans, hour)
            if verdict != "ok": return verdict
        text = TEMPLATES.get((n.type, p.locale), TEMPLATES[(n.type, "en")]).format(**n.data)
        self.q.put((n, text, chans, 0)); return f"queued via {chans}"
    def _work(self):
        while True:
            n, text, chans, attempt = self.q.get()
            ch = chans[0]
            if self.channels[ch].send(n.user, text): self.log.append(f"{n.key}: {ch} SENT (attempt {attempt + 1})"); continue
            self.log.append(f"{n.key}: {ch} FAILED (attempt {attempt + 1})")
            if attempt < len(self.backoff):                    # retry later via the delay heap, never sleep here
                with self.dlock: heapq.heappush(self.delayed, (time.monotonic() + self.backoff[attempt], next(self.seq), (n, text, chans, attempt + 1)))
            elif len(chans) > 1: self.q.put((n, text, chans[1:], 0))   # fall back to the next channel
            else: self.log.append(f"{n.key}: GAVE UP")
    def _timer(self):
        while True:
            with self.dlock:
                due = [heapq.heappop(self.delayed)[2] for _ in range(len(self.delayed)) if self.delayed and self.delayed[0][0] <= time.monotonic()]
            for item in due: self.q.put(item)
            time.sleep(0.005)

if __name__ == "__main__":
    push, email, sms = Push(fail_times=100), Email(), Sms()     # push provider is down
    svc = NotificationService({"push": push, "email": email, "sms": sms})
    svc.prefs["ana"] = Prefs(locale="fr", disabled={("marketing", "email"), ("marketing", "push")}, quiet=(22, 7))
    N = lambda k, t, cat, pr, **d: Notification(k, "ana", t, cat, pr, d)
    print(svc.notify(N("e1", "order_shipped", "orders", Priority.HIGH, order="#981"), hour=14))
    print(svc.notify(N("e1", "order_shipped", "orders", Priority.HIGH, order="#981"), hour=14))
    print(svc.notify(N("p1", "promo", "marketing", Priority.LOW, pct=20), hour=14))
    print(svc.notify(N("e2", "order_shipped", "orders", Priority.NORMAL, order="#982"), hour=23))
    print(svc.notify(N("o1", "otp", "security", Priority.CRITICAL, code="4821"), hour=23))
    for i in range(4): print(svc.notify(N(f"r{i}", "order_shipped", "orders", Priority.NORMAL, order=f"#9{i}"), hour=15))
    time.sleep(0.4)
    print("\\n".join(svc.log))
    print("email got", len(email.sent), "messages, e.g.", email.sent[:1], "| sms got:", sms.sent)` },
  quiz: [
    ['Why enqueue deliveries instead of sending inside notify()?', ['To lose messages', 'Callers return immediately and bursts are smoothed while slow providers are handled by workers', 'Templates require it', 'To skip policies'], 1, 'Decoupling.'],
    ['Preferences, quiet hours, rate limits and dedup applied in sequence form a…', ['Singleton', 'Chain of responsibility', 'Flyweight', 'Visitor'], 1, 'Policy chain.'],
    ['How should a worker wait before retrying a failed send?', ['time.sleep in the worker', 'Schedule the retry on a delay queue and move on to other work', 'Retry immediately forever', 'Drop it'], 1, 'Delay queue.'],
  ],
},

};
