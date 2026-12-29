// Мұғалім өз үйірмесінің оқушысына жаңа құпиясөз береді. Deno (index.ts) мен Node тесті бірдей қолданады.
// admin — service role клиенті (Supabase), тек серверде.

// Шатасатын әріптерсіз (0/O, 1/l), 10 таңба; pbl-create-student-тағыдай.
export function password(rand = (n) => crypto.getRandomValues(new Uint32Array(n))) {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(rand(10), (n) => abc[n % abc.length]).join('');
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function resetPassword(admin, token, body, makePassword = password) {
  const { data: { user } = {} } = await admin.auth.getUser(token);
  if (!user) return [401, { error: 'Кіру керек' }];
  const student = body?.student;
  if (typeof student !== 'string' || !UUID.test(student)) return [400, { error: 'Оқушыны таңдаңыз' }];

  const { data: p } = await admin.from('pbl_people').select('role').eq('id', student).maybeSingle();
  if (p?.role !== 'student') return [403, { error: 'Тек өз үйірмеңіздің оқушысына' }];
  const { data: clubs } = await admin.from('pbl_club_teachers').select('club_id').eq('teacher_id', user.id);
  const { data: teams } = await admin.from('pbl_team_members').select('team_id').eq('student_id', student);
  const ids = (teams || []).map((t) => t.team_id);
  const { data: inMine } = ids.length && clubs?.length
    ? await admin.from('pbl_teams').select('id').in('id', ids).in('club_id', clubs.map((c) => c.club_id)).limit(1)
    : { data: [] };
  if (!inMine?.length) return [403, { error: 'Тек өз үйірмеңіздің оқушысына' }];

  const pw = makePassword();
  const { error } = await admin.auth.admin.updateUserById(student, { password: pw });
  if (error) return [500, { error: error.message }];
  return [200, { password: pw }];
}
