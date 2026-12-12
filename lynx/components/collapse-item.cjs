const { seedCellArrowColor } = require('../../build/lynx-inline-icon.cjs');

async function patch({ change, declared }) {
  await seedCellArrowColor({ change, declared }, 'collapse-item');
  change('collapse-item/index.wxml', s =>
    s.replace(
      'right-icon-class="smart-cell__right-icon"',
      `right-icon-class="smart-cell__right-icon"\n    arrow-direction="{{ expanded ? 'up' : 'down' }}"\n    lynx-projected-icon-colors="{{ lynxInlineIconColors }}"`
    )
  );
  change('collapse-item/index.less', s => s.replace(/^ +transform: rotate\(-?90deg\);\n/gm, '', 2));
}

module.exports = { patch, fields: ['lynxInlineIconColors'] };
