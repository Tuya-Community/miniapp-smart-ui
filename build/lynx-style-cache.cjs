const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const less = require('less');

const hash = input => createHash('sha256').update(input).digest('hex');

function unchanged([file, expected]) {
  try {
    return hash(readFileSync(file)) === expected;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

function createStyleCache(transform) {
  const entries = new Map();

  async function compile(file) {
    const source = readFileSync(file, 'utf8');
    const sourceHash = hash(source);
    // Less only receives the filename, so the path also identifies its options.
    const cached = entries.get(file);
    if (cached?.sourceHash === sourceHash && cached.imports.every(unchanged)) return cached;

    const { css, imports } = await less.render(source, { filename: file });
    const entry = { sourceHash, css, imports: imports.map(file => [file, hash(readFileSync(file))]) };
    entries.set(file, entry);
    return entry;
  }

  return {
    async less(file) {
      return (await compile(file)).css;
    },
    async css(file) {
      const entry = await compile(file);
      entry.transformed ??= transform(entry.css);
      return entry.transformed;
    },
  };
}

module.exports = { createStyleCache };
