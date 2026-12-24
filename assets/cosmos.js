/* ==========================================================================
   COSMOS — the moving parts of every page
   The menu, footer and contact details come from master.js; the looks are in cosmos.css.
   ========================================================================== */
(() => {
  const SITE = window.SITE || {};
  const ROOT = SITE.root || '', REL = SITE.rel || ''; // where the site lives, and how to get there from this page

  /* ---------- Small helpers shared by everything below ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const html = document.documentElement;
  const media = q => window.matchMedia(q).matches;
  const reduceMotion = media('(prefers-reduced-motion: reduce)');
  const touch = media('(hover: none)'); // phones & tablets: no hover, so wording and timing adapt
  html.classList.toggle('touch', touch);
  const smooth = reduceMotion ? 'auto' : 'smooth';
  const isLight = () => html.dataset.theme === 'light';
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const escRe = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const decode = t => { try { return decodeURIComponent(t); } catch { return t; } }; // a mangled link must never break the page
  // make('button', 'to-top', { 'aria-label': 'Back to top' }, '<i class="fas fa-rocket"></i>')
  const make = (tag, cls, attrs = {}, inner = '') => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    if (inner) el.innerHTML = inner;
    return el;
  };
  // enter(el) when an element scrolls into view, leave(el) when it goes; without leave it happens only once
  const watch = (els, opts, enter, leave) => {
    const io = new IntersectionObserver(list => list.forEach(({ isIntersecting, target }) => {
      if (isIntersecting) { enter(target); if (!leave) io.unobserve(target); } else if (leave) leave(target);
    }), opts);
    els.forEach(e => io.observe(e));
  };
  // one scroll listener for the whole page: everything that follows the scroll is updated together, once per frame
  const followers = []; let queued = false;
  const onScroll = (fn, now = true) => { followers.push(fn); if (now) fn(); };
  addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; followers.forEach(fn => fn()); });
  }, { passive: true });

  /* ---------- Milky Way field: dense fine stars + rare meteors ---------- */
  function starfield() {
    const c = make('canvas', '', { id: 'cosmos-canvas', 'aria-hidden': 'true' });
    document.body.prepend(make('div', 'nebula'), c);
    const ctx = c.getContext('2d');
    const COLOURS = [['226,233,255', '36,48,100'], ['255,228,180', '150,95,20'], ['168,198,255', '50,70,150']]; // at night, by day
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    let w, h, dpr, stars = null, comet = null, lastW = 0, lastH = 0;
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, innerWidth < 720 ? 1.5 : 2);
      const sameW = innerWidth === lastW, smallH = Math.abs(innerHeight - lastH) < 160;
      w = c.width = innerWidth * dpr; h = c.height = innerHeight * dpr;
      c.style.width = innerWidth + 'px'; c.style.height = innerHeight + 'px';
      lastW = innerWidth; lastH = innerHeight; drawn = 0;
      if (stars && sameW && smallH) return; // phone URL bar: keep the same sky
      stars = COLOURS.map(() => []);
      for (let n = Math.min(620, Math.floor(innerWidth * innerHeight / 2700)); n--;) {
        let x = Math.random() * w, y = Math.random() * h;
        if (Math.random() < .34) { // a third of the stars cluster loosely along the galactic band (top-right to bottom-left)
          const t = Math.random();
          x = w * (1 - t) + (Math.random() - .5) * w * .1;
          y = h * t * .9 + (Math.random() - .5) * h * .3;
        }
        const r = Math.random(), z = Math.random() * .8 + .2;
        stars[r < .8 ? 0 : r < .92 ? 1 : 2].push({
          x, y, z,
          r: (r < .86 ? Math.random() * .7 + .3 : Math.random() * 1.3 + .9) * dpr * z + .2,
          tw: Math.random() * Math.PI * 2,
          sp: .0011 * (.6 + Math.random() * 1.6)
        });
      }
    }
    let drawn = 0, drawnAt = -1;
    function frame(t) {
      if (!reduceMotion) requestAnimationFrame(frame);
      const gap = t - drawn, drifting = Math.abs(mouse.tx - mouse.x) + Math.abs(mouse.ty - mouse.y) > .004;
      // a resting sky only twinkles, so 12 pictures a second are plenty; scrolling, the mouse and meteors get every frame
      if (gap < 80 && !drifting && !comet && scrollY === drawnAt) return;
      drawn = t; drawnAt = scrollY;
      mouse.x += (mouse.tx - mouse.x) * .04; mouse.y += (mouse.ty - mouse.y) * .04;
      const light = isLight(), dim = light ? .42 : 1, top = scrollY * dpr * .12, mx = mouse.x * 10 * dpr, my = mouse.y * 10 * dpr;
      ctx.clearRect(0, 0, w, h);
      stars.forEach((group, i) => {
        ctx.fillStyle = `rgb(${COLOURS[i][+light]})`;
        for (const s of group) {
          let y = (s.y - top * s.z) % h; if (y < 0) y += h;
          ctx.globalAlpha = Math.max(.05, Math.min(1, .22 + Math.sin(t * s.sp + s.tw) * .22 + .36 * s.z)) * dim;
          ctx.beginPath(); ctx.arc(s.x + mx * s.z, y + my * s.z, s.r, 0, Math.PI * 2); ctx.fill();
        }
      });
      ctx.globalAlpha = 1;
      if (!comet && Math.random() < .00015 * Math.min(gap, 100)) {
        comet = { x: Math.random() * w * .8, y: Math.random() * h * .35, vx: (5 + Math.random() * 4) * dpr, vy: (2 + Math.random() * 2) * dpr, life: 1 };
      }
      if (comet) {
        const tailX = comet.x - comet.vx * 13, tailY = comet.y - comet.vy * 13;
        const g = ctx.createLinearGradient(comet.x, comet.y, tailX, tailY), cc = light ? '40,55,110' : '255,255,255';
        g.addColorStop(0, `rgba(${cc},${comet.life * (light ? .5 : .9)})`); g.addColorStop(1, `rgba(${cc},0)`);
        ctx.strokeStyle = g; ctx.lineWidth = 1.3 * dpr;
        ctx.beginPath(); ctx.moveTo(comet.x, comet.y); ctx.lineTo(tailX, tailY); ctx.stroke();
        comet.x += comet.vx; comet.y += comet.vy; comet.life -= .013;
        if (comet.life <= 0) comet = null;
      }
    }
    const redraw = () => { if (reduceMotion) requestAnimationFrame(frame); }; // without motion the sky is a still picture
    addEventListener('resize', () => { resize(); redraw(); });
    document.addEventListener('themechange', () => { drawn = 0; redraw(); });
    addEventListener('pointermove', e => { mouse.tx = e.clientX / innerWidth - .5; mouse.ty = e.clientY / innerHeight - .5; }, { passive: true });
    resize();
    requestAnimationFrame(frame);
  }

  /* ---------- Menu button, reading progress, back to top ---------- */
  function nav() {
    const bar = make('div', 'progress'), menu = $('.site-nav'), toggle = $('.nav-toggle');
    const top = make('button', 'to-top', { 'aria-label': 'Back to top' }, '<i class="fas fa-rocket"></i>');
    document.body.append(bar, top);
    top.addEventListener('click', () => {
      if (!reduceMotion) { top.classList.add('launch'); setTimeout(() => top.classList.remove('launch', 'show'), 1000); }
      scrollTo({ top: 0, behavior: smooth });
    });
    onScroll(() => {
      const max = html.scrollHeight - innerHeight;
      bar.style.width = (max > 0 ? scrollY / max * 100 : 0) + '%';
      if (menu) menu.classList.toggle('scrolled', scrollY > 10);
      if (!top.classList.contains('launch')) top.classList.toggle('show', scrollY > 700);
    });
    if (toggle) toggle.addEventListener('click', () => toggle.setAttribute('aria-expanded', document.body.classList.toggle('nav-open')));
    $$('.nav-links a').forEach(a => a.addEventListener('click', () => document.body.classList.remove('nav-open')));
  }

  /* ---------- Reveal on scroll ---------- */
  function reveals() {
    const els = $$('.reveal'), show = e => e.classList.add('in');
    if (reduceMotion) els.forEach(show); else watch(els, { rootMargin: '0px 0px -8% 0px', threshold: .05 }, show);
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
    const pics = $$('[data-zoom]');
    if (!pics.length) return;
    const box = make('div', 'lightbox', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Image viewer' },
      '<button class="icon-btn close" aria-label="Close"><i class="fas fa-xmark"></i></button><img alt=""><video muted loop playsinline hidden></video><div class="cap"></div>');
    document.body.append(box);
    const big = $('img', box), vid = $('video', box), cap = $('.cap', box);
    let last = null;
    const close = () => { box.classList.remove('open'); vid.pause(); if (last) last.focus(); };
    pics.forEach(pic => {
      pic.tabIndex = 0;
      const open = () => {
        last = pic;
        const isVid = pic.tagName === 'VIDEO', label = pic.alt || pic.getAttribute('aria-label') || '', src = pic.currentSrc || pic.src;
        big.hidden = isVid; vid.hidden = !isVid;
        if (isVid) { vid.src = src; vid.setAttribute('aria-label', label); vid.play().catch(() => { }); }
        else { big.src = src; big.alt = label; }
        cap.textContent = pic.dataset.caption || label;
        box.classList.add('open'); $('.close', box).focus();
      };
      pic.addEventListener('click', open);
      pic.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    });
    box.addEventListener('click', e => { if (e.target === box || e.target.closest('.close')) close(); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && box.classList.contains('open')) close(); });
  }

  /* ---------- Hide figures whose image is missing ---------- */
  function brokenImages() {
    $$('.prose figure img, .mission-media img, .talk-media img, .post-media img, video.gifv').forEach(img => {
      const hide = () => { const f = img.closest('figure'); if (f) f.style.display = 'none'; else img.style.opacity = 0; };
      if (img.tagName === 'IMG' && img.complete && img.naturalWidth === 0) hide(); else img.addEventListener('error', hide);
    });
  }

  /* ---------- Former GIFs, now small looping videos: play only while on screen ---------- */
  function gifVideos() {
    if (reduceMotion) return; // keep the still poster; a click opens it in the viewer
    watch($$('video.gifv'), { threshold: .25 }, v => v.play().catch(() => { }), v => v.pause());
  }

  /* ---------- Toast + copy ---------- */
  function toast(msg) {
    let t = $('.toast');
    if (!t) { t = make('div', 'toast', { role: 'status' }); document.body.append(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2200);
  }
  async function copy(text, msg) {
    try { await navigator.clipboard.writeText(text); }
    catch { const ta = make('textarea'); ta.value = text; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
    toast(msg);
  }
  function copyButtons() {
    $$('[data-copy]').forEach(b => b.addEventListener('click', () => copy(b.dataset.copy, b.dataset.copyMsg || 'Copied to clipboard')));
  }

  /* ---------- Filter buttons + search box above a list ----------
     Scope: [data-filter-scope]; items: [data-item], with the words to highlight in [data-hl].
     Buttons: [data-filter="value"] inside [data-filter-group="key"]; key matches the item's data-<key>.
     Search: input[data-search]. Count: [data-count]. Empty: [data-empty]. */
  function filters() {
    $$('[data-filter-scope]').forEach(scope => {
      const items = $$('[data-item]', scope), search = $('[data-search]', scope), count = $('[data-count]', scope), empty = $('[data-empty]', scope);
      const state = {};
      const original = new Map($$('[data-item] [data-hl]', scope).map(n => [n, n.innerHTML]));
      let marked = false;
      const highlight = (n, re) => {
        const walker = document.createTreeWalker(n, NodeFilter.SHOW_TEXT), nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        nodes.forEach(tn => { // every other piece of the split is a match
          const bits = tn.nodeValue.split(re);
          if (bits.length > 1) tn.replaceWith(...bits.map((b, i) => { if (i % 2 === 0) return b; const m = make('mark'); m.textContent = b; return m; }));
        });
      };
      function apply() {
        const q = search ? search.value.trim().toLowerCase() : '', re = q.length > 1 ? new RegExp(`(${escRe(q)})`, 'gi') : null;
        let shown = 0;
        if (marked) original.forEach((was, n) => { n.innerHTML = was; });
        marked = !!re;
        items.forEach(it => {
          const ok = Object.entries(state).every(([k, v]) => v === 'all' || (it.dataset[k] || '').split('|').includes(v)) && (!q || it.textContent.toLowerCase().includes(q));
          it.classList.toggle('is-hidden', !ok);
          if (ok) { shown++; if (re) $$('[data-hl]', it).forEach(n => highlight(n, re)); }
        });
        if (count) count.textContent = `${shown} of ${items.length}`;
        if (empty) empty.classList.toggle('is-hidden', shown !== 0);
      }
      $$('[data-filter-group]', scope).forEach(g => {
        const key = g.dataset.filterGroup, buttons = $$('[data-filter]', g); state[key] = 'all';
        buttons.forEach(b => b.addEventListener('click', () => {
          buttons.forEach(x => x.setAttribute('aria-pressed', x === b));
          state[key] = b.dataset.filter; apply();
        }));
      });
      if (search) search.addEventListener('input', apply);
      apply();
    });
  }

  /* ---------- Tabs ---------- */
  function tabs() {
    $$('[role="tablist"]').forEach(list => {
      const all = $$('[role="tab"]', list), panel = t => document.getElementById(t.getAttribute('aria-controls'));
      const select = tab => {
        all.forEach(t => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; panel(t).hidden = !on; });
        $$('.reveal', panel(tab)).forEach(e => e.classList.add('in'));
      };
      // deep link: #panel-id or #element-inside-a-panel opens that tab
      const target = document.getElementById(decode(location.hash.slice(1)));
      const tab = target && all.find(t => panel(t).contains(target));
      if (tab) { select(tab); setTimeout(() => target.scrollIntoView(), 60); }
      all.forEach((t, i) => {
        t.addEventListener('click', () => select(t));
        t.addEventListener('keydown', e => {
          const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
          if (step) { const n = all[(i + step + all.length) % all.length]; n.focus(); select(n); }
        });
      });
    });
  }

  /* ---------- Typewriter ---------- */
  function typer() {
    const el = $('[data-typer]');
    if (!el) return;
    const words = JSON.parse(el.dataset.typer), out = $('.txt', el);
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
    watch($$('[data-count-to]'), { threshold: .5 }, el => {
      const to = +el.dataset.countTo, suffix = el.dataset.suffix || '';
      if (reduceMotion) { el.textContent = to + suffix; return; }
      const t0 = performance.now();
      (function step(t) {
        const p = Math.min(1, (t - t0) / 1400);
        el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))) + suffix;
        if (p < 1) requestAnimationFrame(step);
      })(t0);
    });
  }

  /* ---------- Timeline beam ---------- */
  function timeline() {
    const tl = $('.timeline');
    if (!tl) return;
    const beam = $('.beam', tl), items = $$('.tl-item', tl);
    onScroll(() => {
      const mid = innerHeight * .6, r = tl.getBoundingClientRect(), lit = items.map(it => it.getBoundingClientRect().top < mid);
      beam.style.setProperty('--fill', Math.max(0, Math.min(1, (mid - r.top) / r.height)) * 100 + '%');
      items.forEach((it, i) => it.classList.toggle('lit', lit[i]));
    });
  }

  /* ---------- Research orbit ---------- */
  function orbit() {
    const sys = $('.orbit-system');
    if (!sys) return;
    const data = JSON.parse($('#orbit-data').textContent), panel = $('.orbit-panel'), two = n => String(n).padStart(2, '0');
    let paused = false, holdT = null, turning = false, last = 0, W = sys.clientWidth;
    const planets = data.map((d, i) => {
      const el = make('button', 'planet', { 'aria-label': d.name }, `<span class="in">${d.short}</span>`), track = make('div', 'track');
      el.style.setProperty('--c', d.color);
      el.style.setProperty('--size', d.size + 'px');
      if (d.labelScale) el.style.setProperty('--ls', d.labelScale);
      track.style.width = track.style.height = (d.radius * 2) + '%';
      sys.prepend(track); sys.append(el);
      el.addEventListener('click', () => select(i, true));
      ['mouseenter', 'focus'].forEach(ev => el.addEventListener(ev, () => { paused = true; }));
      ['mouseleave', 'blur'].forEach(ev => el.addEventListener(ev, () => { paused = false; }));
      return { el, d, angle: d.phase };
    });
    function select(i, byUser) {
      if (byUser && touch) { // on touch there is no hover: hold the orbit still for a moment after a tap
        paused = true; clearTimeout(holdT); holdT = setTimeout(() => { paused = false; }, 5000);
      }
      if (byUser && media('(max-width: 960px)')) setTimeout(() => panel.scrollIntoView({ behavior: smooth, block: 'start' }), 120);
      const d = data[i];
      planets.forEach((p, j) => p.el.classList.toggle('active', j === i));
      panel.style.setProperty('--c', d.color);
      panel.classList.remove('swap'); void panel.offsetWidth; panel.classList.add('swap');
      panel.innerHTML = `
        <p class="kicker">Research orbit ${two(i + 1)} / ${two(data.length)}</p>
        <h3>${d.name}</h3>
        <p>${d.blurb}</p>
        <ul>${d.items.map(it => `<li><a href="${it.href}"${/^https?:/.test(it.href) ? ' target="_blank" rel="noopener"' : ''}><span class="t">${it.type}</span><span>${it.title}</span><i class="fas fa-arrow-right"></i></a></li>`).join('')}</ul>`;
    }
    const place = () => planets.forEach(({ el, d, angle }) => {
      const r = d.radius / 100 * W;
      el.style.transform = `translate(${W / 2 + Math.cos(angle) * r}px, ${W / 2 + Math.sin(angle) * r}px)`;
    });
    function turn(t) {
      if (!turning) return;
      const dt = Math.min(50, t - last); last = t;
      if (!paused) { planets.forEach(p => { p.angle += dt * p.d.speed * (touch ? 0.00004 : 0.00006); }); place(); }
      requestAnimationFrame(turn);
    }
    new ResizeObserver(() => { W = sys.clientWidth; place(); }).observe(sys);
    select(0);
    // the planets only travel while someone can see them
    if (!reduceMotion) watch([sys], {}, () => { turning = true; last = performance.now(); requestAnimationFrame(turn); }, () => { turning = false; });
  }

  /* ---------- Article: numbered sections + "On this page" list ---------- */
  function article() {
    const prose = $('.prose');
    if (!prose) return;
    const hs = $$('h2', prose), box = $('.toc'), toc = $('.toc ol');
    hs.forEach((h, i) => {
      if (!h.id) h.id = 's-' + (i + 1) + '-' + h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
      h.dataset.n = String(i + 1).padStart(2, '0');
      if (toc) toc.append(make('li', '', {}, `<a href="#${h.id}">${esc(h.textContent)}</a>`));
    });
    if (!toc || !hs.length) { if (box) box.style.visibility = 'hidden'; return; }
    const links = $$('a', toc);
    onScroll(() => {
      const now = Math.max(0, hs.filter(h => h.getBoundingClientRect().top < innerHeight * .3).length - 1);
      links.forEach((a, i) => a.classList.toggle('current', i === now));
    });
  }

  /* ---------- Tardigrade easter egg (its facts are in master.js) ---------- */
  function tardigrade() {
    const t = $('.tardigrade'), fact = $('.tardi-fact');
    if (!t || !fact) return;
    const SAYS = '<span class="says">THE TARDIGRADE SAYS</span><q>I am going for a research proposal with my scientist.</q>';
    let i = 0, showing = null;
    const hide = () => { fact.classList.remove('show'); t.classList.remove('caught'); showing = null; };
    const show = (msg, ms) => {
      fact.innerHTML = msg; showing = msg;
      fact.classList.add('show'); t.classList.add('caught'); // he stops crawling while he talks
      clearTimeout(fact._h); if (ms) fact._h = setTimeout(hide, ms);
    };
    // mouse: his message appears the moment the cursor reaches him, and stays while you hover
    ['mouseenter', 'focus'].forEach(ev => t.addEventListener(ev, () => { if (!showing) show(SAYS, 0); }));
    t.addEventListener('mouseleave', () => { if (showing === SAYS) { clearTimeout(fact._h); fact._h = setTimeout(hide, 900); } });
    t.addEventListener('blur', () => { if (showing === SAYS) hide(); });
    // click / tap: cycle the facts (on touch screens, where there is no hover, the first tap shows his message)
    const lines = (touch ? [SAYS] : []).concat(SITE.facts || []);
    t.addEventListener('click', () => { show(lines[i % lines.length], 6500); i++; });
    watch([t.parentElement], {}, () => t.classList.remove('asleep'), () => t.classList.add('asleep')); // he only walks while the footer is on screen
  }

  /* ---------- Capt. Rishi: the tardigrade-riding guide ---------- */
  function mascot() {
    if (!SITE.menu || $('.mascot')) return;
    const page = SITE.here || ''; // the menu item this page belongs to; empty on the 404 page and the game
    const TIPS = {
      'Home': 'Welcome aboard! Click a planet in the research orbit — every world links to real papers and projects.',
      'Projects': 'Each card here is a mission log. Filters up top, full stories one click in.',
      'Publications': 'Hit “Cite” on any paper and the citation lands on your clipboard.',
      'Presentations': 'Click any poster to see it full size — the filters sort orals from posters.',
      'Workshops & Courses': 'Two tabs here: bench workshops, and the courses that sent me to “Mars”.',
      'Skills': 'Tap a skill to unfold it, or open the full toolkit pages below each column.',
      'Blog': 'Field notes from the bench and beyond. Filter by topic or just wander.',
    };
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

    $$('[data-avatar]').forEach(el => { el.innerHTML = AVATAR; });

    const links = SITE.menu.map(m => `<a href="${REL + m.page}"${m.name === page ? ' class="current" aria-current="page"' : ''}><i class="fas ${m.icon}" aria-hidden="true"></i>${esc(m.name)}</a>`).join('');
    const root = make('div', 'mascot', { 'data-open': 'false' }, `
<div class="mascot-bubble" role="dialog" aria-label="Navigation helper">
  <div class="mascot-head"><span class="who">CAPT. RISHI · NAV UNIT</span><button class="mascot-x" aria-label="Close">×</button></div>
  <p class="mascot-tip">${tip}</p>
  <nav aria-label="Quick navigation">${links}</nav>
  <div class="mascot-actions">
    <button class="mini-btn" data-top><i class="fas fa-arrow-up"></i> Top</button>
    <button class="mini-btn" data-quip><i class="fas fa-lightbulb"></i> Surprise me</button>
    <button class="mini-btn" data-search-open><i class="fas fa-magnifying-glass"></i> Search</button>
    <a class="mini-btn" href="${REL + SITE.cv}" download><i class="fas fa-download"></i> CV</a>
  </div>
</div>
<button class="mascot-btn" aria-expanded="false" aria-label="Open navigation helper" title="Need a lift?">${AVATAR}</button>`);
    document.body.append(root);

    const btn = $('.mascot-btn', root), bubble = $('.mascot-bubble', root), isOpen = () => root.dataset.open === 'true';
    let greetTimer = null;
    const setOpen = open => {
      root.dataset.open = open;
      btn.setAttribute('aria-expanded', open);
      if (!open) clearTimeout(greetTimer);
    };
    btn.addEventListener('click', () => setOpen(!isOpen()));
    $('.mascot-x', root).addEventListener('click', () => { setOpen(false); btn.focus(); });
    document.addEventListener('click', e => { if (isOpen() && !root.contains(e.target)) setOpen(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { setOpen(false); btn.focus(); } });
    const action = (name, then) => $(`[data-${name}]`, root).addEventListener('click', () => { setOpen(false); if (then) then(); });
    action('top', () => scrollTo({ top: 0, behavior: smooth }));
    action('quip', () => nextQuip(true));
    action('search-open');

    // questions & facts: Capt. Rishi quizzes the reader on every page ('f' = fact, 'q' = question)
    const END_Q = { // one extra question at the end of each blog post, by file name
      'crispr 3.html': 'If you could safely edit one gene in any organism on Earth, which would you pick — and who gets to decide?',
      'extreme 1.html': 'Would you trust microbes to mine an asteroid before any human sets foot on it?',
      'life 2.html': 'By NASA’s definition, does a virus count as alive? Make your case.',
      'tardigrade 4.html': 'A dried-out tun has almost no metabolism. Alive, dead — or do we need a third word?',
      'vents 5.html': 'Place your bet: did life start in open water, or inside the pores of a rock?',
      'oceans 6.html': 'One mission budget: fly through Enceladus’ plume, or drill Europa’s ice. Which do you fund?',
      'analog 7.html': 'Could you live one month where nothing — water, waste, food scraps — ever leaves the building?',
      'enzymes 8.html': 'Which industry should get extremozymes first: fuels, detergents, or medicine?',
      'questions 9.html': 'What is the single best question you have ever asked in a lab — and what did it change?',
      'piezophiles 10.html': 'Which is harder to recreate in a lab: the heat of a vent or the pressure of a trench?',
    };
    const PAGE_QUIPS = {
      'Home': [
        ['f', 'One of the cellulase-makers Rishi isolated from Goa’s mangroves is Bacillus subtilis, a rod-shaped bacterium that also lives in ordinary garden soil.'],
        ['q', 'Five research worlds orbit one question: what are the limits of life? Which world would you explore first?'],
        ['f', 'Rishi has presented his work at meetings in four countries — the counters below are all real.'],
        ['q', 'Know a lab that hunts extremophiles or tough enzymes? Rishi is looking for a postdoc from early 2027 — the details are right under his name.'],
      ],
      'Projects': [
        ['f', 'In 2007 tardigrades survived ten days exposed to open space — the first animals ever to do so.'],
        ['q', 'Three institutes, many projects, one obsession with tough microbes. Can you spot the common thread?'],
      ],
      'Publications': [
        ['f', 'Taq polymerase — the enzyme inside every PCR machine — was borrowed from a hot-spring microbe. Extremophiles already run your diagnostics.'],
        ['f', 'The Cite button copies a ready-made reference — try it on any paper.'],
        ['q', 'Which of these papers would you want to peer-review — and what would you ask the authors?'],
      ],
      'Presentations': [
        ['f', 'Every poster here is clickable — zoom in and read the real figures.'],
        ['q', 'Posters or talks — which do you think spreads science further?'],
      ],
      'Workshops & Courses': [
        ['f', 'Habitat Marte in Brazil runs Mars-analog missions where sustainability is the whole mission — Rishi served on one in 2021.'],
        ['q', 'If you could book one hands-on workshop tomorrow, what skill would you pick up?'],
      ],
      'Skills': [
        ['f', 'Wet lab, dry lab, and people skills — modern microbiology needs all three benches.'],
        ['q', 'Which toolkit would you borrow first: the pipettes, the pipelines, or the people skills?'],
      ],
      'Blog': [
        ['q', 'What topic should Rishi write about next? The contact page is one click away.'],
      ],
    };
    const GENERIC = [
      ['f', 'Some tardigrades tolerate radiation doses a thousand times beyond what would kill a human.'],
      ['f', 'Serpentinizing rock makes hydrogen with no sunlight needed — dinner for microbes on Earth, and maybe on Enceladus.'],
      ['q', 'If we found microbes on another world, what should we do next — study them from orbit, or bring them home?'],
      ['f', 'Mangrove sediments swing in salt, acidity and oxygen every tide — a natural bootcamp for tough enzymes.'],
    ];
    const endQ = END_Q[decode(location.pathname.split('/').pop())];
    const newest = page === 'Blog' && $('.posts .post h3');
    const pool = (PAGE_QUIPS[page] || GENERIC).concat(endQ ? GENERIC.slice(0, 2) : [], newest ? [['f', `Fresh from the field journal: “${newest.textContent.trim()}”.`]] : []);
    let qi = 0, shown = 0, quipTimer = null;
    const quip = make('div', 'quip', { role: 'status' }, '<span class="q-tag"></span><p></p>');
    root.append(quip);
    const TAGS = { q: 'CAPT. RISHI ASKS', hi: 'CAPT. RISHI · NAV UNIT', f: 'DID YOU KNOW?' };
    function showQuip([kind, words], ms = 11000) {
      $('.q-tag', quip).textContent = TAGS[kind];
      $('p', quip).textContent = words;
      quip.classList.add('show');
      clearTimeout(quip._h);
      quip._h = setTimeout(() => quip.classList.remove('show'), ms);
    }
    function nextQuip(manual) {
      if (!manual) {
        if (document.hidden || isOpen()) return;
        if (shown++ >= 3) { clearInterval(quipTimer); return; }
      }
      showQuip(pool[qi++ % pool.length]);
    }
    quip.addEventListener('click', () => quip.classList.remove('show'));
    setTimeout(() => nextQuip(false), 22000);
    quipTimer = setInterval(() => nextQuip(false), 65000);
    // finishing a blog post earns one more question
    let asked = !endQ || !$('.article-layout');
    onScroll(() => {
      if (asked) return;
      const max = html.scrollHeight - innerHeight;
      if (max > 0 && scrollY / max > .86) { asked = true; showQuip(['q', endQ], 16000); }
    }, false);

    // comet dash: he zips across the top while the page fades — no dark screen
    const body = document.body;
    function travel(href) {
      if (reduceMotion) { location.href = href; return; }
      try { sessionStorage.setItem('captTravel', '1'); } catch { }
      setOpen(false);
      root.classList.add('hide');
      body.classList.add('leaving');
      const d = make('div', 'dash', { 'aria-hidden': 'true' }, AVATAR);
      body.append(d);
      setTimeout(() => { location.href = href; }, 460);
      setTimeout(() => { d.remove(); body.classList.remove('leaving'); root.classList.remove('hide'); }, 2200); // safety net
    }
    document.addEventListener('click', e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest('a[href]');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const href = a.getAttribute('href');
      if (/^(https?:|mailto:|tel:|#|blob:)/.test(href) || !/\.html(#.*)?$/i.test(href)) return;
      const same = x => x.replace(/index\.html$/, '');
      if (a.hash && same(a.pathname) === same(location.pathname)) return; // a section of this same page: let the browser scroll
      e.preventDefault();
      travel(href);
    });
    // touchdown: quick pop back into the corner
    let travelled = false;
    try { travelled = sessionStorage.getItem('captTravel') === '1'; sessionStorage.removeItem('captTravel'); } catch { }
    if (travelled && !reduceMotion) {
      body.classList.add('arriving');
      root.classList.add('arrive');
      setTimeout(() => { root.classList.remove('arrive'); body.classList.remove('arriving'); }, 900);
    }
    addEventListener('pageshow', e => { if (e.persisted) { $$('.dash').forEach(x => x.remove()); body.classList.remove('leaving'); root.classList.remove('hide'); } });

    // greet once per page per tab
    let seen = false;
    try { const key = 'capt:' + location.pathname; seen = !!sessionStorage.getItem(key); sessionStorage.setItem(key, '1'); } catch { }
    if (!seen) setTimeout(() => {
      if (isOpen()) return;
      if (media('(max-width: 720px)')) { showQuip(['hi', tip]); return; }
      setOpen(true);
      greetTimer = setTimeout(() => setOpen(false), 7000);
      ['pointerenter', 'focusin'].forEach(ev => bubble.addEventListener(ev, () => clearTimeout(greetTimer), { once: true }));
    }, 1400);

    // he scurries faster while you scroll
    let boostT = null;
    onScroll(() => {
      root.classList.add('boost');
      clearTimeout(boostT);
      boostT = setTimeout(() => root.classList.remove('boost'), 260);
    }, false);
  }

  /* ---------- Visitor counter: Abacus (free, CORS) — counts one visit per browser session ---------- */
  function visitors() {
    const els = $$('[data-visitors]');
    if (!els.length) return;
    const API = 'https://abacus.jasoncameron.dev', KEY = 'rishirajendragandhi-site/visitors', START = 100;
    const show = (n, live) => els.forEach(el => {
      el.textContent = Number(n).toLocaleString('en-US');
      if (live) el.closest('.visitors').classList.add('live');
    });
    let counted = false, local = START;
    try { counted = sessionStorage.getItem('rg:visited') === '1'; local = Math.max(START, +localStorage.getItem('rg:visitors') || START); } catch { }
    const remember = n => { try { sessionStorage.setItem('rg:visited', '1'); localStorage.setItem('rg:visitors', n); } catch { } };
    const live = path => fetch(`${API}/${path}/${KEY}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(j => { show(j.value, true); remember(j.value); });
    live(counted ? 'get' : 'hit').catch(async status => {
      if (status === 404) { // counter went missing — rebuild it from the starting value
        try { await fetch(`${API}/create/${KEY}?initializer=${START}`); await live('hit'); return; } catch { }
      }
      if (!counted) remember(++local);
      show(local, false); // offline / blocked: a sensible number instead of a broken widget
    });
  }

  /* ---------- Field map: pins on a world map, legend filters, India zoom ---------- */
  function fieldmap() {
    const box = $('.fieldmap'), src = $('#map-data');
    if (!box || !src) return;
    const data = JSON.parse(src.textContent);
    const TYPES = { field: 'Field & lab', study: 'Study site', lab: 'Lab', talk: 'Talk', mission: 'Mission' };
    const INDIA = { goa: 'right', bhopal: 'right', noida: 'right', arabian: 'left' }; // places in the India zoom, and the side their label goes on
    const [stage, panel, legend, jump, zoomBtn] = ['stage', 'panel', 'legend', 'jump', 'zoom'].map(n => $('.fm-' + n, box));
    const button = (cls, attrs, inner, onClick, parent) => { const b = make('button', cls, { type: 'button', ...attrs }, inner); b.addEventListener('click', onClick); parent.append(b); return b; };
    const total = k => data.filter(d => d.type === k).length;
    const kinds = Object.keys(TYPES).filter(total), hidden = new Set(), keys = {};
    data.forEach((d, i) => {
      d.el = button(`fm-pin t-${d.type}` + (INDIA[d.id] ? ' in-india' : ''), { 'aria-label': `${d.name}: ${TYPES[d.type]}`, ...(INDIA[d.id] && { 'data-lp': INDIA[d.id] }) },
        `<span class="fm-dot" aria-hidden="true"></span><span class="fm-label" aria-hidden="true">${esc(d.name)}</span>`, () => select(i, true), stage);
      d.el.style.left = d.x + '%'; d.el.style.top = d.y + '%';
      d.chip = button(`fm-chip t-${d.type}`, {}, esc(d.name), () => select(i, true), jump);
    });
    const setType = (k, on) => {
      on ? hidden.delete(k) : hidden.add(k);
      keys[k].setAttribute('aria-pressed', on);
      data.forEach(d => [d.el, d.chip].forEach(b => b.classList.toggle('is-off', hidden.has(d.type))));
    };
    kinds.forEach(k => {
      keys[k] = button(`fm-key t-${k}`, { 'aria-pressed': 'true' }, `<span class="fm-swatch" aria-hidden="true"></span>${esc(TYPES[k])} <span class="count">${total(k)}</span>`, () => setType(k, hidden.has(k)), legend);
    });
    const setZoom = on => {
      box.classList.toggle('zoomed', on);
      zoomBtn.setAttribute('aria-pressed', on);
      $('span', zoomBtn).textContent = on ? 'Whole world' : 'Zoom to India';
      $('i', zoomBtn).className = `fas fa-magnifying-glass-${on ? 'minus' : 'plus'}`;
    };
    zoomBtn.addEventListener('click', () => setZoom(!box.classList.contains('zoomed')));
    panel.className = 'card fm-panel';
    panel.innerHTML = `<p class="kicker">Field map</p><h3>Five continents and an ocean</h3>
        <p>Pick a pin, or a place under the map, to see what happened there.</p>
        <div class="fm-stats">${kinds.map(k => `<div class="t-${k}"><b>${total(k)}</b><span>${esc(TYPES[k])}${total(k) > 1 && k !== 'field' ? 's' : ''}</span></div>`).join('')}</div>`;
    function select(i, fromUser) {
      const d = data[i];
      if (hidden.has(d.type)) setType(d.type, true);
      setZoom(d.id in INDIA);
      data.forEach((x, j) => { [x.el, x.chip].forEach(b => b.classList.toggle('active', j === i)); x.chip.setAttribute('aria-pressed', j === i); });
      panel.className = `card fm-panel t-${d.type}`;
      void panel.offsetWidth; panel.classList.add('swap');
      panel.innerHTML = `<p class="kicker">${esc(TYPES[d.type])}</p><h3>${esc(d.name)}</h3><p class="fm-sub">${esc(d.sub)}</p><p>${esc(d.text)}</p>
        <ul>${d.items.map(it => `<li><a href="${esc(it.href)}"><span class="t">${esc(it.t)}</span><span>${esc(it.title)}</span><i class="fas fa-arrow-right" aria-hidden="true"></i></a></li>`).join('')}</ul>`;
      if (fromUser && innerWidth <= 960) panel.scrollIntoView({ behavior: smooth, block: 'nearest' });
    }
    // links like index.html#map-goa open a place directly (used by the site search)
    const fromHash = () => {
      const i = data.findIndex(d => '#map-' + d.id === location.hash);
      if (i > -1) { select(i, false); box.closest('section').scrollIntoView({ behavior: smooth }); }
    };
    fromHash(); addEventListener('hashchange', fromHash);
  }

  /* ---------- Publications: download every BibTeX entry as one .bib file ---------- */
  function bibtex() {
    $$('[data-bib-all]').forEach(b => b.addEventListener('click', () => {
      const text = $$('[data-bib]').map(x => x.dataset.copy).join('\n\n') + '\n';
      const url = URL.createObjectURL(new Blob([text], { type: 'application/x-bibtex;charset=utf-8' }));
      const a = make('a', '', { href: url, download: 'Rishi-Gandhi-publications.bib' });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast('BibTeX file downloaded');
    }));
  }

  const isPost = () => /\/Blog\//.test(decode(location.pathname)) && !!$('.article-nav');

  /* ---------- Blog comments via giscus (GitHub Discussions) ----------
     Switch on: enable Discussions on the GitHub repo, install the giscus app (github.com/apps/giscus),
     then copy "data-repo-id" and "data-category-id" from giscus.app into the two fields below. */
  const GISCUS = { repo: 'gandhirishi-rg/hello', repoId: '', category: 'Announcements', categoryId: '' };
  function comments() {
    if (!GISCUS.repoId || !GISCUS.categoryId || !isPost()) return; // not switched on yet: show nothing
    const theme = () => isLight() ? 'light' : 'transparent_dark';
    const box = make('section', 'comments', { 'aria-label': 'Comments' }, '<p class="kicker">Comments</p><div class="giscus"></div>');
    $('.article-nav').after(box);
    box.append(make('script', '', {
      src: 'https://giscus.app/client.js', 'data-repo': GISCUS.repo, 'data-repo-id': GISCUS.repoId,
      'data-category': GISCUS.category, 'data-category-id': GISCUS.categoryId, 'data-mapping': 'pathname',
      'data-strict': '0', 'data-reactions-enabled': '1', 'data-emit-metadata': '0', 'data-input-position': 'top',
      'data-theme': theme(), 'data-lang': 'en', 'data-loading': 'lazy', crossorigin: 'anonymous', async: ''
    }));
    document.addEventListener('themechange', () => {
      const f = $('iframe.giscus-frame');
      if (f) f.contentWindow.postMessage({ giscus: { setConfig: { theme: theme() } } }, 'https://giscus.app');
    });
  }

  /* ---------- Site search: magnifier in the nav, Ctrl+K / ⌘K or "/" opens a palette ----------
     The index (assets/search-index.js) is generated from the pages and loads on first use. */
  function search() {
    const KIND = { feature: ['Try it', 'fa-wand-magic-sparkles'], page: ['Page', 'fa-file-lines'], project: ['Project', 'fa-flask'], paper: ['Paper', 'fa-book-open'], talk: ['Talk', 'fa-person-chalkboard'], post: ['Blog', 'fa-pen-nib'], course: ['Course', 'fa-graduation-cap'], skill: ['Skills', 'fa-toolbox'], place: ['Place', 'fa-location-dot'] };
    const norm = t => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ');
    let data = null, loading = null, pal = null, input = null, list = null, hits = [], cur = 0, last = null;
    const load = () => loading || (loading = new Promise((ok, no) => {
      if (window.RG_SEARCH) return ok(window.RG_SEARCH);
      const s = make('script', '', { src: ROOT + 'assets/search-index.js' });
      s.onload = () => ok(window.RG_SEARCH || []); s.onerror = () => { loading = null; no(); };
      document.head.append(s);
    })).then(d => data = data || d.map(([k, t, u, s, x, f]) => ({ k, t, u, s, x: x || '', f, hay: ' ' + norm(t + ' ' + s + ' ' + (x || '')), ht: ' ' + norm(t), hs: ' ' + norm(s) })));
    const mark = (text, toks) => {
      let h = esc(text);
      toks.forEach(t => { h = h.replace(new RegExp('(^|[^a-z0-9])(' + escRe(t) + ')', 'gi'), '$1<mark>$2</mark>'); });
      return h;
    };
    const snippet = (x, toks) => {
      const low = x.toLowerCase(); let at = -1;
      for (const t of toks) { const i = low.indexOf(t); if (i > -1 && (at < 0 || i < at)) at = i; }
      if (at < 0) return '';
      const from = Math.max(0, at - 50), to = Math.min(x.length, at + 90);
      return (from ? '…' : '') + x.slice(from, to).trim() + (to < x.length ? '…' : '');
    };
    function run() {
      const q = norm(input.value).trim(), toks = q ? q.split(' ').filter(Boolean) : [];
      if (!data) { list.innerHTML = '<li class="sp-empty">Loading the index…</li>'; return; }
      if (!toks.length) {
        hits = data.filter(d => d.f);
        render(hits, [], '<li class="sp-label">Jump to</li>');
        return;
      }
      hits = data.map(d => {
        let sc = 0;
        for (const t of toks) {
          const w = ' ' + t;
          if (!d.hay.includes(w)) return null;
          sc += (d.ht.includes(w) ? 10 : 0) + (d.ht.startsWith(w) ? 5 : 0) + (d.hs.includes(w) ? 4 : 0) + 1;
        }
        return [sc + (d.k === 'feature' ? 3 : d.k === 'page' ? 2 : 0), d];
      }).filter(Boolean).sort((a, b) => b[0] - a[0]).slice(0, 30).map(x => x[1]);
      if (!hits.length) {
        list.innerHTML = `<li class="sp-empty">Nothing found for “${esc(input.value.trim())}”. Try <button type="button" data-try="tardigrade">tardigrade</button>, <button type="button" data-try="cellulase">cellulase</button> or <button type="button" data-try="Mars">Mars</button>.</li>`;
        return;
      }
      render(hits, toks, '');
    }
    function render(items, toks, head) {
      cur = 0;
      list.innerHTML = head + items.map((d, i) => {
        const [label, icon] = KIND[d.k] || KIND.page;
        const snip = toks.length && !toks.every(t => d.ht.includes(' ' + t)) ? snippet(d.x, toks) : '';
        return `<li role="option" id="sp-${i}" aria-selected="${i === 0}"><a href="${esc(REL + d.u)}"><i class="fas ${icon}" aria-hidden="true"></i><span class="sp-main"><span class="sp-t">${mark(d.t, toks)}</span><span class="sp-s">${mark(snip || d.s, toks)}</span></span><span class="sp-k">${label}</span></a></li>`;
      }).join('');
      input.setAttribute('aria-activedescendant', items.length ? 'sp-0' : '');
    }
    function move(step) {
      const opts = $$('[role="option"]', list);
      if (!opts.length) return;
      cur = (cur + step + opts.length) % opts.length;
      opts.forEach((o, i) => o.setAttribute('aria-selected', i === cur));
      opts[cur].scrollIntoView({ block: 'nearest' });
      input.setAttribute('aria-activedescendant', opts[cur].id);
    }
    function go(a, e) {
      const url = new URL(a.getAttribute('href'), document.baseURI);
      const P = x => x.replace(/index\.html$/, '');
      if (P(url.pathname) === P(location.pathname) && url.hash) { // same page: just fly to the section
        if (e) e.preventDefault();
        close(false); history.pushState(null, '', url.hash); dispatchEvent(new HashChangeEvent('hashchange'));
        const t = document.getElementById(decode(url.hash.slice(1)));
        if (t) t.scrollIntoView({ behavior: smooth });
        return;
      }
      if (!e) a.click(); // keyboard: hand over to the normal link (and the comet dash)
      else close(false);
    }
    function build() {
      pal = make('div', 'search-pal', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Search the site' }, `<div class="sp-box">
        <div class="sp-head"><i class="fas fa-magnifying-glass" aria-hidden="true"></i><input type="search" placeholder="Search papers, posts, projects, talks…" aria-label="Search the site" aria-controls="sp-list" autocomplete="off" spellcheck="false"><button type="button" class="sp-x" aria-label="Close search">Esc</button></div>
        <ul class="sp-list" id="sp-list" role="listbox" aria-label="Results"></ul>
        <div class="sp-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></div></div>`);
      document.body.append(pal);
      input = $('input', pal); list = $('.sp-list', pal);
      input.addEventListener('input', run);
      input.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
        else if (e.key === 'Enter') { const a = $(`#sp-${cur} a`, list); if (a) { e.preventDefault(); go(a); } }
      });
      pal.addEventListener('keydown', e => { // keep Tab inside the dialog: it hops between the box and the Esc button
        if (e.key !== 'Tab') return;
        e.preventDefault();
        (document.activeElement === input ? $('.sp-x', pal) : input).focus();
      });
      list.addEventListener('click', e => {
        const t = e.target.closest('[data-try]');
        if (t) { input.value = t.dataset.try; run(); input.focus(); return; }
        const a = e.target.closest('a'); if (a) go(a, e);
      });
      list.addEventListener('mousemove', e => {
        const li = e.target.closest('[role="option"]'); if (!li) return;
        const i = +li.id.slice(3); if (i !== cur) { cur = i - 0; move(0); }
      });
      pal.addEventListener('click', e => { if (e.target === pal || e.target.closest('.sp-x')) close(); });
    }
    function open() {
      if (!pal) build();
      last = document.activeElement;
      pal.classList.add('open'); html.classList.add('sp-lock');
      input.value = ''; run(); input.focus();
      load().then(run).catch(() => { list.innerHTML = '<li class="sp-empty">The search index could not be loaded. Try again in a moment.</li>'; });
    }
    function close(refocus = true) {
      if (!pal || !pal.classList.contains('open')) return;
      pal.classList.remove('open'); html.classList.remove('sp-lock');
      if (refocus && last && last.focus) last.focus();
    }
    document.addEventListener('click', e => { if (e.target.closest('[data-search-open]')) { e.preventDefault(); open(); } });
    addEventListener('keydown', e => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); pal && pal.classList.contains('open') ? close() : open(); }
      else if (e.key === '/' && !typing && !(pal && pal.classList.contains('open'))) { e.preventDefault(); open(); }
      else if (e.key === 'Escape' && pal && pal.classList.contains('open')) { e.stopImmediatePropagation(); close(); }
    }, true);
  }

  /* ---------- Blog posts: share buttons under the title and at the end ---------- */
  function share() {
    if (!isPost()) return;
    const meta = (q, or) => ($(`meta[${q}]`) || { content: or }).content;
    const canon = $('link[rel="canonical"]'), url = canon ? canon.href : location.href.split('#')[0];
    const title = meta('property="og:title"', document.title), desc = meta('name="description"', '');
    const [u, t] = [url, title].map(encodeURIComponent);
    const NET = [
      ['LinkedIn', 'fab fa-linkedin', `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
      ['WhatsApp', 'fab fa-whatsapp', `https://wa.me/?text=${encodeURIComponent(title + ' ' + url)}`],
      ['X', 'fab fa-x-twitter', `https://twitter.com/intent/tweet?text=${t}&url=${u}`],
      ['Email', 'fas fa-envelope', `mailto:?subject=${t}&body=${encodeURIComponent(desc + '\n\n' + url)}`],
    ];
    const bar = big => {
      const word = w => big ? `<span>${w}</span>` : '', icon = i => `<i class="${i}" aria-hidden="true"></i>`;
      return make('div', 'share' + (big ? ' share--end' : ''), { role: 'group', 'aria-label': 'Share this post' },
        (big ? '<p class="share-ask"><b>Enjoyed this?</b> Pass it on to someone who would like it.</p>' : '<span class="share-lbl">Share</span>') +
        '<div class="share-btns">' +
        NET.map(([n, ic, href]) => `<a class="share-btn" href="${href}" target="_blank" rel="noopener" aria-label="Share on ${n}" title="${n}">${icon(ic)}${word(n)}</a>`).join('') +
        `<button type="button" class="share-btn" data-share-copy aria-label="Copy link" title="Copy link">${icon('fas fa-link')}${word('Copy link')}</button>` +
        (navigator.share ? `<button type="button" class="share-btn" data-share-native aria-label="More ways to share" title="More">${icon('fas fa-share-nodes')}${word('More')}</button>` : '') +
        '</div>');
    };
    const under = $('.article-meta');
    if (under) under.after(bar(false));
    $('.article-nav').before(bar(true));
    document.addEventListener('click', e => {
      if (e.target.closest('[data-share-copy]')) copy(url, 'Link copied');
      else if (e.target.closest('[data-share-native]')) navigator.share({ title, text: desc, url }).catch(() => { });
    });
  }

  /* ---------- 404 page: show the lost address ---------- */
  function lostPage() {
    const p = $('[data-lost-path]');
    if (!p) return;
    p.textContent = decode(location.pathname + location.search);
    // the page sets <base>, so "#main"-style links would otherwise jump to the home page
    $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
      const t = document.getElementById(a.getAttribute('href').slice(1));
      if (t) { e.preventDefault(); t.tabIndex = -1; t.focus(); t.scrollIntoView(); }
    }));
  }

  /* ---------- Start: every feature on its own, so a problem in one can never stop the others ---------- */
  const start = () => [
    reveals, nav, starfield, spotlight, lightbox, brokenImages, gifVideos, copyButtons, filters, tabs, typer, counters, timeline, orbit,
    article, tardigrade, mascot, visitors, search, fieldmap, bibtex, comments, share, lostPage
  ].forEach(feature => { try { feature(); } catch (err) { console.error('cosmos.js:', feature.name, err); } });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  SITE.running = true; // tells master.js that these effects are here
})();
