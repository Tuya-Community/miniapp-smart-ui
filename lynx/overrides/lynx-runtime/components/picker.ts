import { pickerEdges } from '../model';
import { batchRefresh } from '../refresh';
import { theme, themeVars } from '../palette';
import { Options } from '../extend';

export const themeMethod = 'refreshLynxPicker';

export function apply(options: Options) {
  options.props.lynxDatetime = {
    type: Boolean,
    value: false,
    observer: themeMethod,
  };
  batchRefresh(options, themeMethod, owner => {
    const edge = pickerEdges(themeVars(owner), owner.data.lynxDatetime);
    return { lynxPickerEdgeColor: edge.color, lynxPickerEdgeImage: edge.image };
  });
  theme(options, themeMethod);
}
