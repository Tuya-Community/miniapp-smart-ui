import { extend, Options, refreshOn } from './extend';
import { iconNames } from './icon-names';
import { iconColorInput, iconSourceKind, resolveColor } from './icon-visual';
import { theme, themeVars } from './palette';
import { batchRefresh, setChangedData } from './refresh';

export function selectIcon(name: string | undefined) {
  if (!name) return { name: '', kind: 'off' } as const;
  const key = /^[A-Za-z0-9_-]+$/.test(name) && name.replace(/[-_]/g, '').toLowerCase();
  if (key && iconNames.has(key)) return { name: key, kind: 'svg' } as const;
  return { name, kind: iconSourceKind(name) };
}

export function resolveDrawing(
  owner: any,
  glyph: ReturnType<typeof selectIcon>,
  color: string,
  style = '',
  initial = false
) {
  if (glyph.kind === 'off') return null;
  if (glyph.kind === 'bitmap') return { name: glyph.name, color: null };
  const supplied = iconColorInput(color, style, '');
  const expression = supplied || iconColorInput('', '');
  const scoped = expression.startsWith('var(');
  if (initial && scoped) return;
  const vars = scoped ? themeVars(owner) : undefined;
  return { name: glyph.name, color: resolveColor(expression, vars), expression, explicit: !!supplied };
}

type Frame = Record<string, string | boolean | number | null | undefined> | null;

type Drawing = {
  method: string;
  field: string;
  props: string[];
  draw: (owner: any, initial: boolean) => Frame | undefined;
};

function unchanged(before: Frame, after: Frame) {
  if (!before || !after) return before === after;
  const keys = Object.keys(before);
  return keys.length === Object.keys(after).length &&
    keys.every(key => Object.is(before[key], after[key]));
}

function viewOf(frame: Frame): Frame {
  if (!frame) return null;
  const { expression, explicit, ...view } = frame;
  return view;
}

export function applyDrawing(options: Options, { method, field, props, draw }: Drawing) {
  const closed = new WeakSet<object>();
  const confirmed = new WeakMap<object, Frame>();
  options.data = { ...options.data, [field]: null };
  const changes = (owner: any, initial: boolean) => {
    if (closed.has(owner)) return;
    const next = draw(owner, initial);
    if (next === undefined) return;
    if (unchanged(confirmed.get(owner) ?? null, next)) return;
    confirmed.set(owner, next);
    const view = viewOf(next);
    if (!unchanged(owner.data[field], view)) return { [field]: view };
  };
  batchRefresh(options, method, owner => changes(owner, false));
  // Resolve the final inputs and provider chain together after synchronous mount updates.
  extend(options, {
    observers: refreshOn(props, method),
    lifetimes: {
      created() {
        closed.delete(this);
        const first = changes(this, true);
        if (first) setChangedData(this, first);
      },
      destroyed() {
        closed.add(this);
        confirmed.delete(this);
      },
    },
  });
  theme(options, method);
}
