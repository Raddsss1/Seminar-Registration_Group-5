-- Run after schema.sql, seminars.sql, and organizer-dashboard.sql.
-- Existing accounts stay active. No accounts, events, or bookings are deleted.
begin;

alter table public.profiles add column is_active boolean not null default true;
create schema if not exists event_o_private;
revoke all on schema event_o_private from public, anon, authenticated;

create function public.event_o_account_active()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select p.is_active from public.profiles p where p.id = auth.uid()), false);
$$;
revoke execute on function public.event_o_account_active() from public, anon, authenticated;
grant execute on function public.event_o_account_active() to authenticated;

create function event_o_private.require_admin()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.is_active) then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;
end;
$$;
revoke execute on function event_o_private.require_admin() from public, anon, authenticated;

-- These triggers also protect writes performed by older SECURITY DEFINER RPCs.
create function event_o_private.require_active_actor()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.event_o_account_active() then
    raise exception 'Your Event-O app access is suspended.' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke execute on function event_o_private.require_active_actor() from public, anon, authenticated;
create trigger event_o_active_profile_write before insert or update or delete on public.profiles
  for each row execute function event_o_private.require_active_actor();
create trigger event_o_active_event_write before insert or update or delete on public.seminars
  for each row execute function event_o_private.require_active_actor();
create trigger event_o_active_registration_write before insert or update or delete on public.registrations
  for each row execute function event_o_private.require_active_actor();

create policy "Active accounts can read registrations" on public.registrations as restrictive
  for select to authenticated using ((select public.event_o_account_active()));
create policy "Active accounts can publish events" on public.seminars as restrictive
  for insert to authenticated with check ((select public.event_o_account_active()));

-- Suspended users may still read their OWN profile to see their access status.
-- Public event information/aggregate seat counts remain public.
create or replace function public.get_event_attendees(p_event_id uuid)
returns table (user_id uuid, first_name text, last_name text, email text, status text, registered_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if not public.event_o_account_active() or not exists (
    select 1 from public.seminars s join public.profiles p on p.id = s.organizer_id
    where s.id = p_event_id and s.organizer_id = auth.uid() and p.role in ('organizer', 'admin')
  ) then raise exception 'You can only view attendees for your own active organizer account.' using errcode = '42501'; end if;
  return query select r.user_id, p.first_name, p.last_name, u.email::text, p.status, r.created_at
    from public.registrations r join public.profiles p on p.id = r.user_id
    join auth.users u on u.id = r.user_id where r.seminar_id = p_event_id order by r.created_at, r.user_id;
end;
$$;
revoke execute on function public.get_event_attendees(uuid) from public, anon, authenticated;
grant execute on function public.get_event_attendees(uuid) to authenticated;

create function public.admin_list_accounts(
  p_role text default 'all', p_search text default '', p_access text default 'all',
  p_page integer default 1, p_page_size integer default 20
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_result jsonb;
begin
  perform event_o_private.require_admin();
  if p_role is null or p_role not in ('all', 'attendee', 'organizer') or p_access is null or p_access not in ('all', 'active', 'suspended') then
    raise exception 'Choose a valid account filter.';
  end if;
  if p_page is null or p_page < 1 or p_page > 100000 or p_page_size is null or p_page_size not between 1 and 100 then raise exception 'Invalid page.'; end if;
  with directory as (
    select p.id, p.role, p.first_name, p.last_name, p.company_name, p.representative_name,
      p.status, p.is_active, p.created_at, u.email::text as email,
      (u.email_confirmed_at is not null) as email_confirmed
    from public.profiles p join auth.users u on u.id = p.id where p.role in ('attendee', 'organizer')
  ), filtered as (
    select * from directory d where (p_role = 'all' or d.role = p_role)
      and (p_access = 'all' or d.is_active = (p_access = 'active'))
      and concat_ws(' ',d.first_name,d.last_name,d.company_name,d.representative_name,d.email) ilike '%' || left(btrim(coalesce(p_search,'')),100) || '%'
  ), paged as (
    select * from filtered order by created_at desc, id limit p_page_size offset (p_page - 1) * p_page_size
  ) select jsonb_build_object(
    'rows', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc, x.id) from paged x),'[]'::jsonb),
    'total', (select count(*) from filtered),
    'counts', jsonb_build_object('attendees',(select count(*) from directory where role = 'attendee'),
      'organizers',(select count(*) from directory where role = 'organizer'),
      'suspended',(select count(*) from directory where not is_active))
  ) into v_result;
  return v_result;
