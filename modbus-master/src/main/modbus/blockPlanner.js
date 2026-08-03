// @ts-check
// 读块规划：把若干"点位"（寄存器/线圈范围）合并成最优读块。
// 按 (slaveId, fc) 分组 → 排序 → 贪心合并（间隙容忍 + 长度上限）。
// 解决老手机版 computeGroups 的缺陷：稀疏点位不会白读几百个寄存器，且真正按从站分组。

const MAX_REGS = 125;     // FC03/FC04 单次最多寄存器数
const MAX_BITS = 2000;    // FC01/FC02 单次最多线圈/离散输入数

/**
 * @param {{id:string, slaveId:number, fc:number, addr:number, span:number}[]} points
 * @param {{gapTolerance?:number}} [opts]
 * @returns {{id:string, slaveId:number, fc:number, start:number, count:number, memberIds:string[]}[]}
 */
export function planBlocks(points, opts = {}) {
  const gap = opts.gapTolerance ?? 8;
  const groups = new Map(); // key: slaveId|fc
  for (const p of points) {
    const key = `${p.slaveId}|${p.fc}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }

  const blocks = [];
  for (const [, list] of groups) {
    list.sort((a, b) => a.addr - b.addr);
    const isBit = (list[0].fc === 1 || list[0].fc === 2);
    const maxCount = isBit ? MAX_BITS : MAX_REGS;

    let cur = null;
    for (const p of list) {
      const end = p.addr + p.span; // 半开区间 [addr, end)
      if (!cur) {
        cur = { slaveId: p.slaveId, fc: p.fc, start: p.addr, end, memberIds: [p.id] };
        continue;
      }
      const gapToNext = p.addr - cur.end;
      const mergedCount = end - cur.start;
      if (gapToNext <= gap && mergedCount <= maxCount) {
        cur.end = end;
        cur.memberIds.push(p.id);
      } else {
        blocks.push(finalize(cur));
        cur = { slaveId: p.slaveId, fc: p.fc, start: p.addr, end, memberIds: [p.id] };
      }
    }
    if (cur) blocks.push(finalize(cur));
  }
  return blocks;
}

function finalize(b) {
  return {
    id: `blk_${b.slaveId}_${b.fc}_${b.start}`,
    slaveId: b.slaveId,
    fc: b.fc,
    start: b.start,
    count: b.end - b.start,
    memberIds: b.memberIds,
  };
}
