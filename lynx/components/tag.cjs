module.exports = function ({ change }) {
  change('tag/index.less', source => source.replace('1px solid currentColor', '1px solid var(--smart-lynx-color, @tag-text-color)') + '\n' + '.smart-tag { flex-direction:row; align-self:flex-start; }' + '\n');
};
