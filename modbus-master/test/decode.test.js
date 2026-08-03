// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decode } from '../src/shared/decode.js';
import { encode } from '../src/shared/encode.js';
import { TYPES, PERMS } from '../src/shared/dataTypes.js';
import { applyScaling, alarmLevel } from '../src/shared/scaling.js';
import { displayAddr, parseDisplay } from '../src/shared/addressing.js';

// 1) float32 各字节序：encode→decode 往返必须一致
const floatSamples = [0, 3.14, -17.5, 12345.6789, -0.001, 40000.0];
for (const order of Object.keys(PERMS[2])) {
  for (const v of floatSamples) {
    const regs = encode(v, 'float32', order);
    const back = decode(regs, 0, 'float32', order);
    test(`float32 往返 ${order} v=${v}`, () => {
      assert.ok(Math.abs(back - v) < 1e-3, `got ${back}`);
    });
  }
}

// 2) int32 各字节序往返
const intSamples = [0, 1, -1, 2147483647, -2147483648, 123456];
for (const order of Object.keys(PERMS[2])) {
  for (const v of intSamples) {
    const regs = encode(v, 'int32', order);
    const back = decode(regs, 0, 'int32', order);
    test(`int32 往返 ${order} v=${v}`, () => {
      assert.equal(back, v);
    });
  }
}

// 3) 与手机版一致的 ABCD big-endian：3.14 的已知寄存器对
test('float32 ABCD 3.14 已知样本', () => {
  // 3.14 的 big-endian 字节：0x4048F5C3 → hi=0x4048, lo=0xF5C3
  const regs = [0x4048, 0xF5C3];
  assert.ok(Math.abs(decode(regs, 0, 'float32', 'ABCD') - 3.14) < 1e-4);
});

// 4) float64 往返
for (const order of Object.keys(PERMS[4])) {
  const v = 123456.789012;
  const regs = encode(v, 'float64', order);
  test(`float64 往返 ${order}`, () => {
    assert.ok(Math.abs(decode(regs, 0, 'float64', order) - v) < 1e-6);
  });
}

// 5) uint16 / int16
test('uint16/int16', () => {
  assert.equal(decode([0xFFFF], 0, 'uint16'), 65535);
  assert.equal(decode([0xFFFF], 0, 'int16'), -1);
  assert.deepEqual(encode(-1, 'int16'), [0xFFFF]);
});

// 6) 4-20mA 工程换算
test('scaling mA 4-20mA → 0-100kPa', () => {
  assert.ok(Math.abs(applyScaling(4000, { mode: 'mA', rawLo: 4000, rawHi: 20000, engLo: 0, engHi: 100 }) - 0) < 1e-6);
  assert.ok(Math.abs(applyScaling(12000, { mode: 'mA', rawLo: 4000, rawHi: 20000, engLo: 0, engHi: 100 }) - 50) < 1e-6);
  assert.ok(Math.abs(applyScaling(20000, { mode: 'mA', rawLo: 4000, rawHi: 20000, engLo: 0, engHi: 100 }) - 100) < 1e-6);
});

// 7) 地址表示法
test('addressing', () => {
  assert.equal(displayAddr(4, 0), '40001');
  assert.equal(displayAddr(4, 1233), '41234');
  assert.deepEqual(parseDisplay('40001'), { fc: 4, addr0: 0 });
  assert.deepEqual(parseDisplay('41234'), { fc: 4, addr0: 1233 });
  assert.deepEqual(parseDisplay('30010'), { fc: 3, addr0: 9 });
});

// 8) 报警等级
test('alarmLevel', () => {
  const al = { enabled: true, lo: 10, ll: 5, hi: 90, hh: 95, deadband: 0 };
  assert.equal(alarmLevel(3, al), 'll');
  assert.equal(alarmLevel(50, al), 'normal');
  assert.equal(alarmLevel(92, al), 'hi');
  assert.equal(alarmLevel(99, al), 'hh');
  assert.equal(alarmLevel(7, al), 'lo');
  assert.equal(alarmLevel(50, { enabled: false }), 'normal');
});
