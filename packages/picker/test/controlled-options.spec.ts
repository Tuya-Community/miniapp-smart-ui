import path from 'path';
import simulate from 'miniprogram-simulate';

const SmartPicker = simulate.load(path.resolve(__dirname, '../index'), 'smart-picker', {
  rootPath: path.resolve(__dirname, '../../'),
});

const mount = async (columns: any[], attrs = '') => {
  const comp = simulate.render(
    simulate.load({
      usingComponents: { 'smart-picker': SmartPicker },
      template: `<smart-picker id="picker" columns="{{ columns }}" ${attrs} />`,
      data: { columns },
    })
  );
  comp.attach(document.createElement('parent-wrapper'));
  await simulate.sleep(20);
  return { comp, picker: comp.querySelector('#picker')!.instance };
};

const kinds = ['column', 'global', 'simple'];
const paths = ['props', 'imperative'];

test.each(kinds.flatMap(kind => paths.map(update => [kind, update])))(
  'reapplies an unchanged controlled index after replacing options (%s, %s)',
  async (kind, update) => {
    const columns = (values: string[]) =>
      kind === 'simple' ? values : [{ values, ...(kind === 'column' ? { activeIndex: 0 } : {}) }];
    const { comp, picker } = await mount(
      columns(['A', 'B', 'C']),
      kind === 'column' ? '' : 'active-index="{{ 0 }}"'
    );
    try {
      picker.children[0].activeIndexChange(2);
      expect(picker.getIndexes()).toEqual([2]);
      const next = columns(['X', 'Y', 'Z']);
      if (update === 'props') {
        comp.setData({ columns: next });
      } else {
        // Model an options observer running before the child-render batch arrives.
        picker.data.columns = next;
        await picker.setColumns();
      }
      await simulate.sleep(30);
      expect(picker.getIndexes()).toEqual([0]);
      expect(picker.getValues()).toEqual(['X']);
    } finally {
      comp.detach();
    }
  }
);

test.each(['', 'active-index="{{ 0 }}"'])(
  'autoReset=false preserves the current selection (%s)',
  async attrs => {
    const { comp, picker } = await mount(['A', 'B', 'C'], `auto-reset="{{ false }}" ${attrs}`);
    try {
      picker.children[0].activeIndexChange(2);
      comp.setData({ columns: ['X', 'Y', 'Z'] });
      await simulate.sleep(30);
      expect(picker.getIndexes()).toEqual([2]);
      expect(picker.getValues()).toEqual(['Z']);
    } finally {
      comp.detach();
    }
  }
);

test('uncontrolled changed columns retain the automatic reset to zero', async () => {
  const { comp, picker } = await mount(['A', 'B', 'C']);
  try {
    picker.children[0].activeIndexChange(2);
    picker.data.columns = ['X', 'Y', 'Z'];
    await picker.setColumns();
    expect(picker.getIndexes()).toEqual([0]);
    expect(picker.getValues()).toEqual(['X']);
  } finally {
    comp.detach();
  }
});

test('updating another column does not reposition an unchanged controlled column', async () => {
  const first = { values: ['A', 'B', 'C'], activeIndex: 0 };
  const { comp, picker } = await mount([first, { values: ['1', '2', '3'], activeIndex: 0 }]);
  try {
    picker.children[0].activeIndexChange(2);
    picker.children[1].activeIndexChange(2);
    comp.setData({ columns: [first, { values: ['X', 'Y', 'Z'], activeIndex: 0 }] });
    await simulate.sleep(30);
    expect(picker.getIndexes()).toEqual([2, 0]);
    expect(picker.getValues()).toEqual(['C', 'X']);
  } finally {
    comp.detach();
  }
});

test('controlled repositioning skips disabled options', async () => {
  const { comp, picker } = await mount([{ values: ['A', 'B', 'C'], activeIndex: 0 }]);
  try {
    picker.children[0].activeIndexChange(2);
    comp.setData({
      columns: [
        { values: [{ text: 'X', disabled: true }, { text: 'Y' }, { text: 'Z' }], activeIndex: 0 },
      ],
    });
    await simulate.sleep(30);
    expect(picker.getIndexes()).toEqual([1]);
    expect(picker.getValues()).toEqual([{ text: 'Y' }]);
  } finally {
    comp.detach();
  }
});

test('controlled repositioning clamps an index after the options shrink', async () => {
  const { comp, picker } = await mount([
    { values: ['A', 'B', 'C', 'D', 'E', 'F'], activeIndex: 5 },
  ]);
  try {
    comp.setData({ columns: [{ values: ['X', 'Y', 'Z'], activeIndex: 5 }] });
    await simulate.sleep(30);
    expect(picker.getIndexes()).toEqual([2]);
    expect(picker.getValues()).toEqual(['Z']);
  } finally {
    comp.detach();
  }
});

