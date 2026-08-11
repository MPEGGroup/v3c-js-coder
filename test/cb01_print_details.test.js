import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import { renderSampleStreamV3C } from '../app/parse_v3c_sample_stream.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const fixturePath = path.resolve(__dirname, '..', '..', 'conformance_bitstream', 'CB01.bit');
const baselinePath = path.resolve(__dirname, '..', '..', 'conformance_bitstream', 'CB01.bit.txt');
const outputPath = path.resolve(__dirname, 'cb01_js_print.txt');

function normalize(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s*\/\*.*?\*\//g, '').replace(/\s+$/g, ''))
    .filter((line) => line.length > 0)
    .join('\n');
}

function run() {
  const fixture = fs.readFileSync(fixturePath);
  const baseline = fs.readFileSync(baselinePath, 'utf8');
  const output = renderSampleStreamV3C(new Uint8Array(fixture));

  fs.writeFileSync(outputPath, output, 'utf8');

  assert.strictEqual(normalize(output), normalize(baseline), 'Detailed CB01 JS printout diverges from baseline');
  console.log('CB01 detailed print checks passed');
}

run();
