// @ts-check
// 工程数据模型（主进程 / 渲染进程共用）+ 品牌预设。
import { TYPES } from './dataTypes.js';

export const BRAND_PRESETS = {
  '腾控T9':        { kind: 'tcp', defaultOrder: 'ABCD', maxRegs: 100, timeoutMs: 3000, pollInterval: 1000 },
  '西门子200SMART': { kind: 'tcp', defaultOrder: 'ABCD', maxRegs: 120, timeoutMs: 3000, pollInterval: 1000 },
  '西门子300':      { kind: 'tcp', defaultOrder: 'ABCD', maxRegs: 100, timeoutMs: 3000, pollInterval: 1000 },
  '中控G3':         { kind: 'tcp', defaultOrder: 'ABCD', maxRegs: 100, timeoutMs: 3000, pollInterval: 1000 },
};

const uid = (p) => p + '_' + Math.random().toString(36).slice(2, 9);

export function defaultProject() {
  return { schemaVersion: 1, name: '未命名工程', connections: [] };
}

export function defaultPoint(over = {}) {
  return {
    id: uid('pt'), alias: '', slaveId: 1, fc: 3, addr: 0,
    type: 'uint16', order: 'ABCD', scaling: { mode: 'none' }, alarm: { enabled: false },
    ...over,
  };
}

export function defaultSlave(over = {}) {
  return { id: uid('slv'), slaveId: 1, name: '从站1', points: [defaultPoint()], ...over };
}

export function defaultConnection(over = {}) {
  return {
    id: uid('conn'), name: '新连接', kind: 'tcp', enabled: true,
    brand: '西门子200SMART', host: '192.168.10.10', port: 502, timeoutMs: 3000, pollInterval: 1000,
    rtu: { path: 'COM3', baudRate: 9600, dataBits: 8, stopBits: 1, parity: 'none' },
    slaves: [defaultSlave()],
    ...over,
  };
}

/** 计算点位的寄存器跨度（类型决定） */
export function pointSpan(p) {
  return (TYPES[p.type] && TYPES[p.type].regs) || 1;
}

/** 把一个工程里所有点位展平为 {id, slaveId, fc, addr, span} 列表（按连接分组） */
export function pointsOfConnection(conn) {
  const out = [];
  for (const slv of conn.slaves || []) {
    for (const pt of slv.points || []) {
      out.push({ id: pt.id, slaveId: pt.slaveId ?? slv.slaveId, fc: pt.fc, addr: pt.addr, span: pointSpan(pt) });
    }
  }
  return out;
}
