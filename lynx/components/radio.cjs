const { inlineCheck } = require('../../build/lynx-inline-icon.cjs');
const { initialParentFields } = require('../../build/lynx-relation-template.cjs');

function patch({ change }) {
  const checked = '(lynxRelationData ? lynxRelationData.checked : ' +
    '((lynxRelationData !== false && lynxParentProps) ? lynxParentProps.value : value) === name)';
  change('radio/index.ts', source =>
    source
      .replace(/^import Check from [^\n]+\n/m, '')
      .replace(/^    icon: Check,\n/m, '')
      .replace(
        /^/,
        "import { parentFields } from '../lynx-runtime/relation-props';\n"
      )
      .replace(
        '      if (canIUseModel() && !this.properties.preventDefault) {',
        `      const { preventDefault } = instance === this ? this.properties : instance.data;
      if (canIUseModel() && !preventDefault) {`
      )
      .replace('!this.data.parentDisabled', '!parentFields(this.data).parentDisabled')
      .replace(
        'const { disabled, parentDisabled, labelDisabled, name } = this.data;',
        `const { disabled, labelDisabled, name } = this.data;
      const { parentDisabled } = parentFields(this.data);`
      )
  );
  change('radio/index.wxml', source =>
    initialParentFields(
      source.replace(/value === name/g, checked, 3)
        .replace('parentDisabled, value, name', 'parentDisabled, checked: ' + checked),
      ['parentDisabled', 'direction'],
      true
    )
  );
  change('radio/index.wxs', source => source.replace('data.value === data.name', 'data.checked'));
  change('radio-group/index.ts', source =>
    source.replace('    direction: String,', "    direction: { type: String, observer: 'updateChildren' },")
  );
  inlineCheck(change, 'radio');
  change('radio/index.wxml', source => {
    const overlap = initialParentFields(
      source.fragment(`{{ (disabled || parentDisabled) && ${checked} }}`), ['parentDisabled'], true
    ).text;
    return source.replace('<view wx:else="" class="smart-lynx-inline-icon-host ',
      `<view wx:else="" overlap-ios="${overlap}" class="smart-lynx-inline-icon-host `);
  });
}

module.exports = { patch, staticIcons: ['check'], fields: ['lynxParentProps', 'lynxRelationData'] };
