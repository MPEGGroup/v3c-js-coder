import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import { outputPathForBitstream, writeSampleStreamV3CFile } from '../app/parse_v3c_sample_stream.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const fixturePath = path.resolve(__dirname, '..', '..', 'conformance_bitstream', 'CB01.bit');
const baselinePath = path.resolve(__dirname, '..', '..', 'conformance_bitstream', 'CB01.bit.txt');

function normalize(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s*\/\*.*?\*\//g, '').replace(/\s+$/g, ''))
    .filter((line) => line.length > 0)
    .join('\n');
}

function run() {
  const tempDir = fs.mkdtempSync(path.resolve(__dirname, 'cb01-print-file-'));
  const tempFixturePath = path.join(tempDir, 'CB01.bit');
  const siblingOutputPath = outputPathForBitstream(tempFixturePath);
  const customOutputPath = path.join(tempDir, 'custom-output.txt');
  const baseline = fs.readFileSync(baselinePath, 'utf8');

  try {
    fs.copyFileSync(fixturePath, tempFixturePath);
    const siblingWrittenPath = writeSampleStreamV3CFile(tempFixturePath);
    assert.strictEqual(siblingWrittenPath, siblingOutputPath, 'Unexpected sibling output path from file-writing workflow');
    assert.ok(fs.existsSync(siblingOutputPath), 'Expected sibling .txt output file to be created');

    const siblingOutput = fs.readFileSync(siblingOutputPath, 'utf8');
    assert.strictEqual(normalize(siblingOutput), normalize(baseline), 'Detailed CB01 JS sibling file output diverges from baseline');

    const customWrittenPath = writeSampleStreamV3CFile(tempFixturePath, customOutputPath);
    assert.strictEqual(customWrittenPath, customOutputPath, 'Unexpected custom output path from file-writing workflow');
    assert.ok(fs.existsSync(customOutputPath), 'Expected custom output file to be created');

    const customOutput = fs.readFileSync(customOutputPath, 'utf8');
    assert.strictEqual(normalize(customOutput), normalize(baseline), 'Detailed CB01 JS custom file output diverges from baseline');
    console.log('CB01 print-file checks passed');
  } finally {
    if (fs.existsSync(tempDir)) {
      for (const entry of fs.readdirSync(tempDir)) {
        fs.unlinkSync(path.join(tempDir, entry));
      }
      fs.rmdirSync(tempDir);
    }
  }
}

run();
