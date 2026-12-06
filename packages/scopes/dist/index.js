// src/scope.ts
var Scope = class _Scope {
  _parent = null;
  _children = /* @__PURE__ */ new Set();
  _disposed = false;
  _disposers = /* @__PURE__ */ new Set();
  controller = null;
  static currentScope = null;
  static create(parent) {
    const parentScope = parent === void 0 ? _Scope.current : parent;
    return new _Scope(parentScope);
  }
  static get current() {
    return _Scope.currentScope;
  }
  static set current(scope2) {
    _Scope.currentScope = scope2;
  }
  constructor(parent) {
    if (parent?.isDisposed) {
      throw new Error("Cannot create a child scope from a disposed parent.");
    }
    this._parent = parent ?? null;
    if (parent) {
      parent._children.add(this);
    }
  }
  get parent() {
    return this._parent;
  }
  get children() {
    return this._children;
  }
  get isDisposed() {
    return this._disposed;
  }
  get signal() {
    if (!this.controller) {
      this.controller = new AbortController();
    }
    if (this._disposed) {
      this.controller.abort();
    }
    return this.controller.signal;
  }
  dispose() {
    if (!this._disposed) {
      this._disposed = true;
      this.controller?.abort();
      const errors = [];
      for (const child of [...this._children].reverse()) {
        try {
          child.dispose();
        } catch (e) {
          errors.push(e);
        }
      }
      for (const disposer of [...this._disposers].reverse()) {
        try {
          if (typeof disposer === "function") {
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
          "Errors occurred while disposing child scopes and disposers"
        );
      }
    }
  }
  onDispose(fn) {
    if (this._disposed) {
      if (typeof fn === "function") {
        fn();
      } else {
        fn.dispose();
      }
      return;
    }
    this._disposers.add(fn);
  }
  cancelDispose(fn) {
    this._disposers.delete(fn);
  }
  child() {
    return _Scope.create(this);
  }
  bind(fn) {
    return (...args) => this.run(() => fn(...args));
  }
  run(fn) {
    if (this._disposed) {
      throw new Error("Cannot run function on a disposed scope.");
    }
    const prevScope = _Scope.current;
    _Scope.current = this;
    try {
      return fn();
    } finally {
      _Scope.current = prevScope;
    }
  }
};
var scope = Scope.create;
export {
  Scope
};
//# sourceMappingURL=index.js.map