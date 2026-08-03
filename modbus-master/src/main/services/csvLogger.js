// @ts-check
// CSV 流式记录器：仿真数据落盘，带 BOM 方便 Excel 打开中文不乱码。
import { createWriteStream, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export class CsvLogger {
  /** @param {string} path @param {string[]} columns */
  constructor(path, columns) {
    this.path = path;
    mkdirSync(dirname(path), { recursive: true });
    this.stream = createWriteStream(path, { encoding: 'utf8' });
    this.stream.write('﻿' + columns.join(',') + '\n'); // BOM
  }
  row(values) {
    const line = values
      .map((v) => (typeof v === 'number' || typeof v === 'boolean' ? String(v) : `"${String(v).replace(/"/g, '""')}"`))
      .join(',');
    this.stream.write(line + '\n');
  }
  close() {
    return new Promise((res) => this.stream.end(res));
  }
}
