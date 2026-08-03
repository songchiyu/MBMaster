// @ts-check
// 数据类型与字节序定义 —— 解码层的"字典"
// 铁律：DataView 永远用 big-endian(false) 读；Swapped 只体现在字节置换表里。

/** @type {Record<string,{regs:number,label:string,signed:boolean,bits:number}>} */
export const TYPES = {
  int16:   { regs: 1, label: '16位有符号整型', signed: true,  bits: 16 },
  uint16:  { regs: 1, label: '16位无符号整型', signed: false, bits: 16 },
  int32:   { regs: 2, label: '32位有符号整型', signed: true,  bits: 32 },
  uint32:  { regs: 2, label: '32位无符号整型', signed: false, bits: 32 },
  float32: { regs: 2, label: '32位浮点(float)', signed: true, bits: 32 },
  int64:   { regs: 4, label: '64位有符号整型', signed: true,  bits: 64 },
  uint64:  { regs: 4, label: '64位无符号整型', signed: false, bits: 64 },
  float64: { regs: 4, label: '64位浮点(double)', signed: true, bits: 64 },
};

// 源字节下标 → 目标位置 的置换表（ABCD = 大端原序）
// 2 寄存器 = 4 字节（float32 / int32）
export const PERMS = {
  2: {
    ABCD: [0, 1, 2, 3],
    CDAB: [2, 3, 0, 1], // 字交换（word-swap）
    BADC: [1, 0, 3, 2], // 字节交换（byte-swap）
    DCBA: [3, 2, 1, 0], // 完全反转
  },
  4: {
    ABCDEFGH: [0, 1, 2, 3, 4, 5, 6, 7],
    HGFEDCBA: [7, 6, 5, 4, 3, 2, 1, 0],
    BACDFEHG: [1, 0, 3, 2, 5, 4, 7, 6], // 每 16 位内部字节交换
    GHEFCDAB: [6, 7, 4, 5, 2, 3, 0, 1], // 双字交换
    DCBAHGFE: [3, 2, 1, 0, 7, 6, 5, 4], // 32 位两半交换
  },
};

// 按占用寄存器数给出可用字节序选项（UI 下拉用）
export const ORDERS_BY_REGS = {
  1: ['-'],
  2: ['ABCD', 'CDAB', 'BADC', 'DCBA'],
  4: ['ABCDEFGH', 'HGFEDCBA', 'BACDFEHG', 'GHEFCDAB', 'DCBAHGFE'],
};

export const TYPE_LIST = Object.keys(TYPES);
