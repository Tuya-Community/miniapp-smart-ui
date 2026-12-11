module.exports = function ({ change }) {
  change('calendar-month/index.wxml', s =>
    s
      .replace('getMonthStyle(visible, date,', 'getMonthStyle(visible, lynxMonthDate,')
      .replace(
        'getDayStyle(item.type, index, date,',
        'getDayStyle(item.type, index, lynxMonthDate,'
      )
  );
};
