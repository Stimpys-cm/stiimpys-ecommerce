// ─────────────────────────────────────────────────────────────
//  js/tienda/inmersivo.js · v60 — el movimiento del inicio
//
//  Solo corre en la portada (html.inm). Vanilla y sin pedir nada a otro
//  servidor; lo único de fuera es Lenis (js/vendor/lenis.js, MIT), que da
//  el scroll suave en compu.
//
//  Lo que hace:
//   1. Cortina de entrada "STII [foto] MPYS" (una vez por visita).
//   2. Titulares que suben palabra por palabra desde su máscara.
//   3. Collage del hero con las prendas más nuevas, con paralaje.
//   4. Manifiesto: las palabras se encienden conforme bajas.
//   5. Cinta gigante que acelera y cambia de lado con el scroll.
//   6. "Recién llegadas" se queda fija y las prendas corren de lado.
//   7. Filas de prendas que se arrastran con el mouse.
//   8. Encabezado que se esconde al bajar y vuelve al subir; botón
//      flotante "Ver catálogo" después del hero.
//   9. Número de cada sección "(03)" según las que sí se ven.
//
//  Regla de oro (igual que movimiento.js): si algo falla o la persona pidió
//  menos movimiento, la página se ve completa y quieta. Lo escondido solo se
//  esconde con html.inm-js (lo pone el <head>) o html.inm-rv (lo pone este
//  archivo) y el <head> lo destapa solo a los 5 s pase lo que pase.
// ─────────────────────────────────────────────────────────────
(function () {
  'use strict';
  const raiz = document.documentElement;
  if (!raiz.classList.contains('inm')) return;

  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fino = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const opt = (u, w) => (typeof imgOptimizada === 'function' ? imgOptimizada(u, w) : u);
  const talla = t => (typeof etiquetaTalla === 'function' ? etiquetaTalla(t) : t) || '';
  // v63 · Con GSAP (inmersivo-gsap.js) la cortina, los títulos y el paralaje
  // son más ricos; sin él, todo sigue como en la v60.
  const G = !quieto && window.InmGsap ? window.InmGsap : null;
  if (G) raiz.classList.add('inm-gsap');

  // Prendas a la venta con foto, de la más nueva a la más vieja
  function prendas() {
    try {
      const db = typeof getDB === 'function' ? getDB() || [] : [];
      return db.filter(p => !p.vendido && !p.oculto && Array.isArray(p.imagenes) && p.imagenes[0])
        .sort((a, b) => (new Date(b.creadoEn || 0) - new Date(a.creadoEn || 0)) || ((b.id || 0) - (a.id || 0)));
    } catch (_) { return []; }
  }

  // ── Partir un texto en palabras (sin tocar <em>, <br> ni enlaces) ──
  function partir(el, clase) {
    if (!el || el.dataset.inmPartido) return [];
    el.dataset.inmPartido = '1';
    const textos = [];
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: n => n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
    });
    while (w.nextNode()) textos.push(w.currentNode);
    const piezas = [];
    let i = 0;
    for (const nodo of textos) {
      const frag = document.createDocumentFragment();
      for (const parte of nodo.nodeValue.split(/(\s+)/)) {
        if (!parte) continue;
        if (/^\s+$/.test(parte)) { frag.appendChild(document.createTextNode(parte)); continue; }
        const interior = document.createElement('span');
        interior.textContent = parte;
        if (clase === 'pal') {
          interior.className = 'inm-pal';
          frag.appendChild(interior);
          piezas.push(interior);
        } else {
          const mascara = document.createElement('span');
          mascara.className = 'inm-m';
          interior.className = 'inm-w';
          interior.style.setProperty('--i', Math.min(i, 18));
          mascara.appendChild(interior);
          frag.appendChild(mascara);
          piezas.push(interior);
        }
        i++;
      }
      nodo.replaceWith(frag);
    }
    return piezas;
  }

  // ── 9 · Número de sección según las que se ven ─────────────
  function numerar() {
    let n = 1;
    document.querySelectorAll('main > section').forEach(sec => {
      const num = sec.querySelector('.inm-num');
      if (!num || sec.classList.contains('hidden') || sec.offsetParent === null) return;
      n++;
      const t = String(n).padStart(2, '0');
      if (num.textContent !== t) num.textContent = t;
      sec.querySelector('.h-section-head')?.setAttribute('data-n', t);   // v63: número grande de fondo
    });
  }

  // ── 3 · Collage del hero ───────────────────────────────────
  function pintarCollage() {
    const cont = document.getElementById('inmCollage');
    if (!cont) return;
    const ps = prendas().slice(0, 4);
    if (!ps.length) return;
    cont.querySelectorAll('.inm-pieza').forEach((a, i) => {
      const p = ps[i % ps.length];
      if (a.dataset.id === String(p.id)) return;
      a.dataset.id = p.id;
      a.href = `prenda.html?id=${encodeURIComponent(p.id)}`;
      a.setAttribute('aria-label', `${p.nombre || 'Prenda'}${p.marca ? ' · ' + p.marca : ''}`);
      const t = talla(p.talla);
      a.querySelector('.inm-pieza-marco').innerHTML =
        `<img src="${esc(opt(p.imagenes[0], i === 0 ? 760 : 480))}" alt="" decoding="async"${i === 0 ? ' fetchpriority="high"' : ''}>` +
        `<span class="inm-pieza-tag"><b>${esc(p.marca || p.nombre || '')}</b>${t ? `<span>Talla ${esc(t)}</span>` : ''}</span>`;
      a.querySelector('img')?.addEventListener('error', e => e.target.remove(), { once: true });
    });
  }

  // ── 1 · Cortina de entrada ─────────────────────────────────
  function cortina() {
    return new Promise(listo => {
      if (quieto || !raiz.classList.contains('inm-cargando')) { raiz.classList.remove('inm-cargando'); return listo(); }
      try { sessionStorage.setItem('inm-intro', '1'); } catch (_) {}
      const letras = (txt, base) => [...txt].map((c, i) => `<span class="inm-cortina-letra" style="--i:${base + i}">${c}</span>`).join('');
      const el = document.createElement('div');
      el.className = 'inm-cortina';
      el.setAttribute('aria-hidden', 'true');
      el.innerHTML = `<div class="inm-cortina-h"><span class="inm-cortina-mitad">${letras('STII', 0)}</span>` +
        `<span class="inm-cortina-caja"><img class="logo on" src="img/logo-blanco-chico.webp" alt=""></span>` +
        `<span class="inm-cortina-mitad">${letras('MPYS', 4)}</span></div>` +
        `<div class="inm-cortina-barra"><i></i></div>` +
        `<div class="inm-cortina-pie"><span class="inm-cortina-lema" data-texto="Piezas únicas — Reynosa, MX">Stiimpys — Reynosa, MX</span><span class="inm-cortina-cuenta">000</span></div>`;
      document.body.appendChild(el);
      raiz.classList.remove('inm-cargando');
      if (G) {
        // Las prendas más nuevas entran a la caja en cuanto llegan los datos
        const caja = el.querySelector('.inm-cortina-caja');
        const fotos = [], puestas = new Set();
        const sumar = () => prendas().slice(0, 8).forEach(p => {
          if (puestas.has(p.id)) return;
          puestas.add(p.id);
          const img = new Image();
          img.alt = ''; img.decoding = 'async';
          img.addEventListener('error', () => img.remove(), { once: true });
          img.src = opt(p.imagenes[0], 300);
          caja.appendChild(img);
          fotos.push(img);
        });
        sumar();
        addEventListener('db:ready', sumar, { once: true });
        return G.cortina(el, fotos).then(listo);
      }
      const tiempos = [];
      let terminado = false, cicloFotos = 0;
      const t0 = performance.now(), DURA = 3400;   // v63: un poco más larga
      const cuenta = el.querySelector('.inm-cortina-cuenta');
      (function contar(now) {
        if (terminado) return;
        const p = clamp((now - t0) / (DURA - 200), 0, 1);
        cuenta.textContent = String(Math.round((1 - Math.pow(1 - p, 3)) * 100)).padStart(3, '0');
        if (p < 1) requestAnimationFrame(contar);
      })(t0);
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
      tiempos.push(setTimeout(() => {
        el.classList.add('abre');
        // Dentro de la caja pasan las prendas más nuevas (si ya llegaron)
        const caja = el.querySelector('.inm-cortina-caja');
        const fotos = prendas().slice(0, 6).map(p => {
          const img = new Image();
          img.alt = ''; img.decoding = 'async';
          img.addEventListener('error', () => img.remove(), { once: true });
          img.src = opt(p.imagenes[0], 260);
          caja.appendChild(img);
          return img;
        });
        if (fotos.length) {
          const logo = caja.querySelector('.logo');
          let actual = logo;
          cicloFotos = setInterval(() => {
            const listas = [logo, ...fotos.filter(f => f.isConnected && f.complete && f.naturalWidth)];
            const sig = listas[(listas.indexOf(actual) + 1) % listas.length];
            if (sig === actual) return;
            actual.classList.remove('on');
            sig.classList.add('on');
            actual = sig;
          }, 190);
        }
      }, 650));
      const salir = () => {
        if (terminado) return;
        terminado = true;
        tiempos.forEach(clearTimeout);
        clearInterval(cicloFotos);
        cuenta.textContent = '100';
        el.classList.add('fuera');
        listo();
        setTimeout(() => el.remove(), 1300);
      };
      tiempos.push(setTimeout(salir, DURA));
      el.addEventListener('click', salir);
      addEventListener('keydown', salir, { once: true });
    });
  }

  // ── Revelar al bajar ───────────────────────────────────────
  const pendientes = new Set();
  let observador = null;
  function revelar(el) { el.classList.add('is-in'); pendientes.delete(el); observador?.unobserve(el); }
  function vigilar(el, retraso) {
    if (!el || el.closest('.h-hero')) return;
    if (retraso) el.style.setProperty('--d', retraso + 'ms');
    if (!el.classList.contains('inm-sube') && !el.matches('.h-section-head, .inm-manif-pie')) el.setAttribute('data-rv', '');
    pendientes.add(el);
    observador.observe(el);
  }
  function prepararRevelar() {
    if (quieto || !('IntersectionObserver' in window)) return;
    observador = new IntersectionObserver(ents => {
      for (const e of ents) if (e.isIntersecting) revelar(e.target);
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });

    const titulosG = [];
    document.querySelectorAll('.h-section-head, .h-cta').forEach(bloque => {
      const h2 = bloque.querySelector('h2');
      if (h2 && G) titulosG.push(h2);
      else if (h2) { partir(h2); h2.classList.add('inm-sube'); vigilar(h2); }
      if (bloque.matches('.h-section-head')) vigilar(bloque);
      bloque.querySelectorAll(':scope .inm-label, :scope > div > p:not(.inm-label), :scope > p:not(.inm-label), :scope > a')
        .forEach((el, i) => vigilar(el, el.matches('.inm-label') ? 0 : 180 + i * 60));
    });
    document.querySelectorAll('.inm-manifiesto .inm-label').forEach(el => vigilar(el));
    document.querySelectorAll('.inm-manif-pie').forEach(el => vigilar(el));
    document.querySelectorAll('.h-steps .h-step').forEach((el, i) => vigilar(el, i * 120));
    document.querySelectorAll('.inm-about-txt > p').forEach((el, i) => vigilar(el, i * 100));
    document.querySelectorAll('.h-facts .h-fact').forEach((el, i) => vigilar(el, i * 70));
    document.querySelectorAll('.h-hero-bazares').forEach(el => vigilar(el, 150));
    document.querySelectorAll('.h-faq details').forEach((el, i) => vigilar(el, Math.min(i, 8) * 50));
    document.querySelectorAll('.h-brands').forEach(el => vigilar(el, 100));
    if (G) {
      G.titulos(titulosG);
      G.etiquetas([...document.querySelectorAll('main .inm-label:not(.inm-pin-cuenta)')]);
    }
    raiz.classList.add('inm-rv');
  }
  // Red de seguridad: si el scroll salta (ancla, tecla Fin, volver atrás),
  // todo lo que ya quedó arriba se muestra aunque no haya cruzado la pantalla.
  function barrer() {
    if (!pendientes.size) return;
    for (const el of [...pendientes]) {
      if (el.offsetParent !== null && el.getBoundingClientRect().top < innerHeight) revelar(el);
    }
  }

  // ── 4 · Manifiesto que se enciende ─────────────────────────
  let palabras = [], manif = null, ultimoP = -1;
  function prepararManifiesto() {
    manif = document.querySelector('.inm-encender');
    if (!manif || quieto) return;
    palabras = partir(manif, 'pal');
  }
  function pintarManifiesto() {
    if (!palabras.length) return;
    const r = manif.getBoundingClientRect();
    if (r.bottom < -200 || r.top > innerHeight + 200) return;
    const p = clamp((innerHeight * .82 - r.top) / (r.height + innerHeight * .3), 0, 1);
    if (Math.abs(p - ultimoP) < .002) return;
    ultimoP = p;
    const n = palabras.length;
    palabras.forEach((w, i) => {
      const o = (.14 + .86 * clamp(p * n * 1.12 - i, 0, 1)).toFixed(3);
      if (w.style.getPropertyValue('--o') !== o) w.style.setProperty('--o', o);
    });
  }

  // ── 6 · Recién llegadas fija y de lado ─────────────────────
  const pin = { sec: null, rail: null, vista: null, barra: null, cuenta: null, dist: 0, pad: 0, activo: false };
  function medirPin() {
    if (!pin.sec) return;
    const puede = !quieto && innerWidth >= 1025 && innerHeight >= 560 && pin.rail.querySelector('.h-card');
    raiz.classList.toggle('inm-pin-ok', !!puede);
    pin.activo = false;
    if (!puede) { pin.sec.style.removeProperty('--pin-alto'); pin.rail.style.removeProperty('--pin-x'); return; }
    const cs = getComputedStyle(pin.vista);
    const ancho = pin.vista.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    pin.dist = Math.max(0, pin.rail.scrollWidth - ancho);
    if (pin.dist < 60) { raiz.classList.remove('inm-pin-ok'); pin.sec.style.removeProperty('--pin-alto'); return; }
    pin.pad = parseFloat(getComputedStyle(pin.sec).paddingTop) || 0;
    pin.sec.style.setProperty('--pin-alto', `${Math.round(pin.pad + pin.dist + innerHeight)}px`);
    pin.activo = true;
    pin.ultimo = null;
  }
  function pintarPin() {
    if (!pin.activo) return;
    const r = pin.sec.getBoundingClientRect();
    if (r.bottom < -50 || r.top > innerHeight + 50) return;
    const p = clamp(-(r.top + pin.pad) / pin.dist, 0, 1);
    if (p === pin.ultimo) return;
    pin.ultimo = p;
    pin.rail.style.setProperty('--pin-x', `${(-p * pin.dist).toFixed(1)}px`);
    pin.barra?.style.setProperty('--pin-p', p.toFixed(4));
    if (pin.cuenta) {
      const n = pin.rail.querySelectorAll('.h-card').length;
      const k = Math.min(n, 1 + Math.round(p * (n - 1)));
      const t = `${String(k).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
      if (pin.cuenta.textContent !== t) pin.cuenta.textContent = t;
    }
  }

  // ── 7 · Filas que se arrastran con el mouse ────────────────
  function arrastre(rail) {
    if (!fino || rail.dataset.inmArrastre) return;
    rail.dataset.inmArrastre = '1';
    rail.classList.add('inm-arrastra');
    let x0 = 0, s0 = 0, id = null, movio = false, bloquear = false;
    rail.addEventListener('dragstart', e => e.preventDefault());
    rail.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      if (rail.closest('.inm-pin') && raiz.classList.contains('inm-pin-ok')) return;
      if (rail.scrollWidth <= rail.clientWidth + 2) return;
      x0 = e.clientX; s0 = rail.scrollLeft; id = e.pointerId; movio = false;
    });
    rail.addEventListener('pointermove', e => {
      if (id === null || e.pointerId !== id) return;
      const dx = e.clientX - x0;
      if (!movio && Math.abs(dx) > 6) {
        movio = true;
        rail.classList.add('inm-arrastrando');
        try { rail.setPointerCapture(id); } catch (_) {}
      }
      if (movio) rail.scrollLeft = s0 - dx;
    });
    const soltar = () => {
      if (id === null) return;
      if (movio) { bloquear = true; setTimeout(() => { bloquear = false; }, 0); }
      id = null; movio = false;
      rail.classList.remove('inm-arrastrando');
    };
    rail.addEventListener('pointerup', soltar);
    rail.addEventListener('pointercancel', soltar);
    rail.addEventListener('click', e => { if (bloquear) { e.preventDefault(); e.stopPropagation(); } }, true);
  }

  // ── 5 · Cinta gigante ──────────────────────────────────────
  const cinta = { pista: null, x: 0, ancho: 0, dir: 1 };
  function prepararCinta() {
    cinta.pista = document.querySelector('.inm-cinta-pista');
    if (!cinta.pista || quieto) { cinta.pista = null; return; }
    cinta.pista.classList.add('inm-js-mueve');
    const medir = () => { cinta.ancho = cinta.pista.scrollWidth / 2; };
    medir();
    addEventListener('resize', medir, { passive: true });
    document.fonts?.ready.then(medir);
  }

  // ── Bucle único: todo lo que depende del scroll va aquí ────
  let lenis = null;
  const est = { y: -1, yPrev: 0, vel: 0, t: 0, yHead: 0, px: 0, py: 0, tx: 0, ty: 0 };
  const cabecera = document.querySelector('body > header');
  const hero = document.querySelector('.h-hero');
  const piezas = [...document.querySelectorAll('.inm-pieza[data-vel]')].map(el => ({ el, v: parseFloat(el.dataset.vel) || 0 }));
  const glows = document.querySelector('.inm-hero-fondo');
  const sello = document.querySelector('.inm-sello');
  const pieMarca = document.querySelector('.inm-pie-marca');
  const ctaFinal = document.querySelector('.h-cta');
  let flota = null;

  function crearFlota() {
    flota = document.createElement('a');
    flota.className = 'inm-flota';
    flota.href = 'tienda.html';
    flota.innerHTML = '<span>Ver catálogo</span><i aria-hidden="true">→</i>';
    document.body.appendChild(flota);
  }

  function cuadro(ahora) {
    if (lenis) lenis.raf(ahora);
    const y = window.scrollY;
    const dt = Math.min(64, ahora - (est.t || ahora)) || 16;
    est.t = ahora;
    const dy = y - est.yPrev;
    est.yPrev = y;
    est.vel += ((dy / dt) * 1000 - est.vel) * .12;   // px/s, suavizada
    const cambio = y !== est.y;
    est.y = y;
    const alto = innerHeight;

    if (cambio) {
      // Paralaje del hero (solo mientras se ve)
      if (y < alto * 1.4) {
        const k = innerWidth < 900 ? .35 : 1;
        for (const p of piezas) p.el.style.setProperty('--vy', `${(-y * p.v * k).toFixed(1)}px`);
        hero?.style.setProperty('--marca-y', `${(y * .3).toFixed(1)}px`);
      }
      // Encabezado: se esconde al bajar, vuelve al subir
      if (cabecera) {
        const enfocado = cabecera.contains(document.activeElement);
        if (y < 160 || enfocado) { cabecera.classList.remove('inm-oculto'); est.yHead = y; }
        else if (y > est.yHead + 8) { cabecera.classList.add('inm-oculto'); est.yHead = y; }
        else if (y < est.yHead - 8) { cabecera.classList.remove('inm-oculto'); est.yHead = y; }
      }
      // Botón flotante: después del hero y antes del llamado final
      if (flota) {
        let mostrar = y > (hero ? hero.offsetHeight * .75 : 600);
        if (mostrar && ctaFinal) { const r = ctaFinal.getBoundingClientRect(); if (r.top < alto * .95) mostrar = false; }
        flota.classList.toggle('on', mostrar);
      }
      if (sello) sello.style.setProperty('--giro', `${(y * .09).toFixed(1)}deg`);
      if (pieMarca) {
        const r = pieMarca.getBoundingClientRect();
        if (r.top < alto + 100) pieMarca.style.setProperty('--pie-y', `${(clamp((r.top - alto * .55) / alto, 0, 1) * 90).toFixed(1)}px`);
      }
      pintarManifiesto();
      pintarPin();
      barrer();
    }

    // Cinta: velocidad base + empujón del scroll; cambia de lado al subir
    if (cinta.pista && cinta.ancho) {
      if (Math.abs(est.vel) > 30) cinta.dir = est.vel > 0 ? 1 : -1;
      const vel = 70 + Math.min(2400, Math.abs(est.vel)) * .45;
      cinta.x -= vel * cinta.dir * (dt / 1000);
      if (cinta.x <= -cinta.ancho) cinta.x += cinta.ancho;
      if (cinta.x > 0) cinta.x -= cinta.ancho;
      cinta.pista.style.transform = `translate3d(${cinta.x.toFixed(2)}px,0,0)`;
    }

    // Luces del hero siguen al puntero (suave)
    if (glows && (Math.abs(est.tx - est.px) > .05 || Math.abs(est.ty - est.py) > .05)) {
      est.px += (est.tx - est.px) * .06;
      est.py += (est.ty - est.py) * .06;
      glows.style.setProperty('--px', est.px.toFixed(2));
      glows.style.setProperty('--py', est.py.toFixed(2));
    }
    requestAnimationFrame(cuadro);
  }

  function iniciarLenis() {
    if (quieto || !fino || typeof window.Lenis !== 'function') return;
    try {
      lenis = new window.Lenis({
        duration: 1.15,
        easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        autoRaf: false,
        anchors: { offset: -40 },
        prevent: nodo => !!nodo?.closest?.('.wishlist-panel, .an-modal, .tp-modal, .ct-modal, [data-lenis-prevent], select, textarea'),
      });
    } catch (e) { lenis = null; }
  }

  // ── Arranque ───────────────────────────────────────────────
  async function arrancar() {
    const h1 = document.getElementById('heroTitulo');
    let entrarH1 = null;
    if (G) entrarH1 = G.titulo(h1);
    else if (!quieto) {
      partir(h1);
      h1?.style.setProperty('--d0', '80ms');
    }
    numerar();
    pintarCollage();
    prepararManifiesto();
    prepararRevelar();
    prepararCinta();

    pin.sec = document.getElementById('nuevasSeccion');
    if (pin.sec) {
      pin.rail = pin.sec.querySelector('.h-rail');
      pin.vista = pin.sec.querySelector('.inm-pin-vista');
      pin.barra = pin.sec.querySelector('.inm-pin-barra');
      pin.cuenta = pin.sec.querySelector('.inm-pin-cuenta');
      if (!pin.rail || !pin.vista) pin.sec = null;
    }
    medirPin();
    document.querySelectorAll('.h-rail').forEach(arrastre);

    if (!quieto) {
      iniciarLenis();
      crearFlota();
      if (G) { G.escena(lenis); G.cursor(); }
      if (hero && fino) {
        hero.addEventListener('pointermove', e => {
          est.tx = (e.clientX / innerWidth - .5) * 60;
          est.ty = (e.clientY / innerHeight - .5) * 40;
        }, { passive: true });
        hero.addEventListener('pointerleave', () => { est.tx = 0; est.ty = 0; });
      }
      requestAnimationFrame(cuadro);
    }

    // Cuando llegan o cambian los datos: collage, números, filas y medidas
    let pendiente = false;
    const repasar = () => {
      if (pendiente) return;
      pendiente = true;
      requestAnimationFrame(() => {
        pendiente = false;
        pintarCollage();
        numerar();
        document.querySelectorAll('.h-rail').forEach(arrastre);
        medirPin();
        pintarPin();
        lenis?.resize?.();
        G?.refrescar();
      });
    };
    ['db:ready', 'db:inventario', 'db:bazares', 'db:resenas', 'db:categorias', 'db:marcas'].forEach(ev => addEventListener(ev, repasar));
    const main = document.querySelector('main');
    // Solo cuando una sección se muestra u oculta (anuncios, ofertas, reseñas), no por cada tarjeta
    // v63: solo si cambió de verdad si está oculta (movimiento.js también le pone
    // clases a las secciones al aparecer, y recalcular ScrollTrigger a media
    // bajada lo regresaba a la posición anterior).
    const oculta = v => /(^|\s)hidden(\s|$)/.test(v || '');
    if (main) new MutationObserver(ms => {
      if (ms.some(m => m.target.parentElement === main && (m.attributeName !== 'class' || oculta(m.oldValue) !== oculta(m.target.getAttribute('class'))))) repasar();
    }).observe(main, { attributes: true, attributeOldValue: true, attributeFilter: ['class', 'hidden'], subtree: true });
    if (pin.rail && 'ResizeObserver' in window) new ResizeObserver(repasar).observe(pin.rail);
    let rz = 0;
    addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(repasar, 120); }, { passive: true });
    document.fonts?.ready.then(repasar);

    // Entrada: primero la cortina (si toca), luego el hero sube
    if (quieto) return;
    lenis?.stop();
    await cortina();
    lenis?.start();
    requestAnimationFrame(() => requestAnimationFrame(() => { raiz.classList.add('inm-listo'); entrarH1?.(); }));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar, { once: true });
  else arrancar();
})();
