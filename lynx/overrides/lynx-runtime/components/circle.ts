import { Options } from '../extend';
import { batchRefresh } from '../refresh';
import { theme } from '../palette';

export const themeMethod = 'refresh';

export function apply(options: Options) {
  batchRefresh(options, themeMethod, owner => owner.getLynxCircleData());
  theme(options, themeMethod);
}
