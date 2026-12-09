// Run the official Khronos glTF Validator (npm package gltf-validator, Apache-2.0) on one GLB and
// print a short JSON summary for scripts/wardrobe_native.py --khronos.
//
//     node scripts/wardrobe_khronos.mjs <file.glb>
//
// Optional: the package is not part of the repository. Install it locally (into node_modules/,
// which git ignores) with:  npm install --prefix . --no-save --no-package-lock gltf-validator
// Without it this prints {"available": false, ...} and exits 0, and the built-in checks are used.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const say = (o) => process.stdout.write(JSON.stringify(o) + '\n');
let validator;
try {
  validator = createRequire(join(root, 'package.json'))('gltf-validator');
} catch {
  say({ available: false, note: 'Khronos glTF Validator not installed (npm install --prefix . --no-save --no-package-lock gltf-validator)' });
  process.exit(0);
}
const file = process.argv[2];
if (!file) { say({ available: false, note: 'no file given' }); process.exit(0); }
const pick = (m) => ({ code: m.code, message: m.message, pointer: m.pointer || '' });
try {
  const report = await validator.validateBytes(new Uint8Array(readFileSync(file)), {
    uri: file,
    maxIssues: 500,
    // A GLB for the Wardrobe must be self-contained: never read files beside it.
    externalResourceFunction: () => Promise.reject(new Error('external files are not read')),
  });
  const messages = report.issues?.messages || [];
  say({
    available: true,
    version: validator.version(),
    errors: messages.filter((m) => m.severity === 0).map(pick),
    warnings: messages.filter((m) => m.severity === 1).map(pick),
    infos: messages.filter((m) => m.severity >= 2).length,
  });
} catch (err) {
  say({ available: true, version: validator.version(), errors: [{ code: 'UNREADABLE', message: String(err).slice(0, 300), pointer: '' }], warnings: [], infos: 0 });
}
