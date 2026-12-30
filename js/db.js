// Supabase деректер қабаты: кестелерді оқиды да, сайттың бұрынғы күйі (S) пішініне келтіреді; өзгерістер pbl_* функциялары арқылы жазылады.
(function (root) {
  const TABLES = ['pbl_people', 'pbl_clubs', 'pbl_club_teachers', 'pbl_teams', 'pbl_team_members', 'pbl_sessions', 'pbl_competitions',
    'pbl_registrations', 'pbl_tasks', 'pbl_submissions', 'pbl_level_work', 'pbl_ai_checks', 'pbl_attendance', 'pbl_solves',
    'pbl_progress', 'pbl_reminders', 'pbl_first_works', 'pbl_projects', 'pbl_achievements', 'pbl_vc_work', 'pbl_project_comments']; // 003_projects.sql, 004_profile.sql, 005_level_work.sql, 011_comments_open.sql
  // null мәндерді алып тастайды: экран «жоқ» дегенді undefined деп күтеді.
  const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null));
  const by = (rows, key) => rows.reduce((m, x) => ((m[x[key]] ||= []).push(x), m), {});

  // Профиль бағандары (004_profile.sql); бос мәндер экранда «жоқ» болып қалады
  const profile = (p) => ({ github: p.github, classflow: p.classflow, bio: p.bio || undefined, skills: p.skills?.length ? p.skills : undefined, color: p.color,
    ghRepos: p.gh_repos, ghAccess: p.gh_access });
  function toState(r) {
    const members = by(r.pbl_team_members, 'team_id'), subs = by(r.pbl_submissions, 'task_id'), regs = by(r.pbl_registrations, 'competition_id');
    const teamClub = Object.fromEntries(r.pbl_teams.map((t) => [t.id, t.club_id]));
    const sub = (s) => clean({ status: s.status, note: s.note, video: s.video, pr: s.pr, approvals: s.approvals || [], merged: s.merged || undefined,
      score: s.score, comment: s.comment, respScore: s.resp_score, respComment: s.resp_comment, at: s.at });
    const progress = {};
    for (const p of r.pbl_progress) (progress[p.student_id] ||= {})[p.topic] = p.pct;
    return {
      version: 2, db: true,
      clubs: r.pbl_clubs.map((c) => ({ id: c.id, name: c.name, short: c.short, color: c.color, room: c.room || '', topics: c.topics || [], githubOrg: c.github_org || undefined })),
      sessions: r.pbl_sessions.filter((s) => teamClub[s.team_id]).map((s) => ({ clubId: teamClub[s.team_id], teamId: s.team_id, day: s.day, time: s.time })),
      teachers: r.pbl_people.filter((p) => p.role === 'teacher').map((p) => clean({ id: p.id, name: p.name,
        clubIds: r.pbl_club_teachers.filter((c) => c.teacher_id === p.id).map((c) => c.club_id), ...profile(p) })),
      students: r.pbl_people.filter((p) => p.role === 'student').map((p) => clean({ id: p.id, name: p.name, cls: p.cls || '', grade: p.grade, solvedBefore: p.solved_before, ...profile(p) })),
      settings: Object.fromEntries(r.pbl_people.filter((p) => p.settings && Object.keys(p.settings).length).map((p) => [(p.role === 'teacher' ? 't:' : 's:') + p.id, p.settings])),
      achievements: (r.pbl_achievements || []).map((a) => ({ id: a.id, studentId: a.student_id, clubId: a.club_id, title: a.title, result: a.result, year: a.year, level: a.level })),
      teams: r.pbl_teams.map((t) => clean({ id: t.id, clubId: t.club_id, name: t.name, memberIds: (members[t.id] || []).map((m) => m.student_id), responsibleId: t.responsible_id,
        roles: Object.fromEntries((members[t.id] || []).filter((m) => m.role).map((m) => [m.student_id, m.role])) })),
      competitions: r.pbl_competitions.map((c) => ({ id: c.id, clubId: c.club_id, title: c.title, date: c.date, place: c.place || '', grades: c.grades || [],
        registered: (regs[c.id] || []).map((x) => x.student_id) })),
      tasks: r.pbl_tasks.map((t) => clean({ id: t.id, clubId: t.club_id, teamId: t.team_id, title: t.title, due: t.due, kind: t.kind, max: t.max,
        source: t.source, repo: t.repo, issue: t.issue, assignees: t.assignees || [],
        subs: Object.fromEntries((subs[t.id] || []).map((s) => [s.student_id, sub(s)])) })),
      vcWork: (r.pbl_vc_work || []).reduce((m, w) => (((m[w.student_id] ||= {})[w.level] = { url: w.url, at: w.at }), m), {}),
      vcLevel: Object.fromEntries(r.pbl_people.filter((p) => p.role === 'student').map((p) => [p.id, p.vc_level])),
      levelWork: Object.fromEntries(r.pbl_level_work.map((w) => [w.student_id, clean({ url: w.url, prompt: w.prompt, status: w.status, at: w.at, ai: w.ai,
        score: w.score, comment: w.comment, respScore: w.resp_score, respComment: w.resp_comment })])),
      firstWorks: r.pbl_first_works.map((f) => clean({ studentId: f.student_id, title: f.title, url: f.url, gh: f.gh })),
      projects: (r.pbl_projects || []).map((x) => clean({ id: x.id, ownerId: x.owner_id, teamId: x.team_id, clubId: x.club_id, title: x.title, desc: x.descr || '',
        url: x.url || '', visibility: x.visibility, memberIds: x.member_ids || [], repo: x.repo, ghRepo: x.gh_repo, gh: x.gh })),
      comments: (r.pbl_project_comments || []).map((c) => ({ id: c.id, projectId: c.project_id, authorId: c.author_id, name: c.author_name, body: c.body, at: c.created_at })),
      aiChecks: r.pbl_ai_checks.map((c) => ({ studentId: c.student_id, date: c.date })),
      attendance: r.pbl_attendance.map((a) => ({ id: a.id, teamId: a.team_id, date: a.date, by: a.by, status: a.status, marks: a.marks || {} })),
      solves: r.pbl_solves.map((s) => ({ studentId: s.student_id, date: s.date, topic: s.topic, site: s.site })),
      progress,
      reminders: r.pbl_reminders.map((x) => ({ taskId: x.task_id, studentId: x.student_id, by: x.by, date: x.date })),
    };
  }

  // Сайттағы рөл: мұғалім, бір командаға жауапты оқушы не жай оқушы.
  function roleOf(r, uid) {
    const p = r.pbl_people.find((x) => x.id === uid);
    if (!p) return null;
    return { id: uid, role: p.role === 'teacher' ? 'teacher' : r.pbl_teams.some((t) => t.responsible_id === uid) ? 'resp' : 'student' };
  }

  // Кірген күй (сессия) біткен: токен ескірген не жарамсыз
  const expired = (e) => Number(e?.status) === 401 || /jwt expired|invalid jwt|refresh token|session (not found|missing)/i.test(String(e?.message || ''));
  const GH_ERR = {
    identity_already_exists: 'Бұл GitHub аккаунты басқа JobaLab аккаунтына байланған.',
    signup_disabled: 'Жаңа аккаунтпен тіркелу жабық. Мұғаліміңізге айтыңыз.',
    access_denied: 'GitHub рұқсаты берілмеді.',
    github_off: 'GitHub арқылы кіру әлі қосылмаған. Логин мен құпиясөзбен кіріңіз.',
    manual_linking_disabled: 'GitHub-ты байланыстыру әлі қосылмаған. Мұғаліміңізге айтыңыз.',
    github_failed: 'GitHub арқылы кіру сәтсіз болды. Қайта көріңіз.',
  };
  // Supabase қатесін оқушыға түсінікті мәтінге айналдырады: қате логин, желі жоқ, база жауап бермейді.
  function errorText(e) {
    const msg = String(e?.message || ''), st = Number(e?.status) || 0;
    if (GH_ERR[e?.code]) return GH_ERR[e.code];
    if (/invalid login credentials|invalid_credentials/i.test(msg) || e?.code === 'invalid_credentials') return 'Логин не құпиясөз қате';
    if (expired(e)) return 'Сессия бітті. Қайта кіріңіз.';
    if (/email not confirmed/i.test(msg)) return 'Аккаунт әлі расталмаған. Мұғаліміңізге хабарласыңыз.';
    if (st === 429 || /rate limit|too many/i.test(msg)) return 'Тым көп талпыныс. Бірнеше минуттан кейін қайта көріңіз.';
    if (e?.name === 'TypeError' || /failed to fetch|networkerror|network request failed|load failed/i.test(msg)) return 'Интернет жоқ сияқты. Байланысты тексеріп, қайта көріңіз.';
    if (st >= 500 || st === 0) return 'База жауап бермей тұр. Сәлден соң қайта көріңіз.';
    return 'Кіру сәтсіз болды. Қайта көріңіз.';
  }

  // Supabase бір сұраныста ең көбі 1000 жол береді, сондықтан кестені бөліп (беттеп) оқимыз.
  // shortcut: беттер ORDER BY-сыз оқылады; оқу кезінде кесте өзгерсе жол қайталануы мүмкін, қатысу 1000-нан асқанда әр кестеге реттейтін баған қосу керек.
  const PAGE = 1000;
  async function readAll(page) {
    const all = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await page(from, from + PAGE - 1);
      if (error) throw error;
      all.push(...(data || []));
      if (!data || data.length < PAGE) return all;
    }
  }

  let sb = null, cfg = null, ghError = null;
  // GitHub токені осы құрылғыда ғана сақталады: Supabase оны тек GitHub-пен кірген сәтте береді.
  const GKEY = 'jobalab-gh';
  const ghSaved = () => { try { return JSON.parse(localStorage.getItem(GKEY)); } catch (e) { return null; } };
  const ghForget = () => { try { localStorage.removeItem(GKEY); } catch (e) { /* сақтау орны жоқ */ } };
  // GitHub-тан қатемен қайтқанда (?error=…) кодын алып, мекенжайды тазалайды
  function takeUrlError() {
    const u = new URL(location.href), q = new URLSearchParams(u.search.slice(1) + '&' + u.hash.slice(1));
    if (!q.get('error')) return;
    ghError = [q.get('error_code'), q.get('error')].find((c) => GH_ERR[c]) || 'github_failed';
    history.replaceState(null, '', u.pathname);
  }
  const fail = (error) => { if (error) throw error; };
  const API = {
    toState, roleOf, errorText, expired, readAll,
    connect(c) { cfg = c; takeUrlError(); sb = root.supabase.createClient(c.supabaseUrl, c.supabaseKey, { auth: { flowType: 'pkce' } }); },
    email: (login) => (login.includes('@') ? login.trim() : `${login.trim().toLowerCase()}@${cfg.loginDomain}`),
    async signIn(login, password) { fail((await sb.auth.signInWithPassword({ email: API.email(login), password })).error); },
    async signOut() { ghForget(); await sb.auth.signOut(); },
    // GitHub-тың өз бетіне жібереді. link: кіріп тұрған аккаунтқа байланыстыру, әйтпесе GitHub-пен кіру.
    async github(link) {
      const set = await fetch(cfg.supabaseUrl + '/auth/v1/settings', { headers: { apikey: cfg.supabaseKey } }).then((r) => r.json());
      if (!set.external?.github) throw { code: 'github_off' };
      const o = { provider: 'github', options: { redirectTo: location.origin + location.pathname } };
      fail((await (link ? sb.auth.linkIdentity(o) : sb.auth.signInWithOAuth(o))).error);
    },
    async unlinkGithub() {
      const { data, error } = await sb.auth.getUserIdentities(); fail(error);
      const it = data.identities.find((x) => x.provider === 'github');
      if (it) fail((await sb.auth.unlinkIdentity(it)).error);
      ghForget(); await API.call('github_login');
    },
    ghToken: (uid) => { const g = ghSaved(); return g?.uid === uid ? g.token : null; },
    ghForget,
    // Логині бар адам GitHub-пен бірден кірсе: GitHub-ты босатып, кіру бетіне қайтарады
    async releaseGithub() { await API.call('release_github'); ghForget(); await sb.auth.signOut({ scope: 'local' }); },
    // GitHub-тан қайтқандағы қате, бір рет беріледі
    takeGhError() { const c = ghError; ghError = null; return c && GH_ERR[c]; },
    // Сессия біткенде не басқа қойындыда шыққанда сайт кіру бетіне қайтады
    onSignedOut(cb) { sb.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') cb(); }); },
    async userId() {
      const back = new URLSearchParams(location.search).has('code');
      const { data } = await sb.auth.getSession(), s = data.session, uid = s?.user?.id || null;
      if (back && !s?.provider_token) ghError = 'github_failed';
      if (!s?.provider_token || s.provider_token === API.ghToken(uid)) return uid;
      // GitHub-тан жаңа қайтты: логинді база өзі растайды
      await API.call('github_login');
      try { localStorage.setItem(GKEY, JSON.stringify({ uid, token: s.provider_token })); } catch (e) { /* токенсіз де жұмыс істейді */ }
      return uid;
    },
    async load(uid) {
      const res = await Promise.all(TABLES.map((t) => readAll((a, b) => sb.from(t).select('*').range(a, b))));
      const rows = Object.fromEntries(TABLES.map((t, i) => [t, res[i]]));
      return { S: toState(rows), me: roleOf(rows, uid) };
    },
    async call(fn, args) { fail((await sb.rpc('pbl_' + fn, args)).error); },
    // Аккаунтсыз да ашылады
    async openProjects() { const { data, error } = await sb.rpc('pbl_open_projects'); fail(error); return data; },
    createStudent: (body) => API.fn('pbl-create-student', body),
    resetPassword: (student) => API.fn('pbl-reset-password', { student }),
    async fn(name, body) {
      const { data, error } = await sb.functions.invoke(name, { body });
      if (error) { const msg = await error.context?.json?.().then((j) => j.error).catch(() => null); throw new Error(msg || error.message); }
      return data;
    },
  };
  root.PBL_DB = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
