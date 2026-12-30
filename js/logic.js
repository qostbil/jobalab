// Таза функциялар: экран да, тест те осыларды қолданады.
(function (root) {
  const DAY = 864e5;
  // Жергілікті күн (toISOString UTC береді, түнде бір күн қате болар еді).
  const isoLocal = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const today = () => isoLocal();
  const daysFrom = (iso, now = today()) => Math.round((Date.parse(iso) - Date.parse(now)) / DAY);

  const club = (S, id) => S.clubs.find((c) => c.id === id);
  const team = (S, id) => S.teams.find((t) => t.id === id);
  const student = (S, id) => S.students.find((s) => s.id === id);
  const teacher = (S, id) => S.teachers.find((t) => t.id === id);
  const teamsOf = (S, sid) => S.teams.filter((t) => t.memberIds.includes(sid));
  const clubIdsOf = (S, sid) => [...new Set(teamsOf(S, sid).map((t) => t.clubId))];
  const responsibleTeams = (S, sid) => S.teams.filter((t) => t.responsibleId === sid);

  // Оқушыға тек өз үйірмесінің және өз сыныбына арналған жарыстар көрінеді.
  function competitionsFor(S, sid) {
    const st = student(S, sid), clubs = clubIdsOf(S, sid);
    return S.competitions
      .filter((c) => clubs.includes(c.clubId) && c.grades.includes(st.grade) && daysFrom(c.date) >= 0)
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  // Тек мұғалім растаған белгілер есептеледі. Кешіккен де келді деп саналады.
  function attendanceStats(S, sid) {
    const recs = S.attendance.filter((a) => a.status === 'confirmed' && a.marks[sid]);
    const came = recs.filter((a) => a.marks[sid] !== 'a').length;
    return { total: recs.length, came, pct: recs.length ? Math.round((came / recs.length) * 100) : null };
  }

  function teamAttendancePct(S, teamIds) {
    let total = 0, came = 0;
    for (const a of S.attendance) {
      if (a.status !== 'confirmed' || !teamIds.includes(a.teamId)) continue;
      for (const m of Object.values(a.marks)) { total++; if (m !== 'a') came++; }
    }
    return total ? Math.round((came / total) * 100) : null;
  }

  const solvesOf = (S, sid, days = Infinity) =>
    S.solves.filter((x) => x.studentId === sid && -daysFrom(x.date) < days);
  const totalSolved = (S, sid) => (student(S, sid).solvedBefore || 0) + solvesOf(S, sid).length;

  const LEVELS = [[0, 'Бастаушы'], [50, 'Орта'], [150, 'Облыс'], [300, 'Республика']];
  function level(S, sid) {
    const n = totalSolved(S, sid);
    let i = 0;
    while (i + 1 < LEVELS.length && n >= LEVELS[i + 1][0]) i++;
    const next = LEVELS[i + 1];
    return {
      name: LEVELS[i][1], solved: n,
      next: next ? next[1] : null, left: next ? next[0] - n : 0,
      pct: next ? Math.round(((n - LEVELS[i][0]) / (next[0] - LEVELS[i][0])) * 100) : 100,
    };
  }

  // Келесі сабақ: бүгінгі өтпеген не алдағы күндердің біріншісі.
  function nextSession(S, teamIds, now = new Date()) {
    const list = S.sessions.filter((x) => teamIds.includes(x.teamId));
    let best = null;
    for (const x of list) {
      const [h, m] = x.time.split(':').map(Number);
      const d = new Date(now);
      let add = (x.day - (now.getDay() || 7) + 7) % 7;
      d.setDate(d.getDate() + add); d.setHours(h, m, 0, 0);
      if (d < now) d.setDate(d.getDate() + 7);
      if (!best || d < best.at) best = { ...x, at: d };
    }
    return best;
  }

  // GitHub issue тек тағайындалған оқушының бетінде шығады.
  const tasksFor = (S, sid) =>
    S.tasks.filter((t) => (t.source === 'github' ? t.assignees.includes(sid) : team(S, t.teamId)?.memberIds.includes(sid)))
      .sort((a, b) => a.due.localeCompare(b.due));

  // Командалық тапсырманы бір мүше жіберсе, бүкіл командаға есептеледі.
  function subOf(S, task, sid) {
    if (task.subs[sid]) return task.subs[sid];
    if (task.kind === 'team') {
      const m = team(S, task.teamId).memberIds.find((id) => task.subs[id]);
      if (m) return task.subs[m];
    }
    return null;
  }

  function taskState(S, task, sid) {
    const s = subOf(S, task, sid);
    if (s) return s.status; // submitted | checked | redo
    return daysFrom(task.due) < 0 ? 'late' : 'todo';
  }

  function missing(S, task) {
    const t = team(S, task.teamId);
    if (task.source === 'github' && task.kind !== 'team') return task.assignees.filter((id) => !task.subs[id]);
    if (task.kind === 'team') return Object.keys(task.subs).length ? [] : t.memberIds.slice();
    return t.memberIds.filter((id) => !task.subs[id]);
  }

  // 1-деңгей жұмысы сайт арқылы келеді, сондықтан кезекте бөлек жол болып тұрады.
  const LEVEL_TASK = { id: 'L1', clubId: 'v', title: '1-деңгей: Лицей сайты', max: 20, level: 1 };
  // «Маған тексеруге келгендер»: ең ескісі жоғарыда.
  function reviewQueue(S, clubIds) {
    const items = S.tasks.filter((t) => clubIds.includes(t.clubId)).flatMap((t) =>
      Object.entries(t.subs).filter(([, s]) => s.status === 'submitted').map(([sid, s]) => ({ task: t, sid, sub: s })));
    if (clubIds.includes('v'))
      for (const [sid, w] of Object.entries(S.levelWork || {})) if (w.status === 'submitted') items.push({ task: LEVEL_TASK, sid, sub: w });
    return items.sort((a, b) => (a.sub.at || '').localeCompare(b.sub.at || ''));
  }
  // Жауапты оқушы өз командасының жұмысын тексереді, бірақ өз жұмысын емес.
  const respQueue = (S, sid) => {
    const teams = responsibleTeams(S, sid);
    return reviewQueue(S, [...new Set(teams.map((t) => t.clubId))])
      .filter((x) => x.sid !== sid && teams.some((t) => t.memberIds.includes(x.sid) && (x.task.level || t.id === x.task.teamId)));
  };
  const subFor = (S, taskId, sid) => (taskId === 'L1' ? S.levelWork[sid] : S.tasks.find((t) => t.id === taskId).subs[sid]);
  const maxFor = (S, taskId) => (taskId === 'L1' ? LEVEL_TASK.max : S.tasks.find((t) => t.id === taskId).max);
  const clamp = (v, max) => Math.max(0, Math.min(max, Number(v) || 0));
  // Екі баға қатар тұрады; айырмасы ең көп ұпайдың 30%-ынан көп болса белгі шығады.
  const gradeGap = (max, sub) => sub.respScore != null && sub.score != null && Math.abs(sub.respScore - sub.score) >= max * 0.3;

  // PR ережесі: ешкім өз жұмысын өзі мақұлдамайды да, біріктірмейді де; кемінде бір мақұлдау керек.
  function approvePR(S, taskId, author, by) {
    const sub = subFor(S, taskId, author);
    if (!sub?.pr || by === author) return false;
    if (!sub.approvals.includes(by)) sub.approvals.push(by);
    return true;
  }
  const canMerge = (sub, author, by, isTeacher) =>
    !!sub?.pr && !sub.merged && by !== author && (isTeacher || sub.approvals.some((a) => a !== author));
  function mergePR(S, taskId, author, by, isTeacher) {
    const sub = subFor(S, taskId, author);
    if (!canMerge(sub, author, by, isTeacher)) return false;
    if (isTeacher && !sub.approvals.includes(by)) sub.approvals.push(by);
    sub.merged = true; sub.status = 'checked';
    return true;
  }
  function respGrade(S, taskId, sid, score, comment, redo) {
    const sub = subFor(S, taskId, sid);
    sub.respScore = clamp(score, maxFor(S, taskId)); sub.respComment = comment || '';
    if (redo) sub.status = 'redo';
  }

  // --- VibeCoders деңгейлері ---
  const levelOf = (S, sid) => S.vcLevel?.[sid] || 1;
  function linkGithub(S, sid, login) {
    if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(login)) return false;
    student(S, sid).github = login; return true;
  }
  // Деңгейлер: деңгейден өту үшін сол деңгейдің практикалық тапсырмасын тапсыру жеткілікті; нұсқаулық (3 модуль) қалауынша оқылады.
  const LV = () => root.PBL_LEVELS || [];
  const workOf = (S, sid) => (S.vcWork && S.vcWork[sid]) || {};
  const passed = (S, sid, n) => n < levelOf(S, sid) || !!workOf(S, sid)[n];
  const levelProgress = (S, sid) => LV().map((l) => ({ n: l.n, title: l.title, know: l.know, make: l.make, steps: l.steps || [], work: workOf(S, sid)[l.n],
    state: passed(S, sid, l.n) ? 'done' : l.n === levelOf(S, sid) ? 'current' : 'locked' }));
  const allLevelsDone = (S, sid) => LV().every((l) => passed(S, sid, l.n));
  // Мұғалім команда құрамын өзгертеді: оқушыны қосады не шығарады. Жауапты оқушыны алдымен ауыстыру керек.
  function setMember(S, teamId, sid, add) {
    const t = S.teams.find((x) => x.id === teamId);
    if (!t || !S.students.some((x) => x.id === sid)) return { error: 'Команда не оқушы табылмады' };
    const has = t.memberIds.includes(sid);
    if (add) { if (!has) t.memberIds.push(sid); return { ok: true, changed: !has }; }
    if (t.responsibleId === sid) return { error: 'Алдымен командаға басқа жауапты оқушы тағайындаңыз' };
    t.memberIds = t.memberIds.filter((x) => x !== sid);
    if (t.roles) delete t.roles[sid];
    return { ok: true, changed: has };
  }
  // Мұғалімге: үйірме оқушыларының жіберген деңгей жұмыстары, ең жаңасы жоғарыда
  const levelWorks = (S, sids) => sids.flatMap((sid) => Object.entries(workOf(S, sid)).map(([n, w]) => ({ sid, n: Number(n), url: w.url, at: w.at })))
    .sort((a, b) => (b.at || '').localeCompare(a.at || '') || b.n - a.n);
  function completeLevel(S, sid, n, url) {
    if (n !== levelOf(S, sid) || passed(S, sid, n)) return { error: 'Алдымен алдыңғы деңгейдің тапсырмасын орындаңыз' };
    url = String(url || '').trim();
    if (!/^https:\/\/\S+$/.test(url)) return { error: 'Жұмыстың сілтемесі https:// деп басталсын' };
    S.vcWork = S.vcWork || {}; S.vcWork[sid] = { ...workOf(S, sid), [n]: { url, at: today() } };
    S.vcLevel = S.vcLevel || {}; S.vcLevel[sid] = Math.min(n + 1, LV().length);
    return { ok: true, levelUp: n };
  }
  function submitLevelWork(S, sid, url, prompt) {
    if (!/^https?:\/\/\S+$/.test(url)) return false;
    S.levelWork[sid] = { url, prompt: prompt || '', status: 'submitted', at: today() };
    return true;
  }
  const AI_LIMIT = 3;
  const aiLeft = (S, sid) => AI_LIMIT - S.aiChecks.filter((c) => c.studentId === sid && c.date === today()).length;
  // shortcut: ЖИ тексеруі үлгі ғана, нақты API жоқ; нақтысы кілттері серверде тұратын функцияға көшеді.
  function aiCheck(S, sid, criteria) {
    const w = S.levelWork[sid];
    if (!w || aiLeft(S, sid) <= 0) return null;
    S.aiChecks.push({ studentId: sid, date: today() });
    const h = [...w.url].reduce((a, c) => a + c.charCodeAt(0), 0);
    const res = criteria.map((c, i) => {
      if (i === 0) return /^https:\/\//.test(w.url) ? [5, 'Сілтеме ашылады деп есептелді'] : [2, 'Сілтеме https арқылы ашылмайды'];
      if (i === 3) return w.prompt.trim().length >= 20 ? [5, 'Промпт қоса жіберілген'] : [0, 'Промпт жоқ не тым қысқа'];
      const v = 3 + ((h + i) % 3);
      return [v, v === 5 ? 'Талапқа сай' : i === 1 ? 'Телефонда кей бөлімдер сыймай тұр' : 'Бөлімдердің біріне мазмұн қосу керек'];
    });
    w.ai = { at: today(), scores: res.map((r) => r[0]), comments: res.map((r) => r[1]) };
    return w.ai;
  }
  function gradeLevelWork(S, sid, score, comment, redo) {
    const w = S.levelWork[sid];
    w.score = clamp(score, LEVEL_TASK.max); w.comment = comment || ''; w.status = redo ? 'redo' : 'checked';
    if (!redo) S.vcLevel[sid] = Math.max(levelOf(S, sid), 2);
  }

  const pendingAttendance = (S, clubIds) =>
    S.attendance.filter((a) => a.status === 'pending' && clubIds.includes(team(S, a.teamId).clubId));

  // Соңғы 3 расталған сабақтың бәріне келмеген оқушылар.
  function absentStreaks(S, teamId, n = 3) {
    const recs = S.attendance.filter((a) => a.teamId === teamId && a.status === 'confirmed')
      .sort((a, b) => b.date.localeCompare(a.date)).slice(0, n);
    if (recs.length < n) return [];
    return team(S, teamId).memberIds.filter((sid) => recs.every((r) => r.marks[sid] === 'a'));
  }

  function alerts(S, clubIds) {
    const out = [];
    for (const a of pendingAttendance(S, clubIds)) {
      const t = team(S, a.teamId);
      out.push({ clubId: t.clubId, icon: '✓', text: 'Қатысу растауды күтуде', sub: `${t.name} · ${student(S, a.by).name}` });
    }
    for (const t of S.teams.filter((t) => clubIds.includes(t.clubId)))
      for (const sid of absentStreaks(S, t.id, 2))
        out.push({ clubId: t.clubId, icon: '!', text: `${student(S, sid).name} соңғы сабақтарға келмеді`, sub: t.name });
    for (const task of S.tasks.filter((t) => clubIds.includes(t.clubId))) {
      const d = daysFrom(task.due), miss = missing(S, task).length;
      if (d >= 0 && d <= 2 && miss) out.push({ clubId: task.clubId, icon: String(miss), text: `«${task.title}»: ${miss} оқушы әлі жібермеді`, sub: `мерзімі ${d === 0 ? 'бүгін' : d === 1 ? 'ертең' : d + ' күнде'}` });
    }
    for (const c of S.competitions.filter((c) => clubIds.includes(c.clubId))) {
      const d = daysFrom(c.date);
      if (d >= 0 && d <= 3) out.push({ clubId: c.clubId, icon: String(d), text: `${c.title} ${d ? d + ' күннен кейін' : 'бүгін'}`, sub: `${c.registered.length} оқушы тіркелген` });
    }
    return out;
  }

  // --- өзгерістер ---
  const uid = (p) => p + Math.random().toString(36).slice(2, 8);

  // Жауапты оқушы жібереді; мұғалім растағанша белгі алдын ала тұрады.
  function submitAttendance(S, teamId, marks, by, date = today()) {
    S.attendance = S.attendance.filter((a) => !(a.teamId === teamId && a.date === date && a.status === 'pending'));
    const rec = { id: uid('at'), teamId, date, by, status: 'pending', marks: { ...marks } };
    S.attendance.push(rec);
    return rec;
  }
  function confirmAttendance(S, id, marks) {
    const a = S.attendance.find((x) => x.id === id);
    if (!a) return;
    if (marks) a.marks = { ...marks };
    // Сол күнгі бұрын расталғанын жаңасы алмастырады.
    S.attendance = S.attendance.filter((x) => x === a || !(x.teamId === a.teamId && x.date === a.date));
    a.status = 'confirmed';
  }
  // Робототехникада бейне сілтемесі (YouTube/Drive) жіберіледі.
  function submitTask(S, taskId, sid, note, video) {
    const t = S.tasks.find((x) => x.id === taskId);
    if (t.source === 'github') return false; // VibeCoders жұмысы GitHub-та PR болып келеді
    t.subs[sid] = { status: 'submitted', note: note || '', video: video || undefined, at: today() };
    return true;
  }
  function checkTask(S, taskId, sid, score, comment, redo) {
    if (taskId === 'L1') return gradeLevelWork(S, sid, score, comment, redo);
    const t = S.tasks.find((x) => x.id === taskId);
    t.subs[sid] = { ...t.subs[sid], status: redo ? 'redo' : 'checked', score: clamp(score, t.max), comment: comment || '' };
  }
  function addSolve(S, sid, topic, site) { S.solves.push({ studentId: sid, date: today(), topic, site: site || 'Codeforces' }); }
  function toggleRegister(S, compId, sid) {
    const c = S.competitions.find((x) => x.id === compId);
    c.registered = c.registered.includes(sid) ? c.registered.filter((x) => x !== sid) : [...c.registered, sid];
  }
  function addTask(S, { clubId, teamId, title, due, kind, max }) {
    const t = { id: uid('a'), clubId, teamId, title, due, kind, max: Number(max) || 10, subs: {} };
    S.tasks.push(t); return t;
  }
  function addCompetition(S, { clubId, title, date, place, grades }) {
    const c = { id: uid('c'), clubId, title, date, place, grades, registered: [] };
    S.competitions.push(c); return c;
  }
  function setResponsible(S, teamId, sid) {
    const t = team(S, teamId);
    if (!sid) delete t.responsibleId;
    else if (t.memberIds.includes(sid)) t.responsibleId = sid;
  }
  // --- «Командалар» бөлімі: ұйымдар, командалар, мүшелердің рөлі (базада 008_team_manage.sql сол ережені өзі тексереді) ---
  const ROLES = { pm: 'жоба жетекшісі', design: 'дизайнер', dev: 'әзірлеуші', test: 'тестер' };
  const teamless = (S) => S.students.filter((x) => !teamsOf(S, x.id).length);
  function setRole(S, teamId, sid, role) {
    const t = team(S, teamId);
    if (t.memberIds.includes(sid)) t.roles = { ...t.roles, [sid]: ROLES[role] ? role : undefined };
  }
  function saveClub(S, tid, id, { name, short, color, room, githubOrg }) {
    const v = { name: String(name || '').trim(), short: String(short || '').trim(), color, room: String(room || '').trim(), githubOrg: String(githubOrg || '').trim() || undefined };
    if (v.name.length < 2 || v.short.length < 2) return { error: 'Атауы мен қысқа атауын жазыңыз' };
    if (!/^#[0-9a-f]{6}$/i.test(color)) return { error: 'Түсін таңдаңыз' };
    if (v.githubOrg && !LINKS.github.test(v.githubOrg)) return { error: 'GitHub ұйымының атауы: латын әрпі, сан және сызықша' };
    const t = teacher(S, tid);
    if (id) return t.clubIds.includes(id) ? Object.assign(club(S, id), v) : { error: 'Бұл ұйым сізге қатысты емес' };
    const c = { id: uid('c'), topics: [], ...v };
    S.clubs.push(c); t.clubIds.push(c.id);
    return c;
  }
  // Жауапты оқушы жаңа командаға тек өзі жауапты командалардың мүшелерін шақырады
  const recruits = (S, sid, clubId) => [...new Set(responsibleTeams(S, sid).filter((t) => t.clubId === clubId).flatMap((t) => t.memberIds))].filter((x) => x !== sid);
  const TEAM_NAME = { error: 'Команда атауы кемінде 2 таңба болсын' };
  function createTeam(S, me, clubId, name, members = []) {
    name = String(name || '').trim();
    if (name.length < 2) return TEAM_NAME;
    const t = { id: uid('t'), clubId, name, memberIds: [] };
    if (me.role === 'teacher') { if (!teacher(S, me.id).clubIds.includes(clubId)) return { error: 'Рұқсат жоқ' }; }
    else {
      const ok = recruits(S, me.id, clubId);
      if (!responsibleTeams(S, me.id).some((x) => x.clubId === clubId) || members.some((m) => !ok.includes(m))) return { error: 'Рұқсат жоқ' };
      t.memberIds = [me.id, ...members]; t.responsibleId = me.id;
    }
    S.teams.push(t);
    return t;
  }
  function renameTeam(S, id, name) {
    name = String(name || '').trim();
    if (name.length < 2) return TEAM_NAME;
    team(S, id).name = name;
    return { ok: true };
  }
  function deleteTeam(S, id) {
    if ([S.tasks, S.attendance, S.projects || []].some((l) => l.some((x) => x.teamId === id))) return { error: 'Бұл команданың тапсырмасы, қатысуы не жобасы бар, сондықтан өшпейді' };
    S.teams = S.teams.filter((t) => t.id !== id);
    S.sessions = S.sessions.filter((x) => x.teamId !== id);
    return { ok: true };
  }
  function remind(S, taskId, sid, by) { S.reminders.push({ taskId, studentId: sid, by, date: today() }); }
  const remindersFor = (S, sid) => S.reminders.filter((r) => r.studentId === sid);

  // --- жобаларым: оқушының өз жобалары мен командасының жобалары ---
  // Алғашқы жұмыстар (firstWorks) да жоба ретінде көрінеді.
  function projectsFor(S, sid) {
    const teams = teamsOf(S, sid).map((t) => t.id);
    const own = (S.firstWorks || []).filter((f) => f.studentId === sid).map((f, i) => ({ id: 'fw' + i, ownerId: sid, teamId: null, title: f.title, url: f.url, gh: f.gh }));
    return [...own, ...(S.projects || []).filter((x) => x.ownerId === sid || (x.teamId && teams.includes(x.teamId)))];
  }
  // Жоба жасау баптаулары (ұсыныс): атауы мен сипаттамасы, үйірме, кімге көрінеді, команда мүшелері, репо қайда ашылады
  const VISIBILITY = ['team', 'lyceum', 'public'];
  // Мұғалім де жоба қосады: командасыз, әрқашан бәріне ашық.
  function addProject(S, sid, { title, desc, url, teamId, clubId, visibility, memberIds, repo }) {
    title = String(title || '').trim(); url = String(url || '').trim(); desc = String(desc || '').trim();
    if (!title) return { error: 'Жобаның атауын жазыңыз' };
    if (title.length > 80) return { error: 'Атауы 80 таңбадан аспасын' };
    if (desc.length > 200) return { error: 'Сипаттамасы 200 таңбадан аспасын' };
    if (url && !/^https:\/\/[^\s/]+\.[^\s]+$/.test(url)) return { error: 'Сілтеме https:// деп басталсын' };
    const tm = teamId ? teamsOf(S, sid).find((t) => t.id === teamId) : null;
    if (teamId && !tm) return { error: 'Сіз бұл командада жоқсыз' };
    const t = teacher(S, sid), clubs = t ? t.clubIds : clubIdsOf(S, sid);
    clubId = clubId || tm?.clubId || clubs[0] || null;
    if (clubId && !clubs.includes(clubId)) return { error: 'Бұл үйірмеде жоқсыз' };
    visibility = t ? 'public' : visibility || (tm ? 'team' : 'lyceum');
    if (!VISIBILITY.includes(visibility)) return { error: 'Көріну түрі белгісіз' };
    if (visibility === 'team' && !tm) return { error: '«Команда» түрі тек командалық жобаға' };
    let members = [sid];
    if (tm) {
      const want = (memberIds && memberIds.length ? memberIds : tm.memberIds).filter((m) => tm.memberIds.includes(m));
      members = [...new Set([sid, ...want])];
    }
    repo = repo || 'org';
    if (!['org', 'own'].includes(repo)) return { error: 'Репо орны белгісіз' };
    S.projects = S.projects || [];
    const p = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ownerId: sid, teamId: tm ? tm.id : null, clubId, title, desc, url, visibility, memberIds: members, repo };
    S.projects.push(p);
    return { id: p.id };
  }
  // Тапсырмалар: Kanban бағандары мен сүзгі (Менікі = жеке, Команданікі = командалық)
  const KANBAN = { todo: 'todo', late: 'todo', redo: 'todo', submitted: 'review', checked: 'done' };
  function taskBoard(S, sid, filter = 'all') {
    // VibeCoders-те команда тапсырмалары 9 деңгей біткенде ашылады (бұрын жіберілгендері көріне береді)
    const open = S.vcWork ? allLevelsDone(S, sid) : true;
    const isLocked = (t) => t.clubId === 'v' && t.kind === 'team' && !open && ['todo', 'late'].includes(taskState(S, t, sid));
    const all = tasksFor(S, sid).filter((t) => filter === 'all' || (filter === 'team' ? t.kind === 'team' : t.kind !== 'team'));
    const list = all.filter((t) => !isLocked(t)), locked = all.filter(isLocked);
    const cols = { todo: [], review: [], done: [] };
    for (const t of list) cols[KANBAN[taskState(S, t, sid)]].push(t);
    return { list, cols, locked };
  }
  // Мұғалімнің бақылау тақтасы: кім белсенді, кім артта қалып жатыр
  function monitor(S, clubIds, teamId) {
    const teams = S.teams.filter((t) => clubIds.includes(t.clubId) && (!teamId || t.id === teamId));
    const ids = [...new Set(teams.flatMap((t) => t.memberIds))];
    const projs = [...(S.projects || []), ...(S.firstWorks || []).map((f) => ({ memberIds: [f.studentId], gh: f.gh }))];
    return ids.map((sid) => {
      const tasks = tasksFor(S, sid).filter((t) => clubIds.includes(t.clubId));
      const st = tasks.map((t) => taskState(S, t, sid));
      const done = st.filter((x) => x === 'checked' || x === 'submitted').length, late = st.filter((x) => x === 'late').length;
      const gh = projs.filter((x) => x.gh && x.memberIds?.includes(sid)).map((x) => x.gh);
      const dates = [...tasks.map((t) => t.subs[sid]?.at), ...S.solves.filter((x) => x.studentId === sid).map((x) => x.date), ...gh.map((g) => g.last?.date), ...S.attendance.filter((a) => a.marks[sid] && a.marks[sid] !== 'a').map((a) => a.date)].filter(Boolean).sort();
      const last = dates[dates.length - 1] || null, att = attendanceStats(S, sid).pct;
      const why = [late && `${late} тапсырма кешікті`, att !== null && att < 70 && `қатысу ${att}%`, (!last || daysFrom(last) < -7) && (last ? `${-daysFrom(last)} күн белсенді емес` : 'әлі белсенділік жоқ')].filter(Boolean);
      return { sid, done, total: tasks.length, late, commits: gh.reduce((n, g) => n + g.commits, 0), prs: gh.reduce((n, g) => n + g.prs, 0), last, att, behind: why.length > 0, why };
    }).sort((a, b) => b.behind - a.behind || b.late - a.late);
  }
  // Жобалар бөлімінің үш қойындысы
  const projectsMine = (S, sid) => projectsFor(S, sid).filter((x) => !x.teamId && x.ownerId === sid);
  const projectsTeam = (S, sid) => projectsFor(S, sid).filter((x) => x.teamId);
  const gallery = (S) => (S.projects || []).filter((x) => x.visibility === 'public');
  // Ашық жобаға пікір: мұғалім, жоба иесі және командасы бар оқушы (базада pbl_can_comment)
  const canComment = (S, id, x) => !!x && x.visibility === 'public' && (x.ownerId === id || !!teacher(S, id) || teamsOf(S, id).length > 0);
  const commentsOf = (S, pid) => (S.comments || []).filter((c) => c.projectId === pid).sort((a, b) => (a.at < b.at ? -1 : 1));
  function addComment(S, id, pid, body) {
    body = String(body || '').trim();
    if (!canComment(S, id, (S.projects || []).find((x) => x.id === pid))) return { error: 'Бұл жобаға пікір жаза алмайсыз' };
    if (!body) return { error: 'Пікіріңізді жазыңыз' };
    if (body.length > 500) return { error: 'Пікір 500 таңбадан аспасын' };
    const c = { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), projectId: pid, authorId: id, name: (student(S, id) || teacher(S, id)).name, body, at: new Date().toISOString() };
    (S.comments = S.comments || []).push(c);
    return c;
  }
  const canDeleteComment = (S, id, c) => c.authorId === id || !!teacher(S, id);
  function deleteComment(S, id, cid) {
    const c = (S.comments || []).find((x) => x.id === cid);
    if (!c || !canDeleteComment(S, id, c)) return { error: 'Бұл пікірді өшіре алмайсыз' };
    S.comments = S.comments.filter((x) => x !== c);
    return {};
  }
  const teacherProjects = (S) => (S.projects || []).filter((x) => teacher(S, x.ownerId));

  // --- кіру мен тіркелу (демо) ---
  // Демо оқушының логині: өз логині, болмаса GitHub логині, болмаса id.
  const loginOf = (st) => st.login || st.github || st.id;
  const findByLogin = (S, login) => S.students.find((st) => loginOf(st).toLowerCase() === String(login || '').trim().toLowerCase()) || null;
  const findByGithub = (S, gh) => S.students.find((st) => st.github && st.github.toLowerCase() === String(gh || '').trim().toLowerCase()) || null;
  // Жаңа оқушыны тіркейді. Қате болса { error }, болмаса { id }.
  function registerStudent(S, { name, cls, login }) {
    name = String(name || '').trim(); cls = String(cls || '').trim().toUpperCase(); login = String(login || '').trim().toLowerCase();
    if (name.length < 2) return { error: 'Аты-жөніңізді жазыңыз' };
    const m = /^(7|8|9|10|11)([ABC])$/.exec(cls);
    if (!m) return { error: 'Сынып 7A–11C түрінде болсын' };
    if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(login)) return { error: 'Логин 3–30 таңба: латын әрпі, сан, нүкте, сызықша' };
    if (findByLogin(S, login)) return { error: 'Бұл логин бос емес' };
    const id = 'u' + (S.students.length + 1) + '-' + login;
    S.students.push({ id, login, name, cls, grade: Number(m[1]) });
    return { id };
  }

  // --- профиль, байланыстар, баптаулар (демо) ---
  const personOf = (S, role, id) => (role === 'teacher' ? teacher(S, id) : student(S, id));
  const LINKS = { github: /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/, classflow: /^[a-z0-9][a-z0-9._-]{2,29}$/ };
  function updateProfile(S, role, id, { name, bio, skills, color }) {
    const p = personOf(S, role, id);
    if (!p) return { error: 'Аккаунт табылмады' };
    name = String(name ?? p.name).trim(); bio = String(bio ?? '').trim();
    const list = [...new Set(String(skills ?? '').split(',').map((x) => x.trim()).filter(Boolean))];
    if (name.length < 2 || name.length > 80) return { error: 'Аты-жөні 2–80 таңба болсын' };
    if (bio.length > 300) return { error: 'Өзіңіз туралы мәтін 300 таңбадан аспасын' };
    if (list.length > 10 || list.some((x) => x.length > 30)) return { error: 'Дағдылар: 10-ға дейін, әрқайсысы 30 таңбаға дейін' };
    if (color && !/^#[0-9a-f]{6}$/i.test(color)) return { error: 'Түс дұрыс емес' };
    Object.assign(p, { name, bio, skills: list });
    if (color) p.color = color;
    return { ok: true };
  }
  // GitHub немесе ClassFlow логинін байланыстырады; бос логин байланысты үзеді.
  function setLink(S, role, id, kind, login) {
    const p = personOf(S, role, id), re = LINKS[kind];
    if (!p || !re) return { error: 'Белгісіз байланыс' };
    login = String(login || '').trim();
    if (!login) { delete p[kind]; if (kind === 'github') delete p.ghAccess; return { ok: true }; }
    if (kind === 'classflow') login = login.toLowerCase();
    if (!re.test(login)) return { error: kind === 'github' ? 'GitHub логині: әріп, сан және сызықша' : 'ClassFlow логині 3–30 таңба: латын әрпі, сан, нүкте, сызықша' };
    const taken = [...S.students, ...S.teachers].some((x) => x !== p && String(x[kind] || '').toLowerCase() === login.toLowerCase());
    if (taken) return { error: 'Бұл аккаунт басқа адамға байланған' };
    p[kind] = login;
    return { ok: true };
  }
  // GitHub рұқсаттары: оқу мен жазу бөлек (GitHub App, fine-grained рұқсаттар). Екі орын: qostbil ұйымы және оқушының өз реполары.
  const GH_LEVELS = ['none', 'read', 'write'];
  const GH_PERMS = { read: ['Contents: Read', 'Metadata: Read'], write: ['Contents: Read and write', 'Pull requests: Read and write', 'Metadata: Read'] };
  // Нақты GitHub App сұрайтын рұқсаттар тізімі (кіру бетінде көрсетіледі)
  function githubPermissions(access) {
    const a = access || {};
    // Өз реполарына GitHub App-тың «Only select repositories» түрі: оқушы реполарды өзі таңдайды
    return [['org', 'qostbil ұйымының реполары'], ['own', `Таңдалған реполарым: ${(a.ownRepos || []).join(', ')}`]]
      .filter(([k]) => a[k] === 'read' || a[k] === 'write').map(([k, where]) => ({ where, level: a[k], perms: GH_PERMS[a[k]], repos: k === 'own' ? a.ownRepos || [] : 'all' }));
  }
  function setGithubAccess(S, role, id, access) {
    const p = personOf(S, role, id);
    if (!p) return { error: 'Адам табылмады' };
    if (!p.github) return { error: 'Алдымен GitHub-ты байланыстырыңыз' };
    const org = access?.org, own = access?.own;
    if (!GH_LEVELS.includes(org) || !GH_LEVELS.includes(own)) return { error: 'Рұқсат түрі белгісіз' };
    if (org === 'none' && own === 'none') return { error: 'Кемінде бір рұқсат таңдаңыз' };
    const repoRe = /^[A-Za-z0-9._-]{1,100}$/;
    const ownRepos = own === 'none' ? [] : [...new Set(access.ownRepos || [])];
    if (own !== 'none' && !ownRepos.length) return { error: 'Рұқсат беретін реполарыңызды белгілеңіз' };
    if (ownRepos.some((r) => !repoRe.test(r) || (p.ghRepos && !p.ghRepos.includes(r)))) return { error: 'Бұл репо сіздікі емес' };
    p.ghAccess = { org, own, ownRepos };
    return { ok: true };
  }
  const DEFAULT_SETTINGS = { notify: { tasks: true, due: true, results: true, reviews: true, attendance: true }, privacy: 'club', lang: 'kk' };
  const settingKey = (role, id) => (role === 'teacher' ? 't:' : 's:') + id;
  function settingsOf(S, role, id) {
    const s = (S.settings || {})[settingKey(role, id)] || {};
    return { ...DEFAULT_SETTINGS, ...s, notify: { ...DEFAULT_SETTINGS.notify, ...(s.notify || {}) } };
  }
  function setSetting(S, role, id, name, value) {
    const cur = settingsOf(S, role, id);
    if (name.startsWith('notify.')) {
      const k = name.slice(7);
      if (!(k in DEFAULT_SETTINGS.notify)) return { error: 'Белгісіз хабарландыру' };
      cur.notify[k] = !!value;
    } else if (name === 'privacy') {
      if (!['teacher', 'club', 'all'].includes(value)) return { error: 'Белгісіз мән' };
      cur.privacy = value;
    } else if (name === 'lang') {
      if (value !== 'kk') return { error: 'Әзірге тек қазақ тілі' };
      cur.lang = value;
    } else return { error: 'Белгісіз баптау' };
    S.settings = S.settings || {};
    S.settings[settingKey(role, id)] = cur;
    return { ok: true };
  }
  function addAchievement(S, sid, { title, result, year, level, clubId }) {
    title = String(title || '').trim(); result = String(result || '').trim(); year = Number(year);
    if (title.length < 2 || title.length > 80) return { error: 'Жарыстың атауын жазыңыз' };
    if (!result || result.length > 40) return { error: 'Нәтижені жазыңыз, мысалы, 2-орын' };
    if (!Number.isInteger(year) || year < 2015 || year > new Date().getFullYear() + 1) return { error: 'Жылы дұрыс емес' };
    if (!['мектеп', 'қала', 'облыс', 'аймақ', 'республика', 'халықаралық'].includes(level)) return { error: 'Деңгейі дұрыс емес' };
    if (!clubIdsOf(S, sid).includes(clubId)) return { error: 'Сіз бұл үйірмеде жоқсыз' };
    S.achievements = S.achievements || [];
    const a = { id: 'a' + (S.achievements.length + 1) + '-' + sid, studentId: sid, clubId, title, result, year, level };
    S.achievements.push(a);
    return { id: a.id };
  }
  const achievementsOf = (S, sid) => (S.achievements || []).filter((a) => a.studentId === sid).sort((a, b) => b.year - a.year);

  const API = {
    today, isoLocal, daysFrom, club, team, student, teacher, teamsOf, clubIdsOf, responsibleTeams,
    competitionsFor, attendanceStats, teamAttendancePct, solvesOf, totalSolved, level, nextSession,
    tasksFor, subOf, taskState, missing, reviewQueue, respQueue, subFor, gradeGap, approvePR, canMerge, mergePR, respGrade,
    levelOf, linkGithub, submitLevelWork, aiLeft, aiCheck, gradeLevelWork, LEVEL_TASK, pendingAttendance, absentStreaks, alerts,
    submitAttendance, confirmAttendance, submitTask, checkTask, addSolve, toggleRegister,
    addTask, addCompetition, setResponsible, remind, remindersFor, loginOf, findByLogin, findByGithub, registerStudent, projectsFor, addProject,
    projectsMine, projectsTeam, gallery, teacherProjects, canComment, commentsOf, addComment, canDeleteComment, deleteComment, taskBoard, monitor, levelProgress, completeLevel, allLevelsDone, levelWorks, setMember,
    ROLES, teamless, setRole, saveClub, recruits, createTeam, renameTeam, deleteTeam,
    updateProfile, setLink, settingsOf, setSetting, achievementsOf, addAchievement, githubPermissions, setGithubAccess,
  };
  root.PBL = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
