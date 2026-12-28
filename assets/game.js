/* ==========================================================================
   TUN OR RUN: a one-button tardigrade game (tardigrade-game.html)
   The water bear walks through five places without stopping. Hold to curl
   into a tun when danger arrives, let go to walk and eat moss. At the end
   every moss it ate is one shot at the boss.
   Names, tips and facts come from the cards under the game.
   ========================================================================== */
(() => {
  const box = document.querySelector('.game-stage');
  if (!box) return;
  const cv = box.querySelector('canvas'), ctx = cv.getContext('2d'), panel = box.querySelector('.game-screen'), note = box.querySelector('.game-fact');
  const $ = k => document.querySelector(`[data-g="${k}"]`), hold = $('hold');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = (a, b) => a + Math.random() * (b - a), rate = n => '★'.repeat(n) + '☆'.repeat(3 - n);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const R = i => { const s = Math.sin(i * 127.1) * 43758.5; return s - Math.floor(s); };   // a steady random number for scenery item i
  const MOSS = '#3ddc97', WATER = '#7dd3fc', GOLD = '#ffd166', TEXT = '#e9edf8', DARK = '#0b1226', MONO = '"IBM Plex Mono", monospace', SANS = '"IBM Plex Sans", system-ui, sans-serif';

  // the dangers: colour, how many seconds one lasts, then how it comes: `go` = it crosses the screen (screen widths a second),
  // `warn` = it stays put and gives this many seconds of warning, `floor` = it is a stretch of the ground. `boss` = the boss does it
  const KINDS = [
    { rgb: '255,159,67', len: [.6, .9], go: .5 },                // 0 a gust of hot wind
    { rgb: '125,211,252', len: [.4, .5], go: .55, pair: .7 },    // 1 blizzards, in pairs with moss in between
    { rgb: '192,132,252', len: [.22, .3], go: 1 },               // 2 a radiation lamp, fast
    { rgb: '148,163,184', len: [1.5, 2.2], warn: .9 },           // 3 the shutter opens to space, for a long time
    { rgb: '192,132,252', len: [.3, .4], warn: .7, boss: 1 },    // 4 the boss fires a beam
    { rgb: '148,163,184', len: [1, 1.4], warn: .8, boss: 1 },    // 5 the boss breathes in
    { rgb: '129,140,248', len: [.9, 1.4], floor: 1 },            // 6 a stretch of sea floor under crushing pressure
    { rgb: '129,140,248', len: [.2, .24], warn: .8, boss: 1 },   // 7 the angry boss throws its whole weight
  ];
  // the journey: seconds each stage lasts, its dangers, the longest run of moss between two dangers; the boss takes 44 hits
  const STAGES = [{ secs: 15, kinds: [0] }, { secs: 15, kinds: [1] }, { secs: 15, kinds: [6] }, { secs: 15, kinds: [2], run: 2 }, { secs: 15, kinds: [3], run: 2 }, { boss: 44, kinds: [0, 1, 4, 5], rgb: '255,93,143' }];
  document.querySelectorAll('[data-stage]').forEach((c, i) => {
    const s = STAGES[i], from = i ? STAGES[i - 1].t1 : 0;
    Object.assign(s, { t0: from, t1: s.boss ? Infinity : from + s.secs, rgb: s.rgb || KINDS[s.kinds[0]].rgb, name: c.querySelector('h3').textContent, tip: c.dataset.stage, line: c.dataset.fact, fact: c.querySelector('p').textContent, stars: c.querySelector('.g-stars') });
  });

  let W = 0, H = 0, dpr = 1, ground = 0, tx = 0, base = 0, run = 'idle', lvl = 0, S = STAGES[0];
  let t = 0, score = 0, moss = 0, lives = 3, combo = 0, bank = [0, 0], n = {}, edge = 0, gen = 0, hazNext = false, danger = false, safe = 0, banner = 0, boss = null, nextShot = 0;
  let haz = [], food = [], shots = [], pops = [], bits = [], cheer = '';
  let curled = false, curlAt = -9, k = 0, flash = 0, shake = 0, step = 0, shown = 0, raf = 0, last = 0;
  let best = 0, stars = STAGES.map(() => 0);
  try { best = +localStorage.getItem('rg:tun-best') || 0; stars = stars.map((_, i) => Math.min(3, +(localStorage.getItem('rg:tun-stars') || '')[i] || 0)); } catch { }

  function size() {
    const r = cv.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ground = H * .8; tx = Math.max(70, W * .2); base = Math.max(130, W * .2);   // base = pixels the ground moves in a second
    if (run !== 'play') draw();
  }
  function hud() {
    $('stage').textContent = S.boss ? 'Boss' : `${lvl + 1}/${STAGES.length - 1}`; $('moss').textContent = moss; $('score').textContent = score; $('best').textContent = best;
    $('lives').textContent = '♥'.repeat(lives) + '♡'.repeat(3 - lives); $('lives').setAttribute('aria-label', `${lives} lives left`);
    STAGES.forEach((s, i) => { s.stars.textContent = rate(stars[i]); s.stars.setAttribute('aria-label', `${stars[i]} of 3 stars`); });
  }
  function curl(on) {
    if (on === curled) return;
    curled = on; if (on) curlAt = t;
    $('state').textContent = on ? 'TUN' : 'ACTIVE'; $('state').classList.toggle('tun', on); hold.classList.toggle('on', on);
  }
  // the one overlay: start, pause, game over and the end. Between stages nothing stops; a line at the bottom tells the news
  function say(big, title, text, fact, ...btns) {
    const [b, h, p, f, acts] = panel.children;
    b.textContent = big; h.textContent = title; p.textContent = text; f.textContent = fact;
    acts.replaceChildren(...btns.map(([icon, label, fn], i) => {
      const el = document.createElement('button');
      el.type = 'button'; el.className = i ? 'btn' : 'btn btn--primary'; el.innerHTML = `<i class="fas fa-${icon}" aria-hidden="true"></i> ${label}`; el.onclick = fn;
      return el;
    }));
    panel.hidden = false; note.classList.remove('show'); shown = performance.now(); acts.firstChild.focus({ preventScroll: true }); draw();
  }
  function tell(text) {
    note.textContent = text; note.classList.add('show');
    clearTimeout(note.timer); note.timer = setTimeout(() => note.classList.remove('show'), 7000);
  }
  const go = () => { panel.hidden = true; run = 'play'; cv.focus({ preventScroll: true }); last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); };
  const save = () => { best = Math.max(best, score); try { localStorage.setItem('rg:tun-best', best); localStorage.setItem('rg:tun-stars', stars.join('')); } catch { } hud(); };
  const share = ['share-nodes', 'Share score', async e => {
    const b = e.currentTarget, text = `I scored ${score} in Tun or Run, the tardigrade game on Rishi R. Gandhi’s site. Can you beat it?`, url = (document.querySelector('link[rel="canonical"]') || location).href;
    try { if (navigator.share) return await navigator.share({ title: 'Tun or Run', text, url }); } catch { return; }
    try { await navigator.clipboard.writeText(`${text} ${url}`); b.innerHTML = '<i class="fas fa-check" aria-hidden="true"></i> Copied'; } catch { }
  }];

  // enter stage i: at its gate, with the score and moss the water bear had there
  function enter(i) {
    lvl = i; S = STAGES[i]; bank = [score, moss]; n = { moss: 0, miss: 0, hit: 0 }; banner = t;
    boss = S.boss ? { hp: S.boss, x: W * 1.3, y: H * .3, hurt: 0, dead: 0, angry: 0 } : null;
    hud();
  }
  function begin(i, fresh) {
    if (fresh) { score = moss = 0; lives = 3; box.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }); }   // bring the whole game on screen
    t = STAGES[i].t0; combo = 0; cheer = ''; haz = []; food = []; shots = []; pops = []; bits = []; edge = t; gen = -1; safe = flash = shake = 0; danger = false;
    curl(false); enter(i); go();
  }
  function grade(a, b) {                                       // stars for the part just finished: one for getting through, two more to earn
    const got = 1 + a + b;
    score += got * 20; stars[lvl] = Math.max(stars[lvl], got);
    return rate(got);
  }
  function over() {
    run = 'over'; curl(false); save();
    say(score, 'Out of lives', `${S.boss ? 'At the boss' : `Stage ${lvl + 1} of ${STAGES.length - 1}`} · best ${best}`, S.fact, ['rotate-right', S.boss ? 'Fight the boss again' : `Retry stage ${lvl + 1}`, () => { [score, moss] = bank; lives = 3; begin(lvl); }], share);
  }
  function win() {
    run = 'done'; curl(false); const secs = boss.dead - S.t0 | 0, got = grade(!n.hit, secs < 35); score += Math.max(0, 45 - secs) * 10; save();   // a quick win is worth more
    say(got, `${S.name} is beaten`, `Score ${score} · ${stars.reduce((a, b) => a + b)} of ${stars.length * 3} stars`, S.line, ['rotate-right', 'Play again', () => begin(0, true)], share);
  }
  function pause() {
    if (run !== 'play') return;
    run = 'pause'; curl(false); say('', 'Paused', '', '', ['play', 'Resume', go]);
  }

  // lay the next piece of the way, in seconds from now: a run of moss, then a danger, and so on
  function lay() {
    const g = STAGES.findIndex(s => edge < s.t1), G = STAGES[g];
    if (g !== gen) { gen = g; edge = G.t0 + (g ? 1.2 : 1.6); hazNext = false; }             // a breather at the start and after each gate
    if (!hazNext) {
      const late = G.boss ? !!(boss && boss.angry) : edge - G.t0 > G.secs / 2;              // the second half of a stage, and an angry boss, leave less time
      const m = 1 + (Math.random() * Math.max(1, (G.run || 3) - late) | 0);
      for (let i = 0; i < m; i++) food.push({ at: edge + .5 + i * .42, drop: lives < 3 && Math.random() < .08 });
      edge += .43 + m * .42;
    } else {
      const mad = G.boss && boss && boss.angry, list = mad ? [...G.kinds, 7] : G.kinds;
      const kind = mad === 1 ? 7 : list[Math.random() * list.length | 0], K = KINDS[kind];    // the first thing an angry boss does is charge
      if (mad) boss.angry = 2;
      const add = () => { const o = { kind, t0: edge, t1: edge + rnd(...K.len) }; haz.push(o); edge = o.t1; };
      add(); if (K.pair) { food.push({ at: edge + K.pair / 2 }); edge += K.pair; add(); }
    }
    hazNext = !hazNext;
  }
  const mult = () => clamp(combo, 1, 5);                       // moss eaten in a row is worth up to five times as much
  const pop = (txt, col, up = 70) => pops.push({ txt, col, y: ground - up, life: 1 });
  function burst(x, y, col, m) {
    if (!still) for (let i = 0; i < m; i++) bits.push({ x, y, vx: rnd(-80, 80), vy: rnd(-200, -40), life: rnd(.7, 1.1), col });
  }

  function update(dt) {
    t += dt; k += ((curled ? 1 : 0) - k) * Math.min(1, dt * 14); if (!curled) step += dt * 5;
    while (edge < t + 4.5) lay();
    const near = 22 / base, col = `rgb(${S.rgb})`;
    for (const f of food) {                                    // moss, or a water drop that gives a life back
      if (f.gone) continue;
      if (!curled && Math.abs(f.at - t) < near) {
        f.gone = f.eaten = true; n.moss++; moss++; combo++; const pts = boss ? 0 : 10 * mult(); score += pts;   // at the boss, moss is for shooting
        if (f.drop && lives < 3) { lives++; pop('+1 life', WATER); } else pop(pts ? `+${pts}` : '+1 moss', MOSS);
        burst(tx, ground - 6, f.drop ? WATER : MOSS, 8); hud();
      } else if (f.at < t - near) { f.gone = true; if (!danger) { n.miss++; combo = 0; } }
    }
    let now = false;
    for (const o of haz) {
      if (t >= o.t0 && t <= o.t1) {                            // this danger is on the water bear right now
        now = true;
        if (!o.in) { o.in = true; o.perfect = curled && t - curlAt < .5; }
        if (!curled && t > safe) {
          o.hit = true; safe = t + .9; lives--; n.hit++; combo = 0; flash = shake = still ? 0 : .45; if (navigator.vibrate) navigator.vibrate(60);
          pop('Ouch', `rgb(${KINDS[o.kind].rgb})`, 100); burst(tx, ground - 20, `rgb(${KINDS[o.kind].rgb})`, 16); hud();
        }
      } else if (t > o.t1 && !o.done) {
        o.done = true;
        if (!o.hit && !boss) { const pts = (o.perfect ? 15 : 5) * mult(); score += pts; pop(o.perfect ? `Perfect tun +${pts}` : `+${pts}`, `rgb(${KINDS[o.kind].rgb})`, 100); hud(); }
      }
    }
    danger = now;
    if (!lives) return over();
    if (boss) {
      const a = haz.find(o => t > o.t0 - 1 && t < o.t1), ram = a && a.kind === 7, fast = boss.angry ? 1.7 : 1, pull = Math.min(1, dt * 3);
      const dash = haz.find(o => o.kind === 7 && t > o.t0 - .3 && t < o.t1 + .6);
      if (dash) { boss.x = tx + ((dash.t0 + dash.t1) / 2 - t) * W * 1.6; boss.y = ground - 34; }   // its charge: straight along the ground and off the screen
      else {                                                   // it hovers; it comes down to blow or to wind up, and closer to breathe in
        if (boss.x < 0) boss.x = W * 1.3;                      // after a charge it comes back in from the right
        boss.x += (W * (ram ? .86 : a && a.kind === 5 ? .68 : .79 + .05 * Math.sin(t * .9 * fast)) - boss.x) * pull;
        boss.y += ((ram ? ground - 34 : H * (a && a.kind < 2 ? .5 : .3 + .1 * Math.sin(t * 1.7 * fast))) - boss.y) * pull;
      }
      boss.hurt = Math.max(0, boss.hurt - dt);
      if (!boss.dead && !curled && t > nextShot && boss.x < W) {     // every moss eaten is one shot
        if (moss) { nextShot = t + .2; moss--; shots.push({ x: tx + 30, y: ground - 24 }); hud(); } else { nextShot = t + 2.5; pop('Eat moss to shoot', MOSS, 100); }
      }
      for (const s of shots) {
        const dx = boss.x - s.x, dy = boss.y - s.y, d = Math.hypot(dx, dy), v = W * 1.3 * dt;
        if (d > 26 + v) { s.x += dx / d * v; s.y += dy / d * v; continue; }
        s.hit = true; if (boss.dead) continue;
        boss.hp--; boss.hurt = .07; score += 5; burst(s.x, s.y, MOSS, 5);
        if (!boss.angry && boss.hp <= S.boss / 2) {            // half way: it gets angry, and what it had planned makes way for a charge
          boss.angry = 1; haz = haz.filter(o => o.t0 < t + 1); edge = Math.max(t + 1.2, ...haz.map(o => o.t1 + .6)); hazNext = true;
          shake = still ? 0 : .5; burst(boss.x, boss.y, col, 24); pop(`${S.name} is angry`, col, 130);
        }
        if (!boss.hp) { boss.dead = t; haz = []; edge = Infinity; score += 300; shake = still ? 0 : .6; burst(boss.x, boss.y, col, 40); burst(boss.x, boss.y, GOLD, 30); pop(`${S.name} is beaten +300`, GOLD, 120); }
        hud();
      }
      shots = shots.filter(s => !s.hit);
      if (boss.dead && t > boss.dead + 2.6) return win();
    } else if (t >= S.t1) { cheer = `${grade(n.moss > 0 && n.moss >= n.miss, !n.hit && n.miss < 2)} ${S.name} survived`; tell(S.line); enter(lvl + 1); save(); }   // through the gate, without stopping
    haz = haz.filter(o => t < o.t1 + 2); food = food.filter(f => !f.eaten && f.at > t - 3);
    pops.forEach(p => { p.life -= dt * .9; p.y -= dt * 40; }); pops = pops.filter(p => p.life > 0);
    bits.forEach(b => { b.life -= dt; b.x += b.vx * dt - base * dt * .4; b.y += b.vy * dt; b.vy += 420 * dt; }); bits = bits.filter(b => b.life > 0);
    flash = Math.max(0, flash - dt); shake = Math.max(0, shake - dt);
  }

  /* ---------- drawing ---------- */
  const fill = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const disc = (x, y, r, a = 0, b = 7) => { ctx.beginPath(); ctx.arc(x, y, r, a, b); ctx.fill(); };
  const oval = (x, y, rx, ry, turn = 0) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, turn, 0, 7); ctx.fill(); };
  const line = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  const shape = pts => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.fill(); };
  const text = (s, x, y, font, col) => { ctx.font = font; ctx.fillStyle = col; ctx.fillText(s, x, y); };
  const sky = (...stops) => { const g = ctx.createLinearGradient(0, 0, 0, ground); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); fill(g, 0, 0, W, H); };
  const X = at => tx + (at - t) * base;                        // where on screen the ground of second `at` is
  // scenery in rows: fn(x, i) for every item on screen. p = how fast the row moves (1 = with the ground), gap = seconds between items
  function row(p, gap, fn) {
    const a = t * p - tx / base;
    for (let i = Math.floor(a / gap) - 1; i * gap < a + W / base + gap; i++) fn(tx + ((i + R(i) * .6) * gap - t * p) * base, i);
  }
  const starfield = () => row(.04, .1, (x, i) => fill(`rgba(226,233,255,${.3 + R(i + 1) * .6})`, x, R(i + 7) * ground * .85, 1 + R(i + 3), 1 + R(i + 3)));
  const bumps = c => { ctx.fillStyle = c; for (let x = -(t * base % 26) - 26; x < W + 26; x += 26) disc(x, ground + 2, 13, Math.PI, 0); };
  function shoot(x, i, c) {                                    // a moss shoot: stem, leaves and a spore capsule
    const h = H * (.1 + R(i + 3) * .22);
    ctx.strokeStyle = ctx.fillStyle = c; ctx.lineWidth = 3; line(x, ground, x, ground - h);
    for (let j = 1; j * 9 < h - 4; j++) oval(x + (j % 2 ? 6 : -6), ground - j * 9, 7, 3, j % 2 ? -.5 : .5);
    disc(x, ground - h - 3, 5);
  }
  const mossland = (back, mid, soil, top) => {
    row(.15, 1.5, (x, i) => { ctx.fillStyle = back; disc(x, ground + 20, 70 + R(i + 9) * 60); });
    row(.5, .45, (x, i) => shoot(x, i, mid));
    fill(soil, 0, ground, W, H); bumps(top);
  };

  // each place draws itself; the picture is cut at its gates
  const PLACES = [
    () => {                                                    // a moss cushion drying under a low sun
      sky('#1b1233', '#6b2f36', '#d07a3c');
      ctx.fillStyle = 'rgba(255,214,140,.16)'; disc(W * .8, H * .3, H * .28); ctx.fillStyle = '#ffd98a'; disc(W * .8, H * .3, H * .1);
      mossland('#3a2230', '#15402f', '#0f2a22', '#1f8a63');
    },
    () => {                                                    // an ice field under the polar night
      sky('#041225', '#0c2d4d', '#1d5273'); starfield();
      for (let b = 0; b < 2; b++) {                            // the aurora
        ctx.beginPath(); ctx.moveTo(0, 0);
        for (let x = 0; x <= W + 20; x += 20) ctx.lineTo(x, H * (.2 + b * .12) + Math.sin(x / 90 + t * .5 + b * 2) * H * .06);
        ctx.lineTo(W + 20, 0); ctx.fillStyle = b ? 'rgba(125,211,252,.1)' : 'rgba(61,220,151,.16)'; ctx.fill();
      }
      row(.2, 1.3, (x, i) => {                                 // icebergs
        const h = H * (.2 + R(i + 5) * .22), w = h * 1.3;
        ctx.fillStyle = '#6fa6c9'; shape([[x - w, ground], [x, ground - h], [x + w, ground]]); ctx.fillStyle = '#c4e3f5'; shape([[x - w, ground], [x, ground - h], [x - w * .15, ground]]);
      });
      row(.55, .8, (x, i) => { ctx.fillStyle = '#e2f4fd'; shape([[x - 9, ground], [x + 3, ground - 14 - R(i + 2) * 30], [x + 11, ground]]); });
      fill('#b5d9ee', 0, ground, W, H); bumps('#f1fbff');
      row(1.6, .07, (x, i) => fill('rgba(255,255,255,.8)', x, (R(i) * ground + t * 60) % ground, 2, 2));   // snow on the wind
    },
    () => {                                                    // the deep sea: black smokers far off, jellyfish, marine snow
      sky('#0a2a55', '#06163a', '#020617');
      row(.2, 1.7, (x, i) => {                                 // chimneys with a glow at the top and smoke
        const h = H * (.25 + R(i + 5) * .25), w = 16 + R(i + 2) * 14;
        ctx.fillStyle = '#081226'; shape([[x - w, ground], [x - w * .5, ground - h], [x + w * .4, ground - h], [x + w, ground]]);
        ctx.fillStyle = 'rgba(255,159,67,.5)'; ctx.fillRect(x - w * .5, ground - h, w * .9, 4);
        ctx.fillStyle = 'rgba(8,18,38,.6)'; for (let j = 0; j < 4; j++) { const up = (t * 30 + j * 26 + i * 9) % 104; disc(x + Math.sin(up / 14 + i) * 6, ground - h - up, 7 + up / 10); }
      });
      row(.45, 1.4, (x, i) => {                                // jellyfish
        const y = H * (.18 + R(i + 6) * .32) + Math.sin(t * 1.4 + i) * 8, r = 11 + R(i + 1) * 9;
        ctx.fillStyle = ctx.strokeStyle = `rgba(${i % 2 ? '125,211,252' : '192,132,252'},.5)`; disc(x, y, r, Math.PI, 0); ctx.lineWidth = 1.5;
        for (let j = -1; j < 2; j++) { ctx.beginPath(); ctx.moveTo(x + j * r * .55, y); ctx.quadraticCurveTo(x + j * r * .55 + Math.sin(t * 2 + j + i) * 5, y + r, x + j * r * .55, y + r * 1.9); ctx.stroke(); }
      });
      row(.8, .09, (x, i) => fill('rgba(226,233,255,.5)', x, (R(i) * ground + t * 22) % ground, 2, 2));
      fill('#071325', 0, ground, W, H); bumps('#15305a');
    },
    () => {                                                    // a lab bench, with a rail for the lamps
      sky('#0e1a27', '#17303f'); row(.35, .9, x => fill('rgba(255,255,255,.04)', x, 0, 2, ground));
      const shelf = ground - H * .3; fill('#22404f', 0, shelf, W, 5);
      row(.35, .5, (x, i) => {                                 // glassware on a shelf
        const h = H * (.06 + R(i) * .07), w = 8 + R(i + 4) * 7; ctx.fillStyle = `rgba(${['76,201,240', '155,114,255', '61,220,151'][R(i + 11) * 3 | 0]},.45)`;
        if (R(i + 1) < .5) ctx.fillRect(x - w, shelf - h, w * 2, h); else shape([[x - w, shelf], [x - 3, shelf - h * .6], [x - 3, shelf - h], [x + 3, shelf - h], [x + 3, shelf - h * .6], [x + w, shelf]]);
      });
      fill('#3b4d5e', 0, H * .09, W, 6); row(1, 1, x => fill('#3b4d5e', x, 0, 4, H * .09));
      fill('#2d3b4a', 0, ground, W, H); fill('#cfd8e3', 0, ground, W, 7); row(1, .6, x => fill('rgba(0,0,0,.18)', x, ground + 7, 2, H));
    },
    () => {                                                    // a tray on the outside of a satellite: a shutter keeps space out until it opens
      const mine = haz.filter(o => o.kind === 3), open = Math.max(0, ...mine.map(o => clamp(Math.min((t - o.t0) / .25 + 1, (o.t1 - t) / .25 + 1))));
      const warn = mine.some(o => t < o.t0 && t > o.t0 - KINDS[3].warn), y = ground * (1 - open) + (warn && !still ? Math.sin(t * 60) * 2 : 0);
      fill('#02030a', 0, 0, W, H); starfield();
      const g = ctx.createLinearGradient(0, ground - H * .34, 0, ground); g.addColorStop(0, '#60a5fa'); g.addColorStop(.12, '#2563eb'); g.addColorStop(1, '#0b2a6b');
      ctx.fillStyle = g; disc(W * .6, ground + H * 1.1, H * 1.45);                                        // the Earth below, with a few clouds
      ctx.fillStyle = 'rgba(255,255,255,.22)'; [[.42, .1, .09], [.6, .22, .13], [.78, .12, .08], [.55, .06, .06]].forEach(([x, y, r]) => oval(W * x, ground - H * y, H * r * 1.6, H * r * .3));
      ctx.fillStyle = 'rgba(255,244,214,.25)'; disc(W * .2, H * .18, H * .12); ctx.fillStyle = '#fff4d6'; disc(W * .2, H * .18, H * .05);   // the Sun
      if (open) { fill(`rgba(255,250,235,${.12 * open})`, 0, 0, W, H); for (let j = 0; j < 12; j++) fill(`rgba(255,255,255,${.4 * open})`, (R(j) * W + t * 900) % W, R(j + 3) * ground, 34, 1.5); }   // air rushing out
      fill('#151c2a', 0, 0, W, y); ctx.fillStyle = 'rgba(255,255,255,.05)'; for (let s = y - 12; s > 0; s -= 12) ctx.fillRect(0, s, W, 2);
      row(1, 1.1, x => fill('#0d131e', x, 0, 5, y)); fill('#3a465a', 0, y - 5, W, 5);
      ctx.fillStyle = warn && t * 6 % 2 < 1 ? '#ffb020' : '#4a3a16'; disc(W - 24, 26, 8);                 // warning light
      fill('#2c3646', 0, ground, W, H); fill('#8794a8', 0, ground, W, 3); row(1, .5, x => { fill('rgba(0,0,0,.25)', x, ground + 3, 2, H); fill('#8794a8', x + 8, ground + 12, 3, 3); });
    },
    () => {                                                    // a stormy night on the moss, where the boss waits; rain comes when it is beaten
      const calm = boss && boss.dead ? clamp((t - boss.dead) / 2) : 0;
      sky('#0a0616', '#2a1238', '#5a1f3c'); if (calm) { ctx.globalAlpha = calm; sky('#06142b', '#123a5e', '#1d5273'); ctx.globalAlpha = 1; }
      starfield(); mossland('#1c1226', '#12271f', '#0c2019', '#17694b');
      if (calm) row(2.2, .04, (x, i) => fill(`rgba(125,211,252,${.6 * calm})`, x, (R(i) * ground + t * 500) % ground, 1.5, 9));
    },
  ];
  function gust(o, K, xL, xR) {                                // a rolling cloud of hot dust, or of snow
    const m = Math.max(3, (xR - xL) / 26 | 0), h = H * .14, w = Math.max(40, xR - xL), snow = o.kind;
    ctx.fillStyle = `rgba(${K.rgb},.2)`;
    for (let j = 0; j <= m; j++) for (let r = 0; r < 3; r++) disc(xL + w * j / m, ground - 14 - r * h * (.6 + R(j * 3 + r)), 22 + R(j + r * 7) * 16 + Math.sin(t * 6 + j) * 2);
    ctx.strokeStyle = `rgba(${K.rgb},.85)`; ctx.lineWidth = 2;
    for (let j = 0; j < 5; j++) {                              // streaks of wind
      const y = ground - 12 - j * h * .6, x = xL + (t * 240 + j * 57) % w;
      ctx.beginPath(); ctx.moveTo(x + 30, y); ctx.quadraticCurveTo(x + 10, y - 7, x - 12, y); ctx.stroke();
    }
    ctx.fillStyle = snow ? '#fff' : '#ffd98a';
    for (let j = 0; j < 10; j++) { const y = (R(j) * h * 3 + t * 60) % (h * 3); ctx.fillRect(xL + R(j + 20) * w, snow ? ground - h * 3 + y : ground - y, 3, 3); }   // snowflakes fall, sparks rise
  }
  function squeeze(K, xL, xR) {                                // a stretch of sea floor where the weight of the water comes down
    const g = ctx.createLinearGradient(0, 0, 0, ground); g.addColorStop(0, `rgba(${K.rgb},.08)`); g.addColorStop(1, `rgba(${K.rgb},.45)`);
    fill(g, xL, 0, xR - xL, ground); fill(`rgb(${K.rgb})`, xL, ground - 1, xR - xL, 5);
    ctx.strokeStyle = `rgba(${K.rgb},.9)`; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    for (let x = xL + 18, c = 0; x < xR - 10; x += 36, c++) for (let j = 0; j < 3; j++) {   // arrows pressing down
      const y = (t * 150 + j * ground / 3 + c * 40) % ground;
      ctx.beginPath(); ctx.moveTo(x - 8, y - 9); ctx.lineTo(x, y); ctx.lineTo(x + 8, y - 9); ctx.stroke();
    }
  }
  function lamp(K, xL, xR) {                                   // a lamp on the rail and its cone of radiation
    const x = (xL + xR) / 2, y = H * .09 + 6, g = ctx.createLinearGradient(0, y, 0, ground);
    g.addColorStop(0, `rgba(${K.rgb},.6)`); g.addColorStop(1, `rgba(${K.rgb},.2)`);
    ctx.fillStyle = g; shape([[x - 8, y + 12], [x + 8, y + 12], [xR, ground], [xL, ground]]);
    ctx.fillStyle = `rgba(${K.rgb},.55)`; oval(x, ground + 2, (xR - xL) / 2, 5);
    fill('#2a2140', x - 16, y - 4, 32, 16); ctx.fillStyle = `rgb(${K.rgb})`; disc(x, y + 12, 7, 0, Math.PI); fill(t * 8 % 2 < 1 ? '#ff5d8f' : '#5a2338', x - 3, y - 1, 6, 4);
  }
  function tardigrade(x, y) {
    const sx = 1 - .34 * k, tun = k > .5, bw = 34 * sx, bh = 15 - 1.2 * k, zoom = clamp(H / 290, 1, 1.35);
    ctx.save(); ctx.translate(x, y); ctx.scale(zoom, zoom); ctx.lineJoin = 'round';
    ctx.globalAlpha = 1 - k;                                   // the legs fold away as it curls
    [-19, -6, 7, 20].forEach((lx, i) => {
      const sw = still ? 0 : Math.sin(step * 2 + i % 2 * Math.PI) * 3.5;
      ctx.fillStyle = '#1f8a63'; ctx.strokeStyle = MOSS; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.rect(lx * sx - 3.5 + sw * .3, -4, 7, 13 * (1 - k)); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = TEXT; ctx.lineWidth = 1.6; line(lx * sx - 3 + sw, 9, lx * sx + 3 + sw, 9);
    });
    ctx.globalAlpha = 1;
    const g = ctx.createLinearGradient(0, -bh * 2, 0, 4);
    g.addColorStop(0, tun ? '#b7791f' : '#1f8a63'); g.addColorStop(1, tun ? '#7c4a12' : '#145c43');
    ctx.fillStyle = g; ctx.strokeStyle = tun ? GOLD : MOSS; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, -bh + 2, bw, bh + 3, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = .45; ctx.lineWidth = 2; [-14, 0, 14].forEach(s => line(s * sx, -bh * 2 + 1, s * sx, 3)); ctx.globalAlpha = 1;
    ctx.fillStyle = ctx.strokeStyle = DARK;
    if (tun) { line(bw - 13, -bh, bw - 6, -bh); text('z', bw - 2, -bh * 2 - 4, '700 11px ' + SANS, GOLD); }
    else { disc(bw - 9, -bh, 3); ctx.beginPath(); ctx.arc(bw - 5, -bh + 7, 4, -.2, 1.3); ctx.stroke(); }
    ctx.restore();
  }
  function bossDraw(a) {                                       // a storm cloud with a temper; `a` is the attack it is busy with
    const K = a && KINDS[a.kind], gone = boss.dead ? clamp(t - boss.dead) : 0, gulp = a && a.kind === 5 && t > a.t0 - .4, ram = a && a.kind === 7, mad = boss.angry;
    const puffs = [[-34, 8, 24], [-12, -14, 30], [18, -10, 28], [38, 10, 22], [4, 14, 30]];
    if (gone === 1) return;
    ctx.save(); ctx.translate(boss.x + (ram && t < a.t0 - .3 && !still ? rnd(-3, 3) : 0), boss.y + (still || ram ? 0 : Math.sin(t * 3) * 4)); ctx.globalAlpha = 1 - gone;   // it shakes before it charges
    const z = clamp(H / 300, 1, 1.4) * (mad ? 1.12 : 1) * (1 + gone); ctx.scale(z, z);
    if (ram && t > a.t0 - .3) { ctx.strokeStyle = `rgba(${K.rgb},.8)`; ctx.lineWidth = 3; for (let j = 0; j < 4; j++) line(50 + j * 8, -18 + j * 12, 110 + j * 14, -18 + j * 12); }   // speed lines
    ctx.fillStyle = K ? `rgb(${K.rgb})` : mad ? '#ff5d8f' : '#6b5a8f'; puffs.forEach(([x, y, r]) => disc(x, y, r + 3));   // its edge glows in the colour of what is coming
    ctx.fillStyle = boss.hurt ? '#7d6bb0' : mad ? '#3a1730' : '#2c2244'; puffs.forEach(([x, y, r]) => disc(x, y, r));
    ctx.fillStyle = '#fff'; disc(-16, -6, 9); disc(10, -6, 9); ctx.fillStyle = mad ? '#e11d48' : DARK; disc(-19, -4, 4); disc(7, -4, 4);
    ctx.strokeStyle = DARK; ctx.lineWidth = 4; line(-28, mad ? -25 : -20, -8, -12); line(22, mad ? -25 : -20, 2, -12);   // angry brows, angrier later
    if (gulp) oval(-4, 16, 13, 15); else { ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-4, 22, 9, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
    ctx.restore();
    if (boss.dead) return;
    const w = Math.min(260, W * .5); fill('rgba(255,255,255,.16)', (W - w) / 2, 22, w, 8); fill(`rgb(${S.rgb})`, (W - w) / 2, 22, w * boss.hp / S.boss, 8);
    text(S.name.toUpperCase() + (boss.angry ? ' · ANGRY' : ''), W / 2, 16, '600 11px ' + MONO, `rgb(${S.rgb})`);
  }
  function draw() {
    if (!W) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.save(); ctx.translate(rnd(-10, 10) * shake, 0); ctx.textAlign = 'center';
    STAGES.forEach((s, i) => {                                 // each place fills the screen from its gate to the next
      const x0 = i ? X(s.t0) : -20, x1 = s.boss ? W + 20 : X(s.t1);
      if (x1 < -20 || x0 > W + 20) return;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, x1 - x0, H); ctx.clip(); PLACES[i](); ctx.restore();
    });
    STAGES.forEach((s, i) => {                                 // the gates
      const x = X(s.t0); if (!i || x < -90 || x > W + 90) return;
      const g = ctx.createLinearGradient(x - 70, 0, x + 70, 0); [0, .45, 0].forEach((a, j) => g.addColorStop(j / 2, `rgba(${s.rgb},${a})`)); fill(g, x - 70, 0, 140, ground);
      ctx.strokeStyle = `rgb(${s.rgb})`; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x - 34, ground); ctx.lineTo(x - 34, ground - H * .22); ctx.arc(x, ground - H * .22, 34, Math.PI, 0); ctx.lineTo(x + 34, ground); ctx.stroke();
      text(s.boss ? 'BOSS' : `STAGE ${i + 1}`, x, ground - H * .22 - 46, '600 12px ' + MONO, `rgb(${s.rgb})`);
    });
    for (const f of food) if (!f.eaten) {
      const x = X(f.at); ctx.fillStyle = f.drop ? WATER : MOSS;
      if (f.drop) { ctx.beginPath(); ctx.arc(x, ground - 12, 7, 0, Math.PI); ctx.lineTo(x, ground - 27); ctx.fill(); }
      else [[-7, 0], [0, -6], [7, 0], [0, 2]].forEach(([mx, my]) => disc(x + mx, ground - 5 + my, 6.5));
    }
    const eye = boss && [boss.x - 16, boss.y - 6], busy = boss && haz.find(o => t > o.t0 - (KINDS[o.kind].warn || 1.2) && t < o.t1);
    if (boss) bossDraw(busy);
    for (const o of haz) {
      const K = KINDS[o.kind], rgba = a => `rgba(${K.rgb},${a})`, on = t >= o.t0 && t <= o.t1, soon = t < o.t0 && t > o.t0 - K.warn;
      if (K.floor) { const xL = X(o.t0) + 20, xR = X(o.t1) - 20; if (xL < W && xR > 0) squeeze(K, xL, xR); }
      else if (K.go) {                                         // a danger that travels: where its front and its tail are now
        const xL = tx + 20 + (o.t0 - t) * K.go * W, xR = tx - 20 + (o.t1 - t) * K.go * W;
        if (xL < W + 60 && xR > -60) o.kind < 2 ? gust(o, K, xL, xR) : lamp(K, xL, xR);
      } else if (o.kind === 4 && boss) {                       // the beam: a thin line takes aim, then it fires
        ctx.strokeStyle = rgba(on ? .5 : .9); ctx.lineWidth = on ? 16 : 2; if (!on) ctx.setLineDash([6, 6]);
        if (on || soon) { line(eye[0], eye[1], tx, ground - 16); if (on) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; line(eye[0], eye[1], tx, ground - 16); } }
        ctx.setLineDash([]);
      } else if (o.kind === 5 && boss && on) {                 // breathing in: everything streams towards its mouth
        ctx.strokeStyle = rgba(.7); ctx.lineWidth = 2;
        for (let j = 0; j < 14; j++) { const p = (t * 1.6 + R(j)) % 1, sx = R(j + 2) * W * .6, sy = R(j + 4) * ground, x = sx + (boss.x - sx) * p, y = sy + (boss.y + 16 - sy) * p; line(x, y, x + (boss.x - sx) * .06, y + (boss.y + 16 - sy) * .06); }
      }
      if (soon && (still || t * 6 % 2 < 1.3)) text('!', K.boss && boss ? boss.x : W / 2, K.boss && boss ? boss.y - 58 : H * .5, '700 34px ' + SANS, rgba(1));   // a danger with no travel announces itself
    }
    tardigrade(tx, ground - 9);
    ctx.fillStyle = MOSS; for (const s of shots) disc(s.x, s.y, 5);
    for (const b of bits) { ctx.globalAlpha = Math.max(0, b.life); ctx.fillStyle = b.col; ctx.fillRect(b.x, b.y, 3, 3); }
    for (const p of pops) { ctx.globalAlpha = Math.max(0, p.life); text(p.txt, Math.max(tx, 76), p.y, '700 15px ' + SANS, p.col); }
    ctx.globalAlpha = 1;
    if (!boss) STAGES.forEach((s, i) => {                      // the journey so far, along the top
      if (s.boss) return;
      const all = STAGES[STAGES.length - 1].t0, a = W * s.t0 / all, b = W * s.t1 / all;
      fill(`rgba(${s.rgb},.25)`, a, 0, b - a - 2, 4); fill(`rgb(${s.rgb})`, a, 0, clamp((t - s.t0) / s.secs) * (b - a - 2), 4);
    });
    if (run === 'play' && t - banner < 3) {
      ctx.globalAlpha = clamp(3 - (t - banner));
      text(cheer, W / 2, H * .2 - 8, '700 16px ' + SANS, GOLD);                                        // stars for the stage just left behind
      text(S.boss ? `BOSS · ${S.name.toUpperCase()}` : `STAGE ${lvl + 1} · ${S.name.toUpperCase()}`, W / 2, H * .2 + 20, '600 13px ' + MONO, `rgb(${S.rgb})`);
      text(S.tip, W / 2, H * .2 + 44, '600 16px ' + SANS, TEXT);
      if (t < 3) text(matchMedia('(hover: none)').matches ? 'press and hold to curl up' : 'hold SPACE to curl up', W / 2, H - 16, '500 13px ' + MONO, TEXT);
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'start';
    if (combo > 1) text(`×${mult()}`, 12, 30, '700 18px ' + SANS, GOLD);
    if (flash) fill(`rgba(255,93,143,${flash * .5})`, -10, 0, W + 20, H);
    ctx.restore();
  }
  function loop(now) {
    if (run !== 'play') return;
    update(Math.min(.05, (now - last) / 1000)); last = now; draw();
    if (run === 'play') raf = requestAnimationFrame(loop);
  }

  // input: keyboard, mouse or touch on the stage, and the big hold button on phones
  const isKey = e => e.code === 'Space' || e.key === 'ArrowDown';
  addEventListener('keydown', e => {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.querySelector('.search-pal.open')) return;
    if (run === 'play') { if (isKey(e)) { e.preventDefault(); curl(true); } else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') pause(); }
    else if (run === 'pause' && (e.key === 'p' || e.key === 'P')) go();
  });
  addEventListener('keyup', e => { if (isKey(e)) curl(false); });
  const down = e => { if (run === 'play') { e.preventDefault(); curl(true); } else if (e.currentTarget === hold) panel.querySelector('button').click(); };
  [cv, hold].forEach(el => { el.addEventListener('pointerdown', down); ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => el.addEventListener(ev, () => curl(false))); });
  hold.addEventListener('contextmenu', e => e.preventDefault());
  panel.addEventListener('click', e => { if (performance.now() - shown < 500) e.stopPropagation(); }, true);   // a press meant for the game must not skip a screen
  panel.querySelector('button').onclick = () => begin(0, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  addEventListener('resize', size);

  enter(0); size();
  document.fonts.ready.then(draw);
})();
