// Module 21 · LLD Classics I. Original walkthroughs; books cited as further reading.
export default {
'lld-parking-lot': {
  min: 26, ref: 'GoF Strategy, Observer, Factory · Goetz, JCiP ch.2 (atomicity of check-then-act) · common machine-coding round',
  learn: ['Scope a multi-floor parking lot with spot and vehicle types, tickets and pricing', 'Model floors, spots, vehicles, tickets and gates with clear ownership', 'Use strategies for spot allocation and pricing, and observers for display boards', 'Prevent two entry gates from assigning the same spot', 'Write runnable code and extend it with reservations, EV charging and dynamic pricing'],
  met: ['Concern', 'Design', 'Pattern'],
  nodes: {
    lot: { k: 'class', x: 500, y: 90, w: 260, l: 'ParkingLot', fs: ['- floors: list[Floor]', '- allocator: AllocationStrategy', '- pricing: PricingStrategy', '- active: dict[id, Ticket]'], ms: ['+ park(vehicle): Ticket', '+ leave(ticket_id): Receipt'] },
    floor: { k: 'class', x: 150, y: 300, w: 230, l: 'Floor', fs: ['- number: int', '- free: dict[SpotType, set[Spot]]', '- lock: Lock'], ms: ['+ take(types): Spot | None', '+ release(spot)'] },
    spot: { k: 'class', x: 150, y: 470, w: 200, l: 'Spot', fs: ['- id, type: SpotType', '- vehicle: Vehicle | None'], ms: [''] },
    veh: { k: 'class', x: 430, y: 330, w: 190, l: 'Vehicle', fs: ['- plate: str', '- type: VehicleType'], ms: ['+ fits() → SpotTypes'] },
    tick: { k: 'class', x: 430, y: 470, w: 200, l: 'Ticket', fs: ['- id, plate, spot', '- entered_at: datetime'], ms: [''] },
    alloc: { k: 'class', x: 860, y: 90, w: 220, l: 'AllocationStrategy', sub: '«interface»', fs: [''], ms: ['+ find(lot, vehicle): Spot'] },
    price: { k: 'class', x: 790, y: 300, w: 220, l: 'PricingStrategy', sub: '«interface»', fs: [''], ms: ['+ fee(ticket, now): Money'] },
    disp: { k: 'class', x: 790, y: 460, w: 210, l: 'DisplayBoard', sub: 'observer', fs: ['- counts per floor/type'], ms: ['+ on_change(floor, type, n)'] },
    note: { k: 'text', x: 500, y: 215, w: 330, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: what kind of parking lot?',
      p: ['Clarify before modelling. A **multi-floor** lot; **spot types**: motorcycle, compact, large, EV; **vehicle types**: motorcycle (fits any spot), car (compact, large or EV if electric), truck (large only). **Entry gates** issue a ticket and assign a spot; **exit gates** compute the fee and take payment. **Pricing**: first hour flat, then hourly, by vehicle type. **Display boards** at each entrance show free spots per floor and type. Several gates operate **concurrently**.', 'Out of scope (mention as extensions): reservations, monthly passes, license-plate cameras, multiple lots.'],
      c: ['key', 'Floors × spot types; vehicles fit certain types; tickets at entry, fees at exit; displays; concurrent gates.'],
      show: ['lot', 'note'], o: { note: { t: 'park(vehicle) → Ticket · leave(ticket_id) → Receipt(fee)' } }, m: ['scope', 'spot types', 'concurrent gates'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['Nouns → classes: `ParkingLot` (the facade for park/leave), `Floor`, `Spot`, `Vehicle`, `Ticket`, `Receipt`, `EntryGate`/`ExitGate` (thin callers of the lot), `DisplayBoard`. Enums: `SpotType`, `VehicleType`. Behaviour that varies → interfaces: `AllocationStrategy` (nearest floor first, spread load, EV first) and `PricingStrategy` (hourly, flat weekend, dynamic).', 'Keep `Vehicle` small: plate and type, plus `fits()` listing acceptable spot types in preference order. Avoid a `Car`, `Truck`, `Motorcycle` subclass tree unless behaviour truly differs: an enum is enough here.'],
      c: ['tip', 'Enums for types, small entities, interfaces only for what varies (allocation, pricing).'],
      add: ['floor', 'spot', 'veh', 'tick', 'alloc', 'price', 'disp'], m: ['entities', 'enums', 'strategies'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['ParkingLot **has 1..∗** Floors (composition); a Floor **has 1..∗** Spots (composition) and keeps free spots indexed by type. A Spot **has 0..1** Vehicle. A Ticket **refers to** one Vehicle and one Spot. ParkingLot **uses** one AllocationStrategy and one PricingStrategy (injected) and **notifies** DisplayBoards (observers) when counts change.', 'Multiplicities to say aloud: Lot 1 — 1..∗ Floor; Floor 1 — 1..∗ Spot; Spot 1 — 0..1 Vehicle; Ticket ∗ — 1 Spot.'],
      c: ['key', 'Lot ◆ Floors ◆ Spots; Spot 0..1 Vehicle; Ticket → Spot; strategies injected; displays observe.'],
      f: [['lot', 'floor', 'good', '◆ has 1..∗'], ['floor', 'spot', 'good', '◆ has 1..∗'], ['tick', 'spot', 'acc2', 'refers to 1'], ['lot', 'alloc', 'dim', 'uses'], ['lot', 'price', 'dim', 'uses'], ['lot', 'disp', 'acc2', 'notifies 0..∗']], m: ['composition', 'multiplicity', 'injected'] },
    { tag: 'CLASS DIAGRAM', n: 'Class diagram', h: 'Class diagram',
      p: ['Each Floor keeps `free: dict[SpotType, set[Spot]]` so finding a spot of a type is O(1) instead of scanning every spot. `Vehicle.fits()` returns spot types in preference order (a car prefers compact, then large) so big spots aren’t wasted. `ParkingLot.park` asks the allocator for a spot, creates a Ticket, stores it in `active`, and publishes the new free count; `leave` looks up the ticket, asks pricing for the fee, frees the spot and publishes again.', 'Gates hold no logic beyond calling the lot: in an interview, that keeps the design centred on one facade.'],
      c: ['tip', 'Free-spot sets per floor and type for O(1) allocation; preference order avoids wasting large spots.'],
      table: [['Vehicle', 'Fits (preference order)'], ['Motorcycle', 'motorcycle → compact → large'], ['Car', 'compact → large'], ['Electric car', 'EV → compact → large'], ['Truck', 'large']], o: { floor: { badge: 'O(1) free sets' } } },
    { tag: 'SEQUENCE', n: 'Sequence', h: 'Sequence: entry and exit',
      p: ['**Entry**: 1) gate calls `lot.park(vehicle)`; 2) lot asks `allocator.find(vehicle)`; 3) allocator tries floors in order, calling `floor.take(vehicle.fits())`, which atomically removes a spot from a free set; 4) lot creates `Ticket(id, plate, spot, now)`; 5) notifies displays; 6) returns the ticket. **Exit**: 1) `lot.leave(ticket_id)`; 2) pop the ticket; 3) `pricing.fee(ticket, now)`; 4) payment; 5) `floor.release(spot)`; 6) notify displays; 7) return a receipt.', 'If no spot fits, `park` raises `LotFull` and the display shows FULL for that type.'],
      c: ['key', 'Entry: find → take (atomic) → ticket → notify. Exit: fee → pay → release → notify.'],
      f: [['lot', 'alloc', 'acc2', '2 find'], ['alloc', 'floor', 'acc2', '3 take(fits)'], ['lot', 'tick', 'good', '4 create'], ['lot', 'disp', 'good', '5 notify'], ['lot', 'price', 'acc2', 'exit: fee']], m: ['sequence', 'atomic take', 'notify'] },
    { tag: 'PATTERN', n: 'Patterns', h: 'Patterns',
      p: ['**Strategy** for allocation (`NearestFirst`, `SpreadAcrossFloors`, `EVPreferred`) and pricing (`HourlyPricing`, `FlatWeekend`, surge). **Observer** for display boards and analytics: the lot publishes “floor 2 compact free = 14”. **Facade**: `ParkingLot` hides floors and spots from gates. **Factory** (optional) to build a lot from a layout config.', 'Avoid making ParkingLot a global Singleton; create one in `main` and inject it into gates, which keeps tests independent.'],
      c: ['tip', 'Strategy (allocation, pricing), Observer (displays), Facade (lot), Factory (layout) — no singleton needed.'],
      o: { alloc: { badge: 'Strategy' }, price: { badge: 'Strategy' }, disp: { badge: 'Observer' }, lot: { badge: 'Facade' } } },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency: two gates, one last spot',
      p: ['Two entry gates call `park` at the same moment and both see one free compact spot: a classic **check-then-act** race that double-assigns the spot. Make taking a spot **atomic**: each Floor has a lock; `take(types)` finds and removes a spot from the free set inside that lock, so only one gate gets it, and the other moves on to the next type or floor.', 'Per-floor locks let gates working on different floors proceed in parallel. The `active` ticket map and the id counter need a lock (or `itertools.count`). Notify displays **after** releasing locks. In Java: `ConcurrentHashMap`, `ConcurrentLinkedQueue` of free spots per type, or `synchronized` floor methods.'],
      c: ['warn', 'Find-and-remove a spot under the floor’s lock; notify observers outside locks.'],
      o: { floor: { badge: 'lock: find + remove atomically' }, note: { t: 'Gate A and Gate B race for the last compact → exactly one wins' } } },
    { tag: 'CODE', n: 'Code', h: 'Code',
      p: ['The code implements enums, `Spot`, `Vehicle.fits()`, `Floor` with per-type free sets and a lock, `NearestFirst` allocation, `HourlyPricing` (first hour flat, then per started hour, by vehicle type), `ParkingLot` with tickets, receipts and observer callbacks, and a demo: park mixed vehicles, display counts, compute fees with a fixed clock, and race 50 threads for 20 spots to show no spot is assigned twice.', 'Java differences: `enum SpotType`, `interface PricingStrategy`, `BigDecimal` money, `ReentrantLock` per floor.'],
      c: ['tip', 'Open “Build it”: complete runnable parking lot with strategies, observers and a concurrent entry test.'],
      o: { note: { t: '50 threads, 20 spots → 20 tickets, 30 LotFull, 0 duplicates' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**Reservations** (hold a spot for a time window: a reserved set per floor plus expiry), **EV charging** (a `ChargingSession` attached to EV spots, billed per kWh by a separate strategy), **dynamic pricing** (a strategy reading occupancy), **monthly passes** (pricing decorator that zeroes the fee), **license-plate recognition** (an entry adapter), and **multiple lots** (a city service choosing a lot by distance and availability: now it’s an HLD problem).', 'Persistence: tickets and occupancy in a database, with the in-memory model as a cache.'],
      c: ['key', 'Each extension is a new strategy, decorator, adapter or observer: the core doesn’t change.'],
      o: { note: { t: 'MonthlyPassPricing(HourlyPricing()) → decorator' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: parking lot',
      table: [['Concern', 'Design', 'Pattern'], ['Structure', 'Lot ◆ Floors ◆ Spots', 'Composition'], ['Fit rules', 'VehicleType → preferred spot types', 'Enum table'], ['Allocation', 'Pluggable finder', 'Strategy'], ['Pricing', 'Pluggable fee calculator', 'Strategy (+ decorators)'], ['Displays', 'Publish free counts', 'Observer'], ['Concurrency', 'Per-floor lock, atomic take', 'Monitor'], ['Entry point', 'park / leave', 'Facade']],
      c: ['key', 'Clean entities, strategies for what varies, atomic spot taking for concurrent gates.'],
      o: { note: { t: 'Patterns reused from m19: Strategy, Observer, Facade.' } } },
  ],
  code: { title: 'PYTHON 3.11 · PARKING LOT: FLOORS, FIT RULES, ALLOCATION + PRICING STRATEGIES, DISPLAY OBSERVERS, ATOMIC SPOT TAKING', src: `from __future__ import annotations
import itertools, math, threading
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from decimal import Decimal
from enum import Enum
from typing import Callable

class SpotType(Enum): MOTORCYCLE = 1; COMPACT = 2; LARGE = 3; EV = 4
class VehicleType(Enum): MOTORCYCLE = 1; CAR = 2; ELECTRIC_CAR = 3; TRUCK = 4

FITS = {VehicleType.MOTORCYCLE: [SpotType.MOTORCYCLE, SpotType.COMPACT, SpotType.LARGE],
        VehicleType.CAR: [SpotType.COMPACT, SpotType.LARGE],
        VehicleType.ELECTRIC_CAR: [SpotType.EV, SpotType.COMPACT, SpotType.LARGE],
        VehicleType.TRUCK: [SpotType.LARGE]}

class LotFull(Exception): ...

@dataclass(frozen=True)
class Vehicle:
    plate: str; type: VehicleType
    def fits(self) -> list[SpotType]: return FITS[self.type]

@dataclass(eq=False)
class Spot:
    id: str; type: SpotType; floor: int

@dataclass(frozen=True)
class Ticket:
    id: int; plate: str; vtype: VehicleType; spot: Spot; entered_at: datetime

class Floor:
    def __init__(self, number: int, layout: dict[SpotType, int]):
        self.number, self.lock = number, threading.Lock()
        self.free: dict[SpotType, set[Spot]] = {t: {Spot(f"F{number}-{t.name[0]}{i}", t, number) for i in range(n)} for t, n in layout.items()}
    def take(self, types: list[SpotType]) -> Spot | None:
        with self.lock:                                   # find + remove atomically
            for t in types:
                if self.free.get(t): return self.free[t].pop()
            return None
    def release(self, spot: Spot):
        with self.lock: self.free[spot.type].add(spot)
    def counts(self) -> dict[str, int]:
        with self.lock: return {t.name: len(s) for t, s in self.free.items()}

class AllocationStrategy(ABC):
    @abstractmethod
    def find(self, floors: list[Floor], v: Vehicle) -> Spot | None: ...
class NearestFirst(AllocationStrategy):
    def find(self, floors, v):
        for f in floors:
            if (s := f.take(v.fits())) is not None: return s
        return None

class PricingStrategy(ABC):
    @abstractmethod
    def fee(self, t: Ticket, now: datetime) -> Decimal: ...
class HourlyPricing(PricingStrategy):
    FIRST = {VehicleType.MOTORCYCLE: Decimal("1"), VehicleType.CAR: Decimal("3"), VehicleType.ELECTRIC_CAR: Decimal("3"), VehicleType.TRUCK: Decimal("6")}
    HOURLY = {VehicleType.MOTORCYCLE: Decimal("0.5"), VehicleType.CAR: Decimal("2"), VehicleType.ELECTRIC_CAR: Decimal("2"), VehicleType.TRUCK: Decimal("4")}
    def fee(self, t, now):
        hours = max(1, math.ceil((now - t.entered_at).total_seconds() / 3600))   # every started hour counts
        return self.FIRST[t.vtype] + self.HOURLY[t.vtype] * (hours - 1)

@dataclass(frozen=True)
class Receipt:
    ticket_id: int; plate: str; spot: str; fee: Decimal

class ParkingLot:                                         # facade used by entry/exit gates
    def __init__(self, floors: list[Floor], allocator: AllocationStrategy, pricing: PricingStrategy,
                 clock: Callable[[], datetime] = datetime.now):
        self.floors, self.allocator, self.pricing, self.clock = floors, allocator, pricing, clock
        self.active: dict[int, Ticket] = {}; self.ids = itertools.count(1); self.lock = threading.Lock()
        self.observers: list[Callable[[int, dict], None]] = []
    def _notify(self, floor: Floor):
        for obs in self.observers: obs(floor.number, floor.counts())      # outside any lock
    def park(self, v: Vehicle) -> Ticket:
        spot = self.allocator.find(self.floors, v)
        if spot is None: raise LotFull(f"no spot for {v.type.name}")
        with self.lock:
            t = Ticket(next(self.ids), v.plate, v.type, spot, self.clock()); self.active[t.id] = t
        self._notify(self.floors[spot.floor]); return t
    def leave(self, ticket_id: int) -> Receipt:
        with self.lock: t = self.active.pop(ticket_id)
        fee = self.pricing.fee(t, self.clock())
        self.floors[t.spot.floor].release(t.spot); self._notify(self.floors[t.spot.floor])
        return Receipt(t.id, t.plate, t.spot.id, fee)

if __name__ == "__main__":
    now = [datetime(2027, 6, 1, 9, 0)]
    lot = ParkingLot([Floor(0, {SpotType.MOTORCYCLE: 2, SpotType.COMPACT: 3, SpotType.LARGE: 1, SpotType.EV: 1}),
                      Floor(1, {SpotType.COMPACT: 4, SpotType.LARGE: 2})], NearestFirst(), HourlyPricing(), clock=lambda: now[0])
    board: dict[int, dict] = {}
    lot.observers.append(lambda f, c: board.__setitem__(f, c))            # display board
    t1 = lot.park(Vehicle("KA01", VehicleType.CAR)); t2 = lot.park(Vehicle("EV77", VehicleType.ELECTRIC_CAR))
    t3 = lot.park(Vehicle("TR09", VehicleType.TRUCK))
    print("spots:", t1.spot.id, t2.spot.id, t3.spot.id, "| floor 0 board:", board[0])
    now[0] += timedelta(hours=2, minutes=10)
    print("car fee after 2h10m:", lot.leave(t1.id).fee, "| truck:", lot.leave(t3.id).fee)
    big = ParkingLot([Floor(0, {SpotType.COMPACT: 10}), Floor(1, {SpotType.COMPACT: 10})], NearestFirst(), HourlyPricing())
    got, full, glock = [], 0, threading.Lock()
    def gate(i: int):
        global full
        try:
            t = big.park(Vehicle(f"C{i}", VehicleType.CAR))
            with glock: got.append(t.spot.id)
        except LotFull:
            with glock: full += 1
    ths = [threading.Thread(target=gate, args=(i,)) for i in range(50)]
    for th in ths: th.start()
    for th in ths: th.join()
    print("tickets:", len(got), "| unique spots:", len(set(got)), "| turned away:", full)` },
  quiz: [
    ['Why keep free spots in per-type sets on each floor?', ['To sort cars', 'Finding a fitting spot becomes O(1) instead of scanning every spot', 'For pricing', 'For display colours'], 1, 'Index.'],
    ['Two gates race for the last compact spot. What prevents double assignment?', ['Faster gates', 'Finding and removing the spot atomically under the floor’s lock', 'Displays', 'Pricing strategy'], 1, 'Atomic take.'],
    ['Pricing and allocation rules that change are best modelled as…', ['Singletons', 'Strategies injected into the lot', 'Subclasses of Vehicle', 'Global variables'], 1, 'Strategy.'],
  ],
},

'lld-elevator': {
  min: 28, ref: 'GoF State, Strategy, Mediator · Knuth/Denning disk scheduling (SCAN/LOOK) · common machine-coding round',
  learn: ['Separate hall calls (up/down at a floor) from car calls (buttons inside a car)', 'Model each car as a state machine: idle, moving up, moving down, doors open, maintenance', 'Serve stops with the LOOK algorithm instead of first-come-first-served', 'Assign hall calls to cars with a dispatcher (mediator) and a pluggable cost strategy', 'Run each car’s controller safely alongside concurrent button presses'],
  met: ['Concern', 'Design', 'Pattern'],
  nodes: {
    bld: { k: 'class', x: 150, y: 90, w: 210, l: 'Building', fs: ['- floors: int', '- cars: list[ElevatorCar]'], ms: ['+ press_hall(floor, dir)', '+ press_car(car, floor)'] },
    disp: { k: 'class', x: 500, y: 90, w: 250, l: 'Dispatcher', sub: 'mediator', fs: ['- cars', '- strategy: DispatchStrategy'], ms: ['+ assign(floor, dir): car'] },
    strat: { k: 'class', x: 850, y: 90, w: 220, l: 'DispatchStrategy', sub: '«interface»', fs: [''], ms: ['+ cost(car, floor, dir)'] },
    car: { k: 'class', x: 500, y: 320, w: 270, l: 'ElevatorCar', fs: ['- floor, direction', '- state: CarState', '- up_stops, down_stops: set[int]', '- lock'], ms: ['+ add_stop(floor, dir)', '+ step(): one tick', '- next_direction() (LOOK)'] },
    st: { k: 'chips', x: 150, y: 320, w: 260, l: 'CarState', c: ['IDLE', 'MOVING_UP', 'MOVING_DOWN', 'DOORS_OPEN', 'MAINTENANCE'] },
    req: { k: 'class', x: 860, y: 320, w: 200, l: 'HallCall', sub: '«value object»', fs: ['floor: int', 'direction: UP|DOWN'], ms: [''] },
    shaft: { k: 'chips', x: 500, y: 475, w: 520, l: 'CAR 1 STOPS (LOOK)', c: ['F2', 'F5 ↑', 'F7 ↑', 'F9 ↑', 'then F4 ↓', 'F1 ↓'] },
    note: { k: 'text', x: 850, y: 470, w: 280, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: an elevator bank',
      p: ['A building with **M floors** and **N cars**. Two kinds of requests: **hall calls** (a person on floor 5 presses UP) and **car calls** (inside car 2, a person presses 9). A hall call must be **assigned** to one car; a car call belongs to its car. Cars move one floor per tick, stop and open doors at requested floors, and should **minimise waiting** and avoid starving far floors. Support **maintenance mode** (car out of service) and capacity limits.', 'Clarify the scheduling goal: average wait time, maximum wait, energy? Interviews usually accept “reasonable average wait without starvation”.'],
      c: ['key', 'Hall calls (floor + direction) are assigned to a car; car calls belong to a car. Minimise wait, no starvation.'],
      show: ['bld', 'note'], o: { note: { t: 'press_hall(5, UP) · press_car(car=2, floor=9)' } }, m: ['scope', 'hall vs car calls', 'no starvation'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['`Building` (entry point for button presses), `Dispatcher` (decides which car serves a hall call), `ElevatorCar` (position, direction, state, pending stops, a lock), `HallCall` (floor + direction, a value object), enums `Direction` (UP, DOWN, IDLE) and `CarState`, `DispatchStrategy` (cost function), plus optional `Door` and `Display` (floor indicators as observers).', 'Each car keeps two sets of stops: those to serve while going **up** and those while going **down**: the data structure that makes LOOK simple.'],
      c: ['tip', 'Building, Dispatcher, ElevatorCar (two stop sets), HallCall, Direction/CarState enums, DispatchStrategy.'],
      add: ['disp', 'strat', 'car', 'st', 'req'], m: ['entities', 'two stop sets', 'value object'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['Building **has 1..∗** ElevatorCars and **has 1** Dispatcher. Dispatcher **uses** a DispatchStrategy and **knows all** cars; cars don’t talk to each other: the dispatcher is a **mediator** coordinating them. A car **has 1** CarState and **0..∗** pending stops. Hall calls flow Building → Dispatcher → chosen car; car calls flow Building → car directly.', 'Displays observe cars (floor and direction changes).'],
      c: ['key', 'Dispatcher mediates between hall calls and cars; car calls bypass it; cars never coordinate directly.'],
      f: [['bld', 'disp', 'acc2', 'hall calls'], ['disp', 'strat', 'dim', 'uses'], ['disp', 'car', 'good', 'assigns'], ['bld', 'car', 'acc2', 'car calls'], ['car', 'st', 'dim', 'has 1']], m: ['mediator', 'routing', 'no peer chatter'] },
    { tag: 'CLASS DIAGRAM', n: 'State machine', h: 'Class diagram: the car state machine',
      p: ['States: **IDLE** (no stops) → **MOVING_UP / MOVING_DOWN** (stops ahead) → **DOORS_OPEN** (arrived at a stop; stay for a dwell time) → back to moving or IDLE; any state → **MAINTENANCE** (no new assignments; finish or evacuate). Transitions happen in `step()`, one tick at a time, which keeps the logic testable.', 'Use an enum + transition logic in `step()` (or the State pattern with classes such as `MovingUp.step(car)` if behaviour per state grows: door timing, overload handling, fire mode).'],
      c: ['tip', 'IDLE ⇄ MOVING_UP/DOWN ⇄ DOORS_OPEN, any → MAINTENANCE; advance one tick per step().'],
      o: { st: { hl: [1, 3] } }, table: [['From', 'Event', 'To'], ['IDLE', 'stop added above', 'MOVING_UP'], ['MOVING_UP', 'reached a stop', 'DOORS_OPEN'], ['DOORS_OPEN', 'dwell over, stops ahead', 'MOVING_UP/DOWN'], ['DOORS_OPEN', 'no stops', 'IDLE'], ['any', 'maintenance switch', 'MAINTENANCE']] },
    { tag: 'SEQUENCE', n: 'LOOK', h: 'Sequence: serving stops with LOOK',
      p: ['First-come-first-served makes a car zig-zag (F9, F1, F8, F2…). **LOOK** (an elevator-friendly SCAN): keep moving in the current direction, stopping at every requested floor on the way, until no stops remain ahead; then reverse. Car at F2 going up with stops {5↑, 7↑, 9↑} and {4↓, 1↓}: serve 5, 7, 9, then turn and serve 4, 1.', 'A hall call DOWN at floor 6 while the car goes up from 2 is **not** picked up on the way up (the passenger wants down); it joins the down set and is served after the turnaround. This prevents carrying people the wrong way.'],
      c: ['key', 'LOOK: continue in the current direction serving stops in order, reverse when none remain ahead.'],
      add: ['shaft'], o: { shaft: { hl: [1, 2, 3] } }, f: [['car', 'shaft', 'acc2', 'serve in order']], m: ['LOOK', 'no zig-zag', 'direction-aware'] },
    { tag: 'PATTERN', n: 'Dispatch', h: 'Patterns: dispatcher (mediator) and cost strategies',
      p: ['When floor 6 presses DOWN, which car goes? The **Dispatcher** (mediator) computes a **cost** per car with a pluggable **Strategy** and assigns the cheapest. Simple cost: distance |car.floor − 6|, plus a penalty if the car is moving away from 6 or in the opposite direction, plus a load term (number of pending stops). Alternatives: **zoning** (car 1 serves floors 1–10), **destination dispatch** (passengers enter their destination in the lobby and are grouped).', 'Also: **State** for the car, **Observer** for displays, **Command** for queued requests (useful for logging and replay in tests).'],
      c: ['tip', 'Mediator assigns hall calls by a cost Strategy (distance + direction penalty + load); State for cars.'],
      o: { disp: { badge: 'Mediator' }, strat: { badge: 'Strategy' }, note: { t: 'cost = |Δfloor| + 10 if moving away + 2 × pending stops' } }, f: [['req', 'disp', 'acc2', 'hall call (6, DOWN)'], ['disp', 'strat', 'acc2', 'cost per car'], ['disp', 'car', 'good', 'cheapest car']] },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency: buttons vs controllers',
      p: ['Buttons are pressed from many threads (UI handlers, network) while each car’s **controller** loop ticks. Each car protects its stop sets and state with a **lock**; `add_stop` and `step` both acquire it, so a stop added mid-move is seen on the next tick. A controller thread can wait on a **condition** while IDLE instead of spinning, woken by `add_stop`.', 'The dispatcher reads car positions to compute costs; those reads can be slightly stale (acceptable: a car moves one floor per tick), but the **assignment itself** (adding the stop) is atomic. In tests, drive `step()` manually from one thread: a deterministic simulation.'],
      c: ['warn', 'Lock per car for stops and state; condition to sleep when idle; atomic add_stop; deterministic tick tests.'],
      o: { car: { badge: 'lock + condition' }, note: { t: 'controller: while idle: cond.wait() · add_stop → notify' } } },
    { tag: 'CODE', n: 'Code', h: 'Code: a tick-based simulation',
      p: ['The code implements `Direction`, `CarState`, `ElevatorCar` with up/down stop sets, LOOK in `step()`, a door dwell time and maintenance mode, a `NearestCostStrategy`, a `Dispatcher` that assigns hall calls, and a `Building` facade. The demo runs 3 cars over 15 floors with a burst of hall and car calls, prints each car’s served sequence, and reports average wait in ticks.', 'Java differences: enums with behaviour, `TreeSet<Integer>` for ordered stops (`ceiling`/`floor` find the next stop in O(log n)), `ScheduledExecutorService` driving ticks.'],
      c: ['tip', 'Open “Build it”: 3-car simulation with LOOK, cost-based dispatch, door dwell and maintenance.'],
      o: { note: { t: 'Java: TreeSet<Integer> upStops; upStops.ceiling(current)' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**Destination dispatch** (group passengers by destination at the lobby panel), **peak modes** (morning up-peak sends idle cars to the lobby), **capacity/weight** (skip hall calls when full), **emergency/fire mode** (all cars to ground, ignore hall calls: a state), **energy optimisation** (park idle cars at likely floors), **VIP/service cars**, and **fault handling** (a stuck car’s calls are reassigned by the dispatcher).', 'Each is a new strategy or state; the car’s core step logic stays small.'],
      c: ['key', 'New behaviours = new dispatch strategies or car states; reassign calls when a car fails.'],
      o: { note: { t: 'FireMode state: go to ground floor, open doors, ignore hall calls' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: elevator system',
      table: [['Concern', 'Design', 'Pattern'], ['Request types', 'Hall calls (assigned) vs car calls', 'Value objects'], ['Car behaviour', 'IDLE / MOVING / DOORS_OPEN / MAINTENANCE', 'State'], ['Stop order', 'Up and down sets, LOOK', 'Algorithm'], ['Car choice', 'Cost-based dispatcher', 'Mediator + Strategy'], ['Displays', 'Car events', 'Observer'], ['Concurrency', 'Lock + condition per car, atomic add_stop', 'Monitor'], ['Testing', 'Tick-based step()', 'Deterministic simulation']],
      c: ['key', 'State machine per car, LOOK for order, mediator + strategy for assignment.'],
      o: { note: { t: 'Patterns reused from m19: State, Strategy, Mediator, Observer.' } } },
  ],
  code: { title: 'PYTHON 3.11 · ELEVATOR BANK: LOOK SCHEDULING, STATE MACHINE, COST-BASED DISPATCHER (TICK SIMULATION)', src: `from __future__ import annotations
import threading
from abc import ABC, abstractmethod
from dataclasses import dataclass
from enum import Enum

class Direction(Enum): UP = 1; DOWN = -1; IDLE = 0
class CarState(Enum): IDLE = 0; MOVING_UP = 1; MOVING_DOWN = 2; DOORS_OPEN = 3; MAINTENANCE = 4

DWELL = 2                                          # ticks with doors open

class ElevatorCar:
    def __init__(self, cid: int, floor: int = 0):
        self.id, self.floor, self.dir, self.state = cid, floor, Direction.IDLE, CarState.IDLE
        self.up: set[int] = set(); self.down: set[int] = set(); self.dwell = 0
        self.lock = threading.Lock(); self.served: list[int] = []
    def add_stop(self, floor: int, direction: Direction | None = None):
        with self.lock:
            if self.state is CarState.MAINTENANCE: raise RuntimeError("car in maintenance")
            if direction is Direction.DOWN or (direction is None and floor < self.floor): self.down.add(floor)
            else: self.up.add(floor)
    def pending(self) -> int:
        with self.lock: return len(self.up) + len(self.down)
    def _ahead(self, d: Direction) -> bool:
        stops = self.up | self.down
        return any(f > self.floor for f in stops) if d is Direction.UP else any(f < self.floor for f in stops)
    def _next_dir(self) -> Direction:              # LOOK: keep going while stops remain ahead
        if self.dir is not Direction.IDLE and self._ahead(self.dir): return self.dir
        for d in (Direction.UP, Direction.DOWN):
            if self._ahead(d): return d
        return Direction.IDLE
    def _should_stop(self) -> bool:
        f = self.floor
        if f not in self.up | self.down: return False
        if self.dir is Direction.UP: return f in self.up or not self._ahead(Direction.UP)       # turnaround at the top
        if self.dir is Direction.DOWN: return f in self.down or not self._ahead(Direction.DOWN)
        return True
    def step(self):
        with self.lock:
            if self.state is CarState.MAINTENANCE: return
            if self.state is CarState.DOORS_OPEN:
                self.dwell -= 1
                if self.dwell > 0: return
            if self._should_stop():
                if self.dir is Direction.UP and self.floor in self.up: self.up.discard(self.floor)
                elif self.dir is Direction.DOWN and self.floor in self.down: self.down.discard(self.floor)
                else: self.up.discard(self.floor); self.down.discard(self.floor)
                self.served.append(self.floor); self.state, self.dwell = CarState.DOORS_OPEN, DWELL
                return
            self.dir = self._next_dir()
            if self.dir is Direction.IDLE: self.state = CarState.IDLE; return
            self.floor += self.dir.value
            self.state = CarState.MOVING_UP if self.dir is Direction.UP else CarState.MOVING_DOWN

class DispatchStrategy(ABC):
    @abstractmethod
    def cost(self, car: ElevatorCar, floor: int, direction: Direction) -> float: ...
class NearestCostStrategy(DispatchStrategy):
    def cost(self, car, floor, direction):
        if car.state is CarState.MAINTENANCE: return float("inf")
        c = abs(car.floor - floor) + 2 * car.pending()
        moving_away = (car.dir is Direction.UP and floor < car.floor) or (car.dir is Direction.DOWN and floor > car.floor)
        if moving_away or (car.dir is not Direction.IDLE and car.dir is not direction): c += 10
        return c

class Dispatcher:                                  # mediator between hall calls and cars
    def __init__(self, cars: list[ElevatorCar], strategy: DispatchStrategy): self.cars, self.strategy = cars, strategy
    def assign(self, floor: int, direction: Direction) -> ElevatorCar:
        car = min(self.cars, key=lambda c: self.strategy.cost(c, floor, direction))
        car.add_stop(floor, direction); return car

class Building:
    def __init__(self, floors: int, n_cars: int):
        self.floors = floors; self.cars = [ElevatorCar(i) for i in range(n_cars)]
        self.dispatcher = Dispatcher(self.cars, NearestCostStrategy()); self.calls: list[tuple[int, int, ElevatorCar]] = []
    def press_hall(self, floor: int, direction: Direction, tick: int):
        car = self.dispatcher.assign(floor, direction); self.calls.append((tick, floor, car))
    def press_car(self, car: int, floor: int): self.cars[car].add_stop(floor)
    def tick(self):
        for c in self.cars: c.step()

if __name__ == "__main__":
    b = Building(floors=15, n_cars=3)
    b.cars[2].state = CarState.MAINTENANCE
    script = {0: [("hall", 5, Direction.UP), ("hall", 12, Direction.DOWN)], 2: [("hall", 3, Direction.DOWN)],
              8: [("car", 0, 11)], 10: [("hall", 9, Direction.UP)], 14: [("car", 1, 0)]}
    waits, pending = [], []
    for t in range(80):
        for kind, a, d in script.get(t, []):
            if kind == "hall": b.press_hall(a, d, t); pending.append((t, a, b.calls[-1][2]))
            else: b.press_car(a, d)
        b.tick()
        for p in list(pending):
            t0, floor, car = p
            if floor in car.served: waits.append(t - t0); pending.remove(p)
    for c in b.cars: print(f"car {c.id} ({c.state.name}): served {c.served}")
    print("average hall-call wait:", round(sum(waits) / len(waits), 1), "ticks over", len(waits), "calls")` },
  quiz: [
    ['What distinguishes a hall call from a car call?', ['Nothing', 'A hall call (floor + direction) must be assigned to a car; a car call belongs to the car it was pressed in', 'Car calls are slower', 'Hall calls ignore direction'], 1, 'Assignment.'],
    ['Why use LOOK instead of first-come-first-served?', ['It is random', 'It serves stops in the direction of travel, avoiding zig-zagging and starvation', 'It is simpler to code', 'It ignores car calls'], 1, 'Efficient sweep.'],
    ['The dispatcher that assigns hall calls to cars is an example of…', ['Flyweight', 'Mediator (with a Strategy for cost)', 'Prototype', 'Adapter'], 1, 'Mediator.'],
  ],
},

'lld-vending-machine': {
  min: 26, ref: 'GoF State, Strategy · change-making problem (greedy vs dynamic programming) · common machine-coding round',
  learn: ['Model the machine’s lifecycle with the State pattern', 'Keep inventory, coin stock and payments as separate collaborators', 'Make change correctly with a limited coin inventory (greedy pitfalls, DP fallback)', 'Handle cancel, refunds, sold-out and maintenance without flag soup', 'Serialise customer sessions and admin restocks safely'],
  met: ['State', 'insert', 'select'],
  nodes: {
    vm: { k: 'class', x: 500, y: 90, w: 260, l: 'VendingMachine', fs: ['- state: State', '- inventory: Inventory', '- coins: CoinBox', '- balance: int (cents)'], ms: ['+ insert(coin)', '+ select(code)', '+ cancel()'] },
    st: { k: 'class', x: 150, y: 110, w: 200, l: 'State', sub: '«interface»', fs: [''], ms: ['+ insert(vm, coin)', '+ select(vm, code)', '+ cancel(vm)'] },
    idle: { k: 'class', x: 90, y: 300, w: 140, l: 'Idle', fs: [''], ms: [''] },
    has: { k: 'class', x: 250, y: 300, w: 150, l: 'HasMoney', fs: [''], ms: [''] },
    disp: { k: 'class', x: 90, y: 440, w: 150, l: 'Dispensing', fs: [''], ms: [''] },
    out: { k: 'class', x: 250, y: 440, w: 160, l: 'Maintenance', fs: [''], ms: [''] },
    inv: { k: 'class', x: 560, y: 330, w: 230, l: 'Inventory', fs: ['- slots: dict[code, Slot]'], ms: ['+ price(code)', '+ take(code)', '+ restock(code, n)'] },
    cb: { k: 'class', x: 850, y: 330, w: 230, l: 'CoinBox', fs: ['- stock: dict[coin, count]'], ms: ['+ accept(coins)', '+ make_change(amount)'] },
    note: { k: 'text', x: 700, y: 470, w: 330, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: a coin-operated vending machine',
      p: ['Slots identified by codes (A1, B3) hold products with a price and a count. A customer **inserts coins** (5, 10, 25, 100 cents), **selects** a product, and receives the product and **change**; they can **cancel** and get their coins back. The machine rejects selections it can’t serve: sold out, insufficient balance, or **can’t make exact change**. An operator can **restock** products and coins and put the machine into **maintenance**.', 'Non-functional: never lose or invent money (balance + coin box must always reconcile), one customer session at a time, easy to add card payments later.'],
      c: ['key', 'Insert, select, cancel, change with limited coins, sold-out/maintenance; money always reconciles.'],
      show: ['vm', 'note'], o: { note: { t: 'insert(25) ×4 → select("A1") price 65 → dispense + change 35' } }, m: ['scope', 'change-making', 'reconcile'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['`VendingMachine` (context: current state, balance, inserted coins), `State` interface with `Idle`, `HasMoney`, `Dispensing`, `Maintenance` (and sold-out handled per slot), `Inventory` of `Slot`s (code, product, price, count), `CoinBox` (coin denomination → count, change-making), `Coin` enum, and later a `PaymentMethod` strategy (coins, card).', 'Prices and balances are **integers in cents**: never floats for money.'],
      c: ['tip', 'Context + State classes; Inventory and CoinBox as collaborators; money as integer cents.'],
      add: ['st', 'idle', 'has', 'disp', 'out', 'inv', 'cb'], f: [['idle', 'st', 'warn', 'implements'], ['has', 'st', 'warn', 'implements'], ['disp', 'st', 'warn', 'implements'], ['out', 'st', 'warn', 'implements']], m: ['entities', 'state classes', 'cents'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['VendingMachine **has 1** current State, **has 1** Inventory and **has 1** CoinBox. State objects **use** the machine (passed as an argument) to read the balance, ask the inventory and coin box, and set the next state. Inventory **has 1..∗** Slots. Keeping inventory and coin logic out of the state classes keeps each state tiny: states decide *what is allowed now*, collaborators do the work.', 'States can be stateless singletons (shared instances) because all data lives in the machine.'],
      c: ['key', 'Machine has state + inventory + coin box; states orchestrate; collaborators do the work.'],
      f: [['vm', 'st', 'good', 'has 1 (current)'], ['vm', 'inv', 'good', 'has 1'], ['vm', 'cb', 'good', 'has 1'], ['has', 'inv', 'dim', 'asks'], ['has', 'cb', 'dim', 'asks']], m: ['delegation', 'tiny states', 'stateless states'] },
    { tag: 'CLASS DIAGRAM', n: 'State table', h: 'Class diagram: the state–event table',
      p: ['Write the table before the classes: rows are states, columns are events. **Idle**: insert → add to balance, go HasMoney; select → “insert money”; cancel → nothing. **HasMoney**: insert → add; select → validate (sold out? enough money? change possible?) then Dispensing; cancel → refund inserted coins, Idle. **Dispensing**: all events rejected until done, then Idle. **Maintenance**: everything rejected except admin actions.', 'The table makes missing cases obvious and maps one-to-one onto state classes, replacing `if has_money and not dispensing and not maintenance…` flag soup.'],
      c: ['tip', 'Design the state × event table first; each cell becomes a method in a state class.'],
      table: [['State', 'insert', 'select', 'cancel'], ['Idle', 'add → HasMoney', 'reject', 'no-op'], ['HasMoney', 'add', 'validate → Dispensing', 'refund → Idle'], ['Dispensing', 'reject', 'reject', 'reject'], ['Maintenance', 'reject (return coin)', 'reject', 'no-op']], o: { has: { badge: 'most logic here' } } },
    { tag: 'SEQUENCE', n: 'Sequence', h: 'Sequence: buy a product',
      p: ['1) `insert(25)` ×3 in Idle → HasMoney, balance 75. 2) `select("A1")` → HasMoney asks Inventory for price (65) and stock; 3) asks CoinBox to **plan** change of 10 from its stock **plus the inserted coins**; 4) if no plan, reject and keep the balance; 5) else commit: coins move into the box, change coins move out, inventory count decrements, balance resets; 6) state → Dispensing → product drops → Idle.', 'Plan-then-commit ordering matters: if change is impossible, nothing must have changed yet.'],
      c: ['key', 'Validate stock, money and change first; then commit all updates together; then dispense.'],
      f: [['vm', 'has', 'acc2', '1 select → current state'], ['has', 'inv', 'acc2', '2 price, stock'], ['has', 'cb', 'acc2', '3 plan change'], ['has', 'vm', 'good', '5 commit → Dispensing']], m: ['sequence', 'plan then commit', 'atomic purchase'] },
    { tag: 'PATTERN', n: 'Change-making', h: 'Pattern and algorithm: change-making',
      p: ['**Greedy** (largest coin first) is optimal for canonical coin systems with **unlimited** coins (US 25/10/5/1). With a **limited** coin stock it can fail where a solution exists: owe 30 with coins {25: 1, 10: 3} and no 5s; greedy takes 25 and gets stuck on 5, but 10 + 10 + 10 works. Use a bounded **dynamic programming** (or backtracking) search over the available counts, preferring fewer coins.', 'Make the change algorithm a **Strategy** (`GreedyChange`, `DPChange`) so it can be swapped and tested in isolation; the State pattern handles lifecycle, Strategy handles the arithmetic.'],
      c: ['warn', 'Greedy change can fail with limited coins; use bounded DP/backtracking, behind a strategy.'],
      o: { cb: { badge: 'DP over coin counts' }, note: { t: 'owe 30, stock {25:1, 10:3}: greedy ✗ (25 + ?) · DP ✓ (10+10+10)' } } },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency: one session, safe restocks',
      p: ['A physical machine serves one customer at a time, but software still sees concurrent events: a coin sensor interrupt, a button press, a remote admin restock or price change from a management API. Guard every public operation with **one machine lock** so state transitions and money updates are atomic and serialised; the operations are tiny, so contention is irrelevant.', 'Admin actions (restock, collect coins, maintenance) go through the same lock and are only allowed in Idle or Maintenance. For a fleet of networked machines, inventory telemetry is sent asynchronously (observer) so network delays never block a purchase.'],
      c: ['warn', 'One lock serialises all events; admin changes only in Idle/Maintenance; telemetry asynchronous.'],
      o: { vm: { badge: 'single lock' }, note: { t: 'invariant: coins in box + balance = coins ever inserted − coins returned' } } },
    { tag: 'CODE', n: 'Code', h: 'Code',
      p: ['The code implements `Coin` values, `Slot`/`Inventory`, a `CoinBox` with bounded DP change-making (fewest coins), four state classes, and a thread-safe `VendingMachine` context with insert, select, cancel, restock and maintenance. The demo buys a product whose change (30 from a box holding one quarter and three dimes) defeats greedy but not DP, shows a sold-out rejection and an impossible-change rejection (balance kept), cancels with a refund, and checks money reconciles.', 'Java differences: `enum Coin { NICKEL(5), … }`, state classes implementing an interface, `synchronized` methods on the machine.'],
      c: ['tip', 'Open “Build it”: State-pattern vending machine with DP change-making and money reconciliation.'],
      o: { note: { t: 'Java: enum Coin { NICKEL(5), DIME(10), QUARTER(25), DOLLAR(100) }' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**Card / mobile payments** (a `PaymentMethod` strategy: authorise, capture, void on cancel), **dynamic pricing** (time-of-day), **multi-item carts**, **telemetry** for remote restocking (observer → backend), **exact-change-only mode** when the coin box is low (a state), **audit log** of every money movement (command log), and **remote management** (prices, maintenance) through an adapter.', 'Each fits the existing seams: new states, new strategies, new observers.'],
      c: ['key', 'Payments as strategies, exact-change mode as a state, telemetry as an observer.'],
      o: { note: { t: 'ExactChangeOnly state when CoinBox can’t cover common change amounts' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: vending machine',
      table: [['Concern', 'Design'], ['Lifecycle', 'State pattern (Idle, HasMoney, Dispensing, Maintenance)'], ['Rules', 'State × event table'], ['Change', 'Bounded DP strategy (greedy can fail)'], ['Atomic purchase', 'Plan, then commit inventory + coins + balance'], ['Money', 'Integer cents, reconciliation invariant'], ['Concurrency', 'One machine lock; admin only when idle'], ['Extensions', 'Payment strategies, telemetry observers']],
      c: ['key', 'State pattern for behaviour, strategy for change, plan-then-commit for money.'],
      o: { note: { t: 'Patterns reused from m19: State, Strategy, Observer.' } } },
  ],
  code: { title: 'PYTHON 3.11 · VENDING MACHINE: STATE PATTERN, INVENTORY, BOUNDED DP CHANGE-MAKING, PLAN-THEN-COMMIT', src: `from __future__ import annotations
import threading
from abc import ABC
from dataclasses import dataclass

COINS = (100, 25, 10, 5)                            # cents

@dataclass
class Slot:
    product: str; price: int; count: int

class Rejected(Exception): ...

class CoinBox:
    def __init__(self, stock: dict[int, int]): self.stock = {c: stock.get(c, 0) for c in COINS}
    def plan_change(self, amount: int, extra: dict[int, int]) -> dict[int, int] | None:
        """Fewest coins for amount using box stock + inserted coins (bounded DP over counts)."""
        avail = {c: self.stock[c] + extra.get(c, 0) for c in COINS}
        best: dict[int, dict[int, int]] = {0: {}}
        for c in COINS:                              # bounded knapsack, one denomination at a time
            nxt = dict(best)
            for total, used in best.items():
                for k in range(1, avail[c] + 1):
                    t = total + k * c
                    if t > amount: break
                    cand = {**used, c: k}
                    if t not in nxt or sum(cand.values()) < sum(nxt[t].values()): nxt[t] = cand
            best = nxt
        return best.get(amount)
    def commit(self, inserted: dict[int, int], change: dict[int, int]):
        for c, n in inserted.items(): self.stock[c] += n
        for c, n in change.items(): self.stock[c] -= n
    def total(self) -> int: return sum(c * n for c, n in self.stock.items())

class State(ABC):
    def insert(self, vm: VendingMachine, coin: int): raise Rejected(f"cannot insert in {type(self).__name__}")
    def select(self, vm: VendingMachine, code: str): raise Rejected(f"cannot select in {type(self).__name__}")
    def cancel(self, vm: VendingMachine) -> dict[int, int]: return {}

class Idle(State):
    def insert(self, vm, coin): vm._add(coin); vm.state = HAS_MONEY
    def select(self, vm, code): raise Rejected("insert money first")

class HasMoney(State):
    def insert(self, vm, coin): vm._add(coin)
    def select(self, vm, code):
        slot = vm.inventory.get(code)
        if slot is None: raise Rejected("unknown code")
        if slot.count == 0: raise Rejected(f"{slot.product} sold out")
        if vm.balance < slot.price: raise Rejected(f"need {slot.price - vm.balance} more cents")
        change = vm.coins.plan_change(vm.balance - slot.price, vm.inserted)       # plan first
        if change is None: raise Rejected("cannot make exact change: use exact coins or cancel")
        vm.state = DISPENSING                                                      # then commit everything
        vm.coins.commit(vm.inserted, change); slot.count -= 1
        vm.balance, vm.inserted = 0, {}
        vm.state = IDLE
        return slot.product, change
    def cancel(self, vm):
        refund, vm.inserted, vm.balance = vm.inserted, {}, 0
        vm.state = IDLE; return refund

class Dispensing(State): ...
class Maintenance(State):
    def insert(self, vm, coin): raise Rejected("out of service: coin returned")

IDLE, HAS_MONEY, DISPENSING, MAINTENANCE = Idle(), HasMoney(), Dispensing(), Maintenance()   # stateless, shared

class VendingMachine:
    def __init__(self, inventory: dict[str, Slot], coins: CoinBox):
        self.inventory, self.coins, self.state = inventory, coins, IDLE
        self.balance, self.inserted, self.lock = 0, {}, threading.Lock()
    def _add(self, coin: int):
        if coin not in COINS: raise Rejected(f"coin {coin} not accepted")
        self.balance += coin; self.inserted[coin] = self.inserted.get(coin, 0) + 1
    def insert(self, coin: int):
        with self.lock: self.state.insert(self, coin)
    def select(self, code: str):
        with self.lock: return self.state.select(self, code)
    def cancel(self) -> dict[int, int]:
        with self.lock: return self.state.cancel(self)
    def restock(self, code: str, n: int):
        with self.lock:
            if self.state not in (IDLE, MAINTENANCE): raise Rejected("busy")
            self.inventory[code].count += n
    def set_maintenance(self, on: bool):
        with self.lock:
            if self.state is HAS_MONEY: raise Rejected("refund customer first")
            self.state = MAINTENANCE if on else IDLE

if __name__ == "__main__":
    vm = VendingMachine({"A1": Slot("Water", 70, 2), "B2": Slot("Chips", 120, 0), "C3": Slot("Gum", 95, 5)},
                        CoinBox({25: 1, 10: 3, 5: 0}))
    start = vm.coins.total()
    for c in (25, 25, 25, 25): vm.insert(c)
    print("bought:", vm.select("A1"))                       # change 30 = 10+10+10 (greedy 25+? would fail)
    vm.insert(100)
    for code in ("B2", "C3"):
        try: print(vm.select(code))
        except Rejected as e: print("rejected:", e)        # sold out; then change 5 impossible (no 5s)
    print("refund:", vm.cancel())
    try: vm.select("A1")
    except Rejected as e: print("rejected:", e)
    print("money reconciles:", vm.coins.total() == start + 70, "| box:", vm.coins.stock)` },
  quiz: [
    ['Why use the State pattern for a vending machine?', ['To save memory', 'Each state handles events differently; state classes replace tangled flags and conditionals', 'For change-making', 'For thread safety'], 1, 'Lifecycle behaviour.'],
    ['With coin stock {25: 1, 10: 3} and 30 cents owed, greedy change…', ['Works', 'Fails after taking 25, though 10 + 10 + 10 works', 'Gives 25 + 5', 'Is optimal'], 1, 'Limited coins.'],
    ['Why plan change before updating inventory and coins?', ['Speed', 'If change is impossible nothing should have changed: plan, then commit atomically', 'It is required by Python', 'For logging'], 1, 'Atomicity.'],
  ],
},

'lld-library': {
  min: 26, ref: 'GoF Observer, Strategy, Facade · Fowler, UML Distilled (associations, multiplicity) · common machine-coding round',
  learn: ['Separate a title (Book) from its physical copies (BookItem)', 'Model members, loans, holds and fines with explicit rules and limits', 'Serve holds fairly with a FIFO queue per title and notify members when a copy is ready', 'Compute fines with a pluggable policy and an injected clock', 'Keep borrowing, returning and holds consistent under concurrent requests'],
  met: ['Rule', 'Where it lives', 'Why'],
  nodes: {
    lib: { k: 'class', x: 500, y: 90, w: 270, l: 'LibraryService', sub: 'facade', fs: ['- catalog, members, loans', '- holds: dict[isbn, deque]', '- fine_policy, notifier'], ms: ['+ borrow(member, isbn)', '+ return_item(barcode)', '+ place_hold(member, isbn)'] },
    book: { k: 'class', x: 140, y: 290, w: 200, l: 'Book', fs: ['- isbn, title', '- authors, subjects'], ms: [''] },
    item: { k: 'class', x: 140, y: 460, w: 210, l: 'BookItem', fs: ['- barcode, isbn', '- status: ItemStatus'], ms: [''] },
    mem: { k: 'class', x: 420, y: 300, w: 200, l: 'Member', fs: ['- id, name', '- max_loans = 5', '- fines_owed'], ms: ['+ can_borrow()'] },
    loan: { k: 'class', x: 420, y: 460, w: 210, l: 'Loan', fs: ['- barcode, member_id', '- borrowed, due, returned'], ms: ['+ overdue_days(now)'] },
    fine: { k: 'class', x: 860, y: 290, w: 220, l: 'FinePolicy', sub: '«interface»', fs: [''], ms: ['+ fine(loan, now): cents'] },
    ntf: { k: 'class', x: 860, y: 450, w: 210, l: 'Notifier', sub: 'observer', fs: [''], ms: ['+ hold_ready(member, book)', '+ due_soon(loan)'] },
    st: { k: 'chips', x: 660, y: 470, w: 160, l: 'ItemStatus', c: ['AVAILABLE', 'LOANED', 'ON_HOLD', 'LOST'] },
    note: { k: 'text', x: 140, y: 110, w: 220, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: a library management system',
      p: ['Members **search** the catalogue (title, author, subject), **borrow** copies (max 5 at a time, 14-day loans), **return** them, **renew** once if nobody is waiting, and **place holds** on titles with no available copy; when a copy comes back it is held for the first person in line for 3 days and they are notified. Overdue returns accrue **fines** (25¢ per day, capped at the item’s price); members owing over $10 can’t borrow. Librarians add titles and copies and mark items lost.', 'Clarify: one branch or many? (one, extensible). Digital loans? (out of scope).'],
      c: ['key', 'Search, borrow (limits), return, renew, holds (FIFO + notify), fines (policy + cap), librarian admin.'],
      show: ['lib', 'note'], o: { note: { t: 'borrow(m1, isbn) · return_item(barcode) · place_hold(m2, isbn)' } }, m: ['scope', 'limits + holds', 'fines'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['The key modelling insight: a **Book** (title-level: ISBN, title, authors, subjects) is not a **BookItem** (a physical copy: barcode, status). Members borrow items, but search and holds work on books. Other entities: `Member` (limits, fines owed), `Loan` (item, member, borrowed/due/returned dates), `Hold` (member, book, placed time, ready-until), enum `ItemStatus`, `FinePolicy` (strategy), `Notifier` (observer), and `LibraryService` as the facade.', 'Catalogue search uses an index (dicts from lower-cased title words, authors and subjects to ISBNs), a tiny inverted index (DDIA ch.3).'],
      c: ['tip', 'Book (title) vs BookItem (copy): borrow copies, search and hold titles.'],
      add: ['book', 'item', 'mem', 'loan', 'fine', 'ntf', 'st'], m: ['entities', 'Book vs Item', 'inverted index'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['Book **1 — 1..∗** BookItem (a title has copies). Member **1 — 0..5** active Loans. Loan **∗ — 1** BookItem (history keeps many loans per item over time, at most one active). Book **1 — 0..∗** Holds, ordered FIFO. LibraryService **uses** FinePolicy and **notifies** Notifier observers. BookItem **has 1** ItemStatus.', 'Keep references by id (isbn, barcode, member id) between aggregates; the service looks objects up, which keeps entities small and persistence-friendly.'],
      c: ['key', 'Book 1–1..∗ Item; Member 1–0..5 active Loans; Loan ∗–1 Item; Book 1–0..∗ Holds (FIFO).'],
      f: [['book', 'item', 'good', 'has 1..∗ copies'], ['mem', 'loan', 'acc2', 'has 0..5 active'], ['loan', 'item', 'acc2', 'refers to 1'], ['item', 'st', 'dim', 'has 1'], ['lib', 'fine', 'dim', 'uses'], ['lib', 'ntf', 'acc2', 'notifies']], m: ['multiplicity', 'by id', 'FIFO holds'] },
    { tag: 'CLASS DIAGRAM', n: 'Rules', h: 'Class diagram: where each rule lives',
      p: ['Put each rule with the data it needs. `Member.can_borrow(active_loans)` checks the 5-loan limit and the $10 fine threshold. `Loan.overdue_days(now)` computes lateness. `FinePolicy.fine(loan, now)` turns lateness into cents (25¢/day capped at the item price): a strategy, because policies differ for children, staff or reference items. `LibraryService` orchestrates: availability, holds queue, state changes and notifications.', 'Item status transitions: AVAILABLE → LOANED (borrow) → AVAILABLE or ON_HOLD (return, depending on the queue) → LOANED (hold picked up); any → LOST (librarian).'],
      c: ['tip', 'Member owns borrowing limits, Loan owns lateness, FinePolicy owns money rules, the service orchestrates.'],
      table: [['Rule', 'Where it lives', 'Why'], ['Max 5 loans, fines < $10', 'Member.can_borrow', 'Member data'], ['Lateness', 'Loan.overdue_days', 'Loan dates'], ['Fine amount', 'FinePolicy (strategy)', 'Varies by member type'], ['Who gets a returned copy', 'Service + holds queue', 'Cross-entity'], ['Notifications', 'Notifier (observer)', 'Delivery varies']], o: { st: { hl: [0, 1, 2] } } },
    { tag: 'SEQUENCE', n: 'Return → hold', h: 'Sequence: a return that satisfies a hold',
      p: ['1) Librarian scans barcode → `return_item(barcode)`; 2) service finds the active Loan, sets `returned = now`; 3) asks FinePolicy for the fine and adds it to the member’s balance; 4) checks the holds queue for the item’s ISBN; 5) if someone is waiting, pops them, marks the item **ON_HOLD** for that member with a 3-day pickup deadline, and 6) notifies them (observer); otherwise marks it AVAILABLE. 7) When the member arrives, `borrow` sees the hold matches them and lends the item.', 'Expired holds (not picked up in 3 days) pass the item to the next person in line, run by a periodic sweep.'],
      c: ['key', 'Return → close loan → fine → next hold gets the copy (ON_HOLD + notify) → else AVAILABLE.'],
      f: [['lib', 'loan', 'acc2', '2 close loan'], ['lib', 'fine', 'acc2', '3 fine'], ['lib', 'item', 'good', '5 ON_HOLD for m2'], ['lib', 'ntf', 'good', '6 hold_ready(m2)']], m: ['sequence', 'FIFO hold', 'notify'] },
    { tag: 'PATTERN', n: 'Patterns', h: 'Patterns',
      p: ['**Facade**: `LibraryService` gives kiosks, librarian screens and APIs one consistent entry point. **Strategy**: fine policies (standard, child, staff waiver) and search ranking. **Observer**: notifications for holds ready and due-date reminders (email, SMS, app push) without the service knowing channels. **Repository**: storage of books, items, members and loans behind interfaces. **Iterator**: paging through search results.', 'Roles: librarian-only operations (add copies, mark lost, waive fines) are checked in the service or a protection **proxy** around it.'],
      c: ['tip', 'Facade + Strategy (fines) + Observer (notifications) + Repository; proxy for role checks.'],
      o: { lib: { badge: 'Facade' }, fine: { badge: 'Strategy' }, ntf: { badge: 'Observer' } } },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency: the last copy and the holds queue',
      p: ['Two members at two kiosks try to borrow the last available copy of a title: check-then-act again. Guard each **title** with a lock (or the whole service for a small library): choosing an available item, changing its status and creating the loan happen atomically. Returns for that title take the same lock, so a returned copy can’t be lent at a kiosk while it is being assigned to the head of the holds queue.', 'Per-title locks allow parallelism across titles. Member-level invariants (max 5 loans) need the member’s count checked inside the same critical section, or a member lock acquired in a fixed order (member then title) to avoid deadlock.'],
      c: ['warn', 'Lock per title for pick-item + status + loan; consistent lock order (member → title) for member limits.'],
      o: { note: { t: 'two kiosks, one copy → exactly one loan; the other may place a hold' }, lib: { badge: 'lock per ISBN' } } },
    { tag: 'CODE', n: 'Code', h: 'Code',
      p: ['The code implements `Book`, `BookItem`, `Member`, `Loan`, `ItemStatus`, a `StandardFinePolicy` (25¢/day capped at the price), a tiny inverted-index search, FIFO holds with pickup deadlines, notifications through observer callbacks, and per-ISBN locks. The demo searches, borrows to the limit, returns late with a fine, satisfies a hold with a notification, blocks borrowing when fines exceed $10, and races two members for the last copy.', 'Java differences: `Map<String, Deque<Hold>>` for holds, `ReentrantLock` per ISBN via `ConcurrentHashMap.computeIfAbsent`, `java.time` for dates.'],
      c: ['tip', 'Open “Build it”: catalogue search, loans with limits, fines, FIFO holds with notifications and a concurrent borrow test.'],
      o: { note: { t: 'clock injected: due dates and fines tested with fixed dates' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**Multiple branches** (items have a home branch; holds can be fulfilled by transfer), **digital lending** (licences with concurrent-use limits instead of physical items), **reservations for future dates**, **waitlist position** queries, **recommendations**, **payments** for fines (payment strategy), **audit history** of loans for each item, and a proper **search engine** (ranking, typo tolerance) when the catalogue grows.', 'Each is a new entity or strategy around the same core: Book vs Item, loans, holds and policies.'],
      c: ['key', 'Branches, digital licences, payments and search engines plug into the same core model.'],
      o: { note: { t: 'DigitalLicense(isbn, max_concurrent=3) replaces BookItem for e-books' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: library management',
      table: [['Concern', 'Design'], ['Title vs copy', 'Book 1 — 1..∗ BookItem'], ['Borrowing limits', 'Member.can_borrow (loans, fines)'], ['Lateness and fines', 'Loan.overdue_days + FinePolicy strategy (capped)'], ['Holds', 'FIFO queue per ISBN, ON_HOLD with pickup deadline'], ['Notifications', 'Observer'], ['Concurrency', 'Lock per ISBN; member → title order'], ['Entry point', 'LibraryService facade']],
      c: ['key', 'Distinguish titles from copies, put rules with their data, queue holds fairly.'],
      o: { note: { t: 'Patterns reused from m19: Facade, Strategy, Observer, Repository.' } } },
  ],
  code: { title: 'PYTHON 3.11 · LIBRARY: BOOK vs ITEM, LOANS WITH LIMITS, FINE POLICY, FIFO HOLDS + NOTIFY, PER-TITLE LOCKS', src: `from __future__ import annotations
import threading
from abc import ABC, abstractmethod
from collections import defaultdict, deque
from dataclasses import dataclass, field
from datetime import date, timedelta
from enum import Enum
from typing import Callable

class ItemStatus(Enum): AVAILABLE = 1; LOANED = 2; ON_HOLD = 3; LOST = 4
class LibraryError(Exception): ...

@dataclass(frozen=True)
class Book:
    isbn: str; title: str; authors: tuple[str, ...]; price_cents: int

@dataclass
class BookItem:
    barcode: str; isbn: str; status: ItemStatus = ItemStatus.AVAILABLE; held_for: str | None = None; hold_until: date | None = None

@dataclass
class Member:
    id: str; name: str; fines_cents: int = 0; max_loans: int = 5
    def can_borrow(self, active: int) -> bool: return active < self.max_loans and self.fines_cents <= 1000

@dataclass
class Loan:
    barcode: str; member_id: str; borrowed: date; due: date; returned: date | None = None
    def overdue_days(self, on: date) -> int: return max(0, (on - self.due).days)

class FinePolicy(ABC):
    @abstractmethod
    def fine(self, loan: Loan, book: Book, on: date) -> int: ...
class StandardFinePolicy(FinePolicy):
    def fine(self, loan, book, on): return min(25 * loan.overdue_days(on), book.price_cents)

class LibraryService:
    LOAN_DAYS, HOLD_DAYS = 14, 3
    def __init__(self, fine_policy: FinePolicy, today: Callable[[], date]):
        self.books: dict[str, Book] = {}; self.items: dict[str, BookItem] = {}; self.members: dict[str, Member] = {}
        self.loans: dict[str, Loan] = {}                              # active loans by barcode
        self.holds: dict[str, deque[str]] = defaultdict(deque)       # isbn -> member ids (FIFO)
        self.index: dict[str, set[str]] = defaultdict(set)           # word -> isbns
        self.locks: dict[str, threading.Lock] = defaultdict(threading.Lock); self.meta = threading.Lock()
        self.fine_policy, self.today, self.listeners = fine_policy, today, []
    def _lock(self, isbn: str) -> threading.Lock:
        with self.meta: return self.locks[isbn]
    def add_book(self, book: Book, copies: int):
        self.books[book.isbn] = book
        for w in (book.title + " " + " ".join(book.authors)).lower().split(): self.index[w].add(book.isbn)
        for i in range(copies): self.items[f"{book.isbn}-{i}"] = BookItem(f"{book.isbn}-{i}", book.isbn)
    def search(self, query: str) -> list[str]:
        sets = [self.index.get(w, set()) for w in query.lower().split()]
        return sorted(self.books[i].title for i in set.intersection(*sets)) if sets else []
    def _active(self, member_id: str) -> int: return sum(1 for l in self.loans.values() if l.member_id == member_id)
    def borrow(self, member_id: str, isbn: str) -> Loan:
        m = self.members[member_id]
        with self._lock(isbn):
            if not m.can_borrow(self._active(member_id)): raise LibraryError(f"{m.name} cannot borrow (limit or fines)")
            item = next((i for i in self.items.values() if i.isbn == isbn and
                         (i.status is ItemStatus.AVAILABLE or (i.status is ItemStatus.ON_HOLD and i.held_for == member_id))), None)
            if item is None: raise LibraryError("no copy available: place a hold")
            item.status, item.held_for, item.hold_until = ItemStatus.LOANED, None, None
            loan = Loan(item.barcode, member_id, self.today(), self.today() + timedelta(days=self.LOAN_DAYS))
            self.loans[item.barcode] = loan; return loan
    def place_hold(self, member_id: str, isbn: str) -> int:
        with self._lock(isbn): self.holds[isbn].append(member_id); return len(self.holds[isbn])
    def return_item(self, barcode: str) -> int:
        item = self.items[barcode]
        with self._lock(item.isbn):
            loan = self.loans.pop(barcode); loan.returned = self.today()
            fine = self.fine_policy.fine(loan, self.books[item.isbn], self.today())
            self.members[loan.member_id].fines_cents += fine
            if self.holds[item.isbn]:
                nxt = self.holds[item.isbn].popleft()
                item.status, item.held_for, item.hold_until = ItemStatus.ON_HOLD, nxt, self.today() + timedelta(days=self.HOLD_DAYS)
                notify = (nxt, self.books[item.isbn].title)
            else:
                item.status, notify = ItemStatus.AVAILABLE, None
        if notify:
            for fn in self.listeners: fn(*notify)                    # observers outside the lock
        return fine

if __name__ == "__main__":
    day = [date(2027, 3, 1)]
    lib = LibraryService(StandardFinePolicy(), today=lambda: day[0])
    lib.listeners.append(lambda mid, title: print(f"  notify {mid}: '{title}' is ready for pickup"))
    lib.add_book(Book("111", "Designing Data Intensive Applications", ("Kleppmann",), 4500), copies=1)
    lib.add_book(Book("222", "Clean Architecture", ("Martin",), 3000), copies=6)
    for mid in ("m1", "m2", "m3"): lib.members[mid] = Member(mid, mid.upper())
    print("search 'data kleppmann':", lib.search("data kleppmann"))
    lib.borrow("m1", "111")
    try: lib.borrow("m2", "111")
    except LibraryError as e: print("m2:", e); print("hold position:", lib.place_hold("m2", "111"))
    day[0] += timedelta(days=20)                                    # 6 days late
    print("m1 fine (cents):", lib.return_item("111-0"))
    print("m2 picks up hold:", lib.borrow("m2", "111").due)
    for _ in range(5): lib.borrow("m3", "222")
    try: lib.borrow("m3", "222")
    except LibraryError as e: print("limit:", e)
    lib.add_book(Book("333", "Release It", ("Nygard",), 2500), copies=1)
    winners = []
    def kiosk(mid):
        try: lib.borrow(mid, "333"); winners.append(mid)
        except LibraryError: pass
    ts = [threading.Thread(target=kiosk, args=(m,)) for m in ("m1", "m2")]
    for t in ts: t.start()
    for t in ts: t.join()
    print("last copy race winners:", winners)` },
  quiz: [
    ['Why separate Book from BookItem?', ['To save memory', 'A title (searched and held) has many physical copies (borrowed individually)', 'Python requires it', 'For pricing'], 1, 'Title vs copy.'],
    ['Where should the “max 5 loans and fines under $10” rule live?', ['In the UI', 'In Member.can_borrow, using member data', 'In BookItem', 'In the database only'], 1, 'Information expert.'],
    ['When a copy is returned and someone holds the title, the copy becomes…', ['AVAILABLE to anyone', 'ON_HOLD for the first member in the FIFO queue, who is notified', 'LOST', 'LOANED to the returner'], 1, 'Fair holds.'],
  ],
},

'lld-snake-ladder': {
  min: 24, ref: 'GoF Template Method, Strategy, State · common machine-coding rounds (Snake & Ladder, Tic-Tac-Toe)',
  learn: ['Model turn-based games with a reusable game loop (template method)', 'Represent snakes and ladders as one jump map and keep rules pluggable', 'Inject dice and player strategies for deterministic tests and bots', 'Check Tic-Tac-Toe wins in O(1) per move with row, column and diagonal counters', 'Make game sessions safe for online play: turn validation and one lock per room'],
  met: ['Concern', 'Snake & Ladder', 'Tic-Tac-Toe'],
  nodes: {
    game: { k: 'class', x: 500, y: 90, w: 260, l: 'TurnBasedGame', sub: '«abstract»', fs: ['- players: list[Player]', '- turn: int', '- state: IN_PROGRESS|WON|DRAW'], ms: ['+ play(): winner  (template)', '# make_move(player)', '# is_over()'] },
    sl: { k: 'class', x: 190, y: 300, w: 240, l: 'SnakeLadderGame', fs: ['- board: Board (100 cells)', '- dice: Dice', '- positions: dict'], ms: ['# make_move → roll, move, jump'] },
    ttt: { k: 'class', x: 810, y: 300, w: 240, l: 'TicTacToe', fs: ['- n: int', '- rows, cols, diag, anti'], ms: ['# make_move → place, O(1) win check'] },
    board: { k: 'class', x: 190, y: 470, w: 230, l: 'Board', fs: ['- size: int', '- jumps: dict[int, int]'], ms: ['+ destination(cell)'] },
    dice: { k: 'class', x: 500, y: 330, w: 200, l: 'Dice', sub: '«interface»', fs: [''], ms: ['+ roll(): int'] },
    ply: { k: 'class', x: 500, y: 470, w: 230, l: 'PlayerStrategy', sub: '«interface»', fs: [''], ms: ['+ choose_move(game): move'] },
    note: { k: 'text', x: 830, y: 470, w: 280, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: two classic board games, one design',
      p: ['**Snake & Ladder**: a 100-cell board; N players take turns rolling a die and moving; landing on a ladder’s foot climbs it, on a snake’s head slides down; first to reach 100 wins; variants: exact roll needed to finish, a six gives another turn, three sixes in a row forfeit the turn. **Tic-Tac-Toe**: an n × n grid, two players alternate placing X and O, the first to fill a row, column or diagonal wins, a full board is a draw; support a computer player.', 'The interviewer wants extensibility (new rules, new players) and testability (dice you can control), so design a small shared framework.'],
      c: ['key', 'Turn-based loop, pluggable rules, controllable dice, bot players, O(1) win checks, online safety.'],
      show: ['game', 'note'], o: { note: { t: 'SnakeLadder: roll → move → jump → win? · TicTacToe: place → win/draw?' } }, m: ['scope', 'two games', 'extensible'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['Shared: `TurnBasedGame` (players, turn index, status, the loop), `Player` (name + `PlayerStrategy`), `GameStatus` enum. Snake & Ladder: `Board` (size and a **single jump map**: snakes and ladders are both “cell A sends you to cell B”), `Dice` interface (`FairDice`, `SeededDice`, `FixedDice` for tests), rule objects for variants. Tic-Tac-Toe: `TicTacToe` with the grid and counters, `Mark` enum, strategies `HumanInput`, `RandomBot`, `MinimaxBot`.', 'Separate snake and ladder classes add nothing: they differ only in direction, which the map already encodes.'],
      c: ['tip', 'One jump map for snakes and ladders; Dice and PlayerStrategy as interfaces; a shared abstract game.'],
      add: ['sl', 'ttt', 'board', 'dice', 'ply'], f: [['sl', 'game', 'warn', 'extends'], ['ttt', 'game', 'warn', 'extends']], m: ['entities', 'jump map', 'strategies'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['SnakeLadderGame and TicTacToe **extend** TurnBasedGame. SnakeLadderGame **has 1** Board and **uses 1** Dice; it **has 2..∗** players and a position per player. TicTacToe **has 2** players and an n × n grid. Every Player **has 1** PlayerStrategy (human input, random bot, minimax bot). Rules for Snake & Ladder variants are a **list of rule objects** applied after each roll.', 'Dice and strategies are injected: tests pass `FixedDice([6, 6, 3])` and scripted players, so every scenario is reproducible.'],
      c: ['key', 'Games extend one loop; boards, dice and player strategies are injected collaborators.'],
      f: [['sl', 'game', 'warn', 'extends'], ['ttt', 'game', 'warn', 'extends'], ['sl', 'board', 'good', 'has 1'], ['sl', 'dice', 'dim', 'uses'], ['game', 'ply', 'acc2', 'players use']], m: ['injection', 'reproducible', 'rule list'] },
    { tag: 'CLASS DIAGRAM', n: 'Class diagram', h: 'Class diagram: the template method loop',
      p: ['`TurnBasedGame.play()` is a **template method**: `while not is_over(): make_move(current_player()); advance_turn()`, then return the winner. Subclasses implement `make_move` and `is_over`, and can override the hook `next_turn()` (Snake & Ladder: a six grants another turn). The loop, turn order and status handling are written once.', 'Snake & Ladder `make_move`: roll; apply rules (exact finish: if position + roll > 100, stay); move; `board.destination(cell)` follows a jump; check win. Tic-Tac-Toe `make_move`: ask the player’s strategy for a cell; validate it is empty; place; update counters; check win or draw.'],
      c: ['tip', 'play() = template method; make_move / is_over / next_turn are the steps and hooks.'],
      o: { game: { badge: 'template method' } }, table: [['Concern', 'Snake & Ladder', 'Tic-Tac-Toe'], ['Move source', 'Dice roll', 'Player strategy'], ['Board', '100 cells + jump map', 'n × n grid'], ['Win check', 'position == 100', 'Counters hit ±n'], ['Draw', 'No', 'Board full'], ['Extra turn', 'On a six (hook)', 'No']] },
    { tag: 'SEQUENCE', n: 'Sequence', h: 'Sequence: one Snake & Ladder turn',
      p: ['1) `play()` loop picks player Ana; 2) `dice.roll()` → 5; 3) rules check: Ana at 97 + 5 > 100 with exact-finish rule → no move; otherwise 4) new cell = 62 + 5 = 67; 5) `board.destination(67)` → ladder to 86; 6) if 86 == 100 → WON; 7) `next_turn()` → same player if the roll was 6 (and fewer than three sixes in a row), else the next player.', 'Every step is deterministic given the dice, so a scripted dice sequence reproduces any game in a unit test.'],
      c: ['key', 'roll → rules → move → jump → win check → next turn (hook for extra turns).'],
      f: [['sl', 'dice', 'acc2', '2 roll → 5'], ['sl', 'board', 'acc2', '5 destination(67) → 86'], ['sl', 'game', 'good', '7 next_turn()']], o: { note: { t: 'jumps = {67: 86, 98: 12, …}: ladder if B > A, snake if B < A' } }, m: ['sequence', 'deterministic', 'jump'] },
    { tag: 'PATTERN', n: 'O(1) win', h: 'Pattern and algorithm: Tic-Tac-Toe in O(1) per move',
      p: ['Scanning the board after every move costs O(n²). Instead keep counters: `rows[n]`, `cols[n]`, `diag`, `anti`. Player X adds +1, O adds −1. Placing at (r, c) updates `rows[r]`, `cols[c]`, `diag` if r == c, `anti` if r + c == n − 1; a counter reaching **+n** or **−n** means that line is complete. O(1) per move, O(n) memory.', 'Bots are **strategies**: `RandomBot`, and `MinimaxBot`, which searches the game tree (3 × 3 has at most 9! ≈ 362,880 move sequences; with memoisation only a few thousand positions) and never loses. Patterns: **Template Method** (loop), **Strategy** (dice, players, rules), optionally **State** (game status) and **Command** (moves, for undo and replays).'],
      c: ['tip', 'Counters per row/column/diagonal with ±1 per player: win when any counter hits ±n.'],
      o: { ttt: { badge: 'O(1) win check' }, ply: { badge: 'Minimax / Random / Human' } }, f: [['ttt', 'ply', 'acc2', 'choose_move']] },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency: online multiplayer rooms',
      p: ['Locally the loop is single-threaded. Online, each game is a **room** receiving moves from several network handlers at once. Guard each room’s state with **one lock**; a move is accepted only if it comes from the player whose turn it is and is valid (cell empty, game in progress), then the state changes and the move is broadcast (observer) after releasing the lock. Duplicate or late messages are rejected by a **move sequence number** (idempotency).', 'Dice rolls happen **server-side** (never trust a client’s roll). Rooms are independent, so the server scales by sharding rooms across workers.'],
      c: ['warn', 'One lock per room, turn + validity checks, sequence numbers against duplicates, server-side dice.'],
      o: { game: { badge: 'lock per room' }, note: { t: 'reject: not your turn · cell taken · stale move #' } } },
    { tag: 'CODE', n: 'Code', h: 'Code: both games on one framework',
      p: ['The code implements `TurnBasedGame` with the template-method loop and a `next_turn` hook, `SnakeLadderGame` with a jump map, exact-finish and six-gives-another-turn rules, injectable dice (`SeededDice`, `FixedDice`), and `TicTacToe` with O(1) counters, `RandomBot` and a memoised `MinimaxBot`. The demo plays a seeded Snake & Ladder game, a scripted turn showing a ladder, and 20 Tic-Tac-Toe games of minimax vs random (minimax never loses).', 'Java differences: an abstract class with a `final play()` method, enums for marks and status, `Random` with a seed injected for tests.'],
      c: ['tip', 'Open “Build it”: shared game loop, Snake & Ladder with rules, Tic-Tac-Toe with O(1) wins and a minimax bot.'],
      o: { note: { t: 'Java: abstract class TurnBasedGame { public final Player play() {...} }' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**New rules** as rule objects (three sixes forfeit, power-ups, multiple dice), **custom boards** loaded from config with validation (no jump onto another jump’s start, no cycles), **Connect Four** or **Gomoku** on the same framework (different win checks), **undo/replay** with Command objects, **spectators** via observers, **leaderboards** and **matchmaking** (now HLD).', 'Board validation is a good interview talking point: a snake at 99 to 1 and a ladder at 1 to 99 would create an infinite loop.'],
      c: ['key', 'Rules, boards and games plug into the same loop; validate boards against loops and conflicts.'],
      o: { note: { t: 'validate: jump starts ≠ 1 or 100, no chains, no cycles' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: Snake & Ladder and Tic-Tac-Toe',
      table: [['Concern', 'Design'], ['Game loop', 'Template method with hooks'], ['Snakes and ladders', 'One jump map (cell → cell)'], ['Variants', 'Rule objects (strategies)'], ['Randomness', 'Injected Dice (seeded/fixed for tests)'], ['Win check (TTT)', 'Row/col/diag counters, O(1)'], ['Bots', 'PlayerStrategy (random, minimax)'], ['Online', 'Room lock, turn validation, server dice']],
      c: ['key', 'A tiny framework (loop + strategies) makes both games short, testable and extensible.'],
      o: { note: { t: 'Patterns reused from m19: Template Method, Strategy, Command, Observer.' } } },
  ],
  code: { title: 'PYTHON 3.11 · TURN-BASED GAME FRAMEWORK: SNAKE & LADDER (RULES, DICE) + TIC-TAC-TOE (O(1) WIN, MINIMAX)', src: `from __future__ import annotations
import random
from abc import ABC, abstractmethod
from enum import Enum
from functools import lru_cache

class Status(Enum): IN_PROGRESS = 1; WON = 2; DRAW = 3

class TurnBasedGame(ABC):
    def __init__(self, players: list[str]):
        self.players, self.turn, self.status, self.winner = players, 0, Status.IN_PROGRESS, None
    def play(self, max_moves: int = 10_000) -> str | None:     # template method
        moves = 0
        while self.status is Status.IN_PROGRESS and moves < max_moves:
            again = self.make_move(self.players[self.turn]); moves += 1
            if self.status is Status.IN_PROGRESS: self.next_turn(again)
        return self.winner
    def next_turn(self, again: bool = False):                  # hook
        if not again: self.turn = (self.turn + 1) % len(self.players)
    @abstractmethod
    def make_move(self, player: str) -> bool: ...

class Dice(ABC):
    @abstractmethod
    def roll(self) -> int: ...
class SeededDice(Dice):
    def __init__(self, seed: int): self.r = random.Random(seed)
    def roll(self): return self.r.randint(1, 6)
class FixedDice(Dice):
    def __init__(self, rolls: list[int]): self.rolls = list(rolls)
    def roll(self): return self.rolls.pop(0)

class SnakeLadderGame(TurnBasedGame):
    def __init__(self, players, jumps: dict[int, int], dice: Dice, size: int = 100, exact_finish=True, six_again=True):
        super().__init__(players)
        if any(a in (1, size) or a in jumps.values() for a in jumps): raise ValueError("invalid board: chained or edge jumps")
        self.jumps, self.dice, self.size, self.exact, self.six_again = jumps, dice, size, exact_finish, six_again
        self.pos = {p: 1 for p in players}; self.sixes = 0; self.log: list[str] = []
    def make_move(self, player):
        roll = self.dice.roll(); cur = self.pos[player]; target = cur + roll
        if target > self.size:
            target = cur if self.exact else self.size
        dest = self.jumps.get(target, target)
        kind = "ladder" if dest > target else "snake" if dest < target else ""
        self.pos[player] = dest; self.log.append(f"{player} rolls {roll}: {cur} -> {target}" + (f" ({kind} to {dest})" if kind else ""))
        if dest == self.size: self.status, self.winner = Status.WON, player; return False
        self.sixes = self.sixes + 1 if roll == 6 else 0
        if self.sixes == 3: self.sixes = 0; return False          # three sixes: turn ends
        return self.six_again and roll == 6

class TicTacToe(TurnBasedGame):
    def __init__(self, players: list[str], strategies: dict[str, object], n: int = 3):
        super().__init__(players); self.n, self.strategies = n, strategies
        self.grid = [[None] * n for _ in range(n)]
        self.rows, self.cols, self.diag, self.anti, self.filled = [0] * n, [0] * n, 0, 0, 0
    def empty(self) -> list[tuple[int, int]]: return [(r, c) for r in range(self.n) for c in range(self.n) if self.grid[r][c] is None]
    def place(self, player: str, r: int, c: int):
        if self.grid[r][c] is not None: raise ValueError("cell taken")
        v = 1 if player == self.players[0] else -1; n = self.n
        self.grid[r][c] = player; self.filled += 1
        self.rows[r] += v; self.cols[c] += v
        if r == c: self.diag += v
        if r + c == n - 1: self.anti += v
        if n in (abs(self.rows[r]), abs(self.cols[c]), abs(self.diag), abs(self.anti)):   # O(1) win check
            self.status, self.winner = Status.WON, player
        elif self.filled == n * n: self.status = Status.DRAW
    def make_move(self, player):
        r, c = self.strategies[player].choose(self, player); self.place(player, r, c); return False

class RandomBot:
    def __init__(self, seed: int): self.r = random.Random(seed)
    def choose(self, g: TicTacToe, me: str): return self.r.choice(g.empty())

class MinimaxBot:
    def choose(self, g: TicTacToe, me: str):
        other = g.players[1] if me == g.players[0] else g.players[0]
        board = tuple(tuple(row) for row in g.grid)
        @lru_cache(maxsize=None)
        def score(b, turn) -> int:
            lines = [list(b[i]) for i in range(3)] + [[b[i][j] for i in range(3)] for j in range(3)]
            lines += [[b[i][i] for i in range(3)], [b[i][2 - i] for i in range(3)]]
            for ln in lines:
                if ln[0] is not None and ln.count(ln[0]) == 3: return 1 if ln[0] == me else -1
            cells = [(i, j) for i in range(3) for j in range(3) if b[i][j] is None]
            if not cells: return 0
            results = [score(tuple(tuple(turn if (x, y) == (i, j) else b[x][y] for y in range(3)) for x in range(3)),
                             other if turn == me else me) for i, j in cells]
            return max(results) if turn == me else min(results)
        cells = g.empty()
        return max(cells, key=lambda ij: score(tuple(tuple(me if (x, y) == ij else board[x][y] for y in range(3)) for x in range(3)), other))

if __name__ == "__main__":
    jumps = {4: 25, 13: 46, 33: 49, 42: 63, 50: 69, 62: 81, 74: 92, 27: 5, 40: 3, 43: 18, 54: 31, 66: 45, 76: 58, 89: 53, 99: 41}
    g = SnakeLadderGame(["Ana", "Bo", "Cy"], jumps, SeededDice(7))
    print("snake & ladder winner:", g.play(), "after", len(g.log), "moves")
    t = SnakeLadderGame(["Ana", "Bo"], jumps, FixedDice([3, 6, 2])); t.make_move("Ana"); print(t.log[-1])
    results = {"minimax": 0, "random": 0, "draw": 0}
    for seed in range(20):
        first = ["minimax", "random"] if seed % 2 == 0 else ["random", "minimax"]
        ttt = TicTacToe(first, {"minimax": MinimaxBot(), "random": RandomBot(seed)})
        w = ttt.play(); results[w or "draw"] += 1
    print("tic-tac-toe, 20 games:", results)` },
  quiz: [
    ['Why model snakes and ladders as one jump map?', ['Speed only', 'Both just send a player from one cell to another; direction is implied by the destination', 'Python requires dicts', 'To hide snakes'], 1, 'Same behaviour.'],
    ['How does the counter technique check a Tic-Tac-Toe win in O(1)?', ['Scanning the board', 'Each move updates its row, column and diagonal counters (+1/−1); a counter reaching ±n is a win', 'Random checks', 'Minimax'], 1, 'Counters.'],
    ['Why inject the Dice into the game?', ['To cheat', 'So tests can use fixed or seeded dice and reproduce any scenario', 'For speed', 'It is required by Python'], 1, 'Testability.'],
  ],
},

'lld-chess': {
  min: 28, ref: 'GoF Strategy, Command, Template Method · polymorphism over type switches · common machine-coding round',
  learn: ['Model board, pieces, moves and game state with clear responsibilities', 'Use polymorphism for piece movement instead of a giant switch on piece type', 'Validate moves in two phases: pseudo-legal generation, then “doesn’t leave own king in check”', 'Detect check, checkmate and stalemate, and support undo with move commands', 'Discuss special moves, notation, clocks and online play as extensions'],
  met: ['Concern', 'Design', 'Pattern'],
  nodes: {
    game: { k: 'class', x: 500, y: 90, w: 270, l: 'Game', fs: ['- board: Board', '- turn: Color', '- history: list[Move]', '- status: Status'], ms: ['+ move(from, to)', '+ undo()', '+ legal_moves(color)'] },
    board: { k: 'class', x: 160, y: 110, w: 220, l: 'Board', fs: ['- grid: 8×8 Piece | None'], ms: ['+ at(sq)', '+ king_square(color)', '+ attacked(sq, by)'] },
    piece: { k: 'class', x: 500, y: 320, w: 250, l: 'Piece', sub: '«abstract»', fs: ['- color: Color'], ms: ['+ pseudo_moves(board, sq)', '+ symbol'] },
    slide: { k: 'class', x: 180, y: 330, w: 210, l: 'SlidingPiece', sub: '«abstract»', fs: ['- directions'], ms: ['+ pseudo_moves: rays'] },
    rbq: { k: 'chips', x: 180, y: 470, w: 260, l: 'SLIDERS', c: ['Rook', 'Bishop', 'Queen'] },
    jump: { k: 'chips', x: 820, y: 330, w: 260, l: 'STEPPERS', c: ['Knight', 'King', 'Pawn'] },
    move: { k: 'class', x: 820, y: 110, w: 230, l: 'Move', sub: 'command', fs: ['- frm, to, piece', '- captured, promotion'], ms: ['+ apply(board)', '+ revert(board)'] },
    note: { k: 'text', x: 600, y: 470, w: 320, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Requirements: a playable chess game',
      p: ['Two players alternate moves on an 8 × 8 board; each piece type moves by its own rules; a move is **legal** only if it doesn’t leave the mover’s own king in check; the game ends in **checkmate** (in check, no legal moves), **stalemate** (not in check, no legal moves), resignation or a draw. Support **pawn promotion**, **move history** with **undo**, and printing the board. Castling, en passant, the fifty-move rule and threefold repetition are listed as extensions (say so explicitly).', 'This round tests polymorphism and validation logic more than patterns: keep the model clean and the rules in the right places.'],
      c: ['key', 'Turns, per-piece movement, legality = own king not in check, checkmate/stalemate, promotion, undo.'],
      show: ['game', 'note'], o: { note: { t: 'game.move("e2", "e4") · game.undo() · status: CHECKMATE' } }, m: ['scope', 'legality', 'end states'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Entities',
      p: ['`Game` (turn, status, history, facade for players), `Board` (8 × 8 grid, lookups, `attacked(square, by_color)`), `Piece` (abstract: colour, symbol, `pseudo_moves(board, square)`), concrete `King`, `Queen`, `Rook`, `Bishop`, `Knight`, `Pawn`, an intermediate `SlidingPiece` for rook, bishop and queen (they differ only in directions), `Move` (from, to, piece, captured piece, promotion: a command that can apply and revert itself), enums `Color` and `Status`, and `Player` (human or engine strategy).', 'Squares are (row, col) tuples internally; algebraic notation (“e4”) is parsed at the edge.'],
      c: ['tip', 'Game, Board, abstract Piece + 6 subclasses (sliders share code), Move as a command, Color/Status enums.'],
      add: ['board', 'piece', 'slide', 'rbq', 'jump', 'move'], f: [['slide', 'piece', 'warn', 'extends'], ['rbq', 'slide', 'warn', 'extends'], ['jump', 'piece', 'warn', 'extends']], m: ['entities', 'polymorphism', 'move command'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Relationships',
      p: ['Game **has 1** Board and **0..∗** Moves (history). Board **has 0..32** Pieces placed on squares. Each Piece **knows** its colour but **not** its square (the board owns placement, so moving a piece is a board operation and pieces stay immutable-ish). Rook, Bishop and Queen **extend** SlidingPiece; Knight, King and Pawn **extend** Piece directly. Move **refers to** the moved piece and any captured piece so it can be reverted.', 'Here inheritance is appropriate: a genuine is-a hierarchy where every piece honours the same contract (`pseudo_moves`), satisfying LSP.'],
      c: ['key', 'Board owns placement; pieces only generate moves; a real is-a hierarchy (LSP holds).'],
      f: [['game', 'board', 'good', 'has 1'], ['game', 'move', 'acc2', 'history 0..∗'], ['board', 'piece', 'good', 'has 0..32'], ['slide', 'piece', 'warn', 'extends'], ['jump', 'piece', 'warn', 'extends']], m: ['ownership', 'is-a', 'LSP'] },
    { tag: 'CLASS DIAGRAM', n: 'Move generation', h: 'Class diagram: polymorphic move generation',
      p: ['Each piece answers `pseudo_moves(board, square)`: squares it could move to by its movement rules, ignoring checks. **SlidingPiece** walks rays in its directions until the board edge, stopping before a friendly piece and after capturing an enemy: Rook = 4 orthogonal, Bishop = 4 diagonal, Queen = all 8. **Knight** has 8 L-shaped offsets; **King** 8 one-step offsets; **Pawn** moves forward one (two from its start rank) if empty, captures diagonally, and promotes on the last rank.', 'No `if piece.type == "rook"` anywhere: adding a fairy piece (say an Archbishop = bishop + knight) is a new class.'],
      c: ['tip', 'Sliders walk rays; steppers use offset lists; pawns special-case direction, double step, captures and promotion.'],
      table: [['Piece', 'Movement', 'Implementation'], ['Rook', '4 orthogonal rays', 'SlidingPiece directions'], ['Bishop', '4 diagonal rays', 'SlidingPiece directions'], ['Queen', '8 rays', 'SlidingPiece directions'], ['Knight', '8 L-jumps', 'Offset list'], ['King', '8 single steps', 'Offset list'], ['Pawn', 'Forward 1/2, diagonal capture, promote', 'Custom']], o: { rbq: { hl: [0, 1, 2] } } },
    { tag: 'SEQUENCE', n: 'Validation', h: 'Sequence: validating and making a move',
      p: ['1) `game.move("e2", "e4")` parses squares; 2) checks a piece of the side to move is on e2; 3) asks it for `pseudo_moves`; 4) e4 must be among them; 5) creates `Move(e2, e4, piece, captured=None)` and **applies** it to the board; 6) asks `board.attacked(own_king_square, by=opponent)`; 7) if the king is attacked, **reverts** the move and rejects it as illegal; 8) otherwise records it in history, flips the turn and 9) updates the status: does the opponent have any legal move? If not: checkmate if their king is attacked, else stalemate.', 'Two-phase validation (pseudo-legal, then king safety by make–test–unmake) handles pins, discovered checks and moving into check uniformly.'],
      c: ['key', 'Pseudo-legal check → apply → is my king attacked? → revert if so → record, flip turn, update status.'],
      f: [['game', 'piece', 'acc2', '3 pseudo_moves'], ['game', 'move', 'acc2', '5 apply'], ['game', 'board', 'warn', '6 attacked(king)?'], ['move', 'board', 'dim', '7 revert if illegal']], m: ['two-phase', 'make-test-unmake', 'pins handled'] },
    { tag: 'PATTERN', n: 'Patterns', h: 'Patterns',
      p: ['**Polymorphism / Template Method**: `Piece.pseudo_moves` is the shared contract; `SlidingPiece` implements the ray-walking algorithm once, parameterised by directions. **Command**: `Move.apply` / `revert` gives undo, redo, the make–test–unmake validation trick and replays from history. **Strategy**: players (human input, random engine, minimax engine) choose moves through one interface. **Observer**: UI and clocks react to moves. **Factory**: set up the initial position (or from FEN notation).', 'Avoid a `Piece` holding a back-reference to the board and its own square: it creates two sources of truth.'],
      c: ['tip', 'Polymorphic pieces, Move commands (undo + validation), player strategies, observers for UI/clock.'],
      o: { move: { badge: 'Command' }, piece: { badge: 'polymorphic' }, note: { t: 'Engine = Strategy: minimax / alpha-beta over legal_moves()' } } },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency: games, clocks and engines',
      p: ['A single game is sequential by nature, but online servers handle many games, and each game has concurrent inputs: two players’ connections, a **chess clock** ticking, resignations, draw offers. Protect each game with **one lock**; validate the turn and the move inside it; the clock is checked against monotonic time when a move arrives (and by a timer for flag falls), so time-outs and moves can’t race.', 'An engine searching moves in the background works on a **copy** of the board (or an immutable position), never the live game state, then submits its move through the same validated path.'],
      c: ['warn', 'One lock per game; clocks via monotonic time; engines search on copies and submit through validation.'],
      o: { game: { badge: 'lock per game' }, note: { t: 'engine thinks on board.copy(); live board changes only via game.move()' } } },
    { tag: 'CODE', n: 'Code', h: 'Code',
      p: ['The code implements `Color`, `Piece` with `SlidingPiece` (Rook, Bishop, Queen), `Knight`, `King` and `Pawn` (double step, captures, promotion to queen), a `Board` with `attacked`, `Move` commands with apply/revert, and a `Game` with two-phase legality, undo, check, checkmate and stalemate detection. The demo plays the fastest checkmate (fool’s mate), shows an illegal move that would expose the king being rejected, and undoes a move.', 'Java differences: `abstract class Piece` with `List<Square> pseudoMoves(Board b, Square s)`, enums with symbols, and records for `Move`.'],
      c: ['tip', 'Open “Build it”: polymorphic pieces, two-phase legal moves, checkmate/stalemate and undo via commands.'],
      o: { note: { t: 'fool’s mate: f3 e5 g4 Qh4# — checkmate in 2' } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Extensions',
      p: ['**Castling** (king and rook unmoved, squares between empty and not attacked: needs moved flags), **en passant** (needs the last move), **promotion choice** (a strategy asking the player), **draw rules** (fifty-move counter, threefold repetition via position hashing: Zobrist keys), **notation** (SAN/PGN import and export, FEN positions), **chess clocks** (increment, delay), **engines** (minimax with alpha-beta and evaluation functions), and **online play** (rooms, matchmaking, ratings: now HLD).', 'Each special move is handled inside pseudo-move generation plus extra state on the game (moved flags, en passant square), keeping the validation pipeline unchanged.'],
      c: ['key', 'Special moves add state (moved flags, en passant square) but reuse the same two-phase validation.'],
      o: { note: { t: 'Zobrist hashing for repetition detection' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: chess',
      table: [['Concern', 'Design', 'Pattern'], ['Movement rules', 'pseudo_moves per piece; sliders share rays', 'Polymorphism / template'], ['Legality', 'Apply → king attacked? → revert', 'Command (make–test–unmake)'], ['End states', 'No legal moves: mate if in check, else stalemate', 'Game status'], ['Undo / replay', 'Move history of commands', 'Command'], ['Players', 'Human or engine', 'Strategy'], ['UI / clocks', 'React to moves', 'Observer'], ['Online', 'Lock per game, engines on copies', 'Monitor']],
      c: ['key', 'Polymorphic pieces + reversible move commands make legality, mate detection and undo straightforward.'],
      o: { note: { t: 'Patterns reused from m19: Strategy, Command, Template Method, Observer.' } } },
  ],
  code: { title: 'PYTHON 3.11 · CHESS: POLYMORPHIC PIECES, TWO-PHASE LEGAL MOVES, CHECKMATE/STALEMATE, UNDO VIA MOVE COMMANDS', src: `from __future__ import annotations
from abc import ABC, abstractmethod
from dataclasses import dataclass
from enum import Enum

class Color(Enum):
    WHITE = 1; BLACK = -1
    @property
    def other(self) -> Color: return Color.BLACK if self is Color.WHITE else Color.WHITE

Sq = tuple[int, int]                                   # (row 0..7 from white's side, col 0..7)
def inside(r: int, c: int) -> bool: return 0 <= r < 8 and 0 <= c < 8

class Piece(ABC):
    symbol = "?"
    def __init__(self, color: Color): self.color = color
    def __repr__(self): return self.symbol.upper() if self.color is Color.WHITE else self.symbol
    @abstractmethod
    def pseudo_moves(self, b: Board, s: Sq) -> list[Sq]: ...

class SlidingPiece(Piece):
    dirs: tuple[Sq, ...] = ()
    def pseudo_moves(self, b, s):
        out = []
        for dr, dc in self.dirs:                         # walk each ray
            r, c = s[0] + dr, s[1] + dc
            while inside(r, c):
                p = b.at((r, c))
                if p is None: out.append((r, c))
                else:
                    if p.color is not self.color: out.append((r, c))
                    break
                r, c = r + dr, c + dc
        return out
class Rook(SlidingPiece): symbol, dirs = "r", ((1, 0), (-1, 0), (0, 1), (0, -1))
class Bishop(SlidingPiece): symbol, dirs = "b", ((1, 1), (1, -1), (-1, 1), (-1, -1))
class Queen(SlidingPiece): symbol, dirs = "q", Rook.dirs + Bishop.dirs

class Stepper(Piece):
    offsets: tuple[Sq, ...] = ()
    def pseudo_moves(self, b, s):
        return [(s[0] + dr, s[1] + dc) for dr, dc in self.offsets if inside(s[0] + dr, s[1] + dc)
                and (b.at((s[0] + dr, s[1] + dc)) is None or b.at((s[0] + dr, s[1] + dc)).color is not self.color)]
class Knight(Stepper): symbol, offsets = "n", ((1, 2), (2, 1), (-1, 2), (-2, 1), (1, -2), (2, -1), (-1, -2), (-2, -1))
class King(Stepper): symbol, offsets = "k", Queen.dirs

class Pawn(Piece):
    symbol = "p"
    def pseudo_moves(self, b, s):
        d, (r, c) = self.color.value, s; out = []
        if inside(r + d, c) and b.at((r + d, c)) is None:
            out.append((r + d, c))
            start = 1 if self.color is Color.WHITE else 6
            if r == start and b.at((r + 2 * d, c)) is None: out.append((r + 2 * d, c))
        for dc in (-1, 1):
            t = (r + d, c + dc)
            if inside(*t) and b.at(t) is not None and b.at(t).color is not self.color: out.append(t)
        return out

class Board:
    def __init__(self):
        self.grid: list[list[Piece | None]] = [[None] * 8 for _ in range(8)]
        back = [Rook, Knight, Bishop, Queen, King, Bishop, Knight, Rook]
        for c, cls in enumerate(back):
            self.grid[0][c], self.grid[7][c] = cls(Color.WHITE), cls(Color.BLACK)
            self.grid[1][c], self.grid[6][c] = Pawn(Color.WHITE), Pawn(Color.BLACK)
    def at(self, s: Sq) -> Piece | None: return self.grid[s[0]][s[1]]
    def pieces(self, color: Color):
        return [((r, c), p) for r in range(8) for c in range(8) if (p := self.grid[r][c]) and p.color is color]
    def king_square(self, color: Color) -> Sq: return next(s for s, p in self.pieces(color) if isinstance(p, King))
    def attacked(self, s: Sq, by: Color) -> bool: return any(s in p.pseudo_moves(self, f) for f, p in self.pieces(by))

@dataclass
class Move:                                            # command: can apply and revert itself
    frm: Sq; to: Sq; piece: Piece; captured: Piece | None = None; promoted: Piece | None = None
    def apply(self, b: Board):
        self.captured = b.at(self.to); b.grid[self.frm[0]][self.frm[1]] = None
        last = 7 if self.piece.color is Color.WHITE else 0
        if isinstance(self.piece, Pawn) and self.to[0] == last: self.promoted = Queen(self.piece.color)
        b.grid[self.to[0]][self.to[1]] = self.promoted or self.piece
    def revert(self, b: Board):
        b.grid[self.frm[0]][self.frm[1]] = self.piece; b.grid[self.to[0]][self.to[1]] = self.captured

class Illegal(Exception): ...

class Game:
    def __init__(self): self.board, self.turn, self.history, self.status = Board(), Color.WHITE, [], "IN_PROGRESS"
    @staticmethod
    def sq(a: str) -> Sq: return int(a[1]) - 1, "abcdefgh".index(a[0])
    def _safe(self, m: Move, color: Color) -> bool:    # make - test - unmake
        m.apply(self.board); ok = not self.board.attacked(self.board.king_square(color), color.other); m.revert(self.board)
        return ok
    def legal_moves(self, color: Color) -> list[Move]:
        return [m for f, p in self.board.pieces(color) for t in p.pseudo_moves(self.board, f) if self._safe(m := Move(f, t, p), color)]
    def move(self, a: str, b: str) -> str:
        f, t = self.sq(a), self.sq(b); p = self.board.at(f)
        if self.status != "IN_PROGRESS": raise Illegal("game over")
        if p is None or p.color is not self.turn: raise Illegal(f"no {self.turn.name} piece on {a}")
        if t not in p.pseudo_moves(self.board, f): raise Illegal(f"{p!r} cannot move {a}-{b}")
        m = Move(f, t, p)
        if not self._safe(m, self.turn): raise Illegal(f"{a}-{b} leaves the king in check")
        m.apply(self.board); self.history.append(m); self.turn = self.turn.other
        in_check = self.board.attacked(self.board.king_square(self.turn), self.turn.other)
        if not self.legal_moves(self.turn): self.status = "CHECKMATE" if in_check else "STALEMATE"
        return self.status + (" (check)" if in_check and self.status == "IN_PROGRESS" else "")
    def undo(self):
        m = self.history.pop(); m.revert(self.board); self.turn = self.turn.other; self.status = "IN_PROGRESS"

if __name__ == "__main__":
    g = Game()
    print("white legal moves at start:", len(g.legal_moves(Color.WHITE)))     # 20
    for a, b in [("f2", "f3"), ("e7", "e5"), ("g2", "g4"), ("d8", "h4")]: res = g.move(a, b)
    print("fool's mate ->", res)
    g.undo(); print("after undo:", g.status, "| black to move again:", g.turn is Color.BLACK)
    g2 = Game()
    for a, b in [("e2", "e4"), ("f7", "f5")]: g2.move(a, b)
    print("Qh5:", g2.move("d1", "h5"))                     # check along h5-g6-e8
    try: g2.move("a7", "a6")
    except Illegal as e: print("rejected:", e)
    print("block with g6:", g2.move("g7", "g6"))
    g3 = Game()
    for a, b in [("e2", "e4"), ("e7", "e5"), ("d1", "h5"), ("b8", "c6"), ("f1", "c4"), ("g8", "f6")]: g3.move(a, b)
    print("scholar's mate ->", g3.move("h5", "f7"))` },
  quiz: [
    ['Why give each piece its own pseudo_moves method?', ['Speed', 'Polymorphism replaces a giant switch on piece type and makes new pieces new classes', 'Python requires it', 'For undo'], 1, 'Polymorphism.'],
    ['How do you reject moves that leave your own king in check?', ['Ignore them', 'Apply the move, test whether the king is attacked, then revert (make–test–unmake)', 'Ask the opponent', 'Only check king moves'], 1, 'Two-phase validation.'],
    ['No legal moves and the king is not in check means…', ['Checkmate', 'Stalemate', 'Check', 'Resignation'], 1, 'Stalemate.'],
  ],
},

};
