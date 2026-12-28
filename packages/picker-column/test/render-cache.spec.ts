import fs from 'fs';
import path from 'path';
import vm from 'vm';

// Execute the real WXS module: miniprogram-simulate does not run change:* bindings.
const loadWxs = (filename: string, renderStyles = false): any => {
  const module = { exports: {} };
  // style.wxs identifies WXS objects by their string constructor name.
  const constructors = renderStyles ? "Object.prototype.constructor = 'Object';\n" : '';
  vm.runInNewContext(constructors + fs.readFileSync(filename, 'utf8'), {
    module,
    getDate: () => new Date(),
    getRegExp: (pattern: string, flags: string) => new RegExp(pattern, flags),
    require: (request: string) => loadWxs(path.resolve(path.dirname(filename), request), renderStyles),
  });
  return module.exports;
};

const values = (count: number, start = 0) =>
  Array.from({ length: count }, (_, index) => String(start + index).padStart(2, '0'));

describe('picker-column render cache', () => {
  const mountColumn = () => {
    const computed = loadWxs(path.resolve(__dirname, '../index.wxs'));
    const dataset = {
      instanceId: 'seconds',
      valueKey: 'text',
      itemHeight: 44,
      visibleItemCount: 5,
      activeIndex: 0,
      loop: false,
      animationTime: 300,
      changeAnimation: false,
      windowed: false,
    };
    const setStyle = jest.fn();
    const owner = {
      selectComponent: () => ({ setStyle }),
      callMethod: jest.fn(),
      requestAnimationFrame,
      setTimeout,
    };
    const update = (key: string, value: any) => {
      Object.assign(dataset, { [key]: value });
      computed.updateColumn({ ...dataset }, null, owner);
    };
    const touch = (pageY: number, instanceId = 'seconds') => ({
      currentTarget: { dataset: { instanceId } },
      touches: [{ pageY }],
    });
    update('options', values(58, 2));
    setStyle.mockClear();
    return { dataset, setStyle, update, computed, owner, touch };
  };

  test.each([
    [false, 2, 2],
    [true, 4, -1],
  ])(
    'renders selected text and styling before the column ID arrives (loop=%s)',
    (loop, activeIndex, animationIndex) => {
      const computed = loadWxs(path.resolve(__dirname, '../index.wxs'), true);
      const options = values(5, 10);
      const frame = computed.renderFrame({
        isInit: false,
        options,
        activeIndex,
        visibleItemCount: 5,
        loop,
      });
      expect(frame.animationIndex).toBe(animationIndex);
      const slot = ((animationIndex % 18) + 18) % 18;
      const view = {
        ...frame,
        instanceId: '',
        options,
        index: slot,
        visibleItemCount: 5,
        itemHeight: 44,
        animationTime: 300,
        fontStyle: '',
        activeStyle: 'color: red',
        loop,
      };
      expect(computed.wrapperStyle(view)).toContain(
        `--picker-item-content_${slot}:"${options[activeIndex]}"`
      );
      expect(computed.wrapperItemClass(view)).toContain('smart-picker-column__item--selected');
      expect(computed.wrapperItemStyle(view)).toContain('color: red');
      expect(computed.renderFrame({ ...view, isInit: true })).toEqual(frame);
    }
  );

  test('refreshes 08 to 06 when activeIndex arrives before the new seconds options', () => {
    const { setStyle, update } = mountColumn();

    update('activeIndex', 6);
    expect(setStyle.mock.calls[0][0]['--picker-item-content_6']).toBe('"08"');
    setStyle.mockClear();

    update('options', values(60));

    expect(setStyle).toHaveBeenCalledTimes(1);
    expect(setStyle.mock.calls[0][0]['--picker-item-content_6']).toBe('"06"');
  });

  test('refreshes options even when the selected index and option count stay the same', () => {
    const { setStyle, update } = mountColumn();
    update('options', values(58));

    expect(setStyle).toHaveBeenCalledTimes(1);
    expect(setStyle.mock.calls[0][0]['--picker-item-content_0']).toBe('"00"');
  });

  test('refreshes correctly when options arrive before activeIndex', () => {
    const { setStyle, update } = mountColumn();
    update('options', values(60));

    update('activeIndex', 6);

    expect(setStyle.mock.calls[setStyle.mock.calls.length - 1][0]['--picker-item-content_6']).toBe(
      '"06"'
    );
  });

  test('keeps skipping redundant updates to other properties', () => {
    const { setStyle, update } = mountColumn();
    update('activeIndex', 0);
    expect(setStyle).not.toHaveBeenCalled();
  });

  test('options arriving before the column ID work once the ID is available', () => {
    const { computed, dataset, touch, owner, setStyle } = mountColumn();
    computed.updateColumn({ ...dataset, instanceId: '' }, null, owner);
    computed.touchStart(touch(100, 'late'), owner);
    computed.touchMove(touch(56, 'late'), owner);
    expect(setStyle).not.toHaveBeenCalled();
    computed.updateColumn({ ...dataset, instanceId: 'late' }, null, owner);
    computed.touchStart(touch(100, 'late'), owner);
    computed.touchMove(touch(56, 'late'), owner);
    expect(setStyle).toHaveBeenLastCalledWith(
      expect.objectContaining({ transform: 'rotateX(20deg)' })
    );
    computed.touchStart(touch(100), owner);
    computed.touchMove(touch(12), owner);
    expect(setStyle).toHaveBeenLastCalledWith(
      expect.objectContaining({ transform: 'rotateX(40deg)' })
    );
  });

  test('repeated options cannot reset the wheel during a drag or fling', () => {
    jest.useFakeTimers();
    try {
      const { computed, touch, owner, update, setStyle } = mountColumn();
      computed.touchStart(touch(100), owner);
      [80, 60, 40, 20].forEach(y => computed.touchMove(touch(y), owner));
      setStyle.mockClear();
      update('options', values(58, 2));
      expect(setStyle).not.toHaveBeenCalled();
      computed.touchEnd(touch(20), owner);
      jest.advanceTimersByTime(100);
      const frames = setStyle.mock.calls.length;
      expect(frames).toBeGreaterThan(0);
      update('options', values(58, 2));
      expect(setStyle).toHaveBeenCalledTimes(frames);
      jest.advanceTimersByTime(400);
      expect(owner.callMethod).toHaveBeenCalledWith('activeIndexChange', 6, true);
      expect(setStyle).toHaveBeenLastCalledWith(
        expect.objectContaining({ transform: 'rotateX(120deg)' })
      );
    } finally {
      jest.useRealTimers();
    }
  });

  test('an offscreen label update does not snap an active fling back', () => {
    jest.useFakeTimers();
    try {
      const { computed, touch, owner, update, setStyle } = mountColumn();
      computed.touchStart(touch(100), owner);
      [80, 60, 40, 20].forEach(y => computed.touchMove(touch(y), owner));
      computed.touchEnd(touch(20), owner);
      jest.advanceTimersByTime(100);
      const { transform } = setStyle.mock.calls[setStyle.mock.calls.length - 1][0];
      expect(transform).not.toBe('rotateX(0deg)');
      const next = values(58, 2);
      next[40] = 'updated';
      update('options', next);
      expect(setStyle).toHaveBeenLastCalledWith(expect.objectContaining({ transform }));
      jest.advanceTimersByTime(400);
      expect(owner.callMethod).toHaveBeenCalledWith('activeIndexChange', 6, true);
    } finally {
      jest.useRealTimers();
    }
  });

  test.each([1, 40])('a label update at index %i keeps the short release transition', index => {
    jest.useFakeTimers();
    try {
      const { computed, touch, owner, update, setStyle } = mountColumn();
      computed.touchStart(touch(100), owner);
      computed.touchMove(touch(70), owner);
      computed.touchEnd(touch(70), owner);
      const { transition, transform } = setStyle.mock.calls[setStyle.mock.calls.length - 1][0];
      expect(transition).toContain('transform 200ms');
      jest.advanceTimersByTime(45);

      const options = values(58, 2);
      options[index] = 'updated';
      update('options', options);
      expect(setStyle).toHaveBeenLastCalledWith(expect.objectContaining({ transition, transform }));
      const labelWrites = setStyle.mock.calls.filter(
        ([style]) => style['--picker-item-content_1'] === '"updated"'
      );
      expect(labelWrites.length > 0).toBe(index === 1);

      jest.advanceTimersByTime(200);
      expect(
        owner.callMethod.mock.calls.filter(([method]) => method === 'activeIndexChange')
      ).toEqual([['activeIndexChange', 1, true]]);
    } finally {
      jest.useRealTimers();
    }
  });

  test.each(['shorter', 'disabled'])(
    'cancels the old fling target when options become %s',
    change => {
      jest.useFakeTimers();
      try {
        const { computed, touch, owner, update, setStyle } = mountColumn();
        computed.touchStart(touch(100), owner);
        [80, 60, 40, 20].forEach(y => computed.touchMove(touch(y), owner));
        computed.touchEnd(touch(20), owner);
        jest.advanceTimersByTime(100);
        const next = values(change === 'shorter' ? 2 : 58, 2).map((text, index) => ({
          text,
          disabled: change === 'disabled' && index === 6,
        }));
        owner.callMethod.mockClear();
        update('options', next);
        const frames = setStyle.mock.calls.length;
        jest.advanceTimersByTime(400);
        expect(setStyle).toHaveBeenCalledTimes(frames);
        expect(owner.callMethod.mock.calls).toEqual([['animationEnd', 0]]);

        computed.touchStart(touch(100), owner);
        computed.touchMove(touch(56), owner);
        computed.touchEnd(touch(56), owner);
        jest.advanceTimersByTime(400);
        expect(owner.callMethod).toHaveBeenCalledWith('activeIndexChange', 1, true);
      } finally {
        jest.useRealTimers();
      }
    }
  );

  test('new gestures and removal invalidate pending release callbacks', () => {
    jest.useFakeTimers();
    try {
      const { computed, touch, owner, update } = mountColumn();
      computed.touchStart(touch(100), owner);
      computed.touchMove(touch(56), owner);
      computed.touchEnd(touch(56), owner);
      computed.touchStart(touch(100), owner);
      jest.advanceTimersByTime(200);
      expect(owner.callMethod).not.toHaveBeenCalledWith('activeIndexChange', 1, true);
      computed.touchMove(touch(70), owner);
      computed.touchMove(touch(40), owner);
      computed.touchEnd(touch(40), owner);
      update('isDestroy', true);
      owner.callMethod.mockClear();
      jest.advanceTimersByTime(500);
      expect(owner.callMethod).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  test('empty and detached columns ignore gestures', () => {
    const { computed, touch, owner, setStyle, update } = mountColumn();
    update('options', []);
    computed.touchStart(touch(100), owner);
    computed.touchMove(touch(56), owner);
    update('isDestroy', true);
    computed.tapItem(touch(50), owner);
    computed.touchEnd(touch(50), owner);
    expect(owner.callMethod).not.toHaveBeenCalled();
    expect(setStyle).not.toHaveBeenCalled();
  });
});
