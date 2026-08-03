// @ts-check
// electron-vite 配置：三段 main / preload / renderer 分离。
// 关键：用 externalizeDepsPlugin 把所有依赖（含 serialport / modbus-serial 原生模块）
// 排除出打包，交给 electron-rebuild 编译 + electron-builder 拷贝 node_modules。
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import { resolve } from 'node:path';

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      lib: { entry: resolve('src/main/index.js'), formats: ['es'], fileName: () => 'index.js' },
      outDir: 'out/main',
      rollupOptions: { output: { entryFileNames: 'index.js' } },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      lib: { entry: resolve('src/preload/index.js'), formats: ['cjs'], fileName: () => 'index.js' },
      outDir: 'out/preload',
      rollupOptions: { output: { entryFileNames: 'index.js' } },
    },
  },
  renderer: {
    root: 'src/renderer',
    build: {
      outDir: 'out/renderer',
      rollupOptions: {
        input: { index: resolve('src/renderer/index.html') },
      },
    },
  },
});
