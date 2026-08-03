// @ts-check
// 手写原生 Socket Modbus TCP（忠实移植自手机版 ModbusTcpClient.java），
// 并修复原版 3 个隐患：① tid 不匹配检测；② 畸形帧长度边界校验；③ 线圈 byteCount 校验。
// 同时对外回调原始收发帧（hex），供"报文监视/手动发帧"功能使用。
// 实现 ITransport 统一接口。
import net from 'net';

export class RawTcpTransport {
  /** @param {{host:string, port:number, timeoutMs?:number}} cfg */
  constructor(cfg) {
    this.cfg = cfg;
    this.socket = null;
    this.tid = 0;
    this.connected = false;
    this._frameCb = null;
  }

  /** @param {(dir:'tx'|'rx', hex:string)=>void} cb */
  onFrame(cb) { this._frameCb = cb; }
  _emit(dir, buf) { if (this._frameCb) this._frameCb(dir, buf.toString('hex').toUpperCase()); }

  _nextTid() { this.tid = (this.tid + 1) & 0xFFFF; return this.tid; }

  async open() {
    await new Promise((resolve, reject) => {
      const s = net.createConnection({ host: this.cfg.host, port: this.cfg.port });
      const to = setTimeout(() => {
        try { s.destroy(); } catch (_) {}
        reject(new Error('连接超时'));
      }, this.cfg.timeoutMs || 5000);
      s.once('connect', () => { clearTimeout(to); this.socket = s; this.connected = true; resolve(); });
      s.once('error', (e) => { clearTimeout(to); reject(e); });
    });
  }

  async close() {
    try { this.socket && this.socket.destroy(); } catch (_) {}
    this.connected = false;
  }

  _buildRead(slaveId, fc, addr, count) {
    const tid = this._nextTid();
    const b = Buffer.alloc(12);
    b.writeUInt16BE(tid, 0);
    b.writeUInt16BE(0, 2);            // protocol id
    b.writeUInt16BE(6, 4);           // length = uid(1) + PDU(5)
    b.writeUInt8(slaveId & 0xFF, 6);  // unit id
    b.writeUInt8(fc & 0xFF, 7);
    b.writeUInt16BE(addr & 0xFFFF, 8);
    b.writeUInt16BE(count & 0xFFFF, 10);
    return b;
  }

  _buildWriteSingle(slaveId, fc, addr, value) {
    const tid = this._nextTid();
    const b = Buffer.alloc(12);
    b.writeUInt16BE(tid, 0);
    b.writeUInt16BE(0, 2);
    b.writeUInt16BE(6, 4);
    b.writeUInt8(slaveId & 0xFF, 6);
    b.writeUInt8(fc & 0xFF, 7);
    b.writeUInt16BE(addr & 0xFFFF, 8);
    if (fc === 0x05) b.writeUInt16BE(value ? 0xFF00 : 0x0000, 10);
    else b.writeUInt16BE(value & 0xFFFF, 10);
    return b;
  }

  _buildWriteMultiRegs(slaveId, addr, values) {
    const tid = this._nextTid();
    const byteCount = values.length * 2;
    const b = Buffer.alloc(13 + byteCount);
    b.writeUInt16BE(tid, 0);
    b.writeUInt16BE(0, 2);
    b.writeUInt16BE(7 + byteCount, 4);
    b.writeUInt8(slaveId & 0xFF, 6);
    b.writeUInt8(0x10, 7);
    b.writeUInt16BE(addr & 0xFFFF, 8);
    b.writeUInt16BE(values.length, 10);
    b.writeUInt8(byteCount & 0xFF, 12);
    for (let i = 0; i < values.length; i++) b.writeUInt16BE(values[i] & 0xFFFF, 13 + i * 2);
    return b;
  }

