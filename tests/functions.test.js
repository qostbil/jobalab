// node tests/functions.test.js — сервер функциялары: pbl-reset-password (жалған Supabase клиентімен).
const assert = require('assert');

// Жадтағы кестелер мен supabase-js сұраныстарының ең аз ұқсасы
function fakeAdmin(tables, users) {
  const updated = [];
  const from = (t) => {
    let rows = tables[t] || [];
    const q = {
      select: () => q,
      eq: (k, v) => ((rows = rows.filter((r) => r[k] === v)), q),
      in: (k, vs) => ((rows = rows.filter((r) => vs.includes(r[k]))), q),
      limit: (n) => ((rows = rows.slice(0, n)), q),
      maybeSingle: async () => ({ data: rows[0] || null }),
      then: (ok) => ok({ data: rows }),
    };
    return q;
  };
  return { updated, from, auth: { getUser: async (tok) => ({ data: { user: users[tok] || null } }),
    admin: { updateUserById: async (id, attrs) => (updated.push([id, attrs.password]), { error: null }) } } };
}

const T1 = '00000000-0000-0000-0000-0000000000a1', T2 = '00000000-0000-0000-0000-0000000000a2';
const A = '00000000-0000-0000-0000-0000000000b1', C = '00000000-0000-0000-0000-0000000000b3';
const tables = {
  pbl_people: [{ id: T1, role: 'teacher' }, { id: T2, role: 'teacher' }, { id: A, role: 'student' }, { id: C, role: 'student' }],
  pbl_club_teachers: [{ club_id: 'o', teacher_id: T1 }, { club_id: 'r', teacher_id: T2 }],
  pbl_teams: [{ id: 't8', club_id: 'o' }, { id: 'fll', club_id: 'r' }],
  pbl_team_members: [{ team_id: 't8', student_id: A }, { team_id: 'fll', student_id: C }],
};

(async () => {
  const { resetPassword, password } = await import('../supabase/functions/pbl-reset-password/handler.mjs');
  const admin = fakeAdmin(tables, { t1: { id: T1 }, t2: { id: T2 }, a: { id: A } });
  const pw = () => 'newpass234';
  assert.deepStrictEqual(await resetPassword(admin, 't1', { student: A }, pw), [200, { password: 'newpass234' }]);
  assert.deepStrictEqual(admin.updated, [[A, 'newpass234']], 'тек сол оқушының құпиясөзі өзгерді');
  assert.strictEqual((await resetPassword(admin, '', { student: A }, pw))[0], 401, 'кірмеген адам');
  assert.strictEqual((await resetPassword(admin, 't1', { student: C }, pw))[0], 403, 'бөтен үйірменің оқушысы');
  assert.strictEqual((await resetPassword(admin, 't1', { student: T2 }, pw))[0], 403, 'мұғалімнің құпиясөзі емес');
  assert.strictEqual((await resetPassword(admin, 'a', { student: A }, pw))[0], 403, 'оқушы өзі шақыра алмайды');
  assert.strictEqual((await resetPassword(admin, 't1', { student: "x' or 1=1" }, pw))[0], 400);
  assert.strictEqual((await resetPassword(admin, 't2', { student: C }, pw))[1].password, 'newpass234');
  assert.strictEqual(admin.updated.length, 2, 'қате жағдайда ештеңе өзгермеді');
  const p = password();
  assert.ok(/^[a-hjkmnp-z2-9]{10}$/.test(p), 'құпиясөз 10 таңба, шатасатын әріпсіз: ' + p);
  console.log('Сервер функциялары тексерілді: pbl-reset-password');
})().catch((e) => { console.error(e); process.exit(1); });
