-- Үш көмекші функцияның search_path-ын бекіту (Supabase кеңесі бойынша).
alter function pbl_deny() set search_path = public;
alter function pbl_today() set search_path = public;
alter function pbl_vc_club() set search_path = public;
