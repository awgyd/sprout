export interface Subscriber {
    execute(): void;
    readonly dependencies: Set<Set<Subscriber>>;
    dispose(): void
}

export interface SubscriberFactory {
    create(onExecute: () => void): Subscriber;
}

const subscriberStack: (Subscriber | undefined)[] = [];
const pendingSubscribers = new Set<Subscriber>();
let batchDepth = 0;

export const Subscriber: SubscriberFactory = {
    create(onExecute: () => void): Subscriber {
        const dependencies = new Set<Set<Subscriber>>();
        let disposed = false;

        const cleanup = () => {
            for (const depSet of dependencies) {
                depSet.delete(subscriber)
            }
            dependencies.clear();
        }

        const subscriber: Subscriber = {
           dependencies,
           execute() {
            if (disposed) return;
            cleanup();
            pushSubscriber(subscriber);
            try {
                onExecute();
            } finally {
                popSubscriber();
            }
           },
           dispose() {
            if (disposed) return;
            disposed = true;
            cleanup();
           }
        };
        return subscriber;
    }
};

export function getActiveSubscriber(): Subscriber | undefined {
    return subscriberStack[subscriberStack.length - 1];
}

export function pushSubscriber(sub: Subscriber): void {
    subscriberStack.push(sub);
}

export function popSubscriber(): void {
    subscriberStack.pop();
}

export function cleanupDependencies(sub: Subscriber): void {
    for (const depSet of sub.dependencies) {
        depSet.delete(sub);
    }
    sub.dependencies.clear();
}

export function scheduleSubscriber(sub: Subscriber): void {
    if (batchDepth > 0) {
        pendingSubscribers.add(sub)
    } else {
        sub.execute();
    }
}

export function batch<T>(fn: () => T): T {
    batchDepth++;
    try {
        return fn();
    } finally {
        batchDepth--;
        if(batchDepth === 0) {
            flushPending();
        }
    }
}

function flushPending(): void {
    while (pendingSubscribers.size > 0) {
        const toRun = [...pendingSubscribers];
        pendingSubscribers.clear();
        for(const sub of toRun) {
            sub.execute();
        }
    }
}

export function untrack<T>(fn: () => T): T {
    pushSubscriber(undefined);
    try {
        return fn();
    }finally {
        popSubscriber();
    }
}

export const subscriber = Subscriber.create;