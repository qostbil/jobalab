// node tests/db.test.js — база режимі: Supabase жолдарынан құралған күй демодағыдай беттерді береді.
const assert = require('assert');
const { DBM, boot, bootDb, views, rows } = require('./helpers.js');

assert.deepStrictEqual(DBM.roleOf(rows, 's2'), { id: 's2', role: 'resp' });
assert.deepStrictEqual(DBM.roleOf(rows, 's1'), { id: 's1', role: 'student' });
assert.strictEqual(DBM.roleOf(rows, 'nurlan').role, 'teacher');
assert.strictEqual(DBM.roleOf(rows, 'жоқ'), null);
const empty = Object.fromEntries(Object.keys(rows).map((k) => [k, []]));

(async () => {
  // Профиль, портфолио, баптаулар мен жобалар (галерея) әзірге тек демода (базада кестесі жоқ), сондықтан салыстырмаймыз.
  for (const [u, h] of views.filter(([, x]) => !x.endsWith('-profile') && !x.includes('-projects'))) {
    // Базада рөлді сайт өзі анықтайды (жауапты оқушы = бір командаға жауапты), демоны да сол рөлмен ашамыз.
    const demo = boot(u && DBM.roleOf(rows, u.id), h).html, db = await bootDb(u, h);
    // «Оқушы қосу» тек базада болады, қалғаны бірдей болуы керек.
    assert.strictEqual(db.html.replace(/<div class="c s12"><button class="btn" data-act="addstudent"[\s\S]*?<\/div>/, '').replace(/\s+/g, ' '), u ? demo.replace(/\s+/g, ' ') : db.html.replace(/\s+/g, ' '), `${h} (${u?.id}): база режимінде бет өзгеше`);
  }
  const first = await bootDb(null, '');
  assert.ok(first.loading.includes('Жүктелуде') && first.html.includes('name="password"') && !first.html.includes('data-act="reset"'), 'базада логин мен құпиясөз формасы');
  const none = await bootDb({ id: 'бөтен' }, '#s');
  assert.ok(none.html.includes('Аккаунт әлі қосылмаған'));
  // Бос жаңа база: мұғалім беті құламайды
  const fresh = { ...empty, pbl_people: [{ id: 'T', role: 'teacher', name: 'Мұғалім' }], pbl_clubs: rows.pbl_clubs, pbl_club_teachers: [{ club_id: 'o', teacher_id: 'T' }] };
  for (const h of ['#m', '#club-o', '#club-o-students', '#club-o-tasks', '#club-o-comps', '#club-o-resp']) {
    const r = await bootDb({ id: 'T' }, h, fresh);
    assert.ok(!/undefined|NaN|\[object/.test(r.html), h + ': бос базада undefined');
  }
  assert.ok((await bootDb({ id: 'T' }, '#club-o-students', fresh)).html.includes('Оқушы қосу'));
  console.log('Барлық тексеріс өтті:', views.length, 'бет, демо және база режимі');
})().catch((e) => { console.error(e); process.exit(1); });
