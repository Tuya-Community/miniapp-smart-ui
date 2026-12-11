import { resolveColor } from '../model';
import { batchRefresh } from '../refresh';
import { color, theme, themeVars } from '../palette';
import { extend, refreshOn, Options } from '../extend';
import { iconColorInput } from '../icon-visual';

export const themeMethod = 'refreshLynxIcon';

export function apply(options: Options) {
  // The template can resolve the host palette immediately. A provider may link later.
  const initialTheme = themeVars(null);
  options.data = { ...options.data, lynxIconTheme: initialTheme, lynxIconTint: null };
  batchRefresh(options, themeMethod, owner => {
    const { color: explicit, customStyle, lynxIconTint } = owner.data;
    const input = iconColorInput(explicit, customStyle);
    if (input.indexOf('var(') !== 0) return;
    const tint = color(owner, input);
    const shown =
      lynxIconTint?.input === input ? lynxIconTint.value : resolveColor(input, initialTheme);
    if (shown !== tint) return { lynxIconTint: { input, value: tint } };
  });
  extend(options, { observers: refreshOn(['color', 'customStyle'], themeMethod) });
  theme(options, themeMethod);
}
