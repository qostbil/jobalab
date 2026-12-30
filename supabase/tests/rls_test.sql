-- psql -v ON_ERROR_STOP=1 -f stubs.sql -f ../migrations/001_pbl.sql -f ../migrations/003_projects.sql -f ../migrations/004_profile.sql -f ../migrations/005_level_work.sql -f ../migrations/006_team_members.sql -f ../migrations/007_github_auth.sql -f ../migrations/008_team_manage.sql -f ../migrations/009_club_github_org.sql -f ../migrations/010_teacher_projects.sql -f ../migrations/011_comments_open.sql -f rls_test.sql
-- Ойдан шығарылған адамдар: T1 (олимпиада мұғалімі), T2 (робототехника), A (оқушы, жауапты), B (оқушы), C (басқа үйірме оқушысы).
\set T1 '''00000000-0000-0000-0000-0000000000a1'''
\set T2 '''00000000-0000-0000-0000-0000000000a2'''
\set A  '''00000000-0000-0000-0000-0000000000b1'''
\set B  '''00000000-0000-0000-0000-0000000000b2'''
\set C  '''00000000-0000-0000-0000-0000000000b3'''
insert into auth.users values (:T1), (:T2), (:A), (:B), (:C);
insert into pbl_people (id, role, name, cls, grade) values (:T1, 'teacher', 'Мұғалім 1', null, null), (:T2, 'teacher', 'Мұғалім 2', null, null),
  (:A, 'student', 'Оқушы А', '8B', 8), (:B, 'student', 'Оқушы Б', '8A', 8), (:C, 'student', 'Оқушы В', '9A', 9);
insert into pbl_clubs (id, name, short) values ('o', 'Олимпиада', 'Олимпиада'), ('r', 'Робототехника', 'Робо'), ('v', 'VibeCoders', 'VC');
insert into pbl_club_teachers values ('o', :T1), ('r', :T2);
insert into pbl_teams (id, club_id, name, responsible_id) values ('t8', 'o', '8', :A), ('fll', 'r', 'FLL', :C);
insert into pbl_team_members values ('t8', :A), ('t8', :B), ('fll', :C);
insert into pbl_competitions values ('c1', 'o', 'OPE', pbl_today() + 2, 'Онлайн', '{7,8}'), ('c9', 'o', 'Облыс', pbl_today() + 5, '', '{9,10}');
insert into pbl_tasks (id, club_id, team_id, title, due, kind, max) values ('a2', 'o', 't8', 'Графтар', pbl_today() + 3, 'personal', 5), ('a4', 'r', 'fll', 'Робот', pbl_today() + 3, 'personal', 10);

