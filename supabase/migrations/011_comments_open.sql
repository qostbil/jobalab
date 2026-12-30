-- 1) Ашық (visibility = 'public') жобаларға пікір. 2) Мұғалім жобаларын аккаунтсыз көру.
-- Lyceum Life базасына 2026-12-30 қолданылды (Бағдаулет рұқсат берді).
-- Пікірді мұғалім, жоба иесі және командасы бар оқушы ғана оқиды әрі жазады: тіркелу ашық, сондықтан командаға қосылмаған бөтен адам балалардың аттарын көрмейді.
create table pbl_project_comments (
  id text primary key,
  project_id text not null references pbl_projects(id) on delete cascade,
  author_id uuid not null references pbl_people(id) on delete cascade,
  author_name text not null, -- оқушы басқа команданың адамын pbl_people-ден оқи алмайды, сондықтан аты осында жазылады
  body text not null check (length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index on pbl_project_comments (project_id);

create function pbl_can_comment(p_project text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from pbl_projects where id = p_project and visibility = 'public'
    and (owner_id = auth.uid() or pbl_is_teacher() or exists (select 1 from pbl_my_teams()))) $$;

alter table pbl_project_comments enable row level security;
revoke all on pbl_project_comments from anon, authenticated;
grant select on pbl_project_comments to authenticated;
create policy pbl_read on pbl_project_comments for select to authenticated using (pbl_can_comment(project_id));

create function pbl_add_comment(p_id text, p_project text, p_body text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not pbl_can_comment(p_project) then perform pbl_deny(); end if;
  insert into pbl_project_comments (id, project_id, author_id, author_name, body)
  select p_id, p_project, id, name, trim(p_body) from pbl_people where id = auth.uid();
end $$;

-- Пікірді авторы не мұғалім өшіреді
create function pbl_delete_comment(p_id text) returns void language plpgsql security definer set search_path = public as $$
begin
  delete from pbl_project_comments where id = p_id and (author_id = auth.uid() or pbl_is_teacher());
  if not found then perform pbl_deny(); end if;
end $$;

-- Аккаунтсыз адамға тек мұғалім жобаларының осы бағандары ашық; кестенің өзі, оқушы жобалары мен пікірлер жабық қалады.
create function pbl_open_projects() returns table (id text, title text, descr text, url text, author text, club text)
  language sql stable security definer set search_path = public as $$
  select x.id, x.title, x.descr, x.url, p.name, c.short from pbl_projects x
    join pbl_people p on p.id = x.owner_id and p.role = 'teacher' left join pbl_clubs c on c.id = x.club_id
  where x.visibility = 'public' order by x.created_at desc $$;

revoke all on function pbl_can_comment(text), pbl_add_comment(text, text, text), pbl_delete_comment(text), pbl_open_projects() from public, anon;
grant execute on function pbl_can_comment(text), pbl_add_comment(text, text, text), pbl_delete_comment(text), pbl_open_projects() to authenticated;
grant execute on function pbl_open_projects() to anon;
