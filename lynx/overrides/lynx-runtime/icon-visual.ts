const svgUriPrefix = 'data:image/svg+xml';
const iconDefaultColor = 'var(--icon-color, var(--app-B4-N1, #323233))';
const styleColor = new RegExp('(?:^|;)[ \\t\\r\\n]*color[ \\t\\r\\n]*:[ \\t\\r\\n]*([^;]+)');
const svgTag = new RegExp('<svg(?=[^A-Za-z0-9_]|$)');
const rootFill = new RegExp('<svg[^>]*[^A-Za-z0-9_]fill=');
const pathStart = new RegExp('^[ \\t\\r\\n]*[Mm][-0-9 \\t\\r\\n.,]');
const paints = new RegExp('(^|[^A-Za-z0-9_])(fill|stroke)=["\']([^"\']+)["\']', 'g');
const utf8Trail = '%[89ab][0-9a-f]';
// WXS has a URI decoder, but its error behavior differs between engines.
const utf8Escape = new RegExp(
  '%(?:[0-7][0-9a-f]|(?:c[2-9a-f]|d[0-9a-f])' +
    utf8Trail +
    '|(?:e0%[ab][0-9a-f]|ed%[89][0-9a-f]|e[1-9abcef]' +
    utf8Trail +
    ')' +
    utf8Trail +
    '|(?:f0%[9ab][0-9a-f]|f4%8[0-9a-f]|f[1-3]' +
    utf8Trail +
    ')' +
    utf8Trail +
    utf8Trail +
    ')',
  'gi'
);

function iconColorInput(color: string, style: string, fallback?: string) {
  if (fallback === undefined) fallback = iconDefaultColor;
  if (color) return color;
  const match = (style || '').match(styleColor);
  return (match && match[1]) || fallback;
}

function resolveColor(
  value: string,
  vars?: Record<string, string>,
  fallback?: string,
  depth?: number
): string {
  if (fallback === undefined) fallback = '#323233';
  depth = depth || 0;
  if (!value || value === 'currentColor' || depth > 10) return fallback;
  if (value.indexOf('var(') !== 0) return value;
  const body = value.slice(4, -1);
  const split = body.indexOf(',');
  const key = (split < 0 ? body : body.slice(0, split)).trim();
  const next = (vars && vars[key]) || (split < 0 ? fallback : body.slice(split + 1).trim());
  return resolveColor(next, vars, fallback, depth + 1);
}

function isPath(name: string) {
  return pathStart.test(name);
}

function escapeXml(value: unknown) {
  return ('' + value)
    .split('&')
    .join('&amp;')
    .split('"')
    .join('&quot;')
    .split('<')
    .join('&lt;')
    .split('>')
    .join('&gt;');
}

function pathSvg(path: string, paint: string) {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><path d="' +
    escapeXml(path) +
    '" fill="' +
    escapeXml(paint) +
    '" fill-rule="evenodd"/></svg>'
  );
}

function paintSvg(svg: string, color: string) {
  const paint = escapeXml(color);
  let single = '';
  let multiple = false;
  svg.replace(paints, function (attribute, prefix, key, value) {
    if (value === 'none' || value === 'transparent' || value.indexOf('url(') === 0)
      return attribute;
    if (single && value !== single) multiple = true;
    single = value;
    return attribute;
  });
  if (single && !multiple)
    svg = svg.replace(paints, function (attribute, prefix, key, value) {
      return value === single ? prefix + key + '="' + paint + '"' : attribute;
    });
  const fill = rootFill.test(svg) ? '' : ' fill="' + paint + '"';
  return svg
    .replace(svgTag, '<svg' + fill)
    .split('currentColor')
    .join(paint);
}

function decodeSvg(encoded: string) {
  if (encoded.replace(utf8Escape, '').indexOf('%') !== -1) return null;
  return decodeURIComponent(encoded);
}

function svgMarkup(body: string) {
  const start = body.indexOf('<svg');
  const end = body.lastIndexOf('</svg>');
  return start >= 0 && end > start ? body.slice(start, end + 6) : '';
}

function svgSource(uri: string) {
  const prefix = svgUriPrefix + ',';
  return uri && uri.indexOf(prefix) === 0 ? svgMarkup(decodeSvg(uri.slice(prefix.length)) || '') : '';
}

function iconSourceKind(name: string) {
  if (name.indexOf(svgUriPrefix) === 0) {
    const comma = name.indexOf(',');
    if (name.slice(0, comma).indexOf(';base64') !== -1) return 'bitmap';
    const decoded = decodeSvg(name.slice(comma + 1));
    if (decoded === null) return 'off';
    return svgMarkup(decoded) ? 'svg' : 'encoded-fallback';
  }
  if (isPath(name)) return 'svg';
  return name.indexOf('/') !== -1 ? 'bitmap' : 'off';
}

function iconVisual(name: string, color: string | null) {
  let svg = '';
  let src = '';
  if (name.indexOf(svgUriPrefix) === 0) {
    const comma = name.indexOf(',');
    if (name.slice(0, comma).indexOf(';base64') !== -1) src = name;
    else {
      const decoded = decodeSvg(name.slice(comma + 1));
      if (decoded === null) return { svg: svg, src: src };
      if (color === null) return { svg: '', src: '', pending: true };
      const painted = paintSvg(decoded, color);
      svg = svgMarkup(painted);
      if (!svg) src = svgUriPrefix + ',' + encodeURIComponent(painted);
    }
  } else if (isPath(name)) {
    if (color === null) return { svg: '', src: '', pending: true };
    svg = pathSvg(name, color);
  } else if (name.indexOf('/') !== -1) src = name;
  return { svg: svg, src: src };
}

export { escapeXml, iconColorInput, iconSourceKind, iconVisual, paintSvg, resolveColor, svgSource };
