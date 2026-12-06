"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  Scope: () => Scope
});
module.exports = __toCommonJS(index_exports);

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
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  Scope
});
//# sourceMappingURL=index.cjs.map