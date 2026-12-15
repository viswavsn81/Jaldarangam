// Extracts a pure module from index.html (between /*@module name*/ and
// /*@end name*/) and evaluates it in an isolated context, so the single-file
// app stays build-free while its logic stays testable in Node.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const html = readFileSync(fileURLToPath(new URL('../index.html', import.meta.url)), 'utf8');

export function loadModule(name, exportName, deps = {}) {
  const re = new RegExp(`/\\*@module ${name}\\*/([\\s\\S]*?)/\\*@end ${name}\\*/`);
  const m = html.match(re);
  if (!m) throw new Error(`module ${name} not found in index.html`);
  const ctx = vm.createContext({ ...deps });
  return vm.runInContext(`${m[1]}\n;${exportName}`, ctx, { filename: `index.html#${name}` });
}
