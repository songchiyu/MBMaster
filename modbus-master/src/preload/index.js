// @ts-check
// 安全桥：只暴露受控的 window.mb API（命令走 invoke，事件走 on）。
// 绝不暴露 nodeIntegration / require / process。
import { contextBridge, ipcRenderer } from 'electron';
import { CH } from '../shared/channels.js';

/** @param {(...a:any[])=>void} cb */
function subscribe(channel, cb) {
  const wrapped = (_e, ...args) => cb(...args);
  ipcRenderer.on(channel, wrapped);
  return () => ipcRenderer.removeListener(channel, wrapped);
}

const api = {
  CH,
  // 命令（invoke）
  connect: (id) => ipcRenderer.invoke(CH.connect, id),
  disconnect: (id) => ipcRenderer.invoke(CH.disconnect, id),
  writeReg: (p) => ipcRenderer.invoke(CH.writeReg, p),
  writeCoil: (p) => ipcRenderer.invoke(CH.writeCoil, p),
  writeMultipleRegisters: (p) => ipcRenderer.invoke(CH.writeMultipleRegisters, p),
  readOnce: (p) => ipcRenderer.invoke(CH.readOnce, p),
  listPorts: () => ipcRenderer.invoke(CH.listPorts),
  scanSlaves: (arg) => ipcRenderer.invoke(CH.scanSlaves, arg),
  setProject: (project) => ipcRenderer.invoke(CH.setProject, project),
  saveProject: (arg) => ipcRenderer.invoke(CH.saveProject, arg),
  openProject: (arg) => ipcRenderer.invoke(CH.openProject, arg),
  // 事件订阅：返回取消函数
  on: (channel, cb) => subscribe(channel, cb),
};

contextBridge.exposeInMainWorld('mb', api);
