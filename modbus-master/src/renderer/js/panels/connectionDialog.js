// 连接设置对话框：编辑 TCP 主机/端口/轮询周期，并支持"批量生成保持寄存器点位"。
import { defaultPoint, defaultSlave } from '../../../shared/schema.js';
import { displayAddr } from '../../../shared/addressing.js';

/**
 * 打开连接设置对话框。
 * @param {any} conn 当前连接对象（会被就地修改）
 * @param {{ onApply: (conn:any)=>void }} hooks
 */
export function openConnectionDialog(conn, hooks) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-title">连接设置 — ${conn.name || '新连接'}</div>
      <div class="modal-body">
        <label>主机/IP <input id="cd-host" value="${conn.host || '127.0.0.1'}" /></label>
        <label>端口 <input id="cd-port" type="number" value="${conn.port ?? 502}" /></label>
        <label>轮询周期(ms) <input id="cd-poll" type="number" value="${conn.pollInterval ?? 1000}" /></label>
        <label>超时(ms) <input id="cd-timeout" type="number" value="${conn.timeoutMs ?? 3000}" /></label>
        <fieldset class="gen">
          <legend>批量生成保持寄存器(FC03)点位</legend>
          <label>起始地址(0基) <input id="cd-gstart" type="number" value="0" /></label>
          <label>数量 <input id="cd-gcount" type="number" value="100" /></label>
          <label>类型
            <select id="cd-gtype">
              <option value="uint16">uint16</option>
              <option value="int16">int16</option>
              <option value="float32">float32</option>
              <option value="int32">int32</option>
              <option value="uint32">uint32</option>
            </select>
          </label>
          <label>字节序
            <select id="cd-gorder">
              <option value="ABCD">ABCD</option>
              <option value="CDAB">CDAB</option>
              <option value="BADC">BADC</option>
              <option value="DCBA">DCBA</option>
            </select>
          </label>
          <button id="cd-gen" class="btn">生成点位</button>
          <span id="cd-geninfo" class="hint"></span>
        </fieldset>
      </div>
      <div class="modal-foot">
        <button id="cd-cancel" class="btn">取消</button>
        <button id="cd-ok" class="btn btn-primary">确定</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const close = () => overlay.remove();
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

  overlay.querySelector('#cd-gen').addEventListener('click', () => {
    const start = parseInt(overlay.querySelector('#cd-gstart').value, 10) || 0;
    const count = Math.max(1, Math.min(1000, parseInt(overlay.querySelector('#cd-gcount').value, 10) || 1));
    const type = overlay.querySelector('#cd-gtype').value;
    const order = overlay.querySelector('#cd-gorder').value;
    const slave = (conn.slaves && conn.slaves[0]) || defaultSlave();
    slave.slaveId = 1;
    slave.points = [];
    for (let i = 0; i < count; i++) {
      slave.points.push(defaultPoint({ slaveId: 1, fc: 3, addr: start + i, type, order }));
    }
    conn.slaves = [slave];
    overlay.querySelector('#cd-geninfo').textContent = `已生成 ${count} 个点位，起始 ${displayAddr(3, start)}`;
  });

  overlay.querySelector('#cd-cancel').addEventListener('click', close);
  overlay.querySelector('#cd-ok').addEventListener('click', () => {
    conn.host = overlay.querySelector('#cd-host').value.trim();
    conn.port = parseInt(overlay.querySelector('#cd-port').value, 10) || 502;
    conn.pollInterval = parseInt(overlay.querySelector('#cd-poll').value, 10) || 1000;
    conn.timeoutMs = parseInt(overlay.querySelector('#cd-timeout').value, 10) || 3000;
    close();
    hooks.onApply(conn);
  });
}
