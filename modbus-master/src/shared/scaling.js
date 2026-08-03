// @ts-check
// 工程单位换算：把原始值（已解码的数值或原始 uint16）转成工程值。
// cfg.mode: 'none' | 'linear' | 'mA'
//   linear: eng = raw * scale + offset
//   mA:     4-20mA 标准，raw∈[rawLo,rawHi] → eng∈[engLo,engHi]（默认 4000~20000 → 0~100）

/**
 * @param {number} raw
 * @param {{mode?:string,scale?:number,offset?:number,rawLo?:number,rawHi?:number,engLo?:number,engHi?:number}} [cfg]
 * @returns {number}
 */
export function applyScaling(raw, cfg) {
  if (!cfg || !cfg.mode || cfg.mode === 'none') return raw;
  if (cfg.mode === 'linear') {
    return raw * (cfg.scale ?? 1) + (cfg.offset ?? 0);
  }
  if (cfg.mode === 'mA') {
    const rLo = cfg.rawLo ?? 4000, rHi = cfg.rawHi ?? 20000;
    const eLo = cfg.engLo ?? 0, eHi = cfg.engHi ?? 100;
    if (rHi === rLo) return raw;
    return ((raw - rLo) / (rHi - rLo)) * (eHi - eLo) + eLo;
  }
  return raw;
}

/** 求报警等级：LL/L/H/HH，带死区（deadband）。返回 'll'|'lo'|'normal'|'hi'|'hh'|'stale' */
export function alarmLevel(value, al) {
  if (al == null || !al.enabled) return 'normal';
  const db = al.deadband ?? 0;
  if (al.hh != null && value >= al.hh + db) return 'hh';
  if (al.hi != null && value >= al.hi + db) return 'hi';
  if (al.ll != null && value <= al.ll - db) return 'll';
  if (al.lo != null && value <= al.lo - db) return 'lo';
  return 'normal';
}
