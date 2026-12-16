import fs from 'fs';
import path from 'path';
import vm from 'vm';

// miniprogram-simulate does not execute the WXS gesture and change bindings.
function mount() {
  const module = { exports: {} as any };
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '../index.wxs'), 'utf8'), {
    module,
    setTimeout,
  });
  let inlineHeight = 'auto';
  const content = {
    naturalHeight: 300,
    getBoundingClientRect: () => ({
      height: inlineHeight === 'auto' ? content.naturalHeight : parseFloat(inlineHeight),
    }),
    setStyle: jest.fn((style: { height?: string }) => {
      if (style.height !== undefined) inlineHeight = style.height;
    }),
  };
  const owner = {
    selectComponent: jest.fn((selector: string) =>
      selector === '#sheet-content' ? content : null
    ),
    callMethod: jest.fn(),
    triggerEvent: jest.fn(),
    requestAnimationFrame: jest.fn(),
  };
  const wxs = module.exports;
  const dataset = {
    instanceId: 'sheet',
    windowHeight: 800,
    midDragHeight: 300,
    closeDragHeight: 100,
    maxDragHeight: 0,
    lockMaxDrag: false,
  };
  const event = { currentTarget: { dataset }, target: { dataset: {} } };
  const touch = (pageY: number) => ({ ...event, touches: [{ pageY }] });
  return {
    owner,
    content,
    dataset,
    init: (currentHeight = 300) =>
      wxs.init(1, 0, owner, { getDataset: () => ({ instanceId: 'sheet', currentHeight }) }),
    start: () => wxs.onDragStart(touch(500), owner),
    move: (y: number) => wxs.onDrag(touch(y), owner),
    end: () => wxs.onDragEnd(event, owner),
    cancel: () => wxs.onDragCancel(event, owner),
  };
}

describe('bottom-sheet gestures', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  test('WCC binds all gesture and change handlers as WXS functions', () => {
    const compiler = require('miniprogram-compiler');
    const code = compiler.wxmlToJs(path.resolve(__dirname, '../..'), {
      wxmlList: ['bottom-sheet/index.wxml'],
    });
    const gwx = vm.runInNewContext('(function () {' + code + '})()', { window: {} });
    const render = gwx('bottom-sheet/index.wxml');
    const tree = render({ draggable: true, curInstanceId: 'sheet', currentHeight: 300 });
    const bindings = {};
    function collect(node: any) {
      Object.keys(node.attr || {}).forEach(key => {
        if (key.startsWith('$wxs:')) bindings[key] = typeof node.attr[key];
      });
      (node.children || []).forEach(collect);
    }
    collect(tree);
    expect(bindings).toMatchObject({
      '$wxs:change:tick': 'function',
      '$wxs:bind:touchstart': 'function',
      '$wxs:catch:touchmove': 'function',
      '$wxs:bind:touchend': 'function',
      '$wxs:bind:touchcancel': 'function',
    });
  });

  test('reads drag limits from the handle even when the inner bar is touched', () => {
    const { start, move, content, dataset } = mount();
    dataset.lockMaxDrag = true;
    dataset.maxDragHeight = 420;
    start();
    move(270);
    expect(content.setStyle).toHaveBeenCalledWith({ height: '420px' });
  });

  test('selects the content directly and snaps upward once', () => {
    const { start, move, end, content, owner } = mount();
    start();
    move(270);
    expect(content.setStyle).toHaveBeenCalledWith({ height: '530px' });
    end();
    end();
    jest.runAllTimers();
    expect(owner.triggerEvent).toHaveBeenCalledTimes(1);
    expect(owner.triggerEvent).toHaveBeenCalledWith('drag-position', 'max');
  });

  test.each([
    [0, 300, 300],
    [0, 380, 380],
    [320, 380, 320],
  ])(
    'reopens a reused node with initial height %i and content height %i at %i',
    (initial, natural, expected) => {
      const { init, start, move, end, content, dataset } = mount();
      dataset.midDragHeight = initial;
      init(initial);
      start();
      move(160);
      end();
      jest.runAllTimers();
      expect(content.getBoundingClientRect().height).toBe(640);

      // Popup hides the same node on close and runs init again on enter.
      content.naturalHeight = natural;
      init(initial);
      expect(content.getBoundingClientRect().height).toBe(expected);
    }
  );

  test('reopens at natural height after multiple snaps', () => {
    const { init, start, move, end, content, dataset } = mount();
    dataset.midDragHeight = 0;
    init(0);
    for (const y of [160, 740]) {
      start();
      move(y);
      end();
      jest.runAllTimers();
    }
    expect(content.getBoundingClientRect().height).toBe(400);
    init(0);
    expect(content.getBoundingClientRect().height).toBe(300);
  });

  test('ignores a tap without movement', () => {
    const { start, end, content, owner } = mount();
    start();
    end();
    expect(content.setStyle).not.toHaveBeenCalled();
    expect(owner.callMethod).not.toHaveBeenCalled();
  });

  test('retries initialization when the content mounts late', () => {
    const { owner, init, content } = mount();
    owner.selectComponent.mockReturnValueOnce(null);
    init();
    owner.requestAnimationFrame.mock.calls[0][0]();
    expect(content.setStyle).toHaveBeenCalledWith({ height: '300px' });
  });

  test('ignores incomplete gestures and missing content', () => {
    const { start, move, end, owner, content } = mount();
    owner.selectComponent.mockReturnValueOnce(null);
    start();
    move(300);
    end();
    start();
    owner.selectComponent.mockReturnValueOnce(null);
    move(300);
    end();
    expect(content.setStyle).not.toHaveBeenCalled();
  });

  test('restores the original height on cancel and allows the next drag to close', () => {
    const { start, move, cancel, end, owner, content } = mount();
    start();
    move(200);
    cancel();
    end();
    expect(content.setStyle).toHaveBeenLastCalledWith({ height: '300px' });
    start();
    move(800);
    end();
    expect(owner.callMethod).toHaveBeenCalledWith('onClose');
  });
});
