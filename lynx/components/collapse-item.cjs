module.exports = async function ({ change, declared }) {
  const disabledArrowColor = await declared(
    'collapse-item/index.less',
    '.smart-collapse-item__title--disabled .smart-cell,\n.smart-collapse-item__title--disabled .smart-cell__right-icon',
    'color'
  );
  change('collapse-item/index.wxml', s =>
    s.replace(
      'right-icon-class="smart-cell__right-icon"',
      `right-icon-class="smart-cell__right-icon"\n    arrow-direction="{{ expanded ? 'up' : 'down' }}"\n    lynx-right-icon-color="{{ disabled ? '${disabledArrowColor}' : '' }}"`
    )
  );
  change('collapse-item/index.less', s => s.replace(/^ +transform: rotate\(-?90deg\);\n/gm, '', 2));
};
