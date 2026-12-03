// Module 19 · LLD Foundations. Original walkthroughs; books cited as further reading.
export default {
'lld-interview-framework': {
  min: 22, ref: 'Martin, Clean Architecture ch.7–14 (design principles) · GoF Design Patterns ch.1 (how patterns solve design problems)',
  learn: ['Know what a low-level design (LLD) or machine-coding round is really testing', 'Turn vague requirements into a crisp scope and a list of use cases', 'Find entities, relationships and responsibilities from nouns and verbs', 'Sketch a class diagram and a sequence diagram before coding', 'Write clean, extensible, thread-aware code and talk through extensions'],
  met: ['Phase', 'Output', 'Time'],
  nodes: {
    svc: { k: 'class', x: 500, y: 90, w: 230, l: 'TaskService', fs: ['- repo: TaskRepository', '- notifier: Notifier'], ms: ['+ create(title, owner, due)', '+ move(id, status)', '+ search(tag)'] },
    task: { k: 'class', x: 230, y: 330, w: 210, l: 'Task', fs: ['- id: int', '- title: str', '- status: Status', '- due: datetime'], ms: ['+ move_to(status)', '+ add_tag(tag)'] },
    user: { k: 'class', x: 70, y: 110, w: 130, l: 'User', fs: ['- id: int', '- name: str'], ms: [''] },
    st: { k: 'class', x: 500, y: 330, w: 170, l: 'Status', sub: '«enum»', fs: ['TODO', 'IN_PROGRESS', 'DONE'], ms: ['+ can_move_to(s)'] },
    repo: { k: 'class', x: 830, y: 120, w: 220, l: 'TaskRepository', sub: '«interface»', fs: [''], ms: ['+ save(task)', '+ get(id): Task', '+ by_tag(tag): list'] },
    ntf: { k: 'class', x: 830, y: 330, w: 200, l: 'Notifier', sub: '«interface»', fs: [''], ms: ['+ notify(user, msg)'] },
    note: { k: 'text', x: 500, y: 480, w: 420, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'CONCEPT', n: 'What is tested', h: 'What an LLD round is really testing',
      p: ['A **high-level design** round asks how systems fit together at scale (services, databases, queues). A **low-level design** (LLD) or **machine-coding** round zooms into one component: the classes, interfaces, data structures and code that implement a feature. Typical prompts: parking lot, elevator, vending machine, Splitwise, rate limiter, LRU cache.', 'Interviewers grade five things: **clarifying requirements**, **object modelling** (right entities and responsibilities), **design principles** (SOLID, composition, patterns where they fit, not everywhere), **working, readable code**, and **extensibility and concurrency awareness** (“what if two gates issue tickets at once?”).'],
      c: ['key', 'LLD = classes, interfaces and code for one component. Graded on scope, modelling, principles, working code and extensibility.'],
      show: ['note'], o: { note: { t: 'Running example: design a task manager (create, assign, move status, tag, remind).' } }, m: ['LLD', 'classes + code', 'not boxes + arrows'] },
    { tag: 'REQUIREMENTS', n: 'Requirements', h: 'Step 1: clarify scope (5 minutes)',
      p: ['Never start coding from the one-line prompt. Ask about **actors** (who uses it?), **core use cases**, **constraints** and what is **out of scope**. For the task manager: users create tasks with a title, owner and due date; tasks move through statuses (TODO → IN_PROGRESS → DONE, no skipping back from DONE); tasks have tags and can be searched by tag; owners are notified when a task is assigned or due.', 'Write the agreed list down and confirm it. Also ask: in-memory or persistent? single process or concurrent access? Typical answer: in-memory, but design so storage can change, and make it safe for concurrent requests.'],
      c: ['tip', 'Actors, use cases, rules, out-of-scope, and the two magic questions: persistence? concurrency?'],
      table: [['Use case', 'Rule'], ['Create task', 'Title, owner, due date required'], ['Move status', 'TODO → IN_PROGRESS → DONE only'], ['Tag + search', 'Many tags per task'], ['Notify', 'On assignment and when due']],
      o: { note: { t: 'Out of scope: UI, auth, recurring tasks (mention as extensions).' } }, m: ['scope', 'use cases', 'rules'] },
    { tag: 'ENTITIES', n: 'Entities', h: 'Step 2: entities from nouns, behaviour from verbs',
      p: ['Underline the **nouns** in the requirements: user, task, status, tag, due date, notification. Nouns with identity and behaviour become **classes** (User, Task); fixed sets of values become **enums** (Status); simple values become fields (title, due date, tags as strings). Underline the **verbs**: create, move, tag, search, notify. Each verb becomes a method on the class that owns the data it needs (**information expert**).', 'Add a **service** class (TaskService) to orchestrate use cases, and **interfaces** for things likely to change: storage (TaskRepository) and delivery (Notifier).'],
      c: ['key', 'Nouns → classes/enums/fields; verbs → methods on the class that owns the data; volatile parts → interfaces.'],
      show: ['task', 'user', 'st', 'note'], o: { note: { t: 'Nouns: user, task, status, tag · Verbs: create, move, tag, search, notify' } }, m: ['nouns', 'verbs', 'expert'] },
    { tag: 'RELATIONSHIPS', n: 'Relationships', h: 'Step 3: relationships and multiplicity',
      p: ['A Task **has** one owner (User), one Status and many tags. The TaskService **uses** a TaskRepository and a Notifier through their interfaces (dependency inversion). Concrete InMemoryRepository and EmailNotifier **implement** those interfaces.', 'State multiplicities explicitly: User 1 — 0..∗ Task, Task 1 — 0..∗ tags. Prefer **composition** (a task owns its tag set) and **association** by id across aggregates (a task stores `owner_id`, not a deep object graph), which keeps objects small and easy to persist.'],
      c: ['tip', 'Name every arrow (“has 1..∗”, “uses”, “implements”) and give multiplicities.'],
      add: ['svc', 'repo', 'ntf'], f: [['user', 'task', 'acc2', 'owns 0..∗'], ['task', 'st', 'acc2', 'has 1'], ['svc', 'repo', 'good', 'uses'], ['svc', 'ntf', 'good', 'uses'], ['svc', 'task', 'dim', 'creates']], m: ['has / uses', 'multiplicity', 'by id'] },
    { tag: 'CLASS DIAGRAM', n: 'Class diagram', h: 'Step 4: the class diagram',
      p: ['Draw it with fields and key methods only; private fields with `-`, public methods with `+`. The diagram is a conversation tool: walk the interviewer through it and invite changes before code exists.', 'Check it against the principles: each class has one reason to change (Task: task rules; TaskService: orchestration; repository: storage); high-level policy (TaskService) depends on abstractions, not on concrete storage; the Status enum owns the transition rule, so no `if status == …` chains are scattered around.'],
      c: ['key', 'Fields + key methods, interfaces marked «interface», enums for fixed sets; validate against SRP and DIP.'],
      o: { svc: { badge: 'orchestrates' }, st: { badge: 'owns rules' }, note: { t: 'Diagram first: cheap to change, shows your thinking.' } }, f: [['user', 'task', 'acc2', 'owns 0..∗'], ['task', 'st', 'acc2', 'has 1'], ['svc', 'repo', 'good', 'uses'], ['svc', 'ntf', 'good', 'uses'], ['svc', 'task', 'dim', 'creates']] },
    { tag: 'SEQUENCE', n: 'Sequence', h: 'Step 5: a sequence for the key use case',
      p: ['Trace one use case through the objects with numbered calls. “Move task 7 to IN_PROGRESS”: 1) client calls `TaskService.move(7, IN_PROGRESS)`; 2) service calls `repo.get(7)`; 3) service calls `task.move_to(IN_PROGRESS)`, which asks `Status.can_move_to` and raises if illegal; 4) service calls `repo.save(task)`; 5) service calls `notifier.notify(owner, …)`.', 'Sequence diagrams expose missing methods and wrong ownership early: if step 3 needed data the Task doesn’t have, the responsibility is in the wrong place.'],
      c: ['tip', 'Numbered calls reveal missing methods and misplaced responsibilities before you write code.'],
      f: [['svc', 'repo', 'acc2', '2 get(7)'], ['svc', 'task', 'acc2', '3 move_to'], ['task', 'st', 'acc2', '3a can_move_to'], ['svc', 'repo', 'good', '4 save'], ['svc', 'ntf', 'good', '5 notify']], o: { svc: { badge: '1 move(7, IN_PROGRESS)' }, st: { badge: null } }, m: ['sequence', 'numbered calls', 'ownership'] },
    { tag: 'PATTERN', n: 'Patterns', h: 'Step 6: apply patterns where they remove pain',
      p: ['Use a pattern only when you can name the change it absorbs. **Strategy**: notification channels (email, Slack, push) behind `Notifier`. **Repository**: storage behind `TaskRepository`, swappable for a database. **State** (lightweight, as an enum with a transition table): legal status moves in one place. **Observer**: listeners notified on task events, if several features react to changes.', 'Say the trade-off: patterns add indirection; for a two-line rule an `if` is fine. Each pattern is taught once in the next lessons (creational, structural, behavioural) and reused through the LLD modules; the Python idioms are covered in [Dunder Module 09](https://pranav-sri-vasthav-tenali-gnana.github.io/learn-python/#/dp-intro/1).'],
      c: ['key', 'Pattern = named solution for a named change. Strategy for channels, Repository for storage, State for transitions.'],
      o: { ntf: { badge: 'Strategy' }, repo: { badge: 'Repository' }, st: { badge: 'State table' }, svc: { badge: null } }, f: [] },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Step 7: make shared state safe',
      p: ['Ask what is shared between threads: the repository’s dictionary and the id counter. Two requests creating tasks at once must not get the same id; two requests moving the same task must not interleave read–check–write. Guard the repository with a **lock** (or per-task locks for finer granularity) and make `move` atomic: get, validate, save under the lock.', 'In Java you would reach for `ConcurrentHashMap`, `AtomicInteger` and `synchronized` or `ReentrantLock`; in Python, `threading.Lock` and `itertools.count()` guarded by the lock (CPython’s GIL does not make compound operations atomic).'],
      c: ['warn', 'Find the shared mutable state; make read–check–write sequences atomic. The GIL does not do this for you.'],
      o: { repo: { badge: 'Lock' }, ntf: { badge: null }, st: { badge: null }, note: { t: 'Atomic: get → validate → save under one lock' } } },
    { tag: 'CODE', n: 'Code', h: 'Step 8: write the code in layers',
      p: ['Code in the order of the diagram: enums and value types, entities with their rules, interfaces, simple implementations, the service, then a tiny `__main__` demo that exercises every use case. Keep functions short, names domain-specific, and validation at the boundaries. Run it; a working demo beats a perfect sketch.', 'Python specifics: `@dataclass` for entities, `Enum` for statuses, `ABC` + `@abstractmethod` (or `Protocol`) for interfaces, type hints everywhere. Java differences: interfaces are a language keyword, fields are private with getters, and enums can hold the transition table as methods.'],
      c: ['tip', 'Enums → entities → interfaces → implementations → service → demo. Run it before you polish it.'],
      o: { note: { t: 'Open “Build it” for the complete runnable task manager.' }, repo: { badge: null } } },
    { tag: 'EXTENSIONS', n: 'Extensions', h: 'Step 9: extensions and trade-offs',
      p: ['Close by showing the design bends without breaking: **persistence** (a SqlTaskRepository implements the same interface); **new channel** (SlackNotifier); **recurring tasks** (a RecurrenceRule strategy); **undo** (Command objects recording moves); **audit log** (an Observer on task events). Each lands as a new class, not edits to existing ones: the open–closed principle in action.', 'Also discuss scale limits honestly: a single lock serialises writes (fine for thousands per second; use per-task locks or a database for more).'],
      c: ['key', 'Show each extension as a new class behind an existing interface; be honest about concurrency limits.'],
      o: { note: { t: 'Extensions: SqlTaskRepository · SlackNotifier · RecurrenceRule · MoveCommand (undo)' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: a 45-minute LLD plan',
      table: [['Phase', 'Output', 'Time'], ['Requirements', 'Use cases, rules, out of scope', '5 min'], ['Entities + relationships', 'Nouns → classes, verbs → methods', '5 min'], ['Class + sequence diagrams', 'Interfaces, enums, numbered calls', '8 min'], ['Patterns + concurrency', 'Named changes absorbed; locks', '5 min'], ['Code', 'Runnable, layered, demo', '17 min'], ['Extensions', 'New classes, trade-offs', '5 min']],
      c: ['key', 'Scope → model → diagram → code → extend. Talk while you design; run the code.'],
      o: { note: { t: 'Concept links: OOP, SOLID, design patterns (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON 3.11 · TASK MANAGER: ENUM STATE RULES, REPOSITORY + STRATEGY INTERFACES, THREAD-SAFE SERVICE', src: `from __future__ import annotations
import itertools, threading
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from enum import Enum

class Status(Enum):
    TODO = "todo"; IN_PROGRESS = "in_progress"; DONE = "done"
    def can_move_to(self, other: Status) -> bool:
        return other in _TRANSITIONS[self]

_TRANSITIONS = {Status.TODO: {Status.IN_PROGRESS}, Status.IN_PROGRESS: {Status.TODO, Status.DONE}, Status.DONE: set()}

@dataclass
class User:
    id: int; name: str

@dataclass
class Task:
    id: int; title: str; owner_id: int; due: datetime
    status: Status = Status.TODO
    tags: set[str] = field(default_factory=set)
    def move_to(self, new: Status) -> None:
        if not self.status.can_move_to(new):
            raise ValueError(f"illegal move {self.status.name} -> {new.name}")
        self.status = new

class TaskRepository(ABC):                       # storage can change: keep it behind an interface
    @abstractmethod
    def save(self, task: Task) -> None: ...
    @abstractmethod
    def get(self, task_id: int) -> Task: ...
    @abstractmethod
    def by_tag(self, tag: str) -> list[Task]: ...

class InMemoryTaskRepository(TaskRepository):
    def __init__(self) -> None:
        self._tasks: dict[int, Task] = {}
    def save(self, task: Task) -> None: self._tasks[task.id] = task
    def get(self, task_id: int) -> Task: return self._tasks[task_id]
    def by_tag(self, tag: str) -> list[Task]: return [t for t in self._tasks.values() if tag in t.tags]

class Notifier(ABC):                             # Strategy: delivery channel
    @abstractmethod
    def notify(self, user_id: int, message: str) -> None: ...

class ConsoleNotifier(Notifier):
    def notify(self, user_id: int, message: str) -> None: print(f"  [notify user {user_id}] {message}")

class TaskService:
    def __init__(self, repo: TaskRepository, notifier: Notifier) -> None:
        self._repo, self._notifier = repo, notifier
        self._ids = itertools.count(1)
        self._lock = threading.Lock()            # guards id allocation and read-check-write sequences

    def create(self, title: str, owner: User, due: datetime, tags: set[str] | None = None) -> Task:
        if not title.strip(): raise ValueError("title required")
        with self._lock:
            task = Task(next(self._ids), title, owner.id, due, tags=set(tags or ()))
            self._repo.save(task)
        self._notifier.notify(owner.id, f"assigned: {title}")
        return task

    def move(self, task_id: int, status: Status) -> Task:
        with self._lock:                         # atomic: get -> validate -> save
            task = self._repo.get(task_id)
            task.move_to(status)
            self._repo.save(task)
        self._notifier.notify(task.owner_id, f"task {task_id} is now {status.name}")
        return task

    def search(self, tag: str) -> list[Task]:
        with self._lock:
            return sorted(self._repo.by_tag(tag), key=lambda t: t.due)

if __name__ == "__main__":
    svc = TaskService(InMemoryTaskRepository(), ConsoleNotifier())
    ana = User(1, "Ana")
    t1 = svc.create("Write LLD notes", ana, datetime.now() + timedelta(days=2), {"study"})
    t2 = svc.create("Mock interview", ana, datetime.now() + timedelta(days=1), {"study", "career"})
    svc.move(t1.id, Status.IN_PROGRESS)
    try:
        svc.move(t2.id, Status.DONE)             # TODO -> DONE is not allowed
    except ValueError as e:
        print("  rejected:", e)
    print([t.title for t in svc.search("study")])

    class CountingNotifier(Notifier):
        def __init__(self) -> None: self.sent = 0
        def notify(self, user_id: int, message: str) -> None: self.sent += 1

    repo, counter = InMemoryTaskRepository(), CountingNotifier()
    busy = TaskService(repo, counter)
    threads = [threading.Thread(target=busy.create, args=(f"t{i}", ana, datetime.now())) for i in range(50)]
    for th in threads: th.start()
    for th in threads: th.join()
    print("50 concurrent creates -> unique ids:", len({t.id for t in repo._tasks.values()}), "| notifications:", counter.sent)` },
  quiz: [
    ['What should you do first in an LLD round?', ['Start coding the main class', 'Clarify actors, use cases, rules and out-of-scope items', 'Pick design patterns', 'Draw the database schema'], 1, 'Scope first.'],
    ['Verbs in the requirements usually become…', ['Classes', 'Methods on the class that owns the needed data', 'Enums', 'Packages'], 1, 'Information expert.'],
    ['Why put storage behind a TaskRepository interface?', ['It runs faster', 'Storage can change without touching the service (dependency inversion)', 'Python requires it', 'For thread safety'], 1, 'Absorb change.'],
  ],
},

'oop-principles': {
  min: 20, ref: 'GoF Design Patterns ch.1 (favour composition over inheritance; program to an interface) · Martin, Clean Architecture ch.5 (OOP)',
  learn: ['Use encapsulation to protect invariants, not just to hide fields', 'Separate what an object does (abstraction) from how it does it', 'Replace type-checking if-chains with polymorphism', 'Recognise when inheritance explodes and refactor to composition', 'Judge coupling and cohesion, and know when inheritance is still the right tool'],
  met: ['Principle', 'Protects', 'Smell when missing'],
  nodes: {
    robot: { k: 'class', x: 500, y: 90, w: 240, l: 'Robot', fs: ['- name: str', '- mobility: Mobility', '- tool: Tool', '- battery: Battery'], ms: ['+ go(dist)', '+ work(task)'] },
    mob: { k: 'class', x: 190, y: 300, w: 190, l: 'Mobility', sub: '«interface»', fs: [''], ms: ['+ move(dist): float'] },
    tool: { k: 'class', x: 810, y: 300, w: 180, l: 'Tool', sub: '«interface»', fs: [''], ms: ['+ use(task): str'] },
    bat: { k: 'class', x: 500, y: 320, w: 200, l: 'Battery', fs: ['- _charge: float (0..100)'], ms: ['+ drain(pct)', '+ charge (read-only)'] },
    wh: { k: 'class', x: 110, y: 460, w: 140, l: 'Wheels', fs: [''], ms: ['+ move(dist)'] },
    lg: { k: 'class', x: 270, y: 460, w: 140, l: 'Legs', fs: [''], ms: ['+ move(dist)'] },
    gr: { k: 'class', x: 730, y: 460, w: 140, l: 'Gripper', fs: [''], ms: ['+ use(task)'] },
    cam: { k: 'class', x: 890, y: 460, w: 140, l: 'Camera', fs: [''], ms: ['+ use(task)'] },
    boom: { k: 'chips', x: 500, y: 470, w: 300, l: 'INHERITANCE EXPLOSION', c: ['WheeledGripperBot', 'WheeledCameraBot', 'LeggedGripperBot', 'LeggedCameraBot', 'DroneGripperBot', '…'] },
    note: { k: 'text', x: 500, y: 215, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'CONCEPT', n: 'Objects', h: 'Objects: state plus the behaviour that guards it',
      p: ['An object bundles **state** (fields) with the **behaviour** (methods) that is allowed to change it. The four classic pillars, **encapsulation, abstraction, inheritance and polymorphism**, are tools for one goal: keeping change local, so that a new requirement touches one class instead of twenty.', 'Running example: a warehouse fleet of robots. Some roll on wheels, some walk, some fly; some carry grippers, others cameras. Requirements will keep adding new combinations, which is exactly the pressure that separates good object models from brittle ones.'],
      c: ['key', 'OOP’s pillars all serve one aim: localise change. Judge every model by what a new requirement would touch.'],
      show: ['robot', 'note'], o: { note: { t: 'Fleet: wheels / legs / drone × gripper / camera / scanner …' } }, m: ['objects', 'state + behaviour', 'localise change'] },
    { tag: 'CONCEPT', n: 'Encapsulation', h: 'Encapsulation protects invariants',
      p: ['Encapsulation is not “make fields private and add getters and setters”. It means the object **owns its invariants**: a battery’s charge is always between 0 and 100, so nobody may assign `battery.charge = -5`. Expose **intent-revealing operations** (`drain(pct)`, `recharge()`) that keep the rule true, and read-only views where needed.', 'In Python, prefix internal fields with `_`, expose a read-only `@property`, and validate inside methods. In Java the same idea uses `private` fields and no public setters. A public setter for every field is encapsulation in name only.'],
      c: ['key', 'Encapsulation = the object keeps its own rules true. Operations with intent, not raw setters.'],
      add: ['bat'], o: { bat: { badge: '0 ≤ charge ≤ 100' }, note: { t: 'battery.drain(30) ✓ · battery.charge = -5 ✗' } }, f: [['robot', 'bat', 'acc2', 'has 1']], m: ['encapsulation', 'invariants', 'no raw setters'] },
    { tag: 'CONCEPT', n: 'Abstraction', h: 'Abstraction: what, not how',
      p: ['An **abstraction** names *what* something does and hides *how*. The robot needs to “move a distance” and “use a tool on a task”; it should not care whether movement means spinning wheels or stepping legs. Express that as interfaces: `Mobility.move(dist) -> energy_used` and `Tool.use(task) -> result`.', 'Good abstractions are small, stable and phrased in the caller’s language. They let the rest of the system be written against the contract and stay untouched as implementations multiply (“program to an interface, not an implementation”, GoF ch.1).'],
      c: ['tip', 'Interfaces phrased in the caller’s terms: Mobility.move, Tool.use. Callers depend on the contract only.'],
      add: ['mob', 'tool'], f: [['robot', 'bat', 'acc2', 'has 1'], ['robot', 'mob', 'good', 'uses'], ['robot', 'tool', 'good', 'uses']], o: { bat: { badge: null } }, m: ['abstraction', 'what not how', 'contracts'] },
    { tag: 'CONCEPT', n: 'Inheritance', h: 'Inheritance: is-a and code reuse',
      p: ['**Inheritance** declares that a subclass *is a* kind of its parent and inherits its fields and methods, overriding some. It is the most tempting reuse tool and the most coupling one: a subclass depends on its parent’s **implementation details**, not just its interface. Change the parent, and subclasses can break in ways no compiler warns about (the **fragile base class** problem).', 'Use it for true is-a relationships where the subclass honours every promise of the parent (the Liskov substitution principle, next lesson), and keep hierarchies **shallow**.'],
      c: ['warn', 'Inheritance couples subclasses to the parent’s internals. Keep it for genuine is-a with shallow trees.'],
      o: { note: { t: 'class LeggedRobot(Robot): …  — is-a, but along which axis?' } } },
    { tag: 'CONCEPT', n: 'Polymorphism', h: 'Polymorphism replaces type switches',
      p: ['**Polymorphism** lets one call do the right thing for many types: `robot.mobility.move(10)` runs wheel code for Wheels and leg code for Legs. Without it, code grows `if kind == "wheels": … elif kind == "legs": …` chains, duplicated wherever behaviour differs; every new kind means editing all of them.', 'Python adds **duck typing**: any object with a `move` method works, and `typing.Protocol` lets type checkers verify it structurally. Java requires the class to declare `implements Mobility`. Either way the dispatch lives in the type, not in the caller.'],
      c: ['key', 'If you see if/elif on a type field, there is a missing polymorphic method.'],
      add: ['wh', 'lg', 'gr', 'cam'], f: [['wh', 'mob', 'acc2', 'implements'], ['lg', 'mob', 'acc2', 'implements'], ['gr', 'tool', 'acc2', 'implements'], ['cam', 'tool', 'acc2', 'implements'], ['robot', 'mob', 'good', 'uses'], ['robot', 'tool', 'good', 'uses']], m: ['polymorphism', 'dispatch in type', 'no if-chains'] },
    { tag: 'PROBLEM', n: 'Explosion', h: 'Problem: the inheritance explosion',
      p: ['Model variations by subclassing and you get `WheeledRobot`, `LeggedRobot`, then `WheeledGripperRobot`, `WheeledCameraRobot`, `LeggedGripperRobot`… With 3 mobility types and 3 tool types that is **9 classes**; add a battery variant and it is 18. Shared code gets copied or pushed into a bloated base class, and a robot that changes its tool at runtime is impossible.', 'The root cause: inheritance captures **one axis of variation**, but this domain has several independent axes.'],
      c: ['warn', 'Several independent axes of variation + inheritance = a combinatorial class explosion (m × n classes).'],
      add: ['boom'], hide: ['wh', 'lg', 'gr', 'cam'], o: { boom: { bad: [0, 1, 2, 3, 4] }, note: { t: '3 mobility × 3 tools = 9 subclasses; × 2 batteries = 18' } }, f: [], m: ['problem', 'm × n classes', 'one axis only'] },
    { tag: 'SOLUTION', n: 'Composition', h: 'Solution: composition over inheritance',
      p: ['Make each axis a **component** the robot *has*: `Robot(mobility: Mobility, tool: Tool, battery: Battery)`. Behaviours are objects plugged in at construction (or swapped later), and the robot **delegates** to them. Three mobility + three tool classes now give nine robots with **six** classes, and a seventh tool is one new class.', 'This is the GoF principle “favour object composition over class inheritance”, and it is the Strategy pattern in disguise: each component is an interchangeable algorithm behind an interface.'],
      c: ['key', 'Robot has-a Mobility and has-a Tool; delegate to them. m + n classes instead of m × n, swappable at runtime.'],
      hide: ['boom'], add: ['wh', 'lg', 'gr', 'cam'], o: { robot: { badge: 'delegates' }, note: { t: 'Robot("R2", Legs(), Camera(), Battery()) · 3 + 3 classes → 9 robots' } }, f: [['robot', 'mob', 'good', 'has 1'], ['robot', 'tool', 'good', 'has 1'], ['robot', 'bat', 'good', 'has 1'], ['wh', 'mob', 'acc2', 'implements'], ['lg', 'mob', 'acc2', 'implements'], ['gr', 'tool', 'acc2', 'implements'], ['cam', 'tool', 'acc2', 'implements']], m: ['composition', 'm + n classes', 'runtime swap'] },
    { tag: 'SOLUTION', n: 'Interfaces', h: 'Interfaces, ABCs, protocols and mixins',
      p: ['Python offers three ways to state a contract. **ABCs** (`class Mobility(ABC)` with `@abstractmethod`) enforce implementation at instantiation. **Protocols** (`class Mobility(Protocol)`) check structure statically with no inheritance required. **Mixins** add small, orthogonal behaviour (`LoggingMixin`) via multiple inheritance, resolved by the MRO; keep them stateless and narrow.', 'Java uses `interface` (with optional `default` methods) and single class inheritance, which nudges designs toward composition. Whatever the language, depend on the narrowest contract that works.'],
      c: ['tip', 'ABC for enforced contracts, Protocol for structural typing, mixins only for small stateless add-ons.'],
      table: [['Mechanism', 'Language', 'Checks', 'Use for'], ['ABC', 'Python', 'At instantiation', 'Required contracts'], ['Protocol', 'Python', 'Static (type checker)', 'Duck-typed contracts'], ['Mixin', 'Python', 'None (MRO)', 'Small orthogonal add-ons'], ['interface', 'Java', 'Compile time', 'Contracts, default methods']],
      o: { robot: { badge: null } } },
    { tag: 'CONCEPT', n: 'Coupling', h: 'Coupling, cohesion and the Law of Demeter',
      p: ['**Cohesion**: how closely a class’s members belong together (Battery’s methods are all about charge: high). **Coupling**: how much one class knows about others (Robot knows only the Mobility interface: low). Aim for high cohesion and low coupling.', 'The **Law of Demeter** (talk to friends, not strangers) flags `robot.mobility.motor.gearbox.set_ratio(3)`: the caller reaches through three objects and breaks if any changes. **Tell, don’t ask**: call `robot.go(10)` and let the robot decide, instead of pulling its parts out and operating on them.'],
      c: ['tip', 'High cohesion, low coupling; avoid train-wreck chains; tell objects what to do instead of pulling their data.'],
      o: { note: { t: '✗ robot.mobility.motor.gearbox.set_ratio(3) · ✓ robot.go(10)' } } },
    { tag: 'TRADE-OFF', n: 'When inherit', h: 'Trade-off: when inheritance is still right',
      p: ['Composition is the default, not a law. Inheritance fits when there is a genuine, stable **is-a** relationship and subclasses fully honour the parent’s contract; when a framework defines a skeleton you fill in (the **Template Method** pattern, e.g. `unittest.TestCase`, Django views); and for exception hierarchies (`class InsufficientCharge(RobotError)`).', 'Composition costs a little more wiring and indirection. Inheritance costs coupling. In interviews say why you chose each, especially when you resist an obvious-looking hierarchy.'],
      c: ['key', 'Inherit for true is-a, frameworks’ template methods and exception trees; compose for varying behaviour.'],
      table: [['Situation', 'Prefer'], ['Independent axes of behaviour', 'Composition'], ['Swap behaviour at runtime', 'Composition'], ['Stable is-a, full contract', 'Inheritance'], ['Framework skeleton (template method)', 'Inheritance'], ['Exception taxonomy', 'Inheritance']] },
    { tag: 'CODE', n: 'Code', h: 'The robot fleet in code',
      p: ['The code shows each pillar: `Battery` guards its invariant with intent-revealing methods and a read-only property; `Mobility` and `Tool` are ABCs (abstraction); `Wheels`, `Legs`, `Drone`, `Gripper`, `Camera` implement them (polymorphism); `Robot` composes them and delegates; the demo swaps a tool at runtime, something a subclass-per-combination design cannot do.', 'Java differences: `Mobility` would be an `interface`, `Battery.charge` a private field with a getter only, and `Robot`’s components final fields injected through the constructor.'],
      c: ['tip', 'Open “Build it”: runnable composition-based robot fleet with an invariant-guarding Battery.'],
      o: { note: { t: 'robot.tool = Gripper()  # swap behaviour at runtime' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: OOP principles and composition',
      table: [['Principle', 'Protects', 'Smell when missing'], ['Encapsulation', 'Invariants', 'Public setters, invalid states'], ['Abstraction', 'Callers from details', 'Callers know implementations'], ['Polymorphism', 'Open extension', 'if/elif on type fields'], ['Inheritance', 'True is-a reuse', 'Fragile base, deep trees'], ['Composition', 'Independent variation', 'm × n subclasses'], ['Low coupling', 'Local change', 'Train-wreck call chains']],
      c: ['key', 'Guard invariants, depend on abstractions, compose behaviours, inherit sparingly.'],
      o: { note: { t: 'Concept links: OOP, composition vs inheritance (Read & watch below). Python idioms: Dunder Module 09.' } } },
  ],
  code: { title: 'PYTHON 3.11 · ROBOT FLEET: ENCAPSULATION, ABSTRACTION, POLYMORPHISM, COMPOSITION', src: `from __future__ import annotations
from abc import ABC, abstractmethod
from dataclasses import dataclass

class RobotError(Exception): ...
class InsufficientCharge(RobotError): ...       # exception trees are a good use of inheritance

class Battery:
    """Encapsulation: the charge is always within 0..100; only intent-revealing methods change it."""
    def __init__(self, charge: float = 100.0) -> None:
        if not 0 <= charge <= 100: raise ValueError("charge must be 0..100")
        self._charge = charge
    @property
    def charge(self) -> float: return self._charge   # read-only view
    def drain(self, pct: float) -> None:
        if pct < 0: raise ValueError("cannot drain a negative amount")
        if pct > self._charge: raise InsufficientCharge(f"need {pct:.1f}%, have {self._charge:.1f}%")
        self._charge -= pct
    def recharge(self) -> None: self._charge = 100.0

class Mobility(ABC):                             # abstraction: what, not how
    @abstractmethod
    def move(self, dist_m: float) -> float: """Move and return battery % used."""

class Tool(ABC):
    @abstractmethod
    def use(self, task: str) -> str: ...

class Wheels(Mobility):
    def move(self, dist_m: float) -> float: return dist_m * 0.05
class Legs(Mobility):
    def move(self, dist_m: float) -> float: return dist_m * 0.12      # stairs-capable, hungrier
class Drone(Mobility):
    def move(self, dist_m: float) -> float: return dist_m * 0.30

class Gripper(Tool):
    def use(self, task: str) -> str: return f"picked up {task}"
class Camera(Tool):
    def use(self, task: str) -> str: return f"photographed {task}"

@dataclass
class Robot:
    """Composition: a robot HAS a mobility, a tool and a battery, and delegates to them."""
    name: str
    mobility: Mobility
    tool: Tool
    battery: Battery

    def go(self, dist_m: float) -> None:          # tell, don't ask
        self.battery.drain(self.mobility.move(dist_m))
    def work(self, task: str) -> str:
        self.battery.drain(1.0)
        return f"{self.name}: {self.tool.use(task)}"

if __name__ == "__main__":
    fleet = [Robot("R1", Wheels(), Gripper(), Battery()),
             Robot("R2", Legs(), Camera(), Battery(60)),
             Robot("R3", Drone(), Camera(), Battery(20))]
    for r in fleet:                               # polymorphism: same calls, different behaviour
        try:
            r.go(100)
            print(r.work("shelf B7"), f"(battery {r.battery.charge:.0f}%)")
        except InsufficientCharge as e:
            print(f"{r.name}: cannot go: {e}")
    fleet[1].tool = Gripper()                     # swap behaviour at runtime: impossible with LeggedCameraRobot
    print(fleet[1].work("box 12"))
    try:
        Battery(150)                              # invalid state is unrepresentable through the API
    except ValueError as e:
        print("rejected:", e)
    print(f"{3 + 2} behaviour classes cover {3 * 2} robot combinations")` },
  quiz: [
    ['Encapsulation is best described as…', ['Adding getters and setters for every field', 'An object keeping its own invariants true through its operations', 'Using inheritance', 'Making classes final'], 1, 'Invariants.'],
    ['3 mobility types × 3 tool types via subclassing needs how many leaf classes?', ['6', '9', '3', '27'], 1, 'm × n.'],
    ['An if/elif chain on a type field usually signals…', ['Good performance', 'A missing polymorphic method', 'Correct encapsulation', 'A singleton'], 1, 'Polymorphism.'],
  ],
},

'solid-principles': {
  min: 24, ref: 'Martin, Clean Architecture ch.7–11 (SRP, OCP, LSP, ISP, DIP) · Liskov & Wing, “A behavioral notion of subtyping”',
  learn: ['State each SOLID principle as a statement about change, not a slogan', 'Spot a violation of each in real code and refactor it', 'Use substitutability (LSP) to judge inheritance and interfaces', 'Wire dependencies at a composition root instead of inside business logic', 'Know when bending a principle is the pragmatic choice'],
  met: ['Principle', 'Violation smell', 'Refactor'],
  nodes: {
    god: { k: 'class', x: 500, y: 110, w: 280, l: 'InvoiceManager', fs: ['- items, customer, db_conn, smtp'], ms: ['+ total() with if-chain discounts', '+ to_pdf()', '+ save_to_mysql()', '+ email_customer()'] },
    inv: { k: 'class', x: 140, y: 110, w: 200, l: 'Invoice', fs: ['- lines: list[Line]', '- customer_id: int'], ms: ['+ subtotal(): Decimal'] },
    calc: { k: 'class', x: 140, y: 330, w: 210, l: 'PriceCalculator', fs: ['- rules: list[DiscountRule]'], ms: ['+ total(invoice): Decimal'] },
    rule: { k: 'class', x: 420, y: 330, w: 200, l: 'DiscountRule', sub: '«interface»', fs: [''], ms: ['+ apply(inv, amount)'] },
    repo: { k: 'class', x: 860, y: 110, w: 220, l: 'InvoiceRepository', sub: '«interface»', fs: [''], ms: ['+ save(invoice)'] },
    rend: { k: 'class', x: 860, y: 330, w: 200, l: 'InvoiceRenderer', sub: '«interface»', fs: [''], ms: ['+ render(inv): bytes'] },
    svc: { k: 'class', x: 650, y: 460, w: 230, l: 'BillingService', fs: ['- calc, repo, renderer, mailer'], ms: ['+ issue(invoice)'] },
    note: { k: 'text', x: 500, y: 240, w: 380, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'CONCEPT', n: 'Overview', h: 'SOLID: five statements about change',
      p: ['SOLID is five principles from Robert C. Martin’s work, each answering “how do I keep the next change cheap?”. **S**ingle responsibility: one reason to change. **O**pen–closed: extend without modifying. **L**iskov substitution: subtypes keep their parent’s promises. **I**nterface segregation: clients depend only on what they use. **D**ependency inversion: policy depends on abstractions, details plug in.', 'Running example: an `InvoiceManager` that totals invoices with an if-chain of discounts, renders PDFs, saves to MySQL and emails customers. It works today; every new requirement makes it worse.'],
      c: ['key', 'SOLID principles are about the cost of the next change. Learn the smell each one detects.'],
      show: ['god', 'note'], o: { god: { s: 'bad', badge: 'god class' }, note: { t: 'One class, four reasons to change: pricing, format, storage, delivery' } }, m: ['SOLID', 'cost of change', 'smells'] },
    { tag: 'CONCEPT', n: 'SRP', h: 'S: single responsibility principle',
      p: ['A module should have **one reason to change**, meaning one actor or stakeholder whose requests change it. `InvoiceManager` changes when finance edits discount rules, when design changes the PDF layout, when ops moves to PostgreSQL and when marketing changes the email. Four actors, one class: their changes collide and every edit risks the others.', 'Refactor by actor: `Invoice` (data and subtotal), `PriceCalculator` (pricing), `InvoiceRenderer` (format), `InvoiceRepository` (storage), and a `Mailer`. SRP is not “one method per class”: a class can have many methods serving one actor.'],
      c: ['key', 'One reason to change = one actor. Split by who requests changes, not by counting methods.'],
      add: ['inv', 'calc', 'repo', 'rend'], o: { god: { s: 'bad', badge: '4 actors' } }, f: [['god', 'inv', 'dim', 'split'], ['god', 'calc', 'dim', 'split'], ['god', 'repo', 'dim', 'split'], ['god', 'rend', 'dim', 'split']], m: ['SRP', 'one actor', 'split by actor'] },
    { tag: 'CONCEPT', n: 'OCP', h: 'O: open–closed principle',
      p: ['Software should be **open for extension, closed for modification**: adding behaviour should mean adding code, not editing working code. The discount if-chain (`if customer.vip: … elif code == "SUMMER": … elif qty > 10: …`) must be edited for every promotion, re-tested, and grows forever.', 'Refactor: a `DiscountRule` interface with `apply(invoice, amount)`; `PercentOff`, `BulkDiscount`, `VipDiscount` implement it; `PriceCalculator` folds the configured rules. A new promotion is a new class registered in configuration. OCP is achieved through abstraction (strategies, plug-ins, events) at the points where change is expected.'],
      c: ['key', 'New behaviour = new class behind an interface. Put the extension points where change actually happens.'],
      hide: ['god'], add: ['rule'], f: [['calc', 'rule', 'good', 'uses 0..∗'], ['calc', 'inv', 'acc2', 'reads']], o: { rule: { badge: 'extension point' } }, m: ['OCP', 'extend, don’t edit', 'strategies'] },
    { tag: 'CONCEPT', n: 'LSP', h: 'L: Liskov substitution principle',
      p: ['If code works with a base type, it must keep working with **any subtype**. A subtype may not **strengthen preconditions** (demand more of callers), **weaken postconditions** (promise less), or break invariants. Classic violation: `ReadOnlyFile(File)` whose `write()` raises; any function that writes to a `File` now crashes when handed one. Another: `Square(Rectangle)` where setting width silently changes height.', 'Fix by modelling the real capabilities: separate `Readable` and `Writable` interfaces, or don’t inherit at all. In our example, every `DiscountRule` must return an amount ≥ 0 and ≤ the input; a rule that returns negative totals breaks the calculator’s promise even though it “implements the interface”.'],
      c: ['warn', 'A subtype that throws “not supported” or quietly changes other state is an LSP violation: split the interface.'],
      table: [['Subtype may…', 'Allowed?'], ['Accept wider inputs', 'Yes'], ['Return narrower results', 'Yes'], ['Require extra preconditions', 'No'], ['Promise less / throw unsupported', 'No'], ['Break parent invariants', 'No']],
      o: { rule: { badge: 'contract: 0 ≤ out ≤ in' }, note: { t: '✗ class ReadOnlyFile(File): def write(...): raise NotImplementedError' } }, m: ['LSP', 'keep promises', 'no surprises'] },
    { tag: 'CONCEPT', n: 'ISP', h: 'I: interface segregation principle',
      p: ['Clients should not depend on methods they do not use. A fat `Repository` interface with `save, delete, find_by_customer, export_csv, archive_year` forces every implementation (including a test fake) to implement everything, and every client recompiles or re-tests when an unrelated method changes.', 'Split by client need: the billing service needs only `save(invoice)`; reporting needs `find_by_customer`; archiving needs `archive_year`. One class may implement several small interfaces. Python’s `Protocol` makes role interfaces cheap; Java uses multiple `interface`s on one class.'],
      c: ['tip', 'Role interfaces per client. One implementation may satisfy several of them.'],
      o: { repo: { ms: ['+ save(invoice)'], badge: 'role: what billing needs' }, note: { t: 'InvoiceWriter.save · InvoiceQuery.find_by_customer · Archiver.archive_year' } }, m: ['ISP', 'role interfaces', 'no fat contracts'] },
    { tag: 'CONCEPT', n: 'DIP', h: 'D: dependency inversion principle',
      p: ['High-level policy (issuing invoices) should not depend on low-level details (MySQL, SMTP, a PDF library); **both depend on abstractions**, and the abstractions are owned by the policy side. `BillingService` depends on `InvoiceRepository`, `InvoiceRenderer` and `Mailer` interfaces; `MySqlInvoiceRepository` and `SmtpMailer` implement them.', 'Concrete objects are created and wired in one place, the **composition root** (`main`, a factory, or a DI container), and passed in through constructors. Business code never calls `MySqlConnection(...)` itself, so tests inject fakes and deployments swap implementations.'],
      c: ['key', 'Policy owns the interfaces; details implement them; wiring happens once at the composition root.'],
      add: ['svc'], f: [['svc', 'calc', 'good', 'uses'], ['svc', 'repo', 'good', 'uses'], ['svc', 'rend', 'good', 'uses'], ['calc', 'rule', 'acc2', 'uses 0..∗']], o: { svc: { badge: 'depends on abstractions' }, repo: { badge: null }, rule: { badge: null } }, m: ['DIP', 'abstractions', 'composition root'] },
    { tag: 'PROBLEM', n: 'Over-applied', h: 'Problem: SOLID applied blindly',
      p: ['The opposite failure is real: an interface for every class (`IUserServiceImpl`), factories for objects that never vary, ten one-method classes to add two numbers, and indirection that makes a 20-line feature span eight files. This is **speculative generality**: paying for flexibility nobody asked for.', 'Signals you have gone too far: interfaces with exactly one implementation and no test fake; abstractions named after the implementation; reading code requires jumping through many files to find what happens.'],
      c: ['warn', 'An interface with one implementation, no fake and no expected variation is usually noise.'],
      o: { note: { t: 'YAGNI: add the extension point when the second variant (or a test) needs it' } } },
    { tag: 'SOLUTION', n: 'Refactor flow', h: 'Solution: refactor toward SOLID incrementally',
      p: ['Refactor in small, tested steps: 1) write characterisation tests around the god class; 2) **extract** cohesive pieces by actor (SRP); 3) introduce an interface where the **second variant appears** (OCP/DIP); 4) check every implementation honours the contract (LSP); 5) narrow interfaces to what each client uses (ISP); 6) move construction to a composition root.', 'Each step keeps the system working. In interviews, narrate this: “I’d start with the simple version, and the moment a second discount type appears, extract DiscountRule.”'],
      c: ['tip', 'Tests first, extract by actor, add interfaces when the second variant arrives, wire at the root.'],
      o: { note: { t: 'tests → extract → interface on 2nd variant → check LSP → narrow → composition root' } } },
    { tag: 'TRADE-OFF', n: 'Bend', h: 'Trade-off: when to bend each principle',
      p: ['**SRP**: small scripts and prototypes can mix concerns; split when a second actor shows up. **OCP**: you cannot be closed against every change; protect the axes that actually vary. **LSP**: rarely bend: violations cause runtime surprises. **ISP**: one interface is fine when there is one client. **DIP**: depending directly on stable libraries (the standard library, `Decimal`) is fine; invert dependencies on volatile or external things (databases, vendors, clocks).', 'The meta-rule: apply the principle at the point where change is likely or testing needs a seam.'],
      c: ['key', 'Protect volatile axes; depend directly on stable things; never compromise substitutability.'],
      table: [['Principle', 'Bend when', 'Never bend when'], ['SRP', 'Prototype, one actor', 'Several teams edit it'], ['OCP', 'Axis never varies', 'Promotions/rules change monthly'], ['LSP', '—', 'Always honour'], ['ISP', 'Single client', 'Many clients, fakes'], ['DIP', 'Stable std-lib dependency', 'DB, vendor API, clock']] },
    { tag: 'CODE', n: 'Code', h: 'The billing system, SOLID and runnable',
      p: ['The code shows the refactored design: `Invoice` and `Line` dataclasses (SRP), `DiscountRule` ABC with three rules (OCP), each rule clamped to honour the contract and checked with an assertion (LSP), small role interfaces `InvoiceWriter` and `Renderer` (ISP), and `BillingService` receiving its collaborators in the constructor with all wiring in `main` (DIP).', 'Java differences: interfaces as `interface InvoiceWriter { void save(Invoice i); }`, `BigDecimal` for money, constructor injection, and frameworks like Spring acting as the composition root.'],
      c: ['tip', 'Open “Build it”: SOLID billing with pluggable discounts, role interfaces and a composition root.'],
      show: ['inv', 'calc', 'rule', 'repo', 'rend', 'svc', 'note'], o: { note: { t: 'main(): wire InMemoryWriter, TextRenderer, rules → BillingService' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: SOLID in practice',
      table: [['Principle', 'Violation smell', 'Refactor'], ['SRP', 'Many actors edit one class', 'Split by actor'], ['OCP', 'if-chains edited per feature', 'Strategy / plug-in interface'], ['LSP', 'Subtype throws or surprises', 'Split capabilities; honour contracts'], ['ISP', 'Fat interfaces, stub methods', 'Role interfaces per client'], ['DIP', 'new MySql() in business code', 'Interfaces + composition root']],
      c: ['key', 'SOLID = cheap change at the seams that vary. Use it deliberately, not decoratively.'],
      o: { note: { t: 'Concept links: SOLID, clean architecture (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON 3.11 · SOLID BILLING: SRP SPLIT, PLUGGABLE DISCOUNTS (OCP), CONTRACTS (LSP), ROLE INTERFACES (ISP), DI (DIP)', src: `from __future__ import annotations
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from decimal import ROUND_HALF_UP, Decimal
from typing import Protocol

@dataclass(frozen=True)
class Line:
    sku: str; qty: int; unit: Decimal

@dataclass
class Invoice:                                   # SRP: data + the arithmetic that belongs to it
    id: int; customer_id: int; vip: bool = False
    lines: list[Line] = field(default_factory=list)
    def subtotal(self) -> Decimal: return sum((l.unit * l.qty for l in self.lines), Decimal("0"))

class DiscountRule(ABC):                         # OCP: new promotions are new classes
    @abstractmethod
    def apply(self, inv: Invoice, amount: Decimal) -> Decimal:
        """Contract (LSP): return a value with 0 <= result <= amount."""

class PercentOff(DiscountRule):
    def __init__(self, pct: int): self.pct = Decimal(pct) / 100
    def apply(self, inv, amount): return amount * (1 - self.pct)

class BulkDiscount(DiscountRule):
    def __init__(self, min_qty: int, off: Decimal): self.min_qty, self.off = min_qty, off
    def apply(self, inv, amount):
        qty = sum(l.qty for l in inv.lines)
        return max(Decimal("0"), amount - self.off) if qty >= self.min_qty else amount   # clamp: keep the promise

class VipDiscount(DiscountRule):
    def apply(self, inv, amount): return amount * Decimal("0.95") if inv.vip else amount

class PriceCalculator:
    def __init__(self, rules: list[DiscountRule]): self.rules = rules
    def total(self, inv: Invoice) -> Decimal:
        amount = inv.subtotal()
        for rule in self.rules:
            new = rule.apply(inv, amount)
            assert Decimal("0") <= new <= amount, f"{type(rule).__name__} broke the DiscountRule contract"
            amount = new
        return amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

class InvoiceWriter(Protocol):                   # ISP: billing only needs save()
    def save(self, inv: Invoice, total: Decimal) -> None: ...
class Renderer(Protocol):
    def render(self, inv: Invoice, total: Decimal) -> str: ...
class Mailer(Protocol):
    def send(self, customer_id: int, body: str) -> None: ...

class BillingService:                            # DIP: depends on abstractions only
    def __init__(self, calc: PriceCalculator, writer: InvoiceWriter, renderer: Renderer, mailer: Mailer):
        self.calc, self.writer, self.renderer, self.mailer = calc, writer, renderer, mailer
    def issue(self, inv: Invoice) -> Decimal:
        total = self.calc.total(inv)
        self.writer.save(inv, total)
        self.mailer.send(inv.customer_id, self.renderer.render(inv, total))
        return total

# ---- details (swappable) ----
class InMemoryWriter:
    def __init__(self): self.rows: dict[int, Decimal] = {}
    def save(self, inv, total): self.rows[inv.id] = total
class TextRenderer:
    def render(self, inv, total): return f"Invoice {inv.id}: {len(inv.lines)} lines, total {total}"
class ConsoleMailer:
    def send(self, customer_id, body): print(f"  to customer {customer_id}: {body}")

def main() -> None:                              # composition root: the only place that knows concrete classes
    rules = [BulkDiscount(10, Decimal("5")), PercentOff(10), VipDiscount()]
    writer = InMemoryWriter()
    billing = BillingService(PriceCalculator(rules), writer, TextRenderer(), ConsoleMailer())
    inv = Invoice(1, 42, vip=True, lines=[Line("pen", 8, Decimal("1.50")), Line("pad", 4, Decimal("3.00"))])
    print("total:", billing.issue(inv))          # (24 - 5) * 0.9 * 0.95 = 16.25
    print("stored:", writer.rows)

if __name__ == "__main__":
    main()` },
  quiz: [
    ['“One reason to change” in SRP refers to…', ['One method', 'One actor or stakeholder who requests changes', 'One file', 'One line of code'], 1, 'Actor.'],
    ['A ReadOnlyFile subclass whose write() raises violates…', ['SRP', 'LSP', 'ISP', 'DIP'], 1, 'Substitutability.'],
    ['Where should concrete implementations be created and wired under DIP?', ['Inside business methods', 'At a composition root (main, factory or container)', 'In every class constructor', 'In the database'], 1, 'Composition root.'],
  ],
},

'uml-modelling': {
  min: 22, ref: 'Fowler, UML Distilled ch.3–5 (class and sequence diagrams) · GoF Design Patterns ch.1 (notation)',
  learn: ['Read and draw UML class boxes: compartments, visibility, stereotypes, abstract and static members', 'Choose correctly between association, aggregation, composition, generalisation, realisation and dependency', 'State multiplicities and translate them into fields and collections', 'Draw sequence diagrams with lifelines, numbered sync/async messages and alt/loop fragments', 'Use just enough UML in an interview, then turn it into code'],
  met: ['Relationship', 'Notation', 'In code'],
  nodes: {
    cust: { k: 'class', x: 110, y: 100, w: 170, l: 'Customer', fs: ['- id: int', '- name: str'], ms: ['+ place_order()'] },
    ord: { k: 'class', x: 410, y: 100, w: 230, l: 'Order', fs: ['- id: int', '- status: OrderStatus', '- lines: list[OrderLine]'], ms: ['+ add(product, qty)', '+ total(): Decimal', '+ pay(gw: PaymentGateway)'] },
    line: { k: 'class', x: 700, y: 100, w: 190, l: 'OrderLine', fs: ['- product: Product', '- qty: int'], ms: ['+ amount(): Decimal'] },
    prod: { k: 'class', x: 905, y: 100, w: 160, l: 'Product', fs: ['- sku: str', '- price: Decimal'], ms: [''] },
    stat: { k: 'class', x: 120, y: 330, w: 170, l: 'OrderStatus', sub: '«enum»', fs: ['NEW', 'PAID', 'SHIPPED'], ms: [''] },
    gw: { k: 'class', x: 450, y: 330, w: 240, l: 'PaymentGateway', sub: '«interface»', fs: [''], ms: ['+ charge(amount, ref): str'] },
    card: { k: 'class', x: 450, y: 465, w: 190, l: 'CardGateway', fs: ['- api_key: str'], ms: ['+ charge(amount, ref)'] },
    wh: { k: 'class', x: 790, y: 330, w: 200, l: 'Warehouse', fs: ['- stock: dict[str, int]'], ms: ['+ reserve(sku, qty)'] },
    note: { k: 'text', x: 800, y: 470, w: 330, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'CONCEPT', n: 'Why UML', h: 'Why (a little) UML',
      p: ['UML is a shared visual vocabulary. In an LLD interview you need only two diagrams: a **class diagram** (structure: classes, interfaces, relationships, multiplicities) and a **sequence diagram** (behaviour: who calls whom, in what order). Precise notation lets the interviewer read your design in seconds and question it before you code.', 'Use UML as a sketch, not a contract: show the important fields and methods, the relationships that matter, and leave out getters, setters and trivia. Running example: an online order with customers, products, order lines, payment and a warehouse.'],
      c: ['key', 'Two diagrams cover LLD interviews: class (structure) and sequence (behaviour). Sketch, don’t document.'],
      show: ['ord', 'note'], o: { note: { t: 'Running example: Customer places an Order of Products, pays via a PaymentGateway.' } }, m: ['UML', 'class + sequence', 'sketch'] },
    { tag: 'CONCEPT', n: 'Class box', h: 'Reading a class box',
      p: ['A class box has three compartments: **name**, **attributes** and **operations**. Visibility prefixes: `+` public, `-` private, `#` protected, `~` package. Types follow a colon (`- status: OrderStatus`, `+ total(): Decimal`). **Static** members are underlined; **abstract** classes and methods are italic.', '**Stereotypes** in guillemets mark special kinds: «interface», «abstract», «enum», «value object». Keep names in domain language; if you can’t name a class without “Manager” or “Helper”, its responsibility is probably unclear.'],
      c: ['tip', 'Name / attributes / operations; + − # ~ visibility; italics = abstract; «stereotype» for interface/enum.'],
      add: ['stat', 'gw'], table: [['Symbol', 'Meaning'], ['+', 'public'], ['−', 'private'], ['#', 'protected'], ['~', 'package'], ['underline', 'static'], ['italic', 'abstract'], ['«interface»', 'interface / protocol']], o: { gw: { badge: 'italic = abstract' } }, m: ['class box', 'visibility', 'stereotypes'] },
    { tag: 'RELATIONSHIPS', n: 'Association', h: 'Association and multiplicity',
      p: ['An **association** (solid line) says objects of one class know objects of another over time: a Customer places Orders. Label it and give **multiplicities** at both ends: `1` exactly one, `0..1` optional, `*` or `0..∗` many, `1..∗` at least one. Customer `1` — `0..∗` Order reads “a customer has zero or more orders; each order belongs to exactly one customer”.', 'An arrowhead shows **navigability** (Order → Product: an order line knows its product; products don’t list order lines). Multiplicities become code: `1` → a field, `0..1` → an optional field, `*` → a collection.'],
      c: ['key', 'Solid line = association; multiplicities at both ends (1, 0..1, ∗, 1..∗); arrow = navigability.'],
      add: ['cust', 'line', 'prod'], f: [['cust', 'ord', 'acc2', 'places 1 → 0..∗'], ['line', 'prod', 'acc2', 'refers to * → 1']], o: { gw: { badge: null } }, m: ['association', 'multiplicity', 'navigability'] },
    { tag: 'RELATIONSHIPS', n: 'Whole–part', h: 'Aggregation vs composition',
      p: ['Both are whole–part associations. **Composition** (filled diamond on the whole) means the part’s **lifecycle is owned**: OrderLines are created by the Order, belong to exactly one Order, and die with it. **Aggregation** (hollow diamond) is a weaker “has” where parts live independently and may be shared: a Warehouse aggregates stock of Products that exist without it.', 'In code, composition means the whole creates and owns the parts (no one else holds them); aggregation means parts are passed in and referenced. If unsure, draw a plain association: interviewers care more that the multiplicity and ownership are right than about diamond trivia.'],
      c: ['tip', 'Filled diamond = composition (owns lifecycle). Hollow = aggregation (shared, independent).'],
      add: ['wh'], f: [['cust', 'ord', 'acc2', 'places 1 → 0..∗'], ['ord', 'line', 'good', '◆ composes 1..∗'], ['line', 'prod', 'acc2', 'refers to * → 1'], ['wh', 'prod', 'dim', '◇ aggregates *']], m: ['composition', '◆ owns', '◇ shares'] },
    { tag: 'RELATIONSHIPS', n: 'Inheritance', h: 'Generalisation and realisation',
      p: ['**Generalisation** (solid line, hollow triangle at the parent): a subclass *is a* parent, inheriting implementation. **Realisation** (dashed line, hollow triangle at the interface): a class *implements* an interface’s contract. CardGateway realises PaymentGateway; a future UpiGateway would too.', 'Prefer realisation of small interfaces over deep generalisation trees (composition over inheritance, earlier lessons). In Python, realisation is subclassing an ABC or matching a Protocol; in Java it is `implements`.'],
      c: ['key', 'Solid + hollow triangle = extends. Dashed + hollow triangle = implements.'],
      add: ['card'], f: [['cust', 'ord', 'acc2', 'places 1 → 0..∗'], ['ord', 'line', 'good', '◆ composes 1..∗'], ['line', 'prod', 'acc2', 'refers to * → 1'], ['card', 'gw', 'warn', 'implements (dashed ▷)']], m: ['extends', 'implements', 'triangles'] },
    { tag: 'RELATIONSHIPS', n: 'Dependency', h: 'Dependency: uses, briefly',
      p: ['A **dependency** (dashed arrow) is the weakest link: one class uses another temporarily, typically as a method parameter, local variable or return type, without holding it as a field. `Order.pay(gw: PaymentGateway)` depends on the gateway only during payment. Order also depends on the OrderStatus enum through its field (that one is an association).', 'Dependencies matter for coupling: arrows should point toward stable abstractions (the interface), not toward volatile details (CardGateway). That is DIP drawn as a picture.'],
      c: ['tip', 'Dashed arrow = uses temporarily (parameter/local). Point dependencies at interfaces.'],
      f: [['cust', 'ord', 'acc2', 'places 1 → 0..∗'], ['ord', 'line', 'good', '◆ composes 1..∗'], ['line', 'prod', 'acc2', 'refers to * → 1'], ['card', 'gw', 'warn', 'implements'], ['ord', 'gw', 'dim', 'uses (dashed →)'], ['ord', 'stat', 'acc2', 'has 1']], table: [['Relationship', 'Notation', 'In code'], ['Association', 'Solid line (+ arrow)', 'Field / collection'], ['Aggregation', 'Hollow diamond', 'Referenced, passed in'], ['Composition', 'Filled diamond', 'Created and owned'], ['Generalisation', 'Solid, hollow triangle', 'class B(A)'], ['Realisation', 'Dashed, hollow triangle', 'Implements interface'], ['Dependency', 'Dashed arrow', 'Parameter / local']], m: ['dependency', 'dashed arrow', 'toward abstractions'] },
    { tag: 'SEQUENCE', n: 'Sequence', h: 'Sequence diagrams: lifelines and messages',
      p: ['Objects are placed left to right with dashed **lifelines** running down; time flows downward. **Synchronous** calls are solid arrows with filled heads (caller waits), **asynchronous** messages use open arrowheads, **returns** are dashed. **Activation bars** show when an object is executing. Number the messages.', 'Checkout: 1) Customer → Order: `add(product, 2)`; 2) Order creates an OrderLine; 3) Customer → Order: `pay(gw)`; 4) Order → Warehouse: `reserve(sku, 2)`; 5) Order → PaymentGateway: `charge(total, ref)`; 6) gateway returns a charge id; 7) Order sets status PAID.'],
      c: ['key', 'Lifelines left→right, time downward; solid = sync, open arrow = async, dashed = return; number every message.'],
      f: [['cust', 'ord', 'acc2', '1 add(p, 2)'], ['ord', 'line', 'acc2', '2 «create»'], ['cust', 'ord', 'acc2', '3 pay(gw)'], ['ord', 'wh', 'acc2', '4 reserve(sku, 2)'], ['ord', 'gw', 'acc2', '5 charge(total, ref)'], ['gw', 'ord', 'good', '6 charge_id'], ['ord', 'stat', 'good', '7 status = PAID']], m: ['sequence', 'lifelines', 'numbered'] },
    { tag: 'SEQUENCE', n: 'Fragments', h: 'Combined fragments: alt, opt, loop, par',
      p: ['Real flows branch and repeat. **alt** boxes show alternatives with guards: `[stock ok]` → charge; `[else]` → raise OutOfStock. **opt** is a single optional branch (send a receipt `[email opted in]`). **loop** repeats (`loop [for each line]` reserve stock). **par** runs branches concurrently (notify warehouse and email customer).', 'Use fragments sparingly in interviews: one alt for the main failure path and one loop are usually enough to show you’ve thought about errors and iteration.'],
      c: ['tip', 'alt for success/failure, loop for per-item work, opt for optional steps, par for concurrency.'],
      o: { note: { t: 'loop [each line] reserve · alt [reserved] charge [else] OutOfStock' }, wh: { badge: 'loop' }, gw: { badge: 'alt' } } },
    { tag: 'CODE', n: 'To code', h: 'From diagram to code',
      p: ['Translate mechanically: multiplicity `1` → a typed field; `0..∗` → `list[...]` or `dict`; composition → the whole constructs parts in its own methods (`Order.add` creates OrderLine) and never exposes them for outside mutation; aggregation → parts passed in; realisation → `class CardGateway(PaymentGateway)`; dependency → a parameter type; enums → `Enum`.', 'The code goes one step further: it **generates a Mermaid class diagram from the Python classes** by introspecting dataclass fields and type hints, so diagram and code never drift. Java differences: `List<OrderLine>`, `implements PaymentGateway`, private fields.'],
      c: ['tip', 'Open “Build it”: the order model in Python plus a generator that emits a Mermaid classDiagram from the code.'],
      o: { note: { t: 'classDiagram · Order *-- "1..∗" OrderLine · CardGateway ..|> PaymentGateway' }, wh: { badge: null }, gw: { badge: null } } },
    { tag: 'CONCEPT', n: 'Other diagrams', h: 'Other UML diagrams worth knowing',
      p: ['**State machine diagrams** show states and transitions with events and guards: perfect for orders, elevators, vending machines and ATMs (you will draw several in the LLD classics). **Activity diagrams** show workflows with forks and joins. **Use case diagrams** list actors and goals, a quick way to agree scope at the start.', 'In a 45-minute round: a use-case list (text is fine), one class diagram, one sequence diagram for the trickiest flow, and a state diagram if the entity has a lifecycle.'],
      c: ['key', 'State diagrams for lifecycles, activity for workflows, use cases for scope. Pick by the question.'],
      table: [['Diagram', 'Shows', 'Use when'], ['Class', 'Structure', 'Always'], ['Sequence', 'Interaction order', 'Key or tricky flow'], ['State machine', 'Lifecycle', 'Entity has statuses'], ['Activity', 'Workflow', 'Branching processes'], ['Use case', 'Actors and goals', 'Scoping']] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: UML for LLD',
      table: [['Relationship', 'Notation', 'In code'], ['Association', 'Solid line, multiplicities', 'Field or collection'], ['Composition', 'Filled diamond', 'Whole creates and owns parts'], ['Aggregation', 'Hollow diamond', 'Parts passed in, shared'], ['Generalisation', 'Solid line, hollow triangle', 'Subclass'], ['Realisation', 'Dashed line, hollow triangle', 'Implements interface'], ['Dependency', 'Dashed arrow', 'Parameter, local, return type']],
      c: ['key', 'Get multiplicity and ownership right; the arrows then translate straight into code.'],
      o: { note: { t: 'Concept links: OOP modelling (Read & watch below).' } } },
  ],
  code: { title: 'PYTHON 3.11 · ORDER MODEL + MERMAID CLASS-DIAGRAM GENERATOR (DIAGRAM FROM CODE)', src: `from __future__ import annotations
import typing
from abc import ABC, abstractmethod
from dataclasses import dataclass, field, fields, is_dataclass
from decimal import Decimal
from enum import Enum

class OrderStatus(Enum):
    NEW = "new"; PAID = "paid"; SHIPPED = "shipped"

class OutOfStock(Exception): ...

@dataclass(frozen=True)
class Product:
    sku: str; price: Decimal

@dataclass
class OrderLine:                                  # part of an Order (composition)
    product: Product                              # association * -> 1
    qty: int
    def amount(self) -> Decimal: return self.product.price * self.qty

class PaymentGateway(ABC):                        # «interface»
    @abstractmethod
    def charge(self, amount: Decimal, ref: str) -> str: ...

class CardGateway(PaymentGateway):                # realisation
    def charge(self, amount: Decimal, ref: str) -> str: return f"ch_{ref}_{amount}"

@dataclass
class Warehouse:                                  # aggregates stock of products it does not own
    stock: dict[str, int] = field(default_factory=dict)
    def reserve(self, sku: str, qty: int) -> None:
        if self.stock.get(sku, 0) < qty: raise OutOfStock(sku)
        self.stock[sku] -= qty

@dataclass
class Order:
    id: int
    status: OrderStatus = OrderStatus.NEW         # association 1 -> 1 (enum)
    lines: list[OrderLine] = field(default_factory=list)   # composition 1 -> 1..*
    def add(self, product: Product, qty: int) -> None:
        self.lines.append(OrderLine(product, qty))          # the whole creates its parts
    def total(self) -> Decimal: return sum((l.amount() for l in self.lines), Decimal("0"))
    def pay(self, gw: PaymentGateway, wh: Warehouse) -> str:   # dependencies (parameters)
        for l in self.lines: wh.reserve(l.product.sku, l.qty)  # loop fragment
        charge_id = gw.charge(self.total(), f"o{self.id}")
        self.status = OrderStatus.PAID
        return charge_id

@dataclass
class Customer:
    id: int; name: str
    orders: list[Order] = field(default_factory=list)       # association 1 -> 0..*

def mermaid(*classes: type) -> str:
    """Emit a Mermaid classDiagram from dataclass fields and ABC subclassing."""
    out, names = ["classDiagram"], {c.__name__ for c in classes}
    for c in classes:
        if issubclass(c, Enum):
            out.append(f"  class {c.__name__} {{\\n    <<enumeration>>\\n" + "".join(f"    {m.name}\\n" for m in c) + "  }")
            continue
        hints = typing.get_type_hints(c) if is_dataclass(c) else {}
        members = [f"    -{f.name} {getattr(hints.get(f.name), '__name__', str(hints.get(f.name)))}" for f in fields(c)] if is_dataclass(c) else []
        methods = [f"    +{n}()" for n, v in vars(c).items() if callable(v) and not n.startswith("_")]
        stereo = ["    <<interface>>"] if ABC in c.__bases__ else []
        out.append(f"  class {c.__name__} {{\\n" + "\\n".join(stereo + members + methods) + "\\n  }")
        for base in c.__bases__:
            if base.__name__ in names: out.append(f"  {c.__name__} ..|> {base.__name__}")
        for f in fields(c) if is_dataclass(c) else []:
            t = hints[f.name]; args = typing.get_args(t)
            target = (args[-1] if args else t)
            tname = getattr(target, "__name__", "")
            if tname in names:
                arrow = '*-- "1..*"' if (c is Order and f.name == "lines") else '--> "*"' if args else '--> "1"'
                out.append(f"  {c.__name__} {arrow} {tname} : {f.name}")
    return "\\n".join(out)

if __name__ == "__main__":
    wh = Warehouse({"pen": 10, "pad": 1})
    o = Order(7); o.add(Product("pen", Decimal("1.50")), 2); o.add(Product("pad", Decimal("3.00")), 1)
    print("charge:", o.pay(CardGateway(), wh), "| status:", o.status.name, "| stock:", wh.stock)
    print(mermaid(Customer, Order, OrderLine, Product, OrderStatus, PaymentGateway, CardGateway, Warehouse))` },
  quiz: [
    ['A filled diamond on the Order end of Order—OrderLine means…', ['Aggregation', 'Composition: the order owns its lines’ lifecycle', 'Inheritance', 'Dependency'], 1, 'Owned parts.'],
    ['A dashed line with a hollow triangle means…', ['Extends', 'Implements (realisation)', 'Uses', 'Composes'], 1, 'Realisation.'],
    ['Multiplicity 0..* on an association usually becomes…', ['A single field', 'A collection field', 'A static method', 'An enum'], 1, 'Many.'],
  ],
},

'creational-patterns': {
  min: 24, ref: 'GoF Design Patterns ch.3 (Creational: Abstract Factory, Builder, Factory Method, Prototype, Singleton) · Goetz, JCiP §16.2 (safe publication, lazy init)',
  learn: ['See why scattering constructor calls couples code to concrete classes', 'Use factory method and a registry to pick implementations by configuration', 'Use abstract factory to create consistent families of objects', 'Use builder for objects with many optional parts and validation', 'Know singleton’s pitfalls, thread-safe lazy init, prototype cloning and object pools'],
  met: ['Pattern', 'Use when', 'Watch out'],
  nodes: {
    cli: { k: 'class', x: 110, y: 110, w: 170, l: 'AlertService', fs: ['- factory'], ms: ['+ alert(user, msg)'] },
    fac: { k: 'class', x: 390, y: 110, w: 230, l: 'NotifierFactory', fs: ['- registry: dict[str, type]'], ms: ['+ register(kind)', '+ create(kind, **cfg)'] },
    ntf: { k: 'class', x: 760, y: 110, w: 200, l: 'Notifier', sub: '«interface»', fs: [''], ms: ['+ send(to, msg)'] },
    em: { k: 'class', x: 650, y: 300, w: 160, l: 'EmailNotifier', fs: ['- smtp_host'], ms: ['+ send(to, msg)'] },
    sms: { k: 'class', x: 870, y: 300, w: 160, l: 'SmsNotifier', fs: ['- api_key'], ms: ['+ send(to, msg)'] },
    cf: { k: 'class', x: 390, y: 300, w: 220, l: 'CloudFactory', sub: '«interface»', fs: [''], ms: ['+ storage(): Storage', '+ queue(): Queue'] },
    aws: { k: 'class', x: 270, y: 460, w: 170, l: 'AwsFactory', fs: [''], ms: ['+ storage() → S3', '+ queue() → SQS'] },
    gcp: { k: 'class', x: 510, y: 460, w: 170, l: 'GcpFactory', fs: [''], ms: ['+ storage() → GCS', '+ queue() → PubSub'] },
    bld: { k: 'class', x: 120, y: 330, w: 200, l: 'RequestBuilder', fs: ['- method, url, headers', '- body, timeout, retries'], ms: ['+ header(k, v): self', '+ timeout(s): self', '+ build(): Request'] },
    sing: { k: 'class', x: 800, y: 460, w: 230, l: 'Config', sub: '«singleton»', fs: ['- _instance (static)', '- _lock (static)'], ms: ['+ instance(): Config'] },
    note: { k: 'text', x: 120, y: 480, w: 220, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'CONCEPT', n: 'Why', h: 'Why creation deserves patterns',
      p: ['Every `EmailNotifier(host=...)` written inside business logic hard-wires a concrete class, its constructor arguments and its configuration into that code. When SMS is added, or tests need a fake, or the cloud provider changes, every construction site must change. **Creational patterns** move the decision of *which* class and *how* to build it into one place.', 'GoF lists five: **Factory Method**, **Abstract Factory**, **Builder**, **Prototype** and **Singleton**. Detailed Python idioms for each are in Dunder Module 09 (e.g. [Factory Method](https://pranav-sri-vasthav-tenali-gnana.github.io/learn-python/#/dp-factory-method/1)); here we focus on how they appear in LLD designs.'],
      c: ['key', 'Creational patterns centralise “which class, configured how”, so callers depend on interfaces only.'],
      show: ['cli', 'ntf', 'note'], o: { note: { t: 'if kind == "email": EmailNotifier(...) scattered in 12 places' } }, m: ['creation', 'decouple new', '5 GoF patterns'] },
    { tag: 'PATTERN', n: 'Factory method', h: 'Factory method and the registry factory',
      p: ['**Factory Method** (GoF): a method whose job is to create an object, overridable by subclasses so each decides the concrete product. In practice LLD code often uses its everyday cousin, a **registry factory**: `NotifierFactory.create("sms", api_key=...)` looks up a class registered under a key (from config, a request, a DB row) and constructs it.', 'Callers depend only on `Notifier`; adding WhatsApp means one new class with `@NotifierFactory.register("whatsapp")`, no edits elsewhere (OCP). Keep factory logic dumb: mapping and construction, no business rules.'],
      c: ['key', 'A factory maps a key to a class and builds it; callers see only the interface. New kinds self-register.'],
      add: ['fac', 'em', 'sms'], f: [['cli', 'fac', 'acc2', 'create("sms")'], ['fac', 'sms', 'good', 'creates'], ['em', 'ntf', 'warn', 'implements'], ['sms', 'ntf', 'warn', 'implements'], ['cli', 'ntf', 'dim', 'uses']], o: { note: { t: '@NotifierFactory.register("sms") class SmsNotifier(Notifier): …' } }, m: ['factory', 'registry', 'OCP'] },
    { tag: 'PATTERN', n: 'Abstract factory', h: 'Abstract factory: consistent families',
      p: ['When objects come in **families** that must match, use **Abstract Factory**: an interface with one creation method per product (`storage()`, `queue()`), and one concrete factory per family (`AwsFactory` → S3 + SQS, `GcpFactory` → GCS + Pub/Sub). The application receives one factory and can never mix S3 with Pub/Sub by accident.', 'Classic uses: UI toolkits (light/dark widget sets), database dialects, test vs production infrastructure. Cost: adding a new *product type* (say `cache()`) touches every factory.'],
      c: ['tip', 'One factory per family guarantees matching products. New families are cheap; new product types are not.'],
      hide: ['em', 'sms'], add: ['cf', 'aws', 'gcp'], f: [['aws', 'cf', 'warn', 'implements'], ['gcp', 'cf', 'warn', 'implements'], ['cli', 'cf', 'acc2', 'uses one family']], o: { note: { t: 'factory = AwsFactory() if region.cloud == "aws" else GcpFactory()' } }, m: ['abstract factory', 'families', 'no mixing'] },
    { tag: 'PATTERN', n: 'Builder', h: 'Builder: many optional parts, validated once',
      p: ['A constructor with ten parameters, most optional, is error-prone (“telescoping constructors”). **Builder** collects parts step by step through a fluent API (`RequestBuilder("POST", url).header(...).timeout(5).retries(3).build()`) and **validates in `build()`**, returning an immutable object. GoF also uses a Director to run standard build sequences.', 'In Python, keyword arguments with defaults plus a frozen dataclass and `__post_init__` validation often replace a builder. Reach for a builder when construction is multi-step, order-dependent, or produces different representations (SQL query builders, document builders).'],
      c: ['tip', 'Builder = fluent steps + validation in build() → immutable product. Python kwargs often suffice.'],
      hide: ['cf', 'aws', 'gcp', 'fac'], add: ['bld'], f: [['cli', 'bld', 'acc2', 'builds']], o: { bld: { badge: 'validates in build()' }, note: { t: 'Request(...10 args...) ✗ · builder.header().timeout().build() ✓' } }, m: ['builder', 'fluent', 'immutable result'] },
    { tag: 'PATTERN', n: 'Singleton', h: 'Singleton: one instance, many caveats',
      p: ['**Singleton** guarantees one instance with global access (`Config.instance()`). It is the most overused pattern: it is **global mutable state** in disguise, hides dependencies, makes tests share state, and complicates concurrency. Legitimate uses: a process-wide resource that truly must be unique (a hardware device handle, a metrics registry), and even then prefer creating one instance in the composition root and injecting it.', 'If you implement it, make lazy initialisation **thread-safe**: double-checked locking (check, lock, check again, create). In Java use an enum singleton or the holder idiom; the `volatile` keyword matters for double-checked locking (JCiP §16.2). In Python a module-level instance is the idiomatic singleton.'],
      c: ['warn', 'Singleton = global state. Prefer one instance injected from main; if lazy, use double-checked locking.'],
      hide: ['bld'], add: ['sing'], f: [['cli', 'sing', 'dim', 'instance()']], o: { sing: { badge: 'double-checked lock' }, note: { t: 'if _inst is None: with lock: if _inst is None: _inst = Config()' } }, m: ['singleton', 'global state', 'thread-safe init'] },
    { tag: 'PATTERN', n: 'Prototype', h: 'Prototype: clone a configured object',
      p: ['**Prototype** creates new objects by **copying** a pre-configured instance instead of building from scratch: game units spawned from templates, documents from a styled template, test fixtures from a base object. A prototype registry maps names to template objects; `clone()` returns a deep copy you then tweak.', 'In Python `copy.deepcopy` (customisable via `__deepcopy__`) does the work. Watch shared references: a shallow copy shares nested lists, so mutating the clone’s list changes the template.'],
      c: ['tip', 'Clone templates with deepcopy; beware shallow copies sharing nested mutable state.'],
      hide: ['sing'], o: { note: { t: 'units["archer"].clone() → tweak level → spawn' } }, f: [] },
    { tag: 'PATTERN', n: 'Object pool', h: 'Bonus: object pools',
      p: ['An **object pool** (not GoF, but common in LLD) keeps a bounded set of expensive, reusable objects such as database connections, threads or parsers. `acquire()` hands one out (blocking or failing when exhausted), `release()` returns it after resetting its state. A semaphore or a blocking queue bounds the pool, which doubles as **backpressure**.', 'Pitfalls: leaks (always release in `finally` or a context manager), stale objects (validate on acquire), and sizing (too small starves throughput, too large overwhelms the database). Thread pools and connection pools are covered in m20.'],
      c: ['key', 'Pool = bounded reuse of expensive objects; acquire/release via context manager; size deliberately.'],
      o: { note: { t: 'with pool.connection() as conn: … (auto-release)' } } },
    { tag: 'TRADE-OFF', n: 'Choosing', h: 'Trade-off: choosing a creational pattern',
      p: ['Ask what varies. **Which class** (by config or input) → factory. **Which family** of related classes → abstract factory. **How a complex object is assembled** → builder. **Copy beats construct** (expensive or template-based setup) → prototype. **Exactly one instance** → create one in main and inject; singleton only if forced.', 'Plain constructors remain the right default when the class never varies. Dependency injection (passing collaborators in) already removes most of the need for factories inside business code: the factory moves to the composition root.'],
      c: ['key', 'Vary class → factory; vary family → abstract factory; complex assembly → builder; copy templates → prototype.'],
      table: [['Pattern', 'Use when', 'Watch out'], ['Factory / registry', 'Class chosen at runtime', 'Business logic in factory'], ['Abstract factory', 'Matching families', 'New product type touches all'], ['Builder', 'Many optional parts', 'Overkill vs kwargs'], ['Prototype', 'Clone configured templates', 'Shallow copies'], ['Singleton', 'Truly unique resource', 'Global state, tests, threads'], ['Object pool', 'Expensive reusable objects', 'Leaks, sizing']] },
    { tag: 'CONCURRENCY', n: 'Concurrency', h: 'Concurrency in creational code',
      p: ['Creation is a classic race: two threads both see “no instance yet” and create two singletons, or two requests register the same factory key. Guard lazy initialisation with a lock (double-checked), make registries immutable after start-up (register at import time, read-only afterwards), and make built products **immutable** (frozen dataclasses) so they can be shared freely between threads.', 'Pools must be thread-safe by construction: a `queue.Queue` or a `Semaphore` around a list.'],
      c: ['warn', 'Lazy init races, mutable registries and mutable products are the creational concurrency bugs.'],
      o: { note: { t: 'frozen=True products · registry filled at import · lock around lazy init' } } },
    { tag: 'CODE', n: 'Code', h: 'All five patterns in one runnable file',
      p: ['The code implements a registry **factory** for notifiers, an **abstract factory** for cloud families, a fluent **builder** for HTTP requests with validation and an immutable product, a thread-safe **singleton** proven with 20 racing threads, a **prototype** registry using deepcopy, and a tiny **pool** with a semaphore.', 'Java differences: factories often return interface types from static methods; builders are typically static nested classes; singletons use `enum` or the holder idiom; `Cloneable` is discouraged in favour of copy constructors.'],
      c: ['tip', 'Open “Build it”: factory, abstract factory, builder, singleton, prototype and pool, all runnable.'],
      show: ['cli', 'fac', 'ntf', 'em', 'sms', 'note'], o: { note: { t: 'Each pattern: ~15 lines, with a demo line proving it works.' } }, f: [['cli', 'fac', 'acc2', 'create'], ['fac', 'em', 'good', 'creates'], ['em', 'ntf', 'warn', 'implements'], ['sms', 'ntf', 'warn', 'implements']] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: creational patterns',
      table: [['Pattern', 'One-line intent'], ['Factory method / registry', 'Decide the concrete class in one place'], ['Abstract factory', 'Create matching families'], ['Builder', 'Assemble complex objects step by step, validate once'], ['Prototype', 'Clone a configured template'], ['Singleton', 'One instance (prefer inject-one)'], ['Object pool', 'Reuse expensive objects, bounded']],
      c: ['key', 'Put creation decisions in one place, keep products immutable, and avoid hidden global singletons.'],
      o: { note: { t: 'Python idioms: Dunder Module 09 (dp-factory-method … dp-singleton).' } } },
  ],
  code: { title: 'PYTHON 3.11 · FACTORY REGISTRY, ABSTRACT FACTORY, BUILDER, THREAD-SAFE SINGLETON, PROTOTYPE, POOL', src: `from __future__ import annotations
import copy, threading
from abc import ABC, abstractmethod
from contextlib import contextmanager
from dataclasses import dataclass, field

# ---- Factory (registry) ----
class Notifier(ABC):
    @abstractmethod
    def send(self, to: str, msg: str) -> str: ...

class NotifierFactory:
    _registry: dict[str, type[Notifier]] = {}
    @classmethod
    def register(cls, kind: str):
        def deco(klass: type[Notifier]):
            cls._registry[kind] = klass; return klass
        return deco
    @classmethod
    def create(cls, kind: str, **cfg) -> Notifier:
        try: return cls._registry[kind](**cfg)
        except KeyError: raise ValueError(f"unknown notifier {kind!r}") from None

@NotifierFactory.register("email")
class EmailNotifier(Notifier):
    def __init__(self, host: str = "smtp.local"): self.host = host
    def send(self, to, msg): return f"email via {self.host} -> {to}: {msg}"

@NotifierFactory.register("sms")
class SmsNotifier(Notifier):
    def __init__(self, api_key: str = "test"): self.api_key = api_key
    def send(self, to, msg): return f"sms -> {to}: {msg[:20]}"

# ---- Abstract factory ----
class CloudFactory(ABC):
    @abstractmethod
    def storage(self) -> str: ...
    @abstractmethod
    def queue(self) -> str: ...
class AwsFactory(CloudFactory):
    def storage(self): return "S3"
    def queue(self): return "SQS"
class GcpFactory(CloudFactory):
    def storage(self): return "GCS"
    def queue(self): return "PubSub"

# ---- Builder ----
@dataclass(frozen=True)
class Request:
    method: str; url: str; headers: tuple[tuple[str, str], ...]; timeout: float; retries: int; body: str | None

class RequestBuilder:
    def __init__(self, method: str, url: str):
        self._m, self._u, self._h, self._t, self._r, self._b = method.upper(), url, [], 10.0, 0, None
    def header(self, k: str, v: str) -> RequestBuilder: self._h.append((k, v)); return self
    def timeout(self, s: float) -> RequestBuilder: self._t = s; return self
    def retries(self, n: int) -> RequestBuilder: self._r = n; return self
    def body(self, b: str) -> RequestBuilder: self._b = b; return self
    def build(self) -> Request:
        if not self._u.startswith("https://"): raise ValueError("https only")
        if self._m == "GET" and self._b: raise ValueError("GET cannot have a body")
        if not 0 < self._t <= 60: raise ValueError("timeout must be in (0, 60]")
        return Request(self._m, self._u, tuple(self._h), self._t, self._r, self._b)

# ---- Singleton (thread-safe lazy init) ----
class Config:
    _instance: Config | None = None
    _lock = threading.Lock()
    created = 0
    def __init__(self): Config.created += 1; self.settings = {"region": "eu"}
    @classmethod
    def instance(cls) -> Config:
        if cls._instance is None:                 # fast path, no lock
            with cls._lock:
                if cls._instance is None:         # second check inside the lock
                    cls._instance = cls()
        return cls._instance

# ---- Prototype ----
@dataclass
class Unit:
    name: str; hp: int; skills: list[str] = field(default_factory=list)
    def clone(self, **changes) -> Unit:
        u = copy.deepcopy(self)                   # deep: the clone gets its own skills list
        for k, v in changes.items(): setattr(u, k, v)
        return u
PROTOTYPES = {"archer": Unit("archer", 80, ["shoot"]), "knight": Unit("knight", 150, ["block"])}

# ---- Object pool ----
class Pool:
    def __init__(self, factory, size: int):
        self._free = [factory() for _ in range(size)]; self._sem = threading.Semaphore(size); self._lock = threading.Lock()
    @contextmanager
    def item(self):
        self._sem.acquire()                       # blocks when exhausted: backpressure
        with self._lock: obj = self._free.pop()
        try: yield obj
        finally:
            with self._lock: self._free.append(obj)
            self._sem.release()

if __name__ == "__main__":
    print(NotifierFactory.create("sms").send("+44700", "Your order shipped today"))
    for f in (AwsFactory(), GcpFactory()): print(type(f).__name__, "->", f.storage(), "+", f.queue())
    req = RequestBuilder("post", "https://api.example.com/orders").header("Idempotency-Key", "o-7").timeout(5).body("{}").build()
    print(req.method, req.url, req.headers, req.timeout)
    ts = [threading.Thread(target=Config.instance) for _ in range(20)]
    for t in ts: t.start()
    for t in ts: t.join()
    print("Config instances created:", Config.created)          # 1
    a = PROTOTYPES["archer"].clone(name="archer#2"); a.skills.append("volley")
    print(a, "| template untouched:", PROTOTYPES["archer"].skills)
    pool = Pool(lambda: object(), size=2)
    with pool.item() as c1, pool.item() as c2: print("pool handed out", len({id(c1), id(c2)}), "distinct objects")` },
  quiz: [
    ['Which pattern guarantees matching families such as S3 + SQS or GCS + Pub/Sub?', ['Builder', 'Abstract factory', 'Prototype', 'Singleton'], 1, 'Families.'],
    ['Why is double-checked locking used in a lazy singleton?', ['To avoid using a lock at all', 'To avoid two threads creating two instances while keeping the fast path lock-free', 'For logging', 'To clone objects'], 1, 'Race on init.'],
    ['What risk does a shallow copy create in the prototype pattern?', ['Slower clones', 'The clone and the template share nested mutable objects', 'Lost methods', 'Thread deadlock'], 1, 'Shared state.'],
  ],
},

'structural-patterns': {
  min: 24, ref: 'GoF Design Patterns ch.4 (Structural: Adapter, Bridge, Composite, Decorator, Facade, Flyweight, Proxy)',
  learn: ['Wrap incompatible APIs with adapters behind your own interface', 'Stack behaviour with decorators and control access with proxies, and tell them apart', 'Hide a messy subsystem behind a facade', 'Treat trees uniformly with composite and split two hierarchies with bridge', 'Share immutable state with flyweights and do the memory maths'],
  met: ['Pattern', 'Intent', 'Same interface?'],
  nodes: {
    st: { k: 'class', x: 500, y: 90, w: 220, l: 'Storage', sub: '«interface»', fs: [''], ms: ['+ read(key): bytes', '+ write(key, data)'] },
    s3: { k: 'class', x: 150, y: 290, w: 170, l: 'S3Storage', fs: ['- bucket'], ms: ['+ read / write'] },
    leg: { k: 'class', x: 150, y: 460, w: 220, l: 'LegacyBlobClient', sub: 'third-party', fs: [''], ms: ['+ get_blob(container, name)', '+ put_blob(container, name, b)'] },
    adp: { k: 'class', x: 410, y: 290, w: 190, l: 'LegacyAdapter', fs: ['- client: LegacyBlobClient'], ms: ['+ read / write'] },
    dec: { k: 'class', x: 640, y: 290, w: 180, l: 'RetryingStorage', sub: 'decorator', fs: ['- inner: Storage'], ms: ['+ read / write (retry)'] },
    prx: { k: 'class', x: 870, y: 290, w: 180, l: 'CachingProxy', sub: 'proxy', fs: ['- inner: Storage', '- cache: dict'], ms: ['+ read (cached)'] },
    fac: { k: 'class', x: 500, y: 90, w: 240, l: 'CheckoutFacade', fs: ['- inventory, payments, shipping'], ms: ['+ place_order(cart, card)'] },
    sub1: { k: 'class', x: 230, y: 300, w: 160, l: 'Inventory', fs: [''], ms: ['+ reserve(items)'] },
    sub2: { k: 'class', x: 500, y: 300, w: 160, l: 'Payments', fs: [''], ms: ['+ charge(card, amt)'] },
    sub3: { k: 'class', x: 770, y: 300, w: 160, l: 'Shipping', fs: [''], ms: ['+ schedule(addr)'] },
    fsn: { k: 'class', x: 500, y: 90, w: 200, l: 'FsNode', sub: '«interface»', fs: [''], ms: ['+ size(): int', '+ name: str'] },
    fol: { k: 'class', x: 330, y: 300, w: 200, l: 'Folder', sub: 'composite', fs: ['- children: list[FsNode]'], ms: ['+ add(node)', '+ size() = Σ children'] },
    fil: { k: 'class', x: 680, y: 300, w: 170, l: 'File', sub: 'leaf', fs: ['- bytes: int'], ms: ['+ size()'] },
    fw: { k: 'chips', x: 500, y: 460, w: 420, l: 'FLYWEIGHT: 1 M TREES SHARE 3 TreeType OBJECTS', c: ['oak (mesh, texture)', 'pine (mesh, texture)', 'birch (mesh, texture)', 'x, y per tree'] },
    note: { k: 'text', x: 820, y: 470, w: 300, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'CONCEPT', n: 'Overview', h: 'Structural patterns: composing objects',
      p: ['Structural patterns describe how classes and objects are **composed into larger structures** while keeping them flexible. Four are **wrappers** around another object (Adapter, Decorator, Proxy, Facade), one builds **trees** (Composite), one splits **two hierarchies** (Bridge), and one **shares state** to save memory (Flyweight).', 'The wrappers look alike in code (an object holding another object), so learn them by **intent**. Python idioms for each are in Dunder Module 09, e.g. [Decorator](https://pranav-sri-vasthav-tenali-gnana.github.io/learn-python/#/dp-decorator/1).'],
      c: ['key', 'Wrappers differ by intent: convert (adapter), add (decorator), control (proxy), simplify (facade).'],
      show: ['st', 's3', 'note'], f: [['s3', 'st', 'warn', 'implements']], o: { note: { t: 'Running example: a Storage interface used by the app.' } }, m: ['structural', 'compose', 'intent matters'] },
    { tag: 'PATTERN', n: 'Adapter', h: 'Adapter: make a foreign API fit your interface',
      p: ['You must use a third-party `LegacyBlobClient` with `get_blob(container, name)` and `put_blob(...)`, but your code speaks `Storage.read(key)` / `write(key, data)`. An **Adapter** implements `Storage` and translates each call to the client’s API (splitting keys into container and name, mapping exceptions to your own).', 'Adapters keep vendor APIs at the edge (an **anti-corruption layer**): swapping vendors means writing a new adapter, not editing callers. Class adapters (multiple inheritance) exist, but object adapters (composition) are the norm.'],
      c: ['key', 'Adapter = implements your interface, delegates to the foreign one, translating calls and errors.'],
      add: ['leg', 'adp'], f: [['s3', 'st', 'warn', 'implements'], ['adp', 'st', 'warn', 'implements'], ['adp', 'leg', 'acc2', 'wraps / translates']], o: { adp: { badge: 'converts' }, note: { t: 'read("img/cat.png") → get_blob("img", "cat.png")' } }, m: ['adapter', 'translate', 'edge'] },
    { tag: 'PATTERN', n: 'Decorator', h: 'Decorator: add behaviour, same interface, stackable',
      p: ['A **Decorator** implements the same interface as the object it wraps and adds behaviour before or after delegating: `RetryingStorage(inner)` retries failed reads; `TimingStorage(inner)` records latency; `EncryptingStorage(inner)` encrypts writes. Because each takes and returns a `Storage`, they **stack** in any order: `Timing(Retrying(Encrypting(S3Storage())))`.', 'This adds features without subclass explosion and without touching S3Storage (OCP). Python’s `@decorator` syntax applies the same idea to functions (`functools.wraps`); the GoF pattern applies to objects.'],
      c: ['key', 'Decorator = same interface, wraps an instance, adds behaviour; decorators compose in layers.'],
      add: ['dec'], f: [['dec', 'st', 'warn', 'implements'], ['dec', 's3', 'acc2', 'wraps (inner)'], ['adp', 'leg', 'dim', 'wraps']], o: { dec: { badge: 'adds behaviour' }, adp: { badge: null }, note: { t: 'Timing(Retrying(Encrypting(S3Storage())))' } }, m: ['decorator', 'stackable', 'no subclass explosion'] },
    { tag: 'PATTERN', n: 'Proxy', h: 'Proxy: same interface, controls access',
      p: ['A **Proxy** also implements the same interface and holds the real subject, but its intent is **control**: a **virtual proxy** delays creating an expensive object until first use; a **protection proxy** checks permissions; a **remote proxy** hides a network call (gRPC stubs); a **caching proxy** returns cached results.', 'Structurally a caching proxy and a decorator are twins; the difference is intent and lifecycle: a proxy usually manages or stands in for the real subject (creating it lazily, guarding it), while decorators are layered by the client to add features.'],
      c: ['tip', 'Proxy = stand-in controlling access (lazy, auth, remote, cache). Decorator = client-stacked features.'],
      add: ['prx'], f: [['prx', 'st', 'warn', 'implements'], ['prx', 'dec', 'acc2', 'controls inner'], ['dec', 's3', 'dim', 'wraps']], o: { prx: { badge: 'controls access' }, dec: { badge: null }, note: { t: 'CachingProxy(Retrying(S3Storage())): hit → no network' } }, m: ['proxy', 'lazy / auth / cache', 'stand-in'] },
    { tag: 'PATTERN', n: 'Facade', h: 'Facade: one simple door to a subsystem',
      p: ['Placing an order touches inventory, payments, shipping, pricing and email, each with its own API and ordering rules. A **Facade** (`CheckoutFacade.place_order(cart, card)`) offers one simple operation that orchestrates the subsystem; clients don’t learn its internals, and the subsystem can change behind it.', 'A facade doesn’t forbid direct access for advanced clients, and it should stay thin: orchestration, not business rules that belong in the subsystems. Service-layer classes in LLD answers are often facades.'],
      c: ['key', 'Facade = simple entry point that orchestrates a subsystem; keep it thin.'],
      show: ['fac', 'sub1', 'sub2', 'sub3', 'note'], f: [['fac', 'sub1', 'acc2', '1 reserve'], ['fac', 'sub2', 'acc2', '2 charge'], ['fac', 'sub3', 'acc2', '3 schedule']], o: { note: { t: 'client → place_order(cart, card): one call instead of five' } }, m: ['facade', 'simplify', 'thin'] },
    { tag: 'PATTERN', n: 'Composite', h: 'Composite: treat leaves and branches alike',
      p: ['A file system has files (leaves) and folders (containers holding files and folders). **Composite** gives both the same interface (`FsNode.size()`), and a folder implements it by delegating to its children: `size() = sum(child.size())`. Client code walks a tree without asking “file or folder?”.', 'Uses: file systems, UI component trees, organisation charts, menus, expression trees, bill of materials. Decide where child-management methods (`add`, `remove`) live: on the composite only (type-safe) or on the interface (uniform but leaves must refuse). m22’s in-memory file system builds on this.'],
      c: ['key', 'Composite = shared interface for leaf and container; containers recurse over children.'],
      show: ['fsn', 'fol', 'fil', 'note'], f: [['fol', 'fsn', 'warn', 'implements'], ['fil', 'fsn', 'warn', 'implements'], ['fol', 'fsn', 'good', 'has 0..∗ children']], o: { note: { t: 'root.size() = Σ children.size() (recursive)' } }, m: ['composite', 'part–whole', 'recursion'] },
    { tag: 'PATTERN', n: 'Bridge', h: 'Bridge: two hierarchies, connected by composition',
      p: ['Shapes (circle, square) × renderers (SVG, canvas, PDF) as subclasses produce `SvgCircle`, `CanvasCircle`, `PdfSquare`… m × n classes. **Bridge** splits the **abstraction** hierarchy (Shape) from the **implementation** hierarchy (Renderer) and connects them by composition: `Circle(renderer).draw()` calls `renderer.circle(x, y, r)`.', 'It is composition over inheritance applied to two independently varying dimensions, chosen up front. Real examples: JDBC (API × drivers), remote controls × devices, logging front-ends × sinks.'],
      c: ['tip', 'Bridge = abstraction holds an implementation interface; both vary independently (m + n, not m × n).'],
      show: ['note'], o: { note: { t: 'Circle(SvgRenderer()).draw() → renderer.circle(…) · 2 shapes + 3 renderers = 5 classes, not 6' } } },
    { tag: 'PATTERN', n: 'Flyweight', h: 'Flyweight: share intrinsic state',
      p: ['A forest of **1 million trees**, each with its own 2 MB mesh and texture, needs 2 TB. But there are only 3 species. **Flyweight** separates **intrinsic** state (shared, immutable: mesh, texture, colour) into a few `TreeType` objects from **extrinsic** state (per-instance: x, y, scale) stored compactly. A factory returns the existing flyweight for a key.', 'Memory becomes 3 × 2 MB + 1 M × ~16 bytes ≈ 22 MB. Other uses: glyphs in text editors, chess piece images, interned strings (`sys.intern`), Python’s small-int cache. Flyweights must be immutable to be shared safely, including across threads.'],
      c: ['key', 'Flyweight = few shared immutable objects for intrinsic state + compact per-instance extrinsic state.'],
      add: ['fw'], o: { fw: { hl: [0, 1, 2] }, note: { t: '1 M × 2 MB = 2 TB → 3 × 2 MB + 1 M × 16 B ≈ 22 MB' } }, m: ['flyweight', 'intrinsic shared', '2 TB → 22 MB'] },
    { tag: 'TRADE-OFF', n: 'Wrappers compared', h: 'Trade-off: telling the wrappers apart',
      p: ['All four wrappers hold another object. Ask **what the wrapper changes**: the *interface* (Adapter converts it; Facade simplifies a whole subsystem into a new one) or the *behaviour behind the same interface* (Decorator adds features; Proxy controls access or location).', 'Costs: every wrapper adds indirection and a stack frame; long decorator chains can obscure what happens; proxies can hide expensive remote calls behind innocent-looking method calls (a classic distributed-systems trap, DDIA ch.4 on RPC).'],
      c: ['key', 'Changes the interface → adapter/facade. Same interface, extra behaviour → decorator. Same interface, control → proxy.'],
      show: ['st', 's3', 'leg', 'adp', 'dec', 'prx', 'note'], f: [['s3', 'st', 'warn', 'implements'], ['adp', 'leg', 'acc2', 'converts'], ['dec', 's3', 'acc2', 'adds'], ['prx', 'dec', 'acc2', 'controls']], o: { note: { t: 'Remote proxies make network calls look local: name and document them.' } }, table: [['Pattern', 'Intent', 'Same interface?'], ['Adapter', 'Convert an interface', 'No (target ≠ adaptee)'], ['Facade', 'Simplify a subsystem', 'New, simpler one'], ['Decorator', 'Add behaviour, stackable', 'Yes'], ['Proxy', 'Control access / lazy / remote', 'Yes'], ['Composite', 'Uniform trees', 'Yes (leaf + composite)'], ['Bridge', 'Split two hierarchies', '—'], ['Flyweight', 'Share intrinsic state', '—']] },
    { tag: 'CODE', n: 'Code', h: 'All seven structural patterns, runnable',
      p: ['The code builds the storage stack (`LegacyAdapter`, `RetryingStorage` decorator over a flaky store, `CachingProxy` with hit counting), a `CheckoutFacade`, a composite file tree computing sizes recursively, a bridge of shapes × renderers, and a flyweight forest that reports how few `TreeType` objects exist for 100,000 trees.', 'Java differences: decorators and proxies implement the interface explicitly; `java.lang.reflect.Proxy` generates dynamic proxies; flyweights are classic in `Integer.valueOf` caching.'],
      c: ['tip', 'Open “Build it”: adapter, decorator, proxy, facade, composite, bridge and flyweight in one runnable file.'],
      show: ['st', 's3', 'leg', 'adp', 'dec', 'prx', 'note'], o: { note: { t: 'CachingProxy(RetryingStorage(LegacyAdapter(client)))' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: structural patterns',
      table: [['Pattern', 'One-line intent'], ['Adapter', 'Make a foreign interface fit yours'], ['Decorator', 'Layer behaviour on the same interface'], ['Proxy', 'Stand in to control access, laziness or location'], ['Facade', 'One simple entry to a subsystem'], ['Composite', 'Leaves and containers share an interface'], ['Bridge', 'Abstraction × implementation by composition'], ['Flyweight', 'Share immutable intrinsic state']],
      c: ['key', 'Name the intent and the structural pattern follows; most are composition plus delegation.'],
      show: ['fsn', 'fol', 'fil', 'fw', 'note'], o: { note: { t: 'Python idioms: Dunder Module 09 (dp-adapter … dp-proxy).' } }, f: [['fol', 'fsn', 'warn', 'implements'], ['fil', 'fsn', 'warn', 'implements']] },
  ],
  code: { title: 'PYTHON 3.11 · ADAPTER, DECORATOR, PROXY, FACADE, COMPOSITE, BRIDGE, FLYWEIGHT', src: `from __future__ import annotations
import random
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from functools import lru_cache

class Storage(ABC):
    @abstractmethod
    def read(self, key: str) -> bytes: ...
    @abstractmethod
    def write(self, key: str, data: bytes) -> None: ...

class LegacyBlobClient:                           # third-party API we cannot change
    def __init__(self): self._blobs: dict[tuple[str, str], bytes] = {}
    def get_blob(self, container: str, name: str) -> bytes:
        if random.random() < 0.3: raise ConnectionError("flaky network")
        return self._blobs[(container, name)]
    def put_blob(self, container: str, name: str, b: bytes) -> None: self._blobs[(container, name)] = b

class LegacyAdapter(Storage):                     # Adapter: converts the interface
    def __init__(self, client: LegacyBlobClient): self.client = client
    def read(self, key):
        container, name = key.split("/", 1)
        return self.client.get_blob(container, name)
    def write(self, key, data):
        container, name = key.split("/", 1)
        self.client.put_blob(container, name, data)

class RetryingStorage(Storage):                   # Decorator: same interface, adds retries
    def __init__(self, inner: Storage, attempts: int = 5): self.inner, self.attempts = inner, attempts
    def read(self, key):
        for i in range(self.attempts):
            try: return self.inner.read(key)
            except ConnectionError:
                if i == self.attempts - 1: raise
    def write(self, key, data): self.inner.write(key, data)

class CachingProxy(Storage):                      # Proxy: controls access to the real subject
    def __init__(self, inner: Storage): self.inner, self.cache, self.hits = inner, {}, 0
    def read(self, key):
        if key in self.cache: self.hits += 1; return self.cache[key]
        self.cache[key] = self.inner.read(key); return self.cache[key]
    def write(self, key, data): self.cache.pop(key, None); self.inner.write(key, data)

class CheckoutFacade:                             # Facade: one call orchestrates a subsystem
    def place_order(self, items: list[str], card: str) -> str:
        reserved = [f"reserved {i}" for i in items]                 # inventory
        charge = f"charged {card[-4:]} {len(items) * 10}"            # payments
        ship = "shipping booked"                                     # shipping
        return " | ".join([*reserved, charge, ship])

class FsNode(ABC):                                # Composite
    def __init__(self, name: str): self.name = name
    @abstractmethod
    def size(self) -> int: ...
class File(FsNode):
    def __init__(self, name: str, nbytes: int): super().__init__(name); self.nbytes = nbytes
    def size(self): return self.nbytes
class Folder(FsNode):
    def __init__(self, name: str): super().__init__(name); self.children: list[FsNode] = []
    def add(self, *nodes: FsNode) -> Folder: self.children += nodes; return self
    def size(self): return sum(c.size() for c in self.children)

class Renderer(ABC):                              # Bridge: implementation hierarchy
    @abstractmethod
    def circle(self, r: float) -> str: ...
class SvgRenderer(Renderer):
    def circle(self, r): return f'<circle r="{r}"/>'
class AsciiRenderer(Renderer):
    def circle(self, r): return "o" * int(r)
class Shape(ABC):                                 # abstraction hierarchy holds a Renderer
    def __init__(self, renderer: Renderer): self.renderer = renderer
    @abstractmethod
    def draw(self) -> str: ...
class Circle(Shape):
    def __init__(self, renderer: Renderer, r: float): super().__init__(renderer); self.r = r
    def draw(self): return self.renderer.circle(self.r)

@dataclass(frozen=True)
class TreeType:                                   # Flyweight: intrinsic, immutable, shared
    species: str; mesh_mb: int = 2
@lru_cache(maxsize=None)
def tree_type(species: str) -> TreeType: return TreeType(species)
@dataclass
class Tree:                                       # extrinsic state stays per instance
    x: float; y: float; kind: TreeType

if __name__ == "__main__":
    random.seed(3)
    store = CachingProxy(RetryingStorage(LegacyAdapter(LegacyBlobClient())))
    store.write("img/cat.png", b"PNG...")
    for _ in range(3): store.read("img/cat.png")
    print("proxy hits:", store.hits)
    print(CheckoutFacade().place_order(["book", "pen"], "4242424242424242"))
    root = Folder("/").add(File("a.txt", 120), Folder("docs").add(File("cv.pdf", 3000), File("n.md", 80)))
    print("tree size:", root.size())
    for r in (SvgRenderer(), AsciiRenderer()): print(Circle(r, 5).draw())
    forest = [Tree(random.random(), random.random(), tree_type(random.choice(["oak", "pine", "birch"]))) for _ in range(100_000)]
    print("trees:", len(forest), "| distinct TreeType objects:", len({id(t.kind) for t in forest}))` },
  quiz: [
    ['Which pattern converts a third-party interface into the one your code expects?', ['Decorator', 'Adapter', 'Flyweight', 'Bridge'], 1, 'Convert.'],
    ['Decorator and proxy both keep the same interface. What mainly distinguishes them?', ['Language', 'Intent: decorators add stackable behaviour; proxies control access to a subject', 'Speed', 'Proxies cannot cache'], 1, 'Intent.'],
    ['Flyweight saves memory by…', ['Compressing objects', 'Sharing immutable intrinsic state across many instances', 'Deleting objects', 'Using threads'], 1, 'Sharing.'],
  ],
},

'behavioral-patterns': {
  min: 28, ref: 'GoF Design Patterns ch.5 (Behavioural: Chain of Responsibility, Command, Iterator, Mediator, Memento, Observer, State, Strategy, Template Method, Visitor)',
  learn: ['Swap algorithms with strategy and react to events with observer', 'Model lifecycles with the state pattern instead of flag soup', 'Encapsulate requests as commands for undo, queues and macros', 'Pass requests along a chain of handlers and fix a skeleton with template method', 'Traverse with iterators and add operations with visitors, and choose between them'],
  met: ['Pattern', 'Varies', 'LLD example'],
  nodes: {
    ctx: { k: 'class', x: 160, y: 100, w: 200, l: 'RideFare', fs: ['- strategy: FareStrategy'], ms: ['+ quote(km, min)'] },
    fs: { k: 'class', x: 500, y: 100, w: 220, l: 'FareStrategy', sub: '«interface»', fs: [''], ms: ['+ price(km, min): Decimal'] },
    f1: { k: 'class', x: 400, y: 290, w: 170, l: 'StandardFare', fs: [''], ms: ['+ price(...)'] },
    f2: { k: 'class', x: 620, y: 290, w: 170, l: 'SurgeFare', fs: ['- multiplier'], ms: ['+ price(...)'] },
    bus: { k: 'class', x: 830, y: 100, w: 210, l: 'EventBus', sub: 'subject', fs: ['- subs: dict[str, list]'], ms: ['+ subscribe(evt, fn)', '+ publish(evt, data)'] },
    o1: { k: 'class', x: 850, y: 290, w: 170, l: 'EmailListener', sub: 'observer', fs: [''], ms: ['+ on_order(data)'] },
    sm: { k: 'chips', x: 500, y: 450, w: 460, l: 'VENDING STATES (State pattern)', c: ['Idle', 'HasMoney', 'Dispensing', 'SoldOut'] },
    cmd: { k: 'class', x: 160, y: 300, w: 200, l: 'Command', sub: '«interface»', fs: [''], ms: ['+ execute()', '+ undo()'] },
    chain: { k: 'chips', x: 160, y: 450, w: 280, l: 'CHAIN: ATM dispensers', c: ['$100', '$50', '$20', '$10'] },
    note: { k: 'text', x: 830, y: 450, w: 290, l: 'NOTE', t: '—' },
  },
  steps: [
    { tag: 'CONCEPT', n: 'Overview', h: 'Behavioural patterns: who does what, and when',
      p: ['Behavioural patterns distribute **responsibility and communication** between objects: which object chooses an algorithm, who is told when something happens, who handles a request, how a lifecycle is enforced. They are the patterns you will reach for most in LLD classics: strategy for pricing and matching, state for vending machines, elevators and ATMs, observer for notifications, command for undo, chain of responsibility for cash dispensing and request pipelines.', 'Each is introduced once here with an LLD-flavoured example; the classics in m21–m22 reuse them by name. Python idioms for all of them are in Dunder Module 09, e.g. [State](https://pranav-sri-vasthav-tenali-gnana.github.io/learn-python/#/dp-state/1).'],
      c: ['key', 'Behavioural patterns assign responsibilities: which algorithm, who reacts, who handles, which state.'],
      show: ['note'], o: { note: { t: 'Strategy · Observer · State · Command · Chain · Template · Iterator · Visitor' } }, m: ['behavioural', 'responsibility', 'communication'] },
    { tag: 'PATTERN', n: 'Strategy', h: 'Strategy: interchangeable algorithms',
      p: ['A ride app prices trips differently by time and demand: standard, surge, flat airport fare, subscription discount. **Strategy** puts each algorithm behind one interface (`FareStrategy.price(km, minutes)`) and lets the context (`RideFare`) hold one and delegate. The strategy can be chosen at runtime from config or conditions, and new ones are new classes.', 'In Python a strategy can be a plain function (`Callable[[float, float], Decimal]`); use a class when it carries configuration or several methods. Strategy appears in parking fees, matching algorithms, eviction policies, split rules and rate-limit algorithms throughout the LLD modules.'],
      c: ['key', 'Strategy = algorithm behind an interface, held by a context, swappable at runtime.'],
      show: ['ctx', 'fs', 'f1', 'f2', 'note'], f: [['ctx', 'fs', 'good', 'has 1 (delegates)'], ['f1', 'fs', 'warn', 'implements'], ['f2', 'fs', 'warn', 'implements']], o: { note: { t: 'RideFare(SurgeFare(1.8)).quote(12 km, 25 min)' } }, m: ['strategy', 'swap algorithm', 'OCP'] },
    { tag: 'PATTERN', n: 'Observer', h: 'Observer: tell interested parties',
      p: ['When an order is placed, email, analytics, loyalty points and inventory should react, but the order code shouldn’t know about any of them. **Observer** lets observers **subscribe** to a subject (or an event bus) and get notified on **publish**. Adding a reaction means subscribing a new listener; the publisher is unchanged.', 'Design choices: **synchronous** notification (simple, but a slow or failing listener hurts the publisher; isolate exceptions) vs **asynchronous** (queue per listener, as in pub/sub systems). Watch for memory leaks from forgotten subscriptions (weak references help) and for notification order assumptions.'],
      c: ['key', 'Observer = subscribe/publish; publishers don’t know listeners. Isolate listener failures; consider async.'],
      show: ['bus', 'o1', 'note'], f: [['o1', 'bus', 'acc2', 'subscribe("order_placed")'], ['bus', 'o1', 'good', 'notify(data)']], o: { note: { t: 'bus.publish("order_placed", order) → email, analytics, loyalty' } }, m: ['observer', 'pub/sub', 'decoupled reactions'] },
    { tag: 'PATTERN', n: 'State', h: 'State: behaviour that depends on lifecycle',
      p: ['A vending machine reacts differently to “insert money” when idle, when it already has money, while dispensing, or when sold out. Booleans like `has_money`, `dispensing`, `sold_out` multiply into impossible combinations. The **State** pattern gives each state a class implementing the same event methods (`insert`, `select`, `dispense`); the context delegates to its current state object, and states decide transitions (`context.state = HasMoney()`).', 'For a handful of states with simple rules, an **enum plus transition table** (as in the task manager) is lighter. Use state classes when behaviour per state is substantial. You will implement both styles in the vending machine, elevator and ATM.'],
      c: ['key', 'State = one class per state handling events and choosing transitions; no flag soup or giant switch.'],
      show: ['sm', 'note'], o: { sm: { hl: [0, 1] }, note: { t: 'Idle --insert--> HasMoney --select--> Dispensing --done--> Idle / SoldOut' } }, m: ['state', 'class per state', 'no flag soup'] },
    { tag: 'PATTERN', n: 'Command', h: 'Command: requests as objects',
      p: ['**Command** wraps a request in an object with `execute()` (and often `undo()`): `InsertText(doc, pos, "hi")`, `DeleteRange(doc, 3, 9)`, `MoveTask(task, DONE)`. Because requests are objects you can **queue** them (job systems), **log** and **replay** them (audit, event sourcing), build **macros** (composite commands) and implement **undo/redo** with two stacks.', 'The invoker (button, scheduler, remote control) knows only the Command interface; receivers (documents, devices) do the work. Undo requires each command to store enough state to reverse itself (or a memento of the receiver).'],
      c: ['key', 'Command = request object with execute/undo; enables queues, logs, macros and undo/redo stacks.'],
      show: ['cmd', 'note'], o: { note: { t: 'undo stack: [Insert("hi"), Delete(3..9)] → undo() pops and reverses' } }, m: ['command', 'undo/redo', 'queue + replay'] },
    { tag: 'PATTERN', n: 'Chain', h: 'Chain of responsibility: pass it along',
      p: ['A request travels along a **chain of handlers**; each handles it, partly handles and passes on, or passes it untouched. ATM cash dispensing: the $100 handler gives as many hundreds as possible and passes the remainder to $50, then $20, then $10. Web middleware: authenticate → rate-limit → validate → route. Logging frameworks pass records through level filters.', 'Handlers know only “the next handler”, so you can reorder, insert or remove them without touching others. Ensure there is a terminal behaviour (an error if nobody can complete the request, e.g. an amount not divisible by $10).'],
      c: ['tip', 'Chain = handlers linked by next; each handles or forwards. Always define what happens at the end.'],
      show: ['chain', 'note'], o: { chain: { hl: [0, 1, 2] }, note: { t: '$380 → 3 × $100 → 1 × $50 → 1 × $20 → 1 × $10' } }, m: ['chain', 'next handler', 'ATM, middleware'] },
    { tag: 'PATTERN', n: 'Template method', h: 'Template method: fixed skeleton, variable steps',
      p: ['A report exporter always does fetch → transform → write → notify, but CSV and PDF exports differ in transform and write. **Template Method** defines the skeleton in a base class method (`export()`), calling abstract steps (`transform`, `write`) and optional **hooks** (`after_write`) that subclasses override. The order is fixed in one place; variations live in subclasses.', 'It is inheritance-based (the “Hollywood principle”: don’t call us, we’ll call you), common in frameworks (test cases’ setUp/tearDown, request handlers). If steps vary independently, prefer composing strategies instead.'],
      c: ['tip', 'Template method = base class fixes the algorithm’s order; subclasses fill in steps and hooks.'],
      show: ['note'], o: { note: { t: 'export(): data = fetch(); rows = transform(data); write(rows); after_write()' } } },
    { tag: 'PATTERN', n: 'Iterator & visitor', h: 'Iterator and visitor',
      p: ['**Iterator** traverses a collection without exposing its structure: a playlist, a tree, a paginated API. In Python, implement `__iter__` (often as a generator with `yield`) and every `for` loop, comprehension and `sum()` just works; lazy generators also stream huge or infinite sequences.', '**Visitor** adds new **operations** over an object structure (a composite tree or AST) without editing each node class: nodes implement `accept(visitor)` calling `visitor.visit_file(self)` (double dispatch). Adding operations (size report, search, export) is easy; adding node types is costly (every visitor changes). Python 3.10’s `match` statement often replaces visitors for small cases.'],
      c: ['key', 'Iterator = traverse without exposing internals (generators). Visitor = new operations over a fixed set of node types.'],
      show: ['note'], o: { note: { t: 'for track in playlist: … (iterator) · tree.accept(SizeVisitor()) (visitor)' } }, m: ['iterator', 'visitor', 'double dispatch'] },
    { tag: 'PATTERN', n: 'Mediator & memento', h: 'Also useful: mediator and memento',
      p: ['**Mediator** centralises communication between many objects that would otherwise reference each other: a chat room routes messages between users; an air-traffic controller coordinates planes; an elevator **dispatcher** assigns calls to cars instead of cars negotiating among themselves.', '**Memento** captures an object’s state snapshot without exposing internals, so it can be restored later: editor undo, game save points, transaction rollback. It pairs naturally with Command for undo. The remaining GoF pattern, **Interpreter**, matters mostly for small languages (rule engines, query DSLs).'],
      c: ['tip', 'Mediator = hub replacing many-to-many references (dispatcher). Memento = restorable snapshot (undo, save).'],
      show: ['note'], o: { note: { t: 'ElevatorDispatcher (mediator) · Editor.save() → Memento → restore()' } } },
    { tag: 'TRADE-OFF', n: 'Choosing', h: 'Trade-off: choosing a behavioural pattern',
      p: ['Ask what varies or what must be decoupled. Algorithm varies → **strategy**. Behaviour varies with lifecycle → **state**. Many parties react to events → **observer**. Requests must be queued, logged or undone → **command**. A request may be handled by one of several handlers in order → **chain**. Fixed algorithm order with variable steps → **template method**. Traversal → **iterator**. New operations over stable node types → **visitor**. Many-to-many coordination → **mediator**.', 'All add indirection; a short `if` is still better than a pattern for two stable cases.'],
      c: ['key', 'Match the pattern to the varying thing; keep simple conditionals for simple cases.'],
      show: ['ctx', 'fs', 'bus', 'sm', 'cmd', 'chain', 'note'], f: [['ctx', 'fs', 'good', 'strategy'], ['bus', 'fs', 'dim', '']], o: { note: { t: 'Reused later: strategy (fares, splits), state (vending, ATM, elevator), chain (ATM), observer (notifications)' } }, table: [['Pattern', 'Varies', 'LLD example'], ['Strategy', 'Algorithm', 'Parking fee, ride fare, split rule'], ['Observer', 'Who reacts', 'Notifications, price alerts'], ['State', 'Behaviour by lifecycle', 'Vending machine, ATM, elevator'], ['Command', 'Requests as data', 'Undo, job queue'], ['Chain', 'Who handles', 'ATM dispensing, middleware, loggers'], ['Template', 'Steps of fixed algorithm', 'Exporters, game turns'], ['Iterator', 'Traversal', 'Playlists, paginated APIs'], ['Visitor', 'Operations over a tree', 'File-system reports, ASTs']] },
    { tag: 'CODE', n: 'Code', h: 'Eight behavioural patterns, runnable',
      p: ['The code demonstrates: fare **strategies**; an **observer** event bus that isolates a failing listener; a vending machine using **state** classes; **command** objects with undo/redo over a text buffer; an ATM dispenser **chain**; a **template method** exporter; a generator-based **iterator** over a tree; and a **visitor** computing sizes and listing files.', 'Java differences: strategies and commands are often lambdas implementing functional interfaces (`Function`, `Runnable`); observers use listener interfaces; the visitor uses method overloading for double dispatch.'],
      c: ['tip', 'Open “Build it”: strategy, observer, state, command, chain, template method, iterator and visitor.'],
      show: ['ctx', 'fs', 'f1', 'f2', 'note'], f: [['ctx', 'fs', 'good', 'delegates'], ['f1', 'fs', 'warn', 'implements'], ['f2', 'fs', 'warn', 'implements']], o: { note: { t: 'Each pattern ≈ 10–20 lines with a demo line.' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: behavioural patterns',
      table: [['Pattern', 'One-line intent'], ['Strategy', 'Swap algorithms behind an interface'], ['Observer', 'Notify subscribers of events'], ['State', 'Delegate behaviour to the current state object'], ['Command', 'Requests as objects: queue, log, undo'], ['Chain of responsibility', 'Pass a request along handlers'], ['Template method', 'Fixed skeleton, overridable steps'], ['Iterator', 'Traverse without exposing structure'], ['Visitor', 'Add operations over a node structure'], ['Mediator / Memento', 'Central coordinator / restorable snapshot']],
      c: ['key', 'Name what varies, then pick the pattern; the LLD classics reuse these by name.'],
      show: ['sm', 'chain', 'note'], o: { note: { t: 'Python idioms for all 23: Dunder Module 09.' } } },
  ],
  code: { title: 'PYTHON 3.11 · STRATEGY, OBSERVER, STATE, COMMAND (UNDO), CHAIN, TEMPLATE METHOD, ITERATOR, VISITOR', src: `from __future__ import annotations
from abc import ABC, abstractmethod
from collections import defaultdict
from decimal import Decimal
from typing import Callable, Iterator

# Strategy
class FareStrategy(ABC):
    @abstractmethod
    def price(self, km: float, minutes: float) -> Decimal: ...
class StandardFare(FareStrategy):
    def price(self, km, minutes): return Decimal(str(round(2 + 1.2 * km + 0.3 * minutes, 2)))
class SurgeFare(FareStrategy):
    def __init__(self, base: FareStrategy, mult: float): self.base, self.mult = base, Decimal(str(mult))
    def price(self, km, minutes): return (self.base.price(km, minutes) * self.mult).quantize(Decimal("0.01"))

# Observer
class EventBus:
    def __init__(self): self.subs: dict[str, list[Callable[[dict], None]]] = defaultdict(list)
    def subscribe(self, evt: str, fn: Callable[[dict], None]) -> None: self.subs[evt].append(fn)
    def publish(self, evt: str, data: dict) -> None:
        for fn in self.subs[evt]:
            try: fn(data)
            except Exception as e: print(f"  listener {fn.__name__} failed: {e}")   # isolate failures

# State
class VendingState(ABC):
    def insert(self, m: Machine, cents: int): print("  cannot insert now")
    def select(self, m: Machine): print("  cannot select now")
class Idle(VendingState):
    def insert(self, m, cents): m.credit += cents; m.state = HasMoney()
class HasMoney(VendingState):
    def insert(self, m, cents): m.credit += cents
    def select(self, m):
        if m.credit < m.price: print(f"  need {m.price - m.credit} more cents"); return
        m.stock -= 1; change = m.credit - m.price; m.credit = 0
        print(f"  dispensed, change {change}")
        m.state = SoldOut() if m.stock == 0 else Idle()
class SoldOut(VendingState): ...
class Machine:
    def __init__(self, stock: int, price: int): self.stock, self.price, self.credit, self.state = stock, price, 0, Idle()
    def insert(self, cents: int): self.state.insert(self, cents)
    def select(self): self.state.select(self)

# Command with undo/redo
class Buffer:
    def __init__(self): self.text = ""
class Insert:
    def __init__(self, buf: Buffer, s: str): self.buf, self.s = buf, s
    def execute(self): self.buf.text += self.s
    def undo(self): self.buf.text = self.buf.text[: -len(self.s)]
class Editor:
    def __init__(self): self.buf, self.done, self.undone = Buffer(), [], []
    def run(self, cmd): cmd.execute(); self.done.append(cmd); self.undone.clear()
    def undo(self): c = self.done.pop(); c.undo(); self.undone.append(c)
    def redo(self): c = self.undone.pop(); c.execute(); self.done.append(c)

# Chain of responsibility
class Dispenser:
    def __init__(self, note: int, nxt: Dispenser | None = None): self.note, self.nxt = note, nxt
    def dispense(self, amount: int, out: dict[int, int]) -> dict[int, int]:
        n, rest = divmod(amount, self.note)
        if n: out[self.note] = n
        if rest and not self.nxt: raise ValueError(f"cannot dispense remaining {rest}")
        return self.nxt.dispense(rest, out) if rest else out

# Template method
class Exporter(ABC):
    def export(self, rows: list[dict]) -> str:              # fixed skeleton
        out = self.write(self.transform(rows)); self.after_write(out); return out
    def transform(self, rows): return rows
    @abstractmethod
    def write(self, rows) -> str: ...
    def after_write(self, out: str) -> None: ...             # hook
class CsvExporter(Exporter):
    def write(self, rows): return "\\n".join(",".join(str(v) for v in r.values()) for r in rows)
    def after_write(self, out): print(f"  csv exported ({len(out)} chars)")

# Iterator + Visitor over a small tree
class Node:
    def __init__(self, name: str, size: int = 0, children: list[Node] | None = None):
        self.name, self.size, self.children = name, size, children or []
    def __iter__(self) -> Iterator[Node]:                    # depth-first generator
        yield self
        for c in self.children: yield from c
    def accept(self, v: Visitor): return v.visit_dir(self) if self.children else v.visit_file(self)
class Visitor(ABC):
    @abstractmethod
    def visit_file(self, n: Node): ...
    @abstractmethod
    def visit_dir(self, n: Node): ...
class SizeVisitor(Visitor):
    def visit_file(self, n): return n.size
    def visit_dir(self, n): return sum(c.accept(self) for c in n.children)

if __name__ == "__main__":
    print("fare:", StandardFare().price(12, 25), "| surge:", SurgeFare(StandardFare(), 1.8).price(12, 25))
    bus = EventBus()
    def email(d): print("  email order", d["id"])
    def analytics(d): raise RuntimeError("analytics down")
    bus.subscribe("order_placed", email); bus.subscribe("order_placed", analytics)
    bus.publish("order_placed", {"id": 7})
    m = Machine(stock=1, price=150); m.select(); m.insert(100); m.select(); m.insert(100); m.select(); m.insert(25)
    ed = Editor(); ed.run(Insert(ed.buf, "Hello")); ed.run(Insert(ed.buf, " world")); ed.undo()
    print("editor after undo:", repr(ed.buf.text)); ed.redo(); print("after redo:", repr(ed.buf.text))
    print("ATM 380:", Dispenser(100, Dispenser(50, Dispenser(20, Dispenser(10)))).dispense(380, {}))
    CsvExporter().export([{"id": 1, "total": 9.5}, {"id": 2, "total": 3.0}])
    tree = Node("/", children=[Node("a.txt", 120), Node("docs", children=[Node("cv.pdf", 3000), Node("n.md", 80)])])
    print("names:", [n.name for n in tree], "| size:", tree.accept(SizeVisitor()))` },
  quiz: [
    ['A vending machine whose behaviour for “insert coin” depends on whether it is idle, has money or is sold out best fits…', ['Observer', 'State', 'Visitor', 'Builder'], 1, 'Lifecycle.'],
    ['Undo/redo in an editor is most naturally built with…', ['Singleton', 'Command objects on undo and redo stacks', 'Flyweight', 'Adapter'], 1, 'Command.'],
    ['ATM note dispensing ($100 → $50 → $20 → $10) is a classic…', ['Chain of responsibility', 'Template method', 'Iterator', 'Proxy'], 0, 'Chain.'],
  ],
},

};
