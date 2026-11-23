-- Run in the Supabase SQL Editor after schema.sql. Safe to rerun.
-- Only the signed-in organizer's organization and representative can change.
begin;

create or replace function public.update_organizer_profile(p_company_name text, p_representative_name text)
returns public.profiles language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_profile public.profiles;
begin
  if v_user is null then raise exception 'Please log in to update your account.'; end if;
  if char_length(btrim(coalesce(p_company_name, ''))) not between 2 and 100 then
    raise exception 'Organization name must be between 2 and 100 characters.';
  end if;
  if char_length(btrim(coalesce(p_representative_name, ''))) not between 2 and 80 then
    raise exception 'Representative name must be between 2 and 80 characters.';
  end if;
  update public.profiles set company_name = btrim(p_company_name), representative_name = btrim(p_representative_name)
    where id = v_user and role in ('organizer', 'admin') returning * into v_profile;
  if not found then raise exception 'Only organizer accounts can use these profile settings.'; end if;
  return v_profile;
end;
$$;

revoke execute on function public.update_organizer_profile(text, text) from public, anon, authenticated;
grant execute on function public.update_organizer_profile(text, text) to authenticated;

commit;
