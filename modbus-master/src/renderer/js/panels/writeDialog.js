// 写入对话框：对指定点位（或手动地址）写单个寄存器(FC06)或线圈(FC05)。
import { displayAddr, parseDisplay } from '../../../shared/addressing.js';

/**
 * @param {{ connId:string, point?:any, mb:any }} ctx
 * @param {{ onDone?: ()=>void }} hooks
 */
export function openWriteDialog(ctx, hooks = {}) {
  const { connId, point, mb } = ctx;
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const initAddr = point ? displayAddr(point.fc, point.addr) : '40001';
  const initSlave = point ? point.slaveId : 1;
  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-title">写入值${point ? ' — ' + (point.alias || initAddr) : ''}</div>
      <div class="modal-body">
        <label>从站ID <input id="wd-slave" type="number" value="${initSlave}" /></label>
        <label>Modbus地址 <input id="wd-addr" value="${initAddr}" /></label>
        <label>类型
          <select id="wd-kind">
            <option value="reg">寄存器 (FC06)</option>
            <option value="coil">线圈 (FC05)</option>
          </select>
        </label>
        <label id="wd-vallbl">值(整数) <input id="wd-val" type="number" value="0" /></label>
        <label id="wd-conlbl" style="display:none">线圈状态
          <select id="wd-coil"><option value="1">ON (1)</option><option value="0">OFF (0)</option></select>
        </label>
      </div>
      <div id="wd-msg" class="hint"></div>
      <div class="modal-foot">
        <button id="wd-cancel" class="btn">取消</button>
        <button id="wd-ok" class="btn btn-primary">写入</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

  const kindSel = overlay.querySelector('#wd-kind');
  const valLbl = overlay.querySelector('#wd-vallbl');
  const coilLbl = overlay.querySelector('#wd-conlbl');
  kindSel.addEventListener('change', () => {
    const isCoil = kindSel.value === 'coil';
    valLbl.style.display = isCoil ? 'none' : '';
    coilLbl.style.display = isCoil ? '' : 'none';
  });

  overlay.querySelector('#wd-cancel').addEventListener('click', close);
  overlay.querySelector('#wd-ok').addEventListener('click', async () => {
    const slaveId = parseInt(overlay.querySelector('#wd-slave').value, 10) || 1;
    const parsed = parseDisplay(overlay.querySelector('#wd-addr').value);
    if (!parsed) { overlay.querySelector('#wd-msg').textContent = '地址格式错误（例: 40001）'; return; }
    const isCoil = kindSel.value === 'coil';
    try {
      if (isCoil) {
        const on = overlay.querySelector('#wd-coil').value === '1';
        await mb.writeCoil({ id: connId, slaveId, addr: parsed.addr0, on });
      } else {
        const value = parseInt(overlay.querySelector('#wd-val').value, 10);
        if (!Number.isFinite(value)) { overlay.querySelector('#wd-msg').textContent = '值必须是整数'; return; }
        await mb.writeReg({ id: connId, slaveId, addr: parsed.addr0, value });
      }
      overlay.querySelector('#wd-msg').textContent = '写入请求已发送';
      setTimeout(close, 600);
      if (hooks.onDone) hooks.onDone();
    } catch (e) {
      overlay.querySelector('#wd-msg').textContent = '写入失败: ' + e.message;
    }
  });
}
