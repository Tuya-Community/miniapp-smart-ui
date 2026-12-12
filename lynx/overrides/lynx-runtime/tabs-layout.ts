import { nextTick, requestAnimationFrame } from '../common/utils';
import { extend, Options } from './extend';
import { setChangedData } from './refresh';

type Rect = WechatMiniprogram.BoundingClientRectCallbackResult;
type Request = { titles: boolean; line: boolean; viewport: boolean };
type Layout = {
  revision: number;
  queued: boolean;
  scroll: boolean;
  hidden: boolean;
  detached: boolean;
  transition?: ReturnType<typeof setTimeout>;
};

function measure(owner: any, { titles, line, viewport }: Request) {
  return new Promise<{ tabs?: Rect[]; lineRect?: Rect; viewportRect?: Rect }>(resolve => {
    const query = wx.createSelectorQuery().in(owner);
    if (titles) query.selectAll('.smart-tab').boundingClientRect();
    if (line) query.select('.smart-tabs__line').boundingClientRect();
    if (viewport) query.select('.smart-tabs__scroll').boundingClientRect();
    query.exec((results = []) => {
      let index = 0;
      resolve({
        tabs: titles ? results?.[index++] : undefined,
        lineRect: line ? results?.[index++] : undefined,
        viewportRect: viewport ? results?.[index] : undefined,
      });
    });
  });
}

function measureLayout(owner: any, layout: Layout) {
  const { currentIndex, ellipsis, scrollable, type, lynxViewportWidth } = owner.data;
  if (!owner.data.tabs[currentIndex]) return;
  const revision = layout.revision;
  const scroll = scrollable && layout.scroll;
  const fixedTabs = scrollable && ellipsis;
  const line = type === 'line';
  const current = () =>
    !layout.detached && !layout.hidden && layout.revision === revision &&
    owner.data.currentIndex === currentIndex;

  const read = async (appliedViewport?: Rect, retry = true) => {
    if (!current()) return;
    const needsWidth = fixedTabs && !appliedViewport && !lynxViewportWidth;
    const result = await measure(owner, {
      titles: !needsWidth,
      line: line && !needsWidth,
      viewport: !appliedViewport && (fixedTabs || scroll),
    });
    if (!current()) return;

    const viewport = appliedViewport || result.viewportRect;
    if (fixedTabs && viewport?.width && viewport.width !== owner.data.lynxViewportWidth) {
      owner.setData({ lynxViewportWidth: viewport.width }, () => read(viewport, retry));
      return;
    }

    const selected = result.tabs?.[currentIndex];
    if (!selected?.width || (line && !result.lineRect) || ((fixedTabs || scroll) && !viewport?.width)) {
      if (retry) requestAnimationFrame(() => { void read(appliedViewport, false); });
      return;
    }

    const preceding = result.tabs!.slice(0, currentIndex).reduce((sum, tab) => sum + tab.width, 0);
    const indicator = line ? (selected.width - result.lineRect!.width) / 2 + (ellipsis ? 0 : 8) : 0;
    const patch: Record<string, unknown> = {
      lineOffsetLeft: preceding + indicator,
      inited: true,
      cardWidth: selected.width,
      cardHeight: selected.height,
    };
    if (scroll) patch.scrollLeft = preceding - (viewport!.width - selected.width) / 2;
    setChangedData(owner, patch);
    owner.swiping = true;
    layout.scroll = false;

    if (scroll && !owner.data.scrollWithAnimation) {
      nextTick(() => {
        if (current()) setChangedData(owner, { scrollWithAnimation: true });
      });
    }
    if (owner.data.skipTransition && layout.transition === undefined) {
      layout.transition = setTimeout(() => {
        layout.transition = undefined;
        if (!layout.detached) setChangedData(owner, { skipTransition: false });
      }, owner.data.duration * 1000);
    }
  };

  void read();
}

export function applyTabsLayout(options: Options) {
  const layouts = new WeakMap<object, Layout>();
  function state(owner: object): Layout {
    let layout = layouts.get(owner);
    if (!layout) {
      layout = { revision: 0, queued: false, scroll: false, hidden: false, detached: false };
      layouts.set(owner, layout);
    }
    return layout;
  }

  extend(options, {
    methods: {
      add: {
        requestTabsLayout(this: any, scroll = false) {
          const layout = state(this);
          if (layout.detached) return;
          layout.revision++;
          layout.scroll ||= scroll;
          if (layout.queued || layout.hidden) return;
          layout.queued = true;
          requestAnimationFrame(() => {
            layout.queued = false;
            if (!layout.detached && !layout.hidden) measureLayout(this, layout);
          });
        },
      },
    },
    watch: {
      'type,ellipsis,swipeThreshold,lineHeight,animated'() {
        this.requestTabsLayout(true);
      },
    },
    pageLifetimes: {
      hide() {
        const layout = state(this);
        layout.hidden = true;
        layout.revision++;
      },
      show() {
        state(this).hidden = false;
        this.requestTabsLayout(true);
      },
      resize() {
        this.requestTabsLayout(true);
      },
    },
    lifetimes: {
      destroyed() {
        const layout = state(this);
        layout.detached = true;
        clearTimeout(layout.transition);
      },
    },
  });
}
