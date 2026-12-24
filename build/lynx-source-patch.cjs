class SourcePatch {
  constructor(file, text) {
    this.file = file;
    this.text = text;
  }

  assertMatches(fragment, actual, expected) {
    if (actual !== expected) {
      throw new Error(`${this.file}: expected ${expected} match(es) for ${fragment}, found ${actual}`);
    }
  }

  replace(pattern, replacement, expected = 1) {
    const matches = pattern instanceof RegExp
      ? [...this.text.matchAll(new RegExp(pattern.source, pattern.global ? pattern.flags : pattern.flags + 'g'))].length
      : this.text.split(pattern).length - 1;
    this.assertMatches(pattern instanceof RegExp ? String(pattern) : JSON.stringify(pattern), matches, expected);
    return this.fragment(this.text.replace(pattern, replacement));
  }

  replaceAll(pattern, replacement, expected) {
    this.assertMatches(JSON.stringify(pattern), this.text.split(pattern).length - 1, expected);
    return this.fragment(this.text.replaceAll(pattern, replacement));
  }

  fragment(text) {
    return new SourcePatch(this.file, text);
  }

  toString() {
    return this.text;
  }
}

module.exports = { SourcePatch };
