// Sonidos de la 360 dentro del tema (2026-12-13; antes los copiaba el plugin x360-blades-sounds, que ya no hace falta).
// Steam, por cada sonido, volvía a abrir el audio, bajaba el .wav y lo decodificaba: por eso a veces sonaban tarde.
// Acá se cargan todos una sola vez al abrir Big Picture (carpeta sonidos\) y suenan al instante desde la memoria.
// sonidos\: btn_Focus/Select/Back/InactiveFocus (shrdres), tab_Switch (dashcomm), HUD_open/close (xam), NotifyPopup
// (huduiskin) y los de las blades (dashmain), todos a -10 dB del original como las blades. x360_launch = arranque.
(() => {
  // carpeta del tema (sirve con cualquier nombre de carpeta, como BASE en blades.js)
  const DIR = (() => { const s = document.currentScript?.src || ''; return /\/themes\/[^/]+\//.test(s) ? s.split(/[?#]/)[0].replace(/[^/]*$/, '') : 'https://millennium.host/v1/themes/X360-Blades/'; })();
  // sonido que pide Steam (o el tema) -> archivo de sonidos\
  const GROUPS = {
    'x360_focus.wav': ['deck_ui_navigation', 'deck_ui_tile_scroll', 'deck_ui_misc_10', 'deck_ui_slider_up', 'deck_ui_slider_down',
      'deck_ui_volume'],
    'x360_select.wav': ['deck_ui_default_activation', 'deck_ui_misc_01', 'deck_ui_misc_08', 'deck_ui_switch_toggle_on',
      'deck_ui_switch_toggle_off', 'confirmation_positive', 'deck_ui_show_modal', 'deck_ui_into_game_detail', 'deck_ui_launch_game',
      'deck_ui_typing', 'x360_key'],
    'x360_back.wav': ['confirmation_negative', 'deck_ui_hide_modal', 'deck_ui_out_of_game_detail'],
    'x360_inactive.wav': ['deck_ui_bumper_end_02', 'bumper_end'],
    'x360_tab.wav': ['deck_ui_tab_transition_01'],
    'x360_guide_open.wav': ['deck_ui_side_menu_fly_in'],
    'x360_guide_close.wav': ['deck_ui_side_menu_fly_out'],
    'x360_notify.wav': ['deck_ui_toast', 'deck_ui_message_toast', 'desktop_toast_default', 'desktop_toast_short',
      'deck_ui_achievement_toast', 'nxe_unlock', 'steam_chatroom_notification', 'steam_at_mention', 'ui_steam_smoother_friend_join',
      'ui_steam_smoother_friend_online', 'ui_steam_message_old_smooth'],
    'x360_blade1.wav': [], 'x360_blade2.wav': [], 'x360_blade3.wav': [], 'x360_blade4.wav': [], 'x360_bladeland.wav': [],
    'x360_open2.wav': [], 'x360_close2.wav': [], 'x360_open3.wav': [], 'x360_close3.wav': [], 'x360_left.wav': [],
    'x360_right.wav': [], 'x360_launch.wav': []
  };
  const MAP = {};
  for (const [file, names] of Object.entries(GROUPS)) {
    MAP[file] = file;
    for (const n of names) MAP[n] = file;
  }
  // El audio vive en la ventana compartida de Steam (como el de Steam): sigue andando si Big Picture se esconde o se rearma.
  let W = window;
  try { if (window.opener?.SteamUIStore) W = window.opener; } catch {  }
  function context() {
    let c = W.__x360AudioCtx;
    if (!c || c.state === 'closed') {
      c = W.__x360AudioCtx = new (W.AudioContext || window.AudioContext)({ latencyHint: 'interactive' });
      W.__x360AudioBuf = {};
    }
    if (c.state === 'suspended') c.resume().catch(() => {});
    return c;
  }
  function load() {
    const c = context(), buf = W.__x360AudioBuf, now = Date.now();
    const missing = Object.keys(GROUPS).filter(f => !(buf[f] && (buf[f].buffer || now - buf[f].at < 15000)));
    if (!missing.length) return;
    const all = fetch(DIR + 'sonidos.json').then(r => r.ok ? r.json() : Promise.reject(r.status));
    for (const file of missing) {
      const slot = buf[file] = { at: now, buffer: null };
      slot.ready = all.then(j => {
        const s = atob(j[file]), bin = new Uint8Array(s.length);
        for (let i = 0; i < s.length; i++) bin[i] = s.charCodeAt(i);
        return c.decodeAudioData(bin.buffer);
      }).then(x => { slot.buffer = x; return x; }, () => { if (buf[file] === slot) delete buf[file]; return null; });
    }
  }
  function start(buffer, done) {
    const c = context(), src = c.createBufferSource();
    src.buffer = buffer;
    src.connect(c.destination);
    src.onended = () => { try { src.disconnect(); } catch {  } done(); };
    src.start(0);
    return src;
  }
  // Lo que devuelve PlayAudioURL de Steam (algunos lo usan para cortar el sonido o saber cuándo terminó)
  function play(url) {
    if (typeof url !== 'string') return null;
    const name = url.split('?')[0].split('/').pop().replace(/\.(wav|m4a)$/i, '');
    const file = MAP[name] || MAP[name + '.wav'];
    const slot = file && W.__x360AudioBuf?.[file];
    if (!slot) return null;
    // cuándo sonó cada uno (blades.js no repite el Select/Back de un mismo toque). El mismo sonido dos veces casi juntas
    // (el del tema y el de Steam por el mismo toque) suena una sola vez; moverse no se toca.
    // Select/Back: 250 ms (2026-12-14, "se escucha doble" en las propiedades de un juego): el tema hace sonar Select a los
    // 40 ms del toque si Steam todavía no tocó nada (blades.js selectFallback) y el de Steam de una tecla/tilde llega
    // después (al cambiar el estado, 100-200 ms). Las teclas del teclado en pantalla siguen con 90 (se escribe rápido).
    const now = Date.now(), L = (W.__x360Last ||= {});
    const gap = /x360_(select|back)\.wav/.test(file) && !/deck_ui_typing|x360_key/.test(name) ? 250 : 90;
    if (!/x360_(focus|inactive)\.wav/.test(file)) {
      if (now - (L[file] || 0) < gap) return { m_URL: url, StopPlayback() {}, RegisterOnPlaybackFinished(f) { setTimeout(() => { try { f?.(); } catch {  } }, 0); } };
      W.__x360LastAny = now;
    }
    L[file] = now;
    let src = null, stopped = false, cb = null;
    const done = () => { try { cb?.(); } catch {  } cb = null; };
    const obj = {
      m_URL: url,
      StopPlayback() { stopped = true; try { src?.stop(0); } catch {  } },
      RegisterOnPlaybackFinished(f) { cb = f; }
    };
    if (slot.buffer) src = start(slot.buffer, done);
    else {
      // todavía cargando (solo al arrancar): suena si llega a tiempo, si no se descarta
      const asked = performance.now();
      slot.ready.then(b => { if (b && !stopped && performance.now() - asked < 250) src = start(b, done); else done(); });
    }
    return obj;
  }
  // Un solo reemplazo de PlayAudioURL (también lo pone blades.js, igual): primero el filtro de blades.js (cambio de
  // blade, Guía), después los sonidos de la 360; lo que no es nuestro lo toca Steam como siempre.
  function hook() {
    let m;
    try { m = (W.SteamUIStore || window.SteamUIStore)?.GamepadUIAudio?.AudioPlaybackManager; } catch { return false; }
    if (!m || typeof m.PlayAudioURL !== 'function') return false;
    m.__x360Play = play;
    if (!m.__x360BladeHook) {
      const orig = m.PlayAudioURL;
      m.PlayAudioURL = function (url, ...options) {
        let f = null; try { f = m.__x360Filter; } catch {  }
        if (f) { try { const u = f(url); if (u === null) return; url = u; } catch {  } }
        let p = null; try { p = m.__x360Play; } catch {  }
        if (p) { try { const r = p(url); if (r) return r; } catch {  } }
        return orig.call(this, url, ...options);
      };
      m.__x360BladeHook = true;
    }
    return true;
  }
  try { load(); } catch {  }
  if (!hook()) {
    let tries = 0;
    const timer = setInterval(() => { if (hook() || ++tries >= 120) clearInterval(timer); }, 500);
  }
})();
