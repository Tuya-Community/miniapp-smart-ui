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
  const content = {
    getBoundingClientRect: () => ({ height: 300 }),
    setStyle: jest.fn(),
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
  const options = { windowHeight: 800, midDragHeight: 300, closeDragHeight: 100 };
  const touch = (pageY: number) => ({ touches: [{ pageY }] });
  return {
    owner,
    content,
    init: () => wxs.init('sheet', 300)(1, 0, owner),
    start: () => wxs.onDragStart('sheet')(touch(500), owner),
    move: (y: number) => wxs.onDrag('sheet', options)(touch(y), owner),
    end: () => wxs.onDragEnd('sheet', options)({}, owner),
    cancel: () => wxs.onDragCancel('sheet')({}, owner),
  };
}

describe('bottom-sheet gestures', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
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
