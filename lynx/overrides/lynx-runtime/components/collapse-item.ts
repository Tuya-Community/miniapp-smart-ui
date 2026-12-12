import { Options } from '../extend';
import { applyInlineIconColors, decorativeIconColor } from '../inline-icon';

export { themeMethod } from '../inline-icon';

export function apply(options: Options) {
  applyInlineIconColors(
    options,
    ({ icon, isLink, lynxCellArrowColor }) => [
      ...(icon ? [decorativeIconColor] : []),
      ...(isLink ? [lynxCellArrowColor] : []),
    ],
    ['icon', 'isLink'],
    () => undefined
  );
}
