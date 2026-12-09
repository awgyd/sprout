import { effect, signal, WritableSignal } from "../src/";
describe("Signals", () => {
  describe("WritableSignal", () => {
    it("create, reads, sets, and updates values", () => {
      const count = WritableSignal.create(0);
      expect(count()).toBe(0);

      count.set(5);
      expect(count()).toBe(5);

      count.update((n) => n + 1);
      expect(count()).toBe(6);
    });

    it("supports standalone signal alias and readonly", () => {
      const state = signal("initial");
      const readonlyState = state.readonly();

      expect(readonlyState()).toBe("initial");
      expect("set" in readonlyState).toBe(false);

      state.set("updated");
      expect(readonlyState()).toBe("updated");
    });

    it("respects custom equality comparators and Object.is", () => {
      const spy = vi.fn();
      const user = signal(
        {
          id: 1,
          name: "Alice",
        },
        {
          equals: (a, b) => a.id === b.id && a.name === b.name,
        },
      );
      effect(() => {
        user();
        spy();
      });
      expect(spy).toHaveBeenCalledTimes(1);

      user.set({ id: 1, name: "Alice" });
      expect(spy).toHaveBeenCalledTimes(1);

      user.set({ id: 1, name: "Bob" });
      expect(spy).toHaveBeenCalledTimes(2);
    });
  });
});
