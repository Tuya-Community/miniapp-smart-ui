import { batchRefresh } from '../refresh';
import { color, theme } from '../palette';
import { extend, refreshOn, Options } from '../extend';

export const themeMethod = 'refreshLynxLoading';

export function apply(options: Options) {
  options.data = {
    ...options.data,
    lynxLoadingSpokes: Array.from({ length: 8 }, (_, i) => i),
  };
  batchRefresh(options, themeMethod, owner => ({
    lynxLoadingColor: color(
      owner,
      owner.data.iconColor || owner.data.color || 'var(--loading-spinner-color, #1989FA)'
    ),
  }));
  extend(options, { observers: refreshOn(['color', 'iconColor'], themeMethod) });
  theme(options, themeMethod);
}
