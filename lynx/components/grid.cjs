module.exports = function ({ change }) {
  change('grid/index.less', source => source + '\n' + '.smart-grid { display:flex; flex-direction:row; flex-wrap:wrap; }' + '\n');
};
