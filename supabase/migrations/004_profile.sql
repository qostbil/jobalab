-- Профиль, баптаулар мен жетістіктер базада. Жазу тек pbl_ функциялары арқылы.
-- Lyceum Life базасына әлі қолданылған жоқ: қолдану үшін Бағдаулеттің рұқсаты керек.
alter table pbl_people
  add column bio text not null default '' check (length(bio) <= 300),
  add column skills text[] not null default '{}' check (cardinality(skills) <= 10),
  add column color text check (color is null or color ~ '^#[0-9A-Fa-f]{6}$'),
  add column classflow text unique check (classflow is null or classflow ~ '^[a-z0-9][a-z0-9._-]{2,29}$'),
  add column settings jsonb not null default '{}',
  add column gh_repos text[], -- оқушының GitHub реполары (кейін GitHub-тан синхрон толтырады)
  add column gh_access jsonb;

create table pbl_achievements (
  id text primary key,
  student_id uuid not null references pbl_people(id) on delete cascade,
  club_id text not null references pbl_clubs(id) on delete cascade,
  title text not null check (length(title) between 2 and 80),
  result text not null check (length(result) between 1 and 40),
  year int not null check (year >= 2015),
  level text not null check (level in ('мектеп', 'қала', 'облыс', 'аймақ', 'республика', 'халықаралық'))
);
alter table pbl_achievements enable row level security;
revoke all on pbl_achievements from anon, authenticated;
grant select on pbl_achievements to authenticated;
-- shortcut: «Кім көреді» баптауы (privacy) әзірге тек сайтта қолданылады; базада командаластар мен мұғалімдер көреді.
create policy pbl_read on pbl_achievements for select to authenticated using (student_id in (select pbl_my_students()) or pbl_is_teacher());

create function pbl_update_profile(p_name text, p_bio text, p_skills text[], p_color text) returns void language plpgsql security definer set search_path = public as $$
declare v_skills text[]; begin
  select coalesce(array_agg(distinct s), '{}') into v_skills from unnest(coalesce(p_skills, '{}')) x, trim(x) s where s <> '';
  if length(trim(p_name)) not between 2 and 80 or length(coalesce(p_bio, '')) > 300 or cardinality(v_skills) > 10
     or exists (select 1 from unnest(v_skills) s where length(s) > 30) or (nullif(p_color, '') is not null and p_color !~ '^#[0-9A-Fa-f]{6}$') then perform pbl_deny(); end if;
  update pbl_people set name = trim(p_name), bio = trim(coalesce(p_bio, '')), skills = v_skills, color = coalesce(nullif(p_color, ''), color) where id = auth.uid();
end $$;

-- Бос логин байланысты үзеді (GitHub-та рұқсаттар да өшеді).
create function pbl_set_link(p_kind text, p_login text) returns void language plpgsql security definer set search_path = public as $$
declare v text := nullif(trim(p_login), ''); begin
  if p_kind = 'github' then
    if v is not null and v !~ '^[A-Za-z0-9][A-Za-z0-9-]{0,38}$' then perform pbl_deny(); end if;
    if exists (select 1 from pbl_people where lower(github) = lower(v) and id <> auth.uid()) then perform pbl_deny(); end if;
    update pbl_people set github = v, gh_access = case when v is null then null else gh_access end where id = auth.uid();
  elsif p_kind = 'classflow' then
    v := lower(v);
    if v is not null and v !~ '^[a-z0-9][a-z0-9._-]{2,29}$' then perform pbl_deny(); end if;
    if exists (select 1 from pbl_people where classflow = v and id <> auth.uid()) then perform pbl_deny(); end if;
    update pbl_people set classflow = v where id = auth.uid();
  else perform pbl_deny(); end if;
end $$;

create function pbl_set_setting(p_name text, p_value text) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_name in ('notify.tasks', 'notify.due', 'notify.results', 'notify.reviews', 'notify.attendance') then
    if p_value not in ('true', 'false') then perform pbl_deny(); end if;
    update pbl_people set settings = jsonb_set(jsonb_set(settings, '{notify}', coalesce(settings -> 'notify', '{}')), array['notify', substr(p_name, 8)], to_jsonb(p_value::boolean)) where id = auth.uid();
  elsif (p_name = 'privacy' and p_value in ('teacher', 'club', 'all')) or (p_name = 'lang' and p_value = 'kk') then
    update pbl_people set settings = settings || jsonb_build_object(p_name, p_value) where id = auth.uid();
  else perform pbl_deny(); end if;
end $$;

-- Оқу мен жазу бөлек; өз реполары тек оқушы таңдаған (әрі өзінің) реполар.
create function pbl_set_github_access(p_org text, p_own text, p_repos text[]) returns void language plpgsql security definer set search_path = public as $$
declare me pbl_people; v_repos text[] := '{}'; begin
  select * into me from pbl_people where id = auth.uid();
  if me.github is null or p_org not in ('none', 'read', 'write') or p_own not in ('none', 'read', 'write') or (p_org = 'none' and p_own = 'none') then perform pbl_deny(); end if;
  if p_own <> 'none' then
    select coalesce(array_agg(distinct r), '{}') into v_repos from unnest(coalesce(p_repos, '{}')) r;
    if cardinality(v_repos) = 0 or exists (select 1 from unnest(v_repos) r where r !~ '^[A-Za-z0-9._-]{1,100}$' or (me.gh_repos is not null and not r = any (me.gh_repos))) then perform pbl_deny(); end if;
  end if;
  update pbl_people set gh_access = jsonb_build_object('org', p_org, 'own', p_own, 'ownRepos', to_jsonb(v_repos)) where id = auth.uid();
end $$;

create function pbl_add_achievement(p_id text, p_club text, p_title text, p_result text, p_year int, p_level text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from pbl_people where id = auth.uid() and role = 'student') or p_club not in (select pbl_my_clubs())
     or p_year > extract(year from pbl_today()) + 1 then perform pbl_deny(); end if;
  insert into pbl_achievements values (p_id, auth.uid(), p_club, trim(p_title), trim(p_result), p_year, p_level);
end $$;

-- Оқушы vc_level, solved_before сияқты бағандарды өзі өзгертпейді: pbl_people-ге тікелей жазу 001-де жабық.
do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('pbl_update_profile', 'pbl_set_link', 'pbl_set_setting', 'pbl_set_github_access', 'pbl_add_achievement') loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
