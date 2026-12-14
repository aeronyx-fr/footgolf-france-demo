/* Page « Carte de membre » : la carte se construit en direct (3D, reflets, retournement, téléchargement) */
(function () {
  const f = document.getElementById('mbf'); const P = window.FG_PASSES; if (!f || !P) return;
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const card = $('#card'), tilt = $('#tilt'), spin = $('#spin'), stage = $('#stage');
  const BY_AGE = { junior: ['Junior'], espoir: ['Espoir', 'Loisir', 'Spécial FFF'], adulte: ['Compétition', 'Loisir', 'Spécial FFF'] };
  const RECO = { junior: 'Junior', espoir: 'Espoir', adulte: 'Compétition' };
  const NOTE = { 'Compétition': 'Pour faire toute la FootGolf Cup', 'Loisir': 'Pour jouer entre amis', 'Junior': 'Pour les moins de 18 ans', 'Espoir': 'Toutes les compétitions, prix réduit', 'Spécial FFF': 'Licencié FFF, jamais eu de carte AFFG' };
  const PLAN_C = { 'Compétition': '#E3262F', 'Loisir': '#2FA866', 'Junior': '#2347D9', 'Espoir': '#E2B656', 'Spécial FFF': '#8FA6FF' };
  const val = (n) => (f.elements[n] && f.elements[n].value || '').trim();
  const checked = (n) => { const e = f.querySelector(`input[name="${n}"]:checked`); return e ? e.value : ''; };
  let plan = 'Compétition', step = 1;

  /* ---------- formules selon l'âge ---------- */
  function renderPlans() {
    const age = checked('age') || 'adulte'; const list = BY_AGE[age];
    if (!list.includes(plan)) plan = RECO[age];
    $('#plans').innerHTML = list.map((n) => `<label class="plan" style="--pc:${PLAN_C[n]}"><input type="radio" name="plan" value="${esc(n)}"${n === plan ? ' checked' : ''}><span class="pl"><span class="pn">${esc(n)}${n === RECO[age] && list.length > 1 ? '<em>Conseillée</em>' : ''}</span><span class="pp num">${P[n].p} €</span><small>${esc(NOTE[n])}</small></span></label>`).join('');
  }

  /* ---------- la carte suit le formulaire ---------- */
  let lastPlan = plan, lastFinish = 'nuit';
  const idOf = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 9973; return '26-' + String(h).padStart(4, '0'); };
  function total() { return P[plan].p + (f.elements.wt.checked ? 20 : 0); }
  function update() {
    const first = val('first'), last = val('last'), name = (first + ' ' + last).trim();
    const num = val('num').replace(/\D/g, '').slice(0, 2), club = val('club'), fin = checked('finish') || 'nuit', wt = f.elements.wt.checked;
    plan = checked('plan') || plan;
    $('#c-name').textContent = name ? (first + ' ' + last.toUpperCase()).trim() : 'Votre nom';
    $('#c-club').textContent = club || 'Joueur libre';
    $('#c-num').textContent = num || '10';
    $('#c-plan').textContent = plan;
    $('#c-id').textContent = idOf(name.toLowerCase() || 'affg');
    $('#c-wt').hidden = !wt;
    $('#c-li').innerHTML = P[plan].li.map((x) => `<li>${esc(x)}</li>`).join('') + (wt ? '<li>Licence World Tour FIFG</li>' : '');
    card.dataset.finish = fin; card.dataset.plan = plan; card.style.setProperty('--pc', PLAN_C[plan]);
    countTo($('#total'), total());
    if (plan !== lastPlan || fin !== lastFinish) { twirl(); lastPlan = plan; lastFinish = fin; }
    $('#sum-n').textContent = 'Carte ' + plan; $('#sum-w').textContent = wt ? 'avec la licence World Tour' : 'la saison';
    $('#sum-li').innerHTML = [P[plan].who].concat(P[plan].li).map((x) => `<li>${esc(x)}</li>`).join('') + (wt ? '<li>Licence World Tour FIFG : 20 €</li>' : '');
  }
  const shown = new WeakMap();
  function countTo(el, to) {
    const from = shown.get(el) ?? to; shown.set(el, to);
    if (calm || from === to) { el.textContent = to + ' €'; return; }
    const t0 = performance.now(); const run = (n) => { const k = Math.min(1, (n - t0) / 500), e = 1 - (1 - k) ** 3; el.textContent = Math.round(from + (to - from) * e) + ' €'; if (k < 1) requestAnimationFrame(run); }; requestAnimationFrame(run);
  }
  function twirl() { if (calm) return; spin.classList.remove('go'); void spin.offsetWidth; spin.classList.add('go'); }

  /* ---------- étapes ---------- */
  function go(n) {
    n = +n; if (n === step) return;
    const out = f.querySelector(`.mb-step[data-step="${step}"]`), inn = f.querySelector(`.mb-step[data-step="${n}"]`);
    out.classList.remove('on'); inn.classList.add('on'); inn.style.setProperty('--dir', n > step ? 1 : -1);
    step = n;
    $$('.mb-steps button').forEach((b) => { const k = +b.dataset.goto; b.toggleAttribute('aria-current', k === n); b.classList.toggle('done', k < n); });
    if (n === 2) renderPlans();
    if (n === 4) { setFlip(false); burst(); }
    const first = inn.querySelector('input:not([type=hidden]), button'); if (first && innerWidth > 1080) first.focus({ preventScroll: true });
    if (innerWidth <= 1080) (n === 4 ? stage : $('.mb-steps')).scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-goto]'); if (b && b.closest('#mb')) go(b.dataset.goto); });
  f.addEventListener('input', update);
  f.addEventListener('change', (e) => { if (e.target.name === 'age') renderPlans(); update(); });
  f.addEventListener('submit', (e) => e.preventDefault());
  f.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); if (step < 4) go(step + 1); } });

  /* ---------- 3D : inclinaison au pointeur, reflets, retournement ---------- */
  let flipped = false;
  function setFlip(v) { flipped = v; card.classList.toggle('flipped', v); $('#flip').setAttribute('aria-pressed', v); $('#flip').textContent = v ? 'Voir le recto' : 'Retourner la carte'; }
  $('#flip').addEventListener('click', () => setFlip(!flipped));
  card.addEventListener('click', () => setFlip(!flipped));
  if (!calm) {
    let raf = 0, tx = 0, ty = 0, cx = 0, cy = 0, idle = true;
    const loop = () => { cx += (tx - cx) * .12; cy += (ty - cy) * .12; tilt.style.setProperty('--rx', (-cy * 14).toFixed(2) + 'deg'); tilt.style.setProperty('--ry', (cx * 18).toFixed(2) + 'deg'); card.style.setProperty('--mx', (50 + cx * 50).toFixed(1) + '%'); card.style.setProperty('--my', (50 + cy * 50).toFixed(1) + '%'); if (Math.abs(tx - cx) + Math.abs(ty - cy) > .001) raf = requestAnimationFrame(loop); else raf = 0; };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    stage.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; idle = false; const r = stage.getBoundingClientRect(); tx = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)); ty = Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1)); kick(); });
    stage.addEventListener('pointerleave', () => { idle = true; tx = 0; ty = 0; kick(); });
    /* au repos, la carte respire doucement */
    let t = 0; setInterval(() => { if (!idle || document.hidden) return; t += .05; tx = Math.sin(t) * .35; ty = Math.cos(t * .8) * .18; kick(); }, 60);
  }

  /* ---------- étoiles quand la carte est prête ---------- */
  function burst() {
    if (calm) return; const b = $('#burst'); b.innerHTML = '';
    for (let i = 0; i < 18; i++) { const s = document.createElement('i'); const a = (i / 18) * Math.PI * 2 + Math.random() * .3, d = 170 + Math.random() * 140; s.style.setProperty('--x', Math.cos(a) * d + 'px'); s.style.setProperty('--y', Math.sin(a) * d * .7 + 'px'); s.style.setProperty('--r', (Math.random() * 300 - 150) + 'deg'); s.style.animationDelay = (Math.random() * .12) + 's'; b.appendChild(s); }
    twirl();
  }

  /* ---------- télécharger la carte en image ---------- */
  $('#dl').addEventListener('click', async () => {
    const W = 1586, H = 1000, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    try { await Promise.all([document.fonts.load('italic 850 120px Archivo'), document.fonts.load('700 40px Archivo')]); } catch (e) { /* police système */ }
    const fin = card.dataset.finish, light = fin === 'or';
    const rr = (r) => { x.beginPath(); x.roundRect(0, 0, W, H, r); };
    rr(56); x.save(); x.clip();
    let g;
    if (fin === 'or') { g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#F3D58A'); g.addColorStop(.45, '#C9963A'); g.addColorStop(.6, '#F6E1A6'); g.addColorStop(1, '#B98530'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
    else if (fin === 'pelouse') { for (let i = 0; i < W; i += 120) { x.fillStyle = (i / 120) % 2 ? '#2E8B4E' : '#37A05C'; x.fillRect(i, 0, 120, H); } g = x.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 1000); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,30,10,.45)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
    else { g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#1A2C5E'); g.addColorStop(.6, '#081431'); g.addColorStop(1, '#0F1F49'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      if (fin === 'tricolore') { x.save(); x.translate(W * .70, 0); x.transform(1, 0, -.45, 1, 0, 0); [['#1F3C9E', 0], ['#fff', 90], ['#E3262F', 180]].forEach(([col, o]) => { x.fillStyle = col; x.fillRect(o, 0, 90, H); }); x.restore(); } }
    x.fillStyle = PLAN_C[plan]; x.fillRect(0, 0, 22, H);
    const cond = (on) => { if ('fontStretch' in x) x.fontStretch = on ? 'condensed' : 'normal'; };
    const ink = light ? '#081431' : '#fff', soft = light ? 'rgba(8,20,49,.7)' : 'rgba(255,255,255,.72)';
    /* numéro en filigrane */
    cond(true); x.font = 'italic 850 620px Archivo'; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.lineWidth = 4; x.strokeStyle = light ? 'rgba(8,20,49,.22)' : 'rgba(255,255,255,.2)'; x.strokeText($('#c-num').textContent, W - 60, 700);
    const logo = new Image(); logo.src = 'assets/img/logo-affg.png'; await logo.decode().catch(() => {});
    if (logo.complete && logo.naturalWidth) x.drawImage(logo, 80, 70, 120, 120);
    x.textAlign = 'left'; x.fillStyle = ink; x.font = 'italic 850 64px Archivo'; x.fillText('FOOTGOLF FRANCE', 225, 128); cond(false);
    x.fillStyle = soft; x.font = '600 30px Archivo'; x.fillText('Association Française de FootGolf', 225, 172);
    x.textAlign = 'right'; x.fillStyle = soft; x.font = '600 28px Archivo'; x.fillText('Saison', W - 80, 110); x.fillStyle = light ? '#081431' : '#E2B656'; cond(true); x.font = 'italic 850 72px Archivo'; x.fillText('2026', W - 80, 172); cond(false);
    x.textAlign = 'left'; x.fillStyle = soft; x.font = '600 30px Archivo'; x.fillText('Carte', 80, 470);
    x.fillStyle = ink; cond(true); x.font = 'italic 900 170px Archivo'; x.fillText(plan.toUpperCase(), 72, 610, W * .47); cond(false);
    x.fillStyle = soft; x.font = '600 28px Archivo'; x.fillText('Membre', 80, 790); x.fillText('N°', W - 400, 790);
    x.fillStyle = ink; x.font = '800 54px Archivo'; x.fillText($('#c-name').textContent, 80, 852, 560); x.fillText($('#c-id').textContent, W - 400, 852);
    x.fillStyle = soft; x.font = '600 32px Archivo'; x.fillText($('#c-club').textContent, 80, 902, 560);
    if (f.elements.wt.checked) { x.fillStyle = light ? '#081431' : '#E2B656'; x.font = '800 28px Archivo'; x.fillText('WORLD TOUR FIFG', W - 400, 902); }
    x.fillStyle = soft; x.font = '600 22px Archivo'; x.textAlign = 'right'; x.fillText('Aperçu non officiel', W - 80, H - 40);
    x.restore();
    const a = document.createElement('a'); a.download = 'carte-footgolf-2026.png'; a.href = c.toDataURL('image/png'); a.click();
  });

  /* ---------- menu des clubs (fait maison, compact) ---------- */
  const C = window.FG_CLUBS || [], cin = $('#club'), clist = $('#cbx-list'), cx = $('.cbx-x');
  if (cin && clist) {
    const nrm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    let items = [], act = -1;
    const hi = (t, q) => { if (!q) return esc(t); const i = nrm(t).indexOf(q); return i < 0 ? esc(t) : esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length)); };
    function open() {
      const q = nrm(cin.value.trim());
      items = [{ n: '', c: 'Pas de club, je joue en individuel' }].concat(C.filter((k) => !q || nrm(k.n).includes(q) || nrm(k.c).includes(q)));
      if (q) items = items.slice(1);
      act = -1;
      clist.innerHTML = items.length ? items.map((k, i) => `<li role="option" id="cbo-${i}" data-i="${i}" aria-selected="false"${k.n ? '' : ' class="free"'}><b>${k.n ? hi(k.n, q) : 'Joueur libre'}</b><small>${hi(k.c, q)}</small></li>`).join('') : '<li class="none">Aucun club trouvé : votre texte sera écrit tel quel sur la carte.</li>';
      clist.hidden = false; cin.setAttribute('aria-expanded', 'true'); $('#cbx').classList.add('open');
    }
    function close() { clist.hidden = true; cin.setAttribute('aria-expanded', 'false'); cin.removeAttribute('aria-activedescendant'); $('#cbx').classList.remove('open'); }
    function pick(i) { const k = items[i]; if (!k) return; cin.value = k.n; cx.hidden = !k.n; close(); update(); }
    function move(d) {
      const lis = [...clist.querySelectorAll('li[data-i]')]; if (!lis.length) return;
      act = (act + d + lis.length) % lis.length;
      lis.forEach((li, i) => li.setAttribute('aria-selected', i === act));
      cin.setAttribute('aria-activedescendant', lis[act].id); lis[act].scrollIntoView({ block: 'nearest' });
    }
    cin.addEventListener('focus', open);
    cin.addEventListener('click', () => { if (clist.hidden) open(); });
    cin.addEventListener('input', () => { cx.hidden = !cin.value; open(); });
    cin.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); if (clist.hidden) open(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter' && !clist.hidden) { e.preventDefault(); e.stopPropagation(); if (act >= 0) pick(act); else close(); }
      else if (e.key === 'Escape') { close(); }
    });
    clist.addEventListener('mousedown', (e) => e.preventDefault());
    clist.addEventListener('click', (e) => { const li = e.target.closest('li[data-i]'); if (li) pick(+li.dataset.i); });
    cin.addEventListener('blur', () => setTimeout(close, 120));
    cx.addEventListener('click', () => { cin.value = ''; cx.hidden = true; update(); cin.focus(); });
  }

  renderPlans(); update(); shown.set($('#total'), total());
})();
