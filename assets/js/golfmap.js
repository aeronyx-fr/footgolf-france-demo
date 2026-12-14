/* Carte de France des parcours + moteur de recherche */
(function () {
  const D = window.FG_DATA; if (!D) return;
  const NS = 'http://www.w3.org/2000/svg';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const F = D.france;
  const proj = (lat, lng) => [(lng - F.lng0) * F.cos * F.s, (F.lat0 - lat) * F.s];
  const colorOf = (g) => (g.offers.length === 2 ? '#E3262F' : g.offers[0] === 18 ? '#8FA6FF' : g.offers[0] === 9 ? '#3DBE6E' : '#A9B3CC');
  const hav = (a, b, c, d) => { const R = 6371, t = (x) => x * Math.PI / 180; const dl = t(c - a), dn = t(d - b); const h = Math.sin(dl / 2) ** 2 + Math.cos(t(a)) * Math.cos(t(c)) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };

  function el(n, a, p) { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }

  function buildMap(box, opts) {
    opts = opts || {};
    const svg = el('svg', { viewBox: `0 0 ${F.w} ${F.h}`, role: 'img', 'aria-label': 'Carte des parcours de FootGolf en France' });
    el('path', { d: F.path, class: 'land' }, svg);
    const pins = {};
    let n = 0;
    D.golfs.slice().sort((p, q) => p.y - q.y).forEach((g) => {
      if (g.x == null) return;
      const a = el('g', { class: 'pin', tabindex: '0', role: 'button', 'aria-label': g.name + ', ' + g.city, style: `--t:translate(${g.x}px,${g.y}px);transform:var(--t);--i:${n++}` }, svg);
      el('circle', { class: 'ring', r: 24 }, a);
      el('circle', { class: 'dot', r: 12, fill: colorOf(g) }, a);
      const go = () => opts.onPick && opts.onPick(g.slug);
      a.addEventListener('click', go);
      a.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      a.addEventListener('mouseenter', () => tip(g, a));
      a.addEventListener('mouseleave', () => tipEl.classList.remove('on'));
      a.addEventListener('focus', () => tip(g, a));
      a.addEventListener('blur', () => tipEl.classList.remove('on'));
      pins[g.slug] = a;
    });
    const tipEl = document.createElement('div'); tipEl.className = 'map-tip';
    box.appendChild(svg); box.appendChild(tipEl);
    function tip(g, node) { const b = box.getBoundingClientRect(), r = node.getBoundingClientRect(); tipEl.textContent = g.name; tipEl.style.left = (r.left + r.width / 2 - b.left) + 'px'; tipEl.style.top = (r.top - b.top) + 'px'; tipEl.classList.add('on'); }
    let vb = [0, 0, F.w, F.h], raf;
    function view(t) { const s = vb.slice(), t0 = performance.now(), full = t[2] >= F.w; cancelAnimationFrame(raf); tipEl.classList.remove('on'); if (!full) svg.classList.add('zoomed'); const run = (n) => { const k = Math.min(1, (n - t0) / 420), e = 1 - (1 - k) ** 3; vb = s.map((v, i) => v + (t[i] - v) * e); svg.setAttribute('viewBox', vb.join(' ')); svg.style.setProperty('--k', vb[2] / F.w); if (k < 1) raf = requestAnimationFrame(run); else if (full) svg.classList.remove('zoomed'); }; raf = requestAnimationFrame(run); }
    let you;
    return {
      focus(slug) { Object.values(pins).forEach((p) => p.classList.remove('on')); const g = D.golfs.find((x) => x.slug === slug); if (!g || g.x == null) return; const p = pins[slug]; p.classList.add('on'); p.parentNode.appendChild(p); const w = F.w * .5, h = F.h * .5; view([Math.max(0, Math.min(F.w - w, g.x - w / 2)), Math.max(0, Math.min(F.h - h, g.y - h / 2)), w, h]); },
      reset() { Object.values(pins).forEach((p) => p.classList.remove('on')); view([0, 0, F.w, F.h]); },
      filter(set) { Object.entries(pins).forEach(([s, p]) => { p.style.display = set.has(s) ? '' : 'none'; }); },
      you(lat, lng) { const [x, y] = proj(lat, lng); if (you) you.remove(); you = el('circle', { class: 'you', cx: x, cy: y, r: 11 }, svg); },
    };
  }

  /* --- mini-carte de l'accueil --- */
  const mini = document.getElementById('minimap');
  if (mini) {
    buildMap(mini, { onPick: (s) => { location.href = 'ou-jouer.html#' + s; } });
    if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const o = new IntersectionObserver((es) => { if (es[0].isIntersecting) { mini.classList.add('go'); o.disconnect(); } }, { threshold: .3 }); o.observe(mini); } else mini.classList.remove('pins-in');
  }

})();
