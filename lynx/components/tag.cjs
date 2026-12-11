module.exports = function ({ change }) {
  change('tag/index.less', source => source + '\n' + '.smart-tag { flex-direction:row; align-self:flex-start; }' + '\n');
};
