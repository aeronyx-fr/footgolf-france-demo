/* Page « Où jouer » : vraie carte (MapLibre + OpenFreeMap), regroupements, vol vers le golf choisi, liste et fiche */
(function () {
  const D = window.FG_DATA; const box = document.getElementById('gmap'); if (!D || !box) return;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const hav = (a, b, c, d) => { const t = (x) => x * Math.PI / 180, dl = t(c - a), dn = t(d - b); const h = Math.sin(dl / 2) ** 2 + Math.cos(t(a)) * Math.cos(t(c)) * Math.sin(dn / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  const kind = (g) => (g.offers.length === 2 ? 'both' : g.offers[0] === 18 ? '18' : g.offers[0] === 9 ? '9' : 'na');
  const COLORS = { 9: '#2FA866', 18: '#2347D9', both: '#E3262F', na: '#8A94AE' };
  const holesTxt = (g) => (g.offers.length ? g.offers.join(' et ') + ' trous' : 'trous à confirmer');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FRANCE = [[-5.2, 41.3], [9.6, 51.15]];

  const listEl = $('#golf-list'), detail = $('#detail'), q = $('#q'), count = $('#count'), peek = $('#peek');
  const cup = new Set(D.cupGolfs);
  const state = { q: '', f: new Set(), me: null, sel: null };
  const golfs = D.golfs.filter((g) => g.lat != null);

  /* ---------- la carte ---------- */
  let map = null, ready = false, selMarker = null, meMarker = null, hoverPop = null;
  const fc = (L) => ({ type: 'FeatureCollection', features: L.filter((g) => g.lat != null).map((g) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [g.lng, g.lat] }, properties: { slug: g.slug, name: g.name, k: kind(g) } })) });
  try {
    if (!window.maplibregl) throw new Error('maplibre absent');
    map = new maplibregl.Map({ container: box, style: 'https://tiles.openfreemap.org/styles/positron', bounds: FRANCE, fitBoundsOptions: { padding: 30 }, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, cooperativeGestures: matchMedia('(pointer: coarse)').matches, fadeDuration: 0 });
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  } catch (e) { box.classList.add('nomap'); box.innerHTML = '<p>La carte ne peut pas s\'afficher sur cet appareil. La liste à gauche contient tous les parcours.</p>'; map = null; }

  if (map) map.on('load', () => {
    /* charte : eau bleutée, terres claires */
    const recolor = { background: ['background-color', '#F4F6FA'], water: ['fill-color', '#C9D5EE'], park: ['fill-color', '#E3EDE2'], landcover_wood: ['fill-color', '#E6EEE4'] };
    Object.entries(recolor).forEach(([id, [p, v]]) => { if (map.getLayer(id)) map.setPaintProperty(id, p, v); });
    /* noms de lieux en français */
    map.getStyle().layers.forEach((l) => { if (l.type === 'symbol' && /^(label_|water_name)/.test(l.id)) map.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:fr'], ['get', 'name']]); });
    map.addSource('golfs', { type: 'geojson', data: fc(visible()), cluster: true, clusterRadius: 34, clusterMaxZoom: 8 });
    map.addLayer({ id: 'cl-halo', type: 'circle', source: 'golfs', filter: ['has', 'point_count'], paint: { 'circle-color': '#081431', 'circle-opacity': .14, 'circle-radius': ['step', ['get', 'point_count'], 26, 4, 32, 8, 38] } });
    map.addLayer({ id: 'cl', type: 'circle', source: 'golfs', filter: ['has', 'point_count'], paint: { 'circle-color': '#081431', 'circle-radius': ['step', ['get', 'point_count'], 17, 4, 21, 8, 25], 'circle-stroke-color': '#E2B656', 'circle-stroke-width': 2.5 } });
    map.addLayer({ id: 'cl-n', type: 'symbol', source: 'golfs', filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 14, 'text-allow-overlap': true }, paint: { 'text-color': '#fff' } });
    map.addLayer({ id: 'pt', type: 'circle', source: 'golfs', filter: ['!', ['has', 'point_count']], paint: { 'circle-color': ['match', ['get', 'k'], '9', COLORS[9], '18', COLORS[18], 'both', COLORS.both, COLORS.na], 'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 7, 12, 11], 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } });
    map.addLayer({ id: 'pt-name', type: 'symbol', source: 'golfs', minzoom: 7.5, filter: ['!', ['has', 'point_count']], layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 12.5, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-max-width': 11 }, paint: { 'text-color': '#081431', 'text-halo-color': '#fff', 'text-halo-width': 2 } });

    map.on('click', 'cl', async (e) => {
      const f = e.features[0]; const z = await map.getSource('golfs').getClusterExpansionZoom(f.properties.cluster_id);
      map.easeTo({ center: f.geometry.coordinates, zoom: z + .3, duration: calm ? 0 : 700 });
    });
    map.on('click', 'pt', (e) => select(e.features[0].properties.slug));
    hoverPop = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 14, className: 'gtip' });
    ['cl', 'pt'].forEach((l) => { map.on('mouseenter', l, () => { map.getCanvas().style.cursor = 'pointer'; }); map.on('mouseleave', l, () => { map.getCanvas().style.cursor = ''; hoverPop.remove(); }); });
    map.on('mousemove', 'pt', (e) => { const f = e.features[0]; if (f.properties.slug === state.sel) { hoverPop.remove(); return; } hoverPop.setLngLat(f.geometry.coordinates).setText(f.properties.name).addTo(map); });
    ready = true; box.classList.add('ready');
    if (state.sel) fly(golfs.find((g) => g.slug === state.sel), true);
    if (state.me) placeMe();
  });

  function fly(g, instant) {
    if (!map || !g || g.lat == null) return;
    const o = { center: [g.lng, g.lat], zoom: Math.max(map.getZoom(), 10.5), padding: { bottom: peek.offsetHeight + 20, top: 40 } };
    instant || calm ? map.jumpTo(o) : map.flyTo(Object.assign(o, { speed: 1.4, curve: 1.6, essential: true }));
    if (selMarker) selMarker.remove();
    const el = document.createElement('div'); el.className = 'gsel'; el.style.setProperty('--c', COLORS[kind(g)]); el.innerHTML = '<i></i><b></b>';
    selMarker = new maplibregl.Marker({ element: el }).setLngLat([g.lng, g.lat]).addTo(map);
    if (hoverPop) hoverPop.remove();
  }
  function placeMe() {
    if (!map || !ready || !state.me) return;
    if (meMarker) meMarker.remove();
    const el = document.createElement('div'); el.className = 'gme'; el.title = 'Vous êtes ici';
    meMarker = new maplibregl.Marker({ element: el }).setLngLat([state.me[1], state.me[0]]).addTo(map);
    const near = visible().slice(0, 3).filter((g) => g.lat != null);
    const b = new maplibregl.LngLatBounds([state.me[1], state.me[0]], [state.me[1], state.me[0]]); near.forEach((g) => b.extend([g.lng, g.lat]));
    map.fitBounds(b, { padding: 70, maxZoom: 10, duration: calm ? 0 : 1400 });
  }

  /* ---------- liste, filtres, fiche ---------- */
  function visible() {
    let L = D.golfs.filter((g) => {
      if (state.q) { const n = norm(state.q); if (!(norm(g.name).includes(n) || norm(g.city).includes(n) || g.zip.startsWith(n) || norm(g.street).includes(n))) return false; }
      if (state.f.has('9') && !g.offers.includes(9)) return false;
      if (state.f.has('18') && !g.offers.includes(18)) return false;
      if (state.f.has('cup') && !cup.has(g.slug)) return false;
      if (state.f.has('open') && !/tous les jours/i.test(g.hours)) return false;
      return true;
    });
    if (state.me) L = L.map((g) => Object.assign({}, g, { km: g.lat != null ? hav(state.me[0], state.me[1], g.lat, g.lng) : 1e9 })).sort((a, b) => a.km - b.km);
    else L = L.slice().sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    return L;
  }
  function renderList(fit) {
    const L = visible();
    if (map && ready) {
      map.getSource('golfs').setData(fc(L));
      if (fit && L.length && !state.sel) { const b = new maplibregl.LngLatBounds(); L.forEach((g) => g.lat != null && b.extend([g.lng, g.lat])); map.fitBounds(b, { padding: 60, maxZoom: 10, duration: calm ? 0 : 900 }); }
    }
    count.textContent = L.length + ' parcours' + (state.me ? ', du plus proche au plus loin' : '');
    listEl.innerHTML = L.length ? L.map((g) => `<li class="${g.slug === state.sel ? 'on' : ''}"><button type="button" data-s="${esc(g.slug)}"><i class="k" style="background:${COLORS[kind(g)]}"></i><b>${esc(g.name)}</b><small>${esc(g.zip)} ${esc(g.city)}, ${holesTxt(g)}</small>${g.km != null && g.km < 1e8 ? `<span class="dist num">${Math.round(g.km)} km</span>` : ''}</button></li>`).join('') : '<li class="empty">Aucun parcours ne correspond. Essayez une autre ville ou retirez un filtre.</li>';
  }
  const money = (f) => f.replace(/(\d)\s?€/g, '$1 €');
  const dirUrl = (g) => (g.lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${g.lat},${g.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(g.name + ' ' + g.city)}`);
  function select(slug, opts) {
    opts = opts || {};
    const g = D.golfs.find((x) => x.slug === slug); if (!g) return;
    state.sel = slug; history.replaceState(null, '', location.pathname + location.search + '#' + slug);
    renderList();
    const li = listEl.querySelector('li.on'); if (li) listEl.scrollTop += li.getBoundingClientRect().top - listEl.getBoundingClientRect().top - 8;
    /* encart sur la carte */
    peek.innerHTML = `<button class="x" type="button" aria-label="Fermer">×</button><span class="pk" style="--c:${COLORS[kind(g)]}">${holesTxt(g)}${cup.has(g.slug) ? ' · FootGolf Cup' : ''}</span><h3>${esc(g.name)}</h3><p>${esc(g.zip)} ${esc(g.city)}</p><div class="row"><a class="btn red sm" href="${dirUrl(g)}" target="_blank" rel="noopener"><span>Itinéraire</span></a><button class="btn line sm" type="button" data-go><span>Tarifs et créneaux</span></button></div>`;
    peek.classList.remove('on'); void peek.offsetWidth; peek.classList.add('on');
    peek.querySelector('.x').addEventListener('click', clearSel);
    peek.querySelector('[data-go]').addEventListener('click', () => detail.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }));
    if (ready) fly(g, opts.instant);
    /* fiche complète */
    detail.innerHTML = `<div class="dh"><div><p class="kicker">Fiche parcours</p><h2>${esc(g.name)}</h2><p class="addr">${esc(g.street)}${g.street ? ', ' : ''}${esc(g.zip)} ${esc(g.city)}</p>
      <div class="chips">${cup.has(g.slug) ? '<span class="chip red">Accueille la FootGolf Cup</span>' : ''}${g.approx ? '<span class="chip dim">Position approximative</span>' : ''}</div></div></div>
      ${g.holes.length ? `<div class="holes">${g.holes.map((h) => `<div class="hole"><b>${h.n} trous</b><span>Par ${h.par}, ${h.m} m<br>environ ${esc(h.dur.replace('h', ' h '))}</span></div>`).join('')}</div>` : ''}
      ${g.desc ? `<p>${esc(g.desc)}</p>` : ''}
      <div class="cols"><div><h4>Créneaux FootGolf</h4><p>${g.hours ? esc(g.hours) : 'À confirmer auprès du golf.'}<br><span class="small">Réservation obligatoire, sous réserve de disponibilité.</span></p></div>
      <div><h4>Tarifs</h4><ul><li>Adhésion AFFG obligatoire : 10 € pour la saison</li>${g.fees.filter((f) => !/adh[ée]sion/i.test(f)).map((f) => `<li>${esc(money(f))}</li>`).join('')}</ul></div></div>
      ${g.records.length ? `<h4>Records du parcours</h4><ul>${g.records.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
      <div class="row" style="margin-top:1.6rem"><a class="btn red" href="${dirUrl(g)}" target="_blank" rel="noopener"><span>Itinéraire</span></a>${g.id ? `<a class="btn" href="https://www.footgolf-france.fr/fr_FR/${g.id}/golf/score-download" target="_blank" rel="noopener"><span>Carte de score</span></a>` : ''}<a class="btn line" href="mailto:contact@affg.fr?subject=${encodeURIComponent('Réservation FootGolf - ' + g.name)}"><span>Écrire à l'AFFG</span></a></div>`;
    detail.classList.add('on');
    if (opts.scroll && innerWidth <= 1080) box.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
  }
  function clearSel() {
    state.sel = null; peek.classList.remove('on'); detail.classList.remove('on'); if (selMarker) { selMarker.remove(); selMarker = null; }
    history.replaceState(null, '', location.pathname + location.search); renderList();
  }

  listEl.addEventListener('click', (e) => { const b = e.target.closest('button[data-s]'); if (b) select(b.dataset.s, { scroll: true }); });
  let tq; q.addEventListener('input', () => { clearTimeout(tq); tq = setTimeout(() => { state.q = q.value.trim(); renderList(true); }, 160); });
  document.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.f; const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); on ? state.f.add(k) : state.f.delete(k); renderList(true); }));
  $('#near').addEventListener('click', (e) => {
    const s = e.currentTarget.querySelector('span'); if (!navigator.geolocation) { s.textContent = 'Position indisponible'; return; }
    s.textContent = 'Recherche…';
    navigator.geolocation.getCurrentPosition((p) => { state.me = [p.coords.latitude, p.coords.longitude]; s.textContent = 'Autour de moi'; renderList(); placeMe(); },
      () => { s.textContent = 'Position refusée : tapez votre ville'; }, { timeout: 8000 });
  });
  $('#reset-map').addEventListener('click', () => {
    clearSel(); state.f.clear(); state.q = ''; q.value = ''; document.querySelectorAll('[data-f]').forEach((b) => b.setAttribute('aria-pressed', 'false')); renderList();
    if (map) map.fitBounds(FRANCE, { padding: 30, duration: calm ? 0 : 1100 });
  });

  const qp = new URLSearchParams(location.search).get('q'); if (qp) { q.value = qp; state.q = qp.trim(); }
  renderList();
  if (qp && map) map.once('load', () => renderList(true));
  if (location.hash.length > 1) select(decodeURIComponent(location.hash.slice(1)), { instant: true });
})();
