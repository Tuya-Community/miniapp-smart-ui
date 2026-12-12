const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { adapterRuntime, sourceModule } = require('./helpers.cjs');

const runtime = adapterRuntime();
const relation = sourceModule('lynx-runtime/relation-props.ts');

function component(kind) {
  const optionsByKind = {};
  const modules = {};
  function load(name) {
    if (modules[name]) return modules[name].exports;
    const output = { exports: {} };
    modules[name] = output;
    const source = fs.readFileSync(path.join(__dirname, '../lib', name + '.js'), 'utf8');
    vm.runInNewContext(
      source,
      {
        module: output,
        exports: output.exports,
        Behavior: options => options,
        require(request) {
          if (request === '../common/component') {
            return {
              SmartComponent: (options, name) => {
                optionsByKind[kind] = runtime.adapt(name, options);
              },
            };
          }
          if (request === '../lynx-runtime/relation-props') return relation;
          if (request === '../common/relation') return load('common/relation');
          if (request === '../common/version') return { canIUseModel: () => true };
          if (request === '../mixins/link') return { link: {} };
          if (request.startsWith('@tuya-miniapp/icons/')) return {};
          throw new Error('Unmocked component import: ' + request);
        },
      },
      { filename: name + '.js' }
    );
    return output.exports;
  }
  load(kind + '/index');
  return optionsByKind[kind];
}

function instance(options, data = {}) {
  const writes = [];
  const properties = Object.fromEntries(
    Object.entries(options.props).map(([key, prop]) => [
      key,
      (prop?.type ?? prop)?.name === 'Boolean' ? false : prop?.value ?? null,
    ])
  );
  const owner = Object.assign(
    {
      data: { ...properties, ...options.data, ...data },
      properties,
      dataset: { name: 'a' },
      setData(patch) {
        this.data = { ...this.data, ...patch };
        writes.push(JSON.parse(JSON.stringify(patch)));
      },
      setView(patch) {
        this.setData(patch);
      },
    },
    options.methods
  );
  return { owner, writes };
}

test('matching parent fields require zero relation writes for each seeded component', () => {
  const radio = instance(component('radio'), {
    lynxParentProps: {
      value: 'a',
      direction: 'horizontal',
      parentDisabled: true,
      preventDefault: true,
    },
  });
  radio.owner.parent = {
    data: { value: 'a', direction: 'horizontal', disabled: true, preventDefault: true },
  };
  radio.owner.updateFromParent();

  const checkbox = instance(component('checkbox'), {
    lynxParentProps: { value: true, direction: 'vertical', parentDisabled: false },
  });
  const group = instance(component('checkbox-group'), { value: ['a'], direction: 'vertical' });
  checkbox.owner.parent = group.owner;
  group.owner.updateChild(checkbox.owner);

  const gridItem = instance(component('grid-item'), {
    lynxParentProps: {
      columnNum: 4,
      center: true,
      border: true,
      square: false,
      gutter: 0,
      clickable: false,
      direction: '',
      reverse: false,
      iconSize: '',
    },
  });
  gridItem.owner.parent = {
    data: {
      columnNum: 4,
      center: true,
      border: true,
      square: false,
      gutter: 0,
      clickable: false,
      direction: '',
      reverse: false,
      iconSize: '',
    },
    get children() {
      throw new Error('zero gutter does not require siblings');
    },
  };
  gridItem.owner.updateStyle();
  assert.deepEqual([radio.writes, checkbox.writes, gridItem.writes], [[], [], []]);
});

test('ten Radio selection changes write at most two children each', () => {
  const options = component('radio');
  const { owner: group } = instance(component('radio-group'), { value: 'n0', direction: '' });
  const radios = Array.from({ length: 100 }, (_, index) =>
    instance(options, {
      name: 'n' + index,
      lynxParentProps: { value: 'n0', direction: '', parentDisabled: false, preventDefault: false },
    })
  );
  group.children = radios.map(({ owner }) => owner);
  for (const { owner } of radios) owner.parent = group;
  const writes = () => radios.reduce((count, radio) => count + radio.writes.length, 0);

  group.updateChildren();
  assert.equal(writes(), 0);
  for (let index = 1; index <= 10; index++) {
    group.data.value = 'n' + index;
    const before = writes();
    group.updateChildren();
    assert.equal(writes() - before, 2, 'only the old and new selections may write');
  }
  assert.equal(writes(), 20);
  group.updateChildren();
  assert.equal(writes(), 20);
});

