// @ts-check
// IPC 通道名常量（主进程 ↔ preload ↔ 渲染进程 共用，避免拼写漂移）

// 命令（渲染进程 invoke 主进程）
export const CH = {
  connect:    'mb:connect',
  disconnect: 'mb:disconnect',
  writeReg:   'mb:writeReg',
  writeCoil:  'mb:writeCoil',
  writeMultipleRegisters: 'mb:writeMultipleRegisters',
  readOnce:   'mb:readOnce',
  listPorts:  'mb:listPorts',
  scanSlaves: 'mb:scanSlaves',
  setProject: 'mb:setProject',
  saveProject:'mb:saveProject',
  openProject:'mb:openProject',
  exportCsv:  'mb:exportCsv',
  buildSlave: 'mb:buildSlave', // 内置从站模拟器
  sendRaw:    'mb:sendRaw',    // 手动发 HEX 帧
  // 事件（主进程 send → 渲染进程）
  data:       'mb:data',
  connState:  'mb:connState',
  alarm:      'mb:alarm',
  log:        'mb:log',
  frame:      'mb:frame',
};
