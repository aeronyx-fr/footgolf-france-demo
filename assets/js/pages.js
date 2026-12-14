/* Calendrier, quiz de carte, check-list, filtres (actus, clubs), devis */
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const D = window.FG_DATA || {};
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const AR = '<svg class="ar" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h13M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>';

  /* ---------- calendrier ---------- */
  const list = $('#cal-list');
  if (list && D.events) {
    const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const d = (s) => new Date(s + 'T00:00:00');
    const range = (e) => { const a = d(e.start), b = d(e.end); return a.getTime() === b.getTime() ? `${a.getDate()} ${MOIS[a.getMonth()]}` : `${a.getDate()} et ${b.getDate()} ${MOIS[b.getMonth()]}`; };
    function ics(e) {
      const f = (s, add) => { const x = d(s); if (add) x.setDate(x.getDate() + 1); return x.getFullYear() + String(x.getMonth() + 1).padStart(2, '0') + String(x.getDate()).padStart(2, '0'); };
      const t = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FootGolf France//FR', 'BEGIN:VEVENT', 'UID:' + e.start + '-' + e.name.replace(/\W/g, '') + '@footgolf', 'DTSTAMP:' + f(e.start) + 'T000000Z', 'DTSTART;VALUE=DATE:' + f(e.start), 'DTEND;VALUE=DATE:' + f(e.end, 1), 'SUMMARY:FootGolf Cup - ' + e.name, 'LOCATION:' + e.place + ', ' + e.city, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(t);
    }
    let mode = 'all', month = 'all';
    function render() {
      const ev = D.events.filter((e) => (mode === 'all' || (mode === 'next' ? d(e.end) >= today : d(e.end) < today)) && (month === 'all' || d(e.start).getMonth() === +month));
      $('#cal-count').textContent = ev.length + ' étape' + (ev.length > 1 ? 's' : '');
      let last = -1, h = '';
      ev.forEach((e) => {
        const a = d(e.start), past = d(e.end) < today;
        if (a.getMonth() !== last) { last = a.getMonth(); h += `<li class="ev month">${MOIS[last]} ${a.getFullYear()}</li>`; }
        h += `<li class="ev${past ? ' past' : ''}${e.french_open ? ' fo' : ''}"><div class="dt"><b class="num">${a.getDate()}</b><span>${JOURS[a.getDay()]}</span></div>
        <div><h3>${e.step ? 'Étape ' + e.step + ' : ' : ''}${esc(e.name)}</h3><div class="m">${esc(e.place)}${e.city && e.city !== e.place ? ', ' + esc(e.city) : ''}, ${range(e)}</div>
        <div class="chips"><span class="chip dim">${esc(e.format)}</span>${past ? '<span class="chip">Terminée</span>' : ''}${e.french_open ? '<span class="chip gold">Open de France</span>' : ''}</div>
        ${(e.program || e.hotel) ? `<details><summary>Programme et hébergement</summary><p>${esc(e.program || '')}</p>${e.hotel ? `<p>${esc(e.hotel)}</p>` : ''}</details>` : ''}</div>
        <div class="acts"><a class="btn line sm" href="${ics(e)}" download="footgolf-${e.start}.ics"><span>Ajouter à l'agenda</span></a>${past ? '' : '<a class="btn red sm" href="https://www.footgolf-france.fr/fr_FR/inscription" target="_blank" rel="noopener"><span>S\'inscrire</span></a>'}${e.golf ? `<a class="btn sm" href="ou-jouer.html#${e.golf}"><span>Le parcours</span></a>` : ''}</div></li>`;
      });
      list.innerHTML = h || '<li class="ev month">Aucune étape pour ce filtre.</li>';
    }
    $$('[data-mode]').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.mode; $$('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', x === b)); render(); }));
    const ms = $('#cal-month');
    [...new Set(D.events.map((e) => d(e.start).getMonth()))].forEach((m) => { const o = document.createElement('option'); o.value = m; o.textContent = MOIS[m][0].toUpperCase() + MOIS[m].slice(1); ms.appendChild(o); });
    ms.addEventListener('change', () => { month = ms.value; render(); });
    if (D.events.every((e) => d(e.end) < today)) $('#cal-over').hidden = false;
    render();
  }

  /* ---------- quiz de carte de membre ---------- */
  const quiz = $('#quiz');
  if (quiz) {
    const out = $('#reco'), empty = $('#reco-empty');
    const calc = () => {
      const v = (n) => (quiz.querySelector(`input[name=${n}]:checked`) || {}).value;
      const age = v('age'), fff = v('fff'), goal = v('goal'), wt = v('wt');
      if (!age || !goal) { out.hidden = true; empty.hidden = false; return; }
      let c;
      if (age === 'junior') c = { n: 'Carte Junior', p: 10, t: 'Pour les moins de 18 ans : tous les parcours affiliés, la FootGolf Cup et les Tours Régionaux.' };
      else if (goal === 'loisir') c = { n: 'Carte Loisir', p: 10, t: 'Tous les parcours affiliés, la Néo Cup et les Tours Régionaux. Passage en Compétition possible en cours de saison pour 30 € de plus.' };
      else if (fff === 'oui') c = { n: 'Carte spécial FFF', p: 20, t: 'Les mêmes droits que la carte Compétition, pour les licenciés FFF de la saison qui n\'ont jamais eu de carte AFFG.' };
      else if (age === 'espoir') c = { n: 'Carte Espoir', p: 20, t: 'De 18 à 25 ans : toutes les compétitions de la FootGolf Cup et des Tours Régionaux.' };
      else c = { n: 'Carte Compétition', p: 40, t: 'Toutes les étapes de la FootGolf Cup et des Tours Régionaux, pour les 18 ans et plus.' };
      const total = c.p + (wt === 'oui' ? 20 : 0);
      empty.hidden = true; out.hidden = false; out.classList.remove('pop'); void out.offsetWidth; out.classList.add('pop');
      out.innerHTML = `<h3>${c.n}</h3><div class="price num">${total} €<small>${wt === 'oui' ? 'avec la licence World Tour' : 'la saison'}</small></div><p>${c.t}</p>${wt === 'oui' ? `<p>Dont licence World Tour FIFG : 20 €, obligatoire en FIFG 100, 250, 500 et 1000.</p>` : ''}<div class="row" style="margin-top:1.4rem"><a class="btn gold" href="https://www.footgolf-france.fr/fr_FR/inscription" target="_blank" rel="noopener"><span>Prendre ma carte</span>${AR}</a></div>`;
    };
    quiz.addEventListener('change', calc); calc();
  }

  /* ---------- check-list ---------- */
  const ck = $('#checklist');
  if (ck) {
    const key = 'fg-check';
    let saved = {}; try { saved = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { /* stockage indisponible */ }
    const bar = $('#checkbar'), txt = $('#checktxt');
    const upd = () => { const all = $$('input', ck), n = all.filter((i) => i.checked).length; bar.style.width = (n / all.length * 100) + '%'; txt.textContent = n === all.length ? 'Tout est prêt. Bon match !' : n + ' sur ' + all.length + ' prêts'; };
    $$('input', ck).forEach((i) => { i.checked = !!saved[i.id]; i.addEventListener('change', () => { saved[i.id] = i.checked; try { localStorage.setItem(key, JSON.stringify(saved)); } catch (e) { /* rien */ } upd(); }); });
    upd();
  }

  /* ---------- filtre des actualités ---------- */
  const nl = $('#news-list');
  if (nl) $$('[data-cat]').forEach((b) => b.addEventListener('click', () => {
    $$('[data-cat]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    $$('.card', nl).forEach((c) => { c.hidden = !!b.dataset.cat && c.dataset.c !== b.dataset.cat; });
  }));

  /* ---------- recherche de clubs ---------- */
  const cs = $('#club-q');
  if (cs) {
    const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    cs.addEventListener('input', () => { const n = norm(cs.value); let c = 0; $$('.club').forEach((e) => { const on = norm(e.textContent).includes(n); e.hidden = !on; if (on) c++; }); $('#club-count').textContent = c + ' club' + (c > 1 ? 's' : ''); });
  }

  /* ---------- devis : messagerie pré-remplie ---------- */
  const dev = $('#devis');
  if (dev) dev.addEventListener('submit', (e) => {
    e.preventDefault(); const f = new FormData(dev);
    const body = `Société : ${f.get('societe')}\nContact : ${f.get('nom')} (${f.get('email')})\nFormule : ${f.get('formule')}\nParticipants : ${f.get('n')}\nRégion et date : ${f.get('ou')}\n\n${f.get('msg')}`;
    location.href = 'mailto:contact@affg.fr?subject=' + encodeURIComponent('Demande de devis incentive FootGolf') + '&body=' + encodeURIComponent(body);
  });
})();
