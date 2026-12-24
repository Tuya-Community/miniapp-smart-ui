const parseSelector = require('postcss-selector-parser');

function collectEmptyClasses(selector, classes = new Set()) {
  parseSelector().astSync(selector).walkPseudos(pseudo => {
    if (pseudo.value !== ':empty') return;
    let subject = pseudo;
    while ([':not', ':is', ':where', ':matches', ':-webkit-any'].includes(subject.parent.parent?.value)) {
      subject = subject.parent.parent;
    }
    const { nodes } = subject.parent;
    const index = nodes.indexOf(subject);
    const start = nodes.slice(0, index).findLastIndex(node => node.type === 'combinator') + 1;
    const end = nodes.findIndex((node, position) => position > index && node.type === 'combinator');
    for (const node of nodes.slice(start, end === -1 ? undefined : end)) {
      if (node.type === 'class') classes.add(node.value);
    }
  });
  return classes;
}

module.exports = { collectEmptyClasses };
