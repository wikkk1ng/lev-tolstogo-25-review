const openButton = document.querySelector('#open-house-model');
const dialog = document.querySelector('#house-model-dialog');
const model = document.querySelector('#house-model');
const poster = document.querySelector('#house-model-poster');
const status = document.querySelector('#house-model-status');
const closeButton = document.querySelector('#close-house-model');
const presets = Array.from(dialog.querySelectorAll('[data-orbit]'));
let viewerModule;

function framePreset(button) {
 const aspect = model.clientWidth / model.clientHeight;
 const landscape = Math.min(1, Math.max(0, (aspect - 0.9) / 0.9));
 const radius = Number(button.dataset.radius);
 const adjustedRadius = button.dataset.wideRadius
  ? radius + (Number(button.dataset.wideRadius) - radius) * landscape
  : radius + (button.dataset.target ? 2 - 20 * landscape : 9 - 44 * landscape);
 model.setAttribute('camera-target', button.dataset.target || 'auto auto auto');
 model.setAttribute('camera-orbit', `${button.dataset.orbit} ${adjustedRadius}%`);
 if (model.loaded && window.matchMedia('(prefers-reduced-motion: reduce)').matches) model.jumpCameraToGoal();
}

function selectPreset(button) {
 framePreset(button);
 presets.forEach(preset => preset.setAttribute('aria-pressed', String(preset === button)));
}

function showUnavailable() {
 poster.hidden = false;
 status.textContent = '3D-просмотр недоступен. Рендеры дома можно открыть в галерее.';
 presets.forEach(button => { button.disabled = true; });
}

model.addEventListener('load', () => {
 poster.hidden = true;
 status.textContent = '';
 presets.forEach(button => { button.disabled = false; });
});
model.addEventListener('error', showUnavailable);
model.addEventListener('camera-change', event => {
 if (event.detail.source !== 'user-interaction') return;
 presets.forEach(button => button.setAttribute('aria-pressed', 'false'));
});

openButton.addEventListener('click', async () => {
 dialog.showModal();
 closeButton.focus();
 selectPreset(presets[0]);
 if (model.hasAttribute('src')) {
  if (model.loaded) model.jumpCameraToGoal();
  return;
 }

 status.textContent = 'Загружаем модель…';
 try {
  viewerModule ??= import('./assets/vendor/model-viewer-4.4.0.min.js');
  const { ModelViewerElement } = await viewerModule;
  if (!dialog.open) return;
  ModelViewerElement.dracoDecoderLocation = new URL('./assets/vendor/draco/', import.meta.url).href;
  model.src = new URL('./assets/tolstogo-25-landscaped.glb', import.meta.url).href;
 } catch {
  showUnavailable();
 }
});

presets.forEach(button => button.addEventListener('click', () => selectPreset(button)));

window.addEventListener('resize', () => {
 if (!dialog.open) return;
 const preset = presets.find(button => button.getAttribute('aria-pressed') === 'true');
 if (preset) framePreset(preset);
});

closeButton.addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
 if (event.target !== dialog) return;
 const { left, right, top, bottom } = dialog.getBoundingClientRect();
 if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
});
