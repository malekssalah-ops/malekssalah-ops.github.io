'use strict';
// Platform/sector filter on /case-studies. Without JavaScript every case stays visible.
(() => {
  const bar = document.querySelector('[data-cs-filters]');
  if (!bar) return;
  const cards = [...document.querySelectorAll('[data-cs-tags]')];
  const count = document.querySelector('[data-cs-count]');
  const total = cards.length;
  bar.hidden = false;
  bar.addEventListener('click', event => {
    const button = event.target.closest('button[data-cs-filter]');
    if (!button) return;
    const value = button.dataset.csFilter;
    bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    let shown = 0;
    cards.forEach(card => {
      const match = value === 'all' || card.dataset.csTags.split('|').includes(value);
      card.hidden = !match;
      if (match) shown += 1;
    });
    if (count) count.textContent = shown === total ? `${total} ${count.dataset.csUnit || 'دراسة منشورة'}` : `يعرض ${shown} من ${total}`;
  });
})();
