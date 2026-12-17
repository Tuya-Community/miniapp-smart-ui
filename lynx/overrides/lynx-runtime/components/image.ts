import { imageVisual } from '../model';
import { batchRefresh, setChangedData } from '../refresh';
import { color, theme } from '../palette';
import { extend, refreshOn, Options } from '../extend';

export const themeMethod = 'refreshLynxImage';

export function apply(options: Options) {
  options.data = { ...options.data, lynxBitmapSrc: '', lynxImageTint: '', lynxImageSvg: '' };
  const visualData = (owner: any) => {
    const { src, tintColor } = owner.data;
    const tint = tintColor ? color(owner, tintColor) : '';
    const visual = imageVisual(src, tint);
    return {
      lynxBitmapSrc: visual.svg ? '' : src || '',
      lynxImageTint: visual.tint,
      lynxImageSvg: visual.svg,
    };
  };
  batchRefresh(options, themeMethod, visualData);
  extend(options, {
    // The source observer combines the loading reset and new visual in one write.
    props: {
      src: {
        ...options.props.src,
        observer(this: any) {
          setChangedData(this, { error: false, loading: true, ...visualData(this) });
        },
      },
    },
  });
  extend(options, { observers: refreshOn(['tintColor'], themeMethod) });
  theme(options, themeMethod);
}
