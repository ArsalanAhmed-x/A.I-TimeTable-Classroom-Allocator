import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const engineDir = path.resolve(__dirname, '../js/engine');

test('No file in js/engine/ imports UI code or touches document/window/localStorage', () => {
  const files = fs.readdirSync(engineDir).filter((file) => file.endsWith('.js'));
  assert.ok(files.length >= 6, 'Expected all 6 engine files in js/engine/');

  const forbiddenPatterns = [
    { name: 'document reference', regex: /\bdocument\b/ },
    { name: 'window reference', regex: /\bwindow\b/ },
    { name: 'localStorage reference', regex: /\blocalStorage\b/ },
    { name: 'UI import', regex: /from\s+['"][^'"]*ui\//i },
  ];

  for (const file of files) {
    const content = fs.readFileSync(path.join(engineDir, file), 'utf8');
    // Strip single-line comments so explanatory comments never trigger false positives.
    const codeOnly = content.replace(/\/\/.*$/gm, '');
    for (const rule of forbiddenPatterns) {
      assert.equal(
        rule.regex.test(codeOnly),
        false,
        `Engine file ${file} must not contain a ${rule.name}.`
      );
    }
  }
});
