(async () => {
  if (window.__x360) return;
  const X = window.__x360 = {};
  const BASE = X.BASE = new URL('../', import.meta.url).href;
  // la ventana principal se llama distinto en cada idioma de Steam: se compara con el nombre que usa Steam ahora mismo
  // (en skin.json están los de todos los idiomas)
  const MAIN = (() => {
    const limpio = s => String(s || '')['replace'](/\s+/g, ' ')['trim']();
    const t = limpio(document.title);
    if (t === 'Steam Big Picture Mode') return true;
    for (const w of [window['opener'], window]) {
      try { const n = limpio(w['LocalizationManager']['m_mapTokens']['get']('SP_WindowTitle_BigPicture')); if (n) return t === n; } catch {  }
    }
    return /Big Picture/['test'](t);
  })();
  const TXT = { css: ['blades.css', 'guide.css', 'glyphs.css'], js: MAIN ? ['xam-notify.js', 'blades.js', 'pages.js'] : ['xam-notify.js'] };
  // el código de las blades está partido en archivos (carpeta codigo): se unen en este orden adentro de una sola función
  const PARTES = [
    '01-inicio-y-blades', '02-fondo-animado', '03-animaciones-base', '04-iconos-y-system', '05-cambio-de-blade',
    '06-sonidos-y-gatillos', '07-armado-de-blades', '08-lista-de-juegos', '09-paginas-base', '10-pictures-y-videos',
    '11-home-games-media', '12-logros-y-musica', '13-friends', '14-marketplace-y-media-center', '15-cambio-de-pantalla',
    '16-entrar-y-salir', '17-games-library', '18-popups-y-carteles', '19-guia', '20-menus-y-dialogos',
    '21-guia-tamano-y-estilo', '22-guia-en-juegos', '23-menu-rapido', '24-boton-b-y-foco', '25-barra-de-abajo',
    '26-arranque'];
  // errores que el tema se saltea para no romper Big Picture: antes se tapaban, ahora quedan anotados (una fila por lugar y
  // mensaje, hasta 150). Se ven con __x360['fallas']() en DevTools: lugar, archivo y renglón, mensaje y cuántas veces.
  const fallas = new Map();
  X['anotar'] = (donde, e) => {
    try {
      const k = donde + ': ' + String(e?.['message'] || e)['slice'](0, 160);
      let f = fallas['get'](k);
      if (!f) { if (fallas['size'] >= 150) return; f = { veces: 0, pila: String(e?.['stack'] || '') }; fallas['set'](k, f); }
      f['veces']++;
    } catch {  }
  };
  X['fallas'] = () => [...fallas]['map'](([k, f]) => {
    const m = /x360\/blades\.js:(\d+)/['exec'](f['pila']), n = m ? +m[1] : 0;
    const q = n && X['partes']?.['filter'](x => x[0] <= n)['pop']();
    return { falla: k, archivo: q ? q[1] + ' renglón ' + (n - q[0] + 1) : '', veces: f['veces'] };
  });
  X.cssText = {}; X.src = {};
  // cuánto tarda cada paso del arranque (ms desde que se abrió la página): __x360['tiempos'] en DevTools
  const tiempos = X['tiempos'] = {}; const marca = k => { tiempos[k] = Math['round'](performance['now']()); };
  marca('inicio');
  let tapa = null;
  if (MAIN) {
    tapa = document['createElement']('style'); tapa['id'] = 'x360-tapa';
    tapa['textContent'] = 'html,body{background:#000!important}#popup_target :not(video):not(:has(video)){visibility:hidden!important}';
    document['head']['append'](tapa);
    setTimeout(() => tapa?.['remove'](), 12000);
  }
  const get = (u, as) => fetch(u, { cache: 'no-store' }).then(r => { if (!r['ok']) throw new Error(u + ' ' + r['status']); return as === 'json' ? r['json']() : r['text'](); });

  // --- tabla de nombres ---
  const W = [window, window['opener']].filter(Boolean);
  function frontendDir() {
    for (const w of W) {
      try { for (const s of w['document']['scripts']) { const u = s['src'] || ''; if (/millennium-frontend\.js/.test(u)) return u.replace(/millennium-frontend\.js.*$/, ''); } } catch {  }
    }
    return null;
  }
  let raw = null, origen = '';
  try { const d = frontendDir(); if (d) { raw = await get(d + 'theme-class-map.json', 'json'); origen = 'millennium'; } } catch {  }
  if (!raw) { try { raw = await get(BASE + 'datos/clases-steam.json', 'json'); origen = 'copia'; } catch {  } }
  let fix = {};
  try { fix = await get(BASE + 'datos/clases-correcciones.json', 'json'); } catch {  }
  marca('tabla');
  const names = new Map();
  const add =(k, v) => { if (!k) return; const l = names['get'](k) || []; for (const h of [].concat(v || [])) if (h && !l['includes'](h)) l['push'](h); names['set'](k, l); };
  if (raw) {
    for (const [k, v] of Object['entries'](raw['names'] || {})) add(k, v);
    for (const [k, v] of Object['entries'](raw['map'] || {})) add(k, v);
    for (const [k, v] of Object['entries'](raw['multi'] || {})) add(k, v);
  }
  // en correcciones, "=OtroNombre" quiere decir "lo mismo que OtroNombre" (sigue andando aunque Steam cambie los códigos)
  for (const [k, v] of Object['entries'](fix)) if (k[0] !== '_') for (const x of [].concat(v)) add(k, typeof x === 'string' && x[0] === '=' ? names['get'](x['slice'](1)) : x);

  // --- códigos que existen de verdad en los CSS de Steam (solo en la ventana principal; en las otras van todos) ---
  const vivos = new Set();
  if (MAIN) {
    const urls = new Set();
    for (const w of W) { try { for (const l of w['document']['querySelectorAll']('link[rel=stylesheet]')) if (/steamloopback\.host/.test(l['href'])) urls['add'](l['href']); } catch {  } }
    try { for (const e of (window['opener'] || window)['performance']['getEntriesByType']('resource')) if (/steamloopback\.host\/.*\.css/.test(e['name'])) urls['add'](e['name']); } catch {  }
    const firma = [...urls]['sort']()['join']('|') + '#' + (raw?.['build'] || '');
    let guardado = null;
    try { guardado = JSON['parse'](localStorage['getItem']('x360-vivos') || 'null'); } catch {  }
    if (guardado?.['firma'] === firma) for (const c of guardado['clases']) vivos['add'](c);
    else {
      await Promise['all']([...urls]['map'](u => get(u)['then'](t => { for (const m of t['matchAll'](/\.(-?[A-Za-z_][\w-]*)/g)) vivos['add'](m[1]); })['catch'](() => {})));
      try { localStorage['setItem']('x360-vivos', JSON['stringify']({ firma, clases: [...vivos] })); } catch {  }
    }
    // + las clases que Steam pone escritas tal cual en su código (Panel, Focusable, gpfocus...): nombres de la tabla que
    // aparecen entre comillas en los .js de Steam. Una vez por versión de Steam (se guarda).
    const js = new Set();
    try { for (const e of (window['opener'] || window)['performance']['getEntriesByType']('resource')) if (/steamloopback\.host\/.*\.js/.test(e['name'])) js['add'](e['name']); } catch {  }
    const firmaJs = [...js]['sort']()['join']('|') + '#' + (raw?.['build'] || '');
    let lit = null;
    try { lit = JSON['parse'](localStorage['getItem']('x360-literales') || 'null'); } catch {  }
    if (lit?.['firma'] !== firmaJs) {
      const enJs = new Set();
      await Promise['all']([...js]['map'](u => get(u)['then'](t => { for (const m of t['matchAll'](/["'`](-?[A-Za-z_][\w-]*)["'`]/g)) if (names['has'](m[1])) enJs['add'](m[1]); })['catch'](() => {})));
      lit = { firma: firmaJs, nombres: [...enJs] };
      try { localStorage['setItem']('x360-literales', JSON['stringify'](lit)); } catch {  }
    }
    for (const n of lit['nombres']) vivos['add'](n);
    if (!js['size']) X.sinMirarJs = true; // no se pudo leer el código de Steam: los nombres viejos quedan todos
    for (const w of W) { try { for (const el of w['document']['querySelectorAll']('[class]')) for (const c of el['classList']) vivos['add'](c); } catch {  } }
  }
  marca('vivos');
  const usados = new Map(); // nombre -> lista final (para el chequeo)
  const perdidos = new Set(); // ni en la tabla ni en los CSS de Steam (pieza que Steam ya no tiene, o clase propia del tema)
  function lista(name) {
    let l = usados['get'](name);
    if (l) return l;
    const all = names['get'](name);
    if (!all) { if (vivos['size'] && !vivos['has'](name) && !/^x360/['test'](name)) perdidos['add'](name); return null; }
    const ok = vivos['size'] ? all['filter'](h => vivos['has'](h)) : all;
    // el nombre viejo solo si Steam todavía lo usa (o si no se pudo mirar): si no, duplicaría todo el CSS de gusto
    l = [...(!vivos['size'] || X.sinMirarJs || vivos['has'](name) ? [name] : []), ...(ok['length'] ? ok : all)];
    usados['set'](name, l);
    return l;
  }
  const alt = name => { const l = lista(name); return l ? ':is(' + l['map'](c => '\x2e' + c)['join'](',') + ')' : null; };
  // [class*="Parte"] quería decir "cualquier clase que tenga Parte en el nombre": si no hay una que se llame justo así,
  // se juntan las de la tabla que la contienen (StandardTemplateContainer para TemplateContainer), solo las vivas, máximo 16
  const sub = new Map();
  function altSub(part) {
    if (sub['has'](part)) { const r0 = sub['get'](part); if (r0) perdidos['delete'](part); return r0; }
    let hs = [], todos = [];
    for (const [n, l] of names) if (n !== part && n['includes'](part)) for (const h of l) {
      if (!todos['includes'](h)) todos['push'](h);
      if (vivos['has'](h) && !hs['includes'](h)) hs['push'](h);
    }
    // si ninguna está viva acá puede ser de otra ventana (menú rápido, avisos): van todas, si son pocas
    if (!hs['length']) hs = todos;
    if (!hs['length'] || hs['length'] > 16) hs = null; else perdidos['delete'](part);
    const r = hs && ':is(' + hs['map'](c => '\x2e' + c)['join'](',') + ')';
    sub['set'](part, r);
    return r;
  }
  // un selector: cada clase conocida pasa a :is(nombre,códigos); [class*="Nombre"] igual
  function tSel(sel) {
    return sel['replace'](/\[class\*=["']?([\w-]+)["']?\]|\.(-?[A-Za-z_][\w-]*)/g, (m, a, b) => {
      if (a) { const r = alt(a) || altSub(a); return r ? ':is(' + m + ',' + r['slice'](4) : m; }
      return alt(b) || m;
    });
  }
  const memo = new Map();
  X.S = s => { let r = memo['get'](s); if (r === undefined) { r = tSel(String(s)); memo['set'](s, r); } return r; };
  window['__x360S'] = X.S;
  // CSS: solo lo que va antes de cada "{" (selectores), nunca adentro de las reglas; @media/@keyframes quedan igual
  // CSS rápido: el navegador archiva cada regla por la clase de la pieza a la que se aplica (lo de más a la derecha) y solo
  // la prueba en esas piezas. Con :is(a,b,c) ahí no puede y la prueba en TODAS en cada cambio (era el lag al cambiar de
  // blade: 235 ms por traba). Por eso esa clase se abre en una regla por código (un selector por cada código de Steam)
  // (lo de la izquierda puede quedar con :is, eso solo se mira cuando la pieza ya coincide).
  function partir(s, sep) { // separa por sep afuera de paréntesis/corchetes
    const out = []; let d = 0, st = 0;
    for (let i = 0; i < s['length']; i++) {
      const c = s[i];
      if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--;
      else if (d === 0 && sep['test'](c)) { out['push'](s['slice'](st, i)); st = i + 1; }
    }
    out['push'](s['slice'](st));
    return out;
  }
  // "fuerza" de un selector (a = ids, b = clases/atributos/pseudoclases, c = etiquetas), como la calcula el navegador
  function fuerza(s) {
    let a = 0, b = 0, c = 0;
    for (const m of s['matchAll'](/#[\w-]+|\.[\w-]+|\[[^\]]*\]|(::?[\w-]+)(\((?:[^()]|\([^()]*\))*\))?|[A-Za-z][\w-]*/g)) {
      const t = m[0];
      if (t[0] === '#') a++;
      else if (t[0] === '\x2e' || t[0] === '[') b++;
      else if (m[1]) {
        const n = m[1];
        if (n['startsWith']('::')) c++;
        else if (n === ':where') {  }
        else if (/^:(not|is|has)$/['test'](n) && m[2]) { const f = partir(m[2]['slice'](1, -1), /,/)['map'](fuerza)['reduce']((x, y) => mayor(x, y) ? x : y, [0, 0, 0]); a += f[0]; b += f[1]; c += f[2]; }
        else b++;
      } else c++;
    }
    return [a, b, c];
  }
  const mayor = (x, y) => x[0] !== y[0] ? x[0] > y[0] : x[1] !== y[1] ? x[1] > y[1] : x[2] > y[2];
  // una lista :is(...) al final tampoco se puede archivar: se abre en un selector por opción, con un relleno que
  // no elige nada (un :not de una clase que no existe) para que cada uno tenga la misma fuerza que tenía la lista (así nada cambia de lugar)
  function abrirIs(one) {
    let d = 0, k = 0;
    for (let i = 0; i < one['length']; i++) { const c = one[i]; if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; else if (d === 0 && /[\s>+~]/['test'](c)) k = i + 1; }
    const pre = one['slice'](0, k), last = one['slice'](k);
    const plano = last['replace'](/\((?:[^()]|\([^()]*\))*\)|\[[^\]]*\]/g, '');
    if (/#[\w-]|\.[\w-]|^[A-Za-z]/['test'](plano)) return [one]; // ya se archiva
    const at = (() => { let dd = 0; for (let i = 0; i < last['length']; i++) { const c = last[i]; if (dd === 0 && last['startsWith'](':is(', i)) return i; if (c === '(' || c === '[') dd++; else if (c === ')' || c === ']') dd--; } return -1; })();
    if (at < 0) return [one];
    let e = at + 4, dd = 1;
    for (; e < last['length'] && dd; e++) { if (last[e] === '(') dd++; else if (last[e] === ')') dd--; }
    const items = partir(last['slice'](at + 4, e - 1), /,/)['map'](x => x['trim']());
    if (items['some'](x => !x || (() => { let q = 0; for (const c of x) { if (c === '(' || c === '[') q++; else if (c === ')' || c === ']') q--; else if (q === 0 && /[\s>+~]/['test'](c)) return true; } return false; })())) return [one];
    const fs = items['map'](fuerza), max = fs['reduce']((x, y) => mayor(x, y) ? x : y);
    if (fs['some'](f => f[0] > max[0] || f[1] > max[1] || f[2] > max[2])) return [one];
    const antes = last['slice'](0, at)['replace'](/^\*/, ''), despues = last['slice'](e);
    return items['map']((it, i) => pre + it + ':not(#x360-n)'['repeat'](max[0] - fs[i][0]) + ':not(\x2ex360-n)'['repeat'](max[1] - fs[i][1]) + ':not(x360-n)'['repeat'](max[2] - fs[i][2]) + antes + despues);
  }
  // Además, para "todo lo que está dentro de tal clase" el navegador mira primero, en un resumen rapidísimo, si arriba está esa clase;
  // con :is() a la izquierda tampoco puede. Por eso cada tramo (lo de la izquierda también) se abre en variantes simples,
  // con tope: tramos de la izquierda con más de 4 opciones, o más de 48 combinaciones, quedan con :is.
  function tramos(one) { // [[separador, tramo], ...] separando por espacio, >, +, ~ afuera de paréntesis/corchetes
    const out = []; let d = 0, sep = '', cur = '';
    for (let i = 0; i < one['length']; i++) {
      const c = one[i];
      if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--;
      if (d === 0 && /[\s>+~]/['test'](c)) { if (cur) { out['push']([sep, cur]); cur = ''; sep = ''; } sep += c; }
      else cur += c;
    }
    if (cur) out['push']([sep, cur]);
    return out;
  }
  function opciones(comp) { // variantes simples de un tramo (la primera clase conocida, abierta)
    let m = null, dd = 0;
    const re = /\.(-?[A-Za-z_][\w-]*)|[()\[\]]/g;
    for (let r; (r = re['exec'](comp));) {
      if (r[0] === '(' || r[0] === '[') dd++; else if (r[0] === ')' || r[0] === ']') dd--;
      else if (dd === 0 && lista(r[1])) { m = r; break; }
    }
    if (!m) return [tSel(comp)];
    const a = tSel(comp['slice'](0, m['index'])), b = tSel(comp['slice'](m['index'] + m[0]['length']));
    return lista(m[1])['map'](c => a + '\x2e' + c + b);
  }
  function tSelCss(sel) {
    return partir(sel, /,/)['flatMap'](x => abrirIs(x['trim']()))['map'](one0 => {
      const ts = tramos(one0['trim']());
      if (!ts['length']) return one0;
      let ops = ts['map'](([s, c], i) => { const o = opciones(c); return i < ts['length'] - 1 && o['length'] > 4 ? [tSel(c)] : o; });
      if (ops['reduce']((n, o) => n * o['length'], 1) > 48) ops = ts['map'](([s, c], i) => i < ts['length'] - 1 ? [tSel(c)] : opciones(c));
      let res = [''];
      ts['forEach'](([s], i) => { const sp = i ? (s['trim']() || ' ') : ''; const j = sp === ' ' ? ' ' : ' ' + sp + ' '; res = res['flatMap'](p => ops[i]['map'](o => p + (i ? j : '') + o)); });
      return res['join'](',');
    })['join'](',');
  }
  // y las imágenes con dirección relativa (imagenes/blades/..., imagenes/...) pasan a la dirección completa: el CSS ahora va
  // como texto en la página y no como archivo de la carpeta del tema
  // (2026-12-18) LAG: con un [class*=...] o un [style...] adentro de un :has(), Chrome recalcula la pantalla ENTERA cada vez
  // que cambia una clase o un estilo en cualquier pieza (cada movida del foco, cada cuadro de una animación por código):
  // ~25 ms por movida en Played Games, ~10 ms por cuadro en Games Library. Adentro de :has() van solo los códigos.
  function enHas(s, f) { // pasa cada ":has(...)" entero (de afuera) por f
    let out = '', i = 0, k;
    while ((k = s['indexOf'](':has(', i)) >= 0) {
      let d = 0, j = k + 4;
      for (; j < s['length']; j++) { if (s[j] === '(') d++; else if (s[j] === ')') { d--; if (!d) break; } }
      out += s['slice'](i, k) + f(s['slice'](k, j + 1));
      i = j + 1;
    }
    return out + s['slice'](i);
  }
  const sinClaseEnHas = s => s['indexOf'](':has(') < 0 ? s : enHas(s, h => h['replace'](/\[class\*=["']?[\w-]+["']?\]\s*,\s*/g, ''));
  // (2026-12-18) el selector se busca solo justo después de una llave (?<=...): con la búsqueda de antes, adentro de una regla
  // larga (las imágenes metidas como texto del archivo de glyphs) se volvía a recorrer todo desde cada letra: 33 s de Steam congelado
  // en la animación de carga al abrir Big Picture. Ahora 1 ms, mismo resultado.
  X.css = text => text['replace'](/\/\*[\s\S]*?\*\//g, '')['replace'](/(?<=^|[{}])([^{}]*)\{/g, (m, sel) => /^\s*@/.test(sel) ? m : sinClaseEnHas(tSelCss(sel)) + '{')
    ['replace'](/url\(\s*(["']?)(?!["']|data:|https?:|#|\/)/g, (m, q) => 'url(' + q + BASE);
  X.info = () => ({ origen, nombres: names['size'], vivos: vivos['size'], sinCodigo: [...usados]['filter'](([k, l]) => !l['some'](c => c !== k))['map'](([k]) => k), perdidos: [...perdidos], usados: usados['size'] });

  // --- CSS: lo traducido de la vez anterior va enseguida (sin parpadeo); después se compara con lo nuevo ---
  const style = (file, text) => {
    let el = document['getElementById']('x360-css-' + file);
    if (!el) { el = document['createElement']('style'); el['id'] = 'x360-css-' + file; document['head']['append'](el); }
    if (el['textContent'] !== text) el['textContent'] = text;
  };
  // lo mismo en las hojas de Steam: a una regla con :has(... [style...]) (de la tienda) se le saca ese :has (queda un poco más
  // amplia: solo pone un espacio de los puntitos de un carrusel). Se revisa cada hoja nueva que carga Steam.
  const hojasVistas = new WeakSet();
  const arreglarHoja = sh => {
    if (hojasVistas['has'](sh)) return; let rs; try { rs = sh['cssRules']; } catch { return; } hojasVistas['add'](sh);
    const walk = L => { for (const r of L) {
      if (r['cssRules'] && !r['selectorText']) { walk(r['cssRules']); continue; }
      const t = r['selectorText'];
      if (!t || t['indexOf'](':has(') < 0 || t['indexOf']('[style') < 0) continue;
      try { r['selectorText'] = enHas(t, h => h['indexOf']('[style') >= 0 ? ':is(*)' : h); } catch {  }
    } };
    walk(rs);
  };
  const arreglarHojas = () => { for (const sh of document['styleSheets']) { const id = sh['ownerNode']?.['id'] || ''; if (!id['startsWith']('x360-')) arreglarHoja(sh); } };
  if (MAIN) {
    arreglarHojas();
    new MutationObserver(ms => { for (const m of ms) for (const n of m['addedNodes']) {
      if (n['tagName'] === 'LINK') n['addEventListener']('load', arreglarHojas, { once: true });
      else if (n['tagName'] === 'STYLE') arreglarHojas();
    } })['observe'](document['head'], { childList: true });
  }
  if (MAIN) {
    await Promise['all'](TXT['css']['map'](async file => {
      const key = 'x360-css-' + file;
      try { const c = localStorage['getItem'](key); if (c) style(file, c); } catch {  }
      try {
        const t = X.css(await get(BASE + 'estilos/' + file + '.txt'));
        X.cssText[file] = t; style(file, t);
        try { localStorage['setItem'](key, t); } catch {  }
      } catch (e) { console['error']('[x360] css', file, e); }
    }));
    marca('css');
  }
  // blades.js = todas las PARTES juntas adentro de una función. X['partes'] = en qué renglón empieza cada una (para fallas)
  const juntar = async () => {
    const ts = (await Promise['all'](PARTES['map'](n => get(BASE + 'codigo/' + n + '.js.txt'))))['map'](t => t['endsWith']('\n') ? t : t + '\n');
    let r = 2;
    X['partes'] = ts['map']((t, i) => { const a = r; r += t['split']('\n')['length'] - 1; return [a, PARTES[i]]; });
    return '(() => {\n' + ts['join']('') + '})();\n';
  };
  // --- código: cada archivo como script común, en orden ---
  for (const file of TXT['js']) {
    try {
      const t = file === 'blades.js' ? await juntar() : await get(BASE + 'codigo/' + file + '.txt');
      X.src[file] = t;
      await new Promise(res => {
        const s = document['createElement']('script');
        s['src'] = URL['createObjectURL'](new Blob([t + '\n//# sourceURL=x360/' + file], { type: 'text/javascript' }));
        s['onload'] = s['onerror'] = res;
        document['head']['append'](s);
      });
    } catch (e) { console['error']('[x360] js', file, e); }
    marca(file);
  }
  X.listo = true;
  // la tapa se va cuando las blades están puestas (o el tema está apagado), dos cuadros después para que ya estén pintadas
  if (tapa) {
    const fin = performance['now']() + 6000;
    const soltarTapa = () => {
      const r = document['querySelector']('[data-blade], [data-x360-off]');
      if (!(document['getElementById']('x360-blades') && r) && performance['now']() < fin) { setTimeout(soltarTapa, 50); return; }
      requestAnimationFrame(() => requestAnimationFrame(() => { tapa['remove'](); tapa = null; marca('tapa'); }));
    };
    soltarTapa();
  }
})();
