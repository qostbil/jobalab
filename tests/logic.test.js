// node tests/logic.test.js — js/logic.js есептеулері.
const assert = require('assert');
const { seed } = require('../js/data.js');
const P = require('../js/logic.js');
let S = seed();

// 8-сынып оқушысына тек өз үйірмесі мен сыныбының жарыстары
const ids = P.competitionsFor(S, 's1').map((c) => c.id);
assert.deepStrictEqual(ids.sort(), ['c1', 'c2', 'c3']);
assert.ok(!P.competitionsFor(S, 's7').some((c) => c.id === 'c2'), '7-сыныпқа облыстық олимпиада шықпауы керек');
assert.ok(!P.competitionsFor(S, 's9').some((c) => c.clubId === 'o'), 'Робототехника оқушысына олимпиада жарысы шықпауы керек');

// Қатысу: жауапты оқушы жібергені мұғалім растағанша есептелмейді
const before = P.attendanceStats(S, 's5');
const rec = P.submitAttendance(S, 't8', { s1: 'p', s2: 'p', s3: 'p', s4: 'p', s5: 'p', s6: 'p' }, 's2');
assert.deepStrictEqual(P.attendanceStats(S, 's5'), before);
assert.strictEqual(P.pendingAttendance(S, ['o']).length, 1);
P.submitAttendance(S, 't8', { s1: 'p', s2: 'p', s3: 'p', s4: 'p', s5: 'p', s6: 'a' }, 's2'); // қайта жіберу ескісін алмастырады
assert.strictEqual(P.pendingAttendance(S, ['o']).length, 1);
P.confirmAttendance(S, P.pendingAttendance(S, ['o'])[0].id);
assert.strictEqual(P.pendingAttendance(S, ['o']).length, 0);
assert.strictEqual(P.attendanceStats(S, 's5').came, before.came + 1);
assert.ok(rec);

// Тапсырма: командалық жұмысты бір мүше жіберсе, бәріне есептеледі
const a1 = S.tasks.find((t) => t.id === 'a1');
assert.strictEqual(P.taskState(S, a1, 's1'), 'submitted');
assert.deepStrictEqual(P.missing(S, a1), []);
const a2 = S.tasks.find((t) => t.id === 'a2');
assert.deepStrictEqual(P.missing(S, a2), ['s4', 's5']);
P.checkTask(S, 'a2', 's1', 99, 'жақсы');
assert.strictEqual(a2.subs.s1.score, 5, 'ұпай ең көп ұпайдан аспауы керек');

// Деңгей
assert.strictEqual(P.level(S, 's5').name, 'Бастаушы');
assert.strictEqual(P.level(S, 's1').name, 'Облыс');

// Жауапты оқушыны тек команда мүшесінен қоюға болады
P.setResponsible(S, 't8', 's9');
assert.strictEqual(P.team(S, 't8').responsibleId, 's2');

// GitHub issue тек тағайындалған оқушыға көрінеді
S = seed();
assert.ok(P.tasksFor(S, 's3').some((t) => t.id === 'a1'));
assert.ok(!P.tasksFor(S, 's3').some((t) => t.id === 'a3'));
assert.strictEqual(P.submitTask(S, 'a1', 's3', 'x'), false, 'GitHub тапсырмасы сайт арқылы жіберілмейді');

// Тексеру кезегі: ең ескісі жоғарыда; жауапты оқушы өз жұмысын көрмейді
const q = P.reviewQueue(S, ['o', 'r', 'v']);
assert.deepStrictEqual(q.map((x) => x.sub.at), q.map((x) => x.sub.at).slice().sort());
assert.ok(P.respQueue(S, 's12').every((x) => x.sid !== 's12'));
assert.ok(!P.respQueue(S, 's12').some((x) => x.task.id === 'a1'), 'Ақбота өз PR-ын тексермейді');
assert.ok(P.respQueue(S, 's2').some((x) => x.sid === 's1'));

