import { ReadonlySignal } from "./signal";
import {
  Subscriber,
  getActiveSubscriber,
  hasDependenciesChanged,
  scheduleSubscriber,
  trackSource,
} from "./tracking";
import type { SignalOptions } from "./signal";
import { Scope } from "@sprout/scopes";

export type Computed<T> = ReadonlySignal<T>;

export interface ComputedFactory {
  create<T>(compute: () => T, options?: SignalOptions<T>): Computed<T>;
}

export const Computed: ComputedFactory = {
  create<T>(compute: () => T, options?: SignalOptions<T>): Computed<T> {
    let isDirty = true;
    let isValidating = false;
    let hasValue = false;
    let version = 0;
    let value: T;
    const equals = options?.equals ?? Object.is;
    const subscribers = new Set<Subscriber>();

    const subscriber = Subscriber.create(
      () => {
        const nextValue = compute();
        isDirty = false;

        if (!hasValue || !equals(value, nextValue)) {
          value = nextValue;
          hasValue = true;
          version++;
        }
      },
      () => {
        if (!isDirty) {
          isDirty = true;
          for (const sub of [...subscribers]) {
            scheduleSubscriber(sub);
          }
        }
      },
    );

    const source = {
      subscribers,
      get version() {
        return version;
      },
      validate() {
        if (isValidating) {
          throw new Error(
            "Circular dependency detected: computed is already validating",
          );
        }
        if (isDirty) {
          isValidating = true;
          try {
            if (!hasValue || hasDependenciesChanged(subscriber)) {
              subscriber.execute();
            } else {
              isDirty = false;
            }
          } finally {
            isValidating = false;
          }
        }
        return version;
      },
    };

    Scope.current?.onDispose(subscriber);

    const read: Computed<T> = () => {
      source.validate();
      trackSource(source);
      return value;
    };

    read.peek = () => {
      source.validate();
      return value;
    };

    return read;
  },
};

export const computed = Computed.create;
