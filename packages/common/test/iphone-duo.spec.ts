describe('isIPhoneDuo', () => {
  const host = (global as typeof global & { ty: Record<string, unknown> }).ty;
  const original = host.getSystemInfoSync;

  afterEach(() => {
    host.getSystemInfoSync = original;
  });

  test.each([
    ['iPhone19,4', true],
    [' iPhone Duo ', true],
    ['iPad', false],
  ])('caches the result for %s after a valid model is available', (model, expected) => {
    const read = jest.fn().mockReturnValueOnce({}).mockReturnValue({ model });
    host.getSystemInfoSync = read;
    jest.isolateModules(() => {
      const { isIPhoneDuo } = require('../iphone-duo');
      expect(isIPhoneDuo()).toBe(false);
      expect(isIPhoneDuo()).toBe(expected);
      expect(isIPhoneDuo()).toBe(expected);
      expect(read).toHaveBeenCalledTimes(2);
    });
  });
});
