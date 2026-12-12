const { inlineCheck } = require('../../build/lynx-inline-icon.cjs');
const { initialParentFields } = require('../../build/lynx-relation-template.cjs');

function patch({ change }) {
  change('radio/index.ts', source =>
    source
      .replace(/^import Check from [^\n]+\n/m, '')
      .replace(/^    icon: Check,\n/m, '')
      .replace(
        /^/,
        "import { parentFields, syncParentProps } from '../lynx-runtime/relation-props';\n"
      )
      .replace(
        '      if (!this.parent) {\n        return;\n      }',
        `      const parent = this.parent;
      if (!parent) {
        syncParentProps(this, null);
        return;
      }`
      )
      .replace('} = this.parent.data;', '} = parent.data;')
      .replace(
        '      this.setData({\n        value,\n        direction,',
        `      if (this.data.lynxParentProps) {
        syncParentProps(this, { value, direction, parentDisabled, preventDefault });
        return;
      }
      this.setView({
        value,
        direction,`
      )
      .replace(
        '      if (canIUseModel() && !this.properties.preventDefault) {',
        `      const { preventDefault } = this.data.lynxParentProps ? parentFields(this.data) : this.properties;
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
    initialParentFields(source, ['value', 'parentDisabled', 'direction'])
  );
  inlineCheck(change, 'radio');
}

module.exports = { patch, staticIcons: ['check'], fields: ['lynxParentProps', 'lynxRelationData'] };
