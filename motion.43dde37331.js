'use strict';

// Progressive enhancement: the published HTML is always complete and readable.
(() => {
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!('IntersectionObserver' in window) || !Element.prototype.animate) return;
  const seen = new WeakSet();
  const watching = new Set();
  const animations = new Set();
  let finishWriting = () => {};
  let resetTilt = () => {};
  const selectors = [
    '.hero-copy > .eyebrow', '.hero-description', '.hero-actions', '.hero-signature', '.hero-art',
    '.content-hero .container > *:not(h1)', '.section-heading > *', '.collection-heading',
    '.project-card', '.proof-heading > *', '.proof-result', '.finder-layout > *',
    '.service-row', '.process-grid > article', '.about-card', '.about-copy > *',
    '.faq-list > details', '.brief-card', '.contact-layout > div:first-child',
    '.content-opening', '.content-fit', '.scope-grid > article', '.content-two-columns > section',
    '.service-overview', '.project-title-row', '.project-stage', '.project-detail-grid > div',
    '.reading-content > h2', '.reading-content > p'
  ].join(',');

  function reveal(element) {
    watching.delete(element);
    observer.unobserve(element);
    if (!element.isConnected || preference.matches || element.contains(document.activeElement)) {
      element.dataset.motionState = 'visible';
      return;
    }
    const transform = getComputedStyle(element).transform;
    const baseline = transform === 'none' ? '' : transform;
    const media = element.matches('.project-card,.project-stage,.hero-art,.about-card');
    const animation = element.animate([
      {opacity:0, transform:`translate3d(0,${media ? 28 : 18}px,0) ${baseline}`.trim()},
      {opacity:1, transform:transform}
    ], {
      duration:media ? 760 : 600,
      delay:Number(element.dataset.motionDelay || 0),
      easing:'cubic-bezier(.2,.7,.2,1)',
      fill:'backwards'
    });
    element.dataset.motionState = 'entering';
    animations.add(animation);
    const complete = () => {
      element.dataset.motionState = 'visible';
      animations.delete(animation);
    };
    animation.finished.then(complete, complete);
  }

  const observer = new IntersectionObserver(entries => {
    entries.filter(entry => entry.isIntersecting).forEach(entry => reveal(entry.target));
  }, {threshold:0.08, rootMargin:'0px 0px -20px 0px'});

  function refresh(root = document) {
    watching.forEach(element => {
      if (!element.isConnected) { observer.unobserve(element); watching.delete(element); }
    });
    if (preference.matches) return;
    root.querySelectorAll(selectors).forEach((element, index) => {
      if (seen.has(element)) return;
      seen.add(element);
      // A bookmarked or restored scroll position should not replay earlier sections.
      if (element.getBoundingClientRect().bottom <= 0) return;
      element.dataset.motionState = 'waiting';
      element.dataset.motionDelay = String((index % 3) * 65);
      watching.add(element);
      observer.observe(element);
    });
  }

  function writeHeadline() {
    const heading = document.getElementById('hero-title');
    if (!heading || preference.matches) return;
    const source = document.createElement('span');
    source.className = 'typing-source';
    source.append(...heading.childNodes);
    const visual = source.cloneNode(true);
    visual.className = 'typing-visual';
    visual.setAttribute('aria-hidden', 'true');
    visual.querySelectorAll('.word-spark').forEach(spark => { spark.hidden = true; });
    const walker = document.createTreeWalker(visual, NodeFilter.SHOW_TEXT);
    const segments = typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter('ar', {granularity:'grapheme'}) : null;
    const records = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.parentElement.closest('.word-spark')) continue;
      const characters = segments ? [...segments.segment(node.data)].map(part => part.segment) : Array.from(node.data);
      if (characters.length) records.push({node, characters});
    }
    if (!records.length) { heading.append(...source.childNodes); return; }
    const total = records.reduce((sum, record) => sum + record.characters.length, 0);
    records.forEach(record => { record.node.data = ''; });
    const caret = document.createElement('span');
    caret.className = 'typing-caret';
    caret.setAttribute('aria-hidden', 'true');
    heading.append(source, visual);
    heading.classList.add('is-typing');
    heading.dataset.typingState = 'typing';
    let frame;
    let start;
    let previous = -1;
    let complete = false;
    finishWriting = () => {
      if (complete) return;
      complete = true;
      cancelAnimationFrame(frame);
      heading.replaceChildren(...source.childNodes);
      heading.classList.remove('is-typing');
      heading.dataset.typingState = 'complete';
    };
    const step = now => {
      if (complete) return;
      start ??= now;
      if (preference.matches || document.hidden) { finishWriting(); return; }
      const count = Math.min(total, Math.max(0, Math.floor((now - start - 140) / 72)));
      if (count !== previous) {
        previous = count;
        let remaining = count;
        let current = records[0].node;
        for (const record of records) {
          const length = Math.min(remaining, record.characters.length);
          record.node.data = record.characters.slice(0, length).join('');
          if (remaining > 0) current = record.node;
          remaining -= length;
        }
        current.parentNode.insertBefore(caret, current.nextSibling);
      }
      if (count === total) finishWriting();
      else frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  function bindReportTilt() {
    const area = document.querySelector('.hero-art');
    const report = area?.querySelector('.report-showcase');
    if (!area || !report) return;
    const finePointer = window.matchMedia('(hover:hover) and (pointer:fine)');
    let frame;
    resetTilt = () => {
      cancelAnimationFrame(frame);
      report.style.removeProperty('--report-rx');
      report.style.removeProperty('--report-ry');
    };
    area.addEventListener('pointermove', event => {
      if (preference.matches || !finePointer.matches) return;
      const bounds = area.getBoundingClientRect();
      const x = Math.max(-0.5, Math.min(0.5, (event.clientX - bounds.left) / bounds.width - 0.5));
      const y = Math.max(-0.5, Math.min(0.5, (event.clientY - bounds.top) / bounds.height - 0.5));
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        report.style.setProperty('--report-rx', `${(-y * 5).toFixed(2)}deg`);
        report.style.setProperty('--report-ry', `${(x * 7).toFixed(2)}deg`);
      });
    }, {passive:true});
    area.addEventListener('pointerleave', resetTilt);
    area.addEventListener('pointercancel', resetTilt);
  }

  document.addEventListener('focusin', event => {
    watching.forEach(element => { if (element.contains(event.target)) reveal(element); });
  });
  preference.addEventListener('change', () => {
    if (!preference.matches) { refresh(); return; }
    finishWriting();
    resetTilt();
    animations.forEach(animation => animation.cancel());
    watching.forEach(element => { element.dataset.motionState = 'visible'; });
    watching.clear();
    observer.disconnect();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) finishWriting(); });
  window.addEventListener('pagehide', () => { finishWriting(); resetTilt(); });
  window.MalekMotion = {refresh};
  refresh();
  // The headline is shown complete on load (value proposition first); see motion.css for the highlight.
  bindReportTilt();
})();
