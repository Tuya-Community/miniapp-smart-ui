import { Options } from '../extend';
import { measureTracks } from '../tracks';

export function apply(options: Options) {
  measureTracks(options, '.smart-grid', '../grid-item/index');
}
