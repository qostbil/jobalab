(function () {
  const P = window.PBL;
  const I18N = window.PBL_I18N, tr = I18N.t; // мәтіндер js/i18n.js-те
  const KEY = 'pbl-demo-v1', UKEY = 'pbl-user';
  // localStorage жоқ не тыйым салынған браузерде жадта ғана сақталады.
  const mem = {};
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch (e) { return mem[k] ?? null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } },
    del: (k) => { try { localStorage.removeItem(k); } catch (e) { delete mem[k]; } },
  };
  // Supabase бапталса, деректер базадан; әйтпесе демо (браузердің localStorage-ы).
  const cfg = window.PBL_CONFIG || {};
  const DB = cfg.supabaseUrl && cfg.supabaseKey && window.supabase && window.PBL_DB;
  let S = DB ? null : load();
  let me = DB ? null : JSON.parse(store.get(UKEY) || 'null');
  let uid = null;
  let loginTab = 'in';
  const draft = {}; // жауапты оқушының сақталмаған белгілері, teamId → marks
  const ui = { tview: 'kanban', tfilter: 'all', ptab: 'over', mclub: '', mteam: '', lvl: 0, gmod: 0, gstg: 0, gans: null }; // көрініс таңдаулары (сақталмайды)

  function load() {
    try { const s = JSON.parse(store.get(KEY)); if (s && s.version === 5) return s; } catch (e) { /* бүлінген болса, жаңадан */ }
    return window.PBL_SEED();
  }
  const save = () => { if (!DB) store.set(KEY, JSON.stringify(S)); };
  // Экранда бірден өзгереді, базаға фонда жазылады; база қабылдамаса, деректер қайта жүктеледі.
  const sync = (fn, args) => DB && DB.call(fn, args).catch((e) => { if (DB.expired(e)) return signedOut(); toast('Сақталмады: ' + (e.message || 'қате')); reload(); });
  function signedOut() { gh = { orgs: {}, all: {}, error: '' }; uid = null; me = null; S = null; location.hash = '#login'; render(); toast('Сессия бітті. Қайта кіріңіз.'); }
  // GitHub-тан тікелей оқылған деректер: orgs — ұйым → реполары, all — «иесі/репо» → деректері
  let gh = { orgs: {}, all: {}, error: '' };
  const ghLive = (x) => (x.ghRepo && gh.all[x.ghRepo.toLowerCase()]) || x.gh;
  async function refreshGh() {
    const token = DB && me && DB.ghToken(uid), who = uid;
    if (!token || document.hidden) return;
    const people = Object.fromEntries([...S.teachers, ...S.students].filter((p) => p.github).map((p) => [p.github.toLowerCase(), p.id]));
    const repos = [...new Set(S.projects.map((x) => x.ghRepo).filter(Boolean))], orgs = orgsOf(S.clubs.map((c) => c.id));
    if (!orgs.length && !repos.length) return;
    let next;
    try { next = { ...await window.PBL_GITHUB.load(token, orgs, repos, (l) => people[String(l).toLowerCase()], P.isoLocal), error: '' }; }
    catch (e) { if (e.status === 401) DB.ghForget(); next = { ...gh, error: e.status === 401 ? '' : 'GitHub жауап бермей тұр, соңғы алынған деректер көрсетілген.' }; }
    if (who !== uid || !me || (JSON.stringify(next) === JSON.stringify(gh) && DB.ghToken(uid))) return; // өзгеріс болмаса бет қайта салынбайды
    gh = next; for (const x of S.projects) x.gh = ghLive(x);
    render();
  }
  async function reload() {
    try { uid = await DB.userId(); ({ S, me } = uid ? await DB.load(uid) : { S: null, me: null }); }
    catch (e) { S = null; me = null; toast(DB.errorText(e)); }
    if (S) for (const x of S.projects) x.gh = ghLive(x);
    render();
    const ghErr = DB.takeGhError(); if (ghErr) toast(ghErr);
    refreshGh();
  }

  // ---------- көмекшілер ----------
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MON = ['қаң', 'ақп', 'нау', 'сәу', 'мам', 'мау', 'шіл', 'там', 'қыр', 'қаз', 'қар', 'жел'];
  const DAYS = ['Жексенбі', 'Дүйсенбі', 'Сейсенбі', 'Сәрсенбі', 'Бейсенбі', 'Жұма', 'Сенбі'];
  const dmy = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${d} ${MON[m - 1]}`; };
  const rel = (iso) => { const n = P.daysFrom(iso); return n === 0 ? 'бүгін' : n === 1 ? 'ертең' : n === -1 ? 'кеше' : dmy(iso); };
  const AV = ['#2f5bff', '#ff7a1a', '#0fb5a6', '#e5484d', '#7a5af8', '#12a150', '#3b4456'];
  const av = (name, i = 0, cls = '', col) => `<span class="av ${cls}" style="background:${col || AV[Math.max(0, i) % AV.length]}" aria-hidden="true">${esc(name.split(' ').map((w) => w[0]).join('').slice(0, 2))}</span>`;
  const person = (id) => P.student(S, id) || P.teacher(S, id);
  const avS = (sid, cls = '') => av(person(sid)?.name ?? '?', S.students.findIndex((s) => s.id === sid), cls, person(sid)?.color);
  const nm = (sid) => esc(person(sid)?.name ?? '—');
  const I = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    task: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    cup: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 21h8"/>',
    team: '<circle cx="12" cy="7" r="3"/><circle cx="5" cy="10" r="2.2"/><circle cx="19" cy="10" r="2.2"/><path d="M6.5 20c.6-3.4 2.8-5 5.5-5s4.9 1.6 5.5 5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6"/>',
    medal: '<circle cx="12" cy="15" r="5"/><path d="M8.5 10.5 6 3h4l2 5 2-5h4l-2.5 7.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    chk: '<path d="M4 12l5 5 11-11"/>', plus: '<path d="M12 5v14M5 12h14"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    proj: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M3 8h18M8 21h8M12 18v3"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    reload: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 4v5h-5"/>', home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
    gh: '<path d="M9 19c-4 1.3-4-2-6-2.5M15 21v-3.4a3 3 0 0 0-.8-2.3c2.7-.3 5.6-1.4 5.6-6a4.7 4.7 0 0 0-1.3-3.2 4.4 4.4 0 0 0-.1-3.2s-1-.3-3.3 1.3a11.3 11.3 0 0 0-6 0C6.8 2.6 5.8 2.9 5.8 2.9a4.4 4.4 0 0 0-.1 3.2A4.7 4.7 0 0 0 4.4 9.3c0 4.6 2.9 5.7 5.6 6a3 3 0 0 0-.8 2.3V21"/>', users: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.2 4-6.5 8-6.5s7.2 2.3 8 6.5"/>',
  };
  // GitHub-тың толық белгісі (octicons mark-github), батырма түсін алады.
  const GH_MARK = '<svg class="ghm" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"/></svg>';
  const ic = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
  const clubDot = (cid) => `<span class="club" style="background:${P.club(S, cid).color}" aria-hidden="true"></span>`;
  // Маскот (Бағдаулеттің позалары, img/mascot). Әр бетте біреуі ғана: басты батырманың үстінде отырады.
  const masc = (pose, cls = '') => `<img class="masc ${cls}" src="img/mascot/${pose}.webp" alt="" aria-hidden="true" loading="lazy" decoding="async">`;
  const empty = (t) => `<div class="empty">${masc('sleeping', 'zz')}<span>${t}</span></div>`;
  const loader = (t = 'Жүктелуде') => `<div class="loader" role="status"><div class="walkline"><span class="walker"></span></div><b>${t}…</b></div>`;
  // Бірінші негізгі батырманың үстіне маскот қояды. addstudent тек база режимінде шығады, сондықтан оны аттап өтеміз.
  const perch = (html, pose) => html.replace(/<button class="btn( wide)?"(?! data-act="addstudent")([^>]*)>/, (m, w, rest) => `<button class="btn${w || ''} perched"${rest}>${masc(pose, 'on-btn')}`);
  const PAGE_POSE = { s: 'wave', 's-tasks': 'checklist', 's-projects': 'laptop', 's-project': 'laptop', 's-comps': 'trophy', 's-team': 'team', 's-profile': 'brand', r: 'team', 'r-team': 'team', 'r-review': 'checklist',
    m: 'clipboard', 'm-tasks': 'checklist', 'm-projects': 'laptop', 'm-comps': 'trophy', 'm-team': 'team', 'm-profile': 'brand', 'club-o': 'olympiad', 'club-r': 'robotics', 'club-v': 'laptop' };
  const errorView = (title, text) => `<div class="c s12 oops">${masc('thinking', 'think')}<h3>${title}</h3><p class="k">${text}</p><div class="row"><button class="btn" data-act="retry">${ic('reload')}Қайта көр</button><a class="btn g" href="${home()}">${ic('home')}Басты бетке</a></div></div>`;
  // Қараңғы/жарық түр: әдепкісі қараңғы, таңдау осы браузерде сақталады.
  const theme = () => (document.documentElement?.dataset?.theme === 'light' ? 'light' : 'dark');
  const themeBtn = () => `<button class="out themebtn" data-act="theme" aria-label="${theme() === 'dark' ? 'Жарық түрге ауысу' : 'Қараңғы түрге ауысу'}" title="${theme() === 'dark' ? 'Жарық түр' : 'Қараңғы түр'}">${ic(theme() === 'dark' ? 'sun' : 'moon')}</button>`;

  function toast(msg, ok) {
    const t = document.createElement('div');
    t.className = 'toast' + (ok ? ' ok' : ''); t.setAttribute('role', 'status'); t.textContent = msg;
    if (ok) t.insertAdjacentHTML('afterbegin', masc('jump', 'hop'));
    document.body.append(t); setTimeout(() => t.remove(), 2600);
  }

  // Жоба жүктелгенде: капибара компьютерде теріп отырады. Демода сақтау бірден болады, сондықтан көрінуі үшін 0,9 секунд тұрады.
  function busy(msg, done) {
    const d = document.createElement('div');
    d.className = 'busy'; d.setAttribute('role', 'status');
    d.innerHTML = `<div class="busy-c">${masc('laptop', 'type')}<b>${msg}…</b><div class="pbar"><span></span></div></div>`;
    document.body.append(d); setTimeout(() => { d.remove(); done && done(); }, 900);
  }

  // Форма терезесі: fields HTML, onSubmit(FormData) → false болса жабылмайды.
  function ask(title, fields, okText, onSubmit) {
    const d = document.createElement('dialog');
    d.innerHTML = `<form method="dialog"><h3>${title}</h3>${fields}<div class="row"><button class="btn g" value="cancel" formnovalidate>Бас тарту</button><button class="btn" value="ok">${okText}</button></div></form>`;
    document.body.append(d);
    d.addEventListener('close', () => { if (d.returnValue === 'ok') { onSubmit(new FormData(d.querySelector('form')), d); save(); render(); } d.remove(); });
    d.showModal();
  }

  // ---------- рөлдер мен кіру ----------
  const ACCOUNTS = [
    { role: 'student', id: 's1', sub: '8B · оқушы', hint: 'Өз сабағы, тапсырмалары мен жарыстары' },
    { role: 'resp', id: 's2', sub: '8A · жауапты оқушы', hint: 'Командасының қатысуы мен тапсырмалары' },
    { role: 'teacher', id: 'nurlan', sub: 'Олимпиада мұғалімі', hint: 'Бір үйірменің беті' },
    { role: 'teacher', id: 'bagdaulet', sub: '3 үйірме мұғалімі', hint: 'Барлық үйірменің шолуы' },
  ];
  const accName = (a) => (a.role === 'teacher' ? P.teacher(S, a.id).name : P.student(S, a.id).name);
    const home = () => { if (!me) return '#login'; if (me.role !== 'teacher') return me.role === 'student' ? '#s' : '#r'; return '#m'; };

  const CLASSES = ['7', '8', '9', '10', '11'].flatMap((g) => ['A', 'B', 'C'].map((p) => g + p));
  // Кірген, бірақ JobaLab-та жоқ адам: GitHub-пен келсе, қай оқушы екенін жазып тіркеледі
  function viewRegister() {
    if (!DB.ghToken(uid)) return `<div class="login"><h1>Аккаунт әлі қосылмаған</h1><p>Мұғаліміңіз сізді үйірмеге қосқаннан кейін кіре аласыз. Не шығып, GitHub арқылы тіркеліңіз.</p><button class="btn g" data-act="logout">Шығу</button></div>`;
    return `<div class="login"><div class="login-tb">${themeBtn()}</div><h1>Тіркелуді аяқтаңыз</h1><p>Мұғалім сізді тануы үшін толық аты-жөніңіз бен сыныбыңызды жазыңыз.</p>
      <form class="c" id="register" style="max-width:360px;margin:0 auto;display:grid;gap:10px;text-align:left">
        <label>Аты-жөні<input name="name" required minlength="2" maxlength="80" autocomplete="name"></label>
        <label>Сынып<select name="cls" required><option value="">Таңдаңыз</option>${CLASSES.map((c) => `<option>${c}</option>`).join('')}</select></label>
        <button class="btn">Тіркелу</button></form>
      <div style="max-width:360px;margin:20px auto 0;display:grid;gap:10px;text-align:left"><span class="k">Мұғалім берген логиніңіз бар ма? Онда жаңадан тіркелмеңіз: логинмен кіріп, профильде GitHub-ты байланыстырыңыз.</span>
        <button class="btn g sm" data-act="ghrelease">Менде логин бар</button><button class="btn g sm" data-act="logout">Шығу</button></div></div>`;
  }
  function viewLogin() {
    if (DB) return `<div class="login"><div class="login-tb">${themeBtn()}</div><div class="logo"><img class="mark" src="img/logo.svg" alt=""><span class="wmk">Joba<b>Lab</b></span></div>
      <h1>Үйірмелер мен жобалар бір жерде</h1>
      <p>Мұғалім берген логин мен құпиясөзбен кіріңіз. Мұғалімдер email-мен кіреді.</p>
      <form class="c" id="signin" style="max-width:360px;margin:0 auto;display:grid;gap:10px;text-align:left">
        <label>Логин<input name="login" required autocomplete="username" autocapitalize="none" spellcheck="false"></label>
        <label>Құпиясөз<input name="password" type="password" required autocomplete="current-password"></label>
        <button class="btn">Кіру</button>
        <div class="or"><span>немесе</span></div>
        <button type="button" class="btn wide gh" data-act="ghsignin">${GH_MARK}GitHub арқылы кіру</button></form>
      <p class="k">Құпиясөзді ұмытсаңыз, мұғаліміңізге айтыңыз.</p>
      <p><a href="#open">Мұғалімдердің жобаларын көру →</a></p>
      <div style="max-width:360px;margin:20px auto 0;display:grid;gap:10px;text-align:left"><b>Аккаунтыңыз жоқ па?</b>
        <button class="btn g" data-act="ghsignin">${GH_MARK}GitHub арқылы тіркелу</button>
        <span class="k">Оқушы GitHub-пен кіріп, аты-жөні мен сыныбын жазады. Командаға мұғалім қосады.</span></div></div>`;
    // Демо: үш жол (тіркелу, GitHub, ClassFlow) және дайын аккаунттар. Нақтысы Supabase қосылғанда іске қосылады.
    const tab = loginTab === 'up' ? 'up' : 'in';
    const form = tab === 'in'
      ? `<form id="demo-in" class="auth-f"><label>Логин<input name="login" required autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="мысалы, aruzhan-t"></label>
          <label>Құпиясөз<input name="password" type="password" required autocomplete="current-password"></label>
          <button class="btn wide">Кіру</button><p class="k">Демо: дайын аккаунттың логині (мысалы, aruzhan-t) және кез келген құпиясөз.</p></form>`
      : `<form id="demo-up" class="auth-f"><label>Аты-жөні<input name="name" required maxlength="80" autocomplete="name"></label>
          <label>Сынып<select name="cls">${CLASSES.map((c) => `<option>${c}</option>`).join('')}</select></label>
          <label>Логин<input name="login" required maxlength="30" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="латынша, мысалы, dana.s"></label>
          <label>Құпиясөз<input name="password" type="password" required minlength="6" autocomplete="new-password"></label>
          <button class="btn wide">Тіркелу</button><p class="k">Тіркелген соң мұғалім сізді үйірме мен командаға қосады.</p></form>`;
    return `<div class="login"><div class="login-tb">${themeBtn()}</div><div class="auth">
      <div class="auth-hero"><div class="logo"><img class="mark" src="img/logo.svg" alt=""><span class="wmk">Joba<b>Lab</b></span></div>
        <h1>Үйірмелер мен жобалар бір жерде</h1>
        <p>Project Based Learning [жобаға негізделген оқыту]. Олимпиада, робототехника және VibeCoders. Бұл демо нұсқа: барлық аттар мен сандар үлгі ғана.</p><p><a href="#open">Мұғалімдердің жобаларын көру →</a></p></div>
      <div class="c auth-card">
        <div class="seg auth-tabs" role="tablist"><button role="tab" aria-pressed="${tab === 'in'}" data-act="authtab" data-v="in">Кіру</button><button role="tab" aria-pressed="${tab === 'up'}" data-act="authtab" data-v="up">Тіркелу</button></div>
        <button class="btn wide gh" data-act="ghsignin">${GH_MARK}GitHub арқылы кіру</button>
        <button class="btn wide wb" data-act="cfsignin"><svg class="cf" viewBox="0 0 512 512" aria-hidden="true"><path fill="#998CF8" d="M59.11 154.91 256.00 40.00 452.89 154.91 387.60 193.02 256.00 116.68 126.47 193.59Z"/><path fill="#352AAB" d="M59.11 154.91 126.47 193.59 126.47 313.57 256.00 390.48 256.00 472.00 59.11 357.44Z"/><path fill="#5F51E0" d="M256.00 270.39 452.89 154.91 452.89 236.77 327.96 309.08 327.96 347.65 424.33 289.51 424.33 326.58 327.96 383.92 327.96 429.05 256.00 472.00Z"/></svg>ClassFlow арқылы кіру</button>
        <div class="or"><span>немесе</span></div>${form}</div></div>
      <h2 class="acc-h">Демо аккаунттар</h2>
      <div class="accounts">${ACCOUNTS.map((a, i) => `<button class="acc" data-act="login" data-i="${i}">${av(accName(a), i)}<span><b>${esc(accName(a))}</b><small>${a.sub}</small><small>${a.hint}</small></span></button>`).join('')}</div>
      <p style="margin-top:24px"><button class="btn g sm" data-act="reset">Демо деректерді басынан бастау</button></p></div>`;
  }

  // ---------- қаңқа ----------
  function shell(navItems, body, extraNav = '') {
    const route = location.hash;
    const on = (h) => route === h || (h.length > 3 && route.startsWith(h + '-'));
    const acc = ACCOUNTS.find((a) => a.role === me.role && a.id === me.id) || { ...me, sub: me.role === 'teacher' ? 'мұғалім' : 'оқушы' };
    const mark = (k, col) => (col ? `<span class="dot" style="background:${col}"></span>` : ic(k));
    const links = navItems.map(([h, k, t, n, col], i) => `${col && !navItems[i - 1]?.[4] ? '<h6>Ұйымдар</h6>' : ''}<a href="${h}" class="${on(h) ? 'on' : ''}" ${on(h) ? 'aria-current="page"' : ''}>${mark(k, col)}${t}${n ? `<span class="cnt">${n}</span>` : ''}</a>`).join('');
    return `<div class="app">
      <header class="top"><a class="logo" href="${home()}"><img class="mark" src="img/logo.svg" alt=""><span class="wmk">Joba<b>Lab</b></span></a><span class="sp"></span>
        <a class="me" href="${me.role === 'teacher' ? '#m-profile' : '#s-profile'}" title="Профиль мен баптаулар">${av(accName(acc), Math.max(0, ACCOUNTS.indexOf(acc)), '', (me.role === 'teacher' ? P.teacher(S, me.id) : P.student(S, me.id))?.color)}<div>${esc(accName(acc))}<small>${acc.sub}</small></div></a>
        ${themeBtn()}<button class="out" data-act="logout">Шығу</button></header>
      <nav class="nav" aria-label="Мәзір">${links}${extraNav}</nav>
      <main class="body" id="main">${body}</main>
      <nav class="tabbar" aria-label="Мәзір">${navItems.slice(0, 5).map(([h, k, t, , col]) => `<a href="${h}" class="${on(h) ? 'on' : ''}">${mark(k, col)}${t}</a>`).join('')}</nav>
    </div>`;
  }

  // ---------- оқушы ----------
  const taskChip = (task, sid) => {
    const st = P.taskState(S, task, sid), sub = P.subOf(S, task, sid), d = P.daysFrom(task.due);
    if (st === 'checked') return `<span class="chip ok">${sub.score} / ${task.max}</span>`;
    if (st === 'redo') return '<span class="chip bad">қайта жасау</span>';
    if (st === 'submitted') return '<span class="chip b">тексеруде</span>';
    if (st === 'late') return '<span class="chip bad">мерзімі өтті</span>';
    return `<span class="chip ${d <= 1 ? 'w' : ''}">${rel(task.due)}</span>`;
  };
  const taskSub = (task, sid) => {
    const sub = P.subOf(S, task, sid), c = esc(P.club(S, task.clubId).short);
    const kind = task.kind === 'team' ? 'командалық' : 'жеке';
    const rem = P.remindersFor(S, sid).some((r) => r.taskId === task.id) && !sub ? ' · жауапты оқушы еске салды' : '';
    const gh = task.source === 'github' ? ` · GitHub issue #${task.issue}` : '';
    return `${c} · ${kind}${gh}${sub?.comment ? ' · мұғалім пікірі: ' + esc(sub.comment) : ''}${sub?.respComment ? ' · жауапты оқушы: ' + esc(sub.respComment) : ''}${rem}`;
  };
  const ghUrl = (t, sub) => `https://github.com/${t.repo}/${sub?.pr ? 'pull/' + sub.pr : 'issues/' + t.issue}`;
  const ghLink = (t, sub, label) => `<a class="btn g sm" href="${esc(ghUrl(t, sub))}" target="_blank" rel="noopener">${label || (sub?.pr ? 'PR #' + sub.pr : 'Issue #' + t.issue)} ↗</a>`;
  const extLink = (url, label) => /^https?:\/\//.test(url || '') ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label || url)}</a>` : esc(url || '');
  const compRow = (c, sid, withBtn = true) => {
    const [, cm, cd] = c.date.split('-').map(Number), reg = c.registered.includes(sid);
    const btn = !withBtn ? '' : reg ? `<button class="chip ok" data-act="reg" data-c="${c.id}" style="border:0" title="Тіркеуден шығу">тіркелдім</button>` : `<button class="btn sm" data-act="reg" data-c="${c.id}">Тіркелу</button>`;
    return `<div class="li"><div class="date"><div><b>${cd}</b><br><small>${MON[cm - 1]}</small></div></div><div class="t">${esc(c.title)}<small>${esc(c.place)} · ${esc(P.club(S, c.clubId).short)}</small></div>${btn}</div>`;
  };

  // Оқушының аккаунты: PBL-дегі өз аккаунты және оған байланған GitHub (GitHub тек VibeCoders-те сұралады).
  function acctCard(sid) {
    const st = P.student(S, sid), vc = P.clubIdsOf(S, sid).includes('v');
    const gh = st.github ? `<span class="chip ok">GitHub · ${esc(st.github)}</span>` : vc ? '<button class="chip w" data-act="ghlink" style="border:0">GitHub байланыспаған</button>' : '';
    return `<div class="acct">${avS(sid, 's')}<div class="t"><b>${nm(sid)}</b><small>${esc(st.cls)} · JobaLab аккаунты</small><div class="acct-ch"><span class="chip b">JobaLab ✓</span>${gh}</div></div></div>`;
  }

  // Барлық оқушыға ортақ мәзір: компьютерде де, телефонда да сол ретпен.
  const openTasks = (sid) => P.tasksFor(S, sid).filter((t) => ['todo', 'redo', 'late'].includes(P.taskState(S, t, sid))).length;
  const studentMenu = (sid) => [['#s', 'home', tr('nav.home')], ['#s-tasks', 'task', tr('nav.tasks'), openTasks(sid) || ''], ['#s-projects', 'proj', tr('nav.myProjects')], ['#s-comps', 'cup', tr('nav.comps')], ['#s-team', 'team', tr('nav.myTeam')], ['#s-profile', 'user', tr('nav.profile')]];
  // Мәзірдегі ұйымдар: ашық тұрған ұйымда бірнеше команда болса, астынан командалар тізімі ашылады
  function clubsNav(cids, teamsIn, clubHref, teamBase, cnt = () => 0) {
    const [a, b, c] = location.hash.slice(1).split('-');
    const cur = a === 'club' ? b : b === 'team' ? P.team(S, c)?.clubId ?? c : '';
    return '<h6>Ұйымдар</h6>' + cids.map((id) => { const ts = teamsIn(id), n = cnt(id), many = ts.length > 1;
      return `<a href="${clubHref(id, ts)}" class="${id === cur ? 'on' : ''}" ${many ? `aria-expanded="${id === cur}"` : ''}><span class="dot" style="background:${P.club(S, id).color}"></span>${esc(P.club(S, id).short)}${n ? `<span class="cnt">${n}</span>` : ''}</a>`
        + (many && id === cur ? `<div class="subnav">${ts.map((t) => `<a href="${teamBase}-${t.id}" class="${t.id === c ? 'on' : ''}">${esc(t.name)}</a>`).join('')}</div>` : ''); }).join('');
  }
  const studentClubs = (sid) => clubsNav(P.clubIdsOf(S, sid), (c) => P.teamsOf(S, sid).filter((t) => t.clubId === c), (c, ts) => `#s-team-${ts.length === 1 ? ts[0].id : c}`, '#s-team');
  function studentNav(sid) {
    const open = P.tasksFor(S, sid).filter((t) => ['todo', 'redo', 'late'].includes(P.taskState(S, t, sid))).length;
    const items = studentMenu(sid, open);
    return { items, extra: studentClubs(sid) + acctCard(sid) };
  }

  function viewStudentHome(sid) {
    const st = P.student(S, sid), teams = P.teamsOf(S, sid), clubs = P.clubIdsOf(S, sid);
    const ns = P.nextSession(S, teams.map((t) => t.id));
    const inOlymp = clubs.includes('o');
    const lv = P.level(S, sid), att = P.attendanceStats(S, sid);
    const week = [...Array(7)].map((_, i) => S.solves.filter((x) => x.studentId === sid && P.daysFrom(x.date) === i - 6).length);
    const nsText = ns ? `${ns.at.toDateString() === new Date().toDateString() ? 'Бүгін' : DAYS[ns.at.getDay()]} ${ns.time} · ${esc(P.club(S, ns.clubId).short)} · ${esc(P.club(S, ns.clubId).room)}` : 'Сабақ кестесі жоқ';
    const tasks = P.tasksFor(S, sid).filter((t) => P.taskState(S, t, sid) !== 'checked' || P.daysFrom(t.due) >= -7).slice(0, 4);
    const comps = P.competitionsFor(S, sid).slice(0, 3);
    const prog = S.progress[sid] || {};
    const weak = Object.entries(prog).sort((a, b) => a[1] - b[1])[0];
    return `
    <div class="hello hero"><div class="hero-t"><span class="k">${esc(st.cls)} · ${clubs.map((c) => esc(P.club(S, c).short)).join(', ')}</span><h3>Қайырлы күн, ${esc(st.name.split(' ')[0])}</h3><span class="chip b">${ic('cal')}${esc(nsText)}</span></div><span class="sp"></span>
      ${P.responsibleTeams(S, sid).length ? '<a class="btn g" href="#r">Жауапты оқушы бөлімі</a>' : ''}${inOlymp ? `<button class="btn" data-act="solve">${ic('plus')}Шығарған есепті қосу</button>` : ''}</div>
    ${inOlymp ? `<div class="c s4" style="display:flex;gap:16px;align-items:center"><div class="ring" style="background:conic-gradient(var(--b) ${lv.pct}%,var(--b2) 0)"><i>${lv.pct}%</i></div><div><div class="k">Деңгейім</div><div class="big">${lv.name}</div><div class="k">${lv.next ? `${lv.next} деңгейіне ${lv.left} есеп қалды` : 'Ең жоғары деңгей'}</div></div></div>
    <div class="c s4"><div class="k">Осы аптада шығарылды</div><div class="big">${week.reduce((a, b) => a + b, 0)} есеп</div><div class="spark" aria-hidden="true">${week.map((v, j) => `<span class="${j === 6 ? 't' : ''}" style="height:${6 + v * 12}px"></span>`).join('')}</div></div>` : ''}
    <div class="c ${inOlymp ? 's4' : 's6'}"><div class="k">Сабаққа қатысу</div><div class="big">${att.pct ?? '—'}${att.pct != null ? '%' : ''}</div><div class="bar" style="margin:10px 0 8px"><span style="width:${att.pct || 0}%"></span></div><div class="k">${att.total ? `${att.total} сабақтың ${att.came}-іне келдім` : 'Әзірге расталған белгі жоқ'}</div></div>
    <div class="c s7"><h4>Тапсырмалар <a href="#s-tasks">Барлығы</a></h4>${tasks.map((t) => `<div class="li">${clubDot(t.clubId)}<div class="t">${esc(t.title)}<small>${taskSub(t, sid)}</small></div>${taskChip(t, sid)}</div>`).join('') || empty('Тапсырма жоқ')}</div>
    <div class="c s5"><h4>Маған арналған жарыстар <a href="#s-comps">Барлығы</a></h4>${comps.map((c) => compRow(c, sid)).join('') || empty('Алдағы жарыс жоқ')}</div>
    ${inOlymp ? `<div class="c s7"><h4>Тақырыптар картасы ${weak ? `<span class="k">Келесі тақырып: ${esc(weak[0].toLowerCase())}</span>` : ''}</h4>${Object.entries(prog).map(([t, p]) => `<div class="trow"><span>${esc(t)}</span><div class="bar"><span style="width:${p}%"></span></div><b>${p}%</b></div>`).join('') || empty('Әзірге дерек жоқ')}</div>` : ''}
    ${clubs.includes('v') ? vcBlock(sid) : ''}
    <div class="c s5"><h4>Командам <a href="#s-team">Ашу</a></h4>${teams.map((t) => `<div class="li"><div class="avs">${t.memberIds.slice(0, 5).map((m) => avS(m)).join('')}</div><div class="t">${esc(t.name)}<small>${t.memberIds.length} мүше · жауапты: ${nm(t.responsibleId)}</small></div>${clubDot(t.clubId)}</div>`).join('')}</div>`;
  }

  // VibeCoders: GitHub байланысы, деңгейлер жолы және қазіргі деңгей.
  function vcBlock(sid) {
    const st = P.student(S, sid), cur = P.levelOf(S, sid), L = window.PBL_LEVELS;
    const gh = st.github ? `<span class="chip ok">GitHub: ${esc(st.github)}</span>`
      : `<div class="banner" style="background:var(--v,#0fb5a6)"><div class="t"><b>GitHub-ты байланыстыр</b><small>VibeCoders тапсырмалары GitHub Issues-тен келеді</small></div><button class="btn" data-act="ghlink">Байланыстыру</button></div>`;
    const path = L.map((l) => `<div class="trow" style="grid-template-columns:28px minmax(0,1fr) auto"><b style="color:${l.n < cur ? 'var(--ok)' : l.n === cur ? 'var(--b)' : 'var(--mu)'}">${l.n < cur ? '✓' : l.n}</b><span ${l.n > cur ? 'class="k"' : ''}>${esc(l.title)}${l.note ? ` <span class="k">(${esc(l.note)})</span>` : ''}</span>${l.n === cur ? '<span class="chip b">қазір</span>' : ''}</div>`).join('');
    const lv = L[cur - 1], w = S.levelWork[sid];
    let task = '';
    if (lv.criteria) {
      const ai = w?.ai ? `<div class="mem" style="margin-top:10px"><b>ЖИ тексеруі <span class="chip w">үлгі нәтиже</span></b>${lv.criteria.map((c, i) => `<div class="trow" style="grid-template-columns:minmax(0,1fr) 42px"><span>${esc(c.t)}<br><span class="k">${esc(w.ai.comments[i])}</span></span><b>${w.ai.scores[i]} / ${c.max}</b></div>`).join('')}<div class="k">Соңғы бағаны мұғалім не жауапты оқушы растайды.</div></div>` : '';
      const state = !w ? '' : w.status === 'checked' ? `<span class="chip ok">${w.score} / 20</span>` : w.status === 'redo' ? '<span class="chip bad">қайта жасау</span>' : '<span class="chip b">тексеруде</span>';
      task = `<h5 style="margin:14px 0 6px">Тапсырма ${state}</h5><ol style="margin:0;padding-left:18px">${lv.criteria.map((c) => `<li>${esc(c.t)} · ${c.max} ұпай</li>`).join('')}</ol>
        ${w ? `<div class="k" style="margin-top:6px">Жіберілгені: ${extLink(w.url)}</div>` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn sm" data-act="lvlsend">${w ? 'Қайта жіберу' : 'Жұмысты жіберу'}</button>${w && w.status !== 'checked' ? `<button class="btn g sm" data-act="aicheck" ${P.aiLeft(S, sid) <= 0 ? 'disabled' : ''}>ЖИ-мен тексеру (бүгін ${P.aiLeft(S, sid)} рет қалды)</button>` : ''}</div>${ai}`;
    } else task = `<p class="k">Тапсырмасы: ${esc(lv.make)}. Критерийлері кейін қосылады.</p>`;
    return `<div class="c s7"><h4>VibeCoders: ${cur}-деңгей, ${esc(lv.title)} ${gh}</h4>
      ${lv.lesson ? `<h5 style="margin:0 0 4px">Қысқа сабақ</h5><p style="margin:0 0 8px">${esc(lv.lesson)}</p><h5 style="margin:0 0 4px">Мысал</h5><p style="margin:0" class="k">${esc(lv.example)}</p>` : `<p style="margin:0">Не білесіз: ${esc(lv.know)}</p>`}
      ${task}</div>
    <div class="c s5"><h4>Деңгейлер жолы</h4>${path}<p class="k" style="margin:8px 0 0">Өте алмасаңыз да, үйірмеде қалып, өз қарқыныңызбен жүресіз.</p></div>
    <div class="c s12"><h4>Үйірменің алғашқы жұмыстары</h4>${S.firstWorks.map((f) => `<div class="li">${avS(f.studentId, 's')}<div class="t">${nm(f.studentId)}<small>${esc(f.title)}</small></div>${extLink(f.url, 'Ашу ↗')}</div>`).join('')}</div>`;
  }

  // Тапсырмалар: үш көрініс (Kanban, тізім, күнтізбе) және Менікі / Команданікі / Барлығы сүзгісі
  const segBtns = (act, cur, opts) => `<div class="seg vs">${opts.map(([v, t, i]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${cur === v}">${i ? ic(i) : ''}${t}</button>`).join('')}</div>`;
  function taskRow(t, sid) {
    const st = P.taskState(S, t, sid), canSend = st === 'todo' || st === 'late' || st === 'redo';
    const act = t.source === 'github' ? ghLink(t, P.subOf(S, t, sid)) : canSend ? `<button class="btn sm" data-act="send" data-t="${t.id}">Жіберу</button>` : '';
    return { st, act, sub: `${taskSub(t, sid)} · мерзімі ${dmy(t.due)}` };
  }
  // VibeCoders деңгейлері: әр деңгейде ретімен орындалатын қадамдар, әрқайсысы шағын сабақ
  // Деңгейлер: өту үшін практикалық тапсырма жеткілікті; нұсқаулықта (3 модуль × 4 қадам) үйренетін бәрі бар.
  const GSTG = [['Көр', 'eye'], ['Түсін', 'bulb'], ['Тексер', 'help'], ['Жаса', 'task']];
  const gloss = (t) => esc(t).replace(/\[([^\]]+)\]/g, '<span class="g-gl">[$1]</span>');
  function guideStage(L, G, m) {
    const M = G.mods[m], st = L.steps[m];
    if (ui.gstg === 0) return `<div class="g-see"><div class="g-dw" data-z="${m}">${G.svg()}</div><ol class="g-pts">${M.pts.map((x) => `<li><span>${gloss(x)}</span></li>`).join('')}</ol></div>`;
    if (ui.gstg === 1) return `<div class="g-und">${masc(G.pose, 'g-big')}<div class="g-bub"><p class="g-ana">${esc(M.ana)}</p><p>${esc(st.lesson)}</p></div></div>`;
    if (ui.gstg === 2) { const [q, opts, ok] = M.q, a = ui.gans;
      return `<div class="g-quiz"><b>${esc(q)}</b>${opts.map((o, i) => `<button type="button" class="g-opt ${a === null ? '' : i === ok ? 'right' : i === a ? 'wrong' : ''}" data-act="gans" data-v="${i}" ${a === null ? '' : 'disabled'}><span>${'АӘБ'[i]}</span>${esc(o)}</button>`).join('')}
        ${a === null ? '' : a === ok ? `<div class="g-fb ok">${masc('jump', 'g-sm')}<span><b>Дұрыс!</b> Келесі қадамға өте бер.</span></div>` : `<div class="g-fb bad">${masc('thinking', 'g-sm')}<span><b>Тағы ойланып көр.</b> «Көр» қадамындағы сызбаға қайта қарашы.</span><button type="button" class="btn g sm" data-act="gretry">Қайта көру</button></div>`}</div>`; }
    return `<div class="g-fb">${masc('checklist', 'g-sm')}<span><span class="k">Жаттығу</span><br><b>${esc(st.do)}</b></span></div>`;
  }
  function levelsView(sid) {
    const lv = P.levelProgress(S, sid), cur = lv.find((l) => l.state === 'current'), all = P.allLevelsDone(S, sid);
    const pick = lv.find((l) => l.n === ui.lvl) || cur || lv[lv.length - 1];
    const G = (window.PBL_GUIDE || [])[pick.n - 1], m = Math.min(ui.gmod, 2);
    const side = lv.map((l) => `<button type="button" class="lvl ${l === pick ? 'on' : ''} ${l.state === 'done' ? 'ok' : l.state === 'current' ? 'now' : 'off'}" data-act="lvl" data-v="${l.n}"><b>${l.state === 'done' ? '✓' : l.n}</b><span>${esc(l.title)}<small>${l.state === 'done' ? 'Өтті' : l.state === 'current' ? 'Қазір осы деңгей' : 'Жабық'}</small></span></button>`).join('');
    const task = pick.state === 'done' ? `<div class="g-fb ok">${ic('chk')}<span><b>Деңгей өтілді.</b>${pick.work ? ` Жұмысың: ${extLink(pick.work.url)} · ${dmy(pick.work.at)}` : ''}</span></div>`
      : pick.state === 'current' ? `<button class="btn" data-act="lvldone" data-v="${pick.n}">${ic('chk')}Тапсырманы жіберу</button>`
      : `<p class="k" style="margin:0">${ic('lock')} ${pick.n - 1}-деңгейдің тапсырмасын жібергенде ашылады. Нұсқаулықты қазір де оқуға болады.</p>`;
    const guide = G ? `<div class="g-guide" style="--lc:${G.col}"><h4>Нұсқаулық <span class="k">· үйренгің келсе, бәрі осында</span></h4>
      <div class="g-mods">${pick.steps.map((x, i) => `<button type="button" class="g-mod ${i === m ? 'on' : ''}" data-act="gmod" data-v="${i}"><span>${i + 1}</span>${esc(x.t)}</button>`).join('')}</div>
      <div class="g-stp" role="tablist">${GSTG.map(([n, k], i) => `<button type="button" role="tab" aria-selected="${i === ui.gstg}" data-act="gstg" data-v="${i}">${ic(k)}${n}</button>`).join('')}</div>
      <div class="g-body">${guideStage(pick, G, m)}</div>
      <div class="row-c" style="gap:8px">${ui.gstg > 0 ? `<button type="button" class="btn g sm" data-act="gstg" data-v="${ui.gstg - 1}">Артқа</button>` : ''}<span class="sp"></span>${ui.gstg < 3 ? `<button type="button" class="btn g sm" data-act="gstg" data-v="${ui.gstg + 1}">${['Түсіндірмеге', 'Тексеруге', 'Жаттығуға'][ui.gstg]} →</button>` : m < 2 ? `<button type="button" class="btn g sm" data-act="gmod" data-v="${m + 1}">Келесі модуль →</button>` : ''}</div></div>` : '';
    const teamBox = `<div class="c s12 lockbox ${all ? 'open' : ''}">${ic(all ? 'users' : 'lock')}<div><b>Команда тапсырмалары</b><div class="k">${all ? 'Барлық деңгей бітті: команда тапсырмалары ашылды.' : 'Алдымен жүйенің тапсырмалары: 9 деңгейдің практикалық тапсырмасын орындағанда команда тапсырмалары ашылады.'}</div></div></div>`;
    return `<div class="c s4 lvls"><h4>VibeCoders деңгейлері</h4>${side}</div>
      <div class="c s8 g-lv"><h4>${pick.n}-деңгей: ${esc(pick.title)} <span class="chip ${pick.state === 'done' ? 'ok' : pick.state === 'current' ? 'b' : ''}">${pick.state === 'done' ? 'өтті' : pick.state === 'current' ? 'қазір' : 'жабық'}</span></h4>
      <div class="g-task"><span class="k">Деңгейден өту үшін</span><b>${esc(pick.make)}</b><span class="k">Үйренетінің: ${esc(pick.know)}</span>${task}</div>${guide}</div>${teamBox}`;
  }
  function viewStudentTasks(sid, view) {
    if (['kanban', 'list', 'cal', 'levels'].includes(view)) ui.tview = view; // #s-tasks-levels сияқты сілтеме
    const { list, cols, locked } = P.taskBoard(S, sid, ui.tfilter);
    const inVc = P.clubIdsOf(S, sid).includes('v');
    const head = `<div class="hello"><h3>Тапсырмалар</h3><span class="sp"></span>${segBtns('tview', ui.tview, [['kanban', 'Kanban', 'task'], ['list', 'Тізім', 'proj'], ['cal', 'Күнтізбе', 'cal'], ...(inVc ? [['levels', 'Деңгейлер', 'cup']] : [])])}</div>
      <div class="s12 row-c" style="gap:8px">${segBtns('tfilter', ui.tfilter, [['mine', 'Менікі'], ['team', 'Команданікі'], ['all', 'Барлығы']])}<span class="k">${list.length} тапсырма</span></div>`;
    let body;
    if (ui.tview === 'levels' && inVc) return head.replace(/<div class="s12 row-c"[\s\S]*$/, '') + levelsView(sid);
    if (ui.tview === 'kanban') {
      body = [['todo', 'Істеу керек'], ['review', 'Тексеруде'], ['done', 'Бітті']].map(([k, title]) => `<div class="c s4 kcol"><h4>${title} <span class="chip">${cols[k].length}</span></h4>${cols[k].map((t) => { const r = taskRow(t, sid);
        return `<div class="kcard">${clubDot(t.clubId)}<div class="t"><b>${esc(t.title)}</b><small>${r.sub}</small><div class="row-c" style="gap:6px;margin-top:6px">${taskChip(t, sid)}${r.act}</div></div></div>`; }).join('') || empty('Бос')}</div>`).join('');
    } else if (ui.tview === 'cal') {
      const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
      const days = Array.from({ length: 35 }, (_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return d; });
      const by = (d) => list.filter((t) => t.due === P.isoLocal(d));
      const late = list.filter((t) => P.taskState(S, t, sid) === 'late');
      body = `<div class="c s12"><div class="cal">${['Дс', 'Сс', 'Ср', 'Бс', 'Жм', 'Сб', 'Жс'].map((x) => `<div class="cal-h">${x}</div>`).join('')}${days.map((d) => `<div class="cal-d ${d.toDateString() === new Date().toDateString() ? 'today' : ''}"><span>${d.getDate()}</span>${by(d).map((t) => `<em style="border-color:${P.club(S, t.clubId).color}" title="${esc(t.title)}">${esc(t.title)}</em>`).join('')}</div>`).join('')}</div>
        ${late.length ? `<p class="k" style="margin:10px 0 0">Мерзімі өтіп кеткен: ${late.map((t) => esc(t.title)).join(', ')}</p>` : ''}</div>`;
    } else {
      body = `<div class="c s12">${list.map((t) => { const r = taskRow(t, sid); return `<div class="li">${clubDot(t.clubId)}<div class="t">${esc(t.title)}<small>${r.sub}</small></div>${taskChip(t, sid)}${r.act}</div>`; }).join('') || empty('Тапсырма жоқ')}</div>`;
    }
    const lockNote = locked.length ? `<p class="k s12">${ic('lock')} ${locked.length} команда тапсырмасы 9 деңгейді бітіргенде ашылады.</p>` : '';
    return head + body + lockNote + '<p class="k s12">VibeCoders тапсырмалары GitHub Issues-тен келеді: жұмысты GitHub-та pull request етіп жібересіз.</p>';
  }

  // Жобаларым: әр жобаның алғашқы беті шағын терезеде көрінеді.
  // Жобалар: үш қойынды — Менің жобам, Команданың жобасы, Галерея (бәріне ашық)
  const VIS = { team: 'команда көреді', lyceum: 'лицей көреді', public: 'галереяда' };
  // GitHub деректері JobaLab ішінде, өз стилімізде, қазақша (GitHub-тың өз беті не ендірмесі емес)
  function ghBlock(g, small) {
    if (!g) return '';
    const ago = (d) => { const n = -P.daysFrom(d); return n <= 0 ? 'бүгін' : n === 1 ? 'кеше' : n + ' күн бұрын'; };
    if (small) return `<div class="k">${ic('gh')} ${g.commits} өзгеріс${g.last ? ` · соңғысы ${ago(g.last.date)}` : ''}</div>`;
    return `<div class="ghb"><div class="ghr">${ic('gh')}<b>${esc(g.repo)}</b>${g.lang ? `<span class="chip">${esc(g.lang)}</span>` : ''}</div>
      <div class="ghs"><span><b>${g.commits}</b> өзгеріс (commit)</span><span><b>${g.prs}</b> ашық PR</span><span><b>${g.issues}</b> тапсырма (issue)</span></div>
      <div class="k">${g.last ? `Соңғы өзгеріс: «${esc(g.last.msg)}» · ${g.last.by ? personName(g.last.by) : esc(g.last.name)} · ${ago(g.last.date)}` : 'Әзірге өзгеріс жоқ'}</div>
      <div class="ghp2">${g.people.filter((m) => P.student(S, m)).map((m) => avS(m, 's')).join('')}<span class="k">${g.people.length} қатысушы</span></div></div>`;
  }
  const personName = (id) => esc((P.student(S, id) || P.teacher(S, id))?.name ?? '—');
  // GitHub issue-лары: ашық тапсырмалар, кімге берілгені
  const ghIssues = (list) => list.flatMap((g) => (g.tasks || []).map((t) => `<div class="li"><div class="t">${esc(t.title)}<small>${esc(g.repo)} · issue #${t.n} · ${t.who.map((w) => (w.id ? personName(w.id) : esc(w.name))).join(', ') || 'ешкімге берілмеген'}</small></div><a class="btn g sm" href="https://github.com/${esc(g.repo)}/issues/${t.n}" target="_blank" rel="noopener">Ашу ↗</a></div>`)).join('');
  const orgsOf = (cids) => [...new Set(cids.map((c) => P.club(S, c)?.githubOrg).filter(Boolean))];
  // Мұғалімге: үйірмелерге байланған GitHub ұйымдарының реполары не issue-лары. Демода жоқ.
  function orgBlock(kind, cids) {
    if (!DB) return '';
    return orgsOf(cids).map((org) => {
      const head = `<h4 class="s12 sec-h">${ic('gh')}GitHub · ${esc(org)}</h4>`, list = gh.orgs[org.toLowerCase()];
      if (!DB.ghToken(uid)) return `${head}<div class="c s12 row-c"><span>Ұйымның жобалары мен тапсырмаларын тікелей көру үшін GitHub-пен байланысыңыз.</span><span class="sp"></span><button class="btn gh" data-act="ghlink">${GH_MARK}GitHub-пен байланысу</button></div>`;
      const note = gh.error ? `<p class="k s12" style="margin:0">${esc(gh.error)}</p>` : '';
      if (!list) return `${head}${note}${gh.error ? '' : `<div class="c s12">${empty(list === null ? 'GitHub-та мұндай ұйым табылмады. «Ұйымды баптау» ішіндегі атауын тексеріңіз.' : 'GitHub-тан жүктеліп жатыр…')}</div>`}`;
      if (kind === 'issues') return `${head}${note}<div class="c s12">${ghIssues(list) || empty('Ашық issue жоқ')}</div>`;
      return `${head}${note}${list.map((g) => `<article class="c s4 proj">${ghBlock(g)}<a class="more" href="https://github.com/${esc(g.repo)}" target="_blank" rel="noopener">GitHub-та ашу ↗</a></article>`).join('') || `<div class="c s12">${empty('Көрінетін репо жоқ. GitHub App ұйымға орнатылғанын тексеріңіз.')}</div>`}`;
    }).join('');
  }
  function shotOf(x) {
    const cl = x.clubId && P.club(S, x.clubId);
    return x.url ? `<a class="shot" href="${esc(x.url)}" target="_blank" rel="noopener" aria-label="${esc(x.title)}: сайтты ашу"><iframe src="${esc(x.url)}" loading="lazy" sandbox="allow-scripts" tabindex="-1" title="${esc(x.title)}"></iframe></a>`
      : `<div class="shot none" style="--cc:${cl ? cl.color : 'var(--li)'}"><span>${esc(x.title.slice(0, 1))}</span><small>Сайты әлі жоқ</small></div>`;
  }
  const projChip = (x) => { const tm = x.teamId && P.team(S, x.teamId); return `<span class="chip ${tm ? 'b' : ''}">${tm ? esc(tm.name) : P.teacher(S, x.ownerId) ? 'Мұғалім жобасы' : 'жеке'}</span>`; };
  function projCard(x, sid) {
    const cl = x.clubId && P.club(S, x.clubId);
    const who = x.ownerId === sid ? 'Мен қостым' : nm(x.ownerId) + ' қосты';
    return `<article class="c s4 proj">${shotOf(x)}
      <h4>${esc(x.title)} ${projChip(x)}</h4>${x.desc ? `<p class="k" style="margin:0 0 4px">${esc(x.desc)}</p>` : ''}${ghBlock(x.gh)}
      <div class="k">${who}${cl ? ' · ' + esc(cl.short) : ''}${x.visibility ? ' · ' + VIS[x.visibility] : ''}${x.repo ? ' · репо: ' + (x.repo === 'org' ? 'qostbil' : 'өз аккаунты') : ''}${x.url ? ' · ' + extLink(x.url, 'сайтты ашу ↗') : ''}</div>${openLink(x)}</article>`;
  }
  const openLink = (x) => { const n = P.commentsOf(S, x.id).length; return `<a class="more" href="#${me.role === 'teacher' ? 'm' : 's'}-project-${x.id}">Жобаны ашу${n ? ` · ${n} пікір` : ''} →</a>`; };
  function commentsBlock(x) {
    if (x.visibility !== 'public') return '';
    const list = P.commentsOf(S, x.id), can = P.canComment(S, me.id, x);
    return `<div class="c s12"><h4>Пікірлер <span class="k">${can ? list.length : ''}</span><span class="sp"></span>${can ? `<button class="btn g sm" data-act="addcomment" data-p="${esc(x.id)}">${ic('plus')}Пікір жазу</button>` : ''}</h4>${can
      ? list.map((c) => `<div class="li">${av(c.name, S.students.findIndex((s) => s.id === c.authorId), 's', person(c.authorId)?.color)}<div class="t"><b>${esc(c.name)}</b>${P.teacher(S, c.authorId) ? ' <span class="chip">мұғалім</span>' : ''}<div style="white-space:pre-line;overflow-wrap:anywhere">${esc(c.body)}</div><small>${rel(P.isoLocal(new Date(c.at)))}</small></div>${P.canDeleteComment(S, me.id, c) ? `<button class="btn g sm" data-act="delcomment" data-c="${esc(c.id)}">Өшіру</button>` : ''}</div>`).join('') || empty('Әзірге пікір жоқ. Бірінші болып жазыңыз.')
      : '<p class="k">Пікірлер командаға қосылғаннан кейін ашылады.</p>'}</div>`;
  }
  // Мұғалім жобаларының ашық беті (#open): аккаунтсыз да ашылады. Базада тек pbl_open_projects берген бағандар бар.
  let openList = null; // null — әлі жүктелмеген, 'load' — жүктеліп жатыр, { error } — қате
  function loadOpen() {
    openList = 'load';
    DB.openProjects().then((r) => { openList = r; }, (e) => { openList = { error: DB.errorText(e) }; }).then(render);
  }
  function viewOpen() {
    if (DB && !openList) loadOpen();
    const list = DB ? openList : P.teacherProjects(S).map((x) => ({ ...x, descr: x.desc, author: P.teacher(S, x.ownerId).name, club: x.clubId && P.club(S, x.clubId).short }));
    const cards = list === 'load' ? `<div class="s12">${loader()}</div>` : list.error ? `<div class="c s12">${empty(esc(list.error))}</div>`
      : list.map((x) => `<article class="c s4 proj">${shotOf({ url: x.url, title: x.title })}<h4>${esc(x.title)} <span class="chip">Мұғалім жобасы</span></h4>${x.descr ? `<p class="k" style="margin:0">${esc(x.descr)}</p>` : ''}<div class="k">${esc(x.author)}${x.club ? ' · ' + esc(x.club) : ''}${x.url ? ' · ' + extLink(x.url, 'сайтты ашу ↗') : ''}</div></article>`).join('') || `<div class="c s12">${empty('Әзірге ашық жоба жоқ')}</div>`;
    return `<header class="top" style="min-height:64px"><a class="logo" href="${me ? home() : '#login'}"><img class="mark" src="img/logo.svg" alt=""><span class="wmk">Joba<b>Lab</b></span></a><span class="sp"></span>${themeBtn()}<a class="btn g" href="${me ? home() : '#login'}">${me ? 'Сайтқа қайту' : 'Кіру'}</a></header>
      <main class="body" id="main" style="margin:0 auto"><div class="hello"><h3>Мұғалімдердің жобалары</h3></div>${cards}</main>`;
  }
  // Жоба беті: Шолу және Команда қойындылары
  function viewProject(sid, pid) {
    const x = [...P.projectsFor(S, sid), ...(me.role === 'teacher' ? S.projects || [] : P.gallery(S))].find((p) => p.id === pid);
    if (!x) return errorView('Жоба табылмады', 'Жоба жойылған не сізге көрінбейтін болуы мүмкін.');
    const tm = x.teamId && P.team(S, x.teamId), cl = x.clubId && P.club(S, x.clubId);
    const members = tm ? (x.memberIds && x.memberIds.length ? x.memberIds : tm.memberIds) : [x.ownerId];
    const role = (m) => (m === x.ownerId ? 'жобаны ашқан' : tm && m === tm.responsibleId ? 'жауапты оқушы' : 'мүше');
    const tab = ui.ptab === 'team' ? 'team' : 'over';
    const body = tab === 'team'
      ? `<div class="c s12"><h4>Команда ${tm ? `<span class="chip b">${esc(tm.name)}</span>` : projChip(x)}</h4>${members.map((m) => `<div class="li">${avS(m, 's')}<div class="t">${nm(m)}<small>${esc(P.student(S, m)?.cls || '')} · ${role(m)}</small></div>${x.gh?.people.includes(m) ? '<span class="chip ok">GitHub-та өзгеріс жасаған</span>' : ''}</div>`).join('')}</div>`
      : `<div class="c s7">${x.desc ? `<p style="margin:0 0 8px">${esc(x.desc)}</p>` : ''}<div class="k">${cl ? esc(cl.short) + ' · ' : ''}${x.visibility ? VIS[x.visibility] : ''}${x.repo ? ' · репо: ' + (x.repo === 'org' ? 'qostbil' : 'өз аккаунты') : ''}</div>${x.url ? `<p>${extLink(x.url, 'Сайтты ашу ↗')}</p>` : ''}</div><div class="c s5"><h4>${tr('gh.data')}</h4>${ghBlock(x.gh) || empty(x.ghRepo ? esc(x.ghRepo) + ' байланған. Деректерін көру үшін GitHub-пен кіріңіз; репо жабық болса, сізге рұқсат керек.' : 'Репо әлі байланбаған')}${x.gh?.tasks?.length ? `<h4>Тапсырмалар (issue)</h4>${ghIssues([x.gh])}` : ''}${DB && x.ownerId === sid && !x.id.startsWith('fw') ? `<div class="row-c" style="gap:8px;margin-top:8px"><button class="btn g sm" data-act="projrepo" data-p="${esc(x.id)}">${x.ghRepo ? 'Репоны өзгерту' : 'Репо байланыстыру'}</button>${DB.ghToken(uid) ? '' : `<button class="btn g sm" data-act="ghlink">GitHub-пен байланысу</button>`}</div>` : ''}</div>`;
    return `<div class="hello"><h3>${esc(x.title)}</h3><span class="sp"></span><a class="btn g" href="#${me.role === 'teacher' ? 'm' : 's'}-projects">Барлық жобалар</a></div>
      <div class="s12">${segBtns('ptab', tab, [['over', 'Шолу'], ['team', `Команда · ${members.length}`]])}</div>${body}${commentsBlock(x)}`;
  }
  function viewStudentProjects(sid, tab) {
    tab = ['team', 'gallery'].includes(tab) ? tab : 'mine';
    const list = tab === 'team' ? P.projectsTeam(S, sid) : tab === 'gallery' ? P.gallery(S) : P.projectsMine(S, sid);
    const tabs = [['mine', '#s-projects', 'Менің жобам'], ['team', '#s-projects-team', 'Команданың жобасы'], ['gallery', '#s-projects-gallery', 'Галерея']]
      .map(([k, h, t]) => `<a href="${h}" role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}">${t}</a>`).join('');
    const none = { mine: 'Әзірге жеке жобаңыз жоқ. «Жоба қосу» батырмасын басыңыз.', team: 'Командаңыздың әзірге жобасы жоқ.', gallery: 'Галереяда әзірге жоба жоқ.' }[tab];
    return `<div class="hello"><h3>Жобаларым</h3><span class="sp"></span><button class="btn" data-act="addproj">${ic('plus')}Жоба қосу</button></div>
    <div class="s12 ptabs" role="tablist">${tabs}</div>
    ${tab === 'gallery' ? '<p class="k s12" style="margin:0">Галереяда авторлары «бәріне ашық» деп белгілеген жобалар мен мұғалімдердің жобалары тұр.</p>' : ''}
    ${list.map((x) => projCard(x, sid)).join('') || `<div class="c s12">${empty(none)}</div>`}`;
  }

  function viewStudentComps(sid) {
    const st = P.student(S, sid);
    return `<div class="hello"><h3>Маған арналған жарыстар</h3><span class="chip">${st.grade}-сынып · ${P.clubIdsOf(S, sid).map((c) => esc(P.club(S, c).short)).join(', ')}</span></div>
    <div class="c s12">${P.competitionsFor(S, sid).map((c) => compRow(c, sid)).join('') || empty('Сыныбыңызға және үйірмеңізге арналған алдағы жарыс жоқ')}</div>
    <p class="k s12">Тізім сыныбыңызға, үйірмеңізге және командаңызға қарай сүзіледі.</p>`;
  }

  // Команданың ортақ жобалары мен жарыстары (Командам бөлімі мен профильде)
  function teamShared(t) {
    const projs = (S.projects || []).filter((x) => x.teamId === t.id);
    const comps = S.competitions.filter((c) => c.clubId === t.clubId && c.registered.some((m) => t.memberIds.includes(m)));
    return `<div class="k" style="margin-top:10px"><b>Ортақ жобалар:</b> ${projs.map((x) => `<a href="#s-project-${x.id}">${esc(x.title)}</a>`).join(', ') || 'әзірге жоқ'}</div>
      <div class="k"><b>Жарыстар:</b> ${comps.map((c) => esc(c.title)).join(', ') || 'әзірге жоқ'}</div>`;
  }
  // sel: команданың не ұйымның id-і; бос болса, барлық командасы. Телефонда бүйір мәзір жоқ, сондықтан тізім бетте де тұрады.
  function viewStudentTeam(sid, sel) {
    const all = P.teamsOf(S, sid), one = all.find((t) => t.id === sel), cid = one?.clubId ?? (all.some((t) => t.clubId === sel) ? sel : '');
    const list = cid ? all.filter((t) => t.clubId === cid) : all, allHref = '#s-team' + (cid ? '-' + cid : '');
    const pick = list.length > 1 ? `<nav class="tabs" aria-label="Командалар">${[[allHref, 'Барлығы', !one], ...list.map((t) => [`#s-team-${t.id}`, esc(t.name), t === one])].map(([h, x, on]) => `<a href="${h}" class="${on ? 'on' : ''}">${x}</a>`).join('')}</nav>` : '';
    const canAdd = [...new Set(P.responsibleTeams(S, sid).map((t) => t.clubId))];
    return `<div class="hello"><h3>Командам</h3><span class="sp"></span>${canAdd.map((c) => `<button class="btn" data-act="teamadd" data-club="${c}">${ic('plus')}Команда құру${canAdd.length > 1 ? ' · ' + esc(P.club(S, c).short) : ''}</button>`).join('')}</div>${pick}` + ((one ? [one] : list).map((t) => {
      const ns = P.nextSession(S, [t.id]);
      return `<div class="c s6"><h4>${esc(t.name)} <span class="chip">${clubDot(t.clubId)}${esc(P.club(S, t.clubId).short)}</span></h4>
        <div class="k">Менің рөлім: <b>${[P.ROLES[t.roles?.[sid]], sid === t.responsibleId && 'жауапты оқушы'].filter(Boolean).join(', ') || 'мүше'}</b></div>
        <div class="k" style="margin-bottom:8px">${ns ? `Келесі сабақ: ${DAYS[ns.at.getDay()]} ${ns.time} · ${esc(P.club(S, t.clubId).room)}` : ''}</div>
        ${t.memberIds.map((m) => `<div class="li">${avS(m, 's')}<div class="t">${nm(m)}<small>${esc(P.student(S, m).cls)}</small></div>${P.ROLES[t.roles?.[m]] ? `<span class="chip">${P.ROLES[t.roles[m]]}</span>` : ''}${m === t.responsibleId ? '<span class="chip b">жауапты оқушы</span>' : ''}</div>`).join('')}
        ${teamShared(t)}</div>`;
    }).join('') || `<div class="c s12">${empty('Әзірге командада жоқсыз. Мұғалім қосқанда осында шығады.')}</div>`);
  }

  // ---------- жауапты оқушы ----------
  function respNav(sid) {
    // Жауапты оқушыда да ортақ мәзір, оның астында жауапты оқушының бөлімі.
    const resp = [['#r', 'chk', 'Қатысу'], ['#r-team', 'users', 'Команда бақылауы'], ['#r-review', 'task', 'Тексеру', P.respQueue(S, sid).length || '']];
    const on = (h) => location.hash === h;
    return { items: studentMenu(sid), extra: `<h6>Жауапты оқушы</h6>${resp.map(([h, k, t, n]) => `<a href="${h}" class="${on(h) ? 'on' : ''}">${ic(k)}${t}${n ? `<span class="cnt">${n}</span>` : ''}</a>`).join('')}${studentClubs(sid)}${acctCard(sid)}` };
  }
  const respTeam = (sid) => {
    const teams = P.responsibleTeams(S, sid);
    return teams.find((t) => t.id === (draft._team || '')) || teams[0];
  };
  const teamSelect = (sid, t) => {
    const teams = P.responsibleTeams(S, sid);
    return teams.length > 1 ? `<label>Команда<select data-act="pickteam">${teams.map((x) => `<option value="${x.id}" ${x === t ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>` : '';
  };

  function viewRespAttendance(sid) {
    const t = respTeam(sid);
    if (!t) return `<div class="c s12">${empty('Сіз әзірге ешбір команданың жауапты оқушысы емессіз.')}</div>`;
    const today = P.today();
    const rec = S.attendance.filter((a) => a.teamId === t.id && a.date === today).sort((a) => (a.status === 'pending' ? -1 : 1))[0];
    const marks = draft[t.id] || (draft[t.id] = rec ? { ...rec.marks } : Object.fromEntries(t.memberIds.map((m) => [m, 'p'])));
    const cnt = (k) => Object.values(marks).filter((v) => v === k).length;
    const ns = P.nextSession(S, [t.id]);
    const state = rec?.status === 'confirmed' ? '<span class="chip ok">Мұғалім растады</span>' : rec ? '<span class="chip w">Мұғалім растауын күтуде</span>' : '';
    return `<div class="phonecol">
      <div><div class="k">${esc(t.name)} · ${ns ? ns.time : ''} · ${dmy(today)}</div><h3 style="margin:4px 0 0;font-size:20px">Бүгінгі қатысу</h3></div>
      ${teamSelect(sid, t)}
      ${state}
      <div class="sum"><div><b style="color:var(--ok)">${cnt('p')}</b>келді</div><div><b style="color:var(--warn)">${cnt('l')}</b>кешікті</div><div><b style="color:var(--bad)">${cnt('a')}</b>жоқ</div></div>
      <div class="mem">${t.memberIds.map((m) => `<div class="r">${avS(m, 's')}<span style="flex:1;font-size:13px" id="n-${m}">${nm(m)}</span></div>
        <div class="seg" role="group" aria-labelledby="n-${m}">${[['p', 'Келді'], ['l', 'Кешікті'], ['a', 'Жоқ']].map(([k, x]) => `<button class="${k}" aria-pressed="${marks[m] === k}" data-act="mark" data-m="${m}" data-v="${k}">${x}</button>`).join('')}</div>`).join('')}</div>
      <div class="k" style="text-align:center">Мұғалім растағанша белгі алдын ала тұрады</div>
      <button class="btn wide" data-act="sendatt" data-team="${t.id}" ${rec?.status === 'confirmed' ? 'disabled' : ''}>${ic('chk')}${rec ? 'Өзгерісті мұғалімге жіберу' : 'Мұғалімге жіберу'}</button>
    </div>`;
  }

  function viewRespTeam(sid) {
    const t = respTeam(sid);
    if (!t) return `<div class="c s12">${empty('Команда жоқ')}</div>`;
    const tasks = S.tasks.filter((x) => x.teamId === t.id && P.daysFrom(x.due) >= -3);
    const today = P.today();
    return `<div class="phonecol">
      <div><div class="k">Жауапты оқушы · ${nm(sid)}</div><h3 style="margin:4px 0 0;font-size:20px">${esc(t.name)}</h3></div>
      ${teamSelect(sid, t)}
      ${tasks.map((task) => {
        const miss = P.missing(S, task), sent = t.memberIds.length - miss.length;
        return `<div class="c"><h4>${esc(task.title)} <span class="chip">${dmy(task.due)}</span></h4>
          <div class="bar" style="margin-bottom:6px"><span style="width:${(sent / t.memberIds.length) * 100}%"></span></div>
          <div class="k">${t.memberIds.length} мүшенің ${sent}-і жіберді</div>
          ${miss.map((m) => {
            const done = S.reminders.some((r) => r.taskId === task.id && r.studentId === m && r.date === today);
            return `<div class="li">${avS(m, 's')}<div class="t">${nm(m)}</div><button class="btn g sm" data-act="remind" data-t="${task.id}" data-m="${m}" ${done ? 'disabled' : ''}>${done ? 'Еске салынды' : 'Еске салу'}</button></div>`;
          }).join('')}</div>`;
      }).join('') || `<div class="c">${empty('Ашық тапсырма жоқ')}</div>`}
      ${t.clubId === 'o' ? (() => {
        const rows = t.memberIds.map((m) => [m, P.solvesOf(S, m, 7).length]).sort((a, b) => b[1] - a[1]);
        const mx = Math.max(1, ...rows.map((r) => r[1]));
        return `<div class="c"><h4>Апталық есеп</h4>${rows.map(([m, v]) => `<div class="trow" style="grid-template-columns:96px minmax(0,1fr) 24px"><span>${nm(m)}</span><div class="bar"><span style="width:${(v / mx) * 100}%"></span></div><b>${v}</b></div>`).join('')}</div>`;
      })() : ''}
      <p class="k">Баға мен ұпай қоймайсыз, тапсырма бермейсіз және басқалардың жұмысын ашпайсыз. Белгілеріңізді мұғалім растайды.</p>
    </div>`;
  }

  // Тексеру жолы: мұғалім мен жауапты оқушыға ортақ. PR GitHub-та ашылады.
  function reviewRow({ task, sid, sub }, who) {
    const isT = who === 'teacher', col = P.club(S, task.clubId).color, by = me.id;
    const age = sub.at ? rel(sub.at) : '';
    const what = sub.pr ? `PR #${sub.pr} · ${sub.approvals.length ? 'мақұлдағандар: ' + sub.approvals.map((a) => (P.student(S, a) ? nm(a) : esc(P.teacher(S, a)?.name || a))).join(', ') : 'әлі мақұлданбаған'}`
      : sub.video ? `Бейне: ${extLink(sub.video, 'ашу ↗')}` : task.level ? `Сайт: ${extLink(sub.url, 'ашу ↗')}${sub.ai ? ` · ЖИ (үлгі): ${sub.ai.scores.reduce((a, b) => a + b, 0)} / 20` : ''}` : esc(sub.note || '');
    const scores = sub.respScore != null ? ` · жауапты оқушы бағасы: ${sub.respScore} / ${task.max}` : '';
    let acts;
    if (sub.pr) {
      const merge = P.canMerge(sub, sid, by, isT);
      acts = `${ghLink(task, sub, 'GitHub-та ашу')}${!isT && !sub.approvals.includes(by) ? `<button class="btn g sm" data-act="approve" data-t="${task.id}" data-m="${sid}">Мақұлдау</button>` : ''}<button class="btn g sm" data-act="redopr" data-t="${task.id}" data-m="${sid}">Түзетуге қайтару</button><button class="btn sm" data-act="merge" data-t="${task.id}" data-m="${sid}" ${merge ? '' : 'disabled title="Алдымен басқа біреу мақұлдауы керек"'}>Merge</button>`;
    } else acts = `<button class="btn g sm" data-act="${isT ? 'check' : 'rgrade'}" data-t="${task.id}" data-m="${sid}">${isT ? 'Тексеру' : 'Бағалау'}</button>`;
    return `<div class="li" style="flex-wrap:wrap"><span class="club" style="background:${col}" title="${esc(P.club(S, task.clubId).short)}"></span>${avS(sid, 's')}<div class="t">${nm(sid)} <span class="k">· ${age}</span><small>${esc(task.title)} · ${what}${scores}</small></div><span style="display:flex;gap:6px;flex-wrap:wrap">${acts}</span></div>`;
  }

  function viewRespReview(sid) {
    const q = P.respQueue(S, sid);
    return `<div class="phonecol">
      <div><div class="k">Жауапты оқушы · ${nm(sid)}</div><h3 style="margin:4px 0 0;font-size:20px">Тексеруге келгендер</h3></div>
      <div class="c">${q.map((x) => reviewRow(x, 'resp')).join('') || empty('Тексеретін жұмыс жоқ')}</div>
      <p class="k">Өз жұмысыңызды тексермейсіз. Merge үшін автордан басқа біреудің мақұлдауы керек. Сіз қойған баға мұғалімнің бағасымен қатар тұрады, журналға мұғалімнің бағасы барады.</p>
    </div>`;
  }

  // ---------- мұғалім ----------
  const myClubs = () => P.teacher(S, me.id).clubIds;
  // Мұғалімге де оқушыдағыдай ортақ мәзір; үйірмелер мәзірдің астында және әр бөлімнің ішінде.
  function teacherNav() {
    const pend = (c) => P.pendingAttendance(S, [c]).length + P.reviewQueue(S, [c]).length;
    const items = [['#m', 'home', tr('nav.home')], ['#m-tasks', 'task', tr('nav.tasks'), P.reviewQueue(S, myClubs()).length || ''], ['#m-projects', 'proj', tr('nav.projects')], ['#m-comps', 'cup', tr('nav.comps')], ['#m-team', 'team', tr('nav.teams')], ['#m-profile', 'user', tr('nav.profile')]];
    return { items, extra: clubsNav(myClubs(), clubTeams, (c) => `#club-${c}`, '#m-team', pend) };
  }
  const heatColor = (p) => `var(--h${p >= 75 ? 3 : p >= 50 ? 2 : p >= 25 ? 1 : 0})`;
  const clubTeams = (cid) => S.teams.filter((t) => t.clubId === cid);
  const clubStudents = (cid) => [...new Set(clubTeams(cid).flatMap((t) => t.memberIds))];

  function attBanner(a) {
    const t = P.team(S, a.teamId), v = Object.values(a.marks), n = (k) => v.filter((x) => x === k).length;
    return `<div class="banner">${avS(a.by)}<div class="t"><b>${nm(a.by)} ${a.date === P.today() ? 'бүгінгі' : dmy(a.date)} қатысуды жіберді</b><small>${esc(t.name)} · ${n('p')} келді, ${n('l')} кешікті, ${n('a')} жоқ</small></div>
      <button class="btn g" data-act="editatt" data-a="${a.id}">Өзгерту</button><button class="btn" data-act="confatt" data-a="${a.id}">${ic('chk')}Растау</button></div>`;
  }
    const compTable = (cid) => {
    const list = S.competitions.filter((c) => c.clubId === cid).sort((a, b) => a.date.localeCompare(b.date));
    return `<div class="tw"><table class="tbl"><thead><tr><th>Жарыс</th><th>Күні</th><th>Сыныптар</th><th>Тіркелді</th><th></th></tr></thead><tbody>${list.map((c) => `<tr><td>${esc(c.title)}<div class="k">${esc(c.place)}</div></td><td>${dmy(c.date)}</td><td>${c.grades.join(', ')}</td><td>${c.registered.length ? c.registered.map(nm).join(', ') : '—'}</td><td>${P.daysFrom(c.date) >= 0 ? `<button class="btn g sm" data-act="regmany" data-c="${c.id}">Тіркеу</button>` : '<span class="chip">өтті</span>'}</td></tr>`).join('')}</tbody></table></div>`;
  };

  function viewClub(cid, tab = 'overview') {
    if (!myClubs().includes(cid)) return `<div class="c s12">${empty('Бұл үйірме сізге қатысты емес.')}</div>`;
    const c = P.club(S, cid), teams = clubTeams(cid), studs = clubStudents(cid);
    const pend = P.pendingAttendance(S, [cid]), queue = P.reviewQueue(S, [cid]);
    const tabs = [['overview', 'Шолу'], ['students', 'Оқушылар'], ['tasks', 'Тапсырмалар'], ...(cid === 'v' ? [['levels', 'Деңгейлер']] : []), ['comps', 'Жарыстар'], ['resp', 'Жауапты оқушылар']];
    const head = `<div class="hello hero club-hero" style="--cc:${c.color}"><span class="club" style="background:${c.color};width:14px;height:14px"></span><h3>${esc(c.name)}</h3><span class="chip b">${teams.length} команда · ${studs.length} оқушы</span><span class="sp"></span>
      <button class="btn g" data-act="addcomp" data-club="${cid}">${ic('plus')}Жарыс қосу</button>${cid === 'v' ? '<span class="chip">Тапсырмалар GitHub Issues-тен келеді</span>' : `<button class="btn" data-act="addtask" data-club="${cid}">${ic('plus')}Тапсырма беру</button>`}</div>
      <nav class="tabs" aria-label="Үйірме бөлімдері">${tabs.map(([k, t]) => `<a href="#club-${cid}-${k}" class="${k === tab ? 'on' : ''}">${t}</a>`).join('')}</nav>`;
    const weekSolves = studs.reduce((n, s) => n + P.solvesOf(S, s, 7).length, 0);
    let body = '';
    if (tab === 'overview') {
      body = pend.map(attBanner).join('') +
        [['Оқушылар', studs.length, `${teams.length} команда`],
          cid === 'o' ? ['Осы аптада есеп', weekSolves, 'барлық команда'] : ['Тапсырмалар', S.tasks.filter((t) => t.clubId === cid).length, 'берілген'],
          ['Қатысу', (P.teamAttendancePct(S, teams.map((t) => t.id)) ?? '—') + '%', 'расталған сабақтар'],
          ['Тексеру керек', queue.length, 'жіберілген жұмыс']].map(([a, b, d]) => `<div class="c s3"><div class="k">${a}</div><div class="big">${b}</div><div class="k">${d}</div></div>`).join('') +
        (cid === 'o' ? teams.map((t) => `<div class="c s8"><h4>${esc(t.name)}: тақырыптар</h4><div class="tw"><div class="heat" style="--n:${c.topics.length}"><em></em>${c.topics.map((x) => `<em title="${esc(x)}">${esc(x)}</em>`).join('')}${t.memberIds.map((m) => `<em class="n">${nm(m)}</em>` + c.topics.map((x) => { const p = S.progress[m]?.[x] ?? 0; return `<span style="background:${heatColor(p)}" title="${nm(m)}, ${esc(x)}: ${p}%"></span>`; }).join('')).join('')}</div></div><div class="k" style="margin-top:10px">Түсі қанық болған сайын тақырып жақсы меңгерілген.</div></div>`).join('') : '') +
        `<div class="c s4"><h4>Тексеру кезегі <a href="#club-${cid}-tasks">${queue.length}</a></h4>${queue.slice(0, 4).map((x) => reviewRow(x, 'teacher')).join('') || empty('Тексеретін жұмыс жоқ')}</div>
         <div class="c s8"><h4>Жарыстарға тіркеу <a href="#club-${cid}-comps">Барлығы</a></h4>${compTable(cid)}</div>
         <div class="c s4"><h4>Жауапты оқушылар <a href="#club-${cid}-resp">Басқару</a></h4>${teams.map((t) => `<div class="li">${avS(t.responsibleId)}<div class="t">${nm(t.responsibleId)}<small>${esc(t.name)}</small></div></div>`).join('')}</div>` + orgBlock('repos', [cid]);
    } else if (tab === 'students') {
      body = (DB ? `<div class="c s12"><button class="btn" data-act="addstudent" data-club="${cid}">${ic('plus')}Оқушы қосу</button> <button class="btn g" data-act="resetpw" data-club="${cid}">Жаңа құпиясөз</button> <span class="k">Логин мен құпиясөзді сайт жасайды, оқушыға сіз бересіз.</span></div>` : '') + `<div class="c s12"><div class="tw"><table class="tbl"><thead><tr><th>Оқушы</th><th>Сынып</th><th>Команда</th>${cid === 'o' ? '<th>Деңгей</th><th>Есеп</th>' : ''}<th>Қатысу</th></tr></thead><tbody>${studs.map((s) => {
        const st = P.student(S, s), at = P.attendanceStats(S, s), lv = P.level(S, s);
        return `<tr><td style="display:flex;gap:8px;align-items:center">${avS(s, 's')}${nm(s)}</td><td>${esc(st.cls)}</td><td>${teams.filter((t) => t.memberIds.includes(s)).map((t) => esc(t.name)).join(', ')}</td>${cid === 'o' ? `<td>${lv.name}</td><td>${lv.solved}</td>` : ''}<td>${at.pct ?? '—'}${at.pct != null ? '%' : ''}</td></tr>`;
      }).join('')}</tbody></table></div></div>
        <div class="c s12"><h4>Командалар құрамы</h4>${teams.map((t) => `<div class="li">${ic('users')}<div class="t">${esc(t.name)}<small>${t.memberIds.length} оқушы · жауапты: ${t.responsibleId ? nm(t.responsibleId) : '—'}</small></div><button class="btn g sm" data-act="teamedit" data-t="${t.id}">Құрамын өзгерту</button></div>`).join('') || empty('Команда жоқ')}</div>`;
    } else if (tab === 'tasks') {
      const tasks = S.tasks.filter((t) => t.clubId === cid);
      body = `<div class="c s7"><h4>Берілген тапсырмалар</h4>${tasks.map((t) => { const tm = P.team(S, t.teamId); const sent = tm.memberIds.length - P.missing(S, t).length; return `<div class="li">${clubDot(cid)}<div class="t">${esc(t.title)}<small>${esc(tm.name)} · ${t.kind === 'team' ? 'командалық' : 'жеке'} · ${t.max} ұпай · ${sent}/${tm.memberIds.length} жіберді</small></div><span class="chip ${P.daysFrom(t.due) < 0 ? '' : 'b'}">${dmy(t.due)}</span></div>`; }).join('') || empty('Тапсырма әлі берілмеген')}</div>
        <div class="c s5"><h4>Тексеру кезегі</h4>${queue.map((x) => reviewRow(x, 'teacher')).join('') || empty('Тексеретін жұмыс жоқ')}</div>` + orgBlock('issues', [cid]);
    } else if (tab === 'levels') {
      body = `<div class="c s12"><div class="tw"><table class="tbl"><thead><tr><th>Оқушы</th><th>GitHub</th><th>Деңгей</th><th>1-деңгей жұмысы</th></tr></thead><tbody>${studs.map((s) => { const w = S.levelWork[s], st = P.student(S, s), l = P.levelOf(S, s);
        return `<tr><td>${nm(s)}</td><td>${st.github ? esc(st.github) : '<span class="chip w">байланыспаған</span>'}</td><td>${l}. ${esc(window.PBL_LEVELS[l - 1].title)}</td><td>${w ? `${extLink(w.url, 'сайт ↗')} · ${w.status === 'checked' ? w.score + ' / 20' : w.status === 'redo' ? 'қайта жасау' : 'тексеруде'}` : '—'}</td></tr>`; }).join('')}</tbody></table></div></div>
        <div class="c s12"><h4>Деңгей жұмыстары</h4>${P.levelWorks(S, studs).map((w) => `<div class="li">${avS(w.sid, 's')}<div class="t">${nm(w.sid)}<small>${w.n}-деңгей: ${esc(window.PBL_LEVELS[w.n - 1].title)} · ${dmy(w.at)}</small></div>${extLink(w.url, 'Ашу ↗')}</div>`).join('') || empty('Әзірге деңгей жұмысы жіберілмеген')}</div>
        <div class="c s12"><h4>Алғашқы жұмыстар</h4>${S.firstWorks.map((f) => `<div class="li">${avS(f.studentId, 's')}<div class="t">${nm(f.studentId)}<small>${esc(f.title)}</small></div>${extLink(f.url, 'Ашу ↗')}</div>`).join('')}</div>`;
    } else if (tab === 'comps') {
      body = `<div class="c s12">${compTable(cid)}</div>`;
    } else if (tab === 'resp') {
      body = `<p class="k s12">Жауапты оқушы команданың қатысуын белгілейді және тапсырма жібермегендерге еске салады. Белгісін сіз растайсыз.</p>` + (teams.map(teamCard).join('') || `<div class="c s12">${empty('Команда жоқ')}</div>`);
    }
    return head + body;
  }

  // ---------- профиль мен баптаулар (оқушыға да, мұғалімге де) ----------
  const PCOLORS = ['#2f5bff', '#ff7a1a', '#0fb5a6', '#e5484d', '#7a5af8', '#12a150', '#3b4456', '#c6f24e'];
  const cfMark = '<svg class="cf" viewBox="0 0 512 512" aria-hidden="true"><path fill="#998CF8" d="M59.11 154.91 256 40l196.89 114.91-65.29 38.11L256 116.68l-129.53 76.91Z"/><path fill="#352AAB" d="m59.11 154.91 67.36 38.68v119.98L256 390.48V472L59.11 357.44Z"/><path fill="#5F51E0" d="M256 270.39 452.89 154.91v81.86l-124.93 72.31v38.57l96.37-58.14v37.07l-96.37 57.34v45.13L256 472Z"/></svg>';
  // GitHub рұқсаттары: оқу мен жазу бөлек, qostbil ұйымы мен өз реполары бөлек
  const GH_LV = { none: 'gh.none', read: 'gh.read', write: 'gh.write' };
  const ghAccessText = (a) => `qostbil: ${tr(GH_LV[a.org]).toLowerCase()} · өз реполарым: ${tr(GH_LV[a.own]).toLowerCase()}${a.own !== 'none' && a.ownRepos?.length ? ' (' + a.ownRepos.map(esc).join(', ') + ')' : ''}`;
  // Демо: оқушының GitHub реполары (нақты нұсқада GitHub App тізімді өзі береді)
  const DEMO_REPOS = ['portfolio', 'first-site', 'python-practice'];
  const ghConsent = (a = { org: 'write', own: 'write', ownRepos: [] }, withLogin = true, login = '', repos = DEMO_REPOS) => `${withLogin ? `<label>${tr('gh.login')}<input name="gh" required maxlength="39" autocapitalize="none" spellcheck="false" autocomplete="username" value="${esc(login)}" placeholder="мысалы, aruzhan-t"></label>` : ''}
    ${[['org', 'gh.orgHint'], ['own', 'gh.ownHint']].map(([k, hint]) => `<fieldset class="ghp"><legend>${tr('gh.' + k)}</legend><div class="seg">${['none', 'read', 'write'].map((v) => `<label><input type="radio" name="${k}" value="${v}" ${a[k] === v ? 'checked' : ''}><span>${tr(GH_LV[v])}</span></label>`).join('')}</div>${k === 'own' ? `<div class="k">${tr('gh.pick')}:</div><div class="repos">${repos.map((r) => `<label class="chk"><input type="checkbox" name="repo" value="${esc(r)}" ${(a.ownRepos || []).includes(r) ? 'checked' : ''}>${esc(r)}</label>`).join('')}</div>` : ''}<p class="k">${tr(hint)}</p></fieldset>`).join('')}
    <p class="k" style="margin:0">${tr('gh.demo')}</p>`;
  const ghSave = (f, login) => { const role = me.role === 'teacher' ? 'teacher' : 'student';
    if (login !== undefined) { const r = P.setLink(S, role, me.id, 'github', login); if (r.error) return r; }
    const r = P.setGithubAccess(S, role, me.id, { org: f.get('org'), own: f.get('own'), ownRepos: f.getAll('repo') });
    if (r.error && login !== undefined) P.setLink(S, role, me.id, 'github', '');
    return r; };
  const syncGh = (f) => sync('set_github_access', { p_org: f.get('org'), p_own: f.get('own'), p_repos: f.get('own') === 'none' ? [] : f.getAll('repo') });

  // Мұғалімнің бақылау тақтасы (профильде): кім белсенді, кім артта қалып жатыр
  function monitorBoard(clubIds) {
    const cids = ui.mclub && clubIds.includes(ui.mclub) ? [ui.mclub] : clubIds;
    const teams = S.teams.filter((t) => cids.includes(t.clubId)), tid = teams.some((t) => t.id === ui.mteam) ? ui.mteam : '';
    const rows = P.monitor(S, cids, tid), behind = rows.filter((r) => r.behind).length;
    const ago = (d) => { if (!d) return '—'; const n = -P.daysFrom(d); return n <= 0 ? 'бүгін' : n === 1 ? 'кеше' : n + ' күн бұрын'; };
    return `<div class="c s12 mon"><h4>Бақылау тақтасы <span class="k">${rows.length} оқушы · ${behind ? `<b class="bad">${behind} оқушы артта қалып жатыр</b>` : 'бәрі қалыпты'}</span></h4>
      <div class="row-c" style="gap:8px;margin-bottom:8px"><select data-act="monclub" aria-label="Үйірме"><option value="">Барлық үйірме</option>${clubIds.map((c) => `<option value="${c}" ${ui.mclub === c ? 'selected' : ''}>${esc(P.club(S, c).short)}</option>`).join('')}</select>
      <select data-act="monteam" aria-label="Команда"><option value="">Барлық команда</option>${teams.map((t) => `<option value="${t.id}" ${tid === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>
      <div class="tbl"><table><thead><tr><th>Оқушы</th><th>Тапсырма</th><th>Кешіккен</th><th>GitHub</th><th>Қатысу</th><th>Соңғы белсенділік</th><th></th></tr></thead><tbody>
      ${rows.map((r) => `<tr class="${r.behind ? 'behind' : ''}"><td><span class="row-c" style="gap:8px">${avS(r.sid, 's')}${nm(r.sid)}</span></td><td>${r.done}/${r.total}</td><td>${r.late || '—'}</td><td>${r.commits ? `${r.commits} commit · ${r.prs} PR` : '—'}</td><td>${r.att === null ? '—' : r.att + '%'}</td><td>${ago(r.last)}</td>
        <td>${r.behind ? `<span class="chip w" title="${esc(r.why.join(', '))}">${esc(r.why[0])}</span>` : '<span class="chip ok">қалыпты</span>'}</td></tr>`).join('')}</tbody></table></div>
      <p class="k" style="margin:8px 0 0">Артта қалды деп белгіленеді: кешіккен тапсырма бар, қатысу 70%-дан төмен не 7 күннен астам белсенділік жоқ.</p></div>`;
  }

  function viewProfile(tab) {
    const isT = me.role === 'teacher', id = me.id, p = isT ? P.teacher(S, id) : P.student(S, id), st = P.settingsOf(S, me.role === 'teacher' ? 'teacher' : 'student', id);
    const idx = Math.max(0, isT ? ACCOUNTS.findIndex((a) => a.id === id) : S.students.findIndex((x) => x.id === id));
    const sub = isT ? `${p.clubIds.length} үйірме мұғалімі` : `${esc(p.cls)} · оқушы`;
    const skills = (p.skills || []).map((x) => `<span class="chip">${esc(x)}</span>`).join('');
    const link = (kind, label, mark, val) => `<div class="li">${mark}<div class="t">${label}<small>${val ? 'Байланысқан: ' + esc(val) : 'Байланыспаған'}${kind === 'github' && !DB && val && p.ghAccess ? '<br>' + ghAccessText(p.ghAccess) : ''}</small></div>${val ? `${kind === 'github' && !DB ? `<button class="btn g sm" data-act="ghaccess">${tr('gh.access')}</button>` : ''}<button class="btn g sm" data-act="unlink" data-k="${kind}">Ажырату</button>` : `<button class="btn sm" data-act="link" data-k="${kind}">Байланыстыру</button>`}</div>`;
    const hero = `<div class="hello hero prof-hero">${av(p.name, idx, 'xl', p.color)}<div class="hero-t"><span class="k">${sub}</span><h3>${esc(p.name)}</h3>${p.bio ? `<p class="bio">${esc(p.bio)}</p>` : '<p class="k">Өзіңіз туралы қысқаша жазыңыз.</p>'}${skills ? `<div class="skills">${skills}</div>` : ''}</div><span class="sp"></span><button class="btn" data-act="editprof">${ic('user')}Профильді өңдеу</button></div>`;
    const links = `<div class="c s6"><h4>Байланысқан аккаунттар</h4>
      <div class="li"><img class="mark sm" src="img/logo.svg" alt=""><div class="t">JobaLab<small>${isT ? 'Мұғалім аккаунты' : 'Логин: ' + esc(P.loginOf(p))}</small></div><span class="chip ok">негізгі</span></div>
      ${link('github', 'GitHub', `<span class="lic">${ic('gh')}</span>`, p.github)}${link('classflow', 'ClassFlow', `<span class="lic">${cfMark}</span>`, p.classflow)}
      <p class="k" style="margin:10px 0 0">${isT ? 'GitHub арқылы VibeCoders-тегі PR-ларды көресіз.' : 'GitHub VibeCoders тапсырмалары үшін, ClassFlow сабақ платформасымен бірге кіру үшін керек.'} ${DB ? 'GitHub-ты байланыстырғанда GitHub-тың өз беті ашылып, рұқсат сұрайды.' : 'Демо: нақты нұсқада байланыс GitHub пен ClassFlow-дың өз беті арқылы болады.'}</p></div>`;
    const seg = (name, val, opts) => `<div class="seg">${opts.map(([v, t]) => `<button type="button" data-act="setting" data-n="${name}" data-v="${v}" aria-pressed="${val === v}">${t}</button>`).join('')}</div>`;
    const chk = (k, t) => `<label class="chk"><input type="checkbox" data-act="setnotify" data-n="${k}" ${st.notify[k] ? 'checked' : ''}>${t}</label>`;
    const settings = `<div class="c s6"><h4>${tr('set.title')}</h4>
      <div class="set"><span>${tr('set.theme')}</span><div class="seg"><button type="button" data-act="theme" data-v="dark" aria-pressed="${theme() === 'dark'}">${ic('moon')}${tr('set.dark')}</button><button type="button" data-act="theme" data-v="light" aria-pressed="${theme() === 'light'}">${ic('sun')}${tr('set.light')}</button></div></div>
      <div class="set"><span>${tr('set.lang')}</span><div class="seg">${I18N.LANGS.map(([v, name, ready]) => ready ? `<button type="button" data-act="setting" data-n="lang" data-v="${v}" aria-pressed="${st.lang === v}">${name}</button>` : `<button type="button" disabled title="Аудармасы кейін қосылады">${name} · ${tr('set.later')}</button>`).join('')}</div></div>
      ${isT ? '' : `<div class="set"><span>${tr('set.privacy')}</span>${seg('privacy', st.privacy, [['teacher', 'Мұғалім'], ['club', 'Үйірме'], ['all', 'Бәрі']])}</div>`}
      <div class="set col"><span>${tr('set.notify')}</span>${isT ? chk('reviews', 'Тексеруге жаңа жұмыс келгенде') + chk('attendance', 'Жауапты оқушы қатысуды жібергенде') + chk('due', 'Жарыс жақындағанда') : chk('tasks', 'Жаңа тапсырма берілгенде') + chk('due', 'Мерзім жақындағанда') + chk('results', 'Жұмысым тексерілгенде')}</div>
      <p class="k" style="margin:0">Демо: таңдауыңыз сақталады, хабарландыру нақты нұсқада іске қосылады.</p></div>`;
    const security = `<div class="c s12 row-c"><h4>Қауіпсіздік</h4><span class="sp"></span><button class="btn g" data-act="pwd">Құпиясөзді өзгерту</button><button class="btn g" data-act="logout">Шығу</button></div>`;
    const base = isT ? '#m-profile' : '#s-profile', inSet = tab === 'settings';
    const top = hero + `<nav class="tabs" aria-label="Профиль бөлімдері">${[[base, tr('nav.profile'), !inSet], [base + '-settings', tr('set.title'), inSet]].map(([h, x, on]) => `<a href="${h}" class="${on ? 'on' : ''}">${x}</a>`).join('')}</nav>`;
    if (inSet) return top + settings + security;
    if (isT) {
      const clubs = p.clubIds.map((c) => { const cl = P.club(S, c), ses = S.sessions.filter((x) => x.clubId === c);
        return `<div class="li">${clubDot(c)}<div class="t">${esc(cl.name)}<small>${esc(cl.room || '')}${ses.length ? ' · ' + ses.map((x) => DAYS[x.day].slice(0, 2) + ' ' + x.time).join(', ') : ''}</small></div><a href="#club-${c}">Ашу →</a></div>`; }).join('');
      return top + monitorBoard(p.clubIds) + links + `<div class="c s6"><h4>Ұйымдар</h4>${clubs}</div>`;
    }
    const myTeams = P.teamsOf(S, id).map((t) => `<div class="li"><div class="avs">${t.memberIds.slice(0, 5).map((m) => avS(m)).join('')}</div><div class="t">${esc(t.name)}<small>${esc(P.club(S, t.clubId).short)} · ${t.memberIds.length} мүше${t.responsibleId === id ? ' · мен жауаптымын' : ''}</small></div><a href="#s-team-${t.id}">Ашу →</a></div>`).join('');
    return top + links + `<div class="c s6"><h4>Командаларым</h4>${myTeams || empty('Әзірге командада жоқсыз')}</div>` + portfolio(id);
  }
  // Портфолио: жобалар мен жетістіктер бір торда.
  function portfolio(sid) {
    const proj = P.projectsFor(S, sid), ach = P.achievementsOf(S, sid), teams = P.teamsOf(S, sid);
    const lv = P.clubIdsOf(S, sid).includes('o') ? P.level(S, sid) : null;
    const stat = (v, t) => `<div class="pstat"><b>${v}</b><small>${t}</small></div>`;
    const aCard = (a) => `<div class="ach"><span class="ai" style="background:color-mix(in srgb,${P.club(S, a.clubId).color} 22%,var(--card));color:${P.club(S, a.clubId).color}">${ic('medal')}</span><div class="t"><b>${esc(a.result)}</b>${esc(a.title)}<small>${a.year} · ${esc(a.level)} · ${esc(P.club(S, a.clubId).short)}</small></div></div>`;
    const pCard = (x) => { const tm = x.teamId && P.team(S, x.teamId);
      return `<article class="proj pcard"><a class="shot" href="${esc(x.url)}" target="_blank" rel="noopener" aria-label="${esc(x.title)}: сайтты ашу"><iframe src="${esc(x.url)}" loading="lazy" sandbox="allow-scripts" tabindex="-1" title="${esc(x.title)}"></iframe></a><h4>${esc(x.title)} <span class="chip ${tm ? 'b' : ''}">${tm ? esc(tm.name) : 'жеке'}</span></h4>${ghBlock(x.gh, true)}</article>`; };
    return `<h4 class="s12 sec-h">${ic('medal')}Портфолио</h4>
      <div class="c s12 pstats">${stat(proj.length, 'жоба')}${stat(ach.length, 'жетістік')}${stat(teams.length, 'команда')}${lv ? stat(esc(lv.name), 'олимпиада деңгейі') : ''}${stat((P.attendanceStats(S, sid).pct ?? '—') + (P.attendanceStats(S, sid).pct != null ? '%' : ''), 'қатысу')}</div>
      <div class="c s5"><h4>Жетістіктер <button class="btn g sm" data-act="addach">${ic('plus')}Қосу</button></h4>${ach.map(aCard).join('') || empty('Әзірге жетістік жоқ. Жарыс нәтижесін қосыңыз.')}</div>
      <div class="c s7"><h4>Жобалар <a href="#s-projects">Барлығы</a></h4><div class="pgrid">${proj.slice(0, 4).map(pCard).join('') || empty('Әзірге жоба жоқ')}</div></div>`;
  }

  const clubHead = (cid) => `<h4 class="s12 sec-h">${clubDot(cid)}${esc(P.club(S, cid).name)} <a href="#club-${cid}">Үйірме беті →</a></h4>`;
  function viewTeacherTasks() {
    const cids = myClubs(), queue = P.reviewQueue(S, cids);
    return `<div class="hello"><h3>Тапсырмалар</h3><span class="chip">${cids.map((c) => esc(P.club(S, c).short)).join(' · ')}</span></div>
      <div class="c s12"><h4>Маған тексеруге келгендер <span class="k">${queue.length} жұмыс</span></h4>${queue.map((x) => reviewRow(x, 'teacher')).join('') || empty('Тексеретін жұмыс жоқ')}</div>` +
      cids.map((cid) => { const tasks = S.tasks.filter((t) => t.clubId === cid);
        return `<div class="c s4"><h4>${clubDot(cid)}${esc(P.club(S, cid).short)} <span class="sp"></span>${cid === 'v' ? '' : `<button class="btn g sm" data-act="addtask" data-club="${cid}">${ic('plus')}Беру</button>`}</h4>${tasks.map((t) => { const tm = P.team(S, t.teamId), total = t.source === 'github' && t.kind !== 'team' ? t.assignees.length : tm.memberIds.length, sent = total - P.missing(S, t).length;
          return `<div class="li"><div class="t">${esc(t.title)}<small>${esc(tm.name)} · ${sent}/${total} жіберді${t.source === 'github' ? ' · issue #' + t.issue : ''}</small></div><span class="chip ${P.daysFrom(t.due) < 0 ? '' : 'b'}">${dmy(t.due)}</span></div>`; }).join('') || empty('Тапсырма жоқ')}${cid === 'v' ? '<div class="k" style="margin-top:8px">Жаңа тапсырма GitHub-та issue болып ашылады</div>' : ''}</div>`; }).join('') + orgBlock('issues', cids);
  }
  function viewTeacherProjects() {
    const cids = myClubs(), studs = [...new Set(cids.flatMap(clubStudents))];
    const seen = new Set(), list = studs.flatMap((sid) => P.projectsFor(S, sid)).filter((x) => { const k = x.url + '|' + x.title; if (seen.has(k)) return false; seen.add(k); return true; });
    list.unshift(...P.teacherProjects(S));
    const card = (x) => `<article class="c s4 proj">${shotOf(x)}
        <h4>${esc(x.title)} ${projChip(x)}</h4>${ghBlock(x.gh)}<div class="k">${nm(x.ownerId)}${x.url ? ' · ' + extLink(x.url, 'сайтты ашу ↗') : ''}</div>${x.id.startsWith('fw') ? '' : openLink(x)}</article>`;
    return `<div class="hello"><h3>Жобалар</h3><span class="chip">${list.length} жоба</span><span class="sp"></span><a class="btn g" href="#open">Ашық бет</a><button class="btn" data-act="addproj">${ic('plus')}Жоба қосу</button></div>${list.map(card).join('') || `<div class="c s12">${empty('Әзірге жоба жоқ')}</div>`}${orgBlock('repos', cids)}`;
  }
  function viewTeacherComps() {
    return `<div class="hello"><h3>Жарыстар</h3></div>` + myClubs().map((cid) => `${clubHead(cid)}<div class="c s12">${compTable(cid)}<div style="margin-top:10px"><button class="btn g sm" data-act="addcomp" data-club="${cid}">${ic('plus')}Жарыс қосу</button></div></div>`).join('');
  }
  // Мұғалімнің команда картасы: рөлдер, жауапты оқушы, құрам, атау, өшіру
  const roleOpts = (cur) => [['', 'рөлі жоқ'], ...Object.entries(P.ROLES)].map(([k, v]) => `<option value="${k}" ${k === (cur || '') ? 'selected' : ''}>${v}</option>`).join('');
  const teamCard = (t) => `<div class="c s6"><h4>${esc(t.name)} <span class="k">${t.memberIds.length} мүше</span></h4>
    ${t.memberIds.map((m) => `<div class="li">${avS(m, 's')}<div class="t">${nm(m)}<small>${esc(P.student(S, m)?.cls || '')}</small></div>${m === t.responsibleId ? '<span class="chip b">жауапты</span>' : ''}<select data-act="setrole" data-team="${t.id}" data-m="${m}" aria-label="${nm(m)}: рөлі">${roleOpts(t.roles?.[m])}</select></div>`).join('') || empty('Командада әзірге оқушы жоқ')}
    ${t.memberIds.length ? `<label class="team-resp">Жауапты оқушы<select data-act="setresp" data-team="${t.id}"><option value="">тағайындалмаған</option>${t.memberIds.map((m) => `<option value="${m}" ${m === t.responsibleId ? 'selected' : ''}>${nm(m)}</option>`).join('')}</select></label>` : ''}
    <div class="row-c"><button class="btn g sm" data-act="teamedit" data-t="${t.id}">Құрамын өзгерту</button><button class="btn g sm" data-act="teamname" data-t="${t.id}">Атауын өзгерту</button><button class="btn g sm" data-act="teamdel" data-t="${t.id}">Өшіру</button></div></div>`;
  function viewTeacherTeams(sel) {
    const one = P.team(S, sel);
    if (one && myClubs().includes(one.clubId)) return `<div class="hello"><h3>${esc(one.name)}</h3><span class="sp"></span><a class="btn g" href="#m-team">Барлық командалар</a></div>${clubHead(one.clubId)}${teamCard(one)}`;
    const fresh = P.teamless(S);
    return `<div class="hello"><h3>Командалар</h3><span class="sp"></span><button class="btn" data-act="clubedit">${ic('plus')}Ұйым қосу</button></div>`
      + (fresh.length ? `<div class="c s12"><h4>Командасы жоқ оқушылар</h4>${fresh.map((x) => `<div class="li">${avS(x.id, 's')}<div class="t">${nm(x.id)}<small>${esc(x.cls)}</small></div></div>`).join('')}<p class="k">Команданың «Құрамын өзгерту» батырмасы арқылы қосасыз.</p></div>` : '')
      + myClubs().map((cid) => `${clubHead(cid)}<div class="s12 row-c"><button class="btn g sm" data-act="teamadd" data-club="${cid}">${ic('plus')}Команда құру</button><button class="btn g sm" data-act="clubedit" data-club="${cid}">Ұйымды баптау</button><a href="#club-${cid}-students">Оқушылар →</a></div>`
        + (clubTeams(cid).map(teamCard).join('') || `<div class="c s12">${empty('Бұл ұйымда әзірге команда жоқ')}</div>`)).join('');
  }

  // Мұғалімнің бір беті: барлық үйірме осында, әр үйірменің тапсырмалары өз блогында.
  function viewMulti() {
    const cids = myClubs();
    const now = new Date(), dow = now.getDay() || 7;
    const monday = new Date(now); monday.setDate(now.getDate() - dow + 1);
    const days = [1, 2, 3, 4, 5].map((d) => { const x = new Date(monday); x.setDate(monday.getDate() + d - 1); return x; });
    const al = P.alerts(S, cids), queue = P.reviewQueue(S, cids);
    const resp = S.teams.filter((t) => cids.includes(t.clubId));
    const pend = P.pendingAttendance(S, cids);
    const studs = new Set(cids.flatMap(clubStudents)).size, allTeams = cids.flatMap((c) => clubTeams(c).map((t) => t.id));
    const ns = P.nextSession(S, allTeams), att = P.teamAttendancePct(S, allTeams);
    const nsText = ns ? `${ns.at.toDateString() === now.toDateString() ? 'Бүгін' : DAYS[ns.at.getDay()]} ${ns.time} · ${esc(P.club(S, ns.clubId).short)} · ${esc(P.club(S, ns.clubId).room)}` : 'Сабақ кестесі жоқ';
    const tile = (k, cls, label, val, sub) => `<div class="c s3 tile ${cls}">${ic(k)}<div><div class="k">${label}</div><div class="big">${val}</div><div class="k">${sub}</div></div></div>`;
    return `<div class="hello hero"><div class="hero-t"><span class="k">${cids.length > 1 ? 'Барлық үйірмелер' : esc(P.club(S, cids[0]).name)} · апта: ${dmy(P.isoLocal(days[0]))} – ${dmy(P.isoLocal(days[4]))}</span><h3>Қайырлы күн, ${esc(P.teacher(S, me.id).name)}</h3><span class="chip b">${ic('cal')}${esc(nsText)}</span></div><span class="sp"></span><span class="chip">${cids.length} үйірме · ${studs} оқушы</span></div>
    ${pend.map(attBanner).join('')}
    ${tile('task', 'b', 'Тексеру керек', queue.length, 'жіберілген жұмыс')}${tile('chk', 'w', 'Растауды күтеді', pend.length, 'қатысу белгісі')}${tile('users', 'g', 'Оқушылар', studs, `${allTeams.length} команда`)}${tile('chart', 'ok', 'Қатысу', `${att ?? '—'}${att != null ? '%' : ''}`, 'расталған сабақтар')}
    <div class="c s7"><h4>Маған тексеруге келгендер <span class="k">ең ескісі жоғарыда</span></h4>${queue.map((x) => reviewRow(x, 'teacher')).join('') || empty('Тексеретін жұмыс жоқ')}</div>
    <div class="c s5"><h4>Назар аудару керек</h4>${al.map((a) => { const col = P.club(S, a.clubId).color; return `<div class="alert"><span class="ai" style="background:color-mix(in srgb,${col} 22%,var(--card));color:${col}">${esc(a.icon)}</span><div>${esc(a.text)}<div class="k">${esc(P.club(S, a.clubId).short)} · ${esc(a.sub)}</div></div></div>`; }).join('') || empty('Бәрі тәртіпте')}</div>
    ${cids.map((cid) => { const c = P.club(S, cid), tm = clubTeams(cid), tasks = S.tasks.filter((t) => t.clubId === cid);
      return `<section class="ch s4" aria-label="${esc(c.name)}"><div class="hd" style="background:${c.color}"><b>${esc(c.name)}</b><small>${clubStudents(cid).length} оқушы · ${tm.length} команда · қатысу ${P.teamAttendancePct(S, tm.map((t) => t.id)) ?? '—'}%</small></div>
        <div style="padding:4px 16px 8px"><div class="k" style="margin-top:8px">Тапсырмалар${cid === 'v' ? ' · GitHub Issues-тен' : ''}</div>${tasks.map((t) => { const tt = P.team(S, t.teamId), total = t.source === 'github' && t.kind !== 'team' ? t.assignees.length : tt.memberIds.length, sent = total - P.missing(S, t).length;
          return `<div class="li"><div class="t">${esc(t.title)}<small>${esc(tt.name)} · ${sent}/${total} жіберді${t.source === 'github' ? ' · issue #' + t.issue : ''}</small></div><span class="chip ${P.daysFrom(t.due) < 0 ? '' : 'b'}">${dmy(t.due)}</span></div>`; }).join('') || empty('Тапсырма жоқ')}</div>
        <div class="ft">${cid === 'v' ? '<span class="k">Жаңа тапсырма GitHub-та issue болып ашылады</span>' : `<button class="btn g sm" data-act="addtask" data-club="${cid}">${ic('plus')}Тапсырма беру</button>`}<a href="#club-${cid}" style="font-weight:500">Үйірме беті →</a></div></section>`; }).join('')}
    <div class="c s8"><h4>Осы апта</h4><div class="week">${days.map((d) => { const ev = S.sessions.filter((x) => x.day === d.getDay() && cids.includes(x.clubId)).sort((a, b) => a.time.localeCompare(b.time));
      return `<div class="day ${d.toDateString() === now.toDateString() ? 'today' : ''}"><h5>${DAYS[d.getDay()].slice(0, 2)}<small>${dmy(P.isoLocal(d))}</small></h5>${ev.map((x) => `<div class="ev" style="border-color:${P.club(S, x.clubId).color}"><b>${x.time}</b>${esc(P.club(S, x.clubId).short)} · ${esc(P.team(S, x.teamId).name)}</div>`).join('')}</div>`; }).join('')}</div></div>
    <div class="c s4"><h4>Жауапты оқушылар</h4>${resp.map((t) => `<div class="li">${avS(t.responsibleId, 's')}<div class="t">${nm(t.responsibleId)}<small>${esc(t.name)}</small></div>${clubDot(t.clubId)}</div>`).join('')}</div>`;
  }

  // ---------- маршрут ----------
  function render() {
    const app = document.getElementById('app');
    const parts = location.hash.replace(/^#/, '').split('-').filter((x) => x && x !== 'login');
    if (DB && S === undefined) { app.innerHTML = `<div class="login">${loader()}</div>`; return; }
    if (parts[0] === 'open') { app.innerHTML = viewOpen(); document.title = 'JobaLab · Мұғалімдердің жобалары'; return; }
    if (DB && uid && !me) { app.innerHTML = viewRegister(); document.title = 'JobaLab · Тіркелу'; return; }
    if (!me) { app.innerHTML = perch(viewLogin(), 'login'); document.title = 'JobaLab · Кіру'; return; }
    if (!parts.length) { location.replace(home()); return; }
    const [a, b, c] = parts;
    let nav, body;
    const studentId = me.role === 'teacher' ? null : me.id;
    try {
    if (!['s', 'r', 'm', 'club'].includes(a)) {
      nav = me.role === 'teacher' ? teacherNav() : me.role === 'resp' ? respNav(studentId) : studentNav(studentId);
      body = errorView('Бұл бет табылмады', 'Сілтеме ескірген не қате жазылған болуы мүмкін.');
    } else if (a === 's' && studentId) {
      nav = me.role === 'resp' ? respNav(studentId) : studentNav(studentId);
      body = b === 'profile' ? viewProfile(c) : b === 'tasks' ? viewStudentTasks(studentId, c) : b === 'projects' ? viewStudentProjects(studentId, c) : b === 'project' ? viewProject(studentId, c) : b === 'comps' ? viewStudentComps(studentId) : b === 'team' ? viewStudentTeam(studentId, c) : viewStudentHome(studentId);
    } else if (a === 'r' && me.role === 'resp') {
      nav = respNav(studentId); body = b === 'team' ? viewRespTeam(studentId) : b === 'review' ? viewRespReview(studentId) : viewRespAttendance(studentId);
    } else if (a === 'm' && me.role === 'teacher') {
      nav = teacherNav(); body = b === 'profile' ? viewProfile(c) : b === 'tasks' ? viewTeacherTasks() : b === 'projects' ? viewTeacherProjects() : b === 'project' ? viewProject(me.id, c) : b === 'comps' ? viewTeacherComps() : b === 'team' ? viewTeacherTeams(c) : viewMulti();
    } else if (a === 'club' && me.role === 'teacher') {
      nav = teacherNav(); body = viewClub(b, c);
    } else { location.replace(home()); return; }
    } catch (e) {
      console.error(e);
      nav = nav || (me.role === 'teacher' ? teacherNav() : me.role === 'resp' ? respNav(studentId) : studentNav(studentId));
      body = errorView('Бірдеңе дұрыс болмады', 'Бетті ашу кезінде қате шықты. Қайта көріңіз.');
    }
    const pose = PAGE_POSE[b ? `${a}-${b}` : a] || PAGE_POSE[a];
    if (pose && !body.includes('class="c s12 oops"')) body = perch(body, pose);
    app.innerHTML = shell(nav.items, body, nav.extra);
    document.title = 'JobaLab';
  }

  // ---------- әрекеттер ----------
  const marksForm = (teamId, marks) => P.team(S, teamId).memberIds.map((m) => `<label>${nm(m)}<select name="${m}">${[['p', 'Келді'], ['l', 'Кешікті'], ['a', 'Жоқ']].map(([k, t]) => `<option value="${k}" ${marks[m] === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`).join('');
  const in2w = () => P.isoLocal(new Date(Date.now() + 7 * 864e5));

  const gradeArgs = (t, el, f) => ({ p_task: t.id, p_student: el.dataset.m, p_score: Number(f.get('score')) || 0, p_comment: f.get('comment').trim(), p_redo: !!f.get('redo') });
  const prArgs = (el) => ({ p_task: el.dataset.t, p_author: el.dataset.m });

  // GitHub-тың өз бетіне өту; қате болса сол жерде айтылады
  const ghGo = (link) => DB.github(link).catch((e) => toast(DB.errorText(e)));
  const REPO_BAD = 'Репоны «иесі/атауы» түрінде жазыңыз, мысалы qostbil/robot-sim';
  const repoField = (v) => `<label>GitHub репосы (болса)<input name="ghrepo" list="gh-repos" maxlength="200" autocapitalize="none" spellcheck="false" value="${esc(v)}" placeholder="qostbil/robot-sim"></label><datalist id="gh-repos">${Object.values(gh.orgs).flatMap((l) => l || []).map((g) => `<option value="${esc(g.repo)}">`).join('')}</datalist><p class="k" style="margin:0">Үйірмеге байланған GitHub ұйымының не жоба мүшесінің байланған GitHub аккаунтының репосы.</p>`;
  const repoOf = (f) => { const v = String(f.get('ghrepo') || '').trim(); return v ? window.PBL_GITHUB.parseRepo(v) : ''; }; // null — қате жазылған
  function setRepo(x, repo) { x.ghRepo = repo || undefined; x.gh = repo ? ghLive({ ghRepo: repo }) : undefined; sync('set_project_repo', { p_id: x.id, p_repo: repo }); refreshGh(); }

  const ACTS = {
    signin: async () => { const f = new FormData(document.getElementById('signin'));
      if (!String(f.get('login') || '').trim() || !f.get('password')) return toast('Логин мен құпиясөзді жазыңыз');
      try { await DB.signIn(f.get('login'), f.get('password')); location.hash = ''; await reload(); } catch (e) { toast(DB.errorText(e)); } },
    login: (el) => { const acc = ACCOUNTS[el.dataset.i]; me = { role: acc.role, id: acc.id }; store.set(UKEY, JSON.stringify(me)); location.hash = home(); render(); },
    addproj: () => { const isT = me.role === 'teacher', teams = P.teamsOf(S, me.id), clubs = isT ? myClubs() : P.clubIdsOf(S, me.id);
      const opt = (n, v, t, on) => `<label class="chk"><input type="radio" name="${n}" value="${v}" ${on ? 'checked' : ''}>${t}</label>`;
      ask('Жоба қосу', `<label>Атауы<input name="title" required maxlength="80"></label>
        <label>Қысқаша сипаттама<textarea name="desc" rows="2" maxlength="200" placeholder="Жоба не істейді, кімге керек"></textarea></label>
        <label>Үйірме<select name="club">${clubs.map((c) => `<option value="${c}">${esc(P.club(S, c).short)}</option>`).join('')}</select></label>
        ${isT ? '<p class="k" style="margin:0">Жоба «Мұғалім жобасы» белгісімен шығады, аккаунты жоқ адам да көреді.</p>' : `<label>Кімдікі<select name="team"><option value="">Жеке жобам</option>${teams.map((t) => `<option value="${t.id}">Команда: ${esc(t.name)}</option>`).join('')}</select></label>`}
        ${teams.length ? `<fieldset class="ghp"><legend>Команда мүшелері</legend>${teams.map((t) => `<div class="k">${esc(t.name)}</div>${t.memberIds.filter((m) => m !== me.id).map((m) => `<label class="chk"><input type="checkbox" name="m" value="${m}" checked>${nm(m)}</label>`).join('')}`).join('')}<p class="k">Тек таңдалған командадағылар есепке алынады.</p></fieldset>` : ''}
        ${isT ? '' : `<fieldset class="ghp"><legend>Кімге көрінеді</legend>${opt('vis', 'team', 'Тек командаға', false)}${opt('vis', 'lyceum', 'Лицейге', true)}${opt('vis', 'public', 'Бәріне ашық (галерея)', false)}</fieldset>`}
        <fieldset class="ghp"><legend>Репо қайда ашылады</legend>${opt('repo', 'org', 'qostbil ұйымында', true)}${opt('repo', 'own', 'Өз GitHub аккаунтымда', false)}${DB ? '' : '<p class="k">Демо: нақты нұсқада репо GitHub App арқылы ашылады.</p>'}</fieldset>${DB ? repoField('') : ''}
        <label>Сайттың сілтемесі (болса)<input name="url" type="url" placeholder="https://..."></label>`, 'Қосу',
        (f) => { const team = f.get('team'), vis = f.get('vis') === 'team' && !team ? 'lyceum' : f.get('vis');
          const repo = DB ? repoOf(f) : ''; if (repo === null) return toast(REPO_BAD);
          const r = P.addProject(S, me.id, { title: f.get('title'), desc: f.get('desc'), url: f.get('url'), teamId: team, clubId: team ? '' : f.get('club'), visibility: vis, memberIds: f.getAll('m'), repo: f.get('repo') });
          if (r.error) return toast(r.error);
          const np = S.projects.find((x) => x.id === r.id);
          sync('add_project', { p_id: np.id, p_title: np.title, p_desc: np.desc, p_url: np.url, p_team: np.teamId || '', p_club: np.clubId || '', p_visibility: np.visibility, p_members: np.memberIds, p_repo: np.repo })?.then(() => repo && setRepo(np, repo));
          openList = null;
          busy('Жоба жүктеліп жатыр', () => toast('Жоба қосылды', true)); }); },
    addcomment: (el) => ask('Пікір жазу', '<label>Пікіріңіз<textarea name="body" rows="4" required maxlength="500" placeholder="Не ұнады, нені жақсартуға болады?"></textarea></label><p class="k" style="margin:0">Аты-жөніңіз пікірдің жанында көрінеді. Пікірді өзіңіз не мұғалім өшіре алады.</p>', 'Жіберу',
      (f) => { const c = P.addComment(S, me.id, el.dataset.p, f.get('body')); if (c.error) return toast(c.error);
        sync('add_comment', { p_id: c.id, p_project: c.projectId, p_body: c.body }); toast('Пікір жазылды'); }),
    delcomment: (el) => ask('Пікірді өшіру', '<p class="k" style="margin:0">Өшірілген пікір қайтарылмайды.</p>', 'Өшіру',
      () => { const r = P.deleteComment(S, me.id, el.dataset.c); if (r.error) return toast(r.error);
        sync('delete_comment', { p_id: el.dataset.c }); toast('Пікір өшірілді'); }),
    authtab: (el) => { loginTab = el.dataset.v; render(); },
    // Демо кіру: логин дайын оқушыға сәйкес келсе, сол оқушы болып кіреді.
    demoin: (f) => { const st = P.findByLogin(S, f.get('login'));
      if (!st) return toast('Мұндай логин жоқ. Демода дайын аккаунттың логинін жазыңыз, мысалы aruzhan-t');
      enter(st.id); },
    demoup: (f) => { const r = P.registerStudent(S, { name: f.get('name'), cls: f.get('cls'), login: f.get('login') });
      if (r.error) return toast(r.error);
      save(); toast('Тіркелдіңіз. Мұғалім сізді үйірмеге қосады.'); enter(r.id); },
    register: async (f) => { try { await DB.call('register', { p_name: f.get('name').trim(), p_cls: f.get('cls') }); location.hash = '#s'; await reload(); toast('Тіркелдіңіз. Мұғалім сізді командаға қосады.'); } catch (e) { toast('Тіркелу сәтсіз болды: ' + (e.message || 'қате')); } },
    ghrelease: async () => { try { uid = null; await DB.releaseGithub(); toast('Логинмен кіріп, профильде GitHub-ты байланыстырыңыз.'); } catch (e) { toast(DB.errorText(e)); } reload(); },
    ghsignin: () => DB ? ghGo(false) : ask('GitHub арқылы кіру', '<p class="k" style="margin:0">Нақты сайтта GitHub өз бетін ашып, рұқсат сұрайды. Демода GitHub логиніңізді жазыңыз.</p><label>GitHub логині<input name="gh" required maxlength="39" placeholder="мысалы, akbota-n"></label>', 'Кіру',
      (f) => { const st = P.findByGithub(S, f.get('gh')); if (st) enter(st.id); else toast('Бұл GitHub аккаунты әлі ешбір оқушыға байланбаған. Алдымен логинмен кіріп, GitHub-ты байланыстырыңыз.'); }),
    cfsignin: () => ask('ClassFlow арқылы кіру', '<p class="k" style="margin:0">ClassFlow-дағы логин мен құпиясөз. Демода дайын аккаунттың логині жеткілікті.</p><label>ClassFlow логині<input name="login" required autocapitalize="none" spellcheck="false"></label><label>Құпиясөз<input name="password" type="password" required></label>', 'Кіру',
      (f) => { const st = P.findByLogin(S, f.get('login')); if (st) enter(st.id); else toast('ClassFlow-да мұндай логин табылмады (демо)'); }),
    logout: async () => { if (DB) { uid = null; gh = { orgs: {}, all: {}, error: '' }; await DB.signOut(); } me = null; store.del(UKEY); location.hash = '#login'; render(); },
    editprof: () => { const isT = me.role === 'teacher', p = isT ? P.teacher(S, me.id) : P.student(S, me.id);
      ask('Профильді өңдеу', `<label>Аты-жөні<input name="name" required maxlength="80" value="${esc(p.name)}"></label><label>Өзім туралы<textarea name="bio" rows="3" maxlength="300">${esc(p.bio || '')}</textarea></label><label>Дағдыларым (үтір арқылы)<input name="skills" maxlength="330" value="${esc((p.skills || []).join(', '))}" placeholder="мысалы, Python, HTML, робототехника"></label><fieldset class="colors"><legend>Аватар түсі</legend>${PCOLORS.map((c) => `<label><input type="radio" name="color" value="${c}" ${p.color === c ? 'checked' : ''}><span style="background:${c}"></span></label>`).join('')}</fieldset>${isT ? '' : '<p class="k" style="margin:0">Сыныбыңызды мұғалім өзгертеді.</p>'}`, 'Сақтау',
        (f) => { const r = P.updateProfile(S, isT ? 'teacher' : 'student', me.id, { name: f.get('name'), bio: f.get('bio'), skills: f.get('skills'), color: f.get('color') });
          if (!r.error) sync('update_profile', { p_name: p.name, p_bio: p.bio, p_skills: p.skills, p_color: f.get('color') || '' }); toast(r.error || 'Профиль сақталды'); }); },
    link: (el) => { const k = el.dataset.k, t = k === 'github' ? 'GitHub' : 'ClassFlow';
      if (k === 'github') return ACTS.ghlink();
      ask(t + '-ты байланыстыру', `<label>${t} логиніңіз<input name="v" required maxlength="39" autocapitalize="none" spellcheck="false"></label><p class="k" style="margin:0">Демо: нақты нұсқада ${t}-тың өз беті ашылып, рұқсат сұрайды.</p>`, 'Байланыстыру',
        (f) => { const r = P.setLink(S, me.role === 'teacher' ? 'teacher' : 'student', me.id, k, f.get('v')); if (!r.error) sync('set_link', { p_kind: k, p_login: f.get('v').trim() }); toast(r.error || t + ' байланысты'); }); },
    projrepo: (el) => { const x = S.projects.find((p) => p.id === el.dataset.p);
      ask('Репо байланыстыру', repoField(x.ghRepo || ''), 'Сақтау', (f) => { const r = repoOf(f); if (r === null) return toast(REPO_BAD); setRepo(x, r); }); },
    unlink: async (el) => { const k = el.dataset.k;
      if (DB && k === 'github') { try { await DB.unlinkGithub(); toast('GitHub ажыратылды'); } catch (e) { toast(DB.errorText(e)); } gh = { orgs: {}, all: {}, error: '' }; return reload(); }
      P.setLink(S, me.role === 'teacher' ? 'teacher' : 'student', me.id, k, ''); sync('set_link', { p_kind: k, p_login: '' }); save(); toast((k === 'github' ? 'GitHub' : 'ClassFlow') + ' ажыратылды'); render(); },
    setting: (el) => { const r = P.setSetting(S, me.role === 'teacher' ? 'teacher' : 'student', me.id, el.dataset.n, el.dataset.v); if (!r.error) sync('set_setting', { p_name: el.dataset.n, p_value: String(el.dataset.v) }); save(); if (r.error) toast(r.error); render(); },
    retry: () => location.reload(),
    tview: (el) => { ui.tview = el.dataset.v; render(); },
    lvl: (el) => { ui.lvl = Number(el.dataset.v); ui.gmod = 0; ui.gstg = 0; ui.gans = null; render(); },
    gmod: (el) => { ui.gmod = Number(el.dataset.v); ui.gstg = 0; ui.gans = null; render(); },
    gstg: (el) => { ui.gstg = Number(el.dataset.v); ui.gans = null; render(); },
    gans: (el) => { ui.gans = Number(el.dataset.v); render(); },
    gretry: () => { ui.gstg = 0; ui.gans = null; render(); },
    lvldone: (el) => { const n = Number(el.dataset.v), L = P.levelProgress(S, me.id)[n - 1];
      ask(`${n}-деңгейдің тапсырмасы`, `<p style="margin:0"><b>${esc(L.make)}</b></p><label>Жұмыстың сілтемесі<input name="url" type="url" required placeholder="https://..."></label><p class="k" style="margin:0">Тапсырманы жібергенде келесі деңгей ашылады.</p>`, 'Жіберу',
        (f) => { const url = f.get('url').trim(), r = P.completeLevel(S, me.id, n, url); if (r.error) return toast(r.error);
          sync('complete_level', { p_level: n, p_url: url });
          // 1-деңгей жұмысы бұрынғыдай мұғалімнің тексеруіне де барады
          if (n === 1 && P.submitLevelWork(S, me.id, url, '')) sync('submit_level_work', { p_url: url, p_prompt: '' });
          ui.lvl = 0; ui.gmod = 0; ui.gstg = 0; toast(`${n}-деңгей өтілді! Келесі деңгей ашылды`, true); }); },
    tfilter: (el) => { ui.tfilter = el.dataset.v; render(); },
    ptab: (el) => { ui.ptab = el.dataset.v; render(); },
    pwd: () => toast('Демо: құпиясөзді нақты нұсқада өзгертесіз'),
    addach: () => ask('Жетістік қосу', `<label>Жарыс не байқау<input name="title" required maxlength="80" placeholder="мысалы, Облыстық олимпиада"></label><label>Нәтиже<input name="result" required maxlength="40" placeholder="мысалы, 2-орын"></label><label>Жылы<input name="year" type="number" min="2015" max="2100" value="${new Date().getFullYear()}" required></label><label>Деңгейі<select name="level">${['мектеп', 'қала', 'облыс', 'аймақ', 'республика', 'халықаралық'].map((x) => `<option>${x}</option>`).join('')}</select></label><label>Үйірме<select name="club">${P.clubIdsOf(S, me.id).map((c) => `<option value="${c}">${esc(P.club(S, c).short)}</option>`).join('')}</select></label>`, 'Қосу',
      (f) => { const r = P.addAchievement(S, me.id, { title: f.get('title'), result: f.get('result'), year: f.get('year'), level: f.get('level'), clubId: f.get('club') });
        if (r.id) { const a = S.achievements.find((x) => x.id === r.id); sync('add_achievement', { p_id: a.id, p_club: a.clubId, p_title: a.title, p_result: a.result, p_year: a.year, p_level: a.level }); } toast(r.error || 'Жетістік қосылды'); }),
    theme: (el) => { const t = el?.dataset?.v || (theme() === 'dark' ? 'light' : 'dark'); document.documentElement.dataset.theme = t; store.set('jobax-theme', t); document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'dark' ? '#0d0f13' : '#f5f7fc'); render(); },
    reset: () => { S = window.PBL_SEED(); save(); toast('Демо деректер басынан басталды'); render(); },
    reg: (el) => { P.toggleRegister(S, el.dataset.c, me.id); sync('toggle_registration', { p_comp: el.dataset.c }); save(); render(); },
    solve: () => ask('Шығарған есепті қосу', `<label>Тақырып<select name="topic">${P.club(S, 'o').topics.map((t) => `<option>${esc(t)}</option>`).join('')}</select></label><label>Сайт<select name="site"><option>Codeforces</option><option>eolymp</option><option>acmp</option><option>Басқа</option></select></label>`, 'Қосу',
      (f) => { P.addSolve(S, me.id, f.get('topic'), f.get('site')); sync('add_solve', { p_topic: f.get('topic'), p_site: f.get('site') }); toast('Есеп қосылды', true); }),
    send: (el) => { const t = S.tasks.find((x) => x.id === el.dataset.t);
      const vid = t.clubId === 'r';
      ask(`«${esc(t.title)}» жіберу`, vid ? '<label>Бейне сілтемесі (YouTube не Google Drive)<input name="video" type="url" required placeholder="https://..."></label><label>Түсініктеме<textarea name="note" rows="2"></textarea></label>' : '<label>Сілтеме не қысқа түсініктеме<textarea name="note" rows="3" placeholder="Шешім сілтемесі не қысқа түсініктеме"></textarea></label>', 'Жіберу',
        (f) => { const note = f.get('note').trim(), video = vid ? f.get('video').trim() : null;
          P.submitTask(S, t.id, me.id, note, video || undefined); sync('submit_task', { p_task: t.id, p_note: note, p_video: video }); toast('Жұмыс мұғалімге жіберілді', true); }); },
    mark: (el) => { const t = respTeam(me.id); draft[t.id][el.dataset.m] = el.dataset.v; render(); },
    sendatt: (el) => { const a = P.submitAttendance(S, el.dataset.team, draft[el.dataset.team], me.id); sync('submit_attendance', { p_id: a.id, p_team: a.teamId, p_marks: a.marks }); save(); toast('Мұғалімге растауға жіберілді', true); render(); },
    remind: (el) => { P.remind(S, el.dataset.t, el.dataset.m, me.id); sync('remind', { p_task: el.dataset.t, p_student: el.dataset.m }); save(); toast(`${P.student(S, el.dataset.m).name} оқушыға еске салынды`); render(); },
    confatt: (el) => { P.confirmAttendance(S, el.dataset.a); sync('confirm_attendance', { p_id: el.dataset.a, p_marks: null }); save(); toast('Қатысу расталды'); render(); },
    editatt: (el) => { const a = S.attendance.find((x) => x.id === el.dataset.a);
      ask('Қатысуды өзгертіп растау', marksForm(a.teamId, a.marks), 'Растау', (f) => { const marks = Object.fromEntries(f); P.confirmAttendance(S, a.id, marks); sync('confirm_attendance', { p_id: a.id, p_marks: marks }); toast('Қатысу расталды'); }); },
    check: (el) => { const t = el.dataset.t === 'L1' ? P.LEVEL_TASK : S.tasks.find((x) => x.id === el.dataset.t), sub = P.subFor(S, t.id, el.dataset.m);
      const info = [sub.note && `Оқушы жазғаны: ${esc(sub.note)}`, sub.video && `Бейне: ${extLink(sub.video)}`, sub.url && `Сайт: ${extLink(sub.url)}`, sub.prompt && `Промпт: ${esc(sub.prompt)}`,
        sub.ai && `ЖИ (үлгі): ${sub.ai.scores.join(' + ')} = ${sub.ai.scores.reduce((a, b) => a + b, 0)} / 20`,
        sub.respScore != null && `Жауапты оқушы бағасы: ${sub.respScore} / ${t.max}${sub.respComment ? ' · ' + esc(sub.respComment) : ''}`].filter(Boolean);
      ask(`${nm(el.dataset.m)} · ${esc(t.title)}`, `${info.map((x) => `<p class="k" style="margin:0">${x}</p>`).join('')}<p class="k" style="margin:0">Журналға сіздің бағаңыз барады.</p><label>Ұпай (ең көбі ${t.max})<input name="score" type="number" min="0" max="${t.max}" required></label><label>Пікір<textarea name="comment" rows="3"></textarea></label><label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" name="redo" style="min-height:auto">Қайта жасауға қайтару</label>`, 'Сақтау',
        (f) => { P.checkTask(S, t.id, el.dataset.m, f.get('score'), f.get('comment').trim(), f.get('redo')); sync('check_task', gradeArgs(t, el, f)); toast(P.gradeGap(t.max, P.subFor(S, t.id, el.dataset.m)) ? 'Тексерілді. Екі баға қатты өзгеше, белгі қойылды.' : 'Тексерілді'); }); },
    rgrade: (el) => { const t = el.dataset.t === 'L1' ? P.LEVEL_TASK : S.tasks.find((x) => x.id === el.dataset.t), sub = P.subFor(S, t.id, el.dataset.m);
      ask(`${nm(el.dataset.m)} · ${esc(t.title)}`, `${sub.video ? `<p class="k" style="margin:0">Бейне: ${extLink(sub.video)}</p>` : ''}${sub.url ? `<p class="k" style="margin:0">Сайт: ${extLink(sub.url)}</p>` : ''}<label>Ұпай (ең көбі ${t.max})<input name="score" type="number" min="0" max="${t.max}" required></label><label>Пікір<textarea name="comment" rows="3"></textarea></label><label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" name="redo" style="min-height:auto">Түзетуге қайтару</label><p class="k" style="margin:0">Бағаңыз мұғалімнің бағасымен қатар тұрады.</p>`, 'Сақтау',
        (f) => { P.respGrade(S, t.id, el.dataset.m, f.get('score'), f.get('comment').trim(), f.get('redo')); sync('resp_grade', gradeArgs(t, el, f)); toast('Бағаңыз сақталды'); }); },
    approve: (el) => { const ok = P.approvePR(S, el.dataset.t, el.dataset.m, me.id); if (ok) sync('approve_pr', prArgs(el)); toast(ok ? 'Мақұлдадыңыз. Демо: нақтысы GitHub-та жасалады.' : 'Өз жұмысыңызды мақұлдай алмайсыз'); save(); render(); },
    merge: (el) => { const ok = P.mergePR(S, el.dataset.t, el.dataset.m, me.id, me.role === 'teacher'); if (ok) sync('merge_pr', prArgs(el)); toast(ok ? 'Біріктірілді деп белгіленді. Демо: нақты Merge GitHub-та.' : 'Merge үшін автордан басқа біреудің мақұлдауы керек'); save(); render(); },
    redopr: (el) => { P.subFor(S, el.dataset.t, el.dataset.m).status = 'redo'; sync('return_pr', prArgs(el)); save(); toast('Түзетуге қайтарылды'); render(); },
    ghlink: () => DB ? ghGo(!(me.role === 'teacher' ? P.teacher(S, me.id) : P.student(S, me.id)).github) : ask(tr('gh.title'), ghConsent(), tr('gh.ok'),
      (f) => { const login = f.get('gh').trim(), r = ghSave(f, login); if (r.error) return toast(r.error);
        sync('set_link', { p_kind: 'github', p_login: login }); syncGh(f); toast('GitHub байланысты'); }),
    ghaccess: () => { const p = me.role === 'teacher' ? P.teacher(S, me.id) : P.student(S, me.id);
      ask(tr('gh.access') + ': ' + esc(p.github), ghConsent(p.ghAccess || { org: 'write', own: 'write', ownRepos: [] }, false, '', p.ghRepos || DEMO_REPOS), 'Сақтау', (f) => { const r = ghSave(f); if (!r.error) syncGh(f); toast(r.error || 'Рұқсаттар сақталды'); }); },
    lvlsend: () => ask('1-деңгей жұмысын жіберу', '<label>Сайттың жарияланған сілтемесі<input name="url" type="url" required placeholder="https://..."></label><label>Қолданған промптыңыз<textarea name="prompt" rows="4" required></textarea></label>', 'Жіберу',
      (f) => toast(P.submitLevelWork(S, me.id, f.get('url').trim(), f.get('prompt').trim()) && (sync('submit_level_work', { p_url: f.get('url').trim(), p_prompt: f.get('prompt').trim() }), true) ? 'Жіберілді. Енді ЖИ-мен тексеріп көре аласыз.' : 'Сілтеме https:// деп басталуы керек')),
    aicheck: () => { const r = P.aiCheck(S, me.id, window.PBL_LEVELS[0].criteria); if (r) sync('save_ai_check', { p_ai: r }); save(); toast(r ? 'ЖИ тексерді (үлгі нәтиже)' : 'Бүгінгі тексеру шегі бітті'); render(); },
    addtask: (el) => { const cid = el.dataset.club;
      ask('Тапсырма беру', `<label>Атауы<input name="title" required maxlength="120"></label><label>Команда<select name="team">${clubTeams(cid).map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></label><label>Түрі<select name="kind"><option value="personal">Жеке</option><option value="team">Командалық</option></select></label><label>Мерзімі<input name="due" type="date" required value="${in2w()}"></label><label>Ең көп ұпай<input name="max" type="number" min="1" value="10" required></label>`, 'Беру',
        (f) => { const t = P.addTask(S, { clubId: cid, teamId: f.get('team'), title: f.get('title').trim(), due: f.get('due'), kind: f.get('kind'), max: f.get('max') });
          sync('add_task', { p_id: t.id, p_club: cid, p_team: t.teamId, p_title: t.title, p_due: t.due, p_kind: t.kind, p_max: t.max }); toast('Тапсырма берілді', true); }); },
    addcomp: (el) => { const cid = el.dataset.club;
      ask('Жарыс қосу', `<label>Атауы<input name="title" required maxlength="120"></label><label>Күні<input name="date" type="date" required value="${in2w()}"></label><label>Орны<input name="place" placeholder="Онлайн, Қостанай…"></label><fieldset style="border:0;padding:0;margin:0"><legend class="k">Сыныптар</legend>${[7, 8, 9, 10, 11].map((g) => `<label style="display:inline-flex;gap:4px;align-items:center;margin-right:10px;color:var(--ink)"><input type="checkbox" name="g" value="${g}" checked style="min-height:auto">${g}</label>`).join('')}</fieldset>`, 'Қосу',
        (f) => { const c = P.addCompetition(S, { clubId: cid, title: f.get('title').trim(), date: f.get('date'), place: f.get('place').trim(), grades: f.getAll('g').map(Number) });
          sync('add_competition', { p_id: c.id, p_club: cid, p_title: c.title, p_date: c.date, p_place: c.place, p_grades: c.grades }); toast('Жарыс қосылды. Оған сәйкес оқушылар көреді.'); }); },
    addstudent: (el) => { const cid = el.dataset.club; if (!clubTeams(cid).length) return toast('Алдымен «Командалар» бөлімінде команда құрыңыз');
      ask('Оқушы қосу', `<label>Аты-жөні<input name="name" required maxlength="80"></label><label>Сынып<input name="cls" required maxlength="4" placeholder="8B"></label><label>Команда<select name="team">${clubTeams(cid).map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></label><label>Логин (кіші латын әріптері)<input name="login" required pattern="[a-z0-9][a-z0-9._\-]{2,30}" autocapitalize="none" spellcheck="false" placeholder="aruzhan.t"></label>`, 'Қосу',
        (f) => DB.createStudent({ name: f.get('name').trim(), cls: f.get('cls').trim(), team: f.get('team'), login: f.get('login').trim().toLowerCase() })
          .then((x) => { ask('Оқушының кіру деректері', `<p>Логин: <b>${esc(x.login)}</b></p><p>Құпиясөз: <b>${esc(x.password)}</b></p><p class="k" style="margin:0">Құпиясөз тек қазір көрінеді, оқушыға беріңіз.</p>`, 'Түсіндім', () => {}); reload(); })
          .catch((e) => toast(e.message || 'Қосылмады'))); },
    resetpw: (el) => { const ids = clubStudents(el.dataset.club);
      ask('Оқушыға жаңа құпиясөз', `<label>Оқушы<select name="s">${ids.map((s) => `<option value="${s}">${nm(s)} · ${esc(P.student(S, s).cls)}</option>`).join('')}</select></label><p class="k" style="margin:0">Ескі құпиясөз бірден істемей қалады.</p>`, 'Жасау',
        (f) => DB.resetPassword(f.get('s'))
          .then((x) => ask('Жаңа құпиясөз', `<p>${nm(f.get('s'))}</p><p>Құпиясөз: <b>${esc(x.password)}</b></p><p class="k" style="margin:0">Құпиясөз тек қазір көрінеді, оқушыға беріңіз.</p>`, 'Түсіндім', () => {}))
          .catch((e) => toast(e.message || 'Жасалмады'))); },
    clubedit: (el) => { const c = P.club(S, el.dataset.club) || { color: '#2f5bff' };
      ask(c.id ? 'Ұйымды баптау' : 'Ұйым қосу', `<label>Атауы<input name="name" required minlength="2" maxlength="80" value="${esc(c.name)}"></label><label>Қысқа атауы<input name="short" required minlength="2" maxlength="20" value="${esc(c.short)}"></label><label>Кабинет<input name="room" maxlength="60" value="${esc(c.room)}"></label><label>GitHub ұйымы (болса)<input name="githubOrg" maxlength="39" autocapitalize="none" spellcheck="false" value="${esc(c.githubOrg)}" placeholder="qostbil"></label><p class="k" style="margin:0">Осы ұйымның реполары мен issue-лары үйірме бетінде шығады. Жабық реполар көрінуі үшін оған JobaLab GitHub App орнатылуы керек.</p><label>Түсі<input name="color" type="color" value="${c.color}"></label>`, c.id ? 'Сақтау' : 'Қосу',
        (f) => { const was = c.githubOrg || '', r = P.saveClub(S, me.id, c.id, Object.fromEntries(f)); if (r.error) return toast(r.error);
          sync('save_club', { p_id: r.id, p_name: r.name, p_short: r.short, p_color: r.color, p_room: r.room })?.then(() => { if ((r.githubOrg || '') !== was) return sync('set_club_org', { p_club: r.id, p_org: r.githubOrg || '' })?.then(refreshGh); }); toast(c.id ? 'Ұйым сақталды' : 'Ұйым қосылды', true); }); },
    // Жауапты оқушы бірден мүшелерін таңдайды, мұғалім құрамын картадан толтырады
    teamadd: (el) => { const cid = el.dataset.club, mates = me.role === 'teacher' ? [] : P.recruits(S, me.id, cid);
      ask('Команда құру', `<label>Атауы<input name="name" required minlength="2" maxlength="60"></label>${mates.length ? `<fieldset class="ghp"><legend>Мүшелері</legend>${mates.map((m) => `<label class="chk"><input type="checkbox" name="m" value="${m}">${nm(m)} · ${esc(P.student(S, m).cls)}</label>`).join('')}</fieldset>` : ''}${me.role === 'teacher' ? '' : '<p class="k" style="margin:0">Жауапты оқушысы өзіңіз боласыз.</p>'}`, 'Құру',
        (f) => { const t = P.createTeam(S, me, cid, f.get('name'), f.getAll('m')); if (t.error) return toast(t.error);
          sync('create_team', { p_id: t.id, p_club: cid, p_name: t.name, p_members: t.memberIds }); toast('Команда құрылды', true); }); },
    teamname: (el) => { const t = P.team(S, el.dataset.t);
      ask('Команда атауы', `<label>Атауы<input name="name" required minlength="2" maxlength="60" value="${esc(t.name)}"></label>`, 'Сақтау',
        (f) => { const r = P.renameTeam(S, t.id, f.get('name')); if (r.error) return toast(r.error); sync('rename_team', { p_team: t.id, p_name: t.name }); toast('Атауы сақталды'); }); },
    teamdel: (el) => { const t = P.team(S, el.dataset.t);
      ask(`«${esc(t.name)}» командасын өшіру`, '<p class="k" style="margin:0">Оқушылардың аккаунты қалады. Тапсырмасы, қатысуы не жобасы бар команда өшпейді.</p>', 'Өшіру',
        () => { const r = P.deleteTeam(S, t.id); if (r.error) return toast(r.error); sync('delete_team', { p_team: t.id }); toast('Команда өшірілді'); }); },
    teamedit: (el) => { const t = P.team(S, el.dataset.t), ids = [...clubStudents(t.clubId), ...P.teamless(S).map((x) => x.id)];
      ask(`${esc(t.name)}: құрамы`, `${ids.map((s) => `<label class="chk"><input type="checkbox" name="s" value="${s}" ${t.memberIds.includes(s) ? 'checked' : ''} ${s === t.responsibleId ? 'disabled' : ''}>${nm(s)} · ${esc(P.student(S, s).cls)}${s === t.responsibleId ? ' <span class="k">(жауапты)</span>' : ''}</label>`).join('')}<p class="k" style="margin:0">Тізімде ұйымның басқа командаларындағы және командасы жоқ оқушылар да бар. Жаңа оқушыны «Оқушы қосу» арқылы қосасыз.</p>`, 'Сақтау',
        (f) => { const want = new Set([...f.getAll('s'), t.responsibleId].filter(Boolean));
          for (const s of ids) { const add = want.has(s), r = P.setMember(S, t.id, s, add); if (r.error) return toast(r.error); if (r.changed) sync('set_member', { p_team: t.id, p_student: s, p_add: add }); }
          toast('Команда құрамы сақталды'); }); },
    regmany: (el) => { const c = S.competitions.find((x) => x.id === el.dataset.c);
      const elig = clubStudents(c.clubId).filter((s) => c.grades.includes(P.student(S, s).grade));
      ask(`${esc(c.title)}: тіркеу`, elig.map((s) => `<label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" name="s" value="${s}" ${c.registered.includes(s) ? 'checked' : ''} style="min-height:auto">${nm(s)} · ${esc(P.student(S, s).cls)}</label>`).join('') || empty('Бұл сыныптарда үйірме оқушысы жоқ'), 'Сақтау',
        (f) => { c.registered = f.getAll('s'); sync('set_registrations', { p_comp: c.id, p_students: c.registered }); toast('Тіркеу сақталды'); }); },
  };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (el && el.tagName !== 'SELECT' && ACTS[el.dataset.act]) { e.preventDefault(); ACTS[el.dataset.act](el); }
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.act === 'pickteam') { draft._team = el.value; render(); }
    if (el.dataset.act === 'monclub') { ui.mclub = el.value; ui.mteam = ''; render(); }
    if (el.dataset.act === 'monteam') { ui.mteam = el.value; render(); }
    if (el.dataset.act === 'setnotify') { P.setSetting(S, me.role === 'teacher' ? 'teacher' : 'student', me.id, 'notify.' + el.dataset.n, el.checked); sync('set_setting', { p_name: 'notify.' + el.dataset.n, p_value: String(el.checked) }); save(); toast('Сақталды'); }
    if (el.dataset.act === 'setresp') { P.setResponsible(S, el.dataset.team, el.value); sync('set_responsible', { p_team: el.dataset.team, p_student: el.value || null }); save(); toast('Жауапты оқушы ауыстырылды'); render(); }
    if (el.dataset.act === 'setrole') { P.setRole(S, el.dataset.team, el.dataset.m, el.value); sync('set_member_role', { p_team: el.dataset.team, p_student: el.dataset.m, p_role: el.value }); save(); toast('Рөл сақталды'); }
  });
  // Оқушы болып кіру: жауапты оқушы болса, сол рөлмен.
  function enter(sid) { me = { role: P.responsibleTeams(S, sid).length ? 'resp' : 'student', id: sid }; store.set(UKEY, JSON.stringify(me)); location.hash = home(); render(); }
  document.addEventListener('submit', (e) => {
    const id = e.target.id;
    if (id === 'register') { e.preventDefault(); ACTS.register(new FormData(e.target)); }
    if (id === 'signin') { e.preventDefault(); ACTS.signin(); }
    if (id === 'demo-in' || id === 'demo-up') { e.preventDefault(); ACTS[id === 'demo-in' ? 'demoin' : 'demoup'](new FormData(e.target)); }
  });
  window.addEventListener('hashchange', render);
  if (DB) { DB.connect(cfg); DB.onSignedOut(() => { if (uid) signedOut(); }); S = undefined; render(); reload(); setInterval(refreshGh, 60000); document.addEventListener('visibilitychange', refreshGh); } else render();
})();
