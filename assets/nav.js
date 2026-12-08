// Small-screen menu: the nav links fold behind a button.
(() => {
  const head = document.querySelector('header.nav');
  const btn = head && head.querySelector('.nav-toggle');
  if (!btn) return;
  const set = open => { head.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', () => set(!head.classList.contains('open')));
  head.querySelectorAll('nav a').forEach(a => a.addEventListener('click', () => set(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
  document.addEventListener('click', e => { if (!head.contains(e.target)) set(false); });
})();
