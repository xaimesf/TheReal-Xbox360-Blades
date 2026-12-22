// Tienda y comunidad de Steam (Marketplace): "Steam con marco 360" (2026-12-06). El contenido queda con el aspecto de
// Steam; acá solo va lo que hace falta: el sonido de la 360 al moverse con el mando y esconder el botón "volver arriba".
(() => {
  if (window.__x360Store) return;
  window.__x360Store = true;
  // btn_Focus de la 360, el mismo de Big Picture (sonido-tienda.json: millennium.host corta los .wav sueltos)
  const tick = new Audio();
  tick.preload = 'auto';
  // carpeta del tema (sirve con cualquier nombre de carpeta, como BASE en blades.js)
  const dir = (() => { const s = document.currentScript?.src || ''; return /\/themes\/[^/]+\//.test(s) ? s.split(/[?#]/)[0].replace(/[^/]*$/, '') : 'https://millennium.host/v1/themes/X360-Blades/'; })();
  fetch(dir + 'sonido-tienda.json').then(r => r.json())
    .then(j => { tick.src = 'data:audio/wav;base64,' + j['x360_focus.wav']; }).catch(() => {});
  let last = 0, current = null;
  function play(target) {
    const now = performance.now();
    if (!target || target === current || now - last < 60) return;
    current = target;
    last = now;
    try { tick.currentTime = 0; tick.play().catch(() => {}); } catch {  }
  }
  document.addEventListener('focusin', event => play(event.target), true);
  // Steam a veces mueve lo elegido solo con la clase gpfocus, sin mover el foco de verdad
  function start() {
    new MutationObserver(records => {
      for (const record of records) {
        const el = record.target;
        if (el.classList?.contains('gpfocus') && !record.oldValue?.split(' ').includes('gpfocus')) play(el);
      }
    }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  }
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });

  // Esconde el botón redondo "volver arriba" (fijo, chico y redondo, a la derecha) aunque no se sepa su clase
  let toTopAt = 0;
  function hideToTop() {
    const now = performance.now();
    if (now - toTopAt < 300) return;
    toTopAt = now;
    for (const el of document.querySelectorAll('body > *, body > * > *, body > * > * > *, body > * > * > * > *')) {
      if (el.hasAttribute('data-x360-totop')) continue;
      const cs = getComputedStyle(el);
      if (cs.position !== 'fixed' && cs.position !== 'sticky') continue;
      const r = el.getBoundingClientRect();
      if (!r.width || r.width > 90 || r.height > 90 || Math.abs(r.width - r.height) > 12 || r.left < innerWidth / 2) continue;
      if (parseFloat(cs.borderTopLeftRadius) < r.width * 0.3 && !el.querySelector('svg')) continue;
      el.setAttribute('data-x360-totop', '');
    }
  }
  addEventListener('scroll', hideToTop, { passive: true, capture: true });
  setInterval(hideToTop, 1500);
})();
