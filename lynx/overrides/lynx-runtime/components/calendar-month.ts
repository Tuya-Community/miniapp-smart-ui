import { calendarParts } from '../model';
import { extend, refreshOn, Options } from '../extend';
import { setChangedData } from '../refresh';

export function apply(options: Options) {
  extend(options, {
    methods: {
      add: {
        refreshLynxCalendarMonth() {
          const { date, lynxMonthDate } = this.data;
          setChangedData(this, { lynxMonthDate: calendarParts(date, lynxMonthDate) });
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
