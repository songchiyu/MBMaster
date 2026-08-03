// 渲染进程侧对 window.mb 的薄封装。所有 IPC 都走这里，方便以后统一加日志/超时。
// 注意：shared/ 是 ESM 源码，会被 vite 一并打包，主/渲共用同一份解码逻辑。
export const mb = window.mb;
