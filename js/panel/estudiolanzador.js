// ─────────────────────────────────────────────────────────────
//  js/panel/estudiolanzador.js — v61: abre STMPYS Creative Studio
//
//  El editor multipista pesa más que el resto del panel, así que no se
//  descarga al entrar: la primera vez que alguien lo abre se cargan
//  css/dist/creativo.css y js/dist/creativo.js (sus rutas con versión
//  están en <script id="csPaquetes"> de admin.html, que
//  herramientas/construir.mjs mantiene al día). La exportación corre en
//  js/dist/creativoworker.js.
//
//  csAbrir()                         → editor (último proyecto o uno nuevo)
//  csAbrir({ desdeModoRapido: true }) → convierte el Reel del Modo rápido
//  csAbrir({ modo: 'diseno' })        → v62: Modo Diseño (posts y stories)
// ─────────────────────────────────────────────────────────────
let csCargando = null;
function csPaquetes() {
  try { return JSON.parse(document.getElementById('csPaquetes')?.textContent || '{}'); } catch { return {}; }
}
function csCargar() {
  if (typeof CsUI !== 'undefined') return Promise.resolve();
  if (csCargando) return csCargando;
  const p = csPaquetes();
  if (!p.js || !p.css) return Promise.reject(new Error('Falta la configuración del editor en esta página.'));
  csCargando = Promise.all([
    new Promise((ok, mal) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = p.css; l.onload = ok; l.onerror = () => mal(new Error('No se pudo cargar el diseño del editor.')); document.head.appendChild(l); }),
    new Promise((ok, mal) => { const s = document.createElement('script'); s.src = p.js; s.onload = ok; s.onerror = () => mal(new Error('No se pudo cargar el editor. Revisa tu conexión.')); document.head.appendChild(s); }),
  ]).then(() => { if (p.worker && typeof CsExportar !== 'undefined') CsExportar.ponerWorker(p.worker); })
    .catch(e => { csCargando = null; throw e; });
  return csCargando;
}
// v62: el Modo Diseño (posts y stories por capas) es otro paquete que se
// descarga solo la primera vez que alguien lo abre.
let csCargandoDiseno = null;
function csCargarDiseno() {
  if (typeof CsDisenoUI !== 'undefined') return Promise.resolve();
  if (csCargandoDiseno) return csCargandoDiseno;
  const p = csPaquetes();
  if (!p.diseno) return Promise.reject(new Error('Falta la configuración del Modo Diseño en esta página.'));
  csCargandoDiseno = new Promise((ok, mal) => { const s = document.createElement('script'); s.src = p.diseno; s.onload = ok; s.onerror = () => mal(new Error('No se pudo cargar el Modo Diseño. Revisa tu conexión.')); document.head.appendChild(s); })
    .catch(e => { csCargandoDiseno = null; throw e; });
  return csCargandoDiseno;
}
async function csAbrir(opciones = {}) {
  const aviso = typeof Avisos !== 'undefined' && (typeof CsUI === 'undefined' || (opciones.modo === 'diseno' && typeof CsDisenoUI === 'undefined')) ? Avisos.mostrar('Abriendo Creative Studio…', { tipo: 'cargando' }) : null;
  try {
    await csCargar();
    if (opciones.modo === 'diseno') {
      await csCargarDiseno();
      aviso?.cerrar();
      if (typeof CsUI !== 'undefined' && document.getElementById('csRaiz') && !document.getElementById('csRaiz').hidden) CsUI.cerrar();
      await CsDisenoUI.abrir(opciones);
      return;
    }
    aviso?.cerrar();
    if (typeof CsDisenoUI !== 'undefined') CsDisenoUI.cerrar();
    await CsUI.abrir(opciones);
  } catch (e) {
    aviso?.cerrar();
    if (typeof toast === 'function') toast(e.message || String(e), 'error'); else console.error(e);
  }
}
