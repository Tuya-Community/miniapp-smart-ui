import { SmartComponent } from '../../common/component';
import { getRect } from '../../common/utils';
import '../index';

jest.mock('../../common/component', () => ({ SmartComponent: jest.fn() }));
jest.mock('../../common/relation', () => ({ useChildren: jest.fn() }));
jest.mock('../../mixins/page-scroll', () => ({ pageScrollMixin: jest.fn() }));
jest.mock('../../common/utils', () => ({
  getRect: jest.fn(),
  isDef: (value: unknown) => value !== null && value !== undefined,
}));

const options = (SmartComponent as jest.Mock).mock.calls[0][0];
const mockGetRect = getRect as jest.Mock;
const zeroRect = { top: 0, height: 0, width: 0 };

function createInstance() {
  const children = ['A', 'B', 'Z'].map(index => ({
    data: { index, active: false, anchorStyle: '', wrapperStyle: '' },
    setData: jest.fn(function (this: any, data) {
      Object.assign(this.data, data);
    }),
  }));
  const instance: any = {
    ...options.methods,
    data: {
      ...options.data,
      sticky: true,
      stickyPush: true,
      stickyOffsetTop: 0,
      highlightColor: '#07c160',
      zIndex: 1,
    },
    children,
    setData: jest.fn(function (this: any, data) {
      Object.assign(this.data, data);
    }),
    getPageHeight: jest.fn(() => Promise.resolve()),
    computeLowestActiveIndex: jest.fn(),
  };
  options.created.call(instance);
  return instance;
}

function flush(turns = 12): Promise<void> {
  return turns === 0 ? Promise.resolve() : Promise.resolve().then(() => flush(turns - 1));
}

async function advanceMeasurements(count: number): Promise<void> {
  if (count === 0) return;
  jest.advanceTimersByTime(50);
  await flush();
  await advanceMeasurements(count - 1);
}

