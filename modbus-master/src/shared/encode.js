// @ts-check
// 编码：decode 的严格逆运算。把数值编码回 n 个 uint16 寄存器。
// 用于写入（FC06/FC16）以及解码层的往返自测。
import { TYPES, PERMS } from './dataTypes.js';

/**
 * @param {number} value
 * @param {string} type
 * @param {string} [order]
 * @returns {number[]} 长度为 TYPES[type].regs 的 uint16 数组
 */
export function encode(value, type, order = 'ABCD') {
  const t = TYPES[type];
  if (!t) throw new Error('未知数据类型: ' + type);
  const n = t.regs;

  const out = new Uint8Array(n * 2);
  const dv = new DataView(out.buffer);
  switch (type) {
    case 'int16':   dv.setInt16(0, value | 0, false); break;
    case 'uint16':  dv.setUint16(0, value >>> 0, false); break;
    case 'int32':   dv.setInt32(0, value | 0, false); break;
    case 'uint32':  dv.setUint32(0, value >>> 0, false); break;
    case 'float32': dv.setFloat32(0, value, false); break;
    case 'int64':   dv.setBigInt64(0, BigInt(value), false); break;
    case 'uint64':  dv.setBigUint64(0, BigInt(value), false); break;
    case 'float64': dv.setFloat64(0, value, false); break;
    default: throw new Error('暂不支持编码: ' + type);
  }

  if (n === 1) return [(out[0] << 8) | out[1]];

  // out 现在是 ABCD（大端）字节，按字节序置换到目标布局
  const perm = (PERMS[n] && PERMS[n][order]) || PERMS[n].ABCD;
  const abcd = out.slice();
  const ordered = new Uint8Array(n * 2);
  for (let i = 0; i < n * 2; i++) ordered[perm[i]] = abcd[i];

  const regs = new Array(n);
  for (let i = 0; i < n; i++) regs[i] = ((ordered[2 * i] << 8) | ordered[2 * i + 1]) & 0xFFFF;
  return regs;
}
