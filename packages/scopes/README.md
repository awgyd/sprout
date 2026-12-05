# Scope

A small, dependency-free TypeScript utility for structured resource lifecycle management. A `Scope` owns cleanup callbacks, child scopes, and an `AbortSignal`. Disposing a scope tears down everything it owns, in reverse order of registration.

## Why use it?

Anything with a lifetime (a component, a request, a connection, a test, a feature) tends to create things that must be cleaned up: timers, event listeners, subscriptions, in-flight fetches, child tasks. Tracking each cleanup by hand is error-prone. With a `Scope` you register cleanup right where you create the resource, then dispose one scope to release it all.

## Types

```ts
export type Disposer = { dispose: () => void } | (() => void);
```

A disposer is either a plain function or an object with a `dispose()` method.

## Quick start

```ts
import { createScope } from './scope';
const root = createScope(null);
root.onDispose(() => console.log('root cleaned up'));
const child = root.child();
child.onDispose({ dispose: () => console.log('child cleaned up') });
fetch('/api/data', { signal: child.signal });
root.dispose();
// child cleaned up
// root cleaned up
```

## API

### `createScope(parent?: Scope | null): Scope`

- `parent` omitted (`undefined`): uses `Scope.current` as the parent (may be `null`).
- `parent` is `null`: creates a root scope.
- Throws if the parent is already disposed.

### `new Scope(parent: Scope | null)`

Direct constructor. Registers itself as a child of `parent`. Throws if `parent` is disposed.

### `Scope.current: Scope | null` (static, read-only)

The scope currently active via `run()`/`bind()`, or `null`.

### Instance members

| Member                | Description                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------------- |
| `isDisposed: boolean` | `true` once the scope has been disposed.                                                                |
| `signal: AbortSignal` | Lazily created; aborted when the scope is disposed.                                                     |
| `onDispose(fn)`       | Registers a disposer. If the scope is already disposed, runs `fn` immediately.                          |
| `cancelDispose(fn)`   | Unregisters a previously added disposer (function or object).                                           |
| `child()`             | Creates a child scope (same as `createScope(this)`).                                                    |
| `run(fn)`             | Runs `fn` with this scope as `Scope.current`, restoring the previous one afterward. Throws if disposed. |
| `bind(fn)`            | Returns a wrapper that calls `fn` inside `run()`.                                                       |
| `dispose()`           | Disposes the scope (idempotent).                                                                        |

## Disposal semantics

`dispose()`:

1. Marks the scope disposed and aborts its `signal`.
2. Disposes child scopes in reverse order of creation.
3. Runs disposers in reverse order of registration (last registered, first cleaned up, like a stack).
4. Clears children/disposers and detaches from the parent.
5. If anything threw, all errors are collected and rethrown together as an `AggregateError` after cleanup finishes, so one failure never prevents the rest from running.
   Calling `dispose()` again is a no-op.

## Practical examples

### 1. Timers and event listeners

```ts
function startPolling(scope: Scope, load: () => void) {
  const id = setInterval(load, 5000);
  scope.onDispose(() => clearInterval(id));
  const onResize = () => load();
  window.addEventListener('resize', onResize);
  scope.onDispose(() => window.removeEventListener('resize', onResize));
}
const page = createScope(null);
startPolling(page, refresh);
// navigating away:
page.dispose(); // interval cleared, listener removed
```

### 2. Cancelling in-flight requests

`signal` aborts when the scope is disposed, so pending work stops automatically.

```ts
async function loadUser(scope: Scope, id: string) {
  try {
    const res = await fetch(`/api/users/${id}`, { signal: scope.signal });
    return await res.json();
  } catch (e) {
    if (scope.signal.aborted) return null; // scope was disposed; ignore
    throw e;
  }
}
```

### 3. Per-request / per-task lifetimes with child scopes

Child scopes are disposed with their parent, but can also be disposed early on their own.

```ts
const app = createScope(null);
function handleConnection(socket: Socket) {
  const conn = app.child();
  socket.on('close', () => conn.dispose()); // just this connection
  conn.onDispose(() => socket.destroy());
}
process.on('SIGINT', () => app.dispose()); // every connection, then app
```

### 4. Objects with `dispose()`

Anything with a `dispose()` method works directly.

```ts
const scope = createScope(null);
const db = new Database();
scope.onDispose(db); // calls db.dispose() on cleanup
```

### 5. Ambient scope with `run` and `bind`

Inside `run()`, `createScope()` with no argument parents to the active scope, so helpers don't need a scope parameter.

```ts
function useTimer() {
  const scope = createScope(); // parented to Scope.current
  const id = setInterval(tick, 1000);
  scope.onDispose(() => clearInterval(id));
}
const component = createScope(null);
component.run(() => {
  useTimer(); // owned by `component`
});
// Callbacks run later lose the ambient scope; bind keeps it.
setTimeout(component.bind(() => useTimer()), 100);
```

`Scope.current` is restored after `run()` returns, even if it throws. Note it is a plain global, so it only tracks synchronous code: it is not preserved across `await`. Use `bind()` for callbacks and pass the scope explicitly in async code.

### 6. Undoing a registration

```ts
const stop = () => console.log('stopped');
scope.onDispose(stop);
scope.cancelDispose(stop); // will not run on dispose
```

### 7. Handling disposal errors

```ts
try {
  scope.dispose();
} catch (e) {
  if (e instanceof AggregateError) {
    for (const err of e.errors) console.error(err);
  }
}
```

### 8. Late registration is safe

Registering on an already-disposed scope runs the cleanup immediately, so resources created in a race with disposal are never leaked.

```ts
scope.dispose();
scope.onDispose(() => console.log('runs right away'));
```

## Tips

- Create one root scope per lifetime (app, page, request, test) and hang everything else off it.
- Register cleanup immediately after acquiring the resource.
- Prefer `child()` for sub-lifetimes rather than sharing one scope across unrelated work.
- Check `scope.isDisposed` or `scope.signal.aborted` before continuing async work.
