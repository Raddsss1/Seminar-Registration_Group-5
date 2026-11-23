-- Run once after schema.sql and seminars.sql. Existing roles/bookings are unchanged.
begin;

create function public.update_attendee_profile(p_first_name text, p_last_name text, p_status text)
returns public.profiles language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_profile public.profiles;
begin
  if v_user is null then raise exception 'Please log in to update your account.'; end if;
  if char_length(btrim(coalesce(p_first_name, ''))) not between 2 and 50 then
    raise exception 'First name must be between 2 and 50 characters.';
  end if;
  if char_length(btrim(coalesce(p_last_name, ''))) not between 2 and 50 then
    raise exception 'Last name must be between 2 and 50 characters.';
  end if;
  if p_status is null or p_status not in ('Student', 'Employed', 'Unemployed') then
    raise exception 'Choose a valid employment status.';
  end if;
  update public.profiles set first_name = btrim(p_first_name), last_name = btrim(p_last_name), status = p_status
    where id = v_user and role = 'attendee' returning * into v_profile;
  if not found then raise exception 'Only attendee accounts can use these profile settings.'; end if;
  return v_profile;
end;
$$;

revoke execute on function public.update_attendee_profile(text, text, text) from public, anon, authenticated;
grant execute on function public.update_attendee_profile(text, text, text) to authenticated;

commit;