create function pg_temp.as_user(u uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', u::text, false) $$;
create function pg_temp.fails(q text) returns void language plpgsql as $$
begin begin execute q; exception when others then raise notice 'ok: %', sqlerrm; return; end; raise exception 'күтілген қате болмады: %', q; end $$;

set role authenticated;

-- B оқушы: өз командасын көреді, робототехниканы көрмейді
select pg_temp.as_user(:B);
do $$ begin
  assert (select count(*) from pbl_teams) = 1, 'B тек t8 командасын көру керек';
  assert (select count(*) from pbl_people where role = 'student') = 2, 'B тек командаластарын көреді';
  assert (select count(*) from pbl_tasks) = 1;
  assert (select count(*) from pbl_competitions) = 2;
end $$;
select pbl_toggle_registration('c1');
select pg_temp.fails($q$ select pbl_toggle_registration('c9') $q$);   -- 9-сыныпқа арналған
select pbl_submit_task('a2', 'шешім', null);
select pg_temp.fails($q$ select pbl_submit_task('a4', 'x', null) $q$);  -- басқа команда
select pg_temp.fails($q$ select pbl_check_task('a2', auth.uid(), 5, '', false) $q$);  -- оқушы баға қоймайды
select pg_temp.fails($q$ select pbl_submit_attendance('x1', 't8', '{}') $q$);  -- жауапты емес
select pg_temp.fails($q$ insert into pbl_solves (student_id, date, topic) values (auth.uid(), now(), 'x') $q$);  -- кестеге тікелей жазу жоқ
select pg_temp.fails($q$ update pbl_people set vc_level = 9 $q$);

-- A жауапты оқушы: қатысу жібереді, B-ның жұмысын бағалайды, өзінікін емес
select pg_temp.as_user(:A);
select pbl_submit_attendance('at1', 't8', jsonb_build_object(:A, 'p', :B, 'l'));
select pg_temp.fails(format($q$ select pbl_submit_attendance('at2', 't8', '{"%s": "p"}') $q$, :C));  -- командада жоқ
select pbl_resp_grade('a2', :B, 4, 'жақсы', false);
select pg_temp.fails(format($q$ select pbl_resp_grade('a2', '%s', 5, '', false) $q$, :A));
do $$ begin assert (select count(*) from pbl_registrations) = 0, 'A басқаның тіркелуін көрмейді'; end $$;

-- C басқа үйірме: t8 деректерін көрмейді
select pg_temp.as_user(:C);
do $$ begin
  assert (select count(*) from pbl_attendance) = 0;
  assert (select count(*) from pbl_submissions) = 0;
end $$;

-- T2 мұғалім олимпиаданы растай алмайды, T1 растайды
select pg_temp.as_user(:T2);
select pg_temp.fails($q$ select pbl_confirm_attendance('at1') $q$);
do $$ begin assert (select count(*) from pbl_teams) = 1; end $$;
select pg_temp.as_user(:T1);
do $$ begin assert (select count(*) from pbl_registrations) = 1, 'мұғалім үйірмесінің тіркелуін көреді'; end $$;
select pbl_confirm_attendance('at1', null);
select pbl_check_task('a2', :B, 9, '', false);
do $$ begin
  assert (select status from pbl_attendance where id = 'at1') = 'confirmed';
  assert (select score from pbl_submissions where task_id = 'a2') = 5, 'баға ең көп ұпайдан аспайды';
  assert (select resp_score from pbl_submissions where task_id = 'a2') = 4, 'екі баға қатар тұрады';
end $$;
select pbl_add_task('n1', 'o', 't8', 'Жаңа', pbl_today() + 7, 'team', 10);
select pg_temp.fails($q$ select pbl_add_task('n2', 'r', 'fll', 'x', pbl_today(), 'team', 1) $q$);
select pbl_set_responsible('t8', :B);
select pg_temp.fails(format($q$ select pbl_set_registrations('c9', array['%s']::uuid[]) $q$, :B));  -- 8-сынып 9-сыныптың жарысына емес
select pbl_set_registrations('c1', array[:A, :B]::uuid[]);

-- PR: автор өзі мақұлдамайды, мақұлдаусыз біріктірілмейді
reset role;
insert into pbl_tasks (id, club_id, team_id, title, due, kind, max, source) values ('g1', 'o', 't8', 'Сайт', pbl_today(), 'personal', 20, 'github');
insert into pbl_submissions (task_id, student_id, status, pr) values ('g1', :A, 'submitted', 3);
set role authenticated;
select pg_temp.as_user(:A);
select pg_temp.fails(format($q$ select pbl_approve_pr('g1', '%s') $q$, :A));
select pg_temp.as_user(:B);
select pg_temp.fails(format($q$ select pbl_merge_pr('g1', '%s') $q$, :A));
select pbl_approve_pr('g1', :A);
select pbl_merge_pr('g1', :A);
do $$ begin assert (select merged from pbl_submissions where task_id = 'g1'); end $$;

-- Жобалар (003_projects.sql): оқушы pbl_add_project арқылы ғана қосады, команда жобасын тек команда көреді
reset role; set role authenticated;
select pg_temp.as_user(:A);
select pbl_add_project('p1', 'Бот', 'Telegram бот', null, null, 'o', 'lyceum', null, 'own');
select pbl_add_project('p2', 'Ойын', '', 'https://a.github.io/game', 't8', null, 'team', array[:B, :C]::uuid[], 'org');
select pg_temp.fails($q$ select pbl_add_project('p3', 'x', '', null, 'fll', null, 'lyceum', null, 'org') $q$);  -- бөтен команда
select pg_temp.fails($q$ select pbl_add_project('p4', 'x', '', null, null, 'r', 'lyceum', null, 'org') $q$);    -- бөтен үйірме
select pg_temp.fails($q$ select pbl_add_project('p5', 'x', '', null, null, 'o', 'team', null, 'org') $q$);      -- жеке жоба «команда» түрінде емес
select pg_temp.fails($q$ select pbl_add_project('p6', 'x', '', 'http://a.b', null, 'o', 'lyceum', null, 'org') $q$);  -- тек https
select pg_temp.fails($q$ insert into pbl_projects (id, owner_id, title) values ('p7', auth.uid(), 'x') $q$);   -- кестеге тікелей жазу жоқ
do $$ begin
  assert (select member_ids from pbl_projects where id = 'p2') @> array['00000000-0000-0000-0000-0000000000b1'::uuid, '00000000-0000-0000-0000-0000000000b2'::uuid], 'командалас мүше болады';
  assert not ((select member_ids from pbl_projects where id = 'p2') @> array['00000000-0000-0000-0000-0000000000b3'::uuid]), 'командада жоқ адам мүше емес';
  assert (select club_id from pbl_projects where id = 'p2') = 'o', 'команда жобасының үйірмесі командадан алынады';
end $$;
select pg_temp.as_user(:C);
do $$ begin
  assert (select count(*) from pbl_projects where id = 'p1') = 1, 'лицей жобасын бәрі көреді';
  assert (select count(*) from pbl_projects where id = 'p2') = 0, 'команда жобасын бөтен оқушы көрмейді';
end $$;
select pg_temp.as_user(:T1);
-- Мұғалім жобасы (010_teacher_projects.sql): тек өз үйірмесіне, командасыз, әрқашан public
select pbl_add_project('p8', 'Мұғалім жобасы', '', null, null, 'o', 'lyceum', null, 'org');
select pg_temp.fails($q$ select pbl_add_project('p9', 'x', '', null, null, 'r', 'public', null, 'org') $q$);    -- бөтен үйірме
select pg_temp.fails($q$ select pbl_add_project('p9', 'x', '', null, 't8', null, 'team', null, 'org') $q$);     -- командада мүше емес
do $$ begin assert (select visibility from pbl_projects where id = 'p8') = 'public'; end $$;
-- Пікірлер (011_comments_open.sql): тек ашық жобаға; авторы не мұғалім өшіреді
select pbl_add_comment('c1', 'p8', 'Мұғалімнен');
select pg_temp.as_user(:B);
select pbl_add_comment('c2', 'p8', ' Керемет ');
select pg_temp.fails($q$ select pbl_add_comment('c3', 'p1', 'x') $q$);   -- лицей жобасы ашық емес
select pg_temp.fails($q$ select pbl_add_comment('c3', 'p8', '  ') $q$);   -- бос
select pg_temp.fails($q$ select pbl_delete_comment('c1') $q$);            -- бөтен пікір
select pg_temp.fails($q$ insert into pbl_project_comments values ('c4', 'p8', auth.uid(), 'x', 'x') $q$);
do $$ begin assert (select array_agg(body order by id) from pbl_project_comments) = array['Мұғалімнен', 'Керемет']; end $$;
select pbl_delete_comment('c2'); select pbl_add_comment('c5', 'p8', 'Тағы');
select pg_temp.as_user(:T1);
select pbl_delete_comment('c5');
do $$ begin assert (select count(*) from pbl_projects where id = 'p2') = 1, 'мұғалім өз үйірмесінің команда жобасын көреді'; end $$;

-- Профиль, баптау, жетістік (004_profile.sql)
select pg_temp.as_user(:B);
select pbl_update_profile('Оқушы Б', 'Python ұнайды', array['Python', ' SQL ', 'Python'], '#aabbcc');
select pg_temp.fails($q$ select pbl_update_profile('Б', '', null, null) $q$);           -- аты тым қысқа
select pg_temp.fails($q$ select pbl_update_profile('Оқушы Б', '', null, 'red') $q$);    -- түс пішімі
select pbl_set_setting('notify.due', 'false');
select pbl_set_setting('privacy', 'teacher');
select pg_temp.fails($q$ select pbl_set_setting('lang', 'en') $q$);
select pg_temp.fails($q$ select pbl_set_setting('home', '#s') $q$);
select pbl_set_link('classflow', 'Oqushy.B');
select pg_temp.fails($q$ select pbl_set_link('github', 'oqushy-b') $q$);               -- GitHub логині қолмен жазылмайды
select pg_temp.fails($q$ select pbl_set_github_access('read', 'none', null) $q$);       -- GitHub байланбаған
reset role; insert into auth.identities values (:B, 'email', '{}'), (:B, 'github', '{"user_name": "oqushy-b"}'); set role authenticated;
do $$ begin assert pbl_github_login(), 'JobaLab адамы'; assert (select github from pbl_people where id = auth.uid()) = 'oqushy-b', 'логин GitHub жазбасынан алынады'; end $$;
select pbl_set_github_access('write', 'read', array['notes']);
select pg_temp.fails($q$ select pbl_set_github_access('none', 'none', null) $q$);
select pg_temp.fails($q$ select pbl_set_github_access('none', 'read', '{}') $q$);       -- реполар таңдалмаған
select pbl_add_achievement('ach1', 'o', 'Қалалық олимпиада', '1-орын', 2026, 'қала');
select pg_temp.fails($q$ select pbl_add_achievement('ach2', 'r', 'FLL', '1-орын', 2026, 'аймақ') $q$);  -- бөтен үйірме
select pg_temp.fails($q$ select pbl_add_achievement('ach3', 'o', 'X олимп', '1-орын', 2026, 'әлем') $q$);
select pg_temp.fails($q$ update pbl_people set bio = 'x' $q$);                        -- кестеге тікелей жазу жоқ
do $$ begin
  assert (select skills from pbl_people where id = auth.uid()) = array['Python', 'SQL'], 'дағдылар тазаланады';
  assert (select settings #>> '{notify,due}' from pbl_people where id = auth.uid()) = 'false';
  assert (select settings ->> 'privacy' from pbl_people where id = auth.uid()) = 'teacher';
  assert (select classflow from pbl_people where id = auth.uid()) = 'oqushy.b', 'ClassFlow логині кіші әріппен';
  assert (select gh_access ->> 'org' from pbl_people where id = auth.uid()) = 'write';
end $$;
reset role; delete from auth.identities where user_id = :B and provider = 'github'; set role authenticated;
select pbl_github_login();
do $$ begin assert (select gh_access from pbl_people where id = auth.uid()) is null, 'GitHub ажыратылса рұқсаттар өшеді'; end $$;
select pg_temp.as_user(:A);
select pg_temp.fails($q$ select pbl_set_link('classflow', 'oqushy.b') $q$);             -- басқа адамға байланған
do $$ begin assert (select count(*) from pbl_achievements) = 1, 'командалас жетістікті көреді'; end $$;
select pg_temp.as_user(:C);
do $$ begin assert (select count(*) from pbl_achievements) = 0, 'бөтен оқушы көрмейді'; end $$;
select pg_temp.as_user(:T2);
select pg_temp.fails($q$ select pbl_add_achievement('ach4', 'r', 'FLL', '1-орын', 2026, 'аймақ') $q$);  -- мұғалім оқушы атынан қоспайды

-- Деңгей жұмыстары (005_level_work.sql): тек VibeCoders оқушысы, тек ағымдағы деңгей, бір рет
reset role;
insert into pbl_teams (id, club_id, name) values ('vc1', 'v', 'VC');
insert into pbl_team_members values ('vc1', :B);
set role authenticated;
select pg_temp.as_user(:B);
select pg_temp.fails($q$ select pbl_complete_level(2, 'https://b.github.io') $q$);   -- деңгейді аттау
select pg_temp.fails($q$ select pbl_complete_level(1, 'http://b.github.io') $q$);    -- тек https
select pbl_complete_level(1, 'https://b.github.io/lyceum');
select pg_temp.fails($q$ select pbl_complete_level(1, 'https://b.github.io/x') $q$); -- бір рет
select pg_temp.fails($q$ insert into pbl_vc_work (student_id, level, url) values (auth.uid(), 5, 'https://x.y') $q$);
do $$ begin
  assert (select vc_level from pbl_people where id = auth.uid()) = 2, 'келесі деңгей ашылды';
  assert (select count(*) from pbl_vc_work) = 1;
end $$;
select pg_temp.as_user(:A);
select pg_temp.fails($q$ select pbl_complete_level(1, 'https://a.github.io') $q$);   -- VibeCoders-те жоқ
do $$ begin assert (select count(*) from pbl_vc_work) = 1, 'командалас жұмысты көреді'; end $$;
select pg_temp.as_user(:C);
do $$ begin assert (select count(*) from pbl_vc_work) = 0, 'бөтен оқушы көрмейді'; end $$;

-- Команда құрамы (006_team_members.sql): тек сол үйірменің мұғалімі; жауапты оқушы шықпайды
reset role;
insert into pbl_teams (id, club_id, name) values ('t9', 'o', '9');
set role authenticated;
select pg_temp.as_user(:T1);
select pbl_set_member('t9', :A, true);
select pbl_set_member('t9', :A, true);  -- қайталау қате емес
do $$ begin assert (select count(*) from pbl_team_members where team_id = 't9') = 1; end $$;
select pbl_set_member('t9', :A, false);
do $$ begin assert (select count(*) from pbl_team_members where team_id = 't9') = 0; end $$;
select pg_temp.fails(format($q$ select pbl_set_member('t8', '%s', false) $q$, :B));   -- жауапты оқушы
select pg_temp.fails(format($q$ select pbl_set_member('t9', '%s', true) $q$, :C));    -- бөтен үйірменің оқушысы
select pg_temp.fails(format($q$ select pbl_set_member('t9', '%s', true) $q$, :T2));   -- мұғалім оқушы емес
select pg_temp.as_user(:T2);
select pg_temp.fails(format($q$ select pbl_set_member('t8', '%s', false) $q$, :A));   -- бөтен үйірме
select pg_temp.as_user(:A);
select pg_temp.fails(format($q$ select pbl_set_member('t8', '%s', false) $q$, :A));   -- оқушы өзгерте алмайды

-- GitHub (007_github_auth.sql): жобаға тек иесі, тек qostbil не жоба мүшесінің расталған аккаунтының репосын байлайды
reset role;
insert into auth.identities values (:A, 'email', '{}'), (:A, 'github', '{"user_name": "Student-A"}');
insert into auth.users values ('00000000-0000-0000-0000-0000000000d1'), ('00000000-0000-0000-0000-0000000000d2');
insert into auth.identities values ('00000000-0000-0000-0000-0000000000d1', 'github', '{"user_name": "x1"}'),
  ('00000000-0000-0000-0000-0000000000d2', 'github', '{"user_name": "x2"}'), ('00000000-0000-0000-0000-0000000000d2', 'email', '{}');
set role authenticated;
select pg_temp.as_user(:A);
select pbl_github_login();
select pbl_set_project_repo('p2', 'student-a/game');
select pg_temp.fails($q$ select pbl_set_project_repo('p2', 'qostbil/game') $q$);    -- ұйым әлі ешбір үйірмеге байланбаған
reset role; update pbl_clubs set github_org = 'QostBil' where id = 'v'; set role authenticated;
select pg_temp.fails($q$ select pbl_set_club_org('v', 'my-org') $q$);               -- оқушы ұйымды байламайды
select pbl_set_project_repo('p2', 'qostbil/game');
select pg_temp.fails($q$ select pbl_set_project_repo('p2', 'someone/game') $q$);     -- бөтен аккаунт
select pg_temp.fails($q$ select pbl_set_project_repo('p2', 'qostbil/a b') $q$);      -- пішімі қате
select pg_temp.as_user(:B);
select pg_temp.fails($q$ select pbl_set_project_repo('p2', 'qostbil/other') $q$);    -- иесі емес
do $$ begin assert (select gh_repo from pbl_projects where id = 'p2') = 'qostbil/game'; end $$;
-- Өзі тіркелу: рөлі оқушы, екі рет болмайды, командасыз ештеңе көрмейді; мұғалім оны командаға қосады
reset role;
insert into auth.users values ('00000000-0000-0000-0000-0000000000d3');
insert into auth.identities values ('00000000-0000-0000-0000-0000000000d3', 'github', '{"user_name": "newbie"}');
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d3');
do $$ begin assert not pbl_github_login(), 'әлі тіркелмеген'; end $$;
select pg_temp.fails($q$ select pbl_register('Жаңа Оқушы', '12A') $q$);
select pg_temp.fails($q$ select pbl_register('Ж', '8A') $q$);
select pbl_register('Жаңа Оқушы', '8a');
select pg_temp.fails($q$ select pbl_register('Жаңа Оқушы', '9A') $q$);
select pg_temp.fails($q$ select pbl_release_github() $q$);
do $$ begin
  assert (select (role, cls, grade, github) = ('student', '8A', 8, 'newbie') from pbl_people where id = auth.uid());
  assert (select array_agg(id) from pbl_projects) = array['p8'], 'командасыз оқушы тек мұғалім жобасын көреді';
  assert (select count(*) from pbl_project_comments) = 0 and not pbl_can_comment('p8'), 'командасыз оқушы пікірлерді көрмейді, жазбайды';
  assert (select count(*) from pbl_people where role = 'student') = 1, 'тек өзін көреді';
end $$;
select pg_temp.as_user(:C);
select pg_temp.fails($q$ select pbl_register('Бөтен', '8A') $q$);
do $$ begin assert (select count(*) from pbl_people where name = 'Жаңа Оқушы') = 0; end $$;
select pg_temp.as_user(:T1);
do $$ begin assert (select count(*) from pbl_people where name = 'Жаңа Оқушы') = 1, 'мұғалім жаңа тіркелгенді көреді'; end $$;
select pbl_set_member('t9', '00000000-0000-0000-0000-0000000000d3', true);
select pg_temp.as_user(:T2);
do $$ begin assert (select count(*) from pbl_people where name = 'Жаңа Оқушы') = 0, 'командаға кірген соң бөтен мұғалімге көрінбейді'; end $$;
-- JobaLab-та логині бар адам: GitHub жазбасы босайды; басқа кіру жолы бар аккаунт сақталады
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
do $$ begin assert not pbl_github_login(); end $$;
select pg_temp.fails($q$ select pbl_set_setting('lang', 'en') $q$);
select pbl_release_github();
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d2');
select pbl_release_github();
reset role;
do $$ begin
  assert not exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000000d1'), 'бос аккаунт өшеді';
  assert exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000000d2'), 'бөтен аккаунт өшпейді';
  assert (select count(*) from auth.identities where user_id = '00000000-0000-0000-0000-0000000000d2') = 1, 'тек GitHub жазбасы босайды';
  assert (select count(*) from pbl_people where github is not null) = 2;
end $$;

-- Ұйым, команда, рөлдер (008_team_manage.sql)
select pg_temp.as_user(:T1);
select pbl_save_club('dz', 'Дизайн клубы', 'Дизайн', '#112233', '');
select pbl_save_club('dz', 'Дизайн клубы 2', 'Дизайн', '#112233', '101');
do $$ begin assert (select name = 'Дизайн клубы 2' and room = '101' from pbl_clubs where id = 'dz') and pbl_teaches('dz'); end $$;
select pbl_set_club_org('dz', 'my-org');
do $$ begin assert (select github_org from pbl_clubs where id = 'dz') = 'my-org'; end $$;
select pbl_set_club_org('dz', '');
do $$ begin assert (select github_org from pbl_clubs where id = 'dz') is null; end $$;
select pg_temp.fails($q$ select pbl_set_club_org('dz', 'a b') $q$);
select pg_temp.fails($q$ select pbl_set_club_org('r', 'my-org') $q$);              -- бөтен үйірме
select pg_temp.fails($q$ select pbl_save_club('r', 'Бөтен', 'Бөтен', '#112233', '') $q$);
select pg_temp.fails($q$ select pbl_save_club('zz', 'Түс', 'Түс', 'red;}', '') $q$);
select pg_temp.fails($q$ select pbl_save_club('a-b', 'Id', 'Id', '#112233', '') $q$);
select pbl_create_team('n1', 'dz', 'Альфа');
select pbl_rename_team('n1', 'Бета');
select pg_temp.fails($q$ select pbl_create_team('n2', 'r', 'Бөтен') $q$);
select pg_temp.fails($q$ select pbl_rename_team('fll', 'Бөтен') $q$);
select pg_temp.fails($q$ select pbl_delete_team('t8') $q$);   -- тапсырмасы бар
select pbl_delete_team('n1');
do $$ begin assert not exists (select 1 from pbl_teams where id = 'n1'); end $$;
select pbl_set_member_role('t8', :A, 'pm');
select pg_temp.fails(format($q$ select pbl_set_member_role('t8', '%s', 'boss') $q$, :A));
select pg_temp.fails(format($q$ select pbl_set_member_role('fll', '%s', 'pm') $q$, :C));
do $$ begin assert (select role from pbl_team_members where team_id = 't8' and student_id = '00000000-0000-0000-0000-0000000000b1') = 'pm'; end $$;
select pbl_set_responsible('t8', null);
select pg_temp.as_user(:A);
select pg_temp.fails($q$ select pbl_create_team('n3', 'o', 'Жауапты емес') $q$);
select pg_temp.as_user(:T1);
select pbl_set_responsible('t8', :A);
select pg_temp.as_user(:A);
select pbl_create_team('n3', 'o', 'А командасы', array[:B]::uuid[]);
do $$ begin assert (select count(*) from pbl_team_members where team_id = 'n3') = 2 and pbl_is_resp('n3'); end $$;
select pg_temp.fails(format($q$ select pbl_create_team('n4', 'o', 'Бөтен оқушы', array['%s']::uuid[]) $q$, :C));
select pg_temp.fails($q$ select pbl_create_team('n4', 'r', 'Бөтен ұйым') $q$);
select pg_temp.fails($q$ select pbl_save_club('zz', 'Оқушы', 'Оқушы', '#112233', '') $q$);
select pg_temp.fails($q$ select pbl_rename_team('n3', 'Оқушы') $q$);
select pg_temp.fails($q$ select pbl_delete_team('n3') $q$);
select pg_temp.fails(format($q$ select pbl_set_member_role('n3', '%s', 'pm') $q$, :A));
select pg_temp.as_user(:B);
select pg_temp.fails($q$ select pbl_create_team('n5', 'o', 'Жай оқушы') $q$);

-- Кірмеген адам ештеңе көрмейді
reset role; set role anon;
select pg_temp.fails($q$ select count(*) from pbl_people $q$);
select pg_temp.fails($q$ select pbl_add_solve('x', 'y') $q$);
select pg_temp.fails($q$ select count(*) from pbl_projects $q$);
select pg_temp.fails($q$ select pbl_github_login() $q$);
select pg_temp.fails($q$ select count(*) from pbl_project_comments $q$);
select pg_temp.fails($q$ select pbl_add_comment('c9', 'p8', 'x') $q$);
do $$ begin assert (select array_agg(id) from pbl_open_projects()) = array['p8'], 'аккаунтсыз тек мұғалім жобалары'; end $$;
reset role;
\echo 'RLS тексерісі өтті'
