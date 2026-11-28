/* 汎用ユーティリティ関数群 */
window.ETM = window.ETM || {};

ETM.clamp01 = (v) => Math.min(1, Math.max(0, v));
ETM.clamp = (v, min, max) => Math.min(max, Math.max(min, v));
ETM.lerp = (a, b, t) => a + (b - a) * t;

// 決定論的な疑似乱数生成器（mulberry32）。同じシードなら毎フレーム同じ値を返す。
ETM.seededRandom = function (seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

ETM.hexToRgb = function (hex) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec((hex || '').trim());
  if (!m) return { r: 255, g: 255, b: 255 };
  return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
};

ETM.rgba = function (hex, alpha) {
  const c = ETM.hexToRgb(hex);
  return `rgba(${c.r},${c.g},${c.b},${ETM.clamp01(alpha)})`;
};

ETM.makeLinearGradient = function (ctx, x0, y0, x1, y1, colorA, colorB) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, colorA);
  g.addColorStop(1, colorB);
  return g;
};

ETM.deepClone = function (obj) {
  return JSON.parse(JSON.stringify(obj));
};
