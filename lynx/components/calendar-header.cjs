module.exports = function ({ change }) {
  change('calendar-header/index.wxml', source =>
    source.replace(/color="{{iconColor}}"/g, 'color="{{iconColor}}" size="16px"', 2)
  );
  change('calendar-header/index.less', source => source + '\n' + '.smart-calendar__header-title { align-items:center; justify-content:center; }' + '\n');
};
