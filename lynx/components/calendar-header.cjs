module.exports = function ({ change }) {
  change('calendar-header/index.less', source => source + '\n' + '.smart-calendar__header-title { align-items:center; justify-content:center; }' + '\n');
};
