import { Options } from '../extend';
import { applyInlineIconColors, decorativeIconColor, seedIconColors } from '../inline-icon';

export { themeMethod } from '../inline-icon';

export function apply(options: Options) {
  options.data.lynxInlineIconDefault = decorativeIconColor;
  applyInlineIconColors(
    options,
    ({ icon, isLink, lynxCellArrowColor, lynxProjectedIconColors }) =>
      lynxProjectedIconColors
        ? []
        : [...(icon ? [decorativeIconColor] : []), ...(isLink ? [lynxCellArrowColor] : [])],
    ['icon', 'isLink', 'lynxProjectedIconColors'],
    vars => seedIconColors([decorativeIconColor, options.data.lynxCellArrowColor], vars)
  );
}
