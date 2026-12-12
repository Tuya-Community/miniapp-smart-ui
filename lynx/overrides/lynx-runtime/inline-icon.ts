import { Options, extend, refreshOn } from './extend';
import { resolveColor } from './icon-visual';
import { theme, themeVars } from './palette';
import { batchRefresh } from './refresh';

export const decorativeIconColor = 'var(--icon-color, var(--app-B4-N2, rgba(0, 0, 0, 0.7)))';
export const themeMethod = 'refreshLynxInlineIcons';

export function seedIconColors(inputs: string[], vars: Record<string, string>) {
  const colors: Record<string, string> = {};
  for (const input of inputs) {
    if (!input.startsWith('var(')) continue;
    const key = input.slice(4, -1).split(',', 1)[0].trim();
    colors[key] = resolveColor(input, vars);
  }
  return colors;
}

export function applyInlineIconColors(
  options: Options,
  inputs: (data: Options) => string[],
  props: string[] = [],
  initialTheme: (vars: Record<string, string>) => Record<string, string> | undefined = vars => vars
) {
  const initial = themeVars(null);
  const seed = initialTheme(initial);
  if (seed) options.data.lynxInlineIconTheme = seed;
  options.data.lynxInlineIconColors = {};
  batchRefresh(options, themeMethod, owner => {
    const { data } = owner;
    const colors: Record<string, string> = {};
    const previous = data.lynxInlineIconColors;
    const active = inputs(data);
    const vars = active.length ? themeVars(owner) : initial;
    for (const input of new Set(active)) {
      if (!input.startsWith('var(')) continue;
      const paint = resolveColor(input, vars);
      if (paint !== resolveColor(input, initial)) colors[input] = paint;
    }
    const keys = Object.keys(colors);
    if (
      Object.keys(previous).length !== keys.length ||
      keys.some(key => colors[key] !== previous[key])
    ) {
      return { lynxInlineIconColors: colors };
    }
  });
  extend(options, { observers: refreshOn(props, themeMethod) });
  theme(options, themeMethod);
}
