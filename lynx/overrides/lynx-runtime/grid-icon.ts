import { extend, Options, refreshOn } from './extend';
import { iconColorInput, resolveColor } from './icon-visual';
import { color, theme, themeVars } from './palette';
import { batchRefresh } from './refresh';

export const themeMethod = 'refreshLynxGridIcon';

export function applyGridIcon(options: Options) {
  const initialTheme = themeVars(null);
  const waitingForTrack = new WeakSet<object>();
  Object.assign(options.data, {
    lynxInlineIconTheme: initialTheme,
    lynxInlineIconTint: null,
    lynxInlineIconScope: '',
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
      lynxInlineIconScope,
      lynxInlineIconTint,
    } = owner.data;
    if (!icon || useSlot || iconPrefix !== 'smart-icon' || dot || (badge || info) != null) return;
    if (icon.includes('/')) {
      const header = icon.split(',', 1)[0];
      if (!header.startsWith('data:image/svg+xml') || header.includes(';base64')) return;
    }
    const input = iconColorInput(iconColor, '');
    if (!input.startsWith('var(')) return;
    const next = color(null, input);
    // The nested Icon can see a different provider when GridItem is projected.
    const scope = color(owner, input) === next ? '' : input;
    // A branch swap in a newly projected item can interrupt its Grid's first measurement.
    if (scope && owner.parent && !owner.data.lynxTrackWidth) {
      waitingForTrack.add(owner);
      return;
    }
    waitingForTrack.delete(owner);
    const patch: Record<string, unknown> = {};
    if (scope !== lynxInlineIconScope) patch.lynxInlineIconScope = scope;
    const current =
      lynxInlineIconTint?.input === input
        ? lynxInlineIconTint.value
        : resolveColor(input, initialTheme);
    if (!scope && next !== current) patch.lynxInlineIconTint = { input, value: next };
    return patch;
  });
  extend(options, {
    watch: {
      lynxTrackWidth() {
        if (waitingForTrack.has(this)) this[themeMethod]();
      },
    },
    observers: refreshOn(
      ['icon', 'iconColor', 'iconPrefix', 'dot', 'badge', 'info', 'useSlot'],
      themeMethod
    ),
  });
  theme(options, themeMethod);
}
