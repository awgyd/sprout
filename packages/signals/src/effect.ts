import { Scope } from '@sprout/scopes';
import {
    Subscriber,
    pushSubscriber,
    popSubscriber,
    cleanupDependencies
} from './tracking';

export interface Effect {
    dispose(): void;
    readonly isDisposed: boolean;
}

export interface EffectFactory {
    create(fn: () => void): Effect;
}

export const Effect: EffectFactory = {
    create(fn: () => void): () => void {
        const ownerScope = Scope.current;
        let innerScope: Scope | null = null;
        let disposed = false;

        const subscriber = Subscriber.create(() => {
            innerScope?.dispose();
            innerScope = ownerScope ? ownerScope.child() : Scope.create(null);
            innerScope.run(fn);
        });

        const effect: Effect = {
            get isDisposed() {
                return disposed;
            },
            dispose() {
                if (disposed) return;
                disposed = true;
                subscriber.dispose();
                innerScope?.dispose();
                innerScope = null;
                ownerScope.cancelDispose(effect);
            }
        }

        ownerScope?.onDispose(effect);
        subscriber.execute();

        return effect;
    }
}

export const effect = Effect.create;