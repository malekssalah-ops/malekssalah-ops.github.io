'use strict';

// Home page depth effects. Without JavaScript or a graphics chip, the original report card stays in the hero.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  const page = document.documentElement;

  // The hero reads its three results from the proof cards below, so every number lives in one place.
  function stage() {
    const art = document.querySelector('.hero-art');
    const cards = [...document.querySelectorAll('.proof-result')].slice(0, 3);
    if (!art || !page.classList.contains('has-3d')) return;
    if (cards.length < 3) { page.classList.remove('has-3d'); return; }
    const results = cards.map(card => ({
      name: card.querySelector('.proof-platform').textContent.replace(/ Ads$/, ''),
      value: card.querySelector('strong').textContent.trim(),
      label: card.querySelector(':scope > span:not(.proof-platform):not(.proof-link)').textContent,
      detail: card.querySelector('small').textContent,
      href: card.getAttribute('href')
    }));
    const make = (tag, text, attributes = {}) => {
      const element = document.createElement(tag);
      if (text) element.textContent = text;
      for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
      return element;
    };
    const wrap = make('div', '', {class: 'stage3d'});
    const tags = make('div', '', {class: 'stage3d-tags', role: 'group', 'aria-label': 'اختر منصة لعرض نتيجتها'});
    const link = make('a', '', {class: 'stage3d-card'});
    const text = make('span', '', {'aria-live': 'polite'});
    link.append(text, make('span', 'اقرأ التقرير الأصلي ↖'));
    function pick(index) {
      const result = results[index];
      wrap.dataset.on = index;
      [...tags.children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
      const title = make('strong', `${result.name}: ${result.label} `);
      title.append(make('bdi', result.value, {dir: 'ltr'}));
      text.replaceChildren(title, make('small', result.detail));
      link.href = result.href;
      wrap.dispatchEvent(new Event('pick'));
    }
    results.forEach((result, i) => {
      const button = make('button', '', {type: 'button', 'data-value': parseFloat(result.value)});
      button.append(make('span', result.name), make('b', result.value, {dir: 'ltr'}));
      button.addEventListener('click', () => pick(i));
      tags.append(button);
    });
    wrap.append(make('canvas', '', {'aria-hidden': 'true'}), tags, link);
    art.append(wrap);
    pick(0);

    const giveUp = () => page.classList.remove('has-3d');
    const start = () => {
      // A machine that would draw this on the processor keeps the light report card instead.
      const probe = document.createElement('canvas').getContext('webgl2', {failIfMajorPerformanceCaveat: true});
      if (!probe) { giveUp(); return; }
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      const script = document.createElement('script');
      script.src = art.dataset.scene;
      script.onerror = giveUp;
      document.body.append(script);
    };
    const watch = () => new IntersectionObserver((entries, observer) => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      start();
    }, {threshold: 0.15}).observe(art);
    if (document.readyState === 'complete') watch();
    else addEventListener('load', watch, {once: true});
  }

  function lean(element) {
    element.addEventListener('pointermove', event => {
      if (!fine.matches || calm.matches) return;
      const box = element.getBoundingClientRect();
      element.style.setProperty('--ry', `${(((event.clientX - box.left) / box.width - 0.5) * 12).toFixed(2)}deg`);
      element.style.setProperty('--rx', `${((0.5 - (event.clientY - box.top) / box.height) * 10).toFixed(2)}deg`);
    }, {passive: true});
    element.addEventListener('pointerleave', () => {
      element.style.removeProperty('--rx');
      element.style.removeProperty('--ry');
    });
  }

  function stairs() {
    const grid = document.querySelector('.process-grid');
    if (!grid) return;
    const steps = [...grid.children];
    steps.forEach((step, i) => step.style.setProperty('--i', i));
    let frame = 0;
    const update = () => {
      frame = 0;
      const top = grid.getBoundingClientRect().top;
      steps.forEach((step, i) => {
        const k = calm.matches ? 1 : Math.max(0, Math.min(1, (innerHeight * 0.95 - top) / (innerHeight * 0.34) - i * 0.14));
        step.style.setProperty('--k', k.toFixed(3));
      });
    };
    const ask = () => { frame ||= requestAnimationFrame(update); };
    new IntersectionObserver(entries => {
      const change = entries[0].isIntersecting ? addEventListener : removeEventListener;
      change('scroll', ask, {passive: true});
      ask();
    }, {rootMargin: '120px'}).observe(grid);
  }

  if (!('IntersectionObserver' in window)) { page.classList.remove('has-3d'); return; }
  stage();
  document.querySelectorAll('.proof-result,.about-card,.who-grid>article').forEach(lean);
  document.querySelectorAll('.service-icon').forEach(icon => {
    const faces = [0, 1].map(() => { const face = document.createElement('i'); face.textContent = icon.textContent; return face; });
    icon.replaceChildren(...faces);
    icon.classList.add('is-cube');
  });
  stairs();
})();
