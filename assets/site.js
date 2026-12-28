// Phone menu
const menu = document.querySelector('.menu');
const nav = document.querySelector('.nav');
const setMenu = (open) => {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
};
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); }
});

// Portfolio: mark the case being read in the side index
const index = document.querySelector('.index');
if (index) {
  const links = [...index.querySelectorAll('a')];
  const parts = links.map((a) => document.querySelector(a.hash));
  const mark = () => {
    let current = 0;
    parts.forEach((el, i) => { if (el.getBoundingClientRect().top < 180) current = i; });
    links.forEach((a, i) => a.classList.toggle('on', i === current));
  };
  addEventListener('scroll', mark, { passive: true });
  mark();
}
