import assert from 'assert';

import { BitstreamReader, ParserContext, createManualCompatibilityHooks } from '../src/index.js';
import { parseStructure } from '../src/runtime/operations.js';
import * as v3c from '../src/generated/v3c.js';

function parseNal(bytes) {
  const structures = [];
  const elements = [];
  const reader = new BitstreamReader(Uint8Array.from(bytes));
  const hooks = createManualCompatibilityHooks({
    beforeStructureParse: (model, _state, _ctx, args) => structures.push([model.name, args]),
    onSyntaxElementWritten: ({ name, value }) => elements.push([name, value]),
  });
  const ctx = new ParserContext(reader, hooks);
  v3c.structureParsers.nal_unit(ctx, bytes.length);
  assert.strictEqual(reader.position(), bytes.length * 8);
  return { structures, elements };
}

for (const type of [43, 44, 45, 46]) {
  // Extended registered payload type, followed by a second, empty SEI message.
  const bytes = [type * 2, 1, 68, 4, 255, 1, 0xaa, 0xbb, 6, 0, 0x80];
  const { structures, elements } = parseNal(bytes);
  assert.strictEqual(structures.filter(([name]) => name === 'sei_message').length, 2);
  assert(structures.some(([name, args]) =>
    name === 'vpcc_registered_sei_payload' && args[0] === 256 && args[1] === 2));
  assert.deepStrictEqual(elements.filter(([name]) => name === 'reserved_message_payload_byte')
    .map(([, value]) => value), [0xaa, 0xbb]);
  assert.strictEqual(elements.filter(([name]) => name === 'rbsp_stop_one_bit').length, 1);
}

assert.throws(() => parseNal([86, 1, 68, 4, 255, 1, 0xaa, 0x80]), RangeError);
assert.throws(() => parseNal([86, 1, 6, 0, 0x00]), RangeError);

// An atlas adaptation parameter set must consume its whole NAL unit.
parseNal([0x5e, 1, 0xa0]);
assert.throws(() => parseNal([0x5e, 1, 0xa0, 0x80]), /under-consumed/);

const extension = parseNal([86, 1, 6, 1, 0xa8, 0x80]);
assert(extension.elements.some(([name, value]) => name === 'sp_reserved_payload_extension_data' && value === 10));

const reader = new BitstreamReader(Uint8Array.from([0x3f, 0xf8, 0, 0, 0, 0, 0, 0]));
const state = {};
parseStructure({ name: 'float64', args: [], elements: [
  { name: 'value', descriptor: 'fl', argument: 64, fixedValue: null },
] }, state, new ParserContext(reader));
assert.strictEqual(state.value, 1.5);
console.log('SEI parsing checks passed');
