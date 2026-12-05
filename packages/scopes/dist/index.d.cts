declare class Scope {
    private parent;
    private children;
    private isRunning;
    private isDisposed;
    protected disposers: Set<() => void>;
    private static currentScope;
    static get current(): Scope | null;
    private static set current(value);
    constructor(parent: Scope | null);
    dispose(): void;
    onDispose(fn: () => void): void;
    cancelDispose(fn: () => void): void;
    run(fn: () => void): void;
}
declare function createScope(parent: Scope | null): Scope;

export { Scope, createScope };
