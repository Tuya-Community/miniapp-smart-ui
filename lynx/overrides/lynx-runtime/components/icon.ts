import { Options } from '../extend';
import { applyIconTint } from '../icon-tint';
import { iconNames } from '../icon-names';
import { iconColorInput, iconVisual } from '../icon-visual';

export const themeMethod = 'refreshLynxIcon';

function hasSvg(name: string | undefined) {
  if (!name) return false;
  if (/^[A-Za-z0-9_-]+$/.test(name) && iconNames.has(name.replace(/[-_]/g, '').toLowerCase())) return true;
  return !!iconVisual(name, null).pending;
}

export function apply(options: Options) {
  applyIconTint(options, {
    method: themeMethod,
    themeField: 'lynxIconTheme',
    tintField: 'lynxIconTint',
    props: ['color', 'customStyle'],
    watchProps: ['name', 'color', 'customStyle'],
    glyphKey: 'name',
    hasSvg,
    input: ({ color, customStyle }) => iconColorInput(color, customStyle, ''),
  });
}
