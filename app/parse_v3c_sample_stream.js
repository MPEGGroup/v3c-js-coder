import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import { BitstreamReader, ParserContext, createManualCompatibilityHooks } from '../src/index.js';
import * as v3c from '../src/generated/v3c.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Enumeration value-to-comment mappings extracted from C++ generated code
const ENUM_COMMENTS = {
  // VUT (V3C Unit Type)
  'vuh_unit_type': {
    0: 'V3C_VPS', 1: 'V3C_AD', 2: 'V3C_OVD', 3: 'V3C_GVD', 4: 'V3C_AVD',
    5: 'V3C_PVD', 6: 'V3C_CAD', 7: 'V3C_BMD', 8: 'V3C_ADD',
  },

  // CGI (Codec Group Idc)
  'ptl_profile_codec_group_idc': {
    0: 'AVC Progressive High', 1: 'HEVC Main 10', 2: 'HEVC Main 4:4:4 10',
    3: 'VVC Main 10', 4: 'HEVC Main', 127: 'MP4RA',
  },

  // TSI (Profile Toolset Idc)
  'ptl_profile_toolset_idc': {
    0: 'V-PCC Basic', 1: 'V-PCC Extended', 2: 'V-PCC GS',
    64: 'MIV Main', 65: 'MIV Extended', 66: 'MIV Geometry Absent',
    67: 'MIV 2', 68: 'MIV Simple MPI',
    128: 'V-DMC Toolset 0', 129: 'V-DMC Toolset 1',
  },

  // MDI (Max Decodes Idc)
  'ptl_max_decodes_idc': {
    0: 'max 1', 1: 'max 2', 2: 'max 3', 3: 'max 4', 4: 'max 6', 5: 'max 12', 6: 'max 16',
    7: 'max 24', 8: 'max 32', 15: 'unconstrained',
  },

  // LI (Level Idc)
  'ptl_level_idc': {
    30: 'Level 1.0', 33: 'Level 1.1', 45: 'Level 1.5', 60: 'Level 2.0', 63: 'Level 2.1',
    66: 'Level 2.2', 75: 'Level 2.5', 90: 'Level 3.0', 93: 'Level 3.1', 96: 'Level 3.2',
    105: 'Level 3.5', 120: 'Level 4.0', 123: 'Level 4.1', 126: 'Level 4.2', 135: 'Level 4.5',
    255: 'Level 8.5',
  },

  // NAL (NAL Unit Type)
  'nal_unit_type': {
    0: 'NAL_TRAIL_N', 1: 'NAL_TRAIL_R', 2: 'NAL_TSA_N', 3: 'NAL_TSA_R',
    4: 'NAL_STSA_N', 5: 'NAL_STSA_R', 6: 'NAL_RADL_N', 7: 'NAL_RADL_R',
    8: 'NAL_RASL_N', 9: 'NAL_RASL_R', 10: 'NAL_SKIP_N', 11: 'NAL_SKIP_R',
    12: 'NAL_RSV_ACL_N12', 13: 'NAL_RSV_ACL_R13', 14: 'NAL_RSV_ACL_N14', 15: 'NAL_RSV_ACL_R15',
    16: 'NAL_BLA_W_LP', 17: 'NAL_BLA_W_RADL', 18: 'NAL_BLA_N_LP',
    19: 'NAL_GBLA_W_LP', 20: 'NAL_GBLA_W_RADL', 21: 'NAL_GBLA_N_LP',
    22: 'NAL_IDR_W_RADL', 23: 'NAL_IDR_N_LP', 24: 'NAL_GIDR_W_RADL', 25: 'NAL_GIDR_N_LP',
    26: 'NAL_CRA', 27: 'NAL_GCRA', 28: 'NAL_RSV_IRAP_ACL_28', 29: 'NAL_RSV_IRAP_ACL_29',
    30: 'NAL_RSV_ACL_30', 31: 'NAL_RSV_ACL_31', 32: 'NAL_RSV_ACL_32', 33: 'NAL_RSV_ACL_33',
    34: 'NAL_RSV_ACL_34', 35: 'NAL_RSV_ACL_35',
    36: 'NAL_ASPS', 37: 'NAL_AFPS', 38: 'NAL_AUD', 39: 'NAL_V3C_AUD',
    40: 'NAL_EOS', 41: 'NAL_EOB', 42: 'NAL_FD',
    43: 'NAL_PREFIX_NSEI', 44: 'NAL_SUFFIX_NSEI', 45: 'NAL_PREFIX_ESEI', 46: 'NAL_SUFFIX_ESEI',
    47: 'NAL_AAPS', 48: 'NAL_CASPS', 49: 'NAL_CAF_IDR', 50: 'NAL_CAF_TRAIL',
    51: 'NAL_RSV_NACL_51', 52: 'NAL_RSV_NACL_52', 53: 'NAL_RSV_NACL_53',
    54: 'NAL_RSV_NACL_54', 55: 'NAL_RSV_NACL_55',
    56: 'NAL_UNSPEC_56', 57: 'NAL_UNSPEC_57', 58: 'NAL_UNSPEC_58', 59: 'NAL_UNSPEC_59',
    60: 'NAL_UNSPEC_60', 61: 'NAL_UNSPEC_61', 62: 'NAL_UNSPEC_62', 63: 'NAL_UNSPEC_63',
  },

  // ATH (Atlas Tile Header Type)
  'ath_type': {
    0: 'P_TILE', 1: 'I_TILE', 2: 'SKIP_TILE',
  },

  // ATI (Attribute Type Id)
  'ai_attribute_type_id': {
    0: 'ATTR_TEXTURE', 1: 'ATTR_MATERIAL_ID', 2: 'ATTR_TRANSPARENCY',
    3: 'ATTR_REFLECTANCE', 4: 'ATTR_NORMAL', 15: 'ATTR_UNSPECIFIED',
  },
  'pin_attribute_type_id': {
    0: 'ATTR_TEXTURE', 1: 'ATTR_MATERIAL_ID', 2: 'ATTR_TRANSPARENCY',
    3: 'ATTR_REFLECTANCE', 4: 'ATTR_NORMAL', 15: 'ATTR_UNSPECIFIED',
  },

  // BNAL (Basemesh NAL Unit Type)
  'bmesh_nal_unit_type': {
    0: 'BNAL_TRAIL_N', 1: 'BNAL_TRAIL_R', 2: 'BNAL_TSA_N', 3: 'BNAL_TSA_R',
    4: 'BNAL_STSA_N', 5: 'BNAL_STSA_R', 6: 'BNAL_RADL_N', 7: 'BNAL_RADL_R',
    8: 'BNAL_RASL_N', 9: 'BNAL_RASL_R',
    10: 'BNAL_RSV_ACL_N10', 11: 'BNAL_RSV_ACL_R11', 12: 'BNAL_RSV_ACL_N12',
    13: 'BNAL_RSV_ACL_R13', 14: 'BNAL_RSV_ACL_N14', 15: 'BNAL_RSV_ACL_R15',
    16: 'BNAL_BLA_W_LP', 17: 'BNAL_BLA_W_RADL', 18: 'BNAL_BLA_N_LP',
    19: 'BNAL_RSV_IRAP_ACL_19',
    20: 'BNAL_IDR_N_LP',
    21: 'BNAL_RSV_IRAP_ACL_21', 22: 'BNAL_RSV_IRAP_ACL_22', 23: 'BNAL_RSV_IRAP_ACL_23',
    24: 'BNAL_RSV_ACL_24', 25: 'BNAL_RSV_ACL_25', 26: 'BNAL_RSV_ACL_26',
    27: 'BNAL_RSV_ACL_27', 28: 'BNAL_RSV_ACL_28', 29: 'BNAL_RSV_ACL_29',
    30: 'BNAL_BMSPS', 31: 'BNAL_BMFPS', 32: 'BNAL_AUD',
    33: 'BNAL_EOS', 34: 'BNAL_EOB',
  },

  // BSTYPE (Basemesh Submesh Type)
  'bmsh_type': {
    0: 'P_SUBMESH', 1: 'I_SUBMESH', 2: 'SKIP_SUBMESH',
  },

  // DNAL (Displacement NAL Unit Type)
  'displ_nal_unit_type': {
    0: 'DNAL_TRAIL_N', 1: 'DNAL_TRAIL_R', 2: 'DNAL_TSA_N', 3: 'DNAL_TSA_R',
    4: 'DNAL_STSA_N', 5: 'DNAL_STSA_R', 6: 'DNAL_RADL_N', 7: 'DNAL_RADL_R',
    8: 'DNAL_RASL_N', 9: 'DNAL_RASL_R',
    10: 'DNAL_RSV_ACL_N10', 11: 'DNAL_RSV_ACL_R11', 12: 'DNAL_RSV_ACL_N12',
    13: 'DNAL_RSV_ACL_R13', 14: 'DNAL_RSV_ACL_N14', 15: 'DNAL_RSV_ACL_R15',
    16: 'DNAL_BLA_W_LP', 17: 'DNAL_BLA_W_RADL', 18: 'DNAL_BLA_N_LP',
    19: 'DNAL_RSV_IRAP_ACL_19',
    20: 'DNAL_IDR_N_LP',
    21: 'DNAL_RSV_IRAP_ACL_21', 22: 'DNAL_RSV_IRAP_ACL_22', 23: 'DNAL_RSV_IRAP_ACL_23',
    24: 'DNAL_RSV_ACL_24', 25: 'DNAL_RSV_ACL_25', 26: 'DNAL_RSV_ACL_26',
    27: 'DNAL_RSV_ACL_27', 28: 'DNAL_RSV_ACL_28', 29: 'DNAL_RSV_ACL_29',
    30: 'DNAL_DSPS', 31: 'DNAL_DFPS', 32: 'DNAL_AUD',
    33: 'DNAL_EOS', 34: 'DNAL_EOB',
  },

  // VPVE attribute type
  'vpve_bmesh_attribute_type': {
    5: 'ATTR_TEXCOORD', 6: 'ATTR_FACEGROUP_ID',
  },

  // APM (Atlas Patch Mode)
  'atdu_patch_mode': {
    0: 'I_INTRA, P_SKIP', 1: 'I_RAW, P_MERGE', 2: 'I_EOM, P_INTER',
    3: 'P_INTRA', 4: 'P_RAW', 5: 'P_EOM', 14: 'I_END, P_END',
  },

  // FPO (Frame/Patch Orientation)
  'pdu_orientation_index': {
    0: 'FPO_NULL', 1: 'FPO_MROT270, FPO_SWAP', 2: 'FPO_ROT90', 3: 'FPO_ROT180',
    4: 'FPO_ROT270', 5: 'FPO_MIRROR', 6: 'FPO_MROT90', 7: 'FPO_MROT180',
  },
};

