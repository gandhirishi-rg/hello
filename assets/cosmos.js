/* ==========================================================================
   COSMOS — shared interactions
   ========================================================================== */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = window.matchMedia('(hover: none)').matches; // phones & tablets: no hover, so wording and timing adapt
  document.documentElement.classList.toggle('touch', touch);

  /* ---------- Milky Way field: dense fine stars + rare meteors ---------- */
  function starfield() {
    const c = document.createElement('canvas');
    c.id = 'cosmos-canvas';
    c.setAttribute('aria-hidden', 'true');
    document.body.prepend(c);
    const neb = document.createElement('div');
    neb.className = 'nebula';
    document.body.prepend(neb);
    const ctx = c.getContext('2d');
    let w, h, dpr, stars = [], comet = null;
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };

    let lastW = 0, lastH = 0;
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, innerWidth < 720 ? 1.5 : 2);
      const sameW = innerWidth === lastW, smallH = Math.abs(innerHeight - lastH) < 160;
      w = c.width = innerWidth * dpr; h = c.height = innerHeight * dpr;
      c.style.width = innerWidth + 'px'; c.style.height = innerHeight + 'px';
      if (stars.length && sameW && smallH) { lastH = innerHeight; return; } // phone URL bar: keep the same sky
      lastW = innerWidth; lastH = innerHeight;
      const n = Math.min(620, Math.floor(innerWidth * innerHeight / 2700));
      stars = Array.from({ length: n }, () => {
        // cluster a third of the stars loosely along the galactic band (top-right to bottom-left)
        const onBand = Math.random() < .34;
        let x = Math.random() * w, y = Math.random() * h;
        if (onBand) {
          const t = Math.random();
          x = w * (1 - t) + (Math.random() - .5) * w * .1;
          y = h * t * .9 + (Math.random() - .5) * h * .3;
        }
        const r = Math.random();
        return {
          x, y,
          z: Math.random() * .8 + .2,
          r: (r < .86 ? Math.random() * .7 + .3 : Math.random() * 1.3 + .9) * dpr,
          tw: Math.random() * Math.PI * 2,
          sp: .6 + Math.random() * 1.6,
          hue: r < .8 ? '226,233,255' : (r < .92 ? '255,228,180' : '168,198,255')
        };
      });
    }
    function frame(t) {
      mouse.x += (mouse.tx - mouse.x) * .04; mouse.y += (mouse.ty - mouse.y) * .04;
      ctx.clearRect(0, 0, w, h);
      const sy = scrollY * dpr;
      for (const s of stars) {
        const a = .22 + Math.sin(t * .0011 * s.sp + s.tw) * .22 + .36 * s.z;
        let y = (s.y - sy * s.z * .12) % h; if (y < 0) y += h;
        const x = s.x + mouse.x * 10 * s.z * dpr;
        ctx.fillStyle = `rgba(${s.hue},${Math.max(.05, Math.min(1, a)).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(x, y + mouse.y * 10 * s.z * dpr, s.r * s.z + .2, 0, Math.PI * 2); ctx.fill();
      }
      if (!comet && Math.random() < .0025) {
        comet = { x: Math.random() * w * .8, y: Math.random() * h * .35, vx: (5 + Math.random() * 4) * dpr, vy: (2 + Math.random() * 2) * dpr, life: 1 };
      }
      if (comet) {
        const g2 = ctx.createLinearGradient(comet.x, comet.y, comet.x - comet.vx * 13, comet.y - comet.vy * 13);
        g2.addColorStop(0, `rgba(255,255,255,${(comet.life * .9).toFixed(3)})`); g2.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g2; ctx.lineWidth = 1.3 * dpr;
        ctx.beginPath(); ctx.moveTo(comet.x, comet.y); ctx.lineTo(comet.x - comet.vx * 13, comet.y - comet.vy * 13); ctx.stroke();
        comet.x += comet.vx; comet.y += comet.vy; comet.life -= .013;
        if (comet.life <= 0) comet = null;
      }
      if (!reduceMotion) requestAnimationFrame(frame);
    }
    addEventListener('resize', resize);
    addEventListener('pointermove', e => { mouse.tx = e.clientX / innerWidth - .5; mouse.ty = e.clientY / innerHeight - .5; }, { passive: true });
    resize();
    requestAnimationFrame(frame);
  }

  /* ---------- Nav: scroll state, mobile toggle, progress ---------- */
  function nav() {
    const navEl = $('.site-nav');
    const bar = document.createElement('div'); bar.className = 'progress'; document.body.appendChild(bar);
    const top = document.createElement('button');
    top.className = 'to-top'; top.setAttribute('aria-label', 'Back to top'); top.innerHTML = '<i class="fas fa-rocket"></i>';
    document.body.appendChild(top);
    top.addEventListener('click', () => {
      if (!reduceMotion) { top.classList.add('launch'); setTimeout(() => top.classList.remove('launch', 'show'), 1000); }
      scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.width = (max > 0 ? scrollY / max * 100 : 0) + '%';
      navEl && navEl.classList.toggle('scrolled', scrollY > 10);
      if (!top.classList.contains('launch')) top.classList.toggle('show', scrollY > 700);
    };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    const toggle = $('.nav-toggle');
    if (toggle) toggle.addEventListener('click', () => {
      const open = document.body.classList.toggle('nav-open');
      toggle.setAttribute('aria-expanded', open);
    });
    $$('.nav-links a').forEach(a => a.addEventListener('click', () => document.body.classList.remove('nav-open')));
  }

  /* ---------- Reveal on scroll ---------- */
  function reveals() {
    const els = $$('.reveal');
    if (!('IntersectionObserver' in window) || reduceMotion) { els.forEach(e => e.classList.add('in')); return; }
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }), { rootMargin: '0px 0px -8% 0px', threshold: .05 });
    els.forEach(e => io.observe(e));
  }

  /* ---------- Card cursor spotlight ---------- */
  function spotlight() {
    document.addEventListener('pointermove', e => {
      const card = e.target.closest && e.target.closest('.card');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  /* ---------- Lightbox ---------- */
  function lightbox() {
    const imgs = $$('[data-zoom]');
    if (!imgs.length) return;
    const box = document.createElement('div');
    box.className = 'lightbox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Image viewer');
    box.innerHTML = '<button class="icon-btn close" aria-label="Close"><i class="fas fa-xmark"></i></button><img alt=""><div class="cap"></div>';
    document.body.appendChild(box);
    const big = $('img', box), cap = $('.cap', box);
    let last = null;
    const close = () => { box.classList.remove('open'); last && last.focus && last.focus(); };
    imgs.forEach(img => {
      img.tabIndex = 0;
      const open = () => {
        last = img; big.src = img.currentSrc || img.src; big.alt = img.alt || '';
        cap.textContent = img.dataset.caption || img.alt || '';
        box.classList.add('open'); $('.close', box).focus();
      };
      img.addEventListener('click', open);
      img.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    });
    box.addEventListener('click', e => { if (e.target === box || e.target.closest('.close')) close(); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && box.classList.contains('open')) close(); });
  }

  /* ---------- Hide figures whose image is missing ---------- */
  function brokenImages() {
    $$('.prose figure img, .mission-media img, .talk-media img, .post-media img').forEach(img => {
      const hide = () => { const f = img.closest('figure'); if (f) f.style.display = 'none'; else img.style.opacity = 0; };
      if (img.complete && img.naturalWidth === 0) hide(); else img.addEventListener('error', hide);
    });
  }

  /* ---------- Toast + copy ---------- */
  function toast(msg) {
    let t = $('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2200);
  }
  function copyButtons() {
    $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
      const text = b.dataset.copy;
      try { await navigator.clipboard.writeText(text); toast(b.dataset.copyMsg || 'Copied to clipboard'); }
      catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast(b.dataset.copyMsg || 'Copied to clipboard'); }
    }));
  }

  /* ---------- Generic filter + search for lists ----------
     Container: [data-filter-list]; items: [data-item] with data-tags="a b" and text content.
     Buttons: [data-filter="value"] inside [data-filter-group="key"]; key matches item data-<key>.
     Search: input[data-search]. Count: [data-count]. Empty: [data-empty]. */
  function filters() {
    $$('[data-filter-scope]').forEach(scope => {
      const items = $$('[data-item]', scope);
      const search = $('[data-search]', scope);
      const count = $('[data-count]', scope);
      const empty = $('[data-empty]', scope);
      const state = {};
      const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      // store original html of highlightable nodes
      items.forEach(it => $$('[data-hl]', it).forEach(n => n._orig = n.innerHTML));
      function apply() {
        const q = (search && search.value.trim().toLowerCase()) || '';
        let shown = 0;
        items.forEach(it => {
          let ok = Object.entries(state).every(([k, v]) => v === 'all' || (it.dataset[k] || '').split('|').includes(v));
          if (ok && q) ok = it.textContent.toLowerCase().includes(q);
          it.classList.toggle('is-hidden', !ok);
          if (ok) shown++;
          $$('[data-hl]', it).forEach(n => {
            n.innerHTML = n._orig;
            if (q && q.length > 1) {
              const walker = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
              const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
              const re = new RegExp('(' + esc(q) + ')', 'gi');
              nodes.forEach(tn => {
                if (!re.test(tn.nodeValue)) return;
                const span = document.createElement('span');
                span.innerHTML = tn.nodeValue.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(re, '<mark>$1</mark>');
                tn.replaceWith(...span.childNodes);
              });
            }
          });
        });
        if (count) count.textContent = `${shown} of ${items.length}`;
        if (empty) empty.classList.toggle('is-hidden', shown !== 0);
      }
      $$('[data-filter-group]', scope).forEach(g => {
        const key = g.dataset.filterGroup; state[key] = 'all';
        $$('[data-filter]', g).forEach(b => b.addEventListener('click', () => {
          $$('[data-filter]', g).forEach(x => x.setAttribute('aria-pressed', 'false'));
          b.setAttribute('aria-pressed', 'true'); state[key] = b.dataset.filter; apply();
        }));
      });
      if (search) search.addEventListener('input', apply);
      apply();
    });
  }

  /* ---------- Tabs ---------- */
  function tabs() {
    $$('[role="tablist"]').forEach(list => {
      const tabsEls = $$('[role="tab"]', list);
      const select = tab => {
        tabsEls.forEach(t => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; document.getElementById(t.getAttribute('aria-controls')).hidden = !on; });
        $$('.reveal', document.getElementById(tab.getAttribute('aria-controls'))).forEach(e => e.classList.add('in'));
      };
      // deep link: #panel-id or #element-inside-a-panel opens that tab
      const h = decodeURIComponent(location.hash.slice(1));
      const target = h && document.getElementById(h);
      if (target) {
        const tab = tabsEls.find(t => { const pnl = document.getElementById(t.getAttribute('aria-controls')); return pnl === target || pnl.contains(target); });
        if (tab) { select(tab); setTimeout(() => target.scrollIntoView(), 60); }
      }
      tabsEls.forEach((t, i) => {
        t.addEventListener('click', () => select(t));
        t.addEventListener('keydown', e => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            const n = tabsEls[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabsEls.length) % tabsEls.length];
            n.focus(); select(n);
          }
        });
      });
    });
  }

  /* ---------- Typewriter ---------- */
  function typer() {
    const el = $('[data-typer]');
    if (!el) return;
    const words = JSON.parse(el.dataset.typer);
    const out = $('.txt', el);
    if (reduceMotion) { out.textContent = words.join(' · '); return; }
    let wi = 0, ci = 0, del = false;
    (function tick() {
      const w = words[wi];
      out.textContent = w.slice(0, ci);
      if (!del && ci < w.length) { ci++; setTimeout(tick, 70); }
      else if (!del) { del = true; setTimeout(tick, 1700); }
      else if (ci > 0) { ci--; setTimeout(tick, 32); }
      else { del = false; wi = (wi + 1) % words.length; setTimeout(tick, 300); }
    })();
  }

  /* ---------- Animated counters ---------- */
  function counters() {
    const els = $$('[data-count-to]');
    if (!els.length) return;
    const run = el => {
      const to = +el.dataset.countTo; const suffix = el.dataset.suffix || '';
      if (reduceMotion) { el.textContent = to + suffix; return; }
      const t0 = performance.now(), dur = 1400;
      (function step(t) {
        const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(to * e) + suffix;
        if (p < 1) requestAnimationFrame(step);
      })(t0);
    };
    const io = new IntersectionObserver(en => en.forEach(x => { if (x.isIntersecting) { run(x.target); io.unobserve(x.target); } }), { threshold: .5 });
    els.forEach(e => io.observe(e));
  }

  /* ---------- Timeline beam ---------- */
  function timeline() {
    const tl = $('.timeline');
    if (!tl) return;
    const beam = $('.beam', tl), items = $$('.tl-item', tl);
    const onScroll = () => {
      const r = tl.getBoundingClientRect();
      const mid = innerHeight * .6;
      const p = Math.max(0, Math.min(1, (mid - r.top) / r.height));
      beam.style.setProperty('--fill', (p * 100) + '%');
      items.forEach(it => it.classList.toggle('lit', it.getBoundingClientRect().top < mid));
    };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  /* ---------- Research orbit ---------- */
  function orbit() {
    const sys = $('.orbit-system');
    if (!sys) return;
    const data = JSON.parse($('#orbit-data').textContent);
    const panel = $('.orbit-panel');
    const planets = [];
    data.forEach((d, i) => {
      const b = document.createElement('button');
      b.className = 'planet';
      b.style.setProperty('--c', d.color);
      b.style.setProperty('--size', d.size + 'px');
      if (d.labelScale) b.style.setProperty('--ls', d.labelScale);
      b.setAttribute('aria-label', d.name);
      b.innerHTML = `<span class="in">${d.short}</span>`;
      sys.appendChild(b);
      const track = document.createElement('div');
      track.className = 'track';
      track.style.width = track.style.height = (d.radius * 2) + '%';
      sys.insertBefore(track, sys.firstChild);
      planets.push({ el: b, d, angle: d.phase });
      b.addEventListener('click', () => select(i, true));
      b.addEventListener('mouseenter', () => { paused = true; });
      b.addEventListener('mouseleave', () => { paused = false; });
      b.addEventListener('focus', () => { paused = true; });
      b.addEventListener('blur', () => { paused = false; });
    });
    const narrow = () => window.matchMedia('(max-width: 960px)').matches;
    let paused = false, current = -1, holdT = null;
    function select(i, byUser) {
      if (byUser && touch) { // on touch there is no hover: hold the orbit still for a moment after a tap
        paused = true; clearTimeout(holdT); holdT = setTimeout(() => { paused = false; }, 5000);
      }
      if (byUser && narrow()) setTimeout(() => panel.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }), 120);
      current = i;
      const d = data[i];
      planets.forEach((p, j) => p.el.classList.toggle('active', j === i));
      panel.style.setProperty('--c', d.color);
      panel.classList.remove('swap'); void panel.offsetWidth; panel.classList.add('swap');
      panel.innerHTML = `
        <p class="kicker">Research orbit ${String(i + 1).padStart(2, '0')} / ${String(data.length).padStart(2, '0')}</p>
        <h3>${d.name}</h3>
        <p>${d.blurb}</p>
        <ul>${d.items.map(it => `<li><a href="${it.href}"${/^https?:/.test(it.href) ? ' target="_blank" rel="noopener"' : ''}><span class="t">${it.type}</span><span>${it.title}</span><i class="fas fa-arrow-right"></i></a></li>`).join('')}</ul>`;
    }
    function place() {
      const W = sys.clientWidth;
      planets.forEach(p => {
        const r = p.d.radius / 100 * W;
        const x = W / 2 + Math.cos(p.angle) * r, y = W / 2 + Math.sin(p.angle) * r;
        p.el.style.transform = `translate(${x}px, ${y}px)`;
      });
    }
    let last = performance.now();
    function loop(t) {
      const dt = Math.min(50, t - last); last = t;
      if (!paused && !reduceMotion) planets.forEach(p => { p.angle += dt * p.d.speed * (touch ? 0.00004 : 0.00006); });
      place();
      requestAnimationFrame(loop);
    }
    addEventListener('resize', place);
    select(0);
    requestAnimationFrame(loop);
  }

  /* ---------- Article: TOC, numbering ---------- */
  function article() {
    const prose = $('.prose');
    if (!prose) return;
    const hs = $$('h2', prose);
    const toc = $('.toc ol');
    hs.forEach((h, i) => {
      if (!h.id) h.id = 's-' + (i + 1) + '-' + h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
      h.dataset.n = String(i + 1).padStart(2, '0');
      if (toc) { const li = document.createElement('li'); li.innerHTML = `<a href="#${h.id}">${h.textContent}</a>`; toc.appendChild(li); }
    });
    if (!toc || !hs.length) { const t = $('.toc'); t && (t.style.visibility = 'hidden'); return; }
    const links = $$('a', toc);
    const onScroll = () => {
      let idx = 0;
      hs.forEach((h, i) => { if (h.getBoundingClientRect().top < innerHeight * .3) idx = i; });
      links.forEach((a, i) => a.classList.toggle('current', i === idx));
    };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  /* ---------- Tardigrade easter egg ---------- */
  function tardigrade() {
    const t = $('.tardigrade'), fact = $('.tardi-fact');
    if (!t || !fact) return;
    const facts = JSON.parse(fact.dataset.facts);
    const SAYS = '<span class="says">THE TARDIGRADE SAYS</span><q>I am going for a research proposal with my scientist.</q>';
    let i = 0, showing = null;
    const hide = () => { fact.classList.remove('show'); t.classList.remove('caught'); showing = null; };
    const show = (html, ms) => {
      fact.innerHTML = html; showing = html;
      fact.classList.add('show'); t.classList.add('caught'); // he stops crawling while he talks
      clearTimeout(fact._h); if (ms) fact._h = setTimeout(hide, ms);
    };
    // mouse: his message appears the moment the cursor reaches him, and stays while you hover
    t.addEventListener('mouseenter', () => { if (showing !== SAYS && !showing) show(SAYS, 0); });
    t.addEventListener('mouseleave', () => { if (showing === SAYS) { clearTimeout(fact._h); fact._h = setTimeout(hide, 900); } });
    t.addEventListener('focus', () => { if (!showing) show(SAYS, 0); });
    t.addEventListener('blur', () => { if (showing === SAYS) hide(); });
    // click / tap: cycle the facts (on touch screens, where there is no hover, the first tap shows his message)
    const lines = touch ? [SAYS].concat(facts) : facts;
    t.addEventListener('click', () => { show(lines[i % lines.length], 6500); i++; });
  }


  /* ---------- Capt. Rishi: the rocket-riding navigation mascot ---------- */
  function mascot() {
    const navLinks = $$('.nav-links a');
    const brand = $('.brand');
    if (!navLinks.length || !brand || $('.mascot')) return;
    const cv = $('.nav-cv');
    const ICONS = { 'Home': 'fa-house', 'Projects': 'fa-flask', 'Publications': 'fa-book-open', 'Presentations': 'fa-person-chalkboard', 'Workshops & Courses': 'fa-graduation-cap', 'Skills': 'fa-toolbox', 'Blog': 'fa-pen-nib' };
    const TIPS = {
      'Home': 'Welcome aboard! Click a planet in the research orbit — every world links to real papers and projects.',
      'Projects': 'Each card here is a mission log. Filters up top, full stories one click in.',
      'Publications': 'Hit “Cite” on any paper and the citation lands on your clipboard.',
      'Presentations': 'Click any poster to see it full size — the filters sort orals from posters.',
      'Workshops & Courses': 'Two tabs here: bench workshops, and the courses that sent me to “Mars”.',
      'Skills': 'Tap a skill to unfold it, or open the full toolkit pages below each column.',
      'Blog': 'A new post lands every two months. Filter by topic or just wander.',
    };
    const activeEl = $('.nav-links a.active');
    const page = activeEl ? activeEl.textContent.trim() : '';
    let tip = TIPS[page] || 'I can fly you anywhere on this site — pick a destination.';
    if ($('.article-layout')) tip = 'Deep in a log entry! Use “On this page” to hop between sections, or I can fly you somewhere else.';
    if (touch) tip = tip.replace(/\bClick\b/g, 'Tap').replace(/\bclick\b/g, 'tap');

    const AVATAR = `
<svg viewBox="0 0 190 170" aria-hidden="true">
 <circle cx="20" cy="36" r="2.6" fill="#ffd166"><animate attributeName="opacity" values="1;.2;1" dur="2.2s" repeatCount="indefinite"/></circle>
 <circle cx="176" cy="48" r="2.2" fill="#4cc9f0"><animate attributeName="opacity" values=".3;1;.3" dur="2.8s" repeatCount="indefinite"/></circle>
 <path d="M22 112l3 6 6 3-6 3-3 6-3-6-6-3 6-3z" fill="#9b72ff" opacity=".9"><animate attributeName="opacity" values=".9;.3;.9" dur="3.4s" repeatCount="indefinite"/></path>
 <g class="rkt">
  <path d="M16 118c-3-34 38-50 82-50 44 0 76 14 78 40 2 26-28 38-80 38-50 0-77-6-80-28z" fill="#1f8a63" stroke="#3ddc97" stroke-width="5" stroke-linejoin="round"/>
  <g stroke="#0b1226" stroke-width="5" fill="none" stroke-linecap="round">
   <path class="tleg" d="M44 132v20m-8 0h16"/>
   <path class="tleg" d="M76 138v16m-7 0h14"/>
   <path class="tleg" d="M108 138v16m-7 0h14"/>
   <path class="tleg" d="M138 132v20m-8 0h16"/>
  </g>
  <path d="M58 72v72M96 68v78M134 72v70" stroke="#3ddc97" stroke-width="3.5" opacity=".35"/>
  <circle cx="156" cy="96" r="4.6" fill="#0b1226"/>
  <path d="M160 110q9 2 9 10" stroke="#0b1226" stroke-width="4" fill="none" stroke-linecap="round"/>
  <g>
   <rect x="62" y="84" width="11" height="17" rx="5.5" fill="#f2f6ff" stroke="#0b1226" stroke-width="4"/>
   <rect x="92" y="84" width="11" height="17" rx="5.5" fill="#f2f6ff" stroke="#0b1226" stroke-width="4"/>
   <rect x="60" y="46" width="46" height="34" rx="13" fill="#f2f6ff" stroke="#0b1226" stroke-width="5"/>
   <rect x="71" y="52" width="24" height="19" rx="4" fill="#1b3a66" stroke="#0b1226" stroke-width="3"/>
   <path d="M78 52v19M88 52v19" stroke="#4cc9f0" stroke-width="2.4"/>
   <path d="M71 58h24M71 65h24" stroke="#8fb7ff" stroke-width="2"/>
   <circle cx="54" cy="68" r="7.5" fill="#f2f6ff" stroke="#0b1226" stroke-width="4"/>
   <g class="arm"><circle cx="112" cy="58" r="7.5" fill="#f2f6ff" stroke="#0b1226" stroke-width="4"/></g>
   <g transform="translate(83 14) scale(.74) translate(-85 -54)">
    <circle cx="85" cy="54" r="36" fill="rgba(140,200,255,.14)" stroke="#e6edff" stroke-width="4"/>
    <circle cx="85" cy="57" r="27" fill="#b5713f" stroke="#0b1226" stroke-width="3.5"/>
    <path d="M59 51c-1-17 11-27 26-27s27 10 26 27c-4-6-7-9-12-10 2 3 2 6-1 8-4-3-5-6-6-10-3 5-7 9-13 10 1-3 2-6 4-8-8 1-17 4-24 10z" fill="#241d1c"/>
    <path d="M100 33c4 2 7 5 9 9" stroke="#7c2f2a" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M62 65c2 13 11 20 23 20s21-7 23-20" stroke="#241d1c" stroke-width="11" fill="none" stroke-linecap="round"/>
    <g fill="rgba(205,235,255,.95)" stroke="#10141f" stroke-width="3">
     <rect x="63" y="49" width="18" height="14" rx="4"/><rect x="89" y="49" width="18" height="14" rx="4"/>
    </g>
    <path d="M81 56h8" stroke="#10141f" stroke-width="3"/>
    <circle class="pupil" cx="72" cy="56.5" r="2.7" fill="#10141f"/><circle class="pupil" cx="98" cy="56.5" r="2.7" fill="#10141f"/>
    <path d="M78 72q7 5 14 0" stroke="#ffb38a" stroke-width="3.2" fill="none" stroke-linecap="round"/>
    <path d="M108 36l8-8" stroke="#e6edff" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="119" cy="25" r="4" fill="#ffd166" stroke="#0b1226" stroke-width="3"><animate attributeName="opacity" values="1;.35;1" dur="1.4s" repeatCount="indefinite"/></circle>
    <path d="M66 36c3 5 3 10 1.5 13" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="2.5" stroke-linecap="round"/>
   </g>
  </g>
 </g>
</svg>`;

    const links = navLinks.map(a => {
      const name = a.textContent.trim();
      const cur = a.classList.contains('active');
      return `<a href="${a.getAttribute('href')}"${cur ? ' class="current" aria-current="page"' : ''}><i class="fas ${ICONS[name] || 'fa-circle'}" aria-hidden="true"></i>${name}</a>`;
    }).join('');
    const cvHref = cv ? cv.getAttribute('href') : null;

    const root = document.createElement('div');
    root.className = 'mascot';
    root.dataset.open = 'false';
    root.innerHTML = `
<div class="mascot-bubble" role="dialog" aria-label="Navigation helper">
  <div class="mascot-head"><span class="who">CAPT. RISHI · NAV UNIT</span><button class="mascot-x" aria-label="Close">×</button></div>
  <p class="mascot-tip">${tip}</p>
  <nav aria-label="Quick navigation">${links}</nav>
  <div class="mascot-actions">
    <button class="mini-btn" data-top><i class="fas fa-arrow-up"></i> Top</button>
    <button class="mini-btn" data-quip><i class="fas fa-lightbulb"></i> Surprise me</button>
    ${cvHref ? `<a class="mini-btn" href="${cvHref}" download><i class="fas fa-download"></i> CV</a>` : ''}
  </div>
</div>
<button class="mascot-btn" aria-expanded="false" aria-label="Open navigation helper" title="Need a lift?">${AVATAR}</button>`;
    document.body.appendChild(root);

    const btn = $('.mascot-btn', root), bubble = $('.mascot-bubble', root);
    let greetTimer = null;
    const setOpen = open => {
      root.dataset.open = open;
      btn.setAttribute('aria-expanded', open);
      if (!open) clearTimeout(greetTimer);
    };
    btn.addEventListener('click', () => setOpen(root.dataset.open !== 'true'));
    $('.mascot-x', root).addEventListener('click', () => { setOpen(false); btn.focus(); });
    document.addEventListener('click', e => { if (root.dataset.open === 'true' && !root.contains(e.target)) setOpen(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && root.dataset.open === 'true') { setOpen(false); btn.focus(); } });
    $('[data-top]', root).addEventListener('click', () => { setOpen(false); scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); });
    $('[data-quip]', root).addEventListener('click', () => { setOpen(false); nextQuip(true); });

    // questions & facts: Capt. Rishi quizzes the reader on every page
    const END_Q = {
      'crispr 3.html': 'If you could safely edit one gene in any organism on Earth, which would you pick — and who gets to decide?',
      'extreme 1.html': 'Would you trust microbes to mine an asteroid before any human sets foot on it?',
      'life 2.html': 'By NASA\u2019s definition, does a virus count as alive? Make your case.',
      'tardigrade 4.html': 'A dried-out tun has almost no metabolism. Alive, dead \u2014 or do we need a third word?',
      'vents 5.html': 'Place your bet: did life start in open water, or inside the pores of a rock?',
      'oceans 6.html': 'One mission budget: fly through Enceladus\u2019 plume, or drill Europa\u2019s ice. Which do you fund?',
      'analog 7.html': 'Could you live one month where nothing \u2014 water, waste, food scraps \u2014 ever leaves the building?',
      'enzymes 8.html': 'Which industry should get extremozymes first: fuels, detergents, or medicine?',
      'questions 9.html': 'What is the single best question you have ever asked in a lab \u2014 and what did it change?',
    };
    const PAGE_QUIPS = {
      'Home': [
        ['f', 'The microbes drifting around this site are modelled on bacilli \u2014 rod-shaped bacteria like the cellulase-makers Rishi isolates from mangroves.'],
        ['q', 'Five research worlds orbit one question: what are the limits of life? Which world would you explore first?'],
        ['f', 'Rishi has presented work on four continents \u2014 the counters below are all real.'],
      ],
      'Projects': [
        ['f', 'In 2007 tardigrades survived ten days exposed to open space \u2014 the first animals ever to do so.'],
        ['q', 'Five projects, three institutes, one obsession with tough microbes. Can you spot the common thread?'],
      ],
      'Publications': [
        ['f', 'Taq polymerase \u2014 the enzyme inside every PCR machine \u2014 was borrowed from a hot-spring microbe. Extremophiles already run your diagnostics.'],
        ['f', 'The Cite button copies a ready-made reference \u2014 try it on any paper.'],
        ['q', 'Which of these papers would you want to peer-review \u2014 and what would you ask the authors?'],
      ],
      'Presentations': [
        ['f', 'Every poster here is clickable \u2014 zoom in and read the real figures.'],
        ['q', 'Posters or talks \u2014 which do you think spreads science further?'],
      ],
      'Workshops & Courses': [
        ['f', 'Habitat Marte in Brazil runs Mars-analog missions where sustainability is the whole mission \u2014 Rishi served on one in 2021.'],
        ['q', 'If you could book one hands-on workshop tomorrow, what skill would you pick up?'],
      ],
      'Skills': [
        ['f', 'Wet lab, dry lab, and people skills \u2014 modern microbiology needs all three benches.'],
        ['q', 'Which toolkit would you borrow first: the pipettes, the pipelines, or the people skills?'],
      ],
      'Blog': [
        ['f', 'A new post lands every two months \u2014 the newest one teaches the five questions behind every good experiment.'],
        ['q', 'What topic should Rishi write about next? The contact page is one click away.'],
      ],
    };
    const GENERIC = [
      ['f', 'Some tardigrades tolerate radiation doses a thousand times beyond what would kill a human.'],
      ['f', 'Serpentinizing rock makes hydrogen with no sunlight needed \u2014 dinner for microbes on Earth, and maybe on Enceladus.'],
      ['q', 'If we found microbes on another world, what should we do next \u2014 study them from orbit, or bring them home?'],
      ['f', 'Mangrove sediments swing in salt, acidity and oxygen every tide \u2014 a natural bootcamp for tough enzymes.'],
    ];
    const pageFile = decodeURIComponent(location.pathname.split('/').pop() || 'index.html');
    let pool = (PAGE_QUIPS[page] || GENERIC).slice();
    if (END_Q[pageFile]) pool = pool.concat(GENERIC.slice(0, 2));
    let qi = 0, shown = 0, quipTimer = null;
    const quip = document.createElement('div');
    quip.className = 'quip'; quip.setAttribute('role', 'status');
    quip.innerHTML = '<span class="q-tag"></span><p></p>';
    root.appendChild(quip);
    function showQuip(item, sticky) {
      if (!item) return;
      $('.q-tag', quip).textContent = item[0] === 'q' ? 'CAPT. RISHI ASKS' : item[0] === 'hi' ? 'CAPT. RISHI · NAV UNIT' : 'DID YOU KNOW?';
      $('p', quip).textContent = item[1];
      quip.classList.add('show');
      clearTimeout(quip._h);
      quip._h = setTimeout(() => quip.classList.remove('show'), sticky ? 16000 : 11000);
    }
    function nextQuip(manual) {
      if (!manual && (document.hidden || root.dataset.open === 'true')) return;
      if (!manual && shown >= 3) { clearInterval(quipTimer); return; }
      showQuip(pool[qi % pool.length]); qi++; if (!manual) shown++;
    }
    quip.addEventListener('click', () => quip.classList.remove('show'));
    setTimeout(() => nextQuip(false), 22000);
    quipTimer = setInterval(() => nextQuip(false), 65000);
    // finishing a blog post earns one more question
    if (END_Q[pageFile] && $('.article-layout')) {
      let asked = false;
      addEventListener('scroll', () => {
        if (asked) return;
        const max = document.documentElement.scrollHeight - innerHeight;
        if (max > 0 && scrollY / max > .86) { asked = true; showQuip(['q', END_Q[pageFile]], true); }
      }, { passive: true });
    }

    // comet dash: he zips across the top while the page fades — no dark screen
    function travel(href) {
      if (reduceMotion) { location.href = href; return; }
      try { sessionStorage.setItem('captTravel', '1'); } catch { }
      setOpen(false);
      root.classList.add('hide');
      document.body.classList.add('leaving');
      const d = document.createElement('div');
      d.className = 'dash';
      d.setAttribute('aria-hidden', 'true');
      d.innerHTML = AVATAR;
      document.body.appendChild(d);
      setTimeout(() => { location.href = href; }, 460);
      setTimeout(() => { d.remove(); document.body.classList.remove('leaving'); root.classList.remove('hide'); }, 2200); // safety net
    }
    document.addEventListener('click', e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest('a[href]');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const href = a.getAttribute('href');
      if (!href || /^(https?:|mailto:|tel:|#)/.test(href)) return;
      e.preventDefault();
      travel(href);
    });
    // touchdown: quick pop back into the corner
    let travelled = false;
    try { travelled = sessionStorage.getItem('captTravel') === '1'; if (travelled) sessionStorage.removeItem('captTravel'); } catch { }
    if (travelled && !reduceMotion) {
      document.body.classList.add('arriving');
      root.classList.add('arrive');
      setTimeout(() => { root.classList.remove('arrive'); document.body.classList.remove('arriving'); }, 900);
    }
    addEventListener('pageshow', e => { if (e.persisted) { $$('.dash').forEach(x => x.remove()); document.body.classList.remove('leaving'); root.classList.remove('hide'); } });

    // greet once per page per tab
    let seen = false;
    try { seen = !!sessionStorage.getItem('capt:' + location.pathname); sessionStorage.setItem('capt:' + location.pathname, '1'); } catch { }
    const phone = window.matchMedia('(max-width: 720px)').matches;
    if (!seen && phone) {
      setTimeout(() => { if (root.dataset.open !== 'true') showQuip(['hi', tip]); }, 1400);
    } else if (!seen) {
      setTimeout(() => {
        if (root.dataset.open === 'true') return;
        setOpen(true);
        greetTimer = setTimeout(() => setOpen(false), 7000);
        bubble.addEventListener('pointerenter', () => clearTimeout(greetTimer), { once: true });
        bubble.addEventListener('focusin', () => clearTimeout(greetTimer), { once: true });
      }, 1400);
    }

    // boost the flame while scrolling
    let boostT = null;
    addEventListener('scroll', () => {
      root.classList.add('boost');
      clearTimeout(boostT);
      boostT = setTimeout(() => root.classList.remove('boost'), 260);
    }, { passive: true });
  }

  /* ---------- Visitor counter: Abacus (free, CORS) — counts one visit per browser session ---------- */
  function visitors() {
    const els = $$('[data-visitors]');
    if (!els.length) return;
    const API = 'https://abacus.jasoncameron.dev', NS = 'rishirajendragandhi-site', KEY = 'visitors', START = 100;
    const show = (n, live) => els.forEach(el => {
      el.textContent = Number(n).toLocaleString('en-US');
      const box = el.closest('.visitors'); if (box && live) box.classList.add('live');
    });
    let counted = false, local = START;
    try { counted = sessionStorage.getItem('rg:visited') === '1'; } catch { }
    try { local = Math.max(START, +localStorage.getItem('rg:visitors') || START); } catch { }
    const remember = n => { try { sessionStorage.setItem('rg:visited', '1'); localStorage.setItem('rg:visitors', n); } catch { } };
    const call = path => fetch(`${API}/${path}/${NS}/${KEY}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(r.status));
    call(counted ? 'get' : 'hit')
      .then(j => { show(j.value, true); remember(j.value); })
      .catch(async status => {
        if (status === 404) { // counter went missing — rebuild it from the starting value
          try { await fetch(`${API}/create/${NS}/${KEY}?initializer=${START}`); const j = await call('hit'); show(j.value, true); remember(j.value); return; } catch { }
        }
        if (!counted) { local += 1; remember(local); }
        show(local, false); // offline / blocked: a sensible number instead of a broken widget
      });
  }

  /* ---------- Year ---------- */
  function year() { $$('[data-current-year]').forEach(e => e.textContent = new Date().getFullYear()); }

  document.addEventListener('DOMContentLoaded', () => {
    starfield(); nav(); reveals(); spotlight(); lightbox(); brokenImages(); copyButtons();
    filters(); tabs(); typer(); counters(); timeline(); orbit(); article(); tardigrade(); mascot(); visitors(); year();
  });
})();
