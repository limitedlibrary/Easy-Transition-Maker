/*
 * UI 構築処理。DOM の組み立てとイベントバインドのみを担当し、
 * 演出の描画ロジック（transitions.js）とは分離している。
 */
window.ETM = window.ETM || {};
ETM.UI = {};

function el(tag, attrs, children) {
  const node = document.createElement(tag);
  if (attrs) {
    Object.keys(attrs).forEach((k) => {
      if (k === 'class') node.className = attrs[k];
      else if (k === 'text') node.textContent = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
  }
  (children || []).forEach((c) => c && node.appendChild(c));
  return node;
}

// ---- 汎用フィールド（range / select / color / text）----
function buildField(fieldDef, value, onChange) {
  const row = el('div', { class: 'field-row' });
  const unit = fieldDef.unit || '';
  const label = el('label', { text: unit ? `${fieldDef.label} (${unit})` : fieldDef.label });
  row.appendChild(label);
  const controlRow = el('div', { class: 'field-control-row' });
  row.appendChild(controlRow);

  if (fieldDef.type === 'range') {
    const slider = el('input', {
      type: 'range',
      min: fieldDef.min,
      max: fieldDef.max,
      step: fieldDef.step,
    });
    slider.value = value;
    const num = el('input', {
      type: 'number',
      min: fieldDef.min,
      max: fieldDef.max,
      step: fieldDef.step,
    });
    num.value = value;

    slider.addEventListener('input', () => {
      num.value = slider.value;
      onChange(parseFloat(slider.value));
    });
    num.addEventListener('input', () => {
      let v = parseFloat(num.value);
      if (isNaN(v)) return;
      v = ETM.clamp(v, fieldDef.min, fieldDef.max);
      slider.value = v;
      onChange(v);
    });
    controlRow.appendChild(slider);
    controlRow.appendChild(num);
  } else if (fieldDef.type === 'select') {
    const select = el('select', {});
    fieldDef.options.forEach((opt) => {
      const o = el('option', { value: opt.value, text: opt.label });
      select.appendChild(o);
    });
    select.value = value;
    select.addEventListener('change', () => onChange(select.value));
    controlRow.appendChild(select);
  } else if (fieldDef.type === 'color') {
    const color = el('input', { type: 'color' });
    color.value = value;
    const hex = el('input', { type: 'text', class: 'color-hex' });
    hex.value = value;
    color.addEventListener('input', () => {
      hex.value = color.value;
      onChange(color.value);
    });
    hex.addEventListener('change', () => {
      let v = hex.value.trim();
      if (!/^#?[0-9a-fA-F]{6}$/.test(v)) {
        hex.value = color.value;
        return;
      }
      if (v[0] !== '#') v = '#' + v;
      color.value = v;
      hex.value = v;
      onChange(v);
    });
    controlRow.appendChild(color);
    controlRow.appendChild(hex);
  } else if (fieldDef.type === 'text') {
    const text = el('input', { type: 'text', class: 'text-input' });
    text.value = value;
    text.addEventListener('input', () => onChange(text.value));
    controlRow.appendChild(text);
  }

  return row;
}

// ---- 左: 演出プリセット一覧 ----
ETM.UI.renderPresetList = function (container, currentId, onSelect) {
  container.innerHTML = '';
  ETM.TRANSITION_ORDER.forEach((id) => {
    const def = ETM.TRANSITIONS[id];
    const li = el('li', {});
    const btn = el('button', {
      class: 'preset-item' + (id === currentId ? ' active' : ''),
      type: 'button',
      text: def.label,
    });
    btn.addEventListener('click', () => onSelect(id));
    li.appendChild(btn);
    container.appendChild(li);
  });
};

// ---- 右: 演出パラメータパネル ----
ETM.UI.renderParamPanel = function (container, transitionDef, params, onChange) {
  container.innerHTML = '';
  transitionDef.schema.forEach((fieldDef) => {
    const row = buildField(fieldDef, params[fieldDef.key], (val) => onChange(fieldDef.key, val));
    container.appendChild(row);
  });
};

// ---- シーンエディタ（背景色・文字・文字色・画像） ----
ETM.UI.renderSceneEditor = function (container, scene, handlers) {
  container.innerHTML = '';

  container.appendChild(
    buildField(
      { label: '背景色', type: 'color' },
      scene.bgColor,
      (v) => handlers.onChange('bgColor', v)
    )
  );

  container.appendChild(
    buildField(
      { label: '表示する文字', type: 'text' },
      scene.text,
      (v) => handlers.onChange('text', v)
    )
  );

  container.appendChild(
    buildField(
      { label: '文字の色', type: 'color' },
      scene.textColor,
      (v) => handlers.onChange('textColor', v)
    )
  );

  // 画像
  const imgRow = el('div', { class: 'field-row' });
  imgRow.appendChild(el('label', { text: '画像（任意）' }));
  const imageRowInner = el('div', { class: 'image-row' });
  const thumb = el('div', { class: 'image-thumb' });
  if (scene.image) thumb.style.backgroundImage = `url(${scene.image})`;
  const fileInput = el('input', { type: 'file', accept: 'image/*' });
  const removeBtn = el('button', { type: 'button', class: 'btn btn-sm', text: '削除' });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      thumb.style.backgroundImage = `url(${reader.result})`;
      handlers.onImageChange(reader.result);
    };
    reader.readAsDataURL(file);
  });

  removeBtn.addEventListener('click', () => {
    thumb.style.backgroundImage = '';
    fileInput.value = '';
    handlers.onImageChange(null);
  });

  imageRowInner.appendChild(thumb);
  imageRowInner.appendChild(fileInput);
  imageRowInner.appendChild(removeBtn);
  imgRow.appendChild(imageRowInner);
  container.appendChild(imgRow);
};

ETM.UI.formatTime = function (ms) {
  return Math.round(ms);
};
