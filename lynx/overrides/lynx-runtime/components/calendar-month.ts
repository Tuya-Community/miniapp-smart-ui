import { calendarParts } from '../model';
import { extend, refreshOn, Options } from '../extend';

export function apply(options: Options) {
  extend(options, {
    methods: {
      add: {
        refreshLynxCalendarMonth() {
          this.setData({ lynxMonthDate: calendarParts(this.data.date) });
        },
      },
    },
  });
  extend(options, { observers: refreshOn(['date'], 'refreshLynxCalendarMonth') });
  extend(options, {
    lifetimes: {
      created() {
        this.refreshLynxCalendarMonth();
      },
    },
  });
}
