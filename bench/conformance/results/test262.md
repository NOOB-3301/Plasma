# test262

Plasma 0.2.0, 2027-01-02, Apple M5. test262 at commit `3bdf15a6e2`, the folders `language`, `built-ins` and `annexB`.

**41,944 of the 42,146 tests that were run pass (99.5%).** Another 6,923 were skipped, because they need features Plasma leaves out on
purpose, such as Temporal, decorators, ShadowRealm, Atomics and SharedArrayBuffer; `pkg/jstools/test262.blood` has the list. Counting those as failed, it
is 85.5%. `intl402` and `staging` were not run. The result is the same with every function compiled to machine code (`--jit`).

| Folder | Passed | Run | | Skipped |
|---|--:|--:|--:|--:|
| language/arguments-object | 261 | 263 | 99.2% | 0 |
| language/asi | 102 | 102 | 100.0% | 0 |
| language/block-scope | 145 | 145 | 100.0% | 0 |
| language/comments | 52 | 52 | 100.0% | 0 |
| language/computed-property-names | 48 | 48 | 100.0% | 0 |
| language/destructuring | 18 | 19 | 94.7% | 0 |
| language/directive-prologue | 62 | 62 | 100.0% | 0 |
| language/eval-code | 344 | 346 | 99.4% | 1 |
| language/export | 3 | 3 | 100.0% | 0 |
| language/expressions | 10,809 | 10,809 | 100.0% | 432 |
| language/function-code | 215 | 217 | 99.1% | 0 |
| language/future-reserved-words | 55 | 55 | 100.0% | 0 |
| language/global-code | 42 | 42 | 100.0% | 0 |
| language/identifier-resolution | 13 | 14 | 92.9% | 0 |
| language/identifiers | 268 | 268 | 100.0% | 0 |
| language/import | 16 | 16 | 100.0% | 113 |
| language/keywords | 25 | 25 | 100.0% | 0 |
| language/line-terminators | 41 | 41 | 100.0% | 0 |
| language/literals | 532 | 536 | 99.3% | 0 |
| language/module-code | 596 | 597 | 99.8% | 4 |
| language/punctuators | 11 | 11 | 100.0% | 0 |
| language/reserved-words | 27 | 27 | 100.0% | 0 |
| language/rest-parameters | 21 | 21 | 100.0% | 0 |
| language/source-text | 1 | 1 | 100.0% | 0 |
| language/statementList | 80 | 80 | 100.0% | 0 |
| language/statements | 9,224 | 9,227 | 100.0% | 230 |
| language/types | 111 | 111 | 100.0% | 2 |
| language/white-space | 67 | 67 | 100.0% | 0 |
| built-ins/AbstractModuleSource | 0 | 0 | - | 8 |
| built-ins/AggregateError | 24 | 24 | 100.0% | 1 |
| built-ins/Array | 3,072 | 3,078 | 99.8% | 16 |
| built-ins/ArrayBuffer | 183 | 183 | 100.0% | 39 |
| built-ins/ArrayIteratorPrototype | 28 | 28 | 100.0% | 0 |
| built-ins/AsyncDisposableStack | 0 | 0 | - | 104 |
| built-ins/AsyncFromSyncIteratorPrototype | 38 | 38 | 100.0% | 0 |
| built-ins/AsyncFunction | 17 | 17 | 100.0% | 1 |
| built-ins/AsyncGeneratorFunction | 21 | 21 | 100.0% | 2 |
| built-ins/AsyncGeneratorPrototype | 48 | 48 | 100.0% | 0 |
| built-ins/AsyncIteratorPrototype | 4 | 4 | 100.0% | 9 |
| built-ins/Atomics | 0 | 5 | 0.0% | 393 |
| built-ins/BigInt | 76 | 76 | 100.0% | 1 |
| built-ins/Boolean | 50 | 50 | 100.0% | 1 |
| built-ins/DataView | 509 | 509 | 100.0% | 51 |
| built-ins/Date | 603 | 603 | 100.0% | 11 |
| built-ins/DisposableStack | 0 | 0 | - | 93 |
| built-ins/Error | 55 | 55 | 100.0% | 38 |
| built-ins/FinalizationRegistry | 46 | 46 | 100.0% | 1 |
| built-ins/Function | 493 | 496 | 99.4% | 13 |
| built-ins/GeneratorFunction | 21 | 21 | 100.0% | 2 |
| built-ins/GeneratorPrototype | 61 | 61 | 100.0% | 0 |
| built-ins/Infinity | 6 | 6 | 100.0% | 0 |
| built-ins/Iterator | 491 | 508 | 96.7% | 215 |
| built-ins/JSON | 164 | 164 | 100.0% | 2 |
| built-ins/Map | 206 | 206 | 100.0% | 1 |
| built-ins/MapIteratorPrototype | 11 | 11 | 100.0% | 0 |
| built-ins/Math | 327 | 327 | 100.0% | 0 |
| built-ins/NaN | 6 | 6 | 100.0% | 0 |
| built-ins/NativeErrors | 88 | 88 | 100.0% | 6 |
| built-ins/Number | 339 | 339 | 100.0% | 1 |
| built-ins/Object | 3,412 | 3,413 | 100.0% | 2 |
| built-ins/Promise | 645 | 646 | 99.8% | 90 |
| built-ins/Proxy | 274 | 274 | 100.0% | 37 |
| built-ins/Reflect | 153 | 153 | 100.0% | 0 |
| built-ins/RegExp | 1,831 | 1,885 | 97.1% | 12 |
| built-ins/RegExpStringIteratorPrototype | 17 | 17 | 100.0% | 0 |
| built-ins/Set | 383 | 383 | 100.0% | 1 |
| built-ins/SetIteratorPrototype | 11 | 11 | 100.0% | 0 |
| built-ins/ShadowRealm | 0 | 0 | - | 64 |
| built-ins/SharedArrayBuffer | 0 | 0 | - | 105 |
| built-ins/String | 1,235 | 1,235 | 100.0% | 3 |
| built-ins/StringIteratorPrototype | 7 | 7 | 100.0% | 0 |
| built-ins/SuppressedError | 0 | 0 | - | 22 |
| built-ins/Symbol | 77 | 77 | 100.0% | 21 |
| built-ins/Temporal | 0 | 0 | - | 4,628 |
| built-ins/ThrowTypeError | 12 | 13 | 92.3% | 1 |
| built-ins/TypedArray | 1,438 | 1,438 | 100.0% | 15 |
| built-ins/TypedArrayConstructors | 658 | 660 | 99.7% | 84 |
| built-ins/Uint8Array | 8 | 68 | 11.8% | 2 |
| built-ins/WeakMap | 140 | 140 | 100.0% | 1 |
| built-ins/WeakRef | 28 | 28 | 100.0% | 1 |
| built-ins/WeakSet | 84 | 84 | 100.0% | 1 |
| built-ins/decodeURI | 55 | 55 | 100.0% | 0 |
| built-ins/decodeURIComponent | 56 | 56 | 100.0% | 0 |
| built-ins/encodeURI | 31 | 31 | 100.0% | 0 |
| built-ins/encodeURIComponent | 31 | 31 | 100.0% | 0 |
| built-ins/eval | 10 | 10 | 100.0% | 0 |
| built-ins/global | 29 | 29 | 100.0% | 0 |
| built-ins/isFinite | 15 | 15 | 100.0% | 0 |
| built-ins/isNaN | 15 | 15 | 100.0% | 0 |
| built-ins/parseFloat | 54 | 54 | 100.0% | 0 |
| built-ins/parseInt | 55 | 55 | 100.0% | 0 |
| built-ins/undefined | 8 | 8 | 100.0% | 0 |
| annexB/built-ins | 210 | 213 | 98.6% | 16 |
| annexB/language | 786 | 819 | 96.0% | 26 |
| **All** | 41,944 | 42,146 | 99.5% | 6,923 |
