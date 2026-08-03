// @ts-check
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

/** 保存工程为 .mbproj（明文 JSON，可拷 U 盘、按井号建模板） */
export async function saveProject(path, project) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(project, null, 2), 'utf8');
}

export async function loadProject(path) {
  const s = await readFile(path, 'utf8');
  const obj = JSON.parse(s);
  if (!obj || !Array.isArray(obj.connections)) throw new Error('不是有效的工程文件');
  return obj;
}
