-- «Командалар» бөлімі: мұғалім ұйым (pbl_clubs) мен команда құрады, өзгертеді, мүшелердің рөлін ауыстырады; жауапты оқушы команда құра алады.
-- 007_github_auth.sql-дан кейін қолданылады: команда өшкенде командасыз қалған оқушыны мұғалім сондағы pbl_my_students() арқылы көреді.
-- Lyceum Life базасына әлі қолданылған жоқ (Бағдаулеттің рұқсаты керек).
alter table pbl_team_members add column role text check (role in ('pm', 'design', 'dev', 'test'));

-- Жаңа id болса, ұйым ашылады да, ашқан мұғалім соның мұғалімі болады; бар id болса, тек сол ұйымның мұғалімі өзгертеді.
create function pbl_save_club(p_id text, p_name text, p_short text, p_color text, p_room text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not pbl_is_teacher() or p_id !~ '^[a-z0-9]{1,20}$' or length(trim(p_name)) not between 2 and 80 or length(trim(p_short)) not between 2 and 20
     or p_color !~ '^#[0-9A-Fa-f]{6}$' or length(p_room) > 60 then perform pbl_deny(); end if;
  if exists (select 1 from pbl_clubs where id = p_id) then
    if not pbl_teaches(p_id) then perform pbl_deny(); end if;
    update pbl_clubs set name = trim(p_name), short = trim(p_short), color = p_color, room = nullif(trim(p_room), '') where id = p_id;
  else
    insert into pbl_clubs (id, name, short, color, room) values (p_id, trim(p_name), trim(p_short), p_color, nullif(trim(p_room), ''));
    insert into pbl_club_teachers values (p_id, auth.uid());
  end if;
end $$;

-- Мұғалім өз ұйымында бос команда құрады. Жауапты оқушы өзі жауапты командасы бар ұйымда құрады, өзі жауапты болады
-- және тек өзі жауапты командалардың мүшелерін қосады: әйтпесе бөтен оқушының жұмысын бағалау құқығын өзіне өзі берер еді.
create function pbl_create_team(p_id text, p_club text, p_name text, p_members uuid[] default '{}') returns void language plpgsql security definer set search_path = public as $$
begin
  if length(trim(p_name)) not between 2 and 60 or p_name is null then perform pbl_deny(); end if;
  if pbl_teaches(p_club) then
    insert into pbl_teams (id, club_id, name) values (p_id, p_club, trim(p_name));
    return;
  end if;
  if not exists (select 1 from pbl_teams where club_id = p_club and responsible_id = auth.uid())
     or exists (select 1 from unnest(p_members) s where s is distinct from auth.uid() and not exists (
       select 1 from pbl_teams t join pbl_team_members m on m.team_id = t.id
       where t.club_id = p_club and t.responsible_id = auth.uid() and m.student_id = s)) then perform pbl_deny(); end if;
  insert into pbl_teams (id, club_id, name, responsible_id) values (p_id, p_club, trim(p_name), auth.uid());
  insert into pbl_team_members (team_id, student_id) select p_id, s from (select distinct unnest(p_members || auth.uid()) s) x;
end $$;

create function pbl_rename_team(p_team text, p_name text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not pbl_teaches(pbl_team_club(p_team)) or length(trim(p_name)) not between 2 and 60 or p_name is null then perform pbl_deny(); end if;
  update pbl_teams set name = trim(p_name) where id = p_team;
end $$;

-- Тапсырма, қатысу не жобасы бар команда өшпейді: олар командамен бірге жоғалар еді.
create function pbl_delete_team(p_team text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not pbl_teaches(pbl_team_club(p_team)) or exists (select 1 from pbl_tasks where team_id = p_team)
     or exists (select 1 from pbl_attendance where team_id = p_team) or exists (select 1 from pbl_projects where team_id = p_team) then perform pbl_deny(); end if;
  delete from pbl_teams where id = p_team;
end $$;

-- 001-дегі нұсқадан айырмасы: p_student null болса, командада жауапты оқушы болмайды.
create or replace function pbl_set_responsible(p_team text, p_student uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not pbl_teaches(pbl_team_club(p_team)) or (p_student is not null and not pbl_in_team(p_team, p_student)) then perform pbl_deny(); end if;
  update pbl_teams set responsible_id = p_student where id = p_team;
end $$;

create function pbl_set_member_role(p_team text, p_student uuid, p_role text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not pbl_teaches(pbl_team_club(p_team)) or not pbl_in_team(p_team, p_student) then perform pbl_deny(); end if;
  update pbl_team_members set role = nullif(p_role, '') where team_id = p_team and student_id = p_student;
end $$;

do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('pbl_save_club', 'pbl_create_team', 'pbl_rename_team', 'pbl_delete_team', 'pbl_set_member_role') loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
