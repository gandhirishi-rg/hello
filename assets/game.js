/* ==========================================================================
   TUN OR RUN — a one-button tardigrade game (tardigrade-game.html)
   Hold to curl into a tun when danger rolls in; let go to walk and eat moss.
   ========================================================================== */
(() => {
  const stage = document.querySelector('.game-stage');
  if (!stage) return;
  const cv = stage.querySelector('canvas'), ctx = cv.getContext('2d');
  const scr = { start: stage.querySelector('[data-screen="start"]'), over: stage.querySelector('[data-screen="over"]'), pause: stage.querySelector('[data-screen="pause"]') };
  const $h = k => document.querySelector(`[data-g="${k}"]`);
  const hud = { score: $h('score'), time: $h('time'), lives: $h('lives'), best: $h('best'), state: $h('state') };
  const hold = document.querySelector('.game-hold');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DUR = 60, LIVES = 3, PAGE = (document.querySelector('link[rel="canonical"]') || location).href;

  // hazards and the real biology behind them (wording from the tardigrade blog post)
  const HAZ = [
    { name: 'DROUGHT', col: [255, 159, 67], fact: 'When their habitat dries out, many tardigrades pull in their legs, expel most of their body water and fold into a dehydrated barrel called a tun. Metabolism slows to nearly nothing.' },
    { name: 'DEEP FREEZE', col: [125, 211, 252], fact: 'In laboratory studies, different tardigrade species have tolerated temperatures close to absolute zero.' },
    { name: 'RADIATION', col: [192, 132, 252], fact: 'Some tardigrades tolerate radiation doses roughly a thousand times higher than what would kill a human. One species makes Dsup, a protein that shields its DNA.' },
    { name: 'SPACE VACUUM', col: [148, 163, 184], fact: 'In 2007, dried tardigrades spent about ten days exposed to open space on ESA’s FOTON-M3 mission. Many rehydrated and walked away.' },
  ];

  let W = 0, H = 0, dpr = 1, ground = 0, tx = 0;
  let run = 'idle', t = 0, score = 0, lives = LIVES, speed = 0, spawnIn = 0, lastHaz = -9, objs = [], pops = [], bits = [];
  let curled = false, curlAt = -9, k = 0, flash = 0, shake = 0, stepT = 0, scroll = 0, lastHit = null;
  let stats = { moss: 0, haz: 0, perfect: 0 }, best = 0, raf = 0, last = 0;
  try { best = +localStorage.getItem('rg:tun-best') || 0; } catch { }
  const stars = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random() * .7, r: Math.random() * 1.3 + .3, p: Math.random() * .6 + .2 }));
  let C = {};
  function colors() {
    const light = document.documentElement.dataset.theme === 'light';
    C = light
      ? { sky1: '#e8eefb', sky2: '#f7f9fd', star: '36,48,100', ground: '#cfe7d8', moss: '#15803d', mossHi: '#22c55e', text: '#121a33', soft: '#4a5578', body: '#1f8a63', edge: '#15803d', tun: '#b7791f', tunEdge: '#854d0e' }
      : { sky1: '#050a18', sky2: '#0d1838', star: '226,233,255', ground: '#0f2a22', moss: '#1f8a63', mossHi: '#3ddc97', text: '#e9edf8', soft: '#9aa6c8', body: '#1f8a63', edge: '#3ddc97', tun: '#b7791f', tunEdge: '#ffd166' };
  }
  function size() {
    const r = cv.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ground = H * .8; tx = Math.max(70, W * .2);
    if (run !== 'play') draw();
  }
  const setHud = () => {
    hud.score.textContent = score; hud.time.textContent = Math.max(0, Math.ceil(DUR - t));
    hud.lives.textContent = '♥'.repeat(lives) + '♡'.repeat(LIVES - lives); hud.lives.setAttribute('aria-label', `${lives} lives left`);
    hud.best.textContent = best;
  };
  const setCurl = on => {
    if (on === curled) return;
    curled = on; if (on) curlAt = t;
    hud.state.textContent = on ? 'TUN' : 'ACTIVE'; hud.state.classList.toggle('tun', on);
    if (hold) hold.classList.toggle('on', on);
  };
  const show = name => Object.entries(scr).forEach(([n, el]) => { if (el) el.hidden = n !== name; });

  function start() {
    t = 0; score = 0; lives = LIVES; speed = base(); spawnIn = 1.2; lastHaz = -9; pops = []; bits = [];
    objs = [tx + 140, tx + 290, tx + 460].map(x => ({ type: 'moss', x, r: 12, eaten: false })); // a snack trail to start on
    stats = { moss: 0, haz: 0, perfect: 0 }; lastHit = null; flash = shake = 0; setCurl(false);
    run = 'play'; show(null); setHud(); cv.focus({ preventScroll: true });
    last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }
  function end() {
    run = 'over'; setCurl(false);
    if (score > best) { best = score; try { localStorage.setItem('rg:tun-best', best); } catch { } }
    setHud();
    const o = scr.over;
    o.querySelector('[data-o="score"]').textContent = score;
    o.querySelector('[data-o="line"]').textContent = lives ? 'Time’s up: your water bear made it!' : 'Out of lives! More tun time next round.';
    o.querySelector('[data-o="stats"]').textContent = `${stats.moss} moss eaten · ${stats.haz} hazards survived · ${stats.perfect} perfect tuns · best ${best}`;
    o.querySelector('[data-o="fact"]').textContent = (lastHit || HAZ[Math.floor(Math.random() * HAZ.length)]).fact;
    show('over'); draw();
  }
  function pause(p) {
    if (p && run === 'play') { run = 'pause'; setCurl(false); show('pause'); }
    else if (!p && run === 'pause') { run = 'play'; show(null); last = performance.now(); raf = requestAnimationFrame(loop); }
  }

  function spawn() {
    const can = t - lastHaz > 1.5 && t > 1.2;
    if (can && Math.random() < .46) {
      const h = HAZ[Math.floor(Math.random() * HAZ.length)];
      const w = speed * (.5 + Math.random() * .35 + t * .004); // about half a second to a second of danger
      objs.push({ type: 'haz', h, x: W + 20, w, hit: false, inside: false, wasCurled: true, done: false });
      lastHaz = t;
      if (Math.random() < .6) objs.push({ type: 'moss', x: W + 20 + w + 50 + Math.random() * 60, r: 11 + Math.random() * 4, eaten: false });
      spawnIn = .9 + Math.random() * .7;
    } else {
      const tail = Math.max(0, ...objs.filter(o => o.type === 'haz').map(o => o.x + o.w)); // never grow moss inside a danger zone
      objs.push({ type: 'moss', x: Math.max(W + 20, tail + 45), r: 10 + Math.random() * 5, eaten: false });
      spawnIn = .45 + Math.random() * .75;
    }
  }
  const base = () => Math.max(130, W * .2);
  const pop = (txt, col, x = tx, y = ground - 70) => pops.push({ txt, col, x, y, life: 1 });
  function burst(x, y, col, n = 10) {
    if (reduce) return;
    for (let i = 0; i < n; i++) bits.push({ x, y, vx: (Math.random() - .5) * 160, vy: -Math.random() * 160 - 40, life: .7 + Math.random() * .4, col });
  }

  function update(dt) {
    t += dt;
    speed = base() * (1 + t / 90);
    const dx = speed * dt; scroll += dx;
    k += ((curled ? 1 : 0) - k) * Math.min(1, dt * 14);
    if (!curled) stepT += dt * speed / 40;
    spawnIn -= dt; if (spawnIn <= 0) spawn();
    for (const o of objs) {
      o.x -= dx;
      if (o.type === 'moss' && !o.eaten && !curled && Math.abs(o.x - tx) < 22) {
        o.eaten = true; score += 10; stats.moss++; pop('+10', C.mossHi); burst(o.x, ground - 6, C.mossHi, 8);
      }
      if (o.type === 'haz' && !o.done) {
        const over = o.x < tx + 20 && o.x + o.w > tx - 20;
        if (over) {
          if (!o.inside) { o.inside = true; o.perfect = curled && t - curlAt < .5; }
          if (!curled && !o.hit) {
            o.hit = true; lives--; lastHit = o.h; flash = reduce ? 0 : .5; shake = reduce ? 0 : .35;
            pop('Ouch!', `rgb(${o.h.col})`); burst(tx, ground - 20, `rgb(${o.h.col})`, 16);
            if (lives <= 0) { setHud(); end(); return; }
          }
        } else if (o.inside) {
          o.done = true;
          if (!o.hit) { const pts = o.perfect ? 15 : 5; score += pts; stats.haz++; if (o.perfect) stats.perfect++; pop(o.perfect ? `Perfect tun! +${pts}` : `Survived ${o.h.name.toLowerCase()} +${pts}`, `rgb(${o.h.col})`); }
        }
      }
    }
    objs = objs.filter(o => o.x + (o.w || 30) > -40 && !(o.type === 'moss' && o.eaten));
    pops.forEach(p => { p.life -= dt * .9; p.y -= dt * 40; }); pops = pops.filter(p => p.life > 0);
    bits.forEach(b => { b.life -= dt; b.x += b.vx * dt - dx * .4; b.y += b.vy * dt; b.vy += 420 * dt; }); bits = bits.filter(b => b.life > 0);
    flash = Math.max(0, flash - dt); shake = Math.max(0, shake - dt);
    if (t >= DUR) { setHud(); end(); return; }
    setHud();
  }

  function tardigrade(x, y) {
    const kk = k, sx = 1 - .34 * kk, sy = 1 - .08 * kk;
    ctx.save(); ctx.translate(x, y); const zs = Math.min(1.35, Math.max(1, H / 290)); ctx.scale(zs, zs);
    // legs (fold away as he curls)
    if (kk < .95) {
      ctx.globalAlpha = 1 - kk;
      const legs = [-19, -6, 7, 20];
      legs.forEach((lx, i) => {
        const sw = Math.sin(stepT * 2 + (i % 2 ? Math.PI : 0)) * (reduce ? 0 : 3.5);
        ctx.fillStyle = C.body; ctx.strokeStyle = C.edge; ctx.lineWidth = 2;
        ctx.beginPath(); (ctx.roundRect ? ctx.roundRect(lx * sx - 3.5 + sw * .3, -4, 7, 13 * (1 - kk), 3) : ctx.rect(lx * sx - 3.5 + sw * .3, -4, 7, 13 * (1 - kk))); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = C.text; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(lx * sx - 3 + sw, 9); ctx.lineTo(lx * sx + 3 + sw, 9); ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }
    // body
    const bw = 34 * sx, bh = 15 * sy;
    const g = ctx.createLinearGradient(0, -bh * 2, 0, 4);
    const fill = kk > .5 ? C.tun : C.body;
    g.addColorStop(0, fill); g.addColorStop(1, kk > .5 ? '#7c4a12' : '#145c43');
    ctx.fillStyle = g; ctx.strokeStyle = kk > .5 ? C.tunEdge : C.edge; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, -bh + 2, bw, bh + 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // segments
    ctx.strokeStyle = kk > .5 ? 'rgba(255,209,102,.45)' : 'rgba(61,220,151,.4)'; ctx.lineWidth = 2;
    [-14, 0, 14].forEach(s => { ctx.beginPath(); ctx.moveTo(s * sx, -bh * 2 + 1); ctx.lineTo(s * sx, 3); ctx.stroke(); });
    // face
    ctx.fillStyle = '#0b1226';
    if (kk < .5) { ctx.beginPath(); ctx.arc(bw - 9, -bh, 3, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#0b1226'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bw - 5, -bh + 7, 4, -.2, 1.3); ctx.stroke(); }
    else { ctx.strokeStyle = '#0b1226'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bw - 13, -bh); ctx.lineTo(bw - 6, -bh); ctx.stroke(); ctx.fillStyle = C.tunEdge; ctx.font = '700 11px ' + getComputedStyle(document.body).fontFamily; ctx.fillText('z', bw - 2, -bh * 2 - 4); }
    ctx.restore();
  }
  function draw() {
    if (!W) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const jx = shake ? (Math.random() - .5) * 8 * shake : 0;
    ctx.save(); ctx.translate(jx, 0);
    const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, C.sky1); sky.addColorStop(1, C.sky2);
    ctx.fillStyle = sky; ctx.fillRect(-10, 0, W + 20, H);
    for (const s of stars) { const x = ((s.x * W - scroll * s.p * .25) % W + W) % W; ctx.fillStyle = `rgba(${C.star},${.25 + s.p * .5})`; ctx.fillRect(x, s.y * H, s.r, s.r); }
    // hazards
    for (const o of objs) if (o.type === 'haz') {
      const [r, g, b] = o.h.col;
      const grd = ctx.createLinearGradient(o.x, 0, o.x + o.w, 0);
      grd.addColorStop(0, `rgba(${r},${g},${b},0)`); grd.addColorStop(.25, `rgba(${r},${g},${b},.34)`); grd.addColorStop(.75, `rgba(${r},${g},${b},.34)`); grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = grd; ctx.fillRect(o.x, 0, o.w, ground);
      for (let i = 0; i < 6; i++) { const yy = ((i * 53 + t * 60 + o.x) % ground); ctx.fillStyle = `rgba(${r},${g},${b},.55)`; ctx.fillRect(o.x + ((i * 37) % Math.max(1, o.w - 6)), yy, 3, 3); }
      ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.font = '600 12px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
      ctx.fillText(o.h.name, o.x + o.w / 2, 26); ctx.textAlign = 'start';
    }
    // ground
    ctx.fillStyle = C.ground; ctx.fillRect(0, ground, W, H - ground);
    ctx.fillStyle = C.moss;
    for (let x = -((scroll * .9) % 26) - 26; x < W + 26; x += 26) { ctx.beginPath(); ctx.arc(x, ground + 2, 13, Math.PI, 0); ctx.fill(); }
    // moss snacks
    for (const o of objs) if (o.type === 'moss') {
      ctx.fillStyle = C.mossHi;
      [[-7, 0], [0, -6], [7, 0], [0, 2]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.arc(o.x + dx, ground - o.r * .4 + dy, o.r * .55, 0, Math.PI * 2); ctx.fill(); });
    }
    tardigrade(tx, ground - 9);
    for (const b of bits) { ctx.globalAlpha = Math.max(0, b.life); ctx.fillStyle = b.col; ctx.fillRect(b.x, b.y, 3, 3); }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const p of pops) { ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.col; ctx.font = '700 15px "IBM Plex Sans", system-ui, sans-serif'; ctx.fillText(p.txt, p.x, p.y); }
    ctx.globalAlpha = 1; ctx.textAlign = 'start';
    if (flash) { ctx.fillStyle = `rgba(255,93,143,${flash * .5})`; ctx.fillRect(-10, 0, W + 20, H); }
    if (run === 'play' && t < 3) { ctx.fillStyle = C.soft; ctx.font = '500 13px "IBM Plex Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText(matchMedia('(hover: none)').matches ? 'press and hold to curl up' : 'hold SPACE to curl up', W / 2, H - 16); ctx.textAlign = 'start'; }
    ctx.restore();
  }
  function loop(now) {
    if (run !== 'play') return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    update(dt); draw();
    if (run === 'play') raf = requestAnimationFrame(loop);
  }

  // input: keyboard, mouse/touch on the stage, and the big hold button on phones
  const isKey = e => e.code === 'Space' || e.key === 'ArrowDown' || e.key === 's' || e.key === 'S';
  addEventListener('keydown', e => {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.querySelector('.search-pal.open')) return;
    const here = stage.contains(document.activeElement);
    if (isKey(e) && run === 'play') { e.preventDefault(); setCurl(true); }
    else if (e.code === 'Space' && here && !e.repeat && (run === 'idle' || run === 'over')) { e.preventDefault(); start(); } else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (run === 'play') pause(true); else if (run === 'pause' && e.key !== 'Escape') pause(false); }
  });
  addEventListener('keyup', e => { if (isKey(e)) setCurl(false); });
  const down = e => { if (run === 'play') { e.preventDefault(); setCurl(true); } };
  const up = () => setCurl(false);
  cv.addEventListener('pointerdown', down); [cv, hold].forEach(el => el && ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => el.addEventListener(ev, up)));
  if (hold) { hold.addEventListener('pointerdown', e => { if (run === 'idle' || run === 'over') { e.preventDefault(); start(); return; } if (run === 'pause') { pause(false); return; } down(e); }); hold.addEventListener('contextmenu', e => e.preventDefault()); }
  stage.querySelectorAll('[data-g-start]').forEach(b => b.addEventListener('click', start));
  stage.querySelectorAll('[data-g-resume]').forEach(b => b.addEventListener('click', () => pause(false)));
  stage.querySelectorAll('[data-g-share]').forEach(b => b.addEventListener('click', async () => {
    const text = `I scored ${score} in Tun or Run, the tardigrade game on Rishi R. Gandhi’s site. Can you beat it?`;
    try { if (navigator.share) { await navigator.share({ title: 'Tun or Run', text, url: PAGE }); return; } } catch { return; }
    try { await navigator.clipboard.writeText(`${text} ${PAGE}`); b.innerHTML = '<i class="fas fa-check" aria-hidden="true"></i> Copied'; } catch { }
  }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  document.addEventListener('themechange', () => { colors(); draw(); });
  addEventListener('resize', size);

  colors(); setHud(); show('start'); size();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
})();
