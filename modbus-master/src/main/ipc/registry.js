// @ts-check
// 统一注册所有 IPC 处理（命令：渲染进程 invoke → 主进程）。
import { CH } from '../../shared/channels.js';
import { listPorts } from '../services/serialPorts.js';
import { saveProject, loadProject } from '../services/projectStore.js';

/**
 * @param {import('electron').IpcMain} ipcMain
 * @param {import('../modbus/ConnectionManager.js').ConnectionManager} manager
 */
export function registerIpc(ipcMain, manager) {
  ipcMain.handle(CH.connect, async (_e, id) => { await manager.startConnection(id); return { ok: true }; });
  ipcMain.handle(CH.disconnect, async (_e, id) => { await manager.stopConnection(id); return { ok: true }; });
  ipcMain.handle(CH.writeReg, async (_e, p) => { await manager.writeReg(p.id, p.slaveId, p.addr, p.value); return { ok: true }; });
  ipcMain.handle(CH.writeCoil, async (_e, p) => { await manager.writeCoil(p.id, p.slaveId, p.addr, p.on); return { ok: true }; });
  ipcMain.handle(CH.writeMultipleRegisters, async (_e, p) => { await manager.writeRegs(p.id, p.slaveId, p.addr, p.values); return { ok: true }; });
  ipcMain.handle(CH.setProject, async (_e, project) => { manager.setProject(project); return { ok: true }; });
  ipcMain.handle(CH.listPorts, async () => listPorts());
  ipcMain.handle(CH.scanSlaves, async (_e, { id }) => manager.scanSlaves(id));
  ipcMain.handle(CH.saveProject, async (_e, { path, project }) => { await saveProject(path, project); return { ok: true }; });
  ipcMain.handle(CH.openProject, async (_e, { path }) => loadProject(path));
}
