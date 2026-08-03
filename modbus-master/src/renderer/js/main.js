// 阶段 1：数据网格 + 连接设置 + 写入闭环。
import { mb } from './ipcClient.js';
import { defaultConnection, defaultPoint } from '../../shared/schema.js';
import { createDataGrid } from './panels/dataGrid.js';
import { openConnectionDialog } from './panels/connectionDialog.js';
import { openWriteDialog } from './panels/writeDialog.js';

const state = { project: null, connId: null, connected: false };

function log(level, msg) {
  const el = document.getElementById('logView');
  const t = new Date().toLocaleTimeString();
  el.textContent += `[${t}] ${String(level).toUpperCase()} ${msg}\n`;
  el.scrollTop = el.scrollHeight;
}
function setStatus(s) { document.getElementById('statusbar').textContent = s; }
function setConnState(s) {
  const el = document.getElementById('connState');
  el.textContent = s;
  el.classList.toggle('on', state.connected);
}

function flatten(project) {
  const out = [];
  for (const conn of project.connections || []) {
    for (const slv of conn.slaves || []) {
      for (const pt of slv.points || []) {
        out.push({
          id: pt.id, slaveId: pt.slaveId ?? slv.slaveId, fc: pt.fc, addr: pt.addr,
          type: pt.type, order: pt.order, alias: pt.alias,
        });
      }
    }
  }
  return out;
}

const grid = createDataGrid(document.getElementById('dataView'), {
  onWrite: (p) => openWriteDialog({ connId: state.connId, point: p, mb }, {}),
  onChangeOrder: (p) => log('info', `点位 ${p.alias || p.id} 字节序切到 ${p.order}`),
});

function rebuildGrid() { grid.build(flatten(state.project)); }

async function buildDefaultProject() {
  // 默认工程直接指向用户的真实设备：井口 200SMART @ 192.168.10.10:502
  const conn = defaultConnection({ name: '200SMART@井口', host: '192.168.10.10', port: 502 });
  const slave = conn.slaves[0];
  slave.slaveId = 1; slave.name = '井口从站';
  slave.points = [];
  for (let i = 0; i < 100; i++) {
    slave.points.push(defaultPoint({ slaveId: 1, fc: 3, addr: i, type: 'uint16' }));
  }
  slave.points.push(defaultPoint({ alias: '液位', slaveId: 1, fc: 3, addr: 200, type: 'float32', order: 'ABCD' }));
  return { schemaVersion: 1, name: '井口默认工程', connections: [conn] };
}

async function init() {
  mb.on(mb.CH.data, (e) => {
    if (e.type && String(e.type).startsWith('scan')) { log('info', '扫描到从站: ' + JSON.stringify(e.found)); return; }
    grid.applyData(e);
  });
  mb.on(mb.CH.connState, (e) => {
    if (e.connId !== state.connId) return;
    state.connected = e.state === 'connected';
    setConnState(e.state === 'connected' ? '已连接' : '已断开');
    log('info', `链路状态: ${e.state}`);
  });
  mb.on(mb.CH.log, (e) => log(e.level || 'info', e.msg));
  mb.on(mb.CH.frame, (e) => log('frame', `${e.dir} ${e.hex}`));

  state.project = await buildDefaultProject();
  state.connId = state.project.connections[0].id;
  await mb.setProject(state.project);
  rebuildGrid();
  log('info', `已载入工程「${state.project.name}」, ${flatten(state.project).length} 个点位`);
  setStatus('已就绪，点击「连接」');

  document.getElementById('btnConnect').onclick = async () => {
    try { setStatus('连接中…'); await mb.connect(state.connId); setStatus('已发起连接'); }
    catch (err) { log('error', '连接失败: ' + err.message); setStatus('连接失败'); }
  };
  document.getElementById('btnDisconnect').onclick = async () => {
    try { await mb.disconnect(state.connId); } catch (err) { log('error', err.message); }
  };
  document.getElementById('btnListPorts').onclick = async () => {
    try {
      const ports = await mb.listPorts();
      log('info', '串口: ' + (ports.length ? ports.map((p) => p.path).join(', ') : '(无)'));
    } catch (err) { log('error', '列串口失败: ' + err.message); }
  };
  document.getElementById('btnConnCfg').onclick = () => {
    openConnectionDialog(state.project.connections[0], {
      onApply: async (conn) => {
        state.project.connections[0] = conn;
        state.connId = conn.id;
        await mb.setProject(state.project);
        rebuildGrid();
        log('info', `连接设置已更新：${conn.host}:${conn.port}，轮询 ${conn.pollInterval}ms`);
      },
    });
  };
}

init();
