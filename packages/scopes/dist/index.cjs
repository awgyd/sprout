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
  createScope: () => createScope
});
module.exports = __toCommonJS(index_exports);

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
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  createScope
});
//# sourceMappingURL=index.cjs.map