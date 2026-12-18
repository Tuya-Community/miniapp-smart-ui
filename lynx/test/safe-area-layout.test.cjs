const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const postcss = require('postcss');

const DIST = path.join(__dirname, '../dist');
const HOST_INSET = /(?:env|constant)\(\s*safe-area-inset-|--(?:safe-area-inset-|app-device-(?:status|navbar)-height\b)/;
const VARIABLE = /var\(\s*(--[\w-]+)/g;

function affectedElements(css) {
  const sizes = new Set();
  const paddings = [];
  const insetVariables = new Set();
  const aliases = [];
  css.walkRules(rule => {
    rule.walkDecls(declaration => {
      const { prop, value } = declaration;
      const references = Array.from(value.matchAll(VARIABLE), match => match[1]);
      if (prop.startsWith('--')) {
        if (HOST_INSET.test(value)) insetVariables.add(prop);
        if (references.length) aliases.push([prop, references]);
        return;
      }
      if (!/^(?:min-)?height$|^padding(?:-|$)/.test(prop)) return;
      for (const selector of rule.selectors) {
        // The generated components use BEM modifiers on the subject of the selector.
        const subject = selector.trim().split(/[\s>+~]+/).at(-1);
        const classes = Array.from(subject.matchAll(/\.([\w-]+)/g), match => match[1]);
        const elements = classes.map(name => name.split('--')[0]);
        if (/^(min-)?height$/.test(prop)) elements.forEach(element => sizes.add(element));
        else if (classes.some(name => name.includes('--'))) paddings.push({ elements, value, references });
      }
    });
  });

  let count;
  do {
    count = insetVariables.size;
    for (const [name, references] of aliases) {
      if (references.some(reference => insetVariables.has(reference))) insetVariables.add(name);
    }
  } while (count !== insetVariables.size);

  return new Set(paddings
    .filter(({ value, references }) => HOST_INSET.test(value) ||
      references.some(reference => insetVariables.has(reference)))
    .flatMap(({ elements }) => elements.filter(element => sizes.has(element))));
}

test('the safe-area box-model audit joins BEM modifiers and resolves inset aliases', () => {
  const css = postcss.parse(`
    .card--outer { min-height: 45px }
    .card--safe { --card-inset: var(--app-device-status-height); }
    .card--safe { --padding: var(--card-inset); padding-top: var(--padding); }
    .card__body { height: 45px }
    .card .card__footer--safe { padding-bottom: env(safe-area-inset-bottom); }
    .item { height: 12px; padding: 2px; }
    .sheet { min-height: auto; padding-bottom: env(safe-area-inset-bottom); }
  `);
  assert.deepEqual([...affectedElements(css)], ['card']);
});

test('every Lynx element with explicit height and safe-area padding has a box-model compensation', () => {
  const affected = [];
  for (const dir of fs.readdirSync(DIST, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const file = path.join(DIST, dir.name, 'index.css');
    if (!fs.existsSync(file)) continue;
    for (const element of affectedElements(postcss.parse(fs.readFileSync(file, 'utf8')))) {
      affected.push(`${dir.name}/${element}`);
    }
  }
  assert.deepEqual(affected.sort(), [
    'goods-action/smart-goods-action',
    'nav-bar/smart-nav-bar',
    'nav-bar/smart-nav-bar__placeholder',
    'tabbar/smart-tabbar',
  ]);
});
