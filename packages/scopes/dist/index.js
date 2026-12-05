// src/scope.ts
var Scope = class _Scope {
  parent = null;
  children = /* @__PURE__ */ new Set();
  isRunning = false;
  isDisposed = false;
  disposers = /* @__PURE__ */ new Set();
  static currentScope = null;
  static get current() {
    return _Scope.currentScope;
  }
  static set current(scope) {
    _Scope.currentScope = scope;
  }
  constructor(parent) {
    this.parent = parent;
    if (parent) {
      parent.children.add(this);
    }
  }
  dispose() {
    if (this.isDisposed) return;
    this.children.forEach((child) => child.dispose());
    this.children.clear();
    this.parent?.children.delete(this);
  }
  onDispose(fn) {
    this.disposers.add(fn);
  }
  cancelDispose(fn) {
    this.disposers.delete(fn);
  }
  run(fn) {
    if (this.isDisposed || this.isRunning) return;
    const prevScope = _Scope.current;
    _Scope.current = this;
    this.isRunning = false;
    try {
      return fn();
    } finally {
      this.isRunning = false;
      _Scope.current = prevScope;
    }
  }
};
function createScope(parent) {
  return new Scope(parent);
}
export {
  createScope
};
//# sourceMappingURL=index.js.map