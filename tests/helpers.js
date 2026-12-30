// Тесттердің ортақ көмекшілері: файл оқу, беттерді браузерсіз ашу, демо күйді база жолдарына айналдыру.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const { seed } = require('../js/data.js');
const DBM = require('../js/db.js');

function boot(user, hash, state) {
  const store = { 'pbl-user': user && JSON.stringify(user), 'pbl-demo-v1': state && JSON.stringify(state) };
  const app = { innerHTML: '' };
  const ctx = {
    console, setTimeout, Date, Math, JSON, String, Number, Object, Array, Set,
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = v), removeItem: (k) => delete store[k] },
    location: { hash, replace(h) { this.hash = h; } },
    document: { getElementById: () => app, addEventListener() {}, title: '' },
    addEventListener() {},
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of ['js/i18n.js', 'js/data.js', 'js/guide.js', 'js/logic.js', 'js/app.js']) vm.runInContext(read(f), ctx, { filename: f });
  return { html: app.innerHTML, ctx };
}
const views = [
  [null, '#login', 'Үйірмелер мен жобалар'],
  [{ role: 'student', id: 's1' }, '#s', 'Маған арналған жарыстар'],
  [{ role: 'student', id: 's1' }, '#s-tasks', 'тексеруде'],
  [{ role: 'student', id: 's4' }, '#s-tasks', 'Жіберу'],
  [{ role: 'student', id: 's9' }, '#s', 'Сабаққа қатысу'],
  [{ role: 'student', id: 's1' }, '#s-comps', 'OPE-3'],
  [{ role: 'student', id: 's1' }, '#s-projects', 'Жобаларым'],
  [{ role: 'resp', id: 's2' }, '#s', 'Жауапты оқушы бөлімі'],
  [{ role: 'student', id: 's1' }, '#s-team', 'жауапты оқушы'],
  [{ role: 'resp', id: 's2' }, '#r', 'Мұғалімге жіберу'],
  [{ role: 'resp', id: 's2' }, '#r-team', 'Еске салу'],
  [{ role: 'teacher', id: 'nurlan' }, '#club-o', 'тақырыптар'],
  [{ role: 'teacher', id: 'nurlan' }, '#club-o-students', 'Деңгей'],
  [{ role: 'teacher', id: 'nurlan' }, '#club-o-tasks', 'Тексеру кезегі'],
  [{ role: 'teacher', id: 'nurlan' }, '#club-o-comps', 'Тіркеу'],
  [{ role: 'teacher', id: 'nurlan' }, '#club-o-resp', 'Жауапты оқушы'],
  [{ role: 'teacher', id: 'bagdaulet' }, '#m', 'Назар аудару керек'],
  [{ role: 'teacher', id: 'bagdaulet' }, '#m', 'Маған тексеруге келгендер'],
  [{ role: 'teacher', id: 'nurlan' }, '#m', 'Маған тексеруге келгендер'],
  [{ role: 'teacher', id: 'bagdaulet' }, '#club-v-levels', 'Деңгей жұмыстары'],
  [{ role: 'resp', id: 's2' }, '#r-review', 'Тексеруге келгендер'],
  [{ role: 'student', id: 's3' }, '#s', 'GitHub-ты байланыстыр'],
  [{ role: 'student', id: 's1' }, '#s', 'Деңгейлер жолы'],
  [{ role: 'student', id: 's13' }, '#s', 'ЖИ-мен тексеру'],
  [{ role: 'teacher', id: 'bagdaulet' }, '#club-r', 'Робототехника'],
  [{ role: 'teacher', id: 'bagdaulet' }, '#club-v', 'VibeCoders'],
  [{ role: 'teacher', id: 'bagdaulet' }, '#m-tasks', 'Маған тексеруге келгендер'],
  [{ role: 'teacher', id: 'bagdaulet' }, '#m-projects', 'data-act="addproj"'],
  [{ role: 'teacher', id: 'bagdaulet' }, '#m-comps', 'OPE-3'],
  [{ role: 'teacher', id: 'bagdaulet' }, '#m-team', 'Ұйым қосу'],
  [{ role: 'student', id: 's1' }, '#s-team', 'Менің рөлім: <b>дизайнер'],
  [{ role: 'resp', id: 's12' }, '#s-team', 'Команда құру'],
  [{ role: 'teacher', id: 'bagdaulet' }, '#m-profile-settings', 'Хабарландырулар'],
  [{ role: 'student', id: 's1' }, '#s-profile', 'Портфолио'],
  [{ role: 'student', id: 's1' }, '#s-profile', '2-орын'],
  [{ role: 'resp', id: 's2' }, '#s-profile-settings', 'Профилімді кім көреді'],
  [{ role: 'student', id: 's1' }, '#s', 'data-act="theme"'],
];

