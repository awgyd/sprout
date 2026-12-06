import {getActiveSubscriber, Subscriber, scheduleSubscriber} from './tracking';

export interface ReadonlySignal<T> {
    (): T
}

export interface WritableSignal<T> extends ReadonlySignal<T> {
    set(val: T): void;
    update(fn: (prev: T) => T): void;
    readonly(): ReadonlySignal<T>;
}

export interface WritableSignalFactory {
    create<T>(value: T): WritableSignal<T>;
}

export const WritableSignal: WritableSignalFactory = {
    create<T>(value: T): WritableSignal<T> {
        let current = value;
        const subscribers = new Set<Subscriber>();

        const read = (() => {
            const active = getActiveSubscriber();
            if(active) {
                subscribers.add(active);
                active.dependencies.add(subscribers);
            }
            return current;
        }) as WritableSignal<T>;
        read.set = (val: T) => {
            if(Object.is(current, val)) return;
            current = val;
            for (const sub of [...subscribers]) {
                scheduleSubscriber(sub);
            }
        };
        read.update = (fn: (prev: T) => T) => {
            read.set(fn(current));
        }
        read.readonly = (): ReadonlySignal<T> => {
            return () => read();
        };

        return read;
    }
}

export const signal = WritableSignal.create;