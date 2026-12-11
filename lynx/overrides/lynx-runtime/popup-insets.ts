declare const ty: any;

const host = () => (typeof ty !== 'undefined' ? ty : wx);
const subscribers = new Set<() => void>();
let listening = false;
let inset: number | undefined;

const resize = () => {
  inset = undefined;
  subscribers.forEach(refresh => refresh());
};

export function popupBottomInset() {
  if (inset !== undefined) return inset;
  const info = host().getSystemInfoSync?.() || {};
  // The safe-area bottom is screen-relative, including when the page starts below the navigation bar.
  const height = Number(info.screenHeight ?? info.windowHeight);
  const bottom = Number(info.safeArea?.bottom ?? NaN);
  const next = Number.isFinite(height) && Number.isFinite(bottom) ? Math.max(0, height - bottom) : 0;
  if (listening && subscribers.size) inset = next;
  return next;
}

export function subscribePopupResize(refresh: () => void) {
  const platform = host();
  subscribers.add(refresh);
  if (!listening && platform.onWindowResize) {
    listening = true;
    platform.onWindowResize(resize);
  }
  return () => {
    subscribers.delete(refresh);
    if (subscribers.size) return;
    inset = undefined;
    if (listening && platform.offWindowResize) {
      platform.offWindowResize(resize);
      listening = false;
    }
  };
}
