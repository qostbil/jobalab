-- VibeCoders деңгей жұмыстары: деңгейден өту үшін сол деңгейдің практикалық тапсырмасының сілтемесі жеткілікті (Бағдаулеттің шешімі, 2026-12-29).
-- Lyceum Life базасына әлі қолданылған жоқ: қолдану үшін Бағдаулеттің рұқсаты керек.
create table pbl_vc_work (
  student_id uuid not null references pbl_people(id) on delete cascade,
  level int not null check (level between 1 and 9),
  url text not null check (url ~ '^https://\S+$' and length(url) <= 500),
  at date not null default pbl_today(),
  primary key (student_id, level)
);
alter table pbl_vc_work enable row level security;
revoke all on pbl_vc_work from anon, authenticated;
grant select on pbl_vc_work to authenticated;
create policy pbl_read on pbl_vc_work for select to authenticated using (student_id in (select pbl_my_students()));

-- Тек ағымдағы деңгей, бір рет; жіберілгенде келесі деңгей ашылады (9-дан аспайды).
create function pbl_complete_level(p_level int, p_url text) returns void language plpgsql security definer set search_path = public as $$
declare me pbl_people; begin
  select * into me from pbl_people where id = auth.uid() and role = 'student';
  if me.id is null or pbl_vc_club() not in (select pbl_my_clubs()) or p_level is distinct from me.vc_level
     or exists (select 1 from pbl_vc_work where student_id = auth.uid() and level = p_level)
     or coalesce(p_url, '') !~ '^https://\S+$' or length(p_url) > 500 then perform pbl_deny(); end if;
  insert into pbl_vc_work (student_id, level, url) values (auth.uid(), p_level, trim(p_url));
  update pbl_people set vc_level = least(p_level + 1, 9) where id = auth.uid();
end $$;
revoke all on function pbl_complete_level(int, text) from public, anon;
grant execute on function pbl_complete_level(int, text) to authenticated;
