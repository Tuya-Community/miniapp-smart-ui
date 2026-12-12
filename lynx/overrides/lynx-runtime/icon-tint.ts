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
  glyphKey?: 'name' | 'icon';
  hasSvg?: (name: string | undefined) => boolean;
  input: (data: Options) => string | undefined;
};

type Phase = 'attaching' | 'ready' | { detachedGlyph: string | undefined };

export function applyIconTint(
  options: Options,
  { method, themeField, tintField, props, watchProps = props, glyphKey = 'icon', hasSvg, input }: Tint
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
    if (typeof phase === 'object') return;
    const patch = derive(owner, input(owner.data));
    if (phase === 'attaching') phases.set(owner, 'ready');
    return patch;
  });
  // Property observers can run before ancestor relations are linked. The
  // batched refresh reads the palette after the synchronous mount updates.
  extend(options, {
    observers: refreshOn(props, method),
    lifetimes: {
      created() {
        phases.set(this, 'attaching');
      },
      destroyed() {
        phases.set(this, { detachedGlyph: this.data[glyphKey] });
      },
    },
    watch: {
      [watchProps.join(',')]() {
        const phase = phases.get(this);
        if (!phase || phase === 'attaching') return;

        const glyph = this.data[glyphKey];
        if (typeof phase === 'object' && (phase.detachedGlyph === glyph || !this.data[tintField])) {
          return;
        }
        const explicit = input(this.data);
        if (!explicit?.startsWith('var(') || (hasSvg && !hasSvg(glyph))) return;
        if (phase === 'ready') {
          const patch = derive(this, explicit);
          if (patch) setChangedData(this, patch);
        } else {
          // Discard stale tint only when the detached instance receives a new glyph.
          setChangedData(this, { [tintField]: null });
        }
      },
    },
  });
  theme(options, method);
}