function toRows(S) {
  const n = (v) => v ?? null;
  const prof = (p, k) => ({ github: n(p.github), classflow: n(p.classflow), bio: p.bio || '', skills: p.skills || [], color: n(p.color),
    settings: (S.settings || {})[k + p.id] || {}, gh_repos: n(p.ghRepos), gh_access: n(p.ghAccess) });
  return {
    pbl_people: [...S.teachers.map((t) => ({ id: t.id, role: 'teacher', name: t.name, ...prof(t, 't:') })),
      ...S.students.map((s) => ({ id: s.id, role: 'student', name: s.name, cls: s.cls, grade: s.grade, solved_before: s.solvedBefore || 0, vc_level: S.vcLevel[s.id] || 1, ...prof(s, 's:') }))],
    pbl_vc_work: Object.entries(S.vcWork || {}).flatMap(([sid, w]) => Object.entries(w).map(([n, x]) => ({ student_id: sid, level: Number(n), url: x.url, at: x.at }))),
    pbl_achievements: (S.achievements || []).map((a) => ({ id: a.id, student_id: a.studentId, club_id: a.clubId, title: a.title, result: a.result, year: a.year, level: a.level })),
    pbl_clubs: S.clubs.map((c) => ({ ...c, github_org: c.id === 'v' ? 'qostbil' : null })),
    pbl_club_teachers: S.teachers.flatMap((t) => t.clubIds.map((c) => ({ club_id: c, teacher_id: t.id }))),
    pbl_teams: S.teams.map((t) => ({ id: t.id, club_id: t.clubId, name: t.name, responsible_id: t.responsibleId })),
    pbl_team_members: S.teams.flatMap((t) => t.memberIds.map((m) => ({ team_id: t.id, student_id: m, role: n(t.roles?.[m]) }))),
    pbl_sessions: S.sessions.map((x) => ({ team_id: x.teamId, day: x.day, time: x.time })),
    pbl_competitions: S.competitions.map((c) => ({ id: c.id, club_id: c.clubId, title: c.title, date: c.date, place: c.place, grades: c.grades })),
    pbl_registrations: S.competitions.flatMap((c) => c.registered.map((s) => ({ competition_id: c.id, student_id: s }))),
    pbl_tasks: S.tasks.map((t) => ({ id: t.id, club_id: t.clubId, team_id: t.teamId, title: t.title, due: t.due, kind: t.kind, max: t.max, source: n(t.source), repo: n(t.repo), issue: n(t.issue), assignees: t.assignees || [] })),
    pbl_submissions: S.tasks.flatMap((t) => Object.entries(t.subs).map(([sid, x]) => ({ task_id: t.id, student_id: sid, status: x.status, note: n(x.note), video: n(x.video), pr: n(x.pr),
      approvals: x.approvals || [], merged: !!x.merged, score: n(x.score), comment: n(x.comment), resp_score: n(x.respScore), resp_comment: n(x.respComment), at: n(x.at) }))),
    pbl_level_work: Object.entries(S.levelWork).map(([sid, w]) => ({ student_id: sid, url: w.url, prompt: w.prompt, status: w.status, at: n(w.at), ai: n(w.ai), score: n(w.score), comment: n(w.comment), resp_score: null, resp_comment: null })),
    pbl_ai_checks: S.aiChecks.map((c) => ({ student_id: c.studentId, date: c.date })),
    pbl_attendance: S.attendance.map((a) => ({ id: a.id, team_id: a.teamId, date: a.date, by: a.by, status: a.status, marks: a.marks })),
    pbl_solves: S.solves.map((x) => ({ student_id: x.studentId, date: x.date, topic: x.topic, site: x.site })),
    pbl_progress: Object.entries(S.progress).flatMap(([sid, m]) => Object.entries(m).map(([topic, pct]) => ({ student_id: sid, topic, pct }))),
    pbl_reminders: S.reminders.map((r) => ({ task_id: r.taskId, student_id: r.studentId, by: r.by, date: r.date })),
    pbl_first_works: S.firstWorks.map((f) => ({ student_id: f.studentId, title: f.title, url: f.url, gh: f.gh || null })),
    pbl_project_comments: (S.comments || []).map((c) => ({ id: c.id, project_id: c.projectId, author_id: c.authorId, author_name: c.name, body: c.body, created_at: c.at })),
    pbl_projects: (S.projects || []).map((x) => ({ id: x.id, owner_id: x.ownerId, team_id: x.teamId, club_id: x.clubId, title: x.title, descr: x.desc,
      url: x.url || null, gh_repo: x.ghRepo || null, visibility: x.visibility, member_ids: x.memberIds, repo: x.repo, gh: x.gh || null })),
  };
}
const rows = toRows(seed());
async function bootDb(user, hash, data = rows, github = null) { // github: PBL_GITHUB.load-тың жалған жауабы, болса адамда токен бар
  const app = { innerHTML: '' }, calls = [];
  const ctx = {
    toasts: [],
    console, setTimeout, Date, Math, JSON, String, Number, Object, Array, Set, Promise,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    location: { hash, replace(h) { this.hash = h; } },
    document: { getElementById: () => app, addEventListener() {}, title: '', body: { append(el) { ctx.toasts.push(el.textContent); } }, createElement: () => ({ remove() {}, setAttribute() {}, insertAdjacentHTML() {} }) },
    addEventListener() {}, setInterval() {}, supabase: {},
    PBL_CONFIG: { supabaseUrl: 'https://x.supabase.co', supabaseKey: 'pk', loginDomain: 'pbl.local' },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of ['js/i18n.js', 'js/db.js', 'js/github.js', 'js/data.js', 'js/guide.js', 'js/logic.js']) vm.runInContext(read(f), ctx, { filename: f });
  ctx.PBL_DB = { ...ctx.PBL_DB, connect() {}, userId: async () => user?.id || null, load: async (uid) => ({ S: DBM.toState(data), me: DBM.roleOf(data, uid) }), call: async (fn, a) => calls.push([fn, a]), openProjects: async () => [{ id: 'x', title: '<i>Ашық', descr: '', url: null, author: 'Мұғалім', club: 'VibeCoders' }], onSignedOut: (cb) => { ctx.signedOut = cb; }, ghForget() {}, takeGhError: () => null, ghToken: () => (github ? 'tok' : null) };
  if (github) ctx.PBL_GITHUB = { ...ctx.PBL_GITHUB, load: github };
  vm.runInContext(read('js/app.js'), ctx, { filename: 'js/app.js' });
  const loading = app.innerHTML;
  await new Promise((r) => setTimeout(r, 0));
  return { html: app.innerHTML, loading, calls, ctx, app };
}

module.exports = { read, seed, DBM, boot, bootDb, views, toRows, rows };
