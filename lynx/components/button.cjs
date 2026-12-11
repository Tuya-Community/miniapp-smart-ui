module.exports = function ({ change }) {
  change('button/index.less', source => source + '\n' + `.smart-button { flex-direction:row; align-self:flex-start; }
.smart-button--large, .smart-button--block { align-self:stretch; }` + '\n');
};
