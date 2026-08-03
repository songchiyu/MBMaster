// @ts-check
// 串口枚举（动态加载 serialport，避免原生模块未就绪时影响 TCP 功能）。
export async function listPorts() {
  try {
    const { SerialPort } = await import('serialport');
    const list = await SerialPort.list();
    return list.map((p) => ({
      path: p.path,
      friendlyName: p.friendlyName || p.path,
      manufacturer: p.manufacturer || '',
      baudRate: p.baudRate || null,
    }));
  } catch (e) {
    return [];
  }
}