describe('index-bar initial layout', () => {
  const originalNextTick = wx.nextTick;

  beforeEach(() => {
    jest.useFakeTimers();
    wx.nextTick = jest.fn(callback => callback()) as any;
    mockGetRect.mockImplementation((anchor, selector) =>
      Promise.resolve(
        selector === '.smart-index-anchor-wrapper'
          ? { top: { A: 32, B: 232, Z: 432 }[anchor.data.index], height: 32, width: 390 }
          : { top: 0, height: 600, width: 390 }
      )
    );
  });

  afterEach(() => {
    wx.nextTick = originalNextTick;
    jest.clearAllTimers();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  test('retries zero first layout and uses the latest scroll position', async () => {
    const instance = createInstance();
    mockGetRect.mockResolvedValue(zeroRect);
    instance.updateData();
    jest.advanceTimersByTime(0);
    await flush();
    expect(instance.children[2].top).toBeUndefined();
    expect(instance.data.activeAnchorIndexData).toBeNull();
    expect(instance.rectReady).toBe(false);
    expect(instance.computeLowestActiveIndex).not.toHaveBeenCalled();

    instance.scrollTop = 280;
    instance.onScroll();
    expect(instance.data.activeAnchorIndexData).toBeNull();
    mockGetRect.mockImplementation((anchor, selector) =>
      Promise.resolve(
        selector === '.smart-index-anchor-wrapper'
          ? { top: { A: -248, B: -48, Z: 152 }[anchor.data.index], height: 32, width: 390 }
          : { top: 0, height: 600, width: 390 }
      )
    );
    jest.advanceTimersByTime(50);
    await flush();
    expect(instance.rectReady).toBe(true);
    expect(instance.children.map(anchor => anchor.top)).toEqual([32, 232, 432]);
    expect(instance.data.activeAnchorIndexData).toBe('B');
    expect(instance.computeLowestActiveIndex).toHaveBeenCalledTimes(1);
  });

  test('does not overwrite any valid cache with a partially hidden group', async () => {
    const instance = createInstance();
    instance.children.forEach((anchor, i) =>
      Object.assign(anchor, { top: 32 + i * 200, height: 32 })
    );
    mockGetRect.mockImplementation(anchor =>
      Promise.resolve(anchor.data.index === 'Z' ? zeroRect : { top: 100, height: 32, width: 390 })
    );
    expect(await instance.setAnchorsRect()).toBe(false);
    expect(instance.children.map(anchor => anchor.top)).toEqual([32, 232, 432]);
  });

  test('accepts a zero-height sticky wrapper that still has layout width', async () => {
    const instance = createInstance();
    mockGetRect.mockResolvedValue({ top: 100, height: 0, width: 390 });
    expect(await instance.setAnchorsRect()).toBe(true);
    expect(instance.children[0].top).toBe(100);
    expect(instance.children[0].height).toBe(0);
  });

  test.each([undefined, { width: 390, height: 32, top: NaN }, { width: 390, height: -1, top: 0 }])(
    'rejects missing or invalid geometry: %p',
    async rect => {
      const instance = createInstance();
      mockGetRect.mockResolvedValue(rect);
      expect(await instance.setAnchorsRect()).toBe(false);
      expect(instance.children[0].top).toBeUndefined();
    }
  );

  test('does not retry forever while hidden and recovers on a later scroll', async () => {
    const instance = createInstance();
    mockGetRect.mockResolvedValue(zeroRect);
    instance.updateData();
    await advanceMeasurements(11);
    expect(instance.timer).toBeNull();
    expect(instance.rectMeasuring).toBe(false);
    expect(jest.getTimerCount()).toBe(0);
    mockGetRect.mockResolvedValue({ top: 32, height: 32, width: 390 });
    instance.onScroll();
    jest.advanceTimersByTime(0);
    await flush();
    expect(instance.rectReady).toBe(true);
  });

  test('does not schedule a query for every scroll before nextTick', async () => {
    const instance = createInstance();
    let tick: () => void;
    wx.nextTick = jest.fn(callback => {
      tick = callback;
    }) as any;
    instance.updateData();
    instance.onScroll();
    instance.onScroll();
    expect(wx.nextTick).toHaveBeenCalledTimes(1);
    tick!();
    jest.advanceTimersByTime(0);
    await flush();
    expect(instance.rectReady).toBe(true);
  });

  test('ignores a stale query after children change', async () => {
    const instance = createInstance();
    const resolvers: Array<(value: any) => void> = [];
    mockGetRect.mockImplementation(() => new Promise(resolve => resolvers.push(resolve)));
    const measuredChildren = instance.children.slice();
    const pending = instance.setAnchorsRect();
    instance.children = [instance.children[0]];
    resolvers.forEach(resolve => resolve({ top: 32, height: 32, width: 390 }));
    expect(await pending).toBe(false);
    expect(measuredChildren[0].top).toBeUndefined();
  });

  test('ignores a stale query after a new update', async () => {
    const instance = createInstance();
    const resolvers: Array<(value: any) => void> = [];
    mockGetRect.mockImplementation(() => new Promise(resolve => resolvers.push(resolve)));
    const pending = instance.setAnchorsRect();
    instance.updateData();
    resolvers.forEach(resolve => resolve({ top: 32, height: 32, width: 390 }));
    expect(await pending).toBe(false);
    expect(instance.children[0].top).toBeUndefined();
  });

  test('cancels queued retries on detach', async () => {
    const instance = createInstance();
    mockGetRect.mockResolvedValue(zeroRect);
    instance.updateData();
    jest.advanceTimersByTime(0);
    await flush();
    options.destroyed.call(instance);
    jest.advanceTimersByTime(1000);
    await flush();
    expect(jest.getTimerCount()).toBe(0);
    expect(instance.computeLowestActiveIndex).not.toHaveBeenCalled();
  });

  test('ignores a pending measurement on detach', async () => {
    const instance = createInstance();
    const resolvers: Array<(value: any) => void> = [];
    mockGetRect.mockImplementation(() => new Promise(resolve => resolvers.push(resolve)));
    const pending = instance.setAnchorsRect();
    options.destroyed.call(instance);
    resolvers.forEach(resolve => resolve({ top: 32, height: 32, width: 390 }));
    expect(await pending).toBe(false);
    expect(instance.children[0].top).toBeUndefined();
  });
});
