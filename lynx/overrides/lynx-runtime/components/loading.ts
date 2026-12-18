import { batchRefresh } from '../refresh';
import { escapeXml } from '../icon-visual';
import { color, theme } from '../palette';
import { extend, refreshOn, Options } from '../extend';

export const themeMethod = 'refreshLynxLoading';

export function apply(options: Options) {
  batchRefresh(options, themeMethod, owner => ({
    lynxLoadingColor: escapeXml(color(
      owner,
      owner.data.iconColor || owner.data.color || 'var(--loading-spinner-color, #1989FA)'
    )),
  }));
  extend(options, { observers: refreshOn(['color', 'iconColor'], themeMethod) });
  theme(options, themeMethod);
}
