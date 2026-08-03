// 数据网格面板（阶段1核心）：展示点位、就地解码、点字节序即时切换重算。
// 只更新变化的单元格，百级点位无压力；千级点位后续叠加虚拟滚动。
import { decode } from '../../../shared/decode.js';
import { TYPES, ORDERS_BY_REGS } from '../../../shared/dataTypes.js';
import { displayAddr } from '../../../shared/addressing.js';

/**
 * @param {HTMLElement} container
 * @param {{ onChangeOrder?: (p:any)=>void, onWrite?: (p:any)=>void }} hooks
 */
export function createDataGrid(container, hooks = {}) {
  let points = [];
  const rows = new Map();         // pointId -> { tr, p, cells }
  const blockRegs = new Map();    // blockId -> { slaveId, fc, start, count, regs, ok }
  const pointBlock = new Map();   // pointId -> { blockId, offset }

  function build(points_) {
    points = points_;
    container.innerHTML = '';
    rows.clear();
    pointBlock.clear();
    blockRegs.clear();

    const table = document.createElement('table');
    table.className = 'grid-table';
    table.innerHTML = `
      <thead><tr>
        <th>#</th><th>别名</th><th>Modbus地址</th><th>类型</th>
        <th class="col-order">字节序</th><th>原始(hex)</th><th>工程量值</th><th>状态</th>
      </tr></thead>`;
    const tbody = document.createElement('tbody');

    points.forEach((p, i) => {
      const tr = document.createElement('tr');
      tr.dataset.id = p.id;
      const c = {};
      const mk = (txt, cls) => { const td = document.createElement('td'); if (cls) td.className = cls; td.textContent = txt; return td; };
      tr.appendChild(mk(String(i + 1), 'col-idx'));
      c.alias = mk(p.alias || '(未命名)', 'col-alias');
      tr.appendChild(c.alias);
      c.addr = mk(displayAddr(p.fc, p.addr), 'col-addr');
      tr.appendChild(c.addr);
      c.type = mk(p.type, 'col-type');
      tr.appendChild(c.type);
      c.order = mk(p.order || '-', 'col-order');
      c.order.title = '点击切换字节序（即时重算）';
      c.order.addEventListener('click', () => cycleOrder(p.id));
      tr.appendChild(c.order);
      c.raw = mk('—', 'col-raw');
      tr.appendChild(c.raw);
      c.value = mk('—', 'col-value');
      c.value.title = '双击写入';
      c.value.addEventListener('dblclick', () => hooks.onWrite && hooks.onWrite(p));
      tr.appendChild(c.value);
      c.status = mk('', 'col-status');
      tr.appendChild(c.status);
      rows.set(p.id, { tr, p, cells: c });
      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    container.appendChild(table);
  }

  function applyData(e) {
    if (!e || !e.results) return;
    for (const r of e.results) {
      if (r.blockId != null) blockRegs.set(r.blockId, r);
    }
    for (const p of points) {
      let map = pointBlock.get(p.id);
      if (!map) {
        const span = (TYPES[p.type] && TYPES[p.type].regs) || 1;
        for (const [bid, b] of blockRegs) {
          if (b.ok === false) continue;
          if (p.slaveId === b.slaveId && p.fc === b.fc &&
              p.addr >= b.start && p.addr + span <= b.start + b.count) {
            map = { blockId: bid, offset: p.addr - b.start };
            pointBlock.set(p.id, map);
            break;
          }
        }
      }
      const row = rows.get(p.id);
      if (!map || !row) continue;
      const b = blockRegs.get(map.blockId);
      if (!b || b.ok === false) { row.cells.status.textContent = '×'; row.cells.status.className = 'col-status bad'; continue; }
      const span = (TYPES[p.type] && TYPES[p.type].regs) || 1;
      const raw = (b.regs || []).slice(map.offset, map.offset + span);
      let val;
      try { val = decode(b.regs, map.offset, p.type, p.order || 'ABCD'); }
      catch { val = NaN; }
      row.cells.raw.textContent = raw.map((v) => '0x' + (v & 0xFFFF).toString(16).padStart(4, '0')).join(' ');
      row.cells.value.textContent = Number.isFinite(val) ? String(val) : '—';
      row.cells.status.textContent = '●';
      row.cells.status.className = 'col-status ok';
    }
  }

  function cycleOrder(pointId) {
    const row = rows.get(pointId);
    if (!row) return;
    const p = row.p;
    const opts = ORDERS_BY_REGS[(TYPES[p.type] && TYPES[p.type].regs) || 1] || ['-'];
    if (opts.length <= 1) return;
    const i = opts.indexOf(p.order);
    p.order = opts[(i + 1) % opts.length];
    row.cells.order.textContent = p.order;
    if (hooks.onChangeOrder) hooks.onChangeOrder(p);
    // 用缓存的原始寄存器即时重算，无需重新轮询
    applyData({ results: [...blockRegs.values()] });
  }

  function refreshOrders() {
    for (const { p, cells } of rows.values()) cells.order.textContent = p.order || '-';
  }

  return { build, applyData, cycleOrder, refreshOrders };
}
