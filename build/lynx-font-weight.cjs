function fontWeightRules(getRegExp) {
  var number = '[+-]?(?:[0-9]*[.])?[0-9]+(?:[eE][+-]?[0-9]+)?';
  var whitespace = '[ \t\n\r\f]*';
  var numeric = getRegExp('^' + number + '$');
  var important = getRegExp('^!' + whitespace + 'important' + whitespace + '$', 'i');
  var themeWeight = getRegExp('(^|-)font-weight(-|$)', 'i');

  function matches(property) {
    var name = property.toLowerCase();
    return name === 'font-weight' || name === '--calendar-header-title-weight' ||
      (name.indexOf('--') === 0 && themeWeight.test(name.slice(2)));
  }

  function normalizeLiteral(value) {
    var literal = value.trim();
    if (!numeric.test(literal)) return value;
    var weight = +literal;
    if (weight < 1 || weight > 1000) return value;
    // CSS font matching searches downward below 400 and upward above 400
    // when all the native 100–900 weights are candidates.
    var selected = weight < 400 ? Math.floor(weight / 100) : Math.ceil(weight / 100);
    var start = value.indexOf(literal);
    return value.slice(0, start) + Math.min(9, Math.max(1, selected)) * 100 +
      value.slice(start + literal.length);
  }

  function normalize(value) {
    var priority = value.lastIndexOf('!');
    if (priority >= 0 && !important.test(value.slice(priority))) return value;
    var end = priority < 0 ? value.length : priority;
    var weight = value.slice(0, end);
    if (numeric.test(weight.trim())) return normalizeLiteral(weight) + value.slice(end);
    var separator = weight.lastIndexOf(',');
    var open = weight.slice(0, separator).lastIndexOf('(');
    var close = weight.indexOf(')', separator + 1);
    if (separator < 0 || open < 3 || close < 0 ||
        weight.slice(open - 3, open).toLowerCase() !== 'var' ||
        weight.slice(open + 1, separator).trim().indexOf('--') !== 0) return value;
    return value.slice(0, separator + 1) +
      normalizeLiteral(value.slice(separator + 1, close)) + value.slice(close);
  }

  return { matches: matches, normalize: normalize };
}

module.exports = { fontWeightRules };
