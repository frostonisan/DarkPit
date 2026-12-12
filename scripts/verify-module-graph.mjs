import { readdir, readFile } from 'node:fs/promises';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';
import traverseModule from '@babel/traverse';

const traverse = traverseModule.default || traverseModule;
export async function readModuleGraph(directory) {
  const root = resolve(directory), graph = new Map(), writes = [];
  async function visitDirectory(path) {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const file = resolve(path, entry.name);
      if (entry.isDirectory()) await visitDirectory(file);
      else if (file.endsWith('.js')) graph.set(file, []);
    }
  }
  await visitDirectory(root);
  const label = file => relative(root, file).replaceAll('\\', '/');
  for (const [file, edges] of graph) {
    const ast = parse(await readFile(file, 'utf8'), { sourceType: 'module' });
    const add = (node, kind) => {
      if (node?.type !== 'StringLiteral' || !node.value.startsWith('.')) return;
      const target = resolve(dirname(file), node.value.split(/[?#]/)[0]);
      if (!graph.has(target)) throw new Error(`Missing module: ${label(file)} -> ${node.value}`);
      edges.push({ target, kind });
    };
    traverse(ast, {
      ImportDeclaration(path) {
        add(path.node.source, 'static');
        for (const specifier of path.node.specifiers) {
          const binding = path.scope.getBinding(specifier.local.name);
          for (const violation of binding?.constantViolations || []) {
            writes.push(`${label(file)}:${violation.node.loc.start.line}: ${specifier.local.name}`);
          }
        }
      },
      ExportNamedDeclaration({ node }) { add(node.source, 'reexport'); },
      ExportAllDeclaration({ node }) { add(node.source, 'reexport'); },
      CallExpression({ node }) { if (node.callee.type === 'Import') add(node.arguments[0], 'dynamic'); },
      ImportExpression({ node }) { add(node.source, 'dynamic'); },
    });
  }
  if (writes.length) throw new Error(`Assignment to imported bindings:\n${writes.join('\n')}`);
  return graph;
}

export function findModuleCycles(graph) {
  const indices = new Map(), lows = new Map(), active = new Set(), stack = [], cycles = [];
  let serial = 0;
  function visit(file) {
    indices.set(file, serial); lows.set(file, serial++); active.add(file); stack.push(file);
    for (const { target } of graph.get(file)) {
      if (!indices.has(target)) { visit(target); lows.set(file, Math.min(lows.get(file), lows.get(target))); }
      else if (active.has(target)) lows.set(file, Math.min(lows.get(file), indices.get(target)));
    }
    if (indices.get(file) !== lows.get(file)) return;
    const group = []; let member;
    do { member = stack.pop(); active.delete(member); group.push(member); } while (member !== file);
    if (group.length > 1 || graph.get(file).some(edge => edge.target === file)) cycles.push(group);
  }
  for (const file of graph.keys()) if (!indices.has(file)) visit(file);
  return cycles;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(process.argv[2] || fileURLToPath(new URL('../docs/js', import.meta.url)));
  const graph = await readModuleGraph(root), cycles = findModuleCycles(graph);
  if (cycles.length) {
    for (const group of cycles) console.error('Circular module group:\n  ' + group
      .map(file => relative(root, file).replaceAll('\\', '/')).sort().join('\n  '));
    process.exitCode = 1;
  } else console.log(`Module graph: ${graph.size} modules, no cycles (static imports, reexports and literal dynamic imports).`);
}