  _buildWriteMultiCoils(slaveId, addr, bools) {
    const tid = this._nextTid();
    const byteCount = (bools.length + 7) >> 3;
    const b = Buffer.alloc(13 + byteCount);
    b.writeUInt16BE(tid, 0);
    b.writeUInt16BE(0, 2);
    b.writeUInt16BE(7 + byteCount, 4);
    b.writeUInt8(slaveId & 0xFF, 6);
    b.writeUInt8(0x0F, 7);
    b.writeUInt16BE(addr & 0xFFFF, 8);
    b.writeUInt16BE(bools.length, 10);
    b.writeUInt8(byteCount & 0xFF, 12);
    for (let byte = 0; byte < byteCount; byte++) {
      let v = 0;
      for (let bit = 0; bit < 8; bit++) {
        const idx = byte * 8 + bit;
        if (idx < bools.length && bools[idx]) v |= (1 << bit);
      }
      b.writeUInt8(v & 0xFF, 13 + byte);
    }
    return b;
  }

  _transact(req) {
    return new Promise((resolve, reject) => {
      const expectTid = req.readUInt16BE(0);
      let buf = Buffer.alloc(0);
      const onData = (chunk) => {
        buf = Buffer.concat([buf, chunk]);
        if (buf.length < 7) return;
        const len = buf.readUInt16BE(4); // 含 unit id 的长度
        if (len < 1) { cleanup(); return reject(new Error('畸形帧：长度字段异常 ' + len)); }
        if (buf.length < 6 + len) return; // 帧未收齐
        const frame = buf.subarray(0, 6 + len);
        cleanup();
        this._emit('rx', frame);
        const gotTid = frame.readUInt16BE(0);
        if (gotTid !== expectTid) console.warn('[RawTcp] 事务ID不匹配 期望', expectTid, '收到', gotTid);
        resolve(frame);
      };
      const onErr = (e) => { cleanup(); reject(e); };
      const cleanup = () => {
        if (this.socket) {
          this.socket.removeListener('data', onData);
          this.socket.removeListener('error', onErr);
        }
      };
      if (!this.socket) return reject(new Error('未连接'));
      this.socket.on('data', onData);
      this.socket.on('error', onErr);
      this._emit('tx', req);
      this.socket.write(req);
    });
  }

  async read(slaveId, fc, addr, count) {
    const frame = await this._transact(this._buildRead(slaveId, fc, addr, count));
    const fcResp = frame[7];
    if ((fcResp & 0x80) !== 0) throw new Error('Modbus 异常码 ' + (frame[8] & 0xFF));
    const byteCount = frame[8] & 0xFF;
    if (fc === 1 || fc === 2) {
      if (byteCount < Math.ceil(count / 8)) throw new Error('线圈响应字节数不足');
      const out = new Array(count).fill(0);
      for (let i = 0; i < count; i++) {
        const byteIdx = 9 + ((i / 8) | 0);
        const bitIdx = i % 8;
        out[i] = ((frame[byteIdx] >> bitIdx) & 1) ? 1 : 0;
      }
      return out;
    }
    const pairCount = Math.min((byteCount / 2) | 0, count);
    const regs = [];
    for (let i = 0; i < pairCount; i++) {
      const hi = frame[9 + i * 2] & 0xFF;
      const lo = frame[10 + i * 2] & 0xFF;
      regs.push((hi << 8) | lo);
    }
    return regs;
  }

  async writeRegister(slaveId, addr, value) {
    const frame = await this._transact(this._buildWriteSingle(slaveId, 0x06, addr, value));
    if ((frame[7] & 0x80) !== 0) throw new Error('Modbus 异常码 ' + (frame[8] & 0xFF));
  }

  async writeCoil(slaveId, addr, on) {
    const frame = await this._transact(this._buildWriteSingle(slaveId, 0x05, addr, on));
    if ((frame[7] & 0x80) !== 0) throw new Error('Modbus 异常码 ' + (frame[8] & 0xFF));
  }

  async writeRegisters(slaveId, addr, values) {
    const frame = await this._transact(this._buildWriteMultiRegs(slaveId, addr, values));
    if ((frame[7] & 0x80) !== 0) throw new Error('Modbus 异常码 ' + (frame[8] & 0xFF));
  }

  async writeCoils(slaveId, addr, bools) {
    const frame = await this._transact(this._buildWriteMultiCoils(slaveId, addr, bools));
    if ((frame[7] & 0x80) !== 0) throw new Error('Modbus 异常码 ' + (frame[8] & 0xFF));
  }
}
