import { extend, Options, refreshOn } from '../extend';
import { color, theme } from '../palette';
import { batchRefresh } from '../refresh';

export const themeMethod = 'refreshLynxSearchIcon';

export function apply(options: Options) {
  batchRefresh(options, themeMethod, owner =>
    owner.data.leftIcon && !owner.data.useLeftIconSlot
      ? { lynxSearchIconColor: color(owner, owner.data.lynxSearchIconExpression) }
      : {}
  );
  extend(options, { observers: refreshOn(['leftIcon', 'useLeftIconSlot'], themeMethod) });
  theme(options, themeMethod);
}
