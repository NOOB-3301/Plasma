# Writing built-ins and DOM bindings in Blood

Package `js` is the engine. This page is how other packages give it classes, functions and objects. Every example
is a test in `pkg/js/natives_tests.blood`.

## Values

A JavaScript value is a `u64`. Constants: `UNDEF`, `NULL`, `TRUE`, `FALSE`.

| To make | From a value |
| --- | --- |
| `int(i32)`, `uint(u64)`, `num(f64)`, `bool(b)` | `is_int`, `is_num`, `is_bool`, `f64_of(v)`, `as_int(v)` |
| `rt.str("text")`, `rt.str_latin1(bytes)`, `rt.str_utf16(units)` | `is_str`, `rt.to_utf8(v)`, `rt.str_len(v)`, `rt.text(v)` then `rt.latin1(t)` or `rt.units(t)` |
| `rt.new_object()`, `rt.new_array([..])`, `rt.new_promise()` | `is_obj`, `rt.is_kind(v, K_ARRAY)`, `rt.is_callable(v)` |

Two more words that scripts never see: `EXC` means "it threw, the error is in `rt.exc`", and `ABSENT` means "nothing
there" in the few places that say so.

**Values and object indexes.** `v`, `obj` or `this` in a signature is a value. `o` is an object's index in the heap:
`ref_of(v)`. `OBJ0 | o` goes back. Functions that work on any value (`get`, `set`, `call`, `to_str`) take values;
those that need an object and look at its own insides (`def`, `members`, `get_own`, `own_keys`, `delete`) take the index.

**Property keys** are `u32`: `index_key(n)` for `o[n]`, `A_name` for the names in `names.blood`, `SYM_iterator` and
friends, `rt.atom("other")` for the rest, `rt.to_key(v)` for a value (check `KEY_EXC`). An atom from `rt.atom` is only
safe to keep in a table of yours if it is one of the `A_*` constants; look others up when needed.

## Functions

```blood
fn greet(mut rt: Rt, a: Args) -> u64 {
    let s: u64 = rt.to_str(rt.arg(a, 0))       // may run the script's toString
    if s == EXC { return EXC }                 // always pass a throw on
    let hello: u64 = rt.str("hello ")
    rt.concat(hello, s)
}
// ...
let g: u64 = rt.global
rt.method(g, "greet", 1, greet)
```

`rt.arg(a, i)` is `undefined` past the end; `a.n` counts what was passed; `a.this` is the receiver as given (not converted
to an object); `a.nt` is `new.target`, `UNDEF` for a plain call.

To throw: `return rt.throw_type("...")`, `throw_range`, `throw_syntax`, `throw_reference`, `throw_new(C_ERROR, "...")`, or
`rt.throw(value)`. All answer `EXC`. Write messages as V8 does, because test frameworks print and match them.

Conversions that can run scripts answer `EXC` or `.None` when they threw: `to_str`, `to_number`, `to_object`,
`to_primitive` give values; `to_i32`, `to_f64`, `to_integer`, `to_length`, `to_text` give an `Option`:

```blood
let .Some(n) = rt.to_i32(rt.arg(a, 0)) else { return EXC }
```

`rt.need_args(a, 2, "insertBefore' on 'Node")` throws the browsers' "2 arguments required" error.
`rt.option(v, "bubbles")` reads one member of an options object; follow it with `rt.truthy`.

## A class with state in Blood

```blood
const TAG_COUNTER: u32 = 1

fn counter_ctor(mut rt: Rt, a: Args) -> u64 {
    let p: u64 = rt.ctor_proto(a, COUNTER)          // from new.target, so subclasses work; throws without `new`
    if p == 0 { return EXC }
    let .Some(n) = rt.to_i32(rt.arg(a, 0)) else { return EXC }
    rt.new_host_from(p, TAG_COUNTER, n.to_u32())
}
fn counter_init(mut rt: Rt, c: u64, p: u64) {       // the constructor and the prototype, as indexes
    rt.members(p, [
        .{ name: "add", f: counter_add, len: 1 },
        .{ name: "value", f: counter_value, kind: GETTER },
        .{ name: "@@toPrimitive", f: counter_value, len: 1 },
    ])
    rt.tag(p, "Counter")
    rt.constants(c, [("MAX", 100)])
}
let id: u32 = rt.add_class(Class.new("Counter", 1, counter_ctor, counter_init))
```

