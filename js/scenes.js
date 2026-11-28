/* シーン（切り替え前後の画面）の定義と描画 */
window.ETM = window.ETM || {};

ETM.createDefaultScene = function (which) {
  if (which === 'A') {
    return {
      bgColor: '#1b2a4a',
      textColor: '#ffffff',
      text: 'SCENE A',
      image: null, // dataURL
    };
  }
  return {
    bgColor: '#4a1b36',
    textColor: '#ffffff',
    text: 'SCENE B',
    image: null,
  };
};

// scene._img に読み込んだ Image オブジェクトをキャッシュする（JSON には保存しない）
ETM.loadSceneImage = function (scene, dataUrl, onReady) {
  if (!dataUrl) {
    scene.image = null;
    scene._img = null;
    if (onReady) onReady();
    return;
  }
  const img = new Image();
  img.onload = () => {
    scene.image = dataUrl;
    scene._img = img;
    if (onReady) onReady();
  };
  img.onerror = () => {
    scene.image = null;
    scene._img = null;
    if (onReady) onReady();
  };
  img.src = dataUrl;
};

ETM.renderScene = function (ctx, scene, w, h) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = scene.bgColor || '#000000';
  ctx.fillRect(0, 0, w, h);

  const img = scene._img;
  if (img && img.complete && img.naturalWidth > 0) {
    const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
    const iw = img.naturalWidth * scale;
    const ih = img.naturalHeight * scale;
    ctx.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
  }

  if (scene.text) {
    ctx.fillStyle = scene.textColor || '#ffffff';
    ctx.font = `bold ${Math.round(h * 0.11)}px "Hiragino Sans", "Noto Sans JP", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = h * 0.02;
    ctx.shadowOffsetY = h * 0.005;
    ctx.fillText(scene.text, w / 2, h / 2);
  }
  ctx.restore();
};
