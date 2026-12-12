import { extend, Options, refreshOn } from './extend';
import { iconColorInput, resolveColor } from './icon-visual';
import { seedIconColors } from './inline-icon';
import { theme, themeVars } from './palette';
import { batchRefresh } from './refresh';

type Tint = {
  method: string;
  themeField: string;
  tintField: string;
  props: string[];
  input: (data: Options) => string | undefined;
};

export function applyIconTint(options: Options, { method, themeField, tintField, props, input }: Tint) {
  const defaultInput = iconColorInput('', '');
  const seed = seedIconColors([defaultInput], themeVars(null));
  options.data = { ...options.data, [themeField]: seed, [tintField]: null };

  batchRefresh(options, method, owner => {
    const value = input(owner.data);
    if (!value) return;
    const previous = owner.data[tintField];
    const variable = value.startsWith('var(');
    if (!variable && !previous) return;
    const paint = resolveColor(value, variable ? themeVars(owner) : {});
    if (!previous && value === defaultInput && paint === resolveColor(value, seed)) return;
    if (previous?.input !== value || previous.value !== paint) {
      return { [tintField]: { input: value, value: paint } };
    }
  });
  // Property observers can run before ancestor relations are linked. The
  // batched refresh reads the palette after the synchronous mount updates.
  extend(options, { observers: refreshOn(props, method) });
  theme(options, method);
}
