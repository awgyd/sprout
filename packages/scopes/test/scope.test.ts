import { Scope } from '@sprout/scopes';

describe('Scope', () => {
  describe("create", () => {
    it('should create a scope', () => {
      const scope = Scope.create(null);
      expect(scope).toBeDefined();

      scope.dispose();
    });
  
    it('should create a root scoop with a null parent', () => {
      const scope = Scope.create();
      expect(scope.parent).toBeNull();

      scope.dispose();
    });
  
    it('should create a child scope with the correct parent', () => {
      const parentScope = Scope.create();
      const childScope = Scope.create(parentScope);

      expect(childScope).toBeDefined();
      expect(childScope.parent).toBe(parentScope);

      parentScope.dispose();
    });

    it('inherits the current scope', () => {
      const scope = Scope.create();
      scope.run(() => {
        expect(Scope.create().parent).toBe(scope);
      });
      expect(Scope.create().parent).toBeNull();
    });

    it('cannot create a child from a disposed parent', () => {
      const scope = Scope.create();
      scope.dispose();
      expect(() => parent.child()).toThrow();
    });
  });

  describe('child', () => {
    it('should create a child scope with the correct parent', () => {
      const parentScope = Scope.create();
      const childScope = parentScope.child();

      expect(childScope).toBeDefined();
      expect(childScope.parent).toBe(parentScope);
      parentScope.dispose();
    });
  });

  describe('bind', () => {
    it('run the function within the scope', () => {
      const scope = Scope.create();
      const bound = scope.bind(() => Scope.current);
      
      // current scope shoul be null
      expect(Scope.current).toBeNull();

      // bound scope should be 'scope'
      expect(bound()).toBe(scope);
      scope.dispose();
    });

    it('should pass arguments to the bound function and return the correct result', () => {
      const scope = Scope.create();
      const bound = scope.bind((a: number, b: number) => a + b);

      expect(bound(2, 3)).toBe(5);
      scope.dispose();
    });

    it('should restore the previous scope after execution', () => {
      const outer = Scope.create();
      const inner = Scope.create();

      const bound = inner.bind(() => {
        expect(Scope.current).toBe(inner);
      });

      outer.run(() => {
        bound();
        expect(Scope.current).toBe(outer);
      });

      expect(Scope.current).toBe(null);
      outer.dispose();
    });

    it('restores the previous scope when the bound function throws', () => {
      const outer = Scope.create();
      const inner = Scope.create(null);
      const bound = inner.bind(() => {
        throw new Error('Test error');
      });
      outer.run(() => {
        expect(() => bound()).toThrow("Test error");
        expect(Scope.current).toBe(outer);
      });
      outer.dispose();
    });

    it('should throw if the scope was disposed before calling', () => {
      const scope = Scope.create();
      scope.dispose();
      const bound = scope.bind(() => {});
      expect(() => bound()).toThrow();
    });

    describe('signal', () => {
      it('is not aborted while scope is alive', () => {
        expect(Scope.create().signal.aborted).toBe(false);
      });

      it('returns the same signal on repeated access', () => {
        const scope = Scope.create();
        const sig1 = scope.signal;
        const sig2 = scope.signal;
        expect(sig1).toBe(sig2);
      });

      it('is aborted after the scope is disposed', () => {
        const scope = Scope.create();
        scope.dispose();
        expect(scope.signal.aborted).toBe(true);
      });

      it('aborts child signals when the parent scope is disposed', () => {
        const parentScope = Scope.create();
        const childScope = parentScope.child();
        parentScope.dispose();
        expect(childScope.signal.aborted).toBe(true);
      });

      it('sees the scope as disposed inside abort listener', () => {
        const scope = Scope.create();
        scope.signal.addEventListener("abort", () => {
          expect(scope.isDisposed).toBe(true);
        });
        scope.dispose();
      });
    });

    describe('run', () => {
      it('should execute the provided function within the scope', () => {
        const scope = Scope.create();
        const mock = vi.fn();
        scope.run(mock);
        expect(mock).toHaveBeenCalled();
      });

      it('should throw an error if the scope is already disposed', () => {
        const scope = Scope.create();
        scope.dispose();
        expect(() => scope.run(() => {})).toThrow();
      });

      it('should return the provided functions value', () => {
        const scope = Scope.create();
        const mock = vi.fn(() => 42);
        const value = scope.run(mock);

        expect(mock).toHaveBeenCalled();
        expect(value).toBe(42);
      });

      it('should restore the previous scope', () => {
        const scope = Scope.create();
        scope.run(() => {
          expect(Scope.current).toBe(scope);
        })
        expect(Scope.current).toBe(null);
      });
    });

    describe('dispose', () => {
      it('is idempotent', () => {
        const scope = Scope.create();
        const mock = vi.fn();
        scope.onDispose(mock);
        scope.dispose();
        scope.dispose();
        expect(mock).toHaveBeenCalledTimes(1);
      });

      it('aggregates errors from disposers and children', () => {
        const parent = Scope.create();
        parent.child().onDispose(() => {
          throw new Error('Child');
        });
        parent.onDispose(() => {
          throw new Error("parent");
        });

        try {
          parent.dispose();
          expect.unreachable();
        } catch (err) {
          expect(err).toBeInstanceOf(AggregateError);
          expect((err as AggregateError).errors).toHaveLength(2);
        }
      });

      it('detaches a disposed child from its parent', () => {
        const parent = Scope.create();
        const child = parent.child();
        const mock = vi.fn();
        child.onDispose(mock);
        child.dispose();
        parent.dispose();
        expect(parent.children.size).toBe(0);
        expect(mock).toHaveBeenCalledTimes(1);
      });

      it('calls disposers in reverse order', () => {
        const disposers: numbers[] = [];
        const scope = Scope.create();
        scope.onDispose(() => disposers.push(1));
        scope.onDispose(() => disposers.push(2));
        scope.dispose();
        expect(disposers).toEqual([2,1]);
      });
  
      it("should call child disposers on dispose in reverse order", () => {
        const disposers: number[] = [];
        const parentScope = Scope.create();
        const childScope = parentScope.child();
        childScope.onDispose(() => disposers.push(1));
        childScope.onDispose(() => disposers.push(2));
        parentScope.dispose();
        expect(disposers).toEqual([2, 1]);
      });
  
      it("should call disposers on child scopes before parent scope", () => {
        const disposers: number[] = [];
        const parentScope = Scope.create();
        const childScope = parentScope.child();
        childScope.onDispose(() => disposers.push(1));
        parentScope.onDispose(() => disposers.push(2));
        parentScope.dispose();
        expect(disposers).toEqual([1, 2]);
      });

      it("should call disposers immediately if the scope is already disposed", () => {
        const disposers: number[] = [];
        const scope = Scope.create();
        scope.dispose();
        scope.onDispose(() => disposers.push(1));
        scope.onDispose(() => disposers.push(2));
        expect(disposers).toEqual([1, 2]);
      });

      it("should complete all disposers even if some throw errors", () => {
        const disposers: number[] = [];
        const scope = Scope.create();
        scope.onDispose(() => {
          disposers.push(1);
          throw new Error("Error in disposer 1");
        });
        scope.onDispose(() => {
          disposers.push(2);
          throw new Error("Error in disposer 2");
        });
        expect(() => scope.dispose()).toThrow();
        expect(disposers).toEqual([2, 1]);
      });
    });
  });
});
