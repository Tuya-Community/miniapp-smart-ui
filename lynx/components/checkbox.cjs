const { inlineCheck } = require('../../build/lynx-inline-icon.cjs');
const { initialParentFields } = require('../../build/lynx-relation-template.cjs');

function patch({ change }) {
  change('checkbox/index.ts', source =>
    source
      .replace(/^import CheckIcon from [^\n]+\n/m, '')
      .replace(/^    icon: CheckIcon,\n/m, '')
      .replace(/^/, "import { parentFields } from '../lynx-runtime/relation-props';\n")
      .replace(
        'const { parentDisabled, disabled, value } = this.data;',
        `const { disabled } = this.data;
      const { parentDisabled, value } = parentFields(this.data);`
      )
      .replace(
        'const { labelDisabled, parentDisabled, disabled, value } = this.data;',
        `const { labelDisabled, disabled } = this.data;
      const { parentDisabled, value } = parentFields(this.data);`
      )
  );
  change('checkbox/index.wxml', source =>
    initialParentFields(source, ['value', 'parentDisabled', 'direction'])
  );
  change('checkbox-group/index.ts', source =>
    source
      .replace(/^/, "import { syncParentProps } from '../lynx-runtime/relation-props';\n")
      .replace(
        `      child.setData({
        value: value.indexOf(child.dataset.name) !== -1,
        parentDisabled: disabled,
        direction,
      });`,
        `      const fields = {
        value: value.indexOf(child.dataset.name) !== -1,
        parentDisabled: disabled,
        direction,
      };
      if (child.data.lynxParentProps) {
        if ((child as any).parent === this) syncParentProps(child, fields);
      } else {
        child.setData(fields);
      }`
      )
  );
  inlineCheck(change, 'checkbox');
}

module.exports = { patch, staticIcons: ['check'], fields: ['lynxParentProps', 'lynxRelationData'] };
