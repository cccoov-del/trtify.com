// TRTify website: the level demo (same model as the app's src/lib/pk.ts),
// the body map (same shape and spots as the app), lab cards, and fade-ins.
(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';

  /* ---------- header shadow ---------- */
  const top = document.querySelector('.top');
  const onScroll = () => top && top.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- estimated level demo ---------- */
  // One-compartment model, first-order release from the depot (Bateman function),
  // exactly like the app. Each schedule gets the same weekly amount.
  const KE = Math.LN2 / 0.6;
  const bateman = (t, ka) => {
    if (t <= 0) return 0;
    if (Math.abs(ka - KE) < 1e-6) return ka * t * Math.exp(-KE * t);
    return (ka / (ka - KE)) * (Math.exp(-KE * t) - Math.exp(-ka * t));
  };
  const W = 600, H = 300, PADT = 24, PADB = 34;
  const DAYS = 28, WARM = 56; // show 4 weeks after 8 weeks of build-up
  const chart = document.getElementById('chart');
  if (chart) {
    const curve = document.getElementById('curve');
    const area = document.getElementById('area');
    const avg = document.getElementById('avg');
    const doses = document.getElementById('doses');
    const grid = document.getElementById('grid');
    const title = document.getElementById('chart-title');
    const swing = document.getElementById('swing');

    // week labels
    for (let w = 0; w <= 4; w++) {
      const x = (w / 4) * W;
      const l = document.createElementNS(NS, 'line');
      l.setAttribute('x1', x); l.setAttribute('x2', x); l.setAttribute('y1', PADT); l.setAttribute('y2', H - PADB);
      l.setAttribute('stroke', '#EEF1EA'); l.setAttribute('stroke-width', '1');
      grid.appendChild(l);
      if (w < 4) {
        const tx = document.createElementNS(NS, 'text');
        tx.setAttribute('x', x + 6); tx.setAttribute('y', H - 10);
        tx.textContent = `Week ${w + 1}`;
        grid.appendChild(tx);
      }
    }

    const STEPS = 280;
    const draw = (every, hl, label) => {
      const ka = Math.LN2 / hl;
      const dose = every / 7;
      const times = [];
      for (let t = 0; t < WARM + DAYS; t += every) times.push(t);
      const ys = [];
      for (let i = 0; i <= STEPS; i++) {
        const t = WARM + (i / STEPS) * DAYS;
        let c = 0;
        for (const d of times) c += dose * bateman(t - d, ka);
        ys.push(c);
      }
      const mean = ys.reduce((a, b) => a + b, 0) / ys.length;
      const max = Math.max(...ys), min = Math.min(...ys);
      // fixed scale so schedules can be compared: the average always sits at the same height
      const lo = 0.35 * mean, hi = 1.6 * mean;
      const y = (v) => H - PADB - ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * (H - PADT - PADB);
      let d = '';
      ys.forEach((v, i) => { d += `${i ? 'L' : 'M'}${((i / STEPS) * W).toFixed(1)} ${y(v).toFixed(1)}`; });
      curve.setAttribute('d', d);
      area.setAttribute('d', `${d}L${W} ${H - PADB}L0 ${H - PADB}Z`);
      avg.setAttribute('y1', y(mean)); avg.setAttribute('y2', y(mean));
      doses.innerHTML = '';
      times.filter((t) => t >= WARM && t < WARM + DAYS).forEach((t) => {
        const c = document.createElementNS(NS, 'circle');
        c.setAttribute('class', 'dose');
        c.setAttribute('cx', (((t - WARM) / DAYS) * W).toFixed(1));
        c.setAttribute('cy', H - PADB);
        c.setAttribute('r', every < 2 ? 3 : 5.5);
        doses.appendChild(c);
      });
      const pct = Math.round(((max - min) / 2 / mean) * 100);
      title.textContent = `${label}, four weeks`;
      swing.textContent = pct < 4 ? 'Almost flat' : `Swing ±${pct}%`;
    };

    const chips = [...document.querySelectorAll('.chip')];
    chips.forEach((c) => c.addEventListener('click', () => {
      chips.forEach((o) => o.setAttribute('aria-pressed', String(o === c)));
      draw(Number(c.dataset.every), Number(c.dataset.hl), c.textContent);
    }));
    const first = chips[0];
    draw(Number(first.dataset.every), Number(first.dataset.hl), first.textContent);
  }

  /* ---------- body map ---------- */
  const map = document.getElementById('bodymap');
  if (map) {
    const SITES = [
      { key: 'delt_l', label: 'Left shoulder', view: 'front', x: 73, y: 25 },
      { key: 'delt_r', label: 'Right shoulder', view: 'front', x: 27, y: 25 },
      { key: 'belly_l', label: 'Belly, left', view: 'front', x: 57, y: 45 },
      { key: 'belly_r', label: 'Belly, right', view: 'front', x: 43, y: 45 },
      { key: 'vg_l', label: 'Left hip', view: 'front', x: 66, y: 54 },
      { key: 'vg_r', label: 'Right hip', view: 'front', x: 34, y: 54 },
      { key: 'thigh_l', label: 'Left thigh', view: 'front', x: 60, y: 70 },
      { key: 'thigh_r', label: 'Right thigh', view: 'front', x: 40, y: 70 },
      { key: 'glute_l', label: 'Left glute', view: 'back', x: 40, y: 54 },
      { key: 'glute_r', label: 'Right glute', view: 'back', x: 60, y: 54 },
    ];
    // days since each spot was last used (a made-up history to start from)
    const rest = { delt_l: 30, delt_r: 26, belly_l: 12, belly_r: 9, vg_l: 6, vg_r: 3.5, thigh_l: 40, thigh_r: 19, glute_l: 2, glute_r: 5 };
    let view = 'front';
    let just = null;
    const status = document.getElementById('map-status');
    const btn = document.getElementById('log-shot');
    const sideL = document.getElementById('sideL');
    const sideR = document.getElementById('sideR');
    const buttons = new Map();
    SITES.forEach((s) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'spot';
      b.style.left = `${s.x}%`;
      b.style.top = `${s.y}%`;
      b.addEventListener('click', () => { selected = s.key; render(); });
      map.appendChild(b);
      buttons.set(s.key, b);
    });
    const label = (k) => SITES.find((s) => s.key === k).label;
    const suggested = () => SITES.slice().sort((a, b) => rest[b.key] - rest[a.key])[0].key;
    let selected = suggested();
    const render = () => {
      const next = suggested();
      SITES.forEach((s) => {
        const b = buttons.get(s.key);
        const d = rest[s.key];
        b.className = 'spot ' + (d < 4 ? 'recent' : d < 8 ? 'mid' : 'rested');
        if (s.key === selected) b.classList.add('next');
        if (s.key === just) b.classList.add('just');
        b.hidden = s.view !== view;
        b.setAttribute('aria-label', `${s.label}, last used ${Math.round(d)} days ago${s.key === next ? ', suggested' : ''}`);
        b.setAttribute('aria-pressed', String(s.key === selected));
      });
      sideL.textContent = view === 'front' ? 'R' : 'L';
      sideR.textContent = view === 'front' ? 'L' : 'R';
      status.innerHTML = just && just === selected
        ? `Logged in <b>${label(just)}</b>. Next: <b>${label(next)}</b>`
        : `${selected === next ? 'Suggested' : 'Picked'}: <b>${label(selected)}</b>`;
    };
    btn.addEventListener('click', () => {
      // a week passes, the shot goes in the picked spot, then we move to the next suggestion
      Object.keys(rest).forEach((k) => { rest[k] += 3.5; });
      rest[selected] = 0;
      just = selected;
      const nextKey = suggested();
      const nextView = SITES.find((s) => s.key === nextKey).view;
      render();
      setTimeout(() => {
        selected = nextKey;
        if (nextView !== view) setView(nextView); else render();
      }, reduceMotion ? 0 : 1100);
    });
    const tabs = [...document.querySelectorAll('.map-tabs button')];
    const setView = (v) => {
      view = v;
      tabs.forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.view === v)));
      render();
    };
    tabs.forEach((t) => t.addEventListener('click', () => setView(t.dataset.view)));
    render();
  }

  /* ---------- lab cards: one open at a time ---------- */
  const labs = [...document.querySelectorAll('.lab')];
  labs.forEach((l) => l.addEventListener('click', () => {
    const open = l.getAttribute('aria-expanded') !== 'true';
    labs.forEach((o) => o.setAttribute('aria-expanded', String(o === l && open)));
  }));

  /* ---------- FAQ: one open at a time ---------- */
  const items = document.querySelectorAll('details');
  items.forEach((d) => d.addEventListener('toggle', () => {
    if (d.open) items.forEach((o) => o !== d && (o.open = false));
  }));

  /* ---------- fade-ins ---------- */
  const reveals = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window) || reduceMotion) {
    reveals.forEach((el) => el.classList.add('in'));
  } else {
    const show = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); show.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach((el) => show.observe(el));
  }

  document.querySelectorAll('.year').forEach((el) => { el.textContent = new Date().getFullYear(); });
})();
