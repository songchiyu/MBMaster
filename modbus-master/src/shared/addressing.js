// @ts-check
// Modbus 地址表示法：0基 vs 1基（4xxxx 等）
// FC1 线圈(0xxxx) / FC2 离散输入(1xxxx) / FC3 输入寄存器(3xxxx) / FC4 保持寄存器(4xxxx)

/** @type {Record<number,{prefix:string,name:string,kind:'bit'|'reg'}>} */
export const FC_AREA = {
  1: { prefix: '0', name: '线圈',       kind: 'bit' },
  2: { prefix: '1', name: '离散输入',   kind: 'bit' },
  3: { prefix: '3', name: '输入寄存器', kind: 'reg' },
  4: { prefix: '4', name: '保持寄存器', kind: 'reg' },
};

/** 0基地址 → 显示地址（如 40001） */
export function displayAddr(fc, addr0) {
  const a = FC_AREA[fc];
  if (!a) return String(addr0);
  return a.prefix + String(addr0 + 1).padStart(4, '0');
}

/** 显示地址（如 '40001' / '41234'） → { fc, addr0 }；解析失败返回 null */
export function parseDisplay(s) {
  const m = /^\s*([0134])(\d{4,5})\s*$/.exec(String(s));
  if (!m) return null;
  const p = m[1];
  const num = parseInt(m[2], 10);
  const fc = { '0': 1, '1': 2, '3': 3, '4': 4 }[p];
  return { fc, addr0: num - 1 };
}

/** 给定区域类型，返回应使用的读功能码 */
export function readFc(kind) {
  return kind === 'bit' ? 2 : 4; // 离散输入 FC2 / 输入寄存器 FC4
}
