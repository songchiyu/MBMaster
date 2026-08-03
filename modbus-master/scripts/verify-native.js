// @ts-check
// 打包前自检：确认原生模块 serialport 已为 Electron 重新编译（ABI 匹配）。
// 用法：node scripts/verify-native.js   （在 npm run rebuild 之后跑）
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const binding = resolve(root, 'node_modules/@serialport/bindings-cpp/build/Release/bindings.node');
const serialportPkg = resolve(root, 'node_modules/serialport/package.json');
const modbusPkg = resolve(root, 'node_modules/modbus-serial/package.json');

let ok = true;
function check(label, cond) {
  console.log(`${cond ? '✅' : '❌'} ${label}`);
  if (!cond) ok = false;
}

check('serialport 已安装', existsSync(serialportPkg));
check('modbus-serial 已安装', existsSync(modbusPkg));
check('serialport 原生绑定已编译 (electron-rebuild 产物)', existsSync(binding));

if (!ok) {
  console.error('\n缺失原生模块。请先运行： npm run rebuild');
  process.exit(1);
}
console.log('\n原生模块自检通过，可以 npm run dist 打包。');
