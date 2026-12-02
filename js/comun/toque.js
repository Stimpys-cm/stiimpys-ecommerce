// ─────────────────────────────────────────────────────────────
//  js/comun/toque.js · v67 — que todo responda al presionarlo
//
//  Antes, varios botones no hacían nada visible al darles clic y se
//  sentían "crudos". Esto, en toda la tienda pública:
//   · Lo que se presiona se encoge un poco y al soltar regresa con un
//     rebote chico. Se anima la propiedad "scale" (no "transform"), así
//     que no pisa el movimiento propio de cada botón.
//   · En los botones de pastilla sale una onda desde donde tocaste.
//   · Al agregar al carrito, el contador del encabezado da un "pop".
//  Con "reducir movimiento" no hace nada.
// ─────────────────────────────────────────────────────────────
(function () {
  'use strict';
  if (!document.documentElement.classList.contains('tinta')) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!Element.prototype.animate) return;

  const PRESIONABLE = [
    'button', 'a.h-btn', '.h-nav-cta', '.cuenta-entrar', '.cuenta-chip', '.drop-link',
    '.fpill', '.fcheck', '.card-quick', '.h-cat', '.pd-sim-card', '[role="button"]', 'summary',
  ].join(',');
  const TARJETA = '.card, .h-card';
  const CON_ONDA = '.card-add, .card-wa, .card-quick-sb, .h-btn, .h-nav-cta, .cuenta-entrar, .fpill, .nav-btn';
  const SUELTA = 'cubic-bezier(.34, 1.56, .64, 1)';   // pasa un poquito y regresa

  let actual = null;

  function apretar(el, cuanto) {
    el.getAnimations?.().forEach(a => { if (a.id === 'toque') a.cancel(); });
    const a = el.animate([{ scale: 1 }, { scale: cuanto }], { duration: 140, easing: 'ease-out', fill: 'forwards' });
    a.id = 'toque';
    return a;
  }
  function soltar(el, cuanto) {
    el.getAnimations?.().forEach(a => { if (a.id === 'toque') a.cancel(); });
    const a = el.animate([{ scale: cuanto }, { scale: 1 }], { duration: 420, easing: SUELTA });
    a.id = 'toque';
  }

  function onda(el, e) {
    const r = el.getBoundingClientRect();
    if (!r.width || r.width > 520) return;
    const cs = getComputedStyle(el);
    // Solo donde la onda queda adentro sin mover nada (acabados.css les pone
    // overflow: hidden); así no se recorta, por ejemplo, el contador del carrito.
    if (cs.position === 'static' || cs.overflow === 'visible') return;
    const d = Math.hypot(r.width, r.height) * 2;
    const o = document.createElement('span');
    o.className = 'aca-onda';
    o.setAttribute('aria-hidden', 'true');
    o.style.width = o.style.height = d + 'px';
    o.style.left = (e.clientX - r.left) + 'px';
    o.style.top = (e.clientY - r.top) + 'px';
    el.appendChild(o);
    o.addEventListener('animationend', () => o.remove(), { once: true });
    setTimeout(() => o.remove(), 900);
  }

  document.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    const el = e.target.closest?.(PRESIONABLE) || e.target.closest?.(TARJETA);
    if (!el || el.disabled || el.closest('[data-sin-toque]')) return;
    const cuanto = el.matches(TARJETA) ? 0.985 : 0.94;
    actual = { el, cuanto };
    apretar(el, cuanto);
    if (el.matches(CON_ONDA)) onda(el, e);
  }, { passive: true });

  const fin = () => {
    if (!actual) return;
    soltar(actual.el, actual.cuanto);
    actual = null;
  };
  addEventListener('pointerup', fin, { passive: true });
  addEventListener('pointercancel', fin, { passive: true });
  addEventListener('dragstart', fin, { passive: true });
  addEventListener('blur', fin);

  // "Pop" del contador del carrito cuando cambia el número
  function vigilarContador() {
    const c = document.getElementById('wishlistCount');
    if (!c) return;
    let antes = c.textContent;
    new MutationObserver(() => {
      if (c.textContent === antes) return;
      antes = c.textContent;
      c.classList.remove('aca-pop');
      void c.offsetWidth;
      c.classList.add('aca-pop');
      const btn = c.closest('button');
      if (btn) btn.animate([{ rotate: '0deg' }, { rotate: '-12deg' }, { rotate: '9deg' }, { rotate: '0deg' }], { duration: 520, easing: 'ease-out' });
    }).observe(c, { childList: true, characterData: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vigilarContador);
  else vigilarContador();
})();
