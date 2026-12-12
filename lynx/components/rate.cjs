function patch({ change }) {
  // Commit the score before the template combines it with the other updated props.
  change('rate/index.ts', source =>
    source
      .replace(
        /      observer\(value: number\) \{\n        if \(value !== this\.data\.innerValue\) \{\n          this\.setData\(\{ innerValue: value \}\);\n        \}\n      \},\n/,
        ''
      )
      .replace('  data: {', `  watch: {
    value(value: number) {
      if (value !== this.data.innerValue) {
        this.setData({ innerValue: value });
      }
    },
  },

  data: {`)
  );
}

module.exports = { patch };
