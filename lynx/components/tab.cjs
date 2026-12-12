module.exports = function ({ change }) {
  change('tab/index.ts', source =>
    source
      .replace('getComputedName() {', 'getComputedName(index?: number) {')
      .replace('      return this.index;', '      return index ?? this.index;')
      .replace('      this.setData({', '      this.setView({')
  );
};
