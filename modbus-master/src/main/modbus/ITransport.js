// @ts-check
// Modbus 传输层接口定义 + 工厂。
// 任何传输实现都暴露统一方法，便于 TCP / RTU / 手写TCP 互換。
//
// interface ITransport {
//   open(): Promise<void>
//   close(): Promise<void>
//   read(slaveId, fc, addr, count): Promise<number[]>   // 寄存器返回 uint16，位返回 0/1
//   writeRegister(slaveId, addr, value): Promise<void>
//   writeCoil(slaveId, addr, on): Promise<void>
//   writeRegisters(slaveId, addr, values:number[]): Promise<void>
//   writeCoils(slaveId, addr, bools:boolean[]): Promise<void>
//   onFrame?(cb: (dir:'tx'|'rx', hex:string)=>void): void
// }

/**
 * @param {any} cfg 连接配置
 * @returns {Promise<import('./TcpTransport.js').TcpTransport|import('./RtuTransport.js').RtuTransport|import('./RawTcpTransport.js').RawTcpTransport>}
 */
export async function createTransport(cfg) {
  if (cfg.kind === 'rtu') {
    const { RtuTransport } = await import('./RtuTransport.js');
    return new RtuTransport(cfg);
  }
  if (cfg.rawTcp) {
    const { RawTcpTransport } = await import('./RawTcpTransport.js');
    return new RawTcpTransport(cfg);
  }
  const { TcpTransport } = await import('./TcpTransport.js');
  return new TcpTransport(cfg);
}
