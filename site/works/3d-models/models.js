const dialog = document.querySelector('#model-dialog');
const stage = document.querySelector('#model-stage');
const title = document.querySelector('#dialog-model-title');
const status = document.querySelector('#model-status');
const assetRoot = '/assets/models/';
const frontOrbit = '0deg 78deg auto';
const models = new Set(['carrot', 'small', 'large', 'sushi', 'banana', 'gummy', 'large-color',
  'kagami-mochi-60-color', 'kagami-mochi-60-mono', 'kagami-mochi-36-color', 'kagami-mochi-36-mono'
]);
let viewer, initialButton, loadViewer, currentRequest = 0;

for (const button of document.querySelectorAll('.model-preview')) {
  button.addEventListener('click', async () => {
    if (!models.has(button.dataset.model)) return;
    const request = ++currentRequest;
    initialButton = button;
    title.textContent = button.dataset.title;
    status.textContent = '3Dモデルを読み込んでいます。';
    dialog.showModal();
    try {
      loadViewer ??= import(assetRoot + 'model-viewer-4.4.0.min.js').catch(error => { loadViewer = undefined; throw error; });
      await loadViewer;
      if (!dialog.open || request !== currentRequest) return;
      const display = document.createElement('model-viewer');
      viewer = display;
      display.setAttribute('alt', button.dataset.title + 'の3Dモデル');
      display.setAttribute('camera-controls', '');
      display.setAttribute('interaction-prompt', 'none');
      display.setAttribute('touch-action', 'none');
      display.setAttribute('camera-orbit', frontOrbit);
      display.setAttribute('shadow-intensity', '0.25');
      display.setAttribute('aria-describedby', 'model-help');
      display.setAttribute('poster', button.querySelector('img').getAttribute('src'));
      display.setAttribute('loading', 'eager');
      display.addEventListener('load', () => { if (viewer === display) status.textContent = ''; }, {once:true});
      display.addEventListener('error', () => { if (viewer === display) status.textContent = '3D表示を開けませんでした。画像と3MFのダウンロードは使えます。'; });
      stage.replaceChildren(display);
      display.setAttribute('src', assetRoot + button.dataset.model + '.glb');
      setTimeout(() => {
        if (viewer === display && !display.loaded && status.textContent.startsWith('3Dモデルを読み込んで')) {
          status.textContent = '3D表示に時間がかかっています。読み込めない場合も、画像と3MFは使えます。';
        }
      }, 12000);
    } catch {
      if (dialog.open && request === currentRequest) status.textContent = '3D表示を開けませんでした。画像と3MFのダウンロードは使えます。';
    }
  });
}
for (const button of dialog.querySelectorAll('[data-rotate]')) {
  button.addEventListener('click', () => {
    if (!viewer?.loaded) return;
    const orbit = viewer.getCameraOrbit();
    viewer.cameraOrbit = `${orbit.theta + Number(button.dataset.rotate)*Math.PI/6}rad ${orbit.phi}rad ${orbit.radius}m`;
    viewer.jumpCameraToGoal();
  });
}
dialog.querySelector('#model-reset').addEventListener('click', () => {
  if (!viewer?.loaded) return;
  viewer.cameraOrbit = frontOrbit;
  viewer.cameraTarget = 'auto auto auto';
  viewer.fieldOfView = 'auto';
  viewer.jumpCameraToGoal();
});
dialog.addEventListener('close', () => {
  ++currentRequest;
  viewer = undefined;
  stage.replaceChildren();
  initialButton?.focus({preventScroll:true});
});
