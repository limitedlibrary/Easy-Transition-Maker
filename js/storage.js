/* 設定の保存・読み込み（JSON書き出し／読み込み、ブラウザ内保存、初期化） */
window.ETM = window.ETM || {};

ETM.STORAGE_KEY = 'easy-transition-maker:v1';
ETM.SCHEMA_VERSION = 1;

ETM.createDefaultState = function () {
  const transitionParams = {};
  ETM.TRANSITION_ORDER.forEach((id) => {
    transitionParams[id] = ETM.getDefaultParams(id);
  });
  return {
    version: ETM.SCHEMA_VERSION,
    selectedTransition: 'fade',
    transitionParams,
    sceneA: ETM.createDefaultScene('A'),
    sceneB: ETM.createDefaultScene('B'),
    loop: true,
  };
};

// 保存用に画像キャッシュ(_img)などの内部プロパティを除いた素のオブジェクトを作る
function sanitizeScene(scene) {
  return {
    bgColor: scene.bgColor,
    textColor: scene.textColor,
    text: scene.text,
    image: scene.image || null,
  };
}

ETM.serializeState = function (state) {
  return {
    version: ETM.SCHEMA_VERSION,
    selectedTransition: state.selectedTransition,
    transitionParams: ETM.deepClone(state.transitionParams),
    sceneA: sanitizeScene(state.sceneA),
    sceneB: sanitizeScene(state.sceneB),
    loop: !!state.loop,
  };
};

// 読み込んだ JSON を安全にデフォルト値へマージする
ETM.normalizeLoadedState = function (raw) {
  const def = ETM.createDefaultState();
  if (!raw || typeof raw !== 'object') return def;

  const result = ETM.createDefaultState();

  if (raw.selectedTransition && ETM.TRANSITIONS[raw.selectedTransition]) {
    result.selectedTransition = raw.selectedTransition;
  }

  if (raw.transitionParams && typeof raw.transitionParams === 'object') {
    ETM.TRANSITION_ORDER.forEach((id) => {
      const defaults = ETM.getDefaultParams(id);
      const loaded = raw.transitionParams[id];
      if (loaded && typeof loaded === 'object') {
        result.transitionParams[id] = Object.assign({}, defaults, loaded);
      } else {
        result.transitionParams[id] = defaults;
      }
    });
  }

  ['sceneA', 'sceneB'].forEach((key) => {
    const which = key === 'sceneA' ? 'A' : 'B';
    const defaults = ETM.createDefaultScene(which);
    const loaded = raw[key];
    if (loaded && typeof loaded === 'object') {
      result[key] = Object.assign({}, defaults, {
        bgColor: typeof loaded.bgColor === 'string' ? loaded.bgColor : defaults.bgColor,
        textColor: typeof loaded.textColor === 'string' ? loaded.textColor : defaults.textColor,
        text: typeof loaded.text === 'string' ? loaded.text : defaults.text,
        image: typeof loaded.image === 'string' ? loaded.image : null,
      });
    }
  });

  if (typeof raw.loop === 'boolean') {
    result.loop = raw.loop;
  }

  return result;
};

ETM.downloadJson = function (data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

ETM.readJsonFile = function (file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        resolve(JSON.parse(reader.result));
      } catch (e) {
        reject(e);
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
};

ETM.saveToLocalStorage = function (state) {
  try {
    const payload = ETM.serializeState(state);
    localStorage.setItem(ETM.STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch (e) {
    console.error('localStorage への保存に失敗しました', e);
    return false;
  }
};

ETM.loadFromLocalStorage = function () {
  try {
    const raw = localStorage.getItem(ETM.STORAGE_KEY);
    if (!raw) return null;
    return ETM.normalizeLoadedState(JSON.parse(raw));
  } catch (e) {
    console.error('localStorage からの読み込みに失敗しました', e);
    return null;
  }
};

ETM.hasLocalStorageSave = function () {
  try {
    return !!localStorage.getItem(ETM.STORAGE_KEY);
  } catch (e) {
    return false;
  }
};
