// Tiny UI layer. Three.js is only fetched when a 3D stage scrolls into view or is tapped.
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const webgl = (() => {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
})();
if (!webgl || reduce) root.classList.add('no3d');

for (const ba of document.querySelectorAll('.ba')) {
  const range = ba.querySelector('[data-act=split]');
  const set = () => ba.style.setProperty('--split', `${range.value}%`);
  range.addEventListener('input', set);
  set();
}

for (const btn of document.querySelectorAll('.hotspot')) {
  btn.addEventListener('click', () => {
    for (const b of document.querySelectorAll('.hotspot')) b.setAttribute('aria-expanded', String(b === btn));
    for (const t of document.querySelectorAll('[data-tip]')) t.hidden = t.dataset.tip !== btn.dataset.spot;
  });
}

const cfgEl = document.getElementById('cfg');
if (cfgEl && webgl && !reduce) {
  const cfg = JSON.parse(cfgEl.textContent);
  let mod;
  const start = async (stage) => {
    if (stage.dataset.on) return;
    stage.dataset.on = '1';
    mod ||= import('./scene.js');
    const { mount } = await mod;
    mount(stage, cfg);
  };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { io.unobserve(e.target); start(e.target); }
  }, { rootMargin: '100px' });
  const stages = document.querySelectorAll('[data-3d]');
  // 3D waits for the visitor's first interaction, so it never competes with first paint or load.
  const events = ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'scroll', 'keydown'];
  const arm = () => { events.forEach((e) => removeEventListener(e, arm)); stages.forEach((s) => io.observe(s)); };
  events.forEach((e) => addEventListener(e, arm, { passive: true }));
  stages.forEach((s) => s.addEventListener('pointerdown', () => start(s), { once: true }));
}
