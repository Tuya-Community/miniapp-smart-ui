function withStaticIcons(source) {
  return source.fragment(
    '<wxs src="../lynx-runtime/static-icons.wxs" module="staticIcons"/>\n' + source.text
  );
}

module.exports = { withStaticIcons };
