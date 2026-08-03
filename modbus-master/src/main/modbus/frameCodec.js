// @ts-check
// Modbus 报文编解码工具（纯函数，可单测）
// - MBAP 头（TCP）构建/解析
// - CRC16（RTU）
// - 异常码 → 中文

export const EXCEPTION_MSG = {
  1: '非法功能码',
  2: '非法数据地址',
  3: '非法数据值',
  4: '从站设备故障',
  5: '确认(长操作进行中)',
  6: '从站忙',
  7: '否定确认',
  8: '存储奇偶性错误',
  10: '网关路径不可用',
  11: '网关目标设备无响应',
};

export function exceptionMessage(code) {
  return EXCEPTION_MSG[code] || `未知异常码 ${code}`;
}

/** 构建 MBAP 头：tid(2) + pid(2)=0 + len(2) + unitId(1) */
export function buildMBAP(tid, unitId, pduLen) {
  const b = Buffer.alloc(7);
  b.writeUInt16BE(tid & 0xFFFF, 0);
  b.writeUInt16BE(0, 2);
  b.writeUInt16BE(pduLen & 0xFFFF, 4);
  b.writeUInt8(unitId & 0xFF, 6);
  return b;
}

/** 解析 MBAP 响应头 */
export function parseMbapHeader(buf) {
  if (buf.length < 7) throw new Error('MBAP 头不足 7 字节');
  return {
    tid: buf.readUInt16BE(0),
    len: buf.readUInt16BE(4),
    unitId: buf.readUInt8(6),
  };
}

/** Modbus CRC16（多项式 0x8005，初值 0xFFFF，低位在前） */
export function crc16(buf) {
  let crc = 0xFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let b = 0; b < 8; b++) {
      if (crc & 1) crc = (crc >> 1) ^ 0xA001;
      else crc = crc >> 1;
    }
  }
  return crc & 0xFFFF;
}

/** 给 RTU PDU 追加 2 字节 CRC（小端） */
export function appendCrc(pdu) {
  const crc = crc16(pdu);
  const out = Buffer.concat([pdu, Buffer.from([crc & 0xFF, (crc >> 8) & 0xFF])]);
  return out;
}
