export type ClassProviderOptions = {
  useClass: new (...args: any[]) => any;
};

export type ValueProviderOptions = {
  useValue: any;
};

export type FactoryProviderOptions = {
  useFactory: (...args: any[]) => any;
};

export type ProviderOptions =
  | ClassProviderOptions
  | ValueProviderOptions
  | FactoryProviderOptions;

export class InjectionToken<T = unknown> {
  readonly _type?: T;

  constructor(public readonly description: string) {}

  toString(): string {
    return `InjectionToken(${this.description})`;
  }
}

export interface InjectorTokenFactory<T = unknown> {
  create(): InjectionToken<T>;
}

export const InjectorTokenFactory: InjectorTokenFactory = {
  create() {
    return new InjectionToken("default");
  },
};

export interface Injector<T = unknown> {
  get forToken(): InjectionToken<T>;
  get resolved(): boolean;
  get resolve(): T | undefined;
}

export interface InjectorFactory<T = unknown> {
  create(
    injectionToken: InjectionToken<T>,
    providerOptions: ProviderOptions,
  ): Injector<T>;
}

export const InjectorFactory: InjectorFactory = {
  create<T>(
    injectionToken: InjectionToken<T>,
    providerOptions: ProviderOptions,
  ) {
    let value: T | undefined;
    const provider = providerOptions;
    const internalResolver = () => {};
    return {
      get forToken() {
        return injectionToken;
      },
      get resolved() {
        return value !== undefined;
      },
      get resolve(): T {
        if (value === undefined) {
        }
      },
    };
  },
};

export const injectionToken = InjectorTokenFactory.create();
