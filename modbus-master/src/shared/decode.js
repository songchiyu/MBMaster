// @ts-check
// 解码单一真相源：把原始 uint16 寄存器数组解码为数值。
// 规则：先以大端把每个寄存器展开成字节，再按字节序置换，最后用 DataView 大端读。
import { TYPES, PERMS } from './dataTypes.js';

/**
 * @param {number[]} regs  原始寄存器数组（每项 0..65535）
 * @param {number} off     起始寄存器下标
 * @param {string} type    见 dataTypes.TYPES
 * @param {string} [order] 字节序（见 dataTypes.PERMS），默认 ABCD
 * @returns {number}
 */
export function decode(regs, off, type, order = 'ABCD') {
  const t = TYPES[type];
  if (!t) throw new Error('未知数据类型: ' + type);
  const n = t.regs;

  if (n === 1) {
    const r = regs[off] & 0xFFFF;
    const dv = new DataView(new Uint8Array([(r >> 8) & 0xFF, r & 0xFF]).buffer);
    return t.signed ? dv.getInt16(0, false) : dv.getUint16(0, false);
  }

  const bytes = new Uint8Array(n * 2);
  for (let i = 0; i < n; i++) {
    const r = regs[off + i] & 0xFFFF;
    bytes[2 * i] = (r >> 8) & 0xFF;
    bytes[2 * i + 1] = r & 0xFF;
  }

  const perm = (PERMS[n] && PERMS[n][order]) || PERMS[n].ABCD;
  const out = new Uint8Array(n * 2);
  for (let i = 0; i < n * 2; i++) out[i] = bytes[perm[i]];

  const dv = new DataView(out.buffer);
  switch (type) {
    case 'int32':   return dv.getInt32(0, false);
    case 'uint32':  return dv.getUint32(0, false);
    case 'float32': return dv.getFloat32(0, false);
    case 'int64':   return Number(dv.getBigInt64(0, false));
    case 'uint64':  return Number(dv.getBigUint64(0, false));
    case 'float64': return dv.getFloat64(0, false);
    default: throw new Error('暂不支持解码: ' + type);
  }
}
