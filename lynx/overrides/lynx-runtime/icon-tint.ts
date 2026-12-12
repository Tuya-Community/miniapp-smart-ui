import { extend, Options, refreshOn } from './extend';
import { iconColorInput, resolveColor } from './icon-visual';
import { seedIconColors } from './inline-icon';
import { theme, themeVars } from './palette';
import { batchRefresh, setChangedData } from './refresh';

type Tint = {
  method: string;
  themeField: string;
  tintField: string;
  props: string[];
  watchProps?: string[];
  input: (data: Options) => string | undefined;
};

type Phase = 'attaching' | 'ready' | 'detached' | 'reattaching';

export function applyIconTint(
  options: Options,
  { method, themeField, tintField, props, watchProps = props, input }: Tint
) {
  const defaultInput = iconColorInput('', '');
  const seed = seedIconColors([defaultInput], themeVars(null));
  const phases = new WeakMap<object, Phase>();
  options.data = { ...options.data, [themeField]: seed, [tintField]: null };

  function derive(owner: any, explicit: string | undefined) {
    if (explicit === undefined) return;
    const value = explicit || defaultInput;
    const previous = owner.data[tintField];
    const variable = value.startsWith('var(');
    if (!variable && !previous) return;
    const paint = resolveColor(value, variable ? themeVars(owner) : {});
    if (!previous && !explicit && paint === resolveColor(value, seed)) return;
    if (previous?.input !== value || previous.value !== paint) {
      return { [tintField]: { input: value, value: paint } };
    }
  }

  batchRefresh(options, method, owner => {
    const phase = phases.get(owner);
    if (phase === 'detached') return;
    const patch = derive(owner, input(owner.data));
    if (phase === 'attaching' || phase === 'reattaching') phases.set(owner, 'ready');
    return patch;
  });
  // Property observers can run before ancestor relations are linked. The
  // batched refresh reads the palette after the synchronous mount updates.
  extend(options, {
    observers: refreshOn(props, method),
    lifetimes: {
      created() {
        phases.set(this, phases.get(this) === 'detached' ? 'reattaching' : 'attaching');
      },
      destroyed() {
        phases.set(this, 'detached');
      },
    },
    watch: {
      [watchProps.join(',')]() {
        const phase = phases.get(this);
        if (!phase || phase === 'attaching') return;

        const explicit = input(this.data);
        if (!explicit?.startsWith('var(')) return;
        if (phase === 'ready') {
          const patch = derive(this, explicit);
          if (patch) setChangedData(this, patch);
        } else if (this.data[tintField]) {
          // A reused instance must wait for its new scope before showing a tint.
          setChangedData(this, { [tintField]: null });
        }
      },
    },
  });
  theme(options, method);
}
