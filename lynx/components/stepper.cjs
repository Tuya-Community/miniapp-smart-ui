const {
  inlineDecorativeIcons,
  inlineStyles,
  removeRegistration,
} = require('../../build/lynx-inline-icon.cjs');
const { withStaticIcons } = require('../../build/lynx-static-icons.cjs');

async function patch({ change, declared }) {
  const file = 'stepper/index.less';
  const colors = {
    normal: await declared(file, '.smart-stepper__minus,\n.smart-stepper__plus', 'color'),
    disabled: await declared(
      file,
      '.smart-stepper__minus--disabled,\n.smart-stepper__plus--disabled',
      'color'
    ),
    roundMinus: await declared(file, '.smart-stepper--round .smart-stepper__minus', 'color'),
    roundPlus: await declared(file, '.smart-stepper--round .smart-stepper__plus', 'color'),
  };
  change('stepper/index.ts', source =>
    "import { getSystemInfoSync } from '../common/version';\n" + source
      .replace(/^import (Minus|Plus) from [^\n]+\n/gm, '', 2)
      .replace(/^    (Minus|Plus),\n/gm, '', 2)
      .replace('  data: {', `  data: {\n    lynxStepperIconColors: ${JSON.stringify(colors)},\n    lynxStepperIOS: getSystemInfoSync().platform === 'ios',`)
  );
  change(
    'stepper/index.less',
    source =>
      source +
      '\n' +
      `.smart-stepper { flex-direction:row; align-self:flex-start; }
.smart-stepper__minus > .smart-stepper__minus-icon,
.smart-stepper__plus > .smart-stepper__plus-icon { display:flex; align-items:center; justify-content:center; }
.smart-stepper__minus > * + .smart-stepper__minus-icon,
.smart-stepper__plus > * + .smart-stepper__plus-icon { display:none; }` +
      '\n'
  );
  inlineStyles(change, 'stepper');
  change('stepper/index.less', source =>
    source.replace('border-width: 1px 0;', 'border-width: 0;') +
    `
.smart-stepper__readonly { align-items:center; justify-content:center; }
.smart-stepper__readonly > .smart-lynx-text {
  color:var(--stepper-input-disabled-text-color, @stepper-input-disabled-text-color);
}
.smart-stepper__readonly-text--ios { opacity:0.4; }
`
  );
  change(
    'stepper/index.wxml',
    source =>
      '<wxs src="./icon.wxs" module="nativeIcon" />\n' +
      source.replace(
        /<smart-icon name="{{ (Minus|Plus) }}"/g,
        (tag, icon) => {
          const slot = icon.toLowerCase();
          const disabled =
            icon === 'Minus'
              ? 'computed.checkMin({ min, currentValue, disabled, disableMinus })'
              : 'computed.checkMax({ max, currentValue, disabled, disablePlus })';
          return (
            tag +
            ` color="{{ nativeIcon.color(lynxStepperIconColors, theme, ${disabled}, ${
              icon === 'Plus'
            }) }}" wx:if="{{ !lynxSlotNames || !smartLynxStyle.slot(lynxSlotNames, '${slot}', false) }}" size="var(--stepper-button-icon-font-size, 27px)"`
          );
        },
        2
      )
  );
  change('stepper/index.wxml', source =>
    source
      .replace(
        '<input',
        `<view wx:if="{{ (disabled || disableInput) && !focus }}"
          class="smart-manrope input-class smart-stepper__input smart-stepper__input--disabled smart-stepper__readonly"
          style="{{ computed.inputStyle({ buttonSize, inputWidth }) }}">
          <text text-maxline="1" class="{{ lynxStepperIOS ? 'smart-stepper__readonly-text--ios' : '' }}">{{ currentValue }}</text>
        </view>
        <input wx:else`
      )
      .replace('value="{{ currentValue }}"', 'value="{{ focus ? lynxEditingValue : currentValue }}"')
  );
  change('stepper/index.wxml', source =>
    withStaticIcons(source.replace(/name="{{ (Minus|Plus) }}"/g, (_, icon) =>
      `name="{{ staticIcons.${icon.toLowerCase()} }}"`, 2))
  );
  inlineDecorativeIcons(change, 'stepper/index.wxml', {
    '{{ staticIcons.minus }}': { attrs: ['size', 'color'] },
    '{{ staticIcons.plus }}': { attrs: ['size', 'color'] },
  });
  removeRegistration(change, 'stepper');
}

module.exports = {
  patch,
  staticIcons: ['minus', 'plus'],
  fields: ['lynxInlineIconTheme', 'lynxInlineIconColors', 'lynxEditingValue', 'lynxStepperIOS'],
};
