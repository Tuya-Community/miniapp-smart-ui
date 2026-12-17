import { extend, Options } from './extend';

type Fields = Record<string, unknown>;

export function parentFields(data: Fields): Fields {
  if (data.lynxRelationData === false) return data;
  return (data.lynxRelationData || data.lynxParentProps || data) as Fields;
}

export function syncParentProps(child: any, next: Fields | null, index?: number) {
  if (!child.data.lynxParentProps) return;
  if (!next) {
    if (child.data.lynxRelationData !== false) child.setView({ lynxRelationData: false });
    return;
  }

  const current = parentFields(child.data);
  const patch: Fields = {};
  if (
    child.data.lynxRelationData === false ||
    Object.keys(next).some(key => !Object.is(current[key], next[key]))
  ) {
    patch.lynxRelationData = next;
  }
  if (index !== undefined && index >= 0 && child.data.index !== index) patch.index = index;
  if (Object.keys(patch).length) child.setView(patch);
}

export function useInitialParentProps(
  options: Options,
  parentName: string,
  sync: (this: any) => void,
  linked?: (this: any) => void,
  reconcileOnReady = true
) {
  options.props.lynxParentProps = { type: Object, value: null };
  options.data.lynxRelationData = null;
  extend(options, {
    lifetimes: reconcileOnReady ? { mounted: sync } : undefined,
    relations: {
      ['../' + parentName + '/index']: {
        ...(linked ? { linked } : {}),
        linkChanged: sync,
        unlinked: sync,
      },
    },
  });
}

export function hasGridGutter(gutter: unknown) {
  return !!gutter && !/^0(?:\.0+)?(?:[a-z%]+)?$/i.test(String(gutter).trim());
}
