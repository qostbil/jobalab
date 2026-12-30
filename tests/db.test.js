// node tests/db.test.js — база режимі: Supabase жолдарынан құралған күй демодағыдай беттерді береді.
const assert = require('assert');
const { DBM, boot, bootDb, views, rows } = require('./helpers.js');

assert.deepStrictEqual(DBM.roleOf(rows, 's2'), { id: 's2', role: 'resp' });
assert.deepStrictEqual(DBM.roleOf(rows, 's1'), { id: 's1', role: 'student' });
assert.strictEqual(DBM.roleOf(rows, 'nurlan').role, 'teacher');
assert.strictEqual(DBM.roleOf(rows, 'жоқ'), null);
// Профиль бағандары күйге оралады (004_profile.sql)
{
  const r2 = { ...rows, pbl_people: rows.pbl_people.map((p) => (p.id === 's1' ? { ...p, settings: { privacy: 'teacher' }, classflow: 'aruzhan.t' } : p)) };
  const S2 = DBM.toState(r2), s1 = S2.students.find((x) => x.id === 's1');
  assert.deepStrictEqual(S2.settings['s:s1'], { privacy: 'teacher' });
  assert.ok(s1.classflow === 'aruzhan.t' && s1.ghAccess.org === 'write' && s1.ghRepos.length === 4, 'профиль мен GitHub рұқсаттары базадан келеді');
  assert.ok(S2.achievements.some((a) => a.studentId === 's1' && a.level === 'облыс'));
  assert.ok(S2.vcWork.s12[2].url.startsWith('https://') && S2.vcWork.s1[1], 'деңгей жұмыстары базадан келеді');
}
// Кіру қателері түсінікті мәтінмен
{
  const t = DBM.errorText;
  assert.strictEqual(t({ message: 'Invalid login credentials', status: 400 }), 'Логин не құпиясөз қате');
  assert.ok(t(Object.assign(new TypeError('Failed to fetch'))).startsWith('Интернет жоқ'));
  assert.ok(t({ message: 'Request rate limit reached', status: 429 }).startsWith('Тым көп'));
  assert.ok(t({ message: 'upstream error', status: 503 }).startsWith('База жауап бермей'));
  assert.ok(t({ message: 'Email not confirmed', status: 400 }).startsWith('Аккаунт әлі расталмаған'));
  assert.ok(t(null).startsWith('База жауап бермей'), 'бос қате құламайды');
  assert.ok(t({ message: 'JWT expired', status: 401 }).startsWith('Сессия бітті') && DBM.expired({ status: 401 }) && !DBM.expired({ status: 400 }));
}
// Кестені 1000 жолдан бөліп оқу
(async () => {
  const big = Array.from({ length: 2345 }, (_, i) => i), asked = [];
  const got = await DBM.readAll(async (a, b) => (asked.push([a, b]), { data: big.slice(a, b + 1) }));
  assert.strictEqual(got.length, 2345); assert.deepStrictEqual(asked, [[0, 999], [1000, 1999], [2000, 2999]], 'үш бет');
  const exact = await DBM.readAll(async (a, b) => ({ data: big.slice(0, 1000).slice(a, b + 1) }));
  assert.strictEqual(exact.length, 1000, 'дәл 1000 жол: екінші бет бос');
  await assert.rejects(DBM.readAll(async () => ({ error: { message: 'x' } })), 'қате жоғалмайды');
})();
const DEMO_NOTE = 'Демо: нақты нұсқада байланыс GitHub пен ClassFlow-дың өз беті арқылы болады.';
const empty = Object.fromEntries(Object.keys(rows).map((k) => [k, []]));

