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

  /* --- page « Où jouer » --- */
  const box = document.getElementById('bigmap'); if (!box) return;
  const listEl = document.getElementById('golf-list'), detail = document.getElementById('detail'), q = document.getElementById('q'), count = document.getElementById('count');
  const state = { q: '', f: new Set(), me: null, sel: null };
  const map = buildMap(box, { onPick: select });
  const cup = new Set(D.cupGolfs);

  function visible() {
    let L = D.golfs.filter((g) => {
      if (state.q) { const n = norm(state.q); if (!(norm(g.name).includes(n) || norm(g.city).includes(n) || g.zip.startsWith(n) || norm(g.street).includes(n))) return false; }
      if (state.f.has('9') && !g.offers.includes(9)) return false;
      if (state.f.has('18') && !g.offers.includes(18)) return false;
      if (state.f.has('cup') && !cup.has(g.slug)) return false;
      if (state.f.has('open') && !/tous les jours/i.test(g.hours)) return false;
      return true;
    });
    if (state.me) { L = L.map((g) => Object.assign({}, g, { km: g.lat ? hav(state.me[0], state.me[1], g.lat, g.lng) : 1e9 })).sort((a, b) => a.km - b.km); }
    return L;
  }
  function renderList() {
    const L = visible(); map.filter(new Set(L.map((g) => g.slug)));
    count.textContent = L.length + ' parcours' + (state.me ? ', du plus proche au plus loin' : '');
    listEl.innerHTML = L.length ? L.map((g) => `<li class="${g.slug === state.sel ? 'on' : ''}"><button type="button" data-s="${esc(g.slug)}"><b>${esc(g.name)}</b><small>${esc(g.zip)} ${esc(g.city)} · ${g.offers.length ? g.offers.join(' et ') + ' trous' : 'trous à confirmer'}</small>${g.km != null && g.km < 1e8 ? `<span class="dist num">${Math.round(g.km)} km</span>` : ''}</button></li>`).join('') : '<li style="padding:1rem">Aucun parcours ne correspond. Essayez une autre ville ou retirez un filtre.</li>';
  }
  function money(f) { return f.replace(/(\d)\s?€/g, '$1 €'); }
  function select(slug, scroll) {
    const g = D.golfs.find((x) => x.slug === slug); if (!g) return; state.sel = slug; history.replaceState(null, '', '#' + slug);
    map.focus(slug); renderList();
    const li = listEl.querySelector('li.on'); if (li) listEl.scrollTop += li.getBoundingClientRect().top - listEl.getBoundingClientRect().top - 8;
    const dir = g.lat ? `https://www.google.com/maps/dir/?api=1&destination=${g.lat},${g.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(g.name + ' ' + g.city)}`;
    detail.innerHTML = `<h2>${esc(g.name)}</h2><p class="addr">${esc(g.street)}${g.street ? ', ' : ''}${esc(g.zip)} ${esc(g.city)}</p>
      <div class="chips">${cup.has(g.slug) ? '<span class="chip red">Accueille la FootGolf Cup</span>' : ''}${g.approx ? '<span class="chip dim">Position approximative</span>' : ''}</div>
      ${g.holes.length ? `<div class="holes">${g.holes.map((h) => `<div class="hole"><b>${h.n} trous</b><span>Par ${h.par} · ${h.m} m<br>environ ${esc(h.dur.replace('h', ' h '))}</span></div>`).join('')}</div>` : ''}
      ${g.desc ? `<p>${esc(g.desc)}</p>` : ''}
      <div class="cols"><div><h4>Créneaux FootGolf</h4><p>${g.hours ? esc(g.hours) : 'À confirmer auprès du golf.'}<br><span class="small">Réservation obligatoire, sous réserve de disponibilité.</span></p></div>
      <div><h4>Tarifs</h4><ul><li>Adhésion AFFG obligatoire : 10 € pour la saison</li>${g.fees.filter((f) => !/adh[ée]sion/i.test(f)).map((f) => `<li>${esc(money(f))}</li>`).join('')}</ul></div></div>
      ${g.records.length ? `<h4>Records du parcours</h4><ul>${g.records.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
      <div class="row" style="margin-top:1.6rem"><a class="btn red" href="${dir}" target="_blank" rel="noopener"><span>Itinéraire</span></a>${g.id ? `<a class="btn" href="https://www.footgolf-france.fr/fr_FR/${g.id}/golf/score-download" target="_blank" rel="noopener"><span>Carte de score</span></a>` : ''}<a class="btn line" href="mailto:contact@affg.fr?subject=${encodeURIComponent('Réservation FootGolf - ' + g.name)}"><span>Écrire à l'AFFG</span></a></div>`;
    detail.classList.add('on'); if (scroll !== false) detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  listEl.addEventListener('click', (e) => { const b = e.target.closest('button[data-s]'); if (b) select(b.dataset.s); });
  q.addEventListener('input', () => { state.q = q.value.trim(); renderList(); });
  document.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.f; const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); on ? state.f.add(k) : state.f.delete(k); renderList(); }));
  document.getElementById('near').addEventListener('click', (e) => {
    const b = e.currentTarget; if (!navigator.geolocation) { b.querySelector('span').textContent = 'Position indisponible'; return; }
    b.querySelector('span').textContent = 'Recherche…';
    navigator.geolocation.getCurrentPosition((p) => { state.me = [p.coords.latitude, p.coords.longitude]; map.you(...state.me); b.querySelector('span').textContent = 'Position trouvée'; renderList(); const first = visible()[0]; if (first) select(first.slug, false); },
      () => { b.querySelector('span').textContent = 'Position refusée : tapez votre ville'; }, { timeout: 8000 });
  });
  document.getElementById('reset-map').addEventListener('click', () => { map.reset(); state.sel = null; detail.classList.remove('on'); history.replaceState(null, '', location.pathname); renderList(); });
  const qp = new URLSearchParams(location.search).get('q'); if (qp) { q.value = qp; state.q = qp.trim(); }
  renderList();
  if (location.hash.length > 1) select(decodeURIComponent(location.hash.slice(1)), false);
})();