end;
$$;

create function public.admin_list_events(p_search text default '', p_filter text default 'all', p_page integer default 1, p_page_size integer default 20)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_result jsonb;
begin
  perform event_o_private.require_admin();
  if p_filter is null or p_filter not in ('all','upcoming','past','cancelled') then raise exception 'Choose a valid event filter.'; end if;
  if p_page is null or p_page < 1 or p_page > 100000 or p_page_size is null or p_page_size not between 1 and 100 then raise exception 'Invalid page.'; end if;
  with filtered as (
    select s.*, u.email::text as organizer_email, p.is_active as organizer_active,
      (select count(*) from public.registrations r where r.seminar_id = s.id) as registered_count
    from public.seminars s join public.profiles p on p.id = s.organizer_id join auth.users u on u.id = p.id
    where concat_ws(' ',s.title,s.organizer_name,s.location,u.email) ilike '%' || left(btrim(coalesce(p_search,'')),100) || '%'
      and (p_filter = 'all' or (p_filter = 'cancelled' and s.status = 'cancelled')
        or (p_filter = 'upcoming' and s.status = 'published' and s.starts_at > now())
        or (p_filter = 'past' and s.status = 'published' and s.starts_at <= now()))
  ), paged as (
    select * from filtered order by starts_at desc, id limit p_page_size offset (p_page - 1) * p_page_size
  ) select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(x) order by x.starts_at desc,x.id) from paged x),'[]'::jsonb),
    'total',(select count(*) from filtered)) into v_result;
  return v_result;
end;
$$;

create function public.admin_update_account(
  p_user_id uuid, p_first_name text default null, p_last_name text default null,
  p_status text default null, p_company_name text default null, p_representative_name text default null
)
returns void language plpgsql security definer set search_path = '' as $$
declare v_profile public.profiles;
begin
  perform event_o_private.require_admin();
  select * into v_profile from public.profiles p where p.id = p_user_id and p.role in ('attendee','organizer') for update;
  if not found then raise exception 'Only attendee and organizer profiles can be managed here.'; end if;
  if v_profile.role = 'attendee' then
    if char_length(btrim(coalesce(p_first_name,''))) not between 2 and 50 or char_length(btrim(coalesce(p_last_name,''))) not between 2 and 50 then raise exception 'First and last names must be between 2 and 50 characters.'; end if;
    if p_status is null or p_status not in ('Student','Employed','Unemployed') then raise exception 'Choose a valid employment status.'; end if;
    update public.profiles set first_name = btrim(p_first_name), last_name = btrim(p_last_name), status = p_status where id = p_user_id;
  else
    if char_length(btrim(coalesce(p_company_name,''))) not between 2 and 100 then raise exception 'Organization name must be between 2 and 100 characters.'; end if;
    if char_length(btrim(coalesce(p_representative_name,''))) not between 2 and 80 then raise exception 'Representative name must be between 2 and 80 characters.'; end if;
    update public.profiles set company_name = btrim(p_company_name), representative_name = btrim(p_representative_name) where id = p_user_id;
  end if;
end;
$$;

create function public.admin_set_account_active(p_user_id uuid, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform event_o_private.require_admin();
  if p_active is null then raise exception 'Choose an access status.'; end if;
  update public.profiles set is_active = p_active where id = p_user_id and role in ('attendee','organizer');
  if not found then raise exception 'Only attendee and organizer accounts can be managed here.'; end if;
end;
$$;

revoke execute on function public.admin_list_accounts(text,text,text,integer,integer), public.admin_list_events(text,text,integer,integer),
  public.admin_update_account(uuid,text,text,text,text,text), public.admin_set_account_active(uuid,boolean) from public, anon, authenticated;
grant execute on function public.admin_list_accounts(text,text,text,integer,integer), public.admin_list_events(text,text,integer,integer),
  public.admin_update_account(uuid,text,text,text,text,text), public.admin_set_account_active(uuid,boolean) to authenticated;

commit;

-- Admin registration uses admin-key-signup.sql and the admin-signup Edge Function.
-- Ordinary public signup cannot grant admin access. Never put a service-role key in Vite.
-- Suspension is Event-O app access control, not deletion or a Supabase Auth ban.
