import { calendarParts } from '../model';
import { extend, refreshOn, Options } from '../extend';
import { color, theme } from '../palette';
import { batchRefresh, setChangedData } from '../refresh';

export const themeMethod = 'refreshLynxCalendarHeaderIcon';

export function apply(options: Options) {
  const expression = options.data.lynxCalendarHeaderIconExpression;
  if (expression) {
    options.data.lynxCalendarHeaderIconColor = color(null, expression);
    batchRefresh(options, themeMethod, owner =>
      owner.data.headerIconColor === 'var(--calendar-header-icon_color)'
        ? { lynxCalendarHeaderIconColor: color(owner, expression) }
        : {}
    );
    extend(options, { observers: refreshOn(['headerIconColor'], themeMethod) });
    theme(options, themeMethod);
  }
  extend(options, {
    methods: {
      add: {
        refreshLynxCalendar() {
          const { type, originCurrentDateMonthly, months, visibleIndex, lynxCalendarDate } = this.data;
          setChangedData(this, {
            lynxCalendarDate: calendarParts(
              type === 'month' ? originCurrentDateMonthly : months?.[visibleIndex],
              lynxCalendarDate
            ),
          });
        },
      },
    },
  });
  extend(options, {
    watch: refreshOn(
      ['type', 'months', 'visibleIndex', 'originCurrentDateMonthly'],
      'refreshLynxCalendar'
    ),
  });
  extend(options, {
    lifetimes: {
      created() {
        this.refreshLynxCalendar();
      },
    },
  });
}
