function patch({ change }) {
  change('picker-column/index.ts', s =>
    s
      .replace(/const compIdList: string\[\] = \[\];\nconst getId = \(\) => \{[\s\S]+?^\};\n\n/m, '')
      .replace('    isDestroy: false,\n', '')
      .replace('      instanceId: getId(),\n', '')
      .replace('  destroyed() {\n    this.setData({\n      isDestroy: true,\n    });\n  },\n', '')
  );
}

module.exports = { patch, fields: ['lynxOffset', 'lynxRows', 'lynxTextColor', 'lynxTextWeight'] };