test('a matched GridItem with gutter writes only its relation index', () => {
  const { owner, writes } = instance(component('grid-item'), {
    lynxParentProps: {
      columnNum: 3,
      center: true,
      border: false,
      square: false,
      gutter: '8px',
      clickable: true,
      direction: 'horizontal',
      reverse: false,
      iconSize: '18px',
    },
  });
  owner.parent = {
    children: [{}, {}, {}, owner],
    data: {
      columnNum: 3,
      center: true,
      border: false,
      square: false,
      gutter: '8px',
      clickable: true,
      direction: 'horizontal',
      reverse: false,
      iconSize: '18px',
    },
  };
  owner.updateStyle();
  owner.updateStyle();
  assert.deepEqual(writes, [{ index: 3 }]);
});

test('moving a seeded Radio uses the real parent, then unlink restores the standalone value', () => {
  const options = component('radio');
  const { owner, writes } = instance(options, {
    name: 'new',
    value: 'standalone',
    lynxParentProps: {
      value: 'original',
      direction: '',
      parentDisabled: true,
      preventDefault: false,
    },
  });
  const hooks = options.relation.relations['../radio-group/index'];
  owner.parent = {
    data: { value: 'new', direction: 'horizontal', disabled: false, preventDefault: true },
  };
  hooks.linkChanged.call(owner);
  assert.equal(relation.parentFields(owner.data).checked, true);
  assert.equal(relation.parentFields(owner.data).parentDisabled, false);
  owner.parent = undefined;
  hooks.unlinked.call(owner);
  assert.equal(relation.parentFields(owner.data).value, 'standalone');
  assert.equal(relation.parentFields(owner.data).parentDisabled, false);
  assert.equal(writes.length, 2);
});

test('late and renamed Radios reconcile against the current group value', () => {
  const options = component('radio');
  const { owner, writes } = instance(options, {
    name: 'b',
    lynxParentProps: { value: 'a', direction: '', parentDisabled: false, preventDefault: false },
  });
  owner.parent = { data: { value: 'b', direction: '', disabled: false, preventDefault: false } };
  options.relation.relations['../radio-group/index'].linked.call(owner);
  assert.equal(writes[0].lynxRelationData.checked, true);
  owner.data.name = 'a';
  options.props.name.observer.call(owner, 'a', 'b');
  assert.equal(writes[1].lynxRelationData.checked, false);
});

test('bare Radios update every duplicate that changes and distinguish numeric zero, string zero and empty names', () => {
  const options = component('radio');
  const { owner: group } = instance(component('radio-group'), { value: 0, direction: '' });
  const radios = [0, 0, '0', ''].map(name => instance(options, { name }));
  group.children = radios.map(({ owner }) => owner);
  for (const { owner } of radios) owner.parent = group;

  group.updateChildren();
  const checks = () => radios.map(({ owner }) => owner.data.lynxRelationData.checked);
  assert.deepEqual(checks(), [true, true, false, false]);
  group.data.value = '0';
  group.updateChildren();
  assert.deepEqual(checks(), [false, false, true, false]);
  assert.deepEqual(radios.map(({ writes }) => writes.length), [2, 2, 2, 1]);
  group.data.value = '';
  group.updateChildren();
  assert.deepEqual(checks(), [false, false, false, true]);
  assert.deepEqual(radios.map(({ writes }) => writes.length), [2, 2, 3, 2]);
});

test('isolated children keep their public props and defaults without writing', () => {
  for (const [kind, expected] of [
    ['radio', { value: null, direction: '', parentDisabled: false }],
    ['checkbox', { value: false, direction: 'vertical', parentDisabled: false }],
    ['grid-item', { columnNum: undefined, gutter: undefined, border: undefined }],
  ]) {
    const options = component(kind);
    const { owner, writes } = instance(options);
    options.mounted.call(owner);
    const data = relation.parentFields(owner.data);
    for (const [key, value] of Object.entries(expected))
      assert.equal(data[key], value, kind + ':' + key);
    assert.deepEqual(writes, [], kind);
  }
});

test('a seeded preventDefault suppresses the model update while preserving event order', () => {
  const { owner } = instance(component('radio'), {
    name: 'b',
    lynxParentProps: { value: 'a', direction: '', parentDisabled: false, preventDefault: true },
  });
  const effects = [];
  owner.parent = {
    data: { value: 'a', direction: '', disabled: false, preventDefault: true },
    $emit: (event, value) => effects.push([event, value]),
    setData: patch => effects.push(['write', patch.value]),
  };

  owner.onChange();
  assert.deepEqual(effects, [
    ['input', 'b'],
    ['change', 'b'],
  ]);
  owner.parent.data.preventDefault = false;
  owner.updateFromParent();
  owner.onChange();
  assert.deepEqual(effects.slice(2), [
    ['input', 'b'],
    ['change', 'b'],
    ['write', 'b'],
  ]);
});