// Merge ережесі: автор өзі мақұлдамайды, өзі біріктірмейді; кемінде бір мақұлдау керек
assert.strictEqual(P.approvePR(S, 'a1', 's12', 's12'), false);
assert.strictEqual(P.mergePR(S, 'a1', 's12', 's13', false), false, 'мақұлдаусыз Merge жоқ');
assert.strictEqual(P.approvePR(S, 'a1', 's12', 's1'), true);
assert.strictEqual(P.mergePR(S, 'a1', 's12', 's12', false), false, 'автор өзі біріктірмейді');
assert.strictEqual(P.mergePR(S, 'a1', 's12', 's13', false), true);
assert.strictEqual(S.tasks.find((t) => t.id === 'a1').subs.s12.merged, true);

// Екі баға және айырма белгісі
P.respGrade(S, 'a4', 's4', 9, 'жақсы');
P.checkTask(S, 'a4', 's4', 4, '');
assert.ok(P.gradeGap(10, S.tasks.find((t) => t.id === 'a4').subs.s4));

// GitHub логині мен 1-деңгей, ЖИ тексеруінің күнделікті шегі
assert.strictEqual(P.linkGithub(S, 's3', 'bad name!'), false);
assert.strictEqual(P.linkGithub(S, 's3', 'dana-s'), true);
assert.strictEqual(P.submitLevelWork(S, 's3', 'javascript:alert(1)', 'p'), false);
assert.strictEqual(P.submitLevelWork(S, 's3', 'https://dana-s.github.io/lyceum', 'Лицейге үш бөлімді сайт жаса'), true);
const { VC_LEVELS } = require('../js/data.js');
for (let i = 0; i < 3; i++) assert.ok(P.aiCheck(S, 's3', VC_LEVELS[0].criteria));
assert.strictEqual(P.aiCheck(S, 's3', VC_LEVELS[0].criteria), null);
assert.strictEqual(S.levelWork.s3.ai.scores.length, 4);
P.checkTask(S, 'L1', 's3', 18, 'жарайсың');
assert.strictEqual(P.levelOf(S, 's3'), 2);

// Тіркелу мен демо кіру
{
  const T = seed();
  assert.strictEqual(P.findByLogin(T, 'Aruzhan-T').id, 's1', 'GitHub логині демо логин ретінде');
  assert.strictEqual(P.findByLogin(T, 's2').id, 's2');
  assert.strictEqual(P.findByGithub(T, 'akbota-n').id, 's12');
  assert.strictEqual(P.findByGithub(T, 'жоқ'), null);
  assert.ok(P.registerStudent(T, { name: 'А', cls: '8A', login: 'abc' }).error);
  assert.ok(P.registerStudent(T, { name: 'Жаңа Оқушы', cls: '12A', login: 'abc' }).error);
  assert.ok(P.registerStudent(T, { name: 'Жаңа Оқушы', cls: '8A', login: 'Ә!' }).error);
  assert.ok(P.registerStudent(T, { name: 'Жаңа Оқушы', cls: '8A', login: 'aruzhan-t' }).error, 'бос емес логин');
  const r = P.registerStudent(T, { name: 'Жаңа Оқушы', cls: '10b', login: 'Jana.Oqushy' });
  assert.ok(r.id && !r.error);
  const st = P.student(T, r.id);
  assert.deepStrictEqual([st.cls, st.grade, st.login], ['10B', 10, 'jana.oqushy']);
  assert.strictEqual(P.findByLogin(T, 'jana.oqushy').id, r.id);
  assert.deepStrictEqual(P.teamsOf(T, r.id), []);
}

