import assert from 'assert';
    import fs from 'fs';
    import path from 'path';
    import { fileURLToPath } from 'url';

import { BitstreamReader, ParserContext, createManualCompatibilityHooks } from '../src/index.js';
import * as v3c from '../src/generated/v3c.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const fixturePath = path.resolve(__dirname, '..', '..', 'conformance_bitstream', 'CB01.bit');
const baselinePath = path.resolve(__dirname, '..', '..', 'conformance_bitstream', 'CB01.bit.txt');
const BASELINE_TOPLEVEL_PREFIX = ['sample_stream_v3c_header', 'sample_stream_v3c_unit'];
const REPLAY_SEQUENCE = ['sample_stream_v3c_header', 'sample_stream_v3c_unit', 'sample_stream_v3c_unit'];

function readBaselineText() {
  return fs.readFileSync(baselinePath, 'utf8');
}

function checkFixtureAvailable() {
  assert.ok(fs.existsSync(fixturePath), `Missing fixture: ${fixturePath}`);
  assert.ok(fs.existsSync(baselinePath), `Missing baseline: ${baselinePath}`);
  const baseline = readBaselineText();
  assert.ok(baseline.length > 0, 'Baseline text is empty');
}

function extractTopLevelStructureSequence(baseline) {
  const sequence = [];
  const pattern = /:\s*([A-Za-z0-9_]+)\(\)\s*\{/g;
  let match;

  while ((match = pattern.exec(baseline)) !== null) {
    sequence.push(match[1]);
  }

  return sequence;
}

function checkBaselineTopLevelPrefix() {
  const baseline = readBaselineText();
  const sequence = extractTopLevelStructureSequence(baseline);
  assert.ok(sequence.length >= BASELINE_TOPLEVEL_PREFIX.length, 'Baseline does not contain enough top-level structures');

  for (let i = 0; i < BASELINE_TOPLEVEL_PREFIX.length; i += 1) {
    assert.strictEqual(
      sequence[i],
      BASELINE_TOPLEVEL_PREFIX[i],
      `Unexpected baseline top-level structure at index ${i}`,
    );
  }

  const unitCount = sequence.filter((name) => name === 'sample_stream_v3c_unit').length;
  assert.ok(unitCount >= 2, 'Baseline does not contain enough top-level sample_stream_v3c_unit entries');
}

function checkGeneratedParsersCoverBaselinePrefix() {
  const baseline = readBaselineText();
  const sequence = extractTopLevelStructureSequence(baseline);
  const prefix = sequence.slice(0, 8);
  const available = prefix.filter((name) => typeof v3c.structureParsers[name] === 'function');

  assert.ok(available.length >= 2, 'Too few baseline prefix structures have generated parsers');
  assert.ok(
    available.includes('sample_stream_v3c_header') && available.includes('sample_stream_v3c_unit'),
    'Generated parsers do not cover expected CB01 prefix structures',
  );
}

function checkReplayFirstStructuresConsumeBits() {
  for (const structureName of REPLAY_SEQUENCE) {
    assert.ok(
      typeof v3c.structureParsers[structureName] === 'function',
      `Missing generated parser for ${structureName}`,
    );
  }

  const fixture = fs.readFileSync(fixturePath);
  const reader = new BitstreamReader(new Uint8Array(fixture));
  const hooks = createManualCompatibilityHooks({
    globalDefaults: {
      cb01_global_marker: 123,
    },
    beforeStructureParse: (_model, _state, structureCtx) => {
      const current = Object.prototype.hasOwnProperty.call(structureCtx.globals, 'cb01_parse_count')
        ? structureCtx.globals.cb01_parse_count
        : 0;
      structureCtx.globals.cb01_parse_count = current + 1;
    },
  });
  const ctx = new ParserContext(reader, hooks);
  const startBits = reader.position();
  const initialGlobalsRef = ctx.globals;
  assert.strictEqual(ctx.globals.cb01_global_marker, 123, 'Global defaults were not applied');

  const header = v3c.structureParsers.sample_stream_v3c_header(ctx);
  const afterHeaderBits = reader.position();
  const firstUnit = v3c.structureParsers.sample_stream_v3c_unit(ctx);
  const afterFirstUnitBits = reader.position();
  const secondUnit = v3c.structureParsers.sample_stream_v3c_unit(ctx);
  const afterSecondUnitBits = reader.position();

  assert.ok(afterHeaderBits > startBits, 'Header parser did not consume bits');
  assert.ok(afterFirstUnitBits > afterHeaderBits, 'First unit parser did not consume additional bits');
  assert.ok(afterSecondUnitBits > afterFirstUnitBits, 'Second unit parser did not consume additional bits');
  assert.ok(header && typeof header === 'object', 'Header parser did not return a structure instance');
  assert.ok(firstUnit && typeof firstUnit === 'object', 'Unit parser did not return a structure instance');
  assert.ok(secondUnit && typeof secondUnit === 'object', 'Second unit parser did not return a structure instance');
  assert.ok(header.state && typeof header.state === 'object', 'Header parsed state is missing');
  assert.ok(firstUnit.state && typeof firstUnit.state === 'object', 'Unit parsed state is missing');
  assert.ok(secondUnit.state && typeof secondUnit.state === 'object', 'Second unit parsed state is missing');
  assert.strictEqual(ctx.globals, initialGlobalsRef, 'Global state object changed across replay');
  assert.strictEqual(ctx.globals.cb01_global_marker, 123, 'Global default value did not persist');
  assert.ok(
    ctx.globals.cb01_parse_count >= REPLAY_SEQUENCE.length,
    'Global parse counter did not track replayed structures',
  );
}

function run() {
  checkFixtureAvailable();
  checkBaselineTopLevelPrefix();
  checkGeneratedParsersCoverBaselinePrefix();
  checkReplayFirstStructuresConsumeBits();
  console.log('CB01 smoke checks passed');
}

run();
