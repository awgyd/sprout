export type Disposer = { dispose: () => void } | (() => void);

export class Scope {
  private parent: Scope | null = null;
  private children = new Set<Scope>();
  private disposed: boolean = false;
  protected disposers = new Set<Disposer>();

  private controller: AbortController | null = null;

  private static currentScope: Scope | null = null;

  static get current(): Scope | null {
    return Scope.currentScope;
  }

  private static set current(scope: Scope | null) {
    Scope.currentScope = scope;
  }

  constructor(parent: Scope | null) {
    if (parent?.disposed) {
      throw new Error('Cannot create a child scope from a disposed parent.');
    }

    this.parent = parent ?? null;

    if (parent) {
      parent.children.add(this);
    }
  }

  get isDisposed(): boolean {
    return this.disposed;
  }

  get signal(): AbortSignal {
    if (!this.controller) {
      this.controller = new AbortController();
    }
    if (this.disposed) {
      this.controller.abort();
    }
    return this.controller.signal;
  }

  dispose(): void {
    if (!this.disposed) {
      this.disposed = true;
      this.controller?.abort();

      const errors: unknown[] = [];
      for (const child of [...this.children].reverse()) {
        try {
          child.dispose();
        } catch (e) {
          errors.push(e);
        }
      }

      for (const disposer of [...this.disposers].reverse()) {
        try {
          if (typeof disposer === 'function') {
            disposer();
          } else {
            disposer.dispose();
          }
        } catch (e) {
          errors.push(e);
        }
      }
      this.children.clear();
      this.disposers.clear();
      this.parent?.children.delete(this);

      if (errors.length > 0) {
        throw new AggregateError(
          errors,
          'Errors occurred while disponsing children scopes and disposers'
        );
      }
    }
  }

  onDispose(fn: Disposer): void {
    if (this.disposed) {
      if (typeof fn == 'function') {
        fn();
      } else {
        fn.dispose();
      }
      return;
    }
    this.disposers.add(fn);
  }

  cancelDispose(fn: Disposer): void {
    this.disposers.delete(fn);
  }

  child(): Scope {
    return createScope(this);
  }

  bind<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
    return (...args: A) => this.run(() => fn(...args));
  }

  run<T>(fn: () => T): T {
    if (this.disposed) {
      throw new Error('Cannot run function on a disposed scope.');
    }
    const prevScope = Scope.current;
    Scope.current = this;

    try {
      return fn();
    } finally {
      Scope.current = prevScope;
    }
  }
}

export function createScope(parent?: Scope | null): Scope {
  const parentScope = parent === undefined ? Scope.current : parent;
  return new Scope(parentScope);
}
