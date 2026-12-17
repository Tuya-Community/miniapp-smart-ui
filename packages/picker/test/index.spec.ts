import path from 'path';
import simulate from 'miniprogram-simulate';

describe('picker', () => {
  const SmartPicker = simulate.load(
    path.resolve(__dirname, '../index'),
    'smart-picker',
    {
      rootPath: path.resolve(__dirname, '../../'),
    }
  );

  test('should log error when visibleItemCount is invalid', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" visible-item-count="{{ 4 }}" />`,
        data: {
          visibleItemCount: 4,
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    await simulate.sleep(10);

    expect(consoleErrorSpy).toHaveBeenCalledWith('visibleItemCount 的值必须为 3, 5, 7, 9');

    consoleErrorSpy.mockRestore();
  });

  test('should emit event in simple mode', async () => {
    let confirmEvent: any = null;

    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" bind:confirm="onConfirm" />`,
        data: {
          columns: ['选项1', '选项2', '选项3'],
        },
        methods: {
          onConfirm(event: any) {
            confirmEvent = event.detail;
          },
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      // Mock children for simple mode
      const mockChild = {
        getValue: jest.fn(() => '选项2'),
        data: { currentIndex: 1 },
      };
      // Mock selectAllComponents to return mock children
      instance.selectAllComponents = jest.fn(() => [mockChild]);

      instance.emit({
        currentTarget: {
          dataset: {
            type: 'confirm',
          },
        },
      });
      await simulate.sleep(10);

      expect(confirmEvent).toEqual({
        value: '选项2',
        index: 1,
      });
    }
  });

  test('should emit change event in simple mode', async () => {
    let changeEvent: any = null;

    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" bind:change="onChange" />`,
        data: {
          columns: ['选项1', '选项2', '选项3'],
        },
        methods: {
          onChange(event: any) {
            changeEvent = event.detail;
          },
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      const mockChild = {
        getValue: jest.fn(() => '选项2'),
        data: { currentIndex: 1 },
      };
      instance.selectAllComponents = jest.fn(() => [mockChild]);

      instance.onChange({
        currentTarget: {
          dataset: {
            index: 0,
          },
        },
      });
      await simulate.sleep(10);

      expect(changeEvent).toEqual({
        picker: instance,
        value: '选项2',
        index: 1,
      });
    }
  });

  test('should emit event in multi-column mode', async () => {
    let confirmEvent: any = null;

    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" bind:confirm="onConfirm" />`,
        data: {
          columns: [
            { values: ['选项1', '选项2'] },
            { values: ['选项A', '选项B'] },
          ],
        },
        methods: {
          onConfirm(event: any) {
            confirmEvent = event.detail;
          },
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      const mockChildren = [
        { getValue: jest.fn(() => '选项2'), data: { currentIndex: 1 } },
        { getValue: jest.fn(() => '选项A'), data: { currentIndex: 0 } },
      ];
      instance.selectAllComponents = jest.fn(() => mockChildren);

      instance.emit({
        currentTarget: {
          dataset: {
            type: 'confirm',
          },
        },
      });
      await simulate.sleep(10);

      expect(confirmEvent).toEqual({
        value: ['选项2', '选项A'],
        index: [1, 0],
      });
    }
  });

  test('should emit change event in multi-column mode', async () => {
    let changeEvent: any = null;

    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" bind:change="onChange" />`,
        data: {
          columns: [
            { values: ['选项1', '选项2'] },
            { values: ['选项A', '选项B'] },
          ],
        },
        methods: {
          onChange(event: any) {
            changeEvent = event.detail;
          },
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      const mockChildren = [
        { getValue: jest.fn(() => '选项2'), data: { currentIndex: 1 } },
        { getValue: jest.fn(() => '选项A'), data: { currentIndex: 0 } },
      ];
      instance.selectAllComponents = jest.fn(() => mockChildren);

      instance.onChange({
        currentTarget: {
          dataset: {
            index: 1,
          },
        },
      });
      await simulate.sleep(10);

      expect(changeEvent).toEqual({
        picker: instance,
        value: ['选项2', '选项A'],
        index: 1,
      });
    }
  });

  test('should get column by index', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: [
            { values: ['选项1', '选项2'] },
            { values: ['选项A', '选项B'] },
          ],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      const mockChild = { getValue: jest.fn(), data: {} };
      instance.selectAllComponents = jest.fn(() => [mockChild]);

      const column = instance.getColumn(0);
      expect(column).toBe(mockChild);
    }
  });

  test('should get column value by index', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: ['选项1', '选项2', '选项3'],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      const mockChild = {
        getValue: jest.fn(() => '选项2'),
        data: {},
      };
      instance.selectAllComponents = jest.fn(() => [mockChild]);

      const value = instance.getColumnValue(0);
      expect(value).toBe('选项2');
    }
  });

  test('should get column index by column index', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: ['选项1', '选项2', '选项3'],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      const mockChild = {
        getValue: jest.fn(),
        data: { currentIndex: 2 },
      };
      instance.selectAllComponents = jest.fn(() => [mockChild]);

      const index = instance.getColumnIndex(0);
      expect(index).toBe(2);
    }
  });

  test('should get column values by index', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: [
            { values: ['选项1', '选项2'] },
          ],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      const mockChild = {
        getValue: jest.fn(),
        data: { options: ['选项1', '选项2'] },
      };
      instance.selectAllComponents = jest.fn(() => [mockChild]);

      const values = instance.getColumnValues(0);
      expect(values).toEqual(['选项1', '选项2']);
    }
  });

  test('should get all values', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: [
            { values: ['选项1', '选项2'] },
            { values: ['选项A', '选项B'] },
          ],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      const mockChildren = [
        { getValue: jest.fn(() => '选项2'), data: {} },
        { getValue: jest.fn(() => '选项A'), data: {} },
      ];
      // Mock selectAllComponents instead of redefining children
      instance.selectAllComponents = jest.fn(() => mockChildren);

      const values = instance.getValues();
      expect(values).toEqual(['选项2', '选项A']);
    }
  });

  test('should get all indexes', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: [
            { values: ['选项1', '选项2'] },
            { values: ['选项A', '选项B'] },
          ],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      const mockChildren = [
        { getValue: jest.fn(), data: { currentIndex: 1 } },
        { getValue: jest.fn(), data: { currentIndex: 0 } },
      ];
      // Mock selectAllComponents instead of redefining children
      instance.selectAllComponents = jest.fn(() => mockChildren);

      const indexes = instance.getIndexes();
      expect(indexes).toEqual([1, 0]);
    }
  });

  test('should emit animation-start event', async () => {
    let animationStartEmitted = false;

    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" bind:animation-start="onAnimationStart" />`,
        methods: {
          onAnimationStart() {
            animationStartEmitted = true;
          },
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      instance.animationStart();
      await simulate.sleep(10);

      expect(wrapper?.data.animating).toBe(true);
      expect(animationStartEmitted).toBe(true);
    }
  });

  test('should not emit animation-start when already animating', async () => {
    let animationStartEmitted = false;

    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" bind:animation-start="onAnimationStart" />`,
        methods: {
          onAnimationStart() {
            animationStartEmitted = true;
          },
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      instance.setData({ animating: true });
      instance.animationStart();
      await simulate.sleep(10);

      // Should not emit again
      expect(animationStartEmitted).toBe(false);
    }
  });

  test('should emit animation-end event', async () => {
    let animationEndEmitted = false;

    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" bind:animation-end="onAnimationEnd" />`,
        methods: {
          onAnimationEnd() {
            animationEndEmitted = true;
          },
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      instance.setData({ animating: true });
      instance.animationEnd();
      await simulate.sleep(10);

      expect(wrapper?.data.animating).toBe(false);
      expect(animationEndEmitted).toBe(true);
    }
  });

  test('should not emit animation-end when not animating', async () => {
    let animationEndEmitted = false;

    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" bind:animation-end="onAnimationEnd" />`,
        methods: {
          onAnimationEnd() {
            animationEndEmitted = true;
          },
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      instance.setData({ animating: false });
      instance.animationEnd();
      await simulate.sleep(10);

      // Should not emit
      expect(animationEndEmitted).toBe(false);
    }
  });

  test('should set column value successfully', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: ['选项1', '选项2', '选项3'],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      const mockChild = {
        setValue: jest.fn(() => Promise.resolve()),
        getValue: jest.fn(),
        data: {},
      };
      instance.selectAllComponents = jest.fn(() => [mockChild]);

      await instance.setColumnValue(0, '选项2');
      await simulate.sleep(10);

      expect(mockChild.setValue).toHaveBeenCalledWith('选项2');
    }
  });

  test('should reject when setColumnValue column does not exist', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: ['选项1', '选项2'],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      instance.selectAllComponents = jest.fn(() => []);

      await expect(instance.setColumnValue(5, '选项2')).rejects.toThrow(
        'setColumnValue: The corresponding column does not exist'
      );
    }
  });

  test('should set column index successfully', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: ['选项1', '选项2', '选项3'],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      const mockChild = {
        setIndex: jest.fn(() => Promise.resolve()),
        data: {},
      };
      instance.selectAllComponents = jest.fn(() => [mockChild]);

      await instance.setColumnIndex(0, 2);
      await simulate.sleep(10);

      expect(mockChild.setIndex).toHaveBeenCalledWith(2);
    }
  });

  test('should reject when setColumnIndex column does not exist', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: ['选项1', '选项2'],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      instance.selectAllComponents = jest.fn(() => []);

      await expect(instance.setColumnIndex(5, 2)).rejects.toThrow(
        'setColumnIndex: The corresponding column does not exist'
      );
    }
  });

  test('should set column values successfully', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: [{ values: ['选项1', '选项2'] }],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      const mockChild = {
        set: jest.fn(() => Promise.resolve()),
        setIndex: jest.fn(),
        data: { options: ['选项1', '选项2'] },
      };
      instance.selectAllComponents = jest.fn(() => [mockChild]);

      await instance.setColumnValues(0, ['选项3', '选项4']);
      await simulate.sleep(10);

      expect(mockChild.set).toHaveBeenCalledWith({ options: ['选项3', '选项4'] });
      expect(mockChild.setIndex).toHaveBeenCalledWith(0);
    }
  });

  test('should resolve immediately when setColumnValues with same options', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: [{ values: ['选项1', '选项2'] }],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      const mockChild = {
        set: jest.fn(),
        setIndex: jest.fn(),
        data: { options: ['选项1', '选项2'] },
      };
      instance.selectAllComponents = jest.fn(() => [mockChild]);

      await instance.setColumnValues(0, ['选项1', '选项2']);
      await simulate.sleep(10);

      expect(mockChild.set).not.toHaveBeenCalled();
      expect(mockChild.setIndex).not.toHaveBeenCalled();
    }
  });

  test('should set column values without reset when needReset is false', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: [{ values: ['选项1', '选项2'] }],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      const mockChild = {
        set: jest.fn(() => Promise.resolve()),
        setIndex: jest.fn(),
        data: { options: ['选项1', '选项2'] },
      };
      instance.selectAllComponents = jest.fn(() => [mockChild]);

      await instance.setColumnValues(0, ['选项3', '选项4'], false);
      await simulate.sleep(10);

      expect(mockChild.set).toHaveBeenCalledWith({ options: ['选项3', '选项4'] });
      expect(mockChild.setIndex).not.toHaveBeenCalled();
    }
  });

  test('should reject when setColumnValues column does not exist', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: [{ values: ['选项1', '选项2'] }],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      instance.selectAllComponents = jest.fn(() => []);

      await expect(instance.setColumnValues(5, ['选项3', '选项4'])).rejects.toThrow(
        'setColumnValues: The corresponding column does not exist'
      );
    }
  });

  test('should set all values', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: [
            { values: ['选项1', '选项2'] },
            { values: ['选项A', '选项B'] },
          ],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      const mockChild1 = {
        setValue: jest.fn(() => Promise.resolve()),
        getValue: jest.fn(),
        data: {},
      };
      const mockChild2 = {
        setValue: jest.fn(() => Promise.resolve()),
        getValue: jest.fn(),
        data: {},
      };
      instance.selectAllComponents = jest.fn(() => [mockChild1, mockChild2]);

      await instance.setValues(['选项2', '选项A']);
      await simulate.sleep(10);

      expect(mockChild1.setValue).toHaveBeenCalledWith('选项2');
      expect(mockChild2.setValue).toHaveBeenCalledWith('选项A');
    }
  });

  test('should set all indexes', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: [
            { values: ['选项1', '选项2'] },
            { values: ['选项A', '选项B'] },
          ],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      const mockChild1 = {
        setIndex: jest.fn(() => Promise.resolve()),
        data: {},
      };
      const mockChild2 = {
        setIndex: jest.fn(() => Promise.resolve()),
        data: {},
      };
      instance.selectAllComponents = jest.fn(() => [mockChild1, mockChild2]);

      await instance.setIndexes([1, 0]);
      await simulate.sleep(10);

      expect(mockChild1.setIndex).toHaveBeenCalledWith(1);
      expect(mockChild2.setIndex).toHaveBeenCalledWith(0);
    }
  });

  test('should handle setColumns', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: ['选项1', '选项2', '选项3'],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      const mockChild = {
        set: jest.fn(() => Promise.resolve()),
        setIndex: jest.fn(),
        data: { options: [] },
      };
      instance.selectAllComponents = jest.fn(() => [mockChild]);
      instance.setColumnValues = jest.fn(() => Promise.resolve());

      await instance.setColumns();
      await simulate.sleep(10);

      expect(instance.setColumnValues).toHaveBeenCalled();
    }
  });

  test('should handle columns observer for simple mode', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: ['选项1', '选项2'],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      instance.setColumns = jest.fn(() => Promise.resolve());
      instance.selectAllComponents = jest.fn(() => [{ data: {} }]);

      // Change columns to trigger observer
      wrapper?.setData({ columns: ['选项3', '选项4'] });
      await simulate.sleep(10);

      expect(instance.simple).toBe(true);
    }
  });

  test('should handle columns observer for multi-column mode', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: [{ values: ['选项1', '选项2'] }],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      instance.setColumns = jest.fn(() => Promise.resolve());
      instance.selectAllComponents = jest.fn(() => [{ data: {} }]);

      // Change columns to trigger observer
      wrapper?.setData({
        columns: [
          { values: ['选项3', '选项4'] },
          { values: ['选项A', '选项B'] },
        ],
      });
      await simulate.sleep(10);

      expect(instance.simple).toBe(false);
    }
  });

  test('should handle columns observer with empty columns', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: [],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      // Change columns to empty array
      wrapper?.setData({ columns: [] });
      await simulate.sleep(10);

      // When columns is empty, simple = columns.length && !columns[0].values
      // Since columns.length is 0, simple should be false (0 && ... = 0)
      expect(instance.simple).toBeFalsy();
    }
  });



  test('should handle children getter returning empty array', async () => {
    const comp = simulate.render(
      simulate.load({
        usingComponents: {
          'smart-picker': SmartPicker,
        },
        template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
        data: {
          columns: ['选项1', '选项2'],
        },
      })
    );
    comp.attach(document.createElement('parent-wrapper'));

    const wrapper = comp.querySelector('#wrapper');
    const instance = wrapper?.instance;
    await simulate.sleep(10);

    if (instance) {
      instance.selectAllComponents = jest.fn(() => []);

      const children = instance.children;
      expect(children).toEqual([]);
    }
  });

  describe('windowing for large columns (> 2000, non-loop)', () => {
    const bigValues = new Array(100000).fill(0).map((_, i) => i);

    const renderBig = (extra = '') => {
      const comp = simulate.render(
        simulate.load({
          usingComponents: {
            'smart-picker': SmartPicker,
          },
          template: `<smart-picker id="wrapper" columns="{{ columns }}" ${extra} />`,
          data: {
            columns: bigValues,
          },
        })
      );
      comp.attach(document.createElement('parent-wrapper'));
      return comp.querySelector('#wrapper')?.instance;
    };

    test('should only pass a 1000-item window to the child, not the full array', async () => {
      const instance = renderBig();
      await simulate.sleep(20);

      // 只切一段交给渲染层，完整数据留在逻辑层实例属性
      expect(instance._windows[0].windowed).toBe(true);
      expect(instance._windows[0].full.length).toBe(100000);
      expect(instance.data.renderColumns[0].values.length).toBe(1000);
    });

    test('should report the global index, not the local window index', async () => {
      const instance = renderBig();
      await simulate.sleep(20);

      // 跳到全局第 87000 项：窗口以其为中心重建，getColumnIndex 应还原为全局下标
      await instance.setColumnIndex(0, 87000);
      await simulate.sleep(20);

      expect(instance.getColumnIndex(0)).toBe(87000);
      // 该全局项被切进窗口，取值正确
      expect(instance.getColumnValue(0)).toBe(87000);
      // 局部下标居中，窗口大小不变
      expect(instance.data.renderColumns[0].values.length).toBe(1000);
    });

    test('getColumnValues should return the full data set', async () => {
      const instance = renderBig();
      await simulate.sleep(20);

      expect(instance.getColumnValues(0).length).toBe(100000);
    });

    test('should NOT window a small column (<= 2000)', async () => {
      const comp = simulate.render(
        simulate.load({
          usingComponents: { 'smart-picker': SmartPicker },
          template: `<smart-picker id="wrapper" columns="{{ columns }}" />`,
          data: { columns: new Array(1500).fill(0).map((_, i) => i) },
        })
      );
      comp.attach(document.createElement('parent-wrapper'));
      const instance = comp.querySelector('#wrapper')?.instance;
      await simulate.sleep(20);

      expect(instance._windows[0].windowed).toBe(false);
      expect(instance.data.renderColumns[0].values.length).toBe(1500);
    });

    test('should NOT window when loop is enabled', async () => {
      // 仅需超过阈值 2000 即可验证「不窗口化」；用 2500 而非 10w，
      // 避免 loop 关闭窗口化后把超长数组真渲染给子组件导致测试超时
      const overThreshold = 2500;
      const comp = simulate.render(
        simulate.load({
          usingComponents: { 'smart-picker': SmartPicker },
          template: `<smart-picker id="wrapper" loop columns="{{ columns }}" />`,
          data: { columns: new Array(overThreshold).fill(0).map((_, i) => i) },
        })
      );
      comp.attach(document.createElement('parent-wrapper'));
      const instance = comp.querySelector('#wrapper')?.instance;
      await simulate.sleep(20);

      expect(instance._windows[0].windowed).toBe(false);
      expect(instance.data.renderColumns[0].values.length).toBe(overThreshold);
    });
  });

  describe('autoReset 与安卓定位回归（PR #224）', () => {
    // 挂载后用 mock 子列替换 selectAllComponents：setColumnValues 的落点全部可观测
    const mountPicker = async (extraAttrs = '') => {
      const comp = simulate.render(
        simulate.load({
          usingComponents: { 'smart-picker': SmartPicker },
          template: `<smart-picker id="wrapper" columns="{{ columns }}" ${extraAttrs} />`,
          data: {
            columns: [{ values: [1, 2, 3], activeIndex: 2 }] as Array<{
              values: number[];
              activeIndex?: number;
            }>,
          },
        })
      );
      comp.attach(document.createElement('parent-wrapper'));
      await simulate.sleep(10);
      return comp;
    };

    // 下发 values 不同的新 columns：isSame 不短路，触发 columns observer → setColumns()
    const triggerColumnsChange = async (comp: any) => {
      comp.setData({ columns: [{ values: [9, 8, 7], activeIndex: 1 }] });
      await simulate.sleep(20);
    };

    test('auto-reset=false：columns 变化不触发 setIndex(0)（datetime-picker 场景，安卓定位丢失回归）', async () => {
      const comp = await mountPicker('auto-reset="{{ false }}"');
      const instance = comp.querySelector('#wrapper')?.instance;
      const mockChild = {
        set: jest.fn(() => Promise.resolve()),
        setIndex: jest.fn(),
        data: { options: [1, 2, 3] },
      };
      instance.selectAllComponents = jest.fn(() => [mockChild]);

      await triggerColumnsChange(comp);

      expect(mockChild.set).toHaveBeenCalled();
      expect(mockChild.setIndex).not.toHaveBeenCalled();
    });

    test('autoReset 默认 true：未传 activeIndex 的列保持既有重置行为', async () => {
      const comp = await mountPicker();
      const instance = comp.querySelector('#wrapper')?.instance;
      const mockChild = {
        set: jest.fn(() => Promise.resolve()),
        setIndex: jest.fn(),
        data: { options: [1, 2, 3] },
      };
      instance.selectAllComponents = jest.fn(() => [mockChild]);

      comp.setData({ columns: [{ values: [9, 8, 7] }] });
      await simulate.sleep(20);

      expect(mockChild.set).toHaveBeenCalled();
      expect(mockChild.setIndex).toHaveBeenCalledWith(0);
    });

    test.each(['', 'active-index="{{ 1 }}"'])(
      'explicit activeIndex takes priority over automatic reset (%s)',
      async extraAttrs => {
        const comp = await mountPicker(extraAttrs);
        const { instance } = comp.querySelector('#wrapper')!;
        const mockChild = {
          set: jest.fn(() => Promise.resolve()),
          setIndex: jest.fn(),
          updateCurrentIndex: jest.fn(),
          updateVisibleOptions: jest.fn(),
          data: { options: [1, 2, 3] },
        };
        instance.selectAllComponents = jest.fn(() => [mockChild]);

        comp.setData({
          columns: [{ values: [9, 8, 7], ...(extraAttrs ? {} : { activeIndex: 0 }) }],
        });
        await simulate.sleep(20);

        expect(instance.data.autoReset).toBe(true);
        expect(mockChild.set).toHaveBeenCalled();
        expect(mockChild.setIndex).not.toHaveBeenCalled();
        expect(mockChild.updateCurrentIndex).toHaveBeenCalledWith(extraAttrs ? 1 : 0);
        expect(mockChild.updateVisibleOptions).toHaveBeenCalled();
      }
    );

    test('restoring saved timer keeps 03:06 with default autoReset and disabled columns', async () => {
      const values = (count: number, start = 0) =>
        Array.from({ length: count }, (_, index) => String(start + index).padStart(2, '0'));
      const columnsFor = (time: number, power: boolean) => {
        const seconds = time < 60 ? values(58, 2) : values(60);
        return [
          { values: values(61), activeIndex: Math.floor(time / 60), unit: 'm', disabled: power },
          {
            values: seconds,
            activeIndex: seconds.indexOf(String(time % 60).padStart(2, '0')),
            unit: 's',
            disabled: power,
          },
        ];
      };
      const comp = simulate.render(
        simulate.load({
          usingComponents: { 'smart-picker': SmartPicker },
          template: '<smart-picker id="wrapper" columns="{{ columns }}" />',
          data: { columns: columnsFor(2, false) },
        })
      );
      comp.attach(document.createElement('parent-wrapper'));
      await simulate.sleep(10);
      const { instance } = comp.querySelector('#wrapper')!;
      expect(instance.getValues()).toEqual(['00', '02']);

      comp.setData({ columns: columnsFor(186, true) });
      await simulate.sleep(20);

      expect(instance.data.autoReset).toBe(true);
      expect(instance.getIndexes()).toEqual([3, 6]);
      expect(instance.getValues()).toEqual(['03', '06']);
      expect(instance.children.map(child => child.data.disabled)).toEqual([true, true]);
      comp.detach();
    });

    test('调用方以 ...args 尾部追加 needReset 的包装方式不受 setColumnValues 参数形态影响', async () => {
      const comp = await mountPicker();
      const instance = comp.querySelector('#wrapper')?.instance;
      const mockChild = {
        set: jest.fn(() => Promise.resolve()),
        setIndex: jest.fn(),
        data: { options: [1, 2, 3] },
      };
      instance.selectAllComponents = jest.fn(() => [mockChild]);

      // 复刻 datetime-picker 曾有的猴子补丁写法：包装后在参数尾部追加 false（needReset=false）。
      // 公开方法 setColumnValues 的 (index, options, needReset) 契约必须保持稳定，
      // 否则这类调用方的保护会被静默破坏（PR #224 review 指出的回归面）。
      const { setColumnValues } = instance;
      instance.setColumnValues = (...args: any[]) => setColumnValues.apply(instance, [...args, false]);

      // 以 2 参形式调用（与旧版 datetime-picker 内部调用一致），values 与现 options 不同
      await instance.setColumnValues(0, [9, 8, 7]);

      expect(mockChild.set).toHaveBeenCalled();
      expect(mockChild.setIndex).not.toHaveBeenCalled();
    });
  });
});

