import assert from 'assert';

import { BitstreamReader } from '../src/index.js';

// Bit positions of 2^31 and above (files over 256 MiB) must not wrap.
function run() {
  const byteOffset = 2 ** 28 + 4;
  const buffer = new Uint8Array(byteOffset + 8);
  buffer[byteOffset] = 0xa5;
  buffer[byteOffset + 1] = 0x01;

  const reader = new BitstreamReader(buffer);
  reader.seek(byteOffset * 8);

  assert.strictEqual(reader.readBits(8), 0xa5, 'Wrong byte read beyond 2^31 bit offset');
  assert.strictEqual(reader.position(), (byteOffset + 1) * 8);
  assert.strictEqual(reader.readUE(), 127, 'Wrong ue(v) read beyond 2^31 bit offset');
  console.log('Bitstream large offset checks passed');
}

run();
