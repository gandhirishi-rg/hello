/* ==========================================================================
   MASTER FILE

   Everything that is the same on every page lives here, once: the top menu,
   the footer, the contact links, the browser-tab icon and the light/dark choice.
   A page holds only its own content plus two short tags:

       <site-header></site-header>    the menu
       <site-footer></site-footer>    the footer

   Change something in part 1 and it changes on the whole site.
   (Looks are in cosmos.css, moving parts are in cosmos.js.)
   ========================================================================== */
(() => {
  /* ---------- 1. Edit here (change only the words between the quote marks) ---------- */
  const SITE = window.SITE = {
    name: 'Rishi Rajendra Gandhi',
    shortName: 'Rishi R. Gandhi',
    about: `PhD Student in the Microbial Ecology Laboratory at CSIR–National Institute of Oceanography, Goa. Dedicated to understanding and protecting marine ecosystems — and asking what they reveal about life beyond Earth.`,
    areas: ['Microbiology', 'Biostatistics', 'Bioinformatics'],
    email: 'gandhirishi.rg@gmail.com',
    cv: 'Rishi_Rajendra_Gandhi__CV.pdf',
    // the menu, in order; pages inside "folder" light up the same menu item
    menu: [
      { name: 'Home', page: 'index.html', icon: 'fa-house' },
      { name: 'Projects', page: 'Project.html', icon: 'fa-flask', folder: 'projects' },
      { name: 'Publications', page: 'Publication.html', icon: 'fa-book-open' },
      { name: 'Presentations', page: 'presentation.html', icon: 'fa-person-chalkboard' },
      { name: 'Workshops & Courses', page: 'Workshops-Courses.html', icon: 'fa-graduation-cap' },
      { name: 'Skills', page: 'skills.html', icon: 'fa-toolbox', folder: 'skills' },
      { name: 'Blog', page: 'Blog.html', icon: 'fa-pen-nib', folder: 'Blog' },
    ],
    profiles: [
      { name: 'GitHub', icon: 'fa-github', url: 'https://github.com/gandhirishi-rg' },
      { name: 'LinkedIn', icon: 'fa-linkedin', url: 'https://www.linkedin.com/in/gandhirishi/' },
      { name: 'ResearchGate', icon: 'fa-researchgate', url: 'https://www.researchgate.net/profile/Rishi-Gandhi-2' },
      { name: 'ORCID', icon: 'fa-orcid', url: 'https://orcid.org/0000-0001-6173-9237' },
    ],
    // what the footer tardigrade says when you catch it
    facts: [
      `<b>Space survivors.</b> In 2007, tardigrades spent 10 days exposed to open space on ESA's FOTON-M3 mission (the TARDIS experiment) — and many survived.`,
      `<b>Tun state.</b> When their habitat dries out, tardigrades curl into a dehydrated 'tun' and slow their metabolism almost to zero — a strategy called anhydrobiosis.`,
      `<b>Radiation-hardy.</b> Some tardigrade species tolerate several thousand gray of radiation — roughly a thousand times a dose lethal to humans.`,
      `<b>Field note.</b> In 2018 Rishi went tardigrade hunting in the ponds, mosses and lichens around Bhopal with a paper Foldscope microscope.`,
    ],
  };

  /* ---------- 2. Where are we? Works on GitHub Pages, from a folder on your computer, and on the 404 page ---------- */
  const me = document.currentScript.src, html = document.documentElement;
  const root = SITE.root = me.slice(0, me.lastIndexOf('assets/'));
  const base = document.baseURI.split(/[?#]/)[0];
  const path = base.startsWith(root) ? base.slice(root.length) : null;                       // e.g. "Blog/oceans%206.html"
  const rel = SITE.rel = path === null ? root : '../'.repeat(path.split('/').length - 1);    // how to get back to the main folder
  const folder = path && path.includes('/') ? path.split('/')[0] : '';
  const lost = document.querySelector('base');                                               // only the 404 page has one: it can appear at any address
  const here = lost ? null : SITE.menu.find(m => folder ? m.folder === folder : m.page === (path || 'index.html'));
  SITE.here = here ? here.name : '';                                                         // the menu item this page belongs to

  /* ---------- 3. Tab icon, main fonts, and light or dark, all before anything is drawn ---------- */
  const early = location.protocol === 'file:' ? [] : ['plex-sans-400', 'unbounded-600']; // fetched ahead, so text does not jump when they arrive
  document.head.insertAdjacentHTML('beforeend', `${early.map(f => `<link rel="preload" as="font" type="font/woff2" crossorigin href="${root}assets/fonts/${f}.woff2">`).join('')}<meta name="theme-color"><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='7' fill='%234cc9f0'/%3E%3Ccircle cx='16' cy='16' r='13' fill='none' stroke='%23ffd166' stroke-width='1.5' stroke-dasharray='2 3'/%3E%3Ccircle cx='16' cy='3' r='2.5' fill='%23ff5d8f'/%3E%3C/svg%3E">`);
  const setTheme = light => {
    if (light) html.dataset.theme = 'light'; else delete html.dataset.theme;
    document.querySelector('meta[name="theme-color"]').content = light ? '#f4f6fb' : '#050a18';
    const b = document.querySelector('.theme-toggle'), other = light ? 'dark' : 'light';
    if (!b) return; // the button is not there yet
    b.innerHTML = `<i class="fas fa-${light ? 'moon' : 'sun'}" aria-hidden="true"></i>`;
    b.setAttribute('aria-label', `Switch to the ${other} theme`);
    b.title = light ? 'Dark theme' : 'Light theme';
  };
  const isLight = () => html.dataset.theme === 'light';
  let saved = null;
  try { saved = localStorage.getItem('rg:theme'); } catch { }
  setTheme(saved === 'light');
  document.addEventListener('click', e => {
    if (!e.target.closest('.theme-toggle')) return;
    setTheme(!isLight());
    try { localStorage.setItem('rg:theme', isLight() ? 'light' : 'dark'); } catch { }
    document.dispatchEvent(new Event('themechange'));
  });

  /* ---------- 4. The menu, the profile icons and the footer ---------- */
  const part = (tag, build, then) => customElements.define(tag, class extends HTMLElement {
    connectedCallback() { this.insertAdjacentHTML('beforebegin', build()); this.remove(); if (then) then(); }
  });
  const text = s => s.replace(/&/g, '&amp;');
  const link = (m, extra = '') => `<li><a href="${rel + m.page}"${extra}>${text(m.name)}</a></li>`;
  const profiles = () => `<div class="socials">${SITE.profiles.map(p => `<a class="icon-btn" href="${p.url}" target="_blank" rel="noopener" aria-label="${p.name}"><i class="fab ${p.icon}"></i></a>`).join('')}</div>`;

  part('site-profiles', profiles);

  part('site-header', () => `<a class="sr-only" href="#main">Skip to content</a>
<nav class="site-nav" aria-label="Main">
  <div class="wrap">
    <a class="brand" href="${rel}index.html"><svg class="brand-mark" viewBox="0 0 34 34" aria-hidden="true">
      <circle cx="17" cy="17" r="15.5" fill="none" stroke="rgba(146,164,255,.4)" stroke-dasharray="2 3"/>
      <circle cx="17" cy="17" r="7" fill="url(#bm)"/>
      <g class="orbit-dot"><circle cx="17" cy="1.5" r="2.6" fill="#ffd166"/></g>
      <defs><radialGradient id="bm" cx=".35" cy=".3"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#4cc9f0"/><stop offset="1" stop-color="#9b72ff"/></radialGradient></defs>
    </svg><span class="brand-text">${SITE.shortName}</span></a>
    <button class="nav-toggle" aria-label="Menu" aria-expanded="false"><span></span><span></span><span></span></button>
    <ul class="nav-links">${SITE.menu.map(m => link(m, m === here ? ' class="active" aria-current="page"' : '')).join('')}</ul>
    <button type="button" class="search-toggle" data-search-open aria-label="Search the site" title="Search (${/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl+'}K)"><i class="fas fa-magnifying-glass" aria-hidden="true"></i></button>
    <button type="button" class="theme-toggle"></button>
    <a class="nav-cv" href="${rel + SITE.cv}" download><i class="fas fa-download"></i> CV</a>
  </div>
</nav>`, () => setTheme(isLight()));

  part('site-footer', () => `<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div>
        <div class="footer-name">${SITE.name}</div>
        <p>${text(SITE.about)}</p>
        ${profiles()}
      </div>
      <div>
        <h3>Explore</h3>
        <ul>${SITE.menu.slice(1).map(m => link(m)).join('')}</ul>
      </div>
      <div>
        <h3>Contact</h3>
        <p><a href="mailto:${SITE.email}">${SITE.email}</a></p>
        <button class="mini-btn" data-copy="${SITE.email}" data-copy-msg="Email copied"><i class="far fa-copy"></i> Copy email</button>
        <h3>Research Areas</h3>
        <ul>${SITE.areas.map(a => `<li class="muted">${text(a)}</li>`).join('')}</ul>
      </div>
    </div>
    <div class="footer-bottom">
      <span>&copy; ${new Date().getFullYear()} ${SITE.name}. All rights reserved.</span>
      <span class="visitors" title="Visits since launch"><i class="fas fa-user-astronaut" aria-hidden="true"></i><b data-visitors>&hellip;</b> visitors<span class="dot" aria-hidden="true"></span></span>
      <span>psst — catch the tardigrade, or <a href="${rel}tardigrade-game.html">play Tun or Run</a></span>
    </div>
  </div>
  <button class="tardigrade" aria-label="A tardigrade — click for a fact"><svg viewBox="0 0 120 70" aria-hidden="true">
    <g fill="none" stroke="#4cc9f0" stroke-width="2" stroke-linecap="round"><path class="leg" d="M28 44 v14 m-3 0 h6"/><path class="leg" d="M48 47 v13 m-3 0 h6"/><path class="leg" d="M68 47 v13 m-3 0 h6"/><path class="leg" d="M88 44 v14 m-3 0 h6"/></g>
    <path d="M14 38 C14 20 34 14 58 14 C84 14 104 20 106 34 C108 46 96 50 60 50 C28 50 14 50 14 38 Z" fill="rgba(76,201,240,.15)" stroke="#4cc9f0" stroke-width="2"/>
    <path d="M36 17 v31 M56 14 v36 M76 15 v34" stroke="rgba(76,201,240,.4)" stroke-width="1.5"/>
    <circle cx="99" cy="29" r="2.2" fill="#4cc9f0"/>
    <path d="M106 34 q6 1 7 5" fill="none" stroke="#4cc9f0" stroke-width="2" stroke-linecap="round"/>
  </svg></button>
  <div class="tardi-fact" role="status"></div>
</footer>`);

  /* ---------- 5. Start the moving parts ----------
     "js" lets cosmos.css hide things that will fade in. If cosmos.js is missing, broken or slow, it is taken
     away again, so the page always shows all its text. */
  const fx = document.createElement('script'), check = () => { if (!SITE.running) html.classList.remove('js'); };
  html.classList.add('js');
  fx.src = root + 'assets/cosmos.js';
  fx.onload = fx.onerror = check;
  setTimeout(check, 4000);
  document.head.append(fx);
})();
