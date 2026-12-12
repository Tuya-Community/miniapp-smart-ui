import { Options } from '../extend';
import { applyDrawing, selectIcon, resolveDrawing } from '../icon-drawing';

export const themeMethod = 'refreshLynxIcon';

export function apply(options: Options) {
  options.props.lynxIconRequest = { type: Object, value: null };
  applyDrawing(options, {
    method: themeMethod,
    field: 'lynxIconFrame',
    props: ['name', 'color', 'customStyle', 'lynxIconRequest'],
    draw(owner, initial) {
      const { name, color, customStyle, lynxIconRequest } = owner.data;
      const input = lynxIconRequest || { name, color };
      return resolveDrawing(owner, selectIcon(input.name), input.color, customStyle, initial);
    },
  });
}
