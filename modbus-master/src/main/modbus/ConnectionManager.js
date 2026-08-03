// @ts-check
// 连接管理器：所有链路运行器的注册表，IPC 层与之对话。
// 通过 EventEmitter 把各链路事件（data/connState/log/frame/alarm/scan）统一向外发。
import { EventEmitter } from 'node:events';
import { ConnectionRunner } from './ConnectionRunner.js';
import { pointsOfConnection } from '../../shared/schema.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class ConnectionManager extends EventEmitter {
  constructor() {
    super();
    /** @type {Map<string, ConnectionRunner>} */
    this.runners = new Map();
    this.project = null;
  }

  setProject(project) { this.project = project; }
  getConnection(id) { return this.project?.connections.find((c) => c.id === id) || null; }

  _forward(id, e) { this.emit('event', { ...e, connId: id }); }

  async startConnection(id) {
    const cfg = this.getConnection(id);
    if (!cfg) throw new Error('连接不存在: ' + id);
    if (this.runners.has(id)) await this.stopConnection(id);
    const runner = new ConnectionRunner(cfg, (e) => this._forward(id, e));
    this.runners.set(id, runner);
    runner.plan(pointsOfConnection(cfg));
    await runner.connect();
    runner.startPolling(cfg.pollInterval || 1000);
  }

  async stopConnection(id) {
    const r = this.runners.get(id);
    if (r) { await r.disconnect(); this.runners.delete(id); }
  }

  replan(id) {
    const r = this.runners.get(id);
    const cfg = this.getConnection(id);
    if (r && cfg) r.plan(pointsOfConnection(cfg));
  }

  async writeReg(id, slaveId, addr, value) {
    const r = this.runners.get(id);
    if (!r) throw new Error('连接未运行');
    await r.writeRegister(slaveId, addr, value);
  }

  async writeCoil(id, slaveId, addr, on) {
    const r = this.runners.get(id);
    if (!r) throw new Error('连接未运行');
    await r.writeCoil(slaveId, addr, on);
  }

  async writeRegs(id, slaveId, addr, values) {
    const r = this.runners.get(id);
    if (!r) throw new Error('连接未运行');
    await r.writeRegisters(slaveId, addr, values);
  }

  /** 从站扫描：逐个试探 slaveId，收集有响应的从站 */
  async scanSlaves(id, range = [1, 247]) {
    const r = this.runners.get(id);
    if (!r || !r.transport) throw new Error('连接未运行');
    const [lo, hi] = range;
    const found = [];
    for (let sid = lo; sid <= hi; sid++) {
      try {
        await Promise.race([
          r.transport.read(sid, 3, 0, 1),
          sleep(250),
        ]);
        found.push(sid);
        this.emit('event', { type: 'scan', connId: id, found: [...found] });
      } catch (_) { /* 无响应，跳过 */ }
    }
    this.emit('event', { type: 'scanDone', connId: id, found });
    return found;
  }
}
