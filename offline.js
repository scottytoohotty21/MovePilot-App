(() => {
  const status = document.getElementById('offline-status');
  let ready = false;
  const render = () => {
    status.textContent = ready
      ? navigator.onLine ? 'Offline ready' : 'Offline ready · No connection'
      : 'Not ready offline yet. Keep MovePilot open while connected.';
  };
  const check = () => {
    ready = false;
    render();
    const controller = navigator.serviceWorker.controller;
    if (!controller) return;
    const channel = new MessageChannel();
    channel.port1.onmessage = ({data}) => { ready = data === true; render(); channel.port1.close(); };
    controller.postMessage('check-offline-ready', [channel.port2]);
  };
  render();
  window.addEventListener('online', render);
  window.addEventListener('offline', render);
  if (!('serviceWorker' in navigator)) {
    status.textContent = 'Offline startup is unavailable in this browser.';
    return;
  }
  navigator.serviceWorker.addEventListener('controllerchange', check);
  window.addEventListener('pageshow', check);
  navigator.serviceWorker.register('./sw.js', {updateViaCache:'none'}).then(check).catch(() => {
    if (!navigator.serviceWorker.controller) render();
  });
})();
