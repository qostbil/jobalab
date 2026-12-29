-- Жобалар: Менің жобам, Команданың жобасы, Галерея. Оқушы жобаны pbl_add_project арқылы ғана қосады.
-- Lyceum Life базасына әлі қолданылған жоқ: қолдану үшін Бағдаулеттің рұқсаты керек.
create table pbl_projects (
  id text primary key,
  owner_id uuid not null references pbl_people(id) on delete cascade,
  team_id text references pbl_teams(id) on delete set null,
  club_id text references pbl_clubs(id) on delete set null,
  title text not null check (length(title) between 1 and 80),
  descr text not null default '' check (length(descr) <= 200),
  url text check (url is null or url ~ '^https://[^\s/]+\.\S+$'),
  visibility text not null default 'lyceum' check (visibility in ('team', 'lyceum', 'public')),
  member_ids uuid[] not null default '{}',
  repo text not null default 'org' check (repo in ('org', 'own')),
  gh jsonb, -- GitHub-тан келетін қысқа деректер (кейін синхрон толтырады)
  created_at timestamptz not null default now(),
  check (visibility <> 'team' or team_id is not null)
);

-- Алғашқы жұмыстарға да GitHub деректері
alter table pbl_first_works add column gh jsonb;

alter table pbl_projects enable row level security;
revoke all on pbl_projects from anon, authenticated;
grant select on pbl_projects to authenticated;
-- Команда жобасын команда мен мұғалімі көреді; лицей мен галерея жобасын лицейдің кез келген кірген адамы көреді.
-- shortcut: галерея әзірге тек кірген адамдарға ашық; ашық сілтеме (anon) керек болса, бөлек саясат қосылады.
create policy pbl_read on pbl_projects for select to authenticated using (
  owner_id = auth.uid() or visibility in ('lyceum', 'public') or team_id in (select pbl_my_teams()));

create function pbl_add_project(p_id text, p_title text, p_desc text, p_url text, p_team text, p_club text,
  p_visibility text, p_members uuid[], p_repo text) returns void language plpgsql security definer set search_path = public as $$
declare v_club text := nullif(p_club, ''); v_members uuid[] := array[auth.uid()]; begin
  if not exists (select 1 from pbl_people where id = auth.uid() and role = 'student') then perform pbl_deny(); end if;
  if nullif(p_team, '') is not null then
    if not pbl_in_team(p_team, auth.uid()) then perform pbl_deny(); end if;
    v_club := pbl_team_club(p_team);
    -- Командада жоқ адамды мүше етіп қосуға болмайды
    select array_agg(distinct m) into v_members from unnest(array[auth.uid()] || coalesce(p_members, '{}')) m where pbl_in_team(p_team, m);
  end if;
  if v_club is not null and v_club not in (select pbl_my_clubs()) then perform pbl_deny(); end if;
  if p_visibility = 'team' and nullif(p_team, '') is null then perform pbl_deny(); end if;
  insert into pbl_projects (id, owner_id, team_id, club_id, title, descr, url, visibility, member_ids, repo)
  values (p_id, auth.uid(), nullif(p_team, ''), v_club, trim(p_title), coalesce(trim(p_desc), ''), nullif(trim(p_url), ''),
    coalesce(p_visibility, 'lyceum'), v_members, coalesce(p_repo, 'org'));
end $$;
revoke all on function pbl_add_project(text, text, text, text, text, text, text, uuid[], text) from public, anon;
grant execute on function pbl_add_project(text, text, text, text, text, text, text, uuid[], text) to authenticated;
