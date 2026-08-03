// @ts-check
// RTU 传输（基于 modbus-serial 的 connectRTUBuffered，底层用 serialport 原生模块）。
// 串口参数：baudRate / dataBits / stopBits / parity；可选 RTS 控制 / 帧间延时（部分 485 转换器需要）。
import ModbusRTU from 'modbus-serial';

export class RtuTransport {
  /** @param {{path:string, baudRate?:number, dataBits?:number, stopBits?:number, parity?:string, timeoutMs?:number, rtsMode?:string}} cfg */
  constructor(cfg) {
    this.cfg = cfg;
    this.client = new ModbusRTU();
    this.connected = false;
    this.client.setTimeout(cfg.timeoutMs || 1000);
    this.client.setTimeoutBis ? this.client.setTimeoutBis(cfg.timeoutMs || 1000) : null;
  }

  async open() {
    const opt = {
      baudRate: this.cfg.baudRate || 9600,
      dataBits: this.cfg.dataBits || 8,
      stopBits: this.cfg.stopBits || 1,
      parity: this.cfg.parity || 'none',
    };
    if (this.cfg.rtsMode) opt.rtsMode = this.cfg.rtsMode;
    await this.client.connectRTUBuffered(this.cfg.path, opt);
    this.connected = true;
  }

  async close() {
    try { this.client.close(); } catch (_) {}
    this.connected = false;
  }

  async read(slaveId, fc, addr, count) {
    this.client.setID(slaveId);
    let r;
    if (fc === 3) r = await this.client.readHoldingRegisters(addr, count);
    else if (fc === 4) r = await this.client.readInputRegisters(addr, count);
    else if (fc === 1) r = await this.client.readCoils(addr, count);
    else if (fc === 2) r = await this.client.readDiscreteInputs(addr, count);
    else throw new Error('不支持的功能码 ' + fc);
    const data = r.data || [];
    return data.map((v) => ((fc === 1 || fc === 2) ? (v ? 1 : 0) : (v & 0xFFFF)));
  }

  async writeRegister(slaveId, addr, value) {
    this.client.setID(slaveId);
    await this.client.writeRegister(addr, value & 0xFFFF);
  }

  async writeCoil(slaveId, addr, on) {
    this.client.setID(slaveId);
    await this.client.writeCoil(addr, !!on);
  }

  async writeRegisters(slaveId, addr, values) {
    this.client.setID(slaveId);
    await this.client.writeRegisters(addr, values.map((v) => v & 0xFFFF));
  }

  async writeCoils(slaveId, addr, bools) {
    this.client.setID(slaveId);
    await this.client.writeCoils(addr, bools.map(Boolean));
  }
}
