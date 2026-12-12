import { extend, Options, refreshOn } from './extend';
import { iconColorInput, resolveColor } from './icon-visual';
import { color, theme, themeVars } from './palette';
import { batchRefresh } from './refresh';

export const themeMethod = 'refreshLynxGridIcon';

export function applyGridIcon(options: Options) {
  const initialTheme = themeVars(null);
  Object.assign(options.data, {
    lynxInlineIconTheme: initialTheme,
    lynxInlineIconTint: null,
  });
  batchRefresh(options, themeMethod, owner => {
    const {
      icon,
      iconColor,
      iconPrefix,
      dot,
      badge,
      info,
      useSlot,
      lynxInlineIconTint,
    } = owner.data;
    if (!icon || useSlot || iconPrefix !== 'smart-icon' || dot || (badge || info) != null) return;
    if (icon.includes('/')) {
      const header = icon.split(',', 1)[0];
      if (!header.startsWith('data:image/svg+xml') || header.includes(';base64')) return;
    }
    const input = iconColorInput(iconColor, '');
    if (!input.startsWith('var(')) return;
    const next = color(owner, input);
    const current =
      lynxInlineIconTint?.input === input
        ? lynxInlineIconTint.value
        : resolveColor(input, initialTheme);
    if (next !== current) return { lynxInlineIconTint: { input, value: next } };
  });
  extend(options, {
    observers: refreshOn(
      ['icon', 'iconColor', 'iconPrefix', 'dot', 'badge', 'info', 'useSlot'],
      themeMethod
    ),
  });
  theme(options, themeMethod);
}
