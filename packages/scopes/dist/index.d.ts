type Disposer = {
    dispose: () => void;
} | (() => void);
declare class Scope {
    private _parent;
    private _children;
    private _disposed;
    protected _disposers: Set<Disposer>;
    private controller;
    private static currentScope;
    static create(parent?: Scope | null): Scope;
    static get current(): Scope | null;
    private static set current(value);
    private constructor();
    get parent(): Readonly<Scope | null>;
    get children(): Readonly<Set<Scope>>;
    get isDisposed(): boolean;
    get signal(): AbortSignal;
    dispose(): void;
    onDispose(fn: Disposer): void;
    cancelDispose(fn: Disposer): void;
    child(): Scope;
    bind<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R;
    run<T>(fn: () => T): T;
}

export { Scope };
