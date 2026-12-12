import { Options } from './extend';
import { applyIconTint } from './icon-tint';
import { iconColorInput } from './icon-visual';

export const themeMethod = 'refreshLynxGridIcon';

export function applyGridIcon(options: Options) {
  applyIconTint(options, {
    method: themeMethod,
    themeField: 'lynxInlineIconTheme',
    tintField: 'lynxInlineIconTint',
    props: ['icon', 'iconColor', 'iconPrefix', 'dot', 'badge', 'info', 'useSlot'],
    input: ({ icon, iconColor, iconPrefix, dot, badge, info, useSlot }) => {
      if (!icon || useSlot || iconPrefix !== 'smart-icon' || dot || (badge || info) != null) return;
      if (icon.includes('/')) {
        const header = icon.split(',', 1)[0];
        if (!header.startsWith('data:image/svg+xml') || header.includes(';base64')) return;
      }
      return iconColorInput(iconColor, '', '');
    },
  });
}
