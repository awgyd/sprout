import { batch, computed, Computed, effect, signal } from "../src";

describe("Computed Signals", () => {
  it("evaluates lazily only when read", () => {
    const count = signal(0);
    const computedSpy = vi.fn(() => count() * 10);
    const multiplied = Computed.create(computedSpy);
    expect(computedSpy).not.toHaveBeenCalled();

    count.set(3);
    count.set(4);
    expect(computedSpy).not.toHaveBeenCalled();

    expect(multiplied()).toBe(40);
    expect(computedSpy).toHaveBeenCalledTimes(1);

    // Reading the computed value again should not trigger recomputation since the dependencies haven't changed.
    expect(multiplied()).toBe(40);
    expect(computedSpy).toHaveBeenCalledTimes(1);
  });

  it("skips downstream effects when a computed value doesn't change", () => {
    const count = signal(1);
    const isPositive = computed(() => count() > 0);
    const effectSpy = vi.fn();

    effect(() => {
      isPositive();
      effectSpy();
    });

    expect(effectSpy).toHaveBeenCalledTimes(1);

    count.set(2);
    expect(isPositive()).toBe(true);
    expect(effectSpy).toHaveBeenCalledTimes(1);

    count.set(-1);
    expect(isPositive()).toBe(false);
    expect(effectSpy).toHaveBeenCalledTimes(2);
  });

  it("checks chained computed values after a batch", () => {
    const count = signal(1);
    const isPositive = computed(() => count() > 0);
    const label = computed(() => (isPositive() ? "positive" : "other"));
    const effectSpy = vi.fn(() => label());
    const subscription = effect(effectSpy);

    batch(() => {
      count.set(2);
      count.set(3);
    });
    expect(effectSpy).toHaveBeenCalledTimes(1);

    batch(() => {
      count.set(0);
      count.set(-1);
    });
    expect(effectSpy).toHaveBeenCalledTimes(2);
    expect(effectSpy).toHaveLastReturnedWith("other");
    subscription.dispose();
  });

  it("still reruns when another dependency changes", () => {
    const count = signal(1);
    const other = signal(0);
    const isPositive = computed(() => count() > 0);
    const effectSpy = vi.fn(() => [isPositive(), other()]);
    const subscription = effect(effectSpy);

    count.set(2);
    expect(effectSpy).toHaveBeenCalledTimes(1);

    other.set(1);
    expect(effectSpy).toHaveBeenCalledTimes(2);
    expect(effectSpy).toHaveLastReturnedWith([true, 1]);
    subscription.dispose();
  });

  it("handles diamond dependency graphs without redundant downstream recomputations", () => {
    const root = signal(1);
    const left = computed(() => root() * 2);
    const right = computed(() => root() * 3);
    const bottomSpy = vi.fn(() => left() + right());
    const bottom = computed(bottomSpy);

    expect(bottom()).toBe(5);
    expect(bottomSpy).toHaveBeenCalledTimes(1);

    root.set(2);
    expect(bottom()).toBe(10);
    expect(bottomSpy).toHaveBeenCalledTimes(2);
  });

  it("tracks dynamic conditional dependencies", () => {
    const toggle = signal(true);
    const a = signal("A");
    const b = signal("B");
    const effectSpy = vi.fn();

    effect(() => {
      effectSpy(toggle() ? a() : b());
    });

    expect(effectSpy).toHaveBeenLastCalledWith("A");
    expect(effectSpy).toHaveBeenCalledTimes(1);

    // Updating 'b' should not trigger while toggle is true
    b.set("B2");
    expect(effectSpy).toHaveBeenCalledTimes(1);

    // Switch to branch b
    toggle.set(false);
    expect(effectSpy).toHaveBeenCalledTimes(2);
    expect(effectSpy).toHaveBeenLastCalledWith("B2");

    // Updating 'a' should not trigger while toggle is false
    a.set("A2");
    expect(effectSpy).toHaveBeenCalledTimes(2);
  });
});
