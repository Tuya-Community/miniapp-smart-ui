module.exports = function ({ change }) {
  change('loading/index.ts', source => {
    const artwork = [];
    for (const [type, method] of [['spinner', 'SpinnerLoading'], ['circular', 'CircularLoading']]) {
      const pattern = new RegExp('^    ' + method + '\\([\\s\\S]+?`(<svg[\\s\\S]+?</svg>)`', 'm');
      const svg = source.text.match(pattern)?.[1];
      if (!svg || !svg.includes('${color}')) throw new Error('Missing WebView Loading artwork: ' + type);
      // Native WXS preserves the backslashes in JSON-escaped XML quotes.
      if (/['\\\r\n]/.test(svg)) throw new Error('Loading SVG needs an unescaped WXS literal: ' + type);
      artwork.push(`${type}: '${svg}'`);
    }
    change('loading/index.wxs', wxs =>
      wxs.fragment(`var shapes = { ${artwork.join(', ')} };\n${wxs.text}`)
    );
    return source.replace(
      /^  data: \{\n    spinner: '',\n    circular: '',\n  \},\n  created\(\) \{[\s\S]+?^  \},\n  methods: \{[\s\S]+?^  \},\n(?=\}\);)/m,
      ''
    );
  });
};
