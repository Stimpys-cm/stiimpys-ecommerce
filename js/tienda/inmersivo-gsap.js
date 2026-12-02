// ─────────────────────────────────────────────────────────────
//  js/tienda/inmersivo-gsap.js · v63 — animaciones del inicio con GSAP
//
//  GSAP 3.14 (gratis también para uso comercial, licencia "Standard no
//  charge" de GreenSock/Webflow) va dentro del proyecto en js/vendor/: la
//  política de seguridad no deja pedirlo a un CDN. Es la misma librería que
//  usan humbe.co y los sitios de Awwwards con este estilo.
//
//  Este archivo no arranca nada solo: deja window.InmGsap con piezas que
//  js/tienda/inmersivo.js usa si GSAP cargó y la persona no pidió menos
//  movimiento. Si GSAP no está, inmersivo.js hace lo de siempre (v60).
//
//  Piezas:
//   cortina(el)      Cortina de entrada larga (~5 s): letras que suben, caja
//                    que se abre con las prendas, contador, barra y salida.
//   titulo(h1)       Título del hero letra por letra.
//   titulos(lista)   Títulos de sección letra por letra al entrar en pantalla.
//   etiquetas(lista) Etiquetas en mono que se "descifran" (ScrambleText).
//   escena(lenis)    Paralaje de fotos, salida del hero, pie gigante, scroll
//                    sincronizado con Lenis.
//   cursor()         Círculo que sigue al mouse y dice "Ver" / "Arrastra".
// ─────────────────────────────────────────────────────────────
(function () {
  'use strict';
  const g = window.gsap;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!g || !window.ScrollTrigger || !window.SplitText || quieto || !document.documentElement.classList.contains('inm')) return;

  const plugins = [window.ScrollTrigger, window.SplitText, window.ScrambleTextPlugin, window.CustomEase].filter(Boolean);
  g.registerPlugin(...plugins);
  window.ScrollTrigger.config({ ignoreMobileResize: true });   // la barra del navegador del celular no recalcula todo
  if (window.CustomEase) {
    window.CustomEase.create('inm-sale', 'M0,0 C0.16,1 0.3,1 1,1');            // expo out
    window.CustomEase.create('inm-cortina', 'M0,0 C0.76,0 0.24,1 1,1');         // entra y sale suave
  }
  const SALE = window.CustomEase ? 'inm-sale' : 'expo.out';
  const CORTINA = window.CustomEase ? 'inm-cortina' : 'expo.inOut';
  const LETRAS = '░▒▓STIMPYS0123456789/·—';
  const fino = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // ── Cortina de entrada ─────────────────────────────────────
  // Recibe la cortina ya armada por inmersivo.js y la anima. Devuelve una
  // promesa que se cumple cuando empieza a subir (el hero entra a la vez).
  function cortina(el, fotos) {
    return new Promise(listo => {
      const letras = el.querySelectorAll('.inm-cortina-letra');
      const caja = el.querySelector('.inm-cortina-caja');
      const cuenta = el.querySelector('.inm-cortina-cuenta');
      const barra = el.querySelector('.inm-cortina-barra i');
      const lema = el.querySelector('.inm-cortina-lema');
      const n = { v: 0 };
      let terminado = false;
      el.classList.add('gs');

      const tl = g.timeline({ defaults: { ease: SALE } });
      tl.fromTo(letras, { y: 0, yPercent: 115, rotate: 6 }, { yPercent: 0, rotate: 0, duration: 1.3, stagger: 0.07 }, 0)
        .to(n, {
          v: 100, duration: 3.8, ease: 'power2.inOut',
          onUpdate: () => {
            const v = Math.round(n.v);
            cuenta.textContent = String(v).padStart(3, '0');
            if (barra) barra.style.transform = `scaleX(${(v / 100).toFixed(3)})`;
          },
        }, 0)
        .fromTo(caja, { width: 0 }, { width: '1.15em', duration: 1.3, ease: CORTINA }, 0.85);
      if (lema && g.plugins?.scrambleText) {
        tl.to(lema, { duration: 1.6, scrambleText: { text: lema.dataset.texto, chars: LETRAS, speed: 0.5 } }, 0.3);
      }

      // Las prendas pasan dentro de la caja, cada una con un leve acercamiento
      const listas = () => fotos.filter(f => f.isConnected && f.complete && f.naturalWidth);
      for (let t = 1.5, k = 0; t < 3.7; t += 0.26, k++) {
        tl.call(() => {
          const ok = listas();
          if (!ok.length) return;
          const f = ok[k % ok.length];
          caja.querySelectorAll('img.on').forEach(i => i !== f && i.classList.remove('on'));
          f.classList.add('on');
          g.fromTo(f, { scale: 1.25 }, { scale: 1, duration: 0.5, ease: 'power2.out' });
        }, null, t);
      }

      // Salida: las letras se van hacia arriba y la cortina se recoge
      tl.to(letras, { yPercent: -115, rotate: -4, duration: 0.85, stagger: 0.04, ease: 'expo.in' }, 3.9)
        .to(caja, { width: 0, duration: 0.8, ease: 'expo.in' }, 3.95)
        .to(el.querySelectorAll('.inm-cortina-pie, .inm-cortina-barra'), { opacity: 0, duration: 0.4 }, 4.0)
        .add(() => { terminado = true; listo(); }, 4.55)
        .to(el, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.25, ease: CORTINA }, 4.55)
        .add(() => el.remove());

      const saltar = () => {
        if (terminado) return;
        terminado = true;
        tl.kill();
        listo();
        g.to(el, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.9, ease: CORTINA, onComplete: () => el.remove() });
      };
      el.addEventListener('click', saltar);
      addEventListener('keydown', saltar, { once: true });
    });
  }

  // ── Títulos letra por letra ────────────────────────────────
  const partidos = new WeakSet();
  function partir(el) {
    if (!el || partidos.has(el)) return null;
    partidos.add(el);
    el.dataset.inmPartido = 'gsap';
    return new window.SplitText(el, { type: 'words,chars', mask: 'words', wordsClass: 'inm-gw', charsClass: 'inm-gc' });
  }

  function titulo(h1) {
    const s = partir(h1);
    if (!s) return null;
    g.set(s.chars, { yPercent: 118, rotate: 8 });
    return () => {
      g.set(h1, { opacity: 1 });
      g.to(s.chars, { yPercent: 0, rotate: 0, duration: 1.4, stagger: 0.035, ease: SALE, delay: 0.1 });
    };
  }

  function titulos(lista) {
    lista.forEach(h => {
      const s = partir(h);
      if (!s) return;
      g.fromTo(s.chars, { yPercent: 118, rotate: 7 }, {
        yPercent: 0, rotate: 0, duration: 1.15, stagger: { each: 0.022, from: 'start' }, ease: SALE,
        scrollTrigger: { trigger: h, start: 'top 88%', once: true },
      });
    });
  }

  // ── Etiquetas que se descifran ─────────────────────────────
  function etiquetas(lista) {
    if (!g.plugins?.scrambleText) return;
    lista.forEach(el => {
      // El texto suelto después del número va en su propio <span>
      const nodo = [...el.childNodes].find(n => n.nodeType === 3 && n.nodeValue.trim());
      if (!nodo || el.querySelector('.inm-label-t')) return;
      const span = document.createElement('span');
      span.className = 'inm-label-t';
      const texto = nodo.nodeValue.trim();
      span.textContent = texto;
      nodo.replaceWith(span);
      g.to(span, {
        duration: 1.2, ease: 'none',
        scrambleText: { text: texto, chars: LETRAS, speed: 0.6, revealDelay: 0.2 },
        scrollTrigger: { trigger: el, start: 'top 92%', once: true },
      });
    });
  }

  // ── Escena: paralaje y lo que va ligado al scroll ──────────
  function escena(lenis) {
    const ST = window.ScrollTrigger;
    if (lenis) lenis.on('scroll', ST.update);

    // El hero se va al bajar: el texto sube y se apaga, el fondo se acerca
    const hero = document.querySelector('.h-hero');
    if (hero) {
      g.to('.h-hero-top', { yPercent: -14, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
      g.to('.inm-hero-fondo', { scale: 1.12, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    }

    // Paralaje de las fotos: una variable por sección (aguanta que inicio.js
    // vuelva a pintar las tarjetas), las fotos la leen con translate.
    document.querySelectorAll('.h-cats, .h-section .h-rail:not(#railNuevas), .h-hero-bazares').forEach(cont => {
      g.fromTo(cont, { '--inm-py': '-7%' }, {
        '--inm-py': '7%', ease: 'none',
        scrollTrigger: { trigger: cont, start: 'top bottom', end: 'bottom top', scrub: true },
      });
    });

    // Pasos: el número grande sube un poco más lento que el texto
    document.querySelectorAll('.h-step-num').forEach(n => {
      g.fromTo(n, { y: 30 }, { y: -10, ease: 'none', scrollTrigger: { trigger: n, start: 'top bottom', end: 'bottom 40%', scrub: true } });
    });

    // Llamado final: el título se acerca mientras llegas
    const cta = document.querySelector('.h-cta h2');
    if (cta) g.fromTo(cta, { scale: 0.92 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: cta, start: 'top bottom', end: 'center 55%', scrub: true } });

    // "STIIMPYS" gigante del pie: cada letra sube a su tiempo
    const marca = document.querySelector('.inm-pie-marca');
    if (marca) {
      const s = partir(marca);
      if (s) {
        g.fromTo(s.chars, { yPercent: 100 }, {
          yPercent: 0, ease: 'none', stagger: 0.08,
          scrollTrigger: { trigger: marca, start: 'top bottom', end: 'bottom bottom', scrub: 0.6 },
        });
      }
    }
  }

  // ── Cursor "Ver" / "Arrastra" ──────────────────────────────
  function cursor() {
    if (!fino) return;
    const c = document.createElement('div');
    c.className = 'inm-cursor';
    c.setAttribute('aria-hidden', 'true');
    c.innerHTML = '<span></span>';
    document.body.appendChild(c);
    document.documentElement.classList.add('inm-cursor-on');
    const texto = c.querySelector('span');
    const x = g.quickTo(c, 'x', { duration: 0.45, ease: 'power3' });
    const y = g.quickTo(c, 'y', { duration: 0.45, ease: 'power3' });
    let visible = false;
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      x(e.clientX); y(e.clientY);
      if (!visible) { visible = true; c.classList.add('vivo'); }
      const sobre = e.target.closest?.('.h-card, .inm-pieza, .h-cat, .h-rail.inm-arrastra');
      let modo = '';
      if (sobre?.matches('.h-rail')) modo = 'Arrastra';
      else if (sobre?.matches('.h-cat')) modo = 'Explorar';
      else if (sobre) modo = 'Ver';
      if (texto.textContent !== modo) texto.textContent = modo;
      c.classList.toggle('grande', !!modo);
      c.classList.toggle('arrastrando', !!e.target.closest?.('.inm-arrastrando'));
    }, { passive: true });
    document.addEventListener('pointerleave', () => { visible = false; c.classList.remove('vivo'); });
  }

  const refrescar = () => window.ScrollTrigger.refresh();

  window.InmGsap = { cortina, titulo, titulos, etiquetas, escena, cursor, refrescar };
})();
