-- Run after admin-dashboard.sql. Safe to rerun. Does not change existing roles.
-- The admin key is checked only by the Edge Function; it is never stored here.
begin;

create or replace function event_o_private.admin_key_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users where id = new.id
    and raw_app_meta_data->'event_o_admin_key_signup' = 'true'::jsonb) then
    new.first_name := btrim(new.first_name);
    new.last_name := btrim(new.last_name);
    if new.first_name is null or char_length(new.first_name) not between 2 and 50
      or new.last_name is null or char_length(new.last_name) not between 2 and 50 then
      raise exception 'Enter a first and last name between 2 and 50 characters.';
    end if;
    new.role := 'admin';
    new.is_active := true;
  end if;
  return new;
end;
$$;
revoke execute on function event_o_private.admin_key_profile() from public, anon, authenticated;
drop trigger if exists event_o_admin_key_profile on public.profiles;
create trigger event_o_admin_key_profile before insert on public.profiles
  for each row execute function event_o_private.admin_key_profile();

-- Auth Admin createUser adds app_metadata after inserting the user and profile.
-- This update and profile promotion are in the same Auth transaction.
create or replace function event_o_private.admin_key_metadata()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set role = 'admin', is_active = true,
    first_name = btrim(first_name), last_name = btrim(last_name)
    where id = new.id and char_length(btrim(first_name)) between 2 and 50
      and char_length(btrim(last_name)) between 2 and 50;
  if not found then raise exception 'A valid admin profile is required.'; end if;
  return new;
end;
$$;
revoke execute on function event_o_private.admin_key_metadata() from public, anon, authenticated;
drop trigger if exists event_o_admin_key_metadata on auth.users;
create trigger event_o_admin_key_metadata after update of raw_app_meta_data on auth.users
  for each row when (
    new.raw_app_meta_data->'event_o_admin_key_signup' = 'true'::jsonb
    and (old.raw_app_meta_data->'event_o_admin_key_signup') is distinct from 'true'::jsonb
  ) execute function event_o_private.admin_key_metadata();

create or replace function public.admin_key_signup_status()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('version', 1, 'available', true);
$$;
revoke execute on function public.admin_key_signup_status() from public, anon, authenticated;
grant execute on function public.admin_key_signup_status() to service_role;

create or replace function public.admin_key_signup_verify(p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p join auth.users u on u.id = p.id
    where p.id = p_user_id and p.role = 'admin' and p.is_active
      and u.raw_app_meta_data->'event_o_admin_key_signup' = 'true'::jsonb);
$$;
revoke execute on function public.admin_key_signup_verify(uuid) from public, anon, authenticated;
grant execute on function public.admin_key_signup_verify(uuid) to service_role;

-- Retire the replaced one-time setup. No accounts, roles, events, or bookings
-- are deleted. Only its obsolete triggers, functions, and private lock are removed.
drop trigger if exists event_o_bootstrap_first_admin on public.profiles;
drop trigger if exists event_o_record_first_admin on public.profiles;
drop trigger if exists event_o_bootstrap_admin_metadata on auth.users;
drop function if exists public.first_admin_setup_status();
drop function if exists public.first_admin_setup_verify(uuid);
drop function if exists event_o_private.bootstrap_first_admin();
drop function if exists event_o_private.record_first_admin();
drop function if exists event_o_private.bootstrap_first_admin_metadata();
drop table if exists event_o_private.first_admin_setup;

commit;
