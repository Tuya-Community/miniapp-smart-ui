module.exports = function ({ change }) {
  change('rate/index.less', source => source + `
.smart-rate__icon--half {
  flex-direction:column;
  align-items:flex-start;
}
`);
};
