export type Disposer = { dispose: () => void } | (() => void);

export class Scope {
  private _parent: Scope | null = null;
  private _children = new Set<Scope>();
  private _disposed: boolean = false;
  protected _disposers = new Set<Disposer>();
  private controller: AbortController | null = null;

  private static currentScope: Scope | null = null;

  static create(parent?: Scope | null): Scope {
    const parentScope = parent === undefined ? Scope.current : parent;
    return new Scope(parentScope);
  }

  static get current(): Scope | null {
    return Scope.currentScope;
  }

  private static set current(scope: Scope | null) {
    Scope.currentScope = scope;
  }

  private constructor(parent: Scope | null) {
    if (parent?.isDisposed) {
      throw new Error('Cannot create a child scope from a disposed parent.');
    }

    this._parent = parent ?? null;

    if (parent) {
      parent._children.add(this);
    }
  }

  get parent(): Readonly<Scope | null> {
    return this._parent;
  }

  get children(): Readonly<Set<Scope>> {
    return this._children;
  }

  get isDisposed(): boolean {
    return this._disposed;
  }

  get signal(): AbortSignal {
    if (!this.controller) {
      this.controller = new AbortController();
    }
    if (this._disposed) {
      this.controller.abort();
    }
    return this.controller.signal;
  }

  dispose(): void {
    if (!this._disposed) {
      this._disposed = true;
      this.controller?.abort();

      const errors: unknown[] = [];
      for (const child of [...this._children].reverse()) {
        try {
          child.dispose();
        } catch (e) {
          errors.push(e);
        }
      }

      for (const disposer of [...this._disposers].reverse()) {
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

      this._children.clear();
      this._disposers.clear();
      this._parent?._children.delete(this);

      if (errors.length > 0) {
        throw new AggregateError(
          errors,
          'Errors occurred while disposing child scopes and disposers'
        );
      }
    }
  }

  onDispose(fn: Disposer): void {
    if (this._disposed) {
      if (typeof fn === 'function') {
        fn();
      } else {
        fn.dispose();
      }
      return;
    }
    this._disposers.add(fn);
  }

  cancelDispose(fn: Disposer): void {
    this._disposers.delete(fn);
  }

  child(): Scope {
    return Scope.create(this);
  }

  bind<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
    return (...args: A) => this.run(() => fn(...args));
  }

  run<T>(fn: () => T): T {
    if (this._disposed) {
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

export const scope = Scope.create;
