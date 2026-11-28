/* イージング関数（等速・加速・減速・加減速） */
window.ETM = window.ETM || {};

ETM.Easing = {
  linear: (t) => t,
  easeIn: (t) => t * t,
  easeOut: (t) => 1 - (1 - t) * (1 - t),
  easeInOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
};

ETM.EASING_OPTIONS = [
  { value: 'linear', label: '等速 (Linear)' },
  { value: 'easeIn', label: '加速 (Ease In)' },
  { value: 'easeOut', label: '減速 (Ease Out)' },
  { value: 'easeInOut', label: '加減速 (Ease In-Out)' },
];

ETM.ease = function (t, name) {
  const fn = ETM.Easing[name] || ETM.Easing.linear;
  return fn(ETM.clamp01(t));
};
