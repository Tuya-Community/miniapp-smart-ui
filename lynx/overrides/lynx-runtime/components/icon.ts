import { Options } from '../extend';
import { applyIconTint } from '../icon-tint';
import { iconColorInput } from '../icon-visual';

export const themeMethod = 'refreshLynxIcon';

export function apply(options: Options) {
  applyIconTint(options, {
    method: themeMethod,
    themeField: 'lynxIconTheme',
    tintField: 'lynxIconTint',
    props: ['color', 'customStyle'],
    watchProps: ['name', 'color', 'customStyle'],
    input: ({ color, customStyle }) => iconColorInput(color, customStyle, ''),
  });
}
