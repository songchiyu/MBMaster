// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crc16, appendCrc, exceptionMessage, buildMBAP, parseMbapHeader } from '../src/main/modbus/frameCodec.js';
import { RequestQueue } from '../src/main/modbus/RequestQueue.js';
import { planBlocks } from '../src/main/modbus/blockPlanner.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- frameCodec ----
test('CRC16 自校验：追加 CRC 后整体 CRC 为 0', () => {
  const pdu = Buffer.from([0x01, 0x03, 0x00, 0x00, 0x00, 0x02]);
  const framed = appendCrc(pdu);
  assert.equal(framed.length, pdu.length + 2);
  assert.equal(crc16(framed), 0);
});

test('exceptionMessage', () => {
  assert.equal(exceptionMessage(2), '非法数据地址');
  assert.equal(exceptionMessage(99), '未知异常码 99');
});

test('MBAP 头 round-trip', () => {
  const b = buildMBAP(0x1234, 1, 6);
  const h = parseMbapHeader(b);
  assert.equal(h.tid, 0x1234);
  assert.equal(h.unitId, 1);
  assert.equal(h.len, 6);
});

// ---- RequestQueue ----
test('串行 FIFO：任务按入队顺序执行', async () => {
  const q = new RequestQueue({ timeoutMs: 1000 });
  const order = [];
  await Promise.all([
    q.push(async () => { await sleep(5); order.push('A'); return 'A'; }),
    q.push(async () => { await sleep(1); order.push('B'); return 'B'; }),
    q.push(async () => { await sleep(1); order.push('C'); return 'C'; }),
  ]);
  assert.deepEqual(order, ['A', 'B', 'C']);
});

test('高优先级插队到队首', async () => {
  const q = new RequestQueue({ timeoutMs: 1000 });
  const order = [];
  await Promise.all([
    q.push(async () => { await sleep(5); order.push('A'); }),
    q.push(async () => { await sleep(1); order.push('B'); }),
    q.push(async () => { await sleep(1); order.push('C'); }, { prio: 'high' }),
  ]);
  // C 高优先级，应在 A、B 之前执行
  assert.deepEqual(order, ['C', 'A', 'B']);
});

test('超时抛错且链不断', async () => {
  const q = new RequestQueue({ timeoutMs: 20 });
  await assert.rejects(
    q.push(() => new Promise((r) => setTimeout(r, 200))),
    /超时/,
  );
  // 后续任务仍能正常执行
  const r = await q.push(async () => 'ok');
  assert.equal(r, 'ok');
});

// ---- blockPlanner ----
test('连续点位合并为一块', () => {
  const pts = [
    { id: 'p1', slaveId: 1, fc: 3, addr: 0, span: 1 },
    { id: 'p2', slaveId: 1, fc: 3, addr: 1, span: 1 },
    { id: 'p3', slaveId: 1, fc: 3, addr: 2, span: 1 },
  ];
  const blocks = planBlocks(pts);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].start, 0);
  assert.equal(blocks[0].count, 3);
});

test('间隙过大则分块', () => {
  const pts = [
    { id: 'p1', slaveId: 1, fc: 3, addr: 0, span: 1 },
    { id: 'p2', slaveId: 1, fc: 3, addr: 100, span: 1 },
  ];
  const blocks = planBlocks(pts, { gapTolerance: 8 });
  assert.equal(blocks.length, 2);
});

test('超过 125 寄存器分块', () => {
  const pts = [];
  for (let i = 0; i < 130; i++) pts.push({ id: 'p' + i, slaveId: 1, fc: 3, addr: i, span: 1 });
  const blocks = planBlocks(pts);
  // 0..124 -> 125个, 125..129 -> 5个
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].count, 125);
  assert.equal(blocks[1].count, 5);
});

test('按从站分组', () => {
  const pts = [
    { id: 'a', slaveId: 1, fc: 3, addr: 0, span: 1 },
    { id: 'b', slaveId: 2, fc: 3, addr: 0, span: 1 },
  ];
  const blocks = planBlocks(pts);
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].slaveId, 1);
  assert.equal(blocks[1].slaveId, 2);
});
