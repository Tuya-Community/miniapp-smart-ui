import fs from 'fs';
import path from 'path';
import vm from 'vm';

// Execute the real WXS module: miniprogram-simulate does not run change:* bindings.
const loadWxs = (filename: string): any => {
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    module,
    getDate: () => new Date(),
    getRegExp: (pattern: string, flags: string) => new RegExp(pattern, flags),
    require: (request: string) => loadWxs(path.resolve(path.dirname(filename), request)),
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

  test('uses the painted wheel frame when an older animation update reaches the template', () => {
    const { computed, dataset, touch, owner, setStyle } = mountColumn();
    const oldFrame = {
      ...dataset,
      currentIndex: 0,
      animationIndex: 0,
      optionsVIndexList: [0, 1, 2, 3],
    };
    computed.touchStart(touch(100), owner);
    computed.touchMove(touch(12), owner);

    expect(setStyle).toHaveBeenLastCalledWith(
      expect.objectContaining({ transform: 'rotateX(40deg)', '--picker-item-content_2': '"04"' })
    );
    expect(computed.wrapperStyle(oldFrame)).toEqual(
      expect.objectContaining({ transform: 'rotateX(40deg)', '--picker-item-content_2': '"04"' })
    );
    expect(computed.wrapperItemClass({ ...oldFrame, index: 2 })).toContain('active-class');
    expect(computed.wrapperItemClass({ ...oldFrame, index: 0 })).not.toContain('active-class');
  });

  test('renders a new controlled index before change:column updates the painted frame', () => {
    const { computed, dataset, update, setStyle } = mountColumn();
    update('options', values(24));
    update('loop', true);
    update('activeIndex', 11);

    const incomingFrame = {
      ...dataset,
      currentIndex: 12,
      animationIndex: 12,
      optionsVIndexList: [],
    };
    expect(computed.wrapperStyle(incomingFrame)).toEqual(
      expect.objectContaining({
        transform: 'rotateX(240deg)',
        '--picker-item-content_12': '"12"',
        transition: 'none',
      })
    );
    expect(computed.wrapperItemClass({ ...incomingFrame, index: 12 })).toContain('active-class');
    expect(computed.wrapperItemClass({ ...incomingFrame, index: 11 })).not.toContain('active-class');

    update('activeIndex', 12);
    expect(computed.wrapperItemClass({ ...incomingFrame, index: 12 })).toContain('active-class');
    expect(setStyle).toHaveBeenLastCalledWith(
      expect.objectContaining({ transform: 'rotateX(240deg)', transition: 'none' })
    );
  });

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
