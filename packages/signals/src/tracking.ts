export interface ReactiveSource {
  readonly subscribers: Set<Subscriber>;
  readonly version: number;
  validate(): number;
}

export interface Subscriber {
  execute(): void;
  notify(): void;
  readonly dependencies: Map<ReactiveSource, number>;
  dispose(): void;
}

export interface SubscriberFactory {
  create(onExecute: () => void, onNotify?: () => void): Subscriber;
}

const subscriberStack: (Subscriber | undefined)[] = [];
const pendingSubscribers = new Set<Subscriber>();
let batchDepth = 0;

export function trackSource(source: ReactiveSource): void {
  const active = getActiveSubscriber();
  if (active) {
    source.subscribers.add(active);
    active.dependencies.set(source, source.version);
  }
}

export function hasDependenciesChanged(sub: Subscriber): boolean {
  for (const [source, seenVersion] of sub.dependencies) {
    if (source.validate() !== seenVersion) {
      return true;
    }
  }
  return false;
}

export const Subscriber: SubscriberFactory = {
  create(onExecute: () => void, onNotify?: () => void): Subscriber {
    const dependencies = new Map<ReactiveSource, number>();
    let disposed = false;
    let isComputing = false;

    const cleanup = () => {
      for (const source of dependencies.keys()) {
        source.subscribers.delete(subscriber);
      }
      dependencies.clear();
    };

    const subscriber: Subscriber = {
      dependencies,
      execute() {
        if (disposed) return;
        if (isComputing) {
          throw new Error(
            "Circular dependency detected: subscriber is already computing",
          );
        }
        isComputing = true;
        cleanup();
        pushSubscriber(subscriber);
        try {
          onExecute();
        } finally {
          isComputing = false;
          popSubscriber();
        }
      },
      notify() {
        if (disposed) return;
        if (onNotify) {
          onNotify();
        } else {
          subscriber.execute();
        }
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        cleanup();
      },
    };
    return subscriber;
  },
};

export function getActiveSubscriber(): Subscriber | undefined {
  return subscriberStack[subscriberStack.length - 1];
}

export function pushSubscriber(sub: Subscriber | undefined): void {
  subscriberStack.push(sub);
}

export function popSubscriber(): void {
  subscriberStack.pop();
}

export function scheduleSubscriber(sub: Subscriber): void {
  if (batchDepth > 0) {
    pendingSubscribers.add(sub);
  } else {
    sub.notify();
  }
}

export function batch<T>(fn: () => T): T {
  batchDepth++;
  try {
    return fn();
  } finally {
    batchDepth--;
    if (batchDepth === 0) {
      flushPending();
    }
  }
}

function flushPending(): void {
  while (pendingSubscribers.size > 0) {
    const toRun = [...pendingSubscribers];
    pendingSubscribers.clear();
    for (const sub of toRun) {
      sub.notify();
    }
  }
}

export function untrack<T>(fn: () => T): T {
  pushSubscriber(undefined);
  try {
    return fn();
  } finally {
    popSubscriber();
  }
}

export const subscriber = Subscriber.create;
