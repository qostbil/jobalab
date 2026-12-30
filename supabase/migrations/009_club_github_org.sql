-- Үйірме өз GitHub ұйымына байланады: реполары мен issue-лары сол үйірменің бетінде көрінеді. Бұрын ұйым бүкіл сайтқа ортақ еді (js/config.js).
-- Lyceum Life базасына 2026-12-30 қолданылды (Бағдаулет рұқсат берді).
alter table pbl_clubs add column github_org text check (github_org ~ '^[A-Za-z0-9][A-Za-z0-9-]{0,38}$');
update pbl_clubs set github_org = 'qostbil' where id = pbl_vc_club();

-- Бос мән байланысты үзеді.
create function pbl_set_club_org(p_club text, p_org text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not pbl_teaches(p_club) then perform pbl_deny(); end if;
  update pbl_clubs set github_org = nullif(trim(p_org), '') where id = p_club;
end $$;

-- 007-дегі нұсқадан айырмасы: 'qostbil' кодта емес, үйірмелерге байланған ұйымдардан алынады.
create or replace function pbl_set_project_repo(p_id text, p_repo text) returns void language plpgsql security definer set search_path = public as $$
declare x pbl_projects; v text := nullif(trim(p_repo), ''); begin
  select * into x from pbl_projects where id = p_id and owner_id = auth.uid();
  if x.id is null or (v is not null and not exists (select 1 from pbl_clubs where lower(github_org) = lower(split_part(v, '/', 1)))
     and not exists (select 1 from pbl_people where id = any (x.member_ids) and lower(github) = lower(split_part(v, '/', 1)))) then perform pbl_deny(); end if;
  update pbl_projects set gh_repo = v where id = p_id;
end $$;

revoke all on function pbl_set_club_org(text, text) from public, anon;
grant execute on function pbl_set_club_org(text, text) to authenticated;