function padNumber(value, width) {
  const text = String(value);
  return text.length >= width ? text : '0'.repeat(width - text.length) + text;
}

function formatBitPosition(bitPosition) {
  const byteOffset = Math.floor(bitPosition / 8);
  const bitOffset = bitPosition % 8;
  return `${padNumber(byteOffset, 8)}.${bitOffset}`;
}

function formatFloat32Shortest(value) {
  const target = Math.fround(value);

  for (let precision = 1; precision <= 9; precision += 1) {
    const text = target.toPrecision(precision);
    if (Math.fround(Number(text)) === target) {
      // Use C++ %g-style notation: scientific when exponent < -4
      const exp = target === 0 ? 0 : Math.floor(Math.log10(Math.abs(target)));
      if (exp < -4) {
        return target.toExponential(precision - 1)
          .replace(/(\.\d*?[1-9])0+(e|$)/i, '$1$2')
          .replace(/\.0+(e|$)/i, '$1')
          .replace(/e\+/i, 'e')
          .replace(/e(-?)0*(\d+)$/i, (_, sign, digits) => `e${sign}${digits.padStart(2, '0')}`);
      }
      return text
        .replace(/(\.\d*?[1-9])0+(e|$)/i, '$1$2')
        .replace(/\.0+(e|$)/i, '$1')
        .replace(/e\+/i, 'e');
    }
  }

  return target.toString();
}

