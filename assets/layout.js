/* Partsmith Markets — keeps the top bar tidy at every screen width.
   Menu links that don't fit move into a "More ▾" menu instead of sliding under the buttons on
   the right. Re-measured whenever the window or the bar changes size. */
const bar = document.querySelector('.appbar');
const nav = document.querySelector('.menubar');
if (bar && nav) {
  const links = [...nav.querySelectorAll(':scope > a')];
  const more = document.createElement('button');
  more.type = 'button'; more.className = 'menubar-more'; more.setAttribute('aria-haspopup', 'true'); more.setAttribute('aria-expanded', 'false');
  more.innerHTML = 'More <span aria-hidden="true">▾</span>';
  const menu = document.createElement('div');
  menu.className = 'menubar-menu'; menu.hidden = true; menu.setAttribute('role', 'menu');
  document.body.appendChild(menu);

  const close = () => { menu.hidden = true; more.setAttribute('aria-expanded', 'false'); };
  const open = () => {
    const r = more.getBoundingClientRect();
    menu.hidden = false; more.setAttribute('aria-expanded', 'true');
    menu.style.top = Math.round(r.bottom + 6) + 'px';
    menu.style.left = Math.round(Math.min(r.left, innerWidth - menu.offsetWidth - 8)) + 'px';
    const first = menu.querySelector('a'); if (first) first.focus();
  };
  more.onclick = e => { e.stopPropagation(); menu.hidden ? open() : close(); };
  menu.addEventListener('click', e => { if (e.target.closest('a')) close(); });
  document.addEventListener('click', e => { if (!menu.hidden && !e.target.closest('.menubar-menu')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { close(); more.focus(); } });
  addEventListener('scroll', close, true);

  // Fits when the bar's items don't overflow it. (The menu is the only part allowed to shrink.)
  const overflowing = () => nav.scrollWidth > nav.clientWidth + 1 || bar.scrollWidth > bar.clientWidth + 1;
  function fit() {
    close();
    links.forEach(a => nav.appendChild(a));     // put everything back in its original order
    more.remove();
    if (!nav.offsetParent || !overflowing()) return;
    nav.appendChild(more);
    const hidden = [];
    for (let i = links.length - 1; i >= 0 && overflowing(); i--) { hidden.unshift(links[i]); links[i].remove(); }
    if (!hidden.length) { more.remove(); return; }
    menu.replaceChildren(...hidden);
    hidden.forEach(a => a.setAttribute('role', 'menuitem'));
  }
  let t;
  const schedule = () => { clearTimeout(t); t = setTimeout(fit, 60); };
  new ResizeObserver(schedule).observe(bar);
  // buttons on the right change width (Log in → your name, Live quotes on/off), so re-fit then too
  new MutationObserver(schedule).observe(bar.querySelector('.appbar-right') || bar, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
  fit();
}
