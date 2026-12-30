-- Мұғалім өз үйірмесінің командасына оқушы қосады не шығарады. Жауапты оқушыны шығаруға болмайды (алдымен ауыстыру керек).
-- Lyceum Life базасына әлі қолданылған жоқ: қолдану үшін Бағдаулеттің рұқсаты керек.
create function pbl_set_member(p_team text, p_student uuid, p_add boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not pbl_teaches(pbl_team_club(p_team)) or not exists (select 1 from pbl_people where id = p_student and role = 'student') then perform pbl_deny(); end if;
  if p_add then
    -- shortcut: тек мұғалім өз командаларында көретін оқушыны қоса алады; мүлде жаңа оқушы pbl-create-student арқылы келеді
    if p_student not in (select pbl_my_students()) then perform pbl_deny(); end if;
    insert into pbl_team_members values (p_team, p_student) on conflict do nothing;
  else
    if exists (select 1 from pbl_teams where id = p_team and responsible_id = p_student) then perform pbl_deny(); end if;
    delete from pbl_team_members where team_id = p_team and student_id = p_student;
  end if;
end $$;
revoke all on function pbl_set_member(text, uuid, boolean) from public, anon;
grant execute on function pbl_set_member(text, uuid, boolean) to authenticated;
