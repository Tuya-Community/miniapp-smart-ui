import { extend, Options } from './extend';
import { palettes } from './palettes';
import { hostThemeVersion, subscribeHostTheme } from './refresh';
import { resolveColor } from './icon-visual';

declare const ty: any;

type Vars = Record<string, string>;
type Palette = {
  vars: Vars;
  children: WeakMap<object, { revision: number; palette: Palette }>;
};

const providerPath = '../config-provider/index';
// The host resolves both keys to ConfigProvider and stores them separately.
const outerRelation = providerPath;
const innerRelation = './index';

// An empty relation can precede linking. Absence of any constructed provider
// is sufficient to use the current host palette during the initial property batch.
const liveProviders = new Set<object>();

export function canReadHostPalette() {
  return liveProviders.size === 0;
}

const providerRevisions = new WeakMap<object, number>();
let hostCache: { version: number; palette: Palette } | undefined;

function hostPalette() {
  const version = hostThemeVersion();
  if (version !== undefined && hostCache?.version === version) return hostCache.palette;
  const vars = { ...(typeof ty !== 'undefined' ? ty.getThemeInfo?.() || {} : {}) };
  const palette: Palette = { vars, children: new WeakMap() };
  if (version !== undefined) hostCache = { version, palette };
  return palette;
}

function providerPalette(parent: Palette, provider: any): Palette {
  const revision = providerRevisions.get(provider) || 0;
  const cached = parent.children.get(provider);
  if (cached?.revision === revision) return cached.palette;

  const { theme, themeVars } = provider.data;
  const vars = { ...parent.vars };
  Object.entries(themeVars || {}).forEach(([key, value]) => {
    vars['--' + key.replace(/[A-Z]/g, c => '-' + c.toLowerCase()).replace(/^-/, '')] =
      String(value);
  });
  Object.assign(vars, palettes[theme] || {});
  const palette: Palette = { vars, children: new WeakMap() };
  parent.children.set(provider, { revision, palette });
  return palette;
}

function nearest(owner: any, relation: string) {
  return owner?.getRelationNodes?.(relation)?.[0];
}

function inheritedPalette(provider: any): Palette {
  if (!provider) return hostPalette();
  return providerPalette(inheritedPalette(nearest(provider, outerRelation)), provider);
}

export function themeVars(owner: any): Vars {
  return inheritedPalette(nearest(owner, providerPath)).vars;
}

const detached = new WeakSet<object>();
const relationLifecycle = () =>
  Behavior({
    attached(this: any) {
      detached.delete(this);
    },
    detached(this: any) {
      detached.add(this);
    },
  });

export function paletteConsumer(options: Options, method: string) {
  const refresh = function (this: any) {
    if (!detached.has(this)) this[method]?.();
  };
  extend(options, {
    relations: {
      [providerPath]: {
        type: 'ancestor',
        linked: refresh,
        linkChanged: refresh,
        unlinked: refresh,
      },
    },
    relationMixin: relationLifecycle(),
  });
}

function refreshConsumers(consumers: Record<string, string>, provider: any, refreshed = new Set<object>()) {
  Object.entries(consumers).forEach(([relation, method]) => {
    (provider.getRelationNodes(relation) || []).forEach(child => {
      if (!refreshed.has(child) && !detached.has(child)) {
        refreshed.add(child);
        child[method]?.();
      }
    });
  });
}

function refreshBranch(consumers: Record<string, string>, provider: any) {
  const providers = new Set([provider]);
  const refreshed = new Set<object>();
  for (const current of providers) {
    if (detached.has(current)) continue;
    refreshConsumers(consumers, current, refreshed);
    (current.getRelationNodes(innerRelation) || []).forEach(child => providers.add(child));
  }
}

export function configProvider(options: Options, consumers: Record<string, string>) {
  const refreshLinks = function (this: any) {
    refreshBranch(consumers, this);
  };
  extend(options, {
    lifetimes: {
      beforeCreate() { liveProviders.add(this); },
      created() { liveProviders.add(this); },
      destroyed() { liveProviders.delete(this); },
    },
    watch: {
      'theme,themeVars'() {
        providerRevisions.set(this, (providerRevisions.get(this) || 0) + 1);
        refreshBranch(consumers, this);
      },
    },
    relations: {
      ...Object.fromEntries(
        Object.entries(consumers).map(([relation, method]) => [
          relation,
          {
            type: 'descendant',
            linked(child: any) {
              if (!detached.has(child)) child[method]?.();
            },
            linkChanged(this: any) {
              refreshConsumers(consumers, this);
            },
          },
        ])
      ),
      [outerRelation]: {
        type: 'ancestor',
        linked: refreshLinks,
        linkChanged: refreshLinks,
        unlinked: refreshLinks,
      },
      [innerRelation]: { type: 'descendant' },
    },
    relationMixin: relationLifecycle(),
  });
}

export function theme(options: Options, method: string) {
  paletteConsumer(options, method);
  extend(options, {
    lifetimes: {
      created() {
        this._unsubscribeLynxTheme = subscribeHostTheme(() => this[method]?.());
        this[method]();
      },
      destroyed() {
        this._unsubscribeLynxTheme?.();
      },
    },
  });
}
export function color(owner: any, value: string, fallback?: string) {
  return resolveColor(value, themeVars(owner), fallback);
}
