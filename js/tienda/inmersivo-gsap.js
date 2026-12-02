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
//                    que se abre con la estrella girando como hebilla (v67),
//                    "pop" con chispas, contador, barra y salida.
//   titulo(h1)       Título del hero letra por letra.
//   titulos(lista)   Títulos de sección letra por letra al entrar en pantalla.
//   etiquetas(lista) Etiquetas en mono que se "descifran" (ScrambleText).
//   escena(lenis)    Paralaje de fotos, salida del hero, pie gigante, scroll
//                    sincronizado con Lenis.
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

  // ── Cortina de entrada ─────────────────────────────────────
  // Recibe la cortina ya armada por inmersivo.js y la anima. Devuelve una
  // promesa que se cumple cuando empieza a subir (el hero entra a la vez).
  function cortina(el) {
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
        .fromTo(caja, { width: 0 }, { width: '1.1em', duration: 1.3, ease: CORTINA }, 0.85);
      if (lema && g.plugins?.scrambleText) {
        tl.to(lema, { duration: 1.6, scrambleText: { text: lema.dataset.texto, chars: LETRAS, speed: 0.5 } }, 0.3);
      }

      // v67 · La estrella gira como hebilla sobre su eje (en 3D, de lado a
      // lado), se frena, da una vuelta más con destello y al final hace
      // "pop" y salpica chispas antes de que se vaya la cortina.
      const logo = caja.querySelector('.logo');
      if (logo) {
        g.set(logo, { transformPerspective: 700, transformOrigin: '50% 50%' });
        tl.fromTo(logo, { rotationY: -900, scale: 0.35, opacity: 0 },
                        { rotationY: 0, scale: 1, opacity: 1, duration: 1.9, ease: 'power4.out' }, 0.95)
          .to(logo, { rotationY: 360, duration: 1.05, ease: 'power3.inOut' }, 2.75)
          .to(logo, { keyframes: [{ filter: 'brightness(1)' }, { filter: 'brightness(2.2)' }, { filter: 'brightness(1)' }], duration: 1.05, ease: 'none' }, 2.75)
          .to(logo, { scale: 1.32, duration: 0.2, ease: 'power2.out' }, 3.8)
          .add(() => salpicar(el, logo), 3.98)
          .to(logo, { scale: 0, opacity: 0, duration: 0.26, ease: 'back.in(2.2)' }, 4.0);
      }

      // Salida: las letras se van hacia arriba y la cortina se recoge
      tl.to(letras, { yPercent: -115, rotate: -4, duration: 0.85, stagger: 0.04, ease: 'expo.in' }, 4.05)
        .to(caja, { width: 0, duration: 0.7, ease: 'expo.in' }, 4.2)
        .to(el.querySelectorAll('.inm-cortina-pie, .inm-cortina-barra'), { opacity: 0, duration: 0.4 }, 4.1)
        .add(() => { terminado = true; listo(); }, 4.7)
        .to(el, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: CORTINA }, 4.7)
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

  // ── "Pop" de la estrella: anillo, destello y chispas ────────
  // Van en una capa aparte dentro de la cortina (la caja recorta lo que
  // sale de ella) y se borran solas.
  function salpicar(cortinaEl, logo) {
    const r = logo.getBoundingClientRect();
    if (!r.width) return;
    const capa = document.createElement('div');
    capa.className = 'inm-splash';
    capa.setAttribute('aria-hidden', 'true');
    capa.style.left = (r.left + r.width / 2) + 'px';
    capa.style.top = (r.top + r.height / 2) + 'px';
    const tam = Math.max(r.width, r.height);
    capa.innerHTML = '<i class="inm-splash-flash"></i><i class="inm-splash-anillo"></i>' +
      Array.from({ length: 18 }, (_, i) => `<i class="inm-splash-p${i % 3 === 0 ? ' azul' : ''}"></i>`).join('');
    cortinaEl.appendChild(capa);
    const flash = capa.querySelector('.inm-splash-flash');
    const anillo = capa.querySelector('.inm-splash-anillo');
    g.set([flash, anillo], { width: tam, height: tam, xPercent: -50, yPercent: -50 });
    g.fromTo(flash, { scale: 0.3, opacity: 0.9 }, { scale: 2.4, opacity: 0, duration: 0.55, ease: 'expo.out' });
    g.fromTo(anillo, { scale: 0.4, opacity: 1 }, { scale: 3.2, opacity: 0, duration: 0.85, ease: 'expo.out' });
    capa.querySelectorAll('.inm-splash-p').forEach((p, i) => {
      const ang = (i / 18) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const dist = tam * (1.1 + Math.random() * 1.1);
      const lado = Math.max(9, tam * (0.1 + Math.random() * 0.1));
      g.set(p, { width: lado, height: lado, xPercent: -50, yPercent: -50 });
      g.fromTo(p, { x: 0, y: 0, scale: 0.4, rotate: 0, opacity: 1 },
        { x: Math.cos(ang) * dist, y: Math.sin(ang) * dist, scale: 1, rotate: 180 + Math.random() * 180,
          duration: 0.9 + Math.random() * 0.3, ease: 'expo.out' });
      g.to(p, { opacity: 0, scale: 0, duration: 0.45, delay: 0.5 + Math.random() * 0.25, ease: 'power2.in' });
    });
    setTimeout(() => capa.remove(), 1600);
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

  const refrescar = () => window.ScrollTrigger.refresh();

  window.InmGsap = { cortina, titulo, titulos, etiquetas, escena, refrescar };
})();
