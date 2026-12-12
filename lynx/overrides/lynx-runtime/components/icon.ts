import { Options } from '../extend';
import { applyDrawing, selectIcon, resolveDrawing } from '../icon-drawing';

export const themeMethod = 'refreshLynxIcon';

export function apply(options: Options) {
  applyDrawing(options, {
    method: themeMethod,
    field: 'lynxIconFrame',
    props: ['name', 'color', 'customStyle'],
    draw(owner, initial) {
      const { name, color, customStyle } = owner.data;
      return resolveDrawing(owner, selectIcon(name), color, customStyle, initial);
    },
  });
}
