import { calendarParts } from '../model';
import { extend, refreshOn, Options } from '../extend';

export function apply(options: Options) {
  extend(options, {
    methods: {
      add: {
        refreshLynxCalendar() {
          const { type, originCurrentDateMonthly, months, visibleIndex } = this.data;
          this.setData({
            lynxCalendarDate: calendarParts(
              type === 'month' ? originCurrentDateMonthly : months?.[visibleIndex]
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
