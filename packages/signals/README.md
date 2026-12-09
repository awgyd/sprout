# Signals

`@sprout/signals` is a small TypeScript reactivity package. It provides
writable signals, derived values, effects, and helpers for coordinating updates
and controlling dependency tracking.

## Importing

Import the public API from the package entry point:

```ts
import { batch, computed, effect, signal } from "@sprout/signals";
```

## Quick start

```ts
import { computed, effect, signal } from "@sprout/signals";

const firstName = signal("Ada");
const lastName = signal("Lovelace");
const fullName = computed(() => `${firstName()} ${lastName()}`);

const nameEffect = effect(() => {
  console.log(`Hello, ${fullName()}!`);
});
// Logs: Hello, Ada Lovelace!

firstName.set("Grace");
// Logs: Hello, Grace Lovelace!

nameEffect.dispose();
```

Calling a signal or computed value reads it and tracks that read inside an
effect or another computed value. `peek()` reads without tracking. Writable
signals also provide `set()`, `update()`, and `readonly()`.

## Common use cases

### Store and update state

Use a signal for a value that changes over time. `update()` receives the
previous value, and `readonly()` exposes a read-only view when consumers
shouldn't be able to modify the value.

```ts
import { signal } from "@sprout/signals";

const count = signal(0);
const publicCount = count.readonly();

count.update((current) => current + 1);
console.log(publicCount()); // 1
```

Signals use `Object.is` by default to decide whether a write changes the value.
Pass an `equals` function to customize that comparison:

```ts
const user = signal(
  { name: "Ada", status: "online" },
  { equals: (previous, next) => previous.name === next.name },
);
```

### Derive values

Use `computed()` for a value derived from signals. Dependencies are discovered
from the signals read by the computation. Changes to those dependencies don't
rerun downstream effects unless the computed value changes, using `Object.is`
or the supplied `equals` function. Effects can still rerun when their other
dependencies change.

```ts
import { computed, signal } from "@sprout/signals";

const price = signal(12);
const quantity = signal(3);
const total = computed(() => price() * quantity());

console.log(total()); // 36
```

### Synchronize side effects

Use `effect()` to run a callback immediately and again when its signal
dependencies change. Dispose the returned effect when it is no longer needed.

```ts
import { effect, signal } from "@sprout/signals";

const query = signal("");
const searchEffect = effect(() => {
  updateSearchResults(query());
});

query.set("signals");
searchEffect.dispose();
```

An effect can create resources that need cleanup on rerun. Effects created
while a `Scope` is active are owned by that scope; each effect run gets a child
scope, which is disposed before the effect runs again.

```ts
import { effect, signal } from "@sprout/signals";
import { Scope } from "@sprout/scopes";

const scope = Scope.create(null);
const enabled = signal(true);

scope.run(() => {
  effect(() => {
    if (!enabled()) return;

    const timer = setInterval(refresh, 1_000);
    Scope.current?.onDispose(() => clearInterval(timer));
  });
});

scope.dispose(); // disposes the effect and its current run's resources
```

### Group updates

Use `batch()` when several writes should notify subscribers after the group of
updates, rather than after each write. Nested batches are supported.

```ts
import { batch, effect, signal } from "@sprout/signals";

const first = signal(1);
const second = signal(2);
const sum = effect(() => console.log(first() + second()));

batch(() => {
  first.set(10);
  second.set(20);
});
// The effect runs once for the grouped update and logs 30.

sum.dispose();
```

### Read without creating a dependency

Use `untrack()` when a read inside an effect or computed should not become a
dependency of that computation.

```ts
import { effect, signal, untrack } from "@sprout/signals";

const selectedId = signal("item-1");
const debugMode = signal(false);

const logger = effect(() => {
  console.log(selectedId(), {
    debug: untrack(() => debugMode()),
  });
});
```

Changing `debugMode` alone will not rerun this effect. A later change to
`selectedId` will read and log the latest `debugMode` value.

## API overview

| Export | Purpose |
| --- | --- |
| `signal(value, options?)` / `WritableSignal.create(value, options?)` | Create writable reactive state. |
| `computed(fn, options?)` / `Computed.create(fn, options?)` | Create a read-only derived signal. |
| `effect(fn)` / `Effect.create(fn)` | Run a reactive side effect; returns a disposable `Effect`. |
| `batch(fn)` | Defer subscriber notifications until grouped writes complete. |
| `untrack(fn)` | Run a callback without tracking signal reads as dependencies. |
| `Subscriber`, `subscriber`, `trackSource`, `getActiveSubscriber`, `pushSubscriber`, `popSubscriber`, `scheduleSubscriber`, `hasDependenciesChanged` | Lower-level primitives for building reactive integrations. |

The barrel also exports the related public types, including `SignalOptions`,
`ReadonlySignal`, `WritableSignal`, `Computed`, `Effect`, `Subscriber`,
`SubscriberFactory`, and `ReactiveSource`.
