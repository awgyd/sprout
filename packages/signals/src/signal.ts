import {
  getActiveSubscriber,
  Subscriber,
  scheduleSubscriber,
  ReactiveSource,
  trackSource,
} from "./tracking";

export interface SignalOptions<T> {
  equals?: (prev: T, next: T) => boolean;
}

export interface ReadonlySignal<T> {
  (): T;
  peek(): T;
}

export interface WritableSignal<T> extends ReadonlySignal<T> {
  set(val: T): void;
  update(fn: (prev: T) => T): void;
  readonly(): ReadonlySignal<T>;
}

export interface WritableSignalFactory {
  create<T>(value: T, options?: SignalOptions<T>): WritableSignal<T>;
}

export const WritableSignal: WritableSignalFactory = {
  create<T>(value: T, options?: SignalOptions<T>): WritableSignal<T> {
    let current = value;
    let version = 0;
    const equals = options?.equals ?? Object.is;
    const subscribers = new Set<Subscriber>();

    const source: ReactiveSource = {
      subscribers,
      get version() {
        return version;
      },
      validate() {
        return version;
      },
    };

    const read = (() => {
      trackSource(source);
      return current;
    }) as WritableSignal<T>;
    read.peek = () => current;
    read.set = (val: T) => {
      if (equals(current, val)) return;
      current = val;
      version++;
      for (const sub of [...subscribers]) {
        scheduleSubscriber(sub);
      }
    };
    read.update = (fn: (prev: T) => T) => {
      read.set(fn(current));
    };
    read.readonly = (): ReadonlySignal<T> => {
      const readOnly: ReadonlySignal<T> = () => read();
      readOnly.peek = () => current;
      return readOnly;
    };

    return read;
  },
};

export const signal = WritableSignal.create;