function formatValue(value, name = '', element = null) {
  if (typeof value === 'bigint') {
    return value.toString();
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return String(value);
    }

    if (Number.isInteger(value)) {
      const stringValue = String(value);

      // Add enumeration comment if available
      if (name && ENUM_COMMENTS[name] && ENUM_COMMENTS[name][value] !== undefined) {
        return `${stringValue} /* ${ENUM_COMMENTS[name][value]} */`;
      }

      return stringValue;
    }

    const rounded = Object.is(value, -0) ? 0 : value;
    if (element && element.descriptor === 'fl' && element.argument === 32) {
      return formatFloat32Shortest(rounded);
    }

    if (element && element.descriptor === 'fl') {
      return String(rounded);
    }

    return rounded.toFixed(8).replace(/0+$/, '').replace(/\.$/, '');
  }

  if (value === null || value === undefined) {
    return 'null';
  }

  return String(value);
}

function formatArguments(args) {
  if (!args || args.length === 0) {
    return '';
  }

  return args.map((value) => formatValue(value)).join(', ');
}

function formatElementName(name, subscripts) {
  if (!subscripts || subscripts.length === 0) {
    return name;
  }

  return `${name}${subscripts.map((index) => `[ ${index} ]`).join('')}`;
}

function formatBitDepthComment(detail) {
  if (!detail || !detail.element) {
    return '';
  }

  const consumedBits = detail.endBit - detail.startBit;
  if (consumedBits <= 0) {
    return '';
  }

  if ((detail.element.descriptor === 'u' && detail.element.argument === 'v') || detail.element.hasBitDepth) {
    return `    /* bit depth: ${consumedBits} */`;
  }

  return '';
}

