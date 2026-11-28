/*
 * アプリのエントリーポイント。状態管理・再生ループ・各UIコンポーネントの結線を行う。
 */
(function () {
  let state;
  const playback = { isPlaying: false, elapsed: 0, lastFrameTime: null };

  let canvas, ctx, W, H;
  let sceneCanvasA, sceneCanvasB, ctxA, ctxB;

  function getCurrentDuration() {
    return state.transitionParams[state.selectedTransition].duration;
  }

  function renderSceneCanvas(which) {
    const scene = which === 'A' ? state.sceneA : state.sceneB;
    const cctx = which === 'A' ? ctxA : ctxB;
    ETM.renderScene(cctx, scene, W, H);
  }

  function renderFrame() {
    const dur = getCurrentDuration();
    const progress = dur > 0 ? ETM.clamp01(playback.elapsed / dur) : 0;
    const def = ETM.TRANSITIONS[state.selectedTransition];
    const params = state.transitionParams[state.selectedTransition];
    def.render(ctx, W, H, progress, params, sceneCanvasA, sceneCanvasB);
  }

  function updatePlayButton() {
    document.getElementById('btnPlay').textContent = playback.isPlaying ? '❚❚' : '▶';
  }

  function updateTimelineUI() {
    const dur = getCurrentDuration();
    const seek = document.getElementById('timelineSeek');
    seek.max = Math.max(1, Math.round(dur));
    if (document.activeElement !== seek) {
      seek.value = Math.round(ETM.clamp(playback.elapsed, 0, dur));
    }
    document.getElementById('timeLabel').textContent =
      `${Math.round(playback.elapsed)} / ${Math.round(dur)} ms`;
  }

  function tick(now) {
    if (playback.isPlaying) {
      if (playback.lastFrameTime != null) {
        playback.elapsed += now - playback.lastFrameTime;
      }
      playback.lastFrameTime = now;
      const dur = getCurrentDuration();
      if (playback.elapsed >= dur) {
        if (state.loop) {
          playback.elapsed = dur > 0 ? playback.elapsed % dur : 0;
        } else {
          playback.elapsed = dur;
          playback.isPlaying = false;
          updatePlayButton();
        }
      }
    } else {
      playback.lastFrameTime = null;
    }
    renderFrame();
    updateTimelineUI();
    requestAnimationFrame(tick);
  }

  // ---- UI 構築 ----
  function buildPresetList() {
    ETM.UI.renderPresetList(document.getElementById('presetList'), state.selectedTransition, (id) => {
      state.selectedTransition = id;
      playback.elapsed = 0;
      playback.isPlaying = false;
      updatePlayButton();
      buildPresetList();
      buildParamPanel();
      updateTimelineUI();
    });
  }

  function buildSceneEditors() {
    ETM.UI.renderSceneEditor(document.getElementById('sceneAEditor'), state.sceneA, {
      onChange: (key, val) => {
        state.sceneA[key] = val;
        renderSceneCanvas('A');
      },
      onImageChange: (dataUrl) => {
        ETM.loadSceneImage(state.sceneA, dataUrl, () => renderSceneCanvas('A'));
      },
    });
    ETM.UI.renderSceneEditor(document.getElementById('sceneBEditor'), state.sceneB, {
      onChange: (key, val) => {
        state.sceneB[key] = val;
        renderSceneCanvas('B');
      },
      onImageChange: (dataUrl) => {
        ETM.loadSceneImage(state.sceneB, dataUrl, () => renderSceneCanvas('B'));
      },
    });
  }

  function buildParamPanel() {
    const def = ETM.TRANSITIONS[state.selectedTransition];
    document.getElementById('currentTransitionName').textContent = def.label;
    document.getElementById('currentTransitionDesc').textContent = def.description;
    ETM.UI.renderParamPanel(
      document.getElementById('paramList'),
      def,
      state.transitionParams[state.selectedTransition],
      (key, val) => {
        state.transitionParams[state.selectedTransition][key] = val;
        if (key === 'duration' && playback.elapsed > val) {
          playback.elapsed = val;
        }
      }
    );
  }

  function applyState(newState) {
    state = newState;
    playback.elapsed = 0;
    playback.isPlaying = false;
    updatePlayButton();

    ETM.loadSceneImage(state.sceneA, state.sceneA.image, () => renderSceneCanvas('A'));
    ETM.loadSceneImage(state.sceneB, state.sceneB.image, () => renderSceneCanvas('B'));
    renderSceneCanvas('A');
    renderSceneCanvas('B');

    buildPresetList();
    buildSceneEditors();
    buildParamPanel();
    document.getElementById('chkLoop').checked = state.loop;
    updateTimelineUI();
  }

  // ---- 再生操作 ----
  function bindPlaybackControls() {
    const btnPlay = document.getElementById('btnPlay');
    const btnReset = document.getElementById('btnReset');
    const chkLoop = document.getElementById('chkLoop');
    const seek = document.getElementById('timelineSeek');

    btnPlay.addEventListener('click', () => {
      const dur = getCurrentDuration();
      if (!playback.isPlaying) {
        if (playback.elapsed >= dur - 0.01) playback.elapsed = 0;
        playback.isPlaying = true;
      } else {
        playback.isPlaying = false;
      }
      updatePlayButton();
    });

    btnReset.addEventListener('click', () => {
      playback.elapsed = 0;
      playback.isPlaying = false;
      updatePlayButton();
    });

    chkLoop.addEventListener('change', () => {
      state.loop = chkLoop.checked;
    });

    seek.addEventListener('input', () => {
      playback.elapsed = parseFloat(seek.value);
      playback.isPlaying = false;
      updatePlayButton();
    });
  }

  // ---- 保存・読み込み ----
  function bindSaveLoadControls() {
    document.getElementById('btnExportJson').addEventListener('click', () => {
      const data = ETM.serializeState(state);
      ETM.downloadJson(data, 'transition-settings.json');
    });

    document.getElementById('fileImportJson').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      ETM.readJsonFile(file)
        .then((raw) => {
          applyState(ETM.normalizeLoadedState(raw));
        })
        .catch((err) => {
          alert('JSONファイルの読み込みに失敗しました: ' + err.message);
        })
        .finally(() => {
          e.target.value = '';
        });
    });

    document.getElementById('btnSaveLocal').addEventListener('click', () => {
      const ok = ETM.saveToLocalStorage(state);
      alert(ok ? 'ブラウザに設定を保存しました。' : '保存に失敗しました。');
    });

    document.getElementById('btnLoadLocal').addEventListener('click', () => {
      const loaded = ETM.loadFromLocalStorage();
      if (!loaded) {
        alert('ブラウザに保存された設定が見つかりません。');
        return;
      }
      applyState(loaded);
    });

    document.getElementById('btnResetAll').addEventListener('click', () => {
      if (confirm('すべての設定を初期状態に戻します。よろしいですか？')) {
        applyState(ETM.createDefaultState());
      }
    });
  }

  function init() {
    state = ETM.createDefaultState();

    canvas = document.getElementById('previewCanvas');
    ctx = canvas.getContext('2d');
    W = canvas.width;
    H = canvas.height;

    sceneCanvasA = document.createElement('canvas');
    sceneCanvasA.width = W;
    sceneCanvasA.height = H;
    ctxA = sceneCanvasA.getContext('2d');

    sceneCanvasB = document.createElement('canvas');
    sceneCanvasB.width = W;
    sceneCanvasB.height = H;
    ctxB = sceneCanvasB.getContext('2d');

    renderSceneCanvas('A');
    renderSceneCanvas('B');

    buildPresetList();
    buildSceneEditors();
    buildParamPanel();
    bindPlaybackControls();
    bindSaveLoadControls();

    document.getElementById('chkLoop').checked = state.loop;
    updateTimelineUI();

    requestAnimationFrame(tick);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
