const assert = require('node:assert/strict');
const test = require('node:test');
const {
  componentDefinition, commonFields, adapterFields, verifyTemplateContract,
} = require('../../build/lynx-template-contract.cjs');

const shared = commonFields('options.properties = { ...options.properties, lynxIndex: Number } as any');
const adapters = new Map([['image', adapterFields(`
  function decorate(options) {
    options.data = { ...options.data, lynxTint: null };
    options.methods.onLynxStart = function () { this.setData({ lynxDragging: true }); };
    options.methods.onLynxRefresh = function () { setChangedData(this, { lynxRevision: 1 }); };
  }
`)]]);

test('templates may use shared props, staged register options and fields from their adapter', () => {
  const definition = componentDefinition(`
    SmartComponent({
      props: { lynxColor: String },
      data: { lynxReady: false },
      methods: { onLynxEnd() {} }
    }, 'image');
  `);
  assert.doesNotThrow(() => verifyTemplateContract(
    'image/index.wxml',
    `<view wx:if="{{lynxReady && lynxIndex >= 0}}" bind:touchstart="onLynxStart" bind:touchend="onLynxEnd">
      {{lynxTint || lynxColor || lynxDragging || lynxRevision}}
    </view>`,
    definition, shared, adapters
  ));
});

test('another component adapter and a string mention cannot satisfy a template binding', () => {
  const definition = componentDefinition(`
    SmartComponent({ data: { diagnostic: 'lynxUnknown' } }, 'field');
  `);
  assert.throws(() => verifyTemplateContract(
    'field/index.wxml', '<view class="{{lynxTint || lynxUnknown}}" bind:tap="onLynxStart" />',
    definition, shared, adapters
  ), /field\/index\.wxml: Lynx template references undeclared component fields: lynxTint, lynxUnknown, onLynxStart/);
  assert.doesNotThrow(() => verifyTemplateContract(
    'field/index.wxml', `<view class="{{'lynxUnknown'}}"/><!-- {{lynxUnknown}} -->`,
    definition, shared, adapters
  ));
});
