import { extend, Options } from './extend';
import { iconColorInput, resolveColor } from './icon-visual';
import { seedIconColors } from './inline-icon';
import { color, theme, themeVars } from './palette';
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

  function derive(owner: any) {
    const value = input(owner.data);
    if (!value?.startsWith('var(')) return;
    const tint = owner.data[tintField];
    const shown = tint?.input === value
      ? tint.value
      : value === defaultInput ? resolveColor(value, seed) : undefined;
    const paint = color(owner, value);
    if (paint !== shown) return { [tintField]: { input: value, value: paint } };
  }

  const observe = function (this: any) {
    const next = derive(this);
    if (next) this.setView(next);
  };
  // Resolve explicit prop variables as the props are applied. The default is
  // already in the template seed, and scope notifications can still coalesce.
  extend(options, { observers: Object.fromEntries(props.map(prop => [prop, observe])) });
  batchRefresh(options, method, derive);
  theme(options, method);
}