(async () => {
  for (const [u, h] of views) {
    // Базада рөлді сайт өзі анықтайды (жауапты оқушы = бір командаға жауапты), демоны да сол рөлмен ашамыз.
    const demo = boot(u && DBM.roleOf(rows, u.id), h).html, db = await bootDb(u, h);
    // «Оқушы қосу» мен GitHub ұйымының блогы тек базада, GitHub рұқсаттарының терезесі тек демода болады, қалғаны бірдей болуы керек.
    assert.strictEqual(db.html.replace(/<div class="c s12"><button class="btn" data-act="addstudent"[\s\S]*?<\/div>/, '').replace(/<h4 class="s12 sec-h"><svg[^>]*>(?:(?!<\/svg>).)*<\/svg>GitHub · qostbil<\/h4><div class="c s12 row-c">[\s\S]*?<\/button><\/div>/, '').replace('GitHub-ты байланыстырғанда GitHub-тың өз беті ашылып, рұқсат сұрайды.', DEMO_NOTE).replace(/\s+/g, ' '), u ? demo.replace(/<br>qostbil: [^<]*/, '').replace(/<button class="btn g sm" data-act="ghaccess">[^<]*<\/button>/, '').replace(/\s+/g, ' ') : db.html.replace(/\s+/g, ' '), `${h} (${u?.id}): база режимінде бет өзгеше`);
  }
  // Сессия біткенде кіру бетіне қайтады: басқа қойындыда шыққанда да, сақтау кезінде токен ескіргенде де
  { const b = await bootDb({ id: 's1' }, '#s'); assert.ok(!b.app.innerHTML.includes('name="password"'));
    b.ctx.signedOut(); assert.ok(b.app.innerHTML.includes('name="password"') && b.ctx.location.hash === '#login' && b.ctx.toasts.some((x) => x.includes('Сессия бітті')), 'шыққанда кіру беті');
  }
  const first = await bootDb(null, '');
  assert.ok(first.loading.includes('Жүктелуде') && first.html.includes('name="password"') && !first.html.includes('data-act="reset"'), 'базада логин мен құпиясөз формасы');
  const op = await bootDb(null, '#open'); await new Promise((r) => setTimeout(r, 0));
  assert.ok(op.app.innerHTML.includes('&lt;i&gt;Ашық') && !/undefined|NaN/.test(op.app.innerHTML), 'аккаунтсыз ашық бет');
  assert.ok(first.html.includes('data-act="ghsignin"'), 'базада GitHub арқылы кіру батырмасы');
  // GitHub-тан тікелей: мұғалім ұйымның реполары мен issue-ларын көреді, жобаға байланған репо карточкада
  { const g = { repo: 'qostbil/live', lang: '', commits: 7, prs: 1, issues: 1, last: null, people: [], tasks: [{ n: 5, title: '<b>Мәзір</b>', who: [{ id: 's1', name: 'x' }] }] };
    const gh = async (token, orgs, repos) => { assert.ok(token === 'tok' && orgs.join() === 'qostbil' && repos.length === 1 && repos[0] === 'Qostbil/live'); return { orgs: { qostbil: [g] }, all: { 'qostbil/live': g } }; };
    const data = { ...rows, pbl_projects: rows.pbl_projects.map((x, i) => (i ? x : { ...x, gh: null, gh_repo: 'Qostbil/live' })) };
    const pr = await bootDb({ id: 'bagdaulet' }, '#m-projects', data, gh); assert.strictEqual(pr.html.split('<b>qostbil/live</b>').length, 3, 'жобада да, ұйым тізімінде де');
    const ts = await bootDb({ id: 'bagdaulet' }, '#m-tasks', data, gh); assert.ok(ts.html.includes('&lt;b&gt;Мәзір') && ts.html.includes('issue #5') && !/undefined|NaN/.test(ts.html), 'issue тізімі');
    const club = await bootDb({ id: 'bagdaulet' }, '#club-v', data, gh), other = await bootDb({ id: 'bagdaulet' }, '#club-o', data, gh);
    assert.ok(club.html.includes('<b>qostbil/live</b>') && !other.html.includes('qostbil/live'), 'ұйым тек байланған үйірменің бетінде');
    assert.ok((await bootDb({ id: 'bagdaulet' }, '#club-v-tasks', data, gh)).html.includes('issue #5'));
    assert.ok((await bootDb({ id: 'bagdaulet' }, '#club-v', data, async () => ({ orgs: { qostbil: null }, all: {} }))).html.includes('мұндай ұйым табылмады'));
    const bad = await bootDb({ id: 'bagdaulet' }, '#m-projects', data, async () => { throw new Error('x'); }); assert.ok(bad.html.includes('GitHub жауап бермей тұр'));
    assert.ok((await bootDb({ id: 'bagdaulet' }, '#m-projects')).html.includes('data-act="ghlink"'), 'байланбаған мұғалімге батырма');
  }
  assert.ok(DBM.errorText({ code: 'identity_already_exists' }).includes('басқа JobaLab аккаунтына'));
  // GitHub-пен алғаш кірген адам тіркелу формасын көреді; командасыз жаңа оқушының беттері құламайды
  const reg = (await bootDb({ id: 'жаңа' }, '#s', rows, async () => ({ orgs: {}, all: {} }))).html;
  assert.ok(reg.includes('id="register"') && reg.includes('name="cls"') && reg.includes('data-act="ghrelease"'), 'тіркелу формасы');
  const solo = { ...empty, pbl_clubs: rows.pbl_clubs, pbl_people: [{ id: 'N', role: 'student', name: 'Жаңа Оқушы', cls: '8A', grade: 8, vc_level: 1, solved_before: 0 }] };
  for (const h of ['#s', '#s-tasks', '#s-projects', '#s-comps', '#s-team', '#s-profile']) { const r = await bootDb({ id: 'N' }, h, solo); assert.ok(!/undefined|NaN|\[object|Бірдеңе дұрыс болмады/.test(r.html), h + ': командасыз оқушы'); }
  const none = await bootDb({ id: 'бөтен' }, '#s');
  assert.ok(none.html.includes('Аккаунт әлі қосылмаған'));
  // Бос жаңа база: мұғалім беті құламайды
  const fresh = { ...empty, pbl_people: [{ id: 'T', role: 'teacher', name: 'Мұғалім' }], pbl_clubs: rows.pbl_clubs, pbl_club_teachers: [{ club_id: 'o', teacher_id: 'T' }] };
  // Адам жазған ұйым атауы HTML болып кетпейді; бос әрі жауаптысыз командамен де беттер ашылады
  fresh.pbl_clubs = fresh.pbl_clubs.map((c) => ({ ...c, name: '<i>x', short: '<i>x', room: '<i>x' }));
  fresh.pbl_teams = [{ id: 'e1', club_id: 'o', name: 'Бос', responsible_id: null }];
  fresh.pbl_tasks = [{ ...rows.pbl_tasks[0], club_id: 'o', team_id: 'e1' }];
  for (const h of ['#m-team', '#m-tasks', '#m-comps', '#m-projects', '#m-profile', '#m', '#club-o', '#club-o-students', '#club-o-tasks', '#club-o-comps', '#club-o-resp']) {
    const r = await bootDb({ id: 'T' }, h, fresh);
    assert.ok(!/undefined|NaN|\[object/.test(r.html), h + ': бос базада undefined'); assert.ok(!r.html.includes('<i>x'), h + ': атау экрандалмаған');
  }
  const studs = (await bootDb({ id: 'T' }, '#club-o-students', fresh)).html;
  assert.ok(studs.includes('Оқушы қосу') && studs.includes('data-act="resetpw"'), 'базада оқушы қосу мен жаңа құпиясөз батырмалары');
  console.log('Барлық тексеріс өтті:', views.length, 'бет, демо және база режимі');
})().catch((e) => { console.error(e); process.exit(1); });
