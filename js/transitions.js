/*
 * トランジション（演出）の定義。
 * 各トランジションは { id, label, description, schema, render } を持つ。
 * schema はパラメータ設定パネルを動的生成するための項目一覧。
 * render(ctx, w, h, progress, params, sceneA, sceneB) が実際の描画処理。
 *   - progress: 0〜1 の生の再生位置（イージング適用前）
 *   - sceneA / sceneB: 事前描画済みのオフスクリーン canvas
 *
 * 演出処理（本ファイル）と UI 処理（ui.js）は分離しており、
 * 新しい演出を追加する場合は ETM.TRANSITIONS にエントリを追加するだけでよい。
 */
window.ETM = window.ETM || {};

const { clamp01, lerp, seededRandom, rgba, makeLinearGradient } = ETM;

// ---- 共通パラメータ定義（ベース） ----
const BASE = {
  duration: { key: 'duration', label: '演出時間', type: 'range', min: 200, max: 5000, step: 50, unit: 'ms', default: 1000 },
  easing: { key: 'easing', label: 'イージング', type: 'select', options: ETM.EASING_OPTIONS, default: 'easeInOut' },
  mainColor: { key: 'mainColor', label: 'メインカラー', type: 'color', default: '#ffffff' },
  subColor: { key: 'subColor', label: 'サブカラー', type: 'color', default: '#222233' },
  angle: { key: 'angle', label: '回転角度', type: 'range', min: 0, max: 180, step: 1, unit: '°', default: 45 },
  size: { key: 'size', label: '図形の大きさ', type: 'range', min: 1, max: 100, step: 1, default: 50 },
  count: { key: 'count', label: '図形・粒子の数', type: 'range', min: 1, max: 60, step: 1, default: 12 },
  stagger: { key: 'stagger', label: '動き出すタイミングの差', type: 'range', min: 0, max: 1, step: 0.01, default: 0.35 },
  opacity: { key: 'opacity', label: '透明度', type: 'range', min: 0, max: 1, step: 0.01, default: 1 },
  switchPoint: { key: 'switchPoint', label: 'シーン切替タイミング', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
};

function pdef(base, overrides) {
  return Object.assign({}, base, overrides || {});
}

ETM.TRANSITIONS = {
  // ---------------------------------------------------------- フェード
  fade: {
    id: 'fade',
    label: 'フェード',
    description: '徐々に画面が切り替わる。メインカラーへフェードしてから次のシーンへ戻る。',
    schema: [
      BASE.duration,
      BASE.easing,
      pdef(BASE.mainColor, { label: 'フラッシュカラー' }),
      pdef(BASE.opacity, { label: 'フラッシュの強さ' }),
      pdef(BASE.switchPoint, { label: '色が最も濃くなるタイミング' }),
    ],
    render(ctx, w, h, progress, p, A, B) {
      const t = ETM.ease(progress, p.easing);
      const sp = clamp01(p.switchPoint);
      ctx.clearRect(0, 0, w, h);
      if (t < sp) {
        ctx.drawImage(A, 0, 0, w, h);
        const local = sp > 0 ? t / sp : 1;
        ctx.globalAlpha = clamp01(local * p.opacity);
        ctx.fillStyle = p.mainColor;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      } else {
        ctx.drawImage(B, 0, 0, w, h);
        const local = sp < 1 ? (t - sp) / (1 - sp) : 0;
        ctx.globalAlpha = clamp01((1 - local) * p.opacity);
        ctx.fillStyle = p.mainColor;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
    },
  },

  // ---------------------------------------------------------- ワイプ
  wipe: {
    id: 'wipe',
    label: 'ワイプ',
    description: '横方向や縦方向から画面が切り替わる。',
    schema: [
      BASE.duration,
      BASE.easing,
      {
        key: 'direction',
        label: '移動方向',
        type: 'select',
        default: 'right',
        options: [
          { value: 'right', label: '左 → 右' },
          { value: 'left', label: '右 → 左' },
          { value: 'down', label: '上 → 下' },
          { value: 'up', label: '下 → 上' },
        ],
      },
      BASE.mainColor,
      BASE.subColor,
      pdef(BASE.size, { label: '境界線の太さ' }),
    ],
    render(ctx, w, h, progress, p, A, B) {
      const t = ETM.ease(progress, p.easing);
      const barPx = lerp(2, Math.max(w, h) * 0.08, p.size / 100);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(A, 0, 0, w, h);

      let edge;
      ctx.save();
      switch (p.direction) {
        case 'right':
          edge = t * w;
          ctx.beginPath();
          ctx.rect(0, 0, edge, h);
          ctx.clip();
          ctx.drawImage(B, 0, 0, w, h);
          ctx.restore();
          ctx.fillStyle = makeLinearGradient(ctx, edge - barPx, 0, edge, 0, p.subColor, p.mainColor);
          ctx.fillRect(edge - barPx, 0, barPx, h);
          break;
        case 'left':
          edge = w - t * w;
          ctx.beginPath();
          ctx.rect(edge, 0, w - edge, h);
          ctx.clip();
          ctx.drawImage(B, 0, 0, w, h);
          ctx.restore();
          ctx.fillStyle = makeLinearGradient(ctx, edge, 0, edge + barPx, 0, p.mainColor, p.subColor);
          ctx.fillRect(edge, 0, barPx, h);
          break;
        case 'down':
          edge = t * h;
          ctx.beginPath();
          ctx.rect(0, 0, w, edge);
          ctx.clip();
          ctx.drawImage(B, 0, 0, w, h);
          ctx.restore();
          ctx.fillStyle = makeLinearGradient(ctx, 0, edge - barPx, 0, edge, p.subColor, p.mainColor);
          ctx.fillRect(0, edge - barPx, w, barPx);
          break;
        case 'up':
          edge = h - t * h;
          ctx.beginPath();
          ctx.rect(0, edge, w, h - edge);
          ctx.clip();
          ctx.drawImage(B, 0, 0, w, h);
          ctx.restore();
          ctx.fillStyle = makeLinearGradient(ctx, 0, edge, 0, edge + barPx, p.mainColor, p.subColor);
          ctx.fillRect(0, edge, w, barPx);
          break;
      }
    },
  },

  // ---------------------------------------------------------- 斜めワイプ
  diagonalWipe: {
    id: 'diagonalWipe',
    label: '斜めワイプ',
    description: '斜め方向に境界が移動して画面が切り替わる。',
    schema: [
      BASE.duration,
      BASE.easing,
      pdef(BASE.angle, { label: '境界の傾き' }),
      {
        key: 'direction',
        label: '移動方向',
        type: 'select',
        default: 'forward',
        options: [
          { value: 'forward', label: '順方向' },
          { value: 'backward', label: '逆方向' },
        ],
      },
      BASE.mainColor,
      BASE.subColor,
      pdef(BASE.size, { label: '境界線の太さ' }),
    ],
    render(ctx, w, h, progress, p, A, B) {
      const t = ETM.ease(progress, p.easing);
      const dir = p.direction === 'backward' ? -1 : 1;
      const angleRad = ((p.angle || 0) * Math.PI) / 180;
      const diag = Math.sqrt(w * w + h * h);
      const barPx = lerp(2, diag * 0.06, p.size / 100);
      const sweep = lerp(-diag, diag, t) * dir;

      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(A, 0, 0, w, h);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(angleRad);
      ctx.beginPath();
      if (dir > 0) {
        ctx.rect(-diag, -diag, sweep + diag, diag * 2);
      } else {
        ctx.rect(sweep, -diag, diag - sweep, diag * 2);
      }
      ctx.clip();
      ctx.rotate(-angleRad);
      ctx.translate(-w / 2, -h / 2);
      ctx.drawImage(B, 0, 0, w, h);
      ctx.restore();

      // 境界線バー
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(angleRad);
      const x = dir > 0 ? sweep : sweep;
      ctx.fillStyle = makeLinearGradient(ctx, x - barPx / 2, 0, x + barPx / 2, 0, p.mainColor, p.subColor);
      ctx.fillRect(x - barPx / 2, -diag, barPx, diag * 2);
      ctx.restore();
    },
  },

  // ---------------------------------------------------------- 円形
  circular: {
    id: 'circular',
    label: '円形',
    description: '円が拡大・縮小することで画面が切り替わる。',
    schema: [
      BASE.duration,
      BASE.easing,
      {
        key: 'direction',
        label: '起点の位置',
        type: 'select',
        default: 'center',
        options: [
          { value: 'center', label: '中央' },
          { value: 'topLeft', label: '左上' },
          { value: 'topRight', label: '右上' },
          { value: 'bottomLeft', label: '左下' },
          { value: 'bottomRight', label: '右下' },
        ],
      },
      pdef(BASE.size, { label: '円の広がる範囲', default: 100, max: 150 }),
      pdef(BASE.mainColor, { label: '縁取りカラー' }),
      pdef(BASE.subColor, { label: '縁取りサブカラー' }),
    ],
    render(ctx, w, h, progress, p, A, B) {
      const t = ETM.ease(progress, p.easing);
      let ox, oy;
      switch (p.direction) {
        case 'topLeft': ox = 0; oy = 0; break;
        case 'topRight': ox = w; oy = 0; break;
        case 'bottomLeft': ox = 0; oy = h; break;
        case 'bottomRight': ox = w; oy = h; break;
        default: ox = w / 2; oy = h / 2;
      }
      const corners = [
        [0, 0], [w, 0], [0, h], [w, h],
      ];
      let maxDist = 0;
      corners.forEach(([cx, cy]) => {
        const d = Math.hypot(cx - ox, cy - oy);
        if (d > maxDist) maxDist = d;
      });
      const maxRadius = maxDist * (p.size / 100);
      const radius = t * maxRadius;

      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(A, 0, 0, w, h);

      ctx.save();
      ctx.beginPath();
      ctx.arc(ox, oy, Math.max(radius, 0.01), 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(B, 0, 0, w, h);
      ctx.restore();

      if (radius > 1 && t < 1) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(ox, oy, radius, 0, Math.PI * 2);
        ctx.lineWidth = Math.max(2, h * 0.015);
        ctx.strokeStyle = rgba(p.subColor, 0.6);
        ctx.lineWidth = Math.max(4, h * 0.03);
        ctx.stroke();
        ctx.lineWidth = Math.max(2, h * 0.012);
        ctx.strokeStyle = p.mainColor;
        ctx.stroke();
        ctx.restore();
      }
    },
  },

  // ---------------------------------------------------------- ストライプ
  stripe: {
    id: 'stripe',
    label: 'ストライプ',
    description: '複数の帯が順番に画面を覆うように切り替わる。',
    schema: [
      BASE.duration,
      BASE.easing,
      {
        key: 'direction',
        label: '帯の向き',
        type: 'select',
        default: 'vertical',
        options: [
          { value: 'vertical', label: '縦の帯（上→下に開く）' },
          { value: 'horizontal', label: '横の帯（左→右に開く）' },
        ],
      },
      pdef(BASE.count, { label: '帯の数', default: 8, min: 2, max: 30 }),
      BASE.stagger,
      BASE.mainColor,
      BASE.subColor,
      pdef(BASE.size, { label: '境界線の太さ', default: 20 }),
    ],
    render(ctx, w, h, progress, p, A, B) {
      const t = ETM.ease(progress, p.easing);
      const count = Math.max(1, Math.round(p.count));
      const stagger = clamp01(p.stagger);
      const perDur = 1 / (1 + (count - 1) * stagger);
      const barPx = lerp(1, Math.max(w, h) * 0.02, p.size / 100);
      const vertical = p.direction === 'vertical';

      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(A, 0, 0, w, h);

      for (let i = 0; i < count; i++) {
        const start = i * stagger * perDur;
        const local = clamp01((t - start) / perDur);
        if (local <= 0) continue;
        const colorA = i % 2 === 0 ? p.mainColor : p.subColor;
        const colorB = i % 2 === 0 ? p.subColor : p.mainColor;

        if (vertical) {
          const colW = w / count;
          const x0 = i * colW;
          const edge = local * h;
          ctx.save();
          ctx.beginPath();
          ctx.rect(x0, 0, colW, edge);
          ctx.clip();
          ctx.drawImage(B, 0, 0, w, h);
          ctx.restore();
          if (local < 1) {
            ctx.fillStyle = makeLinearGradient(ctx, x0, edge - barPx, x0, edge, colorA, colorB);
            ctx.fillRect(x0, Math.max(0, edge - barPx), colW, barPx);
          }
        } else {
          const rowH = h / count;
          const y0 = i * rowH;
          const edge = local * w;
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, y0, edge, rowH);
          ctx.clip();
          ctx.drawImage(B, 0, 0, w, h);
          ctx.restore();
          if (local < 1) {
            ctx.fillStyle = makeLinearGradient(ctx, edge - barPx, y0, edge, y0, colorA, colorB);
            ctx.fillRect(Math.max(0, edge - barPx), y0, barPx, rowH);
          }
        }
      }
    },
  },

  // ---------------------------------------------------------- モザイク
  mosaic: {
    id: 'mosaic',
    label: 'モザイク',
    description: '複数の四角形が順番に画面を覆い、切り替わる。',
    schema: [
      BASE.duration,
      BASE.easing,
      pdef(BASE.count, { label: 'マスの数', default: 24, min: 4, max: 200 }),
      BASE.stagger,
      BASE.mainColor,
      BASE.subColor,
      pdef(BASE.size, { label: 'マスの隙間', default: 10, max: 50 }),
      pdef(BASE.switchPoint, { label: '各マスの色が最も濃くなるタイミング' }),
    ],
    render(ctx, w, h, progress, p, A, B) {
      const t = ETM.ease(progress, p.easing);
      const sp = clamp01(p.switchPoint) || 0.0001;
      const spInv = 1 - clamp01(p.switchPoint) || 0.0001;
      const total = Math.max(4, Math.round(p.count));
      const cols = Math.max(1, Math.round(Math.sqrt(total * (w / h))));
      const rows = Math.max(1, Math.ceil(total / cols));
      const gap = lerp(0, Math.min(w, h) * 0.04, p.size / 100);
      const cellW = w / cols;
      const cellH = h / rows;
      const stagger = clamp01(p.stagger);
      const rng = seededRandom(9973 + cols * 131 + rows);

      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(A, 0, 0, w, h);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const delayFactor = rng();
          const start = delayFactor * stagger * 0.85;
          const dur = Math.max(0.05, 1 - start);
          const local = clamp01((t - start) / dur);
          if (local <= 0) continue;

          const x0 = c * cellW;
          const y0 = r * cellH;
          const x = x0 + gap / 2;
          const y = y0 + gap / 2;
          const cw = Math.max(0, cellW - gap);
          const ch = Math.max(0, cellH - gap);

          ctx.save();
          ctx.beginPath();
          ctx.rect(x, y, cw, ch);
          ctx.clip();

          if (local < sp) {
            const localFlash = sp > 0 ? local / sp : 1;
            ctx.drawImage(A, 0, 0, w, h);
            ctx.fillStyle = rgba(p.mainColor, localFlash);
            ctx.fillRect(x, y, cw, ch);
          } else {
            const localFlash = spInv > 0 ? (local - sp) / spInv : 1;
            ctx.drawImage(B, 0, 0, w, h);
            ctx.fillStyle = rgba(p.subColor, 1 - localFlash);
            ctx.fillRect(x, y, cw, ch);
          }
          ctx.restore();
        }
      }
    },
  },

  // ---------------------------------------------------------- パーティクル
  particle: {
    id: 'particle',
    label: 'パーティクル',
    description: '粒子が広がることで画面が切り替わる。',
    schema: [
      BASE.duration,
      BASE.easing,
      {
        key: 'direction',
        label: '発生位置',
        type: 'select',
        default: 'center',
        options: [
          { value: 'center', label: '中央から' },
          { value: 'edges', label: '画面端から' },
          { value: 'random', label: 'ランダム' },
        ],
      },
      pdef(BASE.count, { label: '粒子の数', default: 40, max: 150 }),
      pdef(BASE.size, { label: '粒子の大きさ', default: 40 }),
      BASE.stagger,
      BASE.opacity,
      BASE.mainColor,
      BASE.subColor,
      pdef(BASE.switchPoint, { label: 'シーン切替タイミング' }),
    ],
    render(ctx, w, h, progress, p, A, B) {
      const t = ETM.ease(progress, p.easing);
      const sp = clamp01(p.switchPoint);
      const count = Math.max(1, Math.round(p.count));
      const stagger = clamp01(p.stagger);
      const rng = seededRandom(424242 + count);

      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(t < sp ? A : B, 0, 0, w, h);

      for (let i = 0; i < count; i++) {
        const rA = rng();
        const rB = rng();
        const rC = rng();
        const rD = rng();
        const rEdge = rng();

        let sx, sy;
        if (p.direction === 'edges') {
          const edge = Math.floor(rEdge * 4);
          if (edge === 0) { sx = rA * w; sy = 0; }
          else if (edge === 1) { sx = rA * w; sy = h; }
          else if (edge === 2) { sx = 0; sy = rA * h; }
          else { sx = w; sy = rA * h; }
        } else if (p.direction === 'random') {
          sx = rA * w;
          sy = rB * h;
        } else {
          sx = w / 2;
          sy = h / 2;
        }
        const tx = rC * w;
        const ty = rD * h;

        const start = (i / count) * stagger * 0.85;
        const dur = Math.max(0.05, 1 - start);
        const local = clamp01((t - start) / dur);
        if (local <= 0) continue;

        const moveT = ETM.ease(local, 'easeOut');
        const px = lerp(sx, tx, moveT);
        const py = lerp(sy, ty, moveT);
        const envelope = local < 0.5 ? local * 2 : (1 - local) * 2;
        const alpha = clamp01(envelope * p.opacity);
        if (alpha <= 0.01) continue;

        const radius = lerp(1.5, Math.max(w, h) * 0.03, p.size / 100) * (0.5 + rB * 0.8);
        const color = i % 2 === 0 ? p.mainColor : p.subColor;

        ctx.beginPath();
        ctx.fillStyle = rgba(color, alpha);
        ctx.arc(px, py, Math.max(0.5, radius), 0, Math.PI * 2);
        ctx.fill();
      }
    },
  },
};

ETM.TRANSITION_ORDER = ['fade', 'wipe', 'diagonalWipe', 'circular', 'stripe', 'mosaic', 'particle'];

ETM.getDefaultParams = function (transitionId) {
  const def = ETM.TRANSITIONS[transitionId];
  const out = {};
  def.schema.forEach((field) => {
    out[field.key] = field.default;
  });
  return out;
};
