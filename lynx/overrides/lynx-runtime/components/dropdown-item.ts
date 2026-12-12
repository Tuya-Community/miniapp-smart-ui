import { Options } from '../extend';
import { applyInlineIconColors, decorativeIconColor } from '../inline-icon';

export { themeMethod } from '../inline-icon';

export function apply(options: Options) {
  applyInlineIconColors(
    options,
    ({ options }) => (options?.some(option => option.icon) ? [decorativeIconColor] : []),
    ['options'],
    () => undefined
  );
}
