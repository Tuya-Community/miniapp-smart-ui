import { calendarParts } from '../model';
import { extend, refreshOn, Options } from '../extend';
import { setChangedData } from '../refresh';

export function apply(options: Options) {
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