- `K_HOST` objects carry a 15-bit **tag** (what is it?), a 32-bit **payload** (usually an index into your own table) and
  one **value** the collector follows (`host_value`). Check the tag first in every method: scripts can call it on anything.

  ```blood
  if rt.host_tag(a.this) != TAG_COUNTER { return rt.throw_type("Illegal invocation") }
  let n: u32 = rt.host_payload(a.this)
  ```
- `kind` is `METHOD`, `GETTER`, `SETTER`, or `E_METHOD`, `E_GETTER`, `E_SETTER` for enumerable members, which is what WebIDL
  classes have. A getter and a setter of one name are two entries. `@@name` is a well-known symbol.
- Nothing exists until a script asks: `add_class` stores 60 bytes and a mark on the global object; the class is built when
  its name or `rt.proto(id)` is first used, and each method's function object when it is first read. So register hundreds.
- Inherit with `Class { parent: NODE, ..Class.new("Element", 0, illegal_constructor, element_init) }`. `hidden: true` leaves the
  name off the global object.
- Class numbers are given out in order. Register yours in one place, right after `Rt.new`, and name them with constants that
  start at `C_LIBRARY_END`; a test should compare the two.
- Constructors that only the page may use: `illegal_constructor`.

## DOM wrappers

`rt.node_wrapper(node, class, tag)` answers the one wrapper of a DOM node, making it when needed (`NULL` for node 0). The
collector knows these: a node in the document keeps its wrapper, and with it everything a script stored on it. In a
detached tree all wrappers live while one of them is in use, then all go, and the nodes' `wrapper` fields become 0. So never
hold a DOM wrapper with `persist`, and never write `Node.wrapper` yourself.

Listeners, observers and the like that belong to one node go in that wrapper's `host_value` (an array, say). A listener that
mentions its own element then doesn't keep a removed element alive.

## Keeping values alive

The collector runs only while a script runs: at calls and backward jumps. Between two calls of the engine that can't run
JavaScript, nothing moves and nothing goes. Values never move at all. So:

1. Arguments, `a.this`, and whatever they lead to are safe for the whole call.
2. A value you made or read, and still need **after** something that may run a script (`call`, `get`, `set`, `to_str`,
   `iterate`, ...), must be rooted: `rt.root(v)`. When your native returns, its roots are released; you don't undo anything.
   In a long loop, or in host code that no script called, take `let mark = rt.root_mark()` and later `rt.unroot_to(mark)`.
3. For longer than a call (timers, observers, pending requests): `let h = rt.persist(v)`, `rt.held_value(h)`, `rt.release(h)`.
4. Values inside a Blood struct or `Vec` of yours are invisible to the collector. Use rule 2 or 3 or a JavaScript object.

`rt.gc_always = true; rt.poll = 1` collects at every chance, and `jstools.run --gc` does the same for a file. Test new
bindings that way once; a missing root shows up at once.

## Calling back

`rt.call(f, this, [args])` answers the result or `EXC`. `rt.construct(f, [args], f)` is `new f(..)`.

For callbacks nobody waits for, like event listeners and timers, use `rt.callback_call(f, this, [args])`: it hands an error to
the host as an event and, when it was the outermost call, runs the promise jobs that became due, as the event loop requires.

```blood
let out: u64 = rt.new_array([])
rt.root(out)                                    // lives across calls of the script
let r: u64 = rt.iterate(rt.arg(a, 0)) { rt, x =>   // any iterable; closes it when this throws or stops
    if done { return FALSE }                    // stop early
    let v: u64 = rt.call(f, UNDEF, [x])
    if v == EXC { return EXC }
    rt.array_push(out, v)
    TRUE
}
if r == EXC { EXC } else { out }
```

`rt.list_from(v)` collects an iterable into a `Vec` (root what you keep). A function object with data of its own:
`rt.closure("%name", len, f, d0, d1)`, then `rt.data(a, 0)` inside `f`.

