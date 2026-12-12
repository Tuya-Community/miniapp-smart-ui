import { Options } from './extend';
import { applyDrawing, resolveDrawing, selectIcon } from './icon-drawing';

export const themeMethod = 'refreshLynxGridIcon';

export function applyGridIcon(options: Options) {
  applyDrawing(options, {
    method: themeMethod,
    field: 'lynxGridIconFrame',
    props: ['icon', 'iconColor', 'iconPrefix', 'dot', 'badge', 'info', 'useSlot'],
    draw(owner, initial) {
      const { icon, iconColor, iconPrefix, dot, badge, info, useSlot } = owner.data;
      if (useSlot) return { mode: 'content' };
      if (!icon) return { mode: 'slot' };
      const indicator = badge || info;
      if (iconPrefix === 'smart-icon' && !dot && indicator == null) {
        const glyph = selectIcon(icon);
        if (glyph.kind === 'svg') {
          const paint = resolveDrawing(owner, glyph, iconColor, '', initial);
          return paint ? { mode: 'draw', ...paint } : undefined;
        }
      }
      return {
        mode: 'delegate',
        name: icon,
        color: iconColor,
        prefix: iconPrefix,
        dot,
        info: indicator ?? null,
      };
    },
  });
}
