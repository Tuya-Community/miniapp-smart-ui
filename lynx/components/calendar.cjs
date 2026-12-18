module.exports = async function ({ change, declared }) {
  const color = await declared('calendar/index.less', '.smart-calendar', '--calendar-header-icon_color');
  change('calendar/index.ts', source =>
    source.replace('  data: {', `  data: {\n    lynxCalendarHeaderIconExpression: ${JSON.stringify(color)},`)
  );
  // Date objects stay in the logic layer; WXS consumes serializable parts only.
  change('calendar/calendar.wxml', s =>
    s
      .replace(
        'iconColor="{{headerIconColor}}"',
        `iconColor="{{ headerIconColor === 'var(--calendar-header-icon_color)' ? lynxCalendarHeaderIconColor : headerIconColor }}"`
      )
      .replace('formatYearTitle(originCurrentDateMonthly,', 'formatYearTitle(lynxCalendarDate,')
      .replace('formatMonthTitle(months[visibleIndex],', 'formatMonthTitle(lynxCalendarDate,')
      .replace(
        /<block wx:for="{{ months }}" wx:key="index">([\s\S]*?)<\/block>/,
        (_, month) =>
          '<block wx:for="{{ computed.getVisibleMonths(months, visibleIndex) }}" wx:key="*this">' +
          s.fragment(month)
            .replace('wx:if="{{ computed.getVisible(visibleIndex, index) }}"', '')
            .replace(/{{\s*index\s*}}/g, '{{ visibleIndex }}', 2)
            .replace('index !== 0', 'visibleIndex !== 0') +
          '</block>'
      )
  );
  // Keep the four-column layout inside the list's native flex container.
  for (const list of ['calendar-month-list', 'calendar-year-list']) {
    change(list + '/index.wxml', s =>
      s
        .replace('<smart-row>', '<view class="calendar-choice-row">')
        .replace('</smart-row>', '</view>')
        .replace('<smart-col ', '<view ')
        .replace('span="6" custom-class="col_item"', 'class="col_item"')
        .replace('</smart-col>', '</view>')
    );
    change(list + '/index.less', s => s + `
.calendar-choice-row { display:flex; flex-direction:row; flex-wrap:wrap; width:100%; }
.col_item { flex-direction:row; flex-shrink:0; width:25%; }
.item { flex-shrink:0; }
`);
    change(list + '/index.json', s => {
      const config = JSON.parse(s);
      for (const tag of ['smart-row', 'smart-col']) {
        s.assertMatches(`usingComponents.${tag}`, Number(Object.hasOwn(config.usingComponents || {}, tag)), 1);
        delete config.usingComponents[tag];
      }
      return JSON.stringify(config);
    });
  }
};
