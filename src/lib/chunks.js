// Loading code on demand. A new deploy removes the old hashed files, so a tab opened before it can
// fail to fetch a chunk: reload once to pick up the new build.
const RELOAD_KEY = 'rr-chunk-reload';
const RELOAD_GAP = 5 * 60 * 1000; // a second failure this soon goes to the error screen, not another reload
let needed = 0; // chunks the visitor is waiting for
let speculative = 0; // preloads nobody is waiting for yet
let reloading = false;

window.addEventListener('vite:preloadError', (event) => {
  if (!reloading) {
    if ((speculative && !needed) || navigator.onLine === false) return;
    try {
      if (Date.now() - Number(sessionStorage.getItem(RELOAD_KEY)) < RELOAD_GAP) return;
      sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    } catch {
      return; // storage blocked: without the guard a reload could loop
    }
    reloading = true;
    window.location.reload();
  }
  event.preventDefault(); // the import then resolves to nothing instead of throwing
});

/** import() for something the visitor is waiting for. Stays pending while the page reloads. */
export function fetchChunk(load) {
  needed += 1;
  return load()
    .then((module) => module || new Promise(() => {}))
    .finally(() => { needed -= 1; });
}

/** import() ahead of time. Failures are ignored; the real request deals with them. */
export function preload(load) {
  speculative += 1;
  load()
    .catch(() => {})
    .finally(() => { speculative -= 1; });
}