## Promises

```blood
let p: u64 = rt.new_promise()
let h: u32 = rt.persist(p)          // keep it with the pending request
// later, from the event loop:
rt.resolve_promise(p, v)            // or reject_promise(p, error); rt.new_error(C_TYPE_ERROR, "Failed to fetch")
rt.release(h)
rt.run_jobs()
```

`rt.on_settled(p, "name", ok, bad, data)` runs Blood code when a promise settles. `rt.resolved_promise(v)` is `Promise.resolve(v)`.

## Iterators and lists

- A collection whose `values()` is an array iterator (`NodeList`) can take `Array.prototype`'s methods: read them from
  `rt.proto(C_ARRAY)` and define them again; they work on anything with `length` and indexes.
- Its own iterator class (`Headers Iterator`): `rt.host_iter_proto("Headers Iterator")`, `rt.add_iterator(step)` and
  `rt.host_iter(w, proto, state)`. `step(rt, it)` reads its state from `rt.heap[it + 3]`, its position from `rt.heap[it + 4]`, and
  answers the next value, `ABSENT` at the end, or `EXC`. Loops call it directly, without result objects.
- Properties made up on the fly (`list[0]`, `dataset.x`, `style.color`): `rt.hook_host(tag, HostHooks { own, set, delete, keys })`
  before making objects with that tag. `own` answers `data_desc(value, W | E | C)` or `Desc {}` for "not mine"; `set` and
  `delete` answer `TRUE`, `FALSE`, `EXC`, or `ABSENT` for "not mine". Don't list plain accessors there: prototype getters are
  cached and much faster.

## The host's side

```blood
let rt: Rt = Rt.new(move page)
// register classes, then:
if rt.run_script(src, url) == EXC { let e: u64 = rt.take_exc(); report(rt.error_text(e)) }
rt.run_jobs()
```

- `rt.events` collects what the host must act on: `Import` (load the module, then `finish_import` or `fail_import`),
  `Unhandled` and `Handled` rejections, `Uncaught` errors. Take them after every turn.
- Modules: `add_module(url, src)`, then for each of `missing_requests(m)` find or add the module and `link_request`, until none
  is missing; then `evaluate_module(m)` answers a promise. `pkg/jstools/host.blood` is a complete small host.
- **Time.** `rt.set_clock(ms)` once with the wall clock (milliseconds since 1970); `rt.clock_fixed = .Some(ms)` makes time stand
  still. `rt.zone` is local time, UTC until the host sets it: `jslib.date.Zone.from_tzif(name, bytes)` reads a file of
  `/usr/share/zoneinfo`. A script that names another zone in `Intl` needs it in `rt.zones`, by canonical name, else it gets a
  RangeError that says `unsupported`. `set_time` in `pkg/jstools/host.blood` shows how.
- `rt.seed` makes `Math.random` repeatable.
- Made for hosts: `rt.json_read(s)`, `rt.new_date(ms)`, `rt.new_buffer(bytes)`, `rt.new_typed(T_U8, buffer, offset, length)`,
  `rt.detach_buffer(b)`, `rt.new_error(..)`.
- `rt.max_steps` limits how long scripts may run, in units of 65,536 calls and loop turns. Past it everything unwinds and
  `rt.stopped` is true.
- `rt.max_bytes` limits what the tab may keep, as `rt.memory()` counts it. Past it the same happens and `rt.over` is true:
  drop the engine. A native that makes much outside the heap calls `rt.mind_memory()`.
- `rt.syntax_at` is `url:line:column` after a script failed to parse.

## Speed

- A native call costs about 25 ns, a property read with a warm cache about 5. Prefer one native that does the whole job.
- Don't turn strings into `str` to compare or search them. `rt.str_is(v, "text")`, `rt.str_eq(a, b)`, or work on `rt.text(v)`:
  Latin-1 strings are bytes in `rt.bytes`, and most are Latin-1. After `rt.str(..)` or a concat, take a new slice.
- Objects with the same names in the same order share a shape. Build results with `rt.put(obj, key, v)` in a fixed order.
- `rt.array_with(n)` reserves; `rt.array_push` never runs scripts.
