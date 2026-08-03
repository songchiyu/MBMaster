// @ts-check
import { app, BrowserWindow, ipcMain } from 'electron';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ConnectionManager } from './modbus/ConnectionManager.js';
import { registerIpc } from './ipc/registry.js';
import { CH } from '../shared/channels.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

/** @type {BrowserWindow|null} */
let mainWin = null;
const manager = new ConnectionManager();

const EVENT_TO_CHANNEL = {
  data: CH.data,
  connState: CH.connState,
  log: CH.log,
  frame: CH.frame,
  alarm: CH.alarm,
  scan: CH.data,
  scanDone: CH.data,
};

function createWindow() {
  const win = new BrowserWindow({
    width: 1366, height: 860, minWidth: 1024, minHeight: 680,
    backgroundColor: '#0F1115',
    title: 'MBMaster — Modbus 主站调试助手',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const devServer = process.env.VITE_DEV_SERVER_URL;
  if (devServer) win.loadURL(devServer);
  else win.loadFile(join(__dirname, '../renderer/index.html'));

  // 主进程事件 → 渲染进程
  manager.on('event', (e) => {
    const ch = EVENT_TO_CHANNEL[e.type] || CH.log;
    if (!win.isDestroyed()) win.webContents.send(ch, e);
  });

  return win;
}

function bootstrap() {
  mainWin = createWindow();
  registerIpc(ipcMain, manager);
  mainWin.on('closed', () => { mainWin = null; });
}

app.whenReady().then(bootstrap);
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