export function renderSampleStreamV3C(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const reader = new BitstreamReader(bytes);
  const lines = [];
  let depth = 0;

  const hooks = createManualCompatibilityHooks({
    beforeStructureParse: (model, _state, ctx, args) => {
      lines.push(`${formatBitPosition(ctx.reader.position())}: ${'    '.repeat(depth)}${model.name}(${formatArguments(args)}) {`);
      depth += 1;
    },
    afterStructureParse: (model, _state, ctx) => {
      depth = depth > 0 ? depth - 1 : 0;
      lines.push(`${formatBitPosition(ctx.reader.position())}: ${'    '.repeat(depth)}} // ${model.name}`);
    },
    onSyntaxElementWritten: (detail) => {
      if (detail.endBit <= detail.startBit) {
        return;
      }

      lines.push(
        `${formatBitPosition(detail.startBit)}: ${'    '.repeat(depth)}${formatElementName(detail.name, detail.subscripts)} = ${formatValue(detail.value, detail.name, detail.element)}${formatBitDepthComment(detail)}`,
      );
    },
    onVideoSubBitstream: (ctx, payloadBytes) => {
      const payloadSize = Math.max(0, Number(payloadBytes || 0));
      const skipBits = payloadSize * 8;
      lines.push(
        `${formatBitPosition(ctx.reader.position())}: ${'    '.repeat(depth)}video_sub_bitstream( )    /* skip bits: ${skipBits} */`,
      );
      ctx.reader.seek(ctx.reader.position() + skipBits);
      return null;
    },
    onEmbeddedExternalData: (ctx, skipBits) => {
      lines.push(
        `${formatBitPosition(ctx.reader.position())}: ${'    '.repeat(depth)}embedded_external_data_bit[ i ]    /* skip bits: ${skipBits} */`,
      );
      ctx.reader.seek(ctx.reader.position() + skipBits);
    },
    onDisplRbspSkip: (ctx, skipBits) => {
      lines.push(
        `${formatBitPosition(ctx.reader.position())}: ${'    '.repeat(depth)}rbsp_byte[ i ]    /* skip bits: ${skipBits} */`,
      );
    },
  });

  const ctx = new ParserContext(reader, hooks);
  v3c.structureParsers.sample_stream_v3c_header(ctx);

  while (reader.position() < bytes.length * 8) {
    v3c.structureParsers.sample_stream_v3c_unit(ctx);
  }

  return lines.join('\n') + '\n';
}

export function outputPathForBitstream(inputPath) {
  return `${inputPath}.txt`;
}

export function writeSampleStreamV3CFile(inputPath, outputPath = outputPathForBitstream(inputPath)) {
  const buffer = fs.readFileSync(inputPath);
  const output = renderSampleStreamV3C(new Uint8Array(buffer));
  fs.writeFileSync(outputPath, output, 'utf8');
  return outputPath;
}

function main(argv) {
  if (argv.length !== 3 && argv.length !== 4) {
    console.error('Usage: node app/parse_v3c_sample_stream.js BITSTREAM_FILE [OUTPUT_FILE]');
    return 1;
  }

  const inputPath = path.resolve(__dirname, '..', argv[2]);
  const outputPath = argv.length === 4
    ? path.resolve(process.cwd(), argv[3])
    : outputPathForBitstream(inputPath);
  writeSampleStreamV3CFile(inputPath, outputPath);
  process.stdout.write(fs.readFileSync(outputPath, 'utf8'));
  return 0;
}

if (process.argv[1] === __filename) {
  process.exitCode = main(process.argv);
}
