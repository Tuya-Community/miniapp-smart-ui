module.exports = function ({ change }) {
  change('stepper/index.less', source => source + '\n' + `.smart-stepper { flex-direction:row; align-self:flex-start; }
.smart-stepper__minus > .smart-stepper__minus-icon,
.smart-stepper__plus > .smart-stepper__plus-icon { display:flex; }
.smart-stepper__minus > * + .smart-stepper__minus-icon,
.smart-stepper__plus > * + .smart-stepper__plus-icon { display:none; }` + '\n');
  change('stepper/index.less', source => source.replace('border-width: 1px 0;', 'border-width: 0;'));
  change('stepper/index.wxml', source =>
    '<wxs src="./icon.wxs" module="nativeIcon" />\n' + source.replace(/<smart-icon name="{{ (Minus|Plus) }}"/g, (tag, icon) => {
      const slot = icon.toLowerCase();
      const disabled = icon === 'Minus'
        ? 'computed.checkMin({ min, currentValue, disabled, disableMinus })'
        : 'computed.checkMax({ max, currentValue, disabled, disablePlus })';
      return tag + ` color="{{ nativeIcon.color(theme, ${disabled}, ${icon === 'Plus'}) }}" wx:if="{{ !lynxSlotNames || !smartLynxStyle.slot(lynxSlotNames, '${slot}', false) }}" size="var(--stepper-button-icon-font-size, 27px)"`;
    }, 2)
  );
  change('stepper/index.wxml', s =>
    s.replace('value="{{ currentValue }}"', 'value="{{ focus ? lynxEditingValue : currentValue }}"')
  );
};
