const path = require('path');
const fs = require('fs');
const os = require('os');
const repo = path.resolve(__dirname, '../..');
const simulate = require(path.join(repo, 'node_modules/miniprogram-simulate'));

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-ui-shared-compat-'));
fs.symlinkSync(path.join(repo, 'node_modules'), path.join(scratch, 'node_modules'), 'junction');
afterAll(() => fs.rmSync(scratch, { recursive: true, force: true }));

function load(renderer) {
  const root = path.join(scratch, renderer);
  fs.cpSync(path.join(repo, 'lib'), root, { recursive: true });
  const dir = path.join(root, '__compat_test');
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify({
    component: true,
    usingComponents: Object.fromEntries(['tabs', 'tab', 'dropdown-menu', 'dropdown-item']
      .map(name => ['smart-' + name, '/' + name + '/index'])),
  }));
  fs.writeFileSync(path.join(dir, 'index.js'), 'Component({properties:{kind:String,ellipsis:Boolean,options:Array,active:String,subtitle:String,sibling:String}});');
  fs.writeFileSync(path.join(dir, 'index.wxml'), `
    <smart-tabs wx:if="{{kind === 'tabs'}}" id="tabs" ellipsis="{{ellipsis}}" active="{{active}}">
      <smart-tab title="A" name="A" subtitle="{{subtitle}}"/><smart-tab title="B" name="B" subtitle="Second"/>
    </smart-tabs>
    <smart-dropdown-menu wx:else id="menu">
      <smart-dropdown-item wx:if="{{sibling}}" title="{{sibling}}"/><smart-dropdown-item id="row" options="{{options}}" value="{{1}}"/>
    </smart-dropdown-menu>`);
  const svg = simulate.load({ properties: { source: String }, template: '<view/>' });
  const input = simulate.load({ properties: { value: null }, template: '<view/>' });
  return simulate.load(path.join(dir, 'index'), 'compat-' + renderer.toLowerCase(), {
    rootPath: root, usingComponents: { 'svg-render': svg, input },
  });
}

describe.each(['WebView'])('%s shared baseline behavior', renderer => {
  let fixture;
  let parent;
  beforeAll(() => { fixture = load(renderer); });
  afterEach(() => parent?.detach());

  function mount(props) {
    parent = simulate.render(fixture, props);
    parent.attach(document.createElement('host'));
  }

  test('standalone ellipsis changes leave the shared scrollable flag stale', async () => {
    mount({ kind: 'tabs', ellipsis: true, active: 'A' });
    await simulate.sleep(20);
    const tabs = parent.querySelector('#tabs');
    expect(tabs.data.tabs).toHaveLength(2);
    expect(tabs.data.scrollable).toBe(false);
    parent.setData({ ellipsis: false });
    await simulate.sleep(25);
    expect(tabs.data.ellipsis).toBe(false);
    expect(tabs.data.scrollable).toBe(false);
  });

  test('adding a subtitle to the selected tab preserves the shared flag until selection changes', async () => {
    mount({ kind: 'tabs', ellipsis: true, active: 'A' });
    await simulate.sleep(20);
    const tabs = parent.querySelector('#tabs');
    expect(tabs.data.hasSubTitle).toBe(false);
    parent.setData({ subtitle: 'First' });
    await simulate.sleep(20);
    expect(tabs.data.hasSubTitle).toBe(false);
    parent.setData({ active: 'B' });
    await simulate.sleep(20);
    expect(tabs.data.hasSubTitle).toBe(true);
  });

  test('sparse options retain the shared empty row and its tap receives null', async () => {
    mount({ kind: 'menu', options: [{ value: 0, text: 'zero' }, , null, { value: 1, text: 'one' }] });
    const menu = parent.querySelector('#menu');
    const item = parent.querySelector('#row');
    menu.instance.getChildWrapperStyle = async () => 'top:10px';
    item.instance.toggle(true);
    await simulate.sleep(20);
    const rows = item.querySelectorAll('.smart-dropdown-item__option');
    expect(rows).toHaveLength(4);
    const logged = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      rows[2].dispatchEvent('tap');
      await simulate.sleep(5);
      expect(logged.mock.calls).toEqual([[expect.stringContaining("Cannot read properties of null (reading 'value')")]]);
    } finally {
      logged.mockRestore();
    }
  });
});