// Жобаларым: жеке және командалық жобалар
{
  const T = seed();
  assert.deepStrictEqual(P.projectsFor(T, 's1').map((x) => x.title), ['Лицей сайты']);
  assert.ok(P.addProject(T, 's1', { title: '', url: 'https://a.b' }).error);
  assert.ok(P.addProject(T, 's1', { title: 'X', url: 'http://a.b' }).error, 'тек https');
  assert.ok(P.addProject(T, 's1', { title: 'X', url: 'https://a.b', teamId: 'fll' }).error, 'бөтен команда');
  assert.ok(P.addProject(T, 's12', { title: 'Мәзір', url: 'https://k24.github.io/menu', teamId: 'k24' }).id);
  assert.ok(P.projectsFor(T, 's1').some((x) => x.title === 'Мәзір'), 'командалас жобасы да көрінеді');
  assert.ok(!P.projectsFor(T, 's9').some((x) => x.title === 'Мәзір'));
  // Жоба жасау баптаулары мен үш қойынды
  assert.ok(P.addProject(T, 's1', { title: 'Бот', clubId: 'r' }).error, 'бөтен үйірме');
  assert.ok(P.addProject(T, 's1', { title: 'Бот', visibility: 'team' }).error, 'жеке жобада «команда» түрі жоқ');
  assert.ok(P.addProject(T, 's1', { title: 'Бот', repo: 'gitlab' }).error);
  assert.ok(P.addProject(T, 's1', { title: 'Бот', desc: 'x'.repeat(201) }).error);
  const pb = P.addProject(T, 's1', { title: 'Бот', desc: 'Telegram бот', clubId: 'o', visibility: 'public', repo: 'own' });
  assert.ok(pb.id, 'сілтемесіз де қосылады');
  assert.ok(P.projectsMine(T, 's1').some((x) => x.title === 'Бот') && P.gallery(T).some((x) => x.title === 'Бот'));
  const pt = P.addProject(T, 's1', { title: 'Ойын', teamId: 'k24', memberIds: ['s12', 's9'] });
  const ptp = T.projects.find((x) => x.id === pt.id);
  assert.deepStrictEqual([ptp.clubId, ptp.visibility, ptp.memberIds], ['v', 'team', ['s1', 's12']], 'команданың үйірмесі, бөтен мүше алынбайды');
  assert.ok(P.projectsTeam(T, 's1').some((x) => x.title === 'Ойын') && !P.projectsMine(T, 's1').some((x) => x.title === 'Ойын'));
  assert.ok(!P.gallery(T).some((x) => x.title === 'Ойын'), 'команда жобасы галереяда жоқ');
  // Мұғалім жобасы: өз үйірмесінде, командасыз, әрқашан бәріне ашық
  assert.ok(P.addProject(T, 'nurlan', { title: 'Сабақ', clubId: 'r' }).error, 'мұғалім бөтен үйірмеге қоспайды');
  assert.ok(P.addProject(T, 'nurlan', { title: 'Сабақ', teamId: 't8' }).error, 'мұғалім командада мүше емес');
  assert.ok(P.addProject(T, 'nurlan', { title: 'Сабақ', visibility: 'lyceum' }).id);
  assert.ok(P.gallery(T).some((x) => x.title === 'Сабақ' && x.ownerId === 'nurlan') && P.teacherProjects(T).length === 1);
  // Пікір: тек ашық жобаға, командасы бар оқушы не мұғалім; өшіретін авторы не мұғалім
  const lone = P.registerStudent(T, { name: 'Жаңа Оқушы', cls: '8A', login: 'jana.o' }).id, cm = P.addComment(T, 's1', 'p2', ' Керемет ');
  assert.ok(cm.body === 'Керемет' && P.commentsOf(T, 'p2').length === 1 && P.commentsOf(T, 'p1').length === 0);
  assert.ok(P.addComment(T, 's1', pt.id, 'x').error && P.addComment(T, lone, 'p2', 'x').error && P.addComment(T, 's1', 'p2', ' ').error && P.addComment(T, 's1', 'p2', 'x'.repeat(501)).error);
  assert.ok(P.deleteComment(T, 's13', cm.id).error, 'бөтен оқушы өшірмейді');
  assert.ok(!P.deleteComment(T, 'nurlan', cm.id).error && !P.commentsOf(T, 'p2').length);
}

