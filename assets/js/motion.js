/* Mouvement : en-tête, carrousel d'accueil, apparitions, compteurs, frise horizontale, parallaxe, vidéos */
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* en-tête : transparent sur la photo, plein au défilement */
  const top = $('#top');
  const onHead = () => top.classList.toggle('solid', scrollY > 40 || document.body.classList.contains('menu-open'));
  addEventListener('scroll', onHead, { passive: true }); onHead();

  /* menu mobile */
  const bg = $('.burger'), nav = $('#nav');
  if (bg) bg.addEventListener('click', () => {
    const o = nav.classList.toggle('open'); bg.setAttribute('aria-expanded', o); bg.setAttribute('aria-label', o ? 'Fermer le menu' : 'Ouvrir le menu');
    document.body.classList.toggle('menu-open', o); document.body.style.overflow = o ? 'hidden' : ''; onHead();
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) bg.click(); });

  /* carrousel d'accueil */
  const hero = $('#hero');
  if (hero) {
    const slides = $$('.slide', hero), dots = $$('[data-go]', hero), pause = $('.pause', hero);
    const DUR = 8000; let cur = 0, timer, paused = reduce;
    hero.style.setProperty('--dur', DUR + 'ms');
    const go = (n) => {
      if (n === cur) return;
      const prev = slides[cur]; prev.classList.remove('on', 'enter'); prev.classList.add('leave'); prev.setAttribute('aria-hidden', 'true');
      setTimeout(() => prev.classList.remove('leave'), 1200);
      cur = (n + slides.length) % slides.length;
      const s = slides[cur]; s.querySelectorAll('img[loading]').forEach((i) => i.removeAttribute('loading'));
      s.classList.add('on', 'enter'); s.setAttribute('aria-hidden', 'false');
      dots.forEach((d, i) => { d.setAttribute('aria-current', i === cur); const bar = d.querySelector('i'); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; });
      arm();
    };
    const arm = () => { clearTimeout(timer); if (!paused) timer = setTimeout(() => go(cur + 1), DUR); };
    dots.forEach((d) => d.addEventListener('click', () => go(+d.dataset.go)));
    const setPause = (p) => { paused = p; hero.classList.toggle('paused', p); pause.setAttribute('aria-label', p ? 'Reprendre le défilement' : 'Mettre en pause le défilement'); pause.innerHTML = p ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z" fill="currentColor"/></svg>' : '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2h3v12H4zM9 2h3v12H9z" fill="currentColor"/></svg>'; arm(); };
    pause.addEventListener('click', () => setPause(!paused));
    hero.addEventListener('focusin', () => { clearTimeout(timer); hero.classList.add('paused'); });
    hero.addEventListener('focusout', () => { if (!paused) { hero.classList.remove('paused'); arm(); } });
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else arm(); });
    let x0 = null;
    hero.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) go(cur + (dx < 0 ? 1 : -1)); x0 = null; });
    if (reduce) setPause(true); else arm();
    // préchargement discret des autres photos
    addEventListener('load', () => setTimeout(() => slides.forEach((s) => s.querySelectorAll('img[loading]').forEach((i) => i.removeAttribute('loading'))), 1500));
  }

  /* apparitions au défilement */
  const els = $$('.rv, .mask, .split-h');
  if ('IntersectionObserver' in window && !reduce) {
    // un élément masqué par clip-path n'est jamais « visible » pour l'observateur : on observe son parent
    const map = new Map();
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { (map.get(e.target) || []).forEach((n) => n.classList.add('in')); io.unobserve(e.target); } }), { threshold: .15, rootMargin: '0px 0px -6% 0px' });
    els.forEach((n) => { const t = n.classList.contains('mask') ? n.parentElement : n; if (!map.has(t)) map.set(t, []); map.get(t).push(n); io.observe(t); });
  } else els.forEach((n) => n.classList.add('in'));

  /* compteurs */
  const fmt = (n) => n.toLocaleString('fr-FR').replace(/ | /g, ' ');
  const counters = $$('[data-count]');
  if (counters.length && 'IntersectionObserver' in window && !reduce) {
    const co = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return; co.unobserve(e.target);
      const el = e.target, to = +el.dataset.count, t0 = performance.now(), T = 1600;
      const step = (t) => { const k = Math.min(1, (t - t0) / T), v = Math.round(to * (1 - Math.pow(1 - k, 4))); el.textContent = fmt(v); if (k < 1) requestAnimationFrame(step); };
      el.textContent = '0'; requestAnimationFrame(step);
    }), { threshold: .6 });
    counters.forEach((c) => co.observe(c));
  }

  /* frise horizontale épinglée */
  const hz = $('.hz');
  if (hz) {
    const track = $('.track', hz), bar = $('.bar i', hz);
    const canPin = () => !reduce && innerWidth > 760 && innerHeight > 560;
    let dist = 0;
    const size = () => {
      if (!canPin()) { hz.classList.add('static'); hz.style.height = ''; return; }
      hz.classList.remove('static');
      dist = Math.max(0, track.scrollWidth - innerWidth + 40);
      hz.style.height = (innerHeight + dist) + 'px';
      tick();
    };
    const tick = () => {
      if (hz.classList.contains('static')) return;
      const r = hz.getBoundingClientRect(), p = Math.min(1, Math.max(0, -r.top / Math.max(1, dist)));
      track.style.transform = `translate3d(${-p * dist}px,0,0)`; bar.style.transform = `scaleX(${p})`;
    };
    addEventListener('scroll', () => requestAnimationFrame(tick), { passive: true });
    addEventListener('resize', size); addEventListener('load', size); size();
  }

  /* parallaxe légère des fonds */
  const par = $$('[data-parallax]');
  if (par.length && !reduce) {
    const run = () => par.forEach((el) => { const r = el.parentElement.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; const c = (r.top + r.height / 2 - innerHeight / 2); el.style.transform = `translate3d(0,${c * -(+el.dataset.parallax)}px,0)`; });
    addEventListener('scroll', () => requestAnimationFrame(run), { passive: true }); run();
  }

  /* vidéos YouTube en surimpression (chargées seulement au clic) */
  $$('[data-yt]').forEach((b) => b.addEventListener('click', () => {
    const box = document.createElement('div'); box.className = 'lightbox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', b.getAttribute('aria-label'));
    box.innerHTML = `<button class="x" type="button" aria-label="Fermer la vidéo">×</button><div class="frame"><iframe src="https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1&rel=0" title="${b.getAttribute('aria-label')}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`;
    const close = () => { box.remove(); document.body.style.overflow = ''; removeEventListener('keydown', k); b.focus(); };
    const k = (e) => { if (e.key === 'Escape') close(); };
    box.addEventListener('click', (e) => { if (e.target === box || e.target.classList.contains('x')) close(); });
    addEventListener('keydown', k); document.body.appendChild(box); document.body.style.overflow = 'hidden'; $('.x', box).focus();
  }));
})();
