// @ts-check
// 单条链路的运行器：管理一个传输实例 + 串行队列 + 自调度轮询循环 + 重连退避。
// 不持有 UI，只通过 emit 回调把事件抛给 ConnectionManager。
import { EventEmitter } from 'node:events';
import { createTransport } from './ITransport.js';
import { RequestQueue } from './RequestQueue.js';
import { planBlocks } from './blockPlanner.js';
import { pointsOfConnection } from '../../shared/schema.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class ConnectionRunner extends EventEmitter {
  /** @param {any} connCfg @param {(e:any)=>void} emit */
  constructor(connCfg, emit) {
    super();
    this.cfg = connCfg;
    this.connId = connCfg.id;
    this.emit_ = emit;
    this.transport = null;
    this.queue = null;
    this.blocks = [];
    this.running = false;
    this.connected = false;
    this.fails = 0;
  }

  plan(points) {
    this.blocks = planBlocks(points);
  }

  async connect() {
    this.transport = await createTransport(this.cfg);
    if (this.transport.onFrame) {
      this.transport.onFrame((dir, hex) =>
        this.emit_({ type: 'frame', connId: this.connId, dir, hex }));
    }
    this.queue = new RequestQueue({
      timeoutMs: this.cfg.timeoutMs || 3000,
      onError: (e) => this.emit_({ type: 'log', connId: this.connId, level: 'warn', msg: e.message }),
    });
    await this.transport.open();
    this.connected = true;
    this.fails = 0;
    this.emit_({ type: 'connState', connId: this.connId, state: 'connected' });
  }

  async readBlock(b) {
    const regs = await this.queue.push(() =>
      this.transport.read(b.slaveId, b.fc, b.start, b.count));
    return regs;
  }

  async pollOnce() {
    const results = [];
    for (const b of this.blocks) {
      try {
        const regs = await this.readBlock(b);
        results.push({ blockId: b.id, slaveId: b.slaveId, fc: b.fc, start: b.start, count: b.count, regs, ok: true });
      } catch (e) {
        this.fails++;
        results.push({ blockId: b.id, ok: false, err: e.message });
      }
    }
    this.emit_({ type: 'data', connId: this.connId, results, ts: Date.now() });
  }

  startPolling(intervalMs) {
    if (this.running) return;
    this.running = true;
    const loop = async () => {
      while (this.running) {
        const t0 = Date.now();
        if (this.connected) {
          try { await this.pollOnce(); }
          catch (e) { this.emit_({ type: 'log', connId: this.connId, level: 'error', msg: String(e && e.message || e) }); }
        }
        const dt = Date.now() - t0;
        await sleep(Math.max(0, (intervalMs || 1000) - dt));
      }
    };
    loop();
  }

  async writeRegister(slaveId, addr, value) {
    await this.queue.push(() => this.transport.writeRegister(slaveId, addr, value), { prio: 'high' });
    this.emit_({ type: 'log', connId: this.connId, level: 'info', msg: `写入 FC06 @${addr} = ${value}` });
  }

  async writeCoil(slaveId, addr, on) {
    await this.queue.push(() => this.transport.writeCoil(slaveId, addr, on), { prio: 'high' });
    this.emit_({ type: 'log', connId: this.connId, level: 'info', msg: `写入 FC05 @${addr} = ${on ? 'ON' : 'OFF'}` });
  }

  async writeRegisters(slaveId, addr, values) {
    await this.queue.push(() => this.transport.writeRegisters(slaveId, addr, values), { prio: 'high' });
    this.emit_({ type: 'log', connId: this.connId, level: 'info', msg: `写入 FC16 @${addr} ×${values.length}` });
  }

  async writeCoils(slaveId, addr, bools) {
    await this.queue.push(() => this.transport.writeCoils(slaveId, addr, bools), { prio: 'high' });
  }

  async disconnect() {
    this.running = false;
    try { if (this.transport) await this.transport.close(); } catch (_) {}
    this.connected = false;
    this.emit_({ type: 'connState', connId: this.connId, state: 'disconnected' });
  }
}

export { pointsOfConnection };