test('loop repositioning keeps the nearest rotation', async () => {
  const { comp, picker } = await mount([{ values: ['A', 'B', 'C'], activeIndex: 0 }], 'loop');
  try {
    picker.children[0].activeIndexChange(2);
    comp.setData({ columns: [{ values: ['X', 'Y', 'Z'], activeIndex: 0 }] });
    await simulate.sleep(30);
    expect(picker.getIndexes()).toEqual([0]);
    expect(picker.children[0].data.animationIndex).toBe(3);
  } finally {
    comp.detach();
  }
});

test('windowed columns keep the existing sliced positioning path', async () => {
  const values = (start: number) => Array.from({ length: 3001 }, (_, index) => start + index);
  const { comp, picker } = await mount([{ values: values(0), activeIndex: 0 }]);
  try {
    await picker.setColumnIndex(0, 2500);
    comp.setData({ columns: [{ values: values(10000), activeIndex: 0 }] });
    await simulate.sleep(30);
    expect(picker.getIndexes()).toEqual([0]);
    expect(picker.getValues()).toEqual([10000]);
    expect(picker.children[0].data.options).toHaveLength(1000);
  } finally {
    comp.detach();
  }
});

test('the public setColumnValues API still honors needReset=false', async () => {
  const { comp, picker } = await mount([{ values: ['A', 'B', 'C'], activeIndex: 0 }]);
  try {
    picker.children[0].activeIndexChange(2);
    await picker.setColumnValues(0, ['X', 'Y', 'Z'], false);
    expect(picker.getIndexes()).toEqual([2]);
  } finally {
    comp.detach();
  }
});

test('an index arriving during an async options update takes priority', async () => {
  const { comp, picker } = await mount(['A', 'B', 'C'], 'active-index="{{ 0 }}"');
  try {
    picker.data.columns = ['X', 'Y', 'Z'];
    const pending = picker.setColumns();
    picker.data.activeIndex = 1;
    await pending;
    expect(picker.getIndexes()).toEqual([1]);
    expect(picker.getValues()).toEqual(['Y']);
  } finally {
    comp.detach();
  }
});

test('change reports the new hour before setData completes and updates linked minutes', async () => {
  const hours = Array.from({ length: 13 }, (_, hour) => String(hour).padStart(2, '0'));
  const minutes = Array.from({ length: 59 }, (_, minute) => String(minute + 1).padStart(2, '0'));
  const changes = jest.fn();
  const comp = simulate.render(
    simulate.load({
      usingComponents: { 'smart-picker': SmartPicker },
      template: '<smart-picker id="picker" columns="{{ columns }}" bind:change="onChange" />',
      data: {
        columns: [{ values: hours, activeIndex: 0 }, { values: minutes, activeIndex: 0 }],
      },
      methods: {
        onChange(event: any) {
          const { picker, value, index } = event.detail;
          const selected = picker.getValues();
          changes({
            value,
            selected,
            index,
            indexes: picker.getIndexes(),
            hourIndex: picker.getColumnIndex(0),
            uncommittedHourIndex: picker.children[0].data.currentIndex,
          });
          this.setData({
            columns: [
              { values: hours, activeIndex: hours.indexOf(value[0]) },
              { values: value[0] === '12' ? ['00'] : minutes, activeIndex: 0 },
            ],
          });
        },
      },
    })
  );
  comp.attach(document.createElement('parent-wrapper'));
  await simulate.sleep(20);
  const picker = comp.querySelector('#picker')!.instance;
  const hour = picker.children[0];
  const setData = hour.setData.bind(hour);
  let commitHourUpdate: (() => void) | undefined;
  jest.spyOn(hour, 'setData').mockImplementationOnce((data, callback) => {
    commitHourUpdate = () => setData(data, callback);
  });

  try {
    hour.activeIndexChange(12);
    expect(changes).toHaveBeenCalledTimes(1);
    expect(changes).toHaveBeenCalledWith({
      value: ['12', '01'],
      selected: ['12', '01'],
      index: 0,
      indexes: [12, 0],
      hourIndex: 12,
      uncommittedHourIndex: 0,
    });

    expect(commitHourUpdate).toBeDefined();
    commitHourUpdate?.();
    await simulate.sleep(30);
    expect(changes).toHaveBeenCalledTimes(1);
    expect(picker.getColumnValues(1)).toEqual(['00']);
    expect(picker.getValues()).toEqual(['12', '00']);
  } finally {
    comp.detach();
  }
});
