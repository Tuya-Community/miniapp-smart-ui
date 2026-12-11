declare const ty: any;

type Subscriber = {
  measure: () => Promise<number | undefined>;
  update: (inset: number) => void;
};

const host = () => (typeof ty !== 'undefined' ? ty : wx);
const subscribers = new Set<Subscriber>();
let listening = false;
let inset: number | undefined;
let pending: { subscriber: Subscriber } | undefined;

function measureInset() {
  const subscriber = subscribers.values().next().value as Subscriber | undefined;
  if (pending || !subscriber) return;
  const request = { subscriber };
  pending = request;
  subscriber.measure().catch(() => undefined).then(height => {
    if (pending !== request) return;
    pending = undefined;
    const measured = typeof height === 'number' && Number.isFinite(height) ? Math.max(0, height) : 0;
    inset = measured;
    subscribers.forEach(({ update }) => update(measured));
  });
}

function resize() {
  inset = undefined;
  pending = undefined;
  measureInset();
}

export function subscribePopupInset(subscriber: Subscriber) {
  const platform = host();
  subscribers.add(subscriber);
  if (!listening && platform.onWindowResize) {
    listening = true;
    platform.onWindowResize(resize);
  }
  if (inset === undefined) measureInset();
  else subscriber.update(inset);

  return () => {
    subscribers.delete(subscriber);
    if (pending?.subscriber === subscriber || !subscribers.size) resize();
    if (!subscribers.size && listening && platform.offWindowResize) {
      platform.offWindowResize(resize);
      listening = false;
    }
  };
}
