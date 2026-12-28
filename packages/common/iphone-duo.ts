declare const ty: {
  getSystemInfoSync?: () => { model?: string };
};

// Only the model is stable across folds and rotations.
let cachedIsDuo: boolean | undefined;

export function isIPhoneDuo() {
  if (cachedIsDuo !== undefined) return cachedIsDuo;
  if (typeof ty === 'undefined') return false;
  const model = ty.getSystemInfoSync?.()?.model?.trim().toLowerCase();
  if (!model) return false;
  cachedIsDuo = model === 'iphone19,4' || model === 'iphone duo';
  return cachedIsDuo;
}
