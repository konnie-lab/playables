let active = null;
let onScreen = true;
let readyTimer;

function syncPause() {
  active?.frame.contentWindow?.app?.pause('portfolio', document.hidden || !onScreen);
}

const observer = new IntersectionObserver(([entry]) => {
  if (entry.target !== active?.frame) return;
  onScreen = entry.isIntersecting;
  syncPause();
});

function closeGame(restoreFocus) {
  if (!active) return;
  clearInterval(readyTimer);
  const { frame, launch, controls } = active;
  active = null;
  observer.disconnect();
  frame.contentWindow?.app?.destroy();
  frame.remove();
  controls.hidden = true;
  launch.hidden = false;
  if (restoreFocus) launch.focus({ preventScroll: true });
}

for (const card of document.querySelectorAll('.game')) {
  const launch = card.querySelector('.launch');
  const controls = card.querySelector('.controls');
  const state = card.querySelector('.state');
  const stop = card.querySelector('.stop');
  const name = card.querySelector('h3').textContent;
  stop.addEventListener('click', () => closeGame(true));
  launch.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    closeGame(false);
    const frame = document.createElement('iframe');
    frame.title = name + ' interactive demo';
    frame.allow = 'autoplay; fullscreen';
    frame.sandbox = 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox';
    frame.src = launch.href;
    launch.hidden = true;
    controls.hidden = false;
    state.textContent = 'Loading…';
    active = { frame, controls, launch };
    onScreen = true;
    controls.before(frame);
    observer.observe(frame);
    stop.focus({ preventScroll: true });
    const started = performance.now();
    readyTimer = setInterval(() => {
      if (frame.contentWindow?.app?.main?.gameController) {
        clearInterval(readyTimer);
        state.textContent = 'Playing';
        syncPause();
        frame.contentDocument.addEventListener('keydown', event => {
          if (event.key === 'Escape') closeGame(true);
        });
      } else if (performance.now() - started > 30000) {
        clearInterval(readyTimer);
        state.textContent = 'Try full size ↗';
      }
    }, 120);
  });
}

document.addEventListener('visibilitychange', syncPause);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeGame(true);
});