// Профиль, байланыстар, баптаулар, портфолио
{
  const T = seed();
  assert.ok(P.updateProfile(T, 'student', 's1', { name: 'А', bio: '', skills: '' }).error, 'тым қысқа ат');
  assert.ok(P.updateProfile(T, 'student', 's1', { name: 'Аружан Т.', bio: 'x'.repeat(301) }).error, 'ұзын bio');
  assert.ok(P.updateProfile(T, 'student', 's1', { name: 'Аружан Т.', color: 'red' }).error, 'түс hex болсын');
  assert.ok(P.updateProfile(T, 'student', 's1', { name: 'Аружан Т.', bio: 'Сайт жасаймын', skills: 'Python, HTML, Python', color: '#12a150' }).ok);
  assert.deepStrictEqual(P.student(T, 's1').skills, ['Python', 'HTML'], 'қайталанған дағды бір рет');
  assert.ok(P.updateProfile(T, 'teacher', 'bagdaulet', { name: 'Бағдаулет ағай', bio: 'Информатика' }).ok);
  // GitHub мен ClassFlow
  assert.ok(P.setLink(T, 'student', 's1', 'github', 'bad login!').error);
  assert.ok(P.setLink(T, 'student', 's2', 'github', 'Aruzhan-T').error, 'басқаның GitHub-ы');
  assert.ok(P.setLink(T, 'student', 's1', 'classflow', 'Aruzhan.T').ok);
  assert.strictEqual(P.student(T, 's1').classflow, 'aruzhan.t');
  assert.ok(P.setLink(T, 'student', 's1', 'classflow', '').ok);
  assert.strictEqual(P.student(T, 's1').classflow, undefined, 'ажырату');
  assert.ok(P.setLink(T, 'student', 's1', 'x', 'a').error);
  // Баптаулар
  assert.strictEqual(P.settingsOf(T, 'student', 's1').privacy, 'club', 'әдепкі');
  assert.ok(P.setSetting(T, 'student', 's1', 'privacy', 'all').ok);
  assert.ok(P.setSetting(T, 'student', 's1', 'privacy', 'world').error);
  assert.ok(P.setSetting(T, 'student', 's1', 'notify.due', false).ok);
  assert.strictEqual(P.settingsOf(T, 'student', 's1').notify.due, false);
  assert.strictEqual(P.settingsOf(T, 'student', 's1').notify.tasks, true, 'басқасы өзгермейді');
  assert.ok(P.setSetting(T, 'teacher', 'bagdaulet', 'home', 'r').error, 'ашылатын бет баптауы алынды');
  // GitHub рұқсаттары: оқу мен жазу бөлек
  assert.ok(P.setGithubAccess(T, 'student', 's5', { org: 'write', own: 'read' }).error, 'GitHub байланыспаған');
  assert.ok(P.setGithubAccess(T, 'student', 's1', { org: 'none', own: 'none' }).error, 'кемінде бір рұқсат');
  assert.ok(P.setGithubAccess(T, 'student', 's1', { org: 'admin', own: 'read' }).error, 'белгісіз деңгей');
  assert.ok(P.setGithubAccess(T, 'student', 's1', { org: 'read', own: 'read', ownRepos: [] }).error, 'реполарын өзі белгілейді');
  assert.ok(P.setGithubAccess(T, 'student', 's1', { org: 'read', own: 'read', ownRepos: ['bogus'] }).error, 'тек өз реполары');
  assert.ok(P.setGithubAccess(T, 'student', 's1', { org: 'read', own: 'write', ownRepos: ['notes'] }).ok);
  assert.deepStrictEqual(P.githubPermissions(P.student(T, 's1').ghAccess).find((x) => x.level === 'write').repos, ['notes'], 'тек таңдалған репо');
  assert.ok(P.setGithubAccess(T, 'student', 's1', { org: 'read', own: 'none' }).ok);
  assert.deepStrictEqual(P.githubPermissions(P.student(T, 's1').ghAccess).map((x) => [x.level, x.perms[0]]), [['read', 'Contents: Read']], 'тек оқу: жазу рұқсаты жоқ');
  assert.ok(P.githubPermissions({ org: 'write', own: 'write' }).every((x) => x.perms.includes('Contents: Read and write')));
  P.setLink(T, 'student', 's1', 'github', '');
  assert.strictEqual(P.student(T, 's1').ghAccess, undefined, 'ажыратқанда рұқсат та жойылады');
  P.setLink(T, 'student', 's1', 'github', 'aruzhan-t');
  assert.ok(P.setSetting(T, 'student', 's1', 'lang', 'ru').error, 'әзірге тек қазақша');
  // Жетістіктер
  assert.ok(P.achievementsOf(T, 's1').length >= 2);
  assert.ok(P.addAchievement(T, 's1', { title: 'OPE-3', result: '5-орын', year: 2026, level: 'республика', clubId: 'r' }).error, 'бөтен үйірме');
  assert.ok(P.addAchievement(T, 's1', { title: 'OPE-3', result: '5-орын', year: 1999, level: 'республика', clubId: 'o' }).error, 'жыл');
  assert.ok(P.addAchievement(T, 's1', { title: 'OPE-3', result: '5-орын', year: 2026, level: 'республика', clubId: 'o' }).id);
  assert.ok(P.achievementsOf(T, 's1').some((a) => a.result === '5-орын'));
  // Kanban бағандары мен бақылау тақтасы
  { const S2 = seed(); const b = P.taskBoard(S2, 's1');
    assert.strictEqual(b.cols.todo.length + b.cols.review.length + b.cols.done.length, b.list.length, 'әр тапсырма бір бағанда');
    assert.ok(P.taskBoard(S2, 's1', 'team').list.every((t) => t.kind === 'team') && P.taskBoard(S2, 's1', 'mine').list.every((t) => t.kind !== 'team'));
    const m = P.monitor(S2, ['o']); assert.ok(m.some((r) => r.sid === 's5' && r.behind), 's5 артта қалып жатыр (қатысу 0%)');
    assert.ok(m.every((r, i) => i === 0 || m[i - 1].behind >= r.behind), 'артта қалғандар жоғарыда');
    assert.ok(P.monitor(S2, ['o'], 't7').every((r) => ['s7', 's8'].includes(r.sid)), 'команда сүзгісі'); }
  // Команда құрамы: қосу, шығару, жауаптыны шығаруға болмайды
  { const S4 = seed(), t = S4.teams[0], other = S4.students.find((x) => !t.memberIds.includes(x.id)).id;
    assert.ok(P.setMember(S4, t.id, other, true).changed && t.memberIds.includes(other));
    assert.ok(!P.setMember(S4, t.id, other, true).changed, 'қайталап қосу өзгертпейді');
    assert.ok(P.setMember(S4, t.id, other, false).changed && !t.memberIds.includes(other));
    assert.ok(P.setMember(S4, t.id, t.responsibleId, false).error && t.memberIds.includes(t.responsibleId), 'жауапты оқушы қалады');
    assert.ok(P.setMember(S4, 'жоқ', other, true).error); }
  // Ұйым мен команда басқару: мұғалім бәрін, жауапты оқушы тек өз командаластарымен команда құрады
  { const S5 = seed(), T = { role: 'teacher', id: 'nurlan' }, R = { role: 'resp', id: 's2' };
    const c = P.saveClub(S5, 'nurlan', '', { name: 'Дизайн клубы', short: 'Дизайн', color: '#112233', room: '' });
    assert.ok(P.club(S5, c.id) && P.teacher(S5, 'nurlan').clubIds.includes(c.id));
    assert.ok(P.saveClub(S5, 'nurlan', 'r', { name: 'Бөтен', short: 'Бөтен', color: '#112233' }).error, 'бөтен ұйым');
    assert.ok(P.saveClub(S5, 'nurlan', '', { name: 'XX', short: 'XX', color: 'red;x' }).error, 'түс');
    const t = P.createTeam(S5, T, c.id, ' Альфа '); assert.strictEqual(t.name, 'Альфа'); assert.deepStrictEqual(t.memberIds, []);
    assert.ok(P.createTeam(S5, T, 'r', 'Бета').error && P.createTeam(S5, T, 'o', ' ').error);
    assert.ok(P.renameTeam(S5, t.id, 'Гамма').ok && P.team(S5, t.id).name === 'Гамма' && P.renameTeam(S5, t.id, '').error);
    const mine = P.createTeam(S5, R, 'o', 'Менікі', ['s1']); assert.deepStrictEqual([mine.memberIds, mine.responsibleId], [['s2', 's1'], 's2']);
    assert.ok(P.createTeam(S5, R, 'o', 'Жоқ', ['s7']).error, 'басқа команданың оқушысы'); assert.ok(P.createTeam(S5, R, 'v', 'Жоқ').error, 'жауапты емес ұйым');
    assert.ok(P.createTeam(S5, { role: 'student', id: 's1' }, 'o', 'Жоқ').error, 'жай оқушы');
    P.setRole(S5, mine.id, 's1', 'test'); assert.strictEqual(mine.roles.s1, 'test'); P.setRole(S5, mine.id, 's1', ''); assert.ok(!mine.roles.s1);
    P.setResponsible(S5, mine.id, ''); assert.ok(!mine.responsibleId);
    assert.ok(P.deleteTeam(S5, 't8').error && P.team(S5, 't8'), 'тапсырмасы бар команда қалады'); assert.ok(P.deleteTeam(S5, mine.id).ok && !P.team(S5, mine.id));
    P.team(S5, 'fll').memberIds = ['s9', 's10']; assert.deepStrictEqual(P.teamless(S5).map((x) => x.id), ['s11']); }
  // Деңгейден өту үшін сол деңгейдің практикалық тапсырмасы жеткілікті, ретімен
  { const S3 = seed();
    assert.strictEqual(P.levelProgress(S3, 's1')[0].state, 'done'); assert.strictEqual(P.levelProgress(S3, 's1')[1].state, 'current');
    assert.ok(P.completeLevel(S3, 's1', 3, 'https://a.b').error, 'деңгейді аттап өтуге болмайды');
    assert.ok(P.completeLevel(S3, 's1', 2, 'http://a.b').error, 'тек https сілтеме');
    const up = P.completeLevel(S3, 's1', 2, 'https://github.com/aruzhan-t/lyceum'); assert.strictEqual(up.levelUp, 2); assert.strictEqual(S3.vcLevel.s1, 3);
    assert.ok(P.completeLevel(S3, 's1', 2, 'https://a.b').error, 'бір деңгей бір рет');
    assert.strictEqual(P.levelProgress(S3, 's1')[2].state, 'current');
    const vt = S3.teams.find((t) => t.clubId === 'v' && t.memberIds.includes('s1'));
    S3.tasks.push({ id: 'vx', clubId: 'v', teamId: vt.id, title: 'Команда жобасы', due: S3.tasks[0].due, kind: 'team', max: 10, subs: {} });
    assert.ok(!P.allLevelsDone(S3, 's1') && P.taskBoard(S3, 's1').locked.some((t) => t.id === 'vx'), 'команда тапсырмалары жабық');
    for (let n = 3; n <= 9; n++) assert.ok(P.completeLevel(S3, 's1', n, 'https://x.y/' + n).ok);
    assert.strictEqual(S3.vcLevel.s1, 9, 'деңгей 9-дан аспайды');
    assert.ok(P.allLevelsDone(S3, 's1') && !P.taskBoard(S3, 's1').locked.length, 'барлық деңгей бітті, команда тапсырмалары ашылды');
    assert.ok(P.levelProgress(S3, 's12').slice(0, 2).every((l) => l.state === 'done' && l.work), 'өткен деңгейлердің жұмысы сақталған');
    const lw = P.levelWorks(S3, ['s1', 's12']);
    assert.strictEqual(lw.length, 9 + 2, 'барлық жіберілген жұмыс'); assert.ok(lw.every((w, i) => i === 0 || lw[i - 1].at >= w.at), 'жаңасы жоғарыда'); }
}
