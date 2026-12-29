describe('按需获取系统信息', () => {
  afterEach(() => jest.restoreAllMocks());

  test.each([
    { platform: 'mac', environment: 'wxwork', pc: true, work: true },
    { platform: 'windows', environment: undefined, pc: true, work: false },
    { platform: 'android', environment: 'wxwork', pc: false, work: true },
    { platform: 'ios', environment: undefined, pc: false, work: false },
  ])('$platform 按需判断平台并与振动共用缓存', ({ platform, environment, pc, work }) => {
    const read = jest
      .spyOn(wx, 'getSystemInfoSync')
      .mockReturnValue({ platform, environment } as any);

    jest.isolateModules(() => {
      const { isPC, isWxWork } = require('../utils');
      const api = require('../ty').default;
      expect(read).not.toHaveBeenCalled();

      expect(isPC()).toBe(pc);
      expect(isWxWork()).toBe(work);
      api.selectionVibrate();
      expect(read).toHaveBeenCalledTimes(1);
    });
  });

  test.each(['ios', 'android'])('%s 首次振动时才读取平台信息', platform => {
    const read = jest.spyOn(wx, 'getSystemInfoSync').mockReturnValue({ platform } as any);
    const host = (global as typeof global & { ty: { selectionVibrate(): void } }).ty;
    const vibrate = jest.spyOn(host, 'selectionVibrate');

    jest.isolateModules(() => {
      const api = require('../ty').default;
      api.getThemeInfo();
      expect(read).not.toHaveBeenCalled();

      api.selectionVibrate();
      api.vibrateShort({});
      api.notificationVibrate({});
      expect(read).toHaveBeenCalledTimes(1);
      expect(vibrate).toHaveBeenCalledTimes(platform === 'ios' ? 1 : 0);
    });
  });
});
