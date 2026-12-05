import { createScope, Scope } from '@sprout/scopes';

describe('createScope', () => {
  it('should create a scope', () => {
    const scope = createScope(null);
    expect(scope).toBeDefined();
  });
});
