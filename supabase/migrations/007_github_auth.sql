-- GitHub тек нақты рұқсат арқылы байланады: логин Supabase Auth-тың GitHub жазбасынан (auth.identities) алынады, қолмен жазылмайды.
-- Жобаға GitHub репосы байланады, сайт оның деректерін GitHub-тан тікелей оқиды.
-- Lyceum Life базасына 2026-12-30 қолданылды (Бағдаулет рұқсат берді).
alter table pbl_projects add column gh_repo text check (gh_repo ~ '^[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9._-]{1,100}$');

-- GitHub-пен кіргеннен, байланыстырғаннан не ажыратқаннан кейін шақырылады. JobaLab-та жоқ адам болса false: ол тіркеледі не pbl_release_github шақырады.
create function pbl_github_login() returns boolean language plpgsql security definer set search_path = public as $$
declare v text; begin
  if auth.uid() is null then perform pbl_deny(); end if;
  select identity_data ->> 'user_name' into v from auth.identities where user_id = auth.uid() and provider = 'github' limit 1;
  update pbl_people set github = v, gh_access = case when v is null then null else gh_access end where id = auth.uid();
  return found;
end $$;

-- Оқушы өзі тіркеледі: тек GitHub-пен кірген, JobaLab-та әлі жоқ адам. Рөлі әрқашан оқушы, командаға мұғалім қосады.
create function pbl_register(p_name text, p_cls text) returns void language plpgsql security definer set search_path = public as $$
declare v_cls text := upper(trim(p_cls)); v_gh text; begin
  select identity_data ->> 'user_name' into v_gh from auth.identities where user_id = auth.uid() and provider = 'github' limit 1;
  if v_gh is null or length(trim(coalesce(p_name, ''))) not between 2 and 80 or coalesce(v_cls, '') !~ '^(7|8|9|10|11)[ABC]$'
     or exists (select 1 from pbl_people where id = auth.uid()) then perform pbl_deny(); end if;
  insert into pbl_people (id, role, name, cls, grade, github) values (auth.uid(), 'student', trim(p_name), v_cls, substring(v_cls from '^\d+')::int, v_gh);
end $$;

-- JobaLab-та логині бар адам GitHub-пен бірден кірсе: GitHub жазбасы босатылады, сонда оны өз аккаунтына байланыстыра алады.
create function pbl_release_github() returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or exists (select 1 from pbl_people where id = auth.uid()) then perform pbl_deny(); end if;
  delete from auth.identities where user_id = auth.uid() and provider = 'github';
  -- База ортақ (Lyceum Life): басқа кіру жолы бар аккаунтқа тимейміз, тек осы кіруден пайда болған бос аккаунт өшеді.
  if found then delete from auth.users u where u.id = auth.uid() and not exists (select 1 from auth.identities i where i.user_id = u.id); end if;
end $$;

-- Мұғалім ешбір командада жоқ (жаңа тіркелген) оқушыларды да көреді, сонда pbl_set_member оларды командаға қоса алады.
create or replace function pbl_my_students() returns setof uuid language sql stable security definer set search_path = public as $$
  select m.student_id from pbl_team_members m where m.team_id in (select pbl_my_teams())
  union select auth.uid()
  union select p.id from pbl_people p where p.role = 'student' and pbl_is_teacher() and not exists (select 1 from pbl_team_members m where m.student_id = p.id) $$;

-- Тіркелу ашық болғандықтан, лицей мен галерея жобаларын мұғалім не команда мүшесі ғана көреді.
alter policy pbl_read on pbl_projects using (owner_id = auth.uid() or team_id in (select pbl_my_teams())
  or (visibility in ('lyceum', 'public') and (pbl_is_teacher() or exists (select 1 from pbl_my_teams()))));

-- Енді тек ClassFlow; GitHub логинін қолмен жазу жабық.
create or replace function pbl_set_link(p_kind text, p_login text) returns void language plpgsql security definer set search_path = public as $$
declare v text := lower(nullif(trim(p_login), '')); begin
  if p_kind is distinct from 'classflow' or (v is not null and v !~ '^[a-z0-9][a-z0-9._-]{2,29}$')
     or exists (select 1 from pbl_people where classflow = v and id <> auth.uid()) then perform pbl_deny(); end if;
  update pbl_people set classflow = v where id = auth.uid();
end $$;
drop function pbl_link_github(text);
-- Бұрын қолмен жазылған, расталмаған логиндер алынады: әркім GitHub арқылы қайта байланыстырады.
update pbl_people set github = null, gh_access = null where github is not null;

-- Репоны жобаны ашқан оқушы байланыстырады: qostbil ұйымының не жоба мүшесінің расталған GitHub аккаунтының репосы. Бос мән ажыратады.
create function pbl_set_project_repo(p_id text, p_repo text) returns void language plpgsql security definer set search_path = public as $$
declare x pbl_projects; v text := nullif(trim(p_repo), ''); begin
  select * into x from pbl_projects where id = p_id and owner_id = auth.uid();
  if x.id is null or (v is not null and lower(split_part(v, '/', 1)) <> 'qostbil'
     and not exists (select 1 from pbl_people where id = any (x.member_ids) and lower(github) = lower(split_part(v, '/', 1)))) then perform pbl_deny(); end if;
  update pbl_projects set gh_repo = v where id = p_id;
end $$;

revoke all on function pbl_github_login(), pbl_register(text, text), pbl_release_github(), pbl_set_project_repo(text, text) from public, anon;
grant execute on function pbl_github_login(), pbl_register(text, text), pbl_release_github(), pbl_set_project_repo(text, text) to authenticated;
