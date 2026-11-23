-- Run ONCE after schema.sql and seminars.sql. Existing events stay published.
begin;

alter table public.seminars add column status text not null default 'published'
  check (status in ('published', 'cancelled'));

drop policy "Organizers can publish their own seminars" on public.seminars;
create policy "Organizers can publish their own seminars" on public.seminars
  for insert to authenticated with check (
    organizer_id = (select auth.uid()) and starts_at > now() and status = 'published' and
    exists (select 1 from public.profiles where id = (select auth.uid()) and role in ('organizer', 'admin'))
  );

create function public.update_organizer_event(
  p_event_id uuid, p_title text, p_description text, p_organizer_name text,
  p_category text, p_location text, p_starts_at timestamptz, p_ends_at timestamptz, p_capacity integer
)
returns public.seminars language plpgsql security definer set search_path = '' as $$
declare
  v_event public.seminars;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role in ('organizer', 'admin')) then
    raise exception 'Please use an organizer account.';
  end if;
  select * into v_event from public.seminars where id = p_event_id and organizer_id = auth.uid() for update;
  if not found then raise exception 'You can only manage your own events.'; end if;
  if v_event.status <> 'published' or v_event.starts_at <= clock_timestamp() then
    raise exception 'Only upcoming published events can be edited.';
  end if;
  if p_starts_at <= clock_timestamp() then raise exception 'Choose a start time in the future.'; end if;
  if p_capacity < (select count(*) from public.registrations where seminar_id = p_event_id) then
    raise exception 'Capacity cannot be lower than the number of registered attendees.';
  end if;
  update public.seminars set title = btrim(p_title), description = btrim(p_description),
    organizer_name = btrim(p_organizer_name), category = p_category, location = btrim(p_location),
    starts_at = p_starts_at, ends_at = p_ends_at, capacity = p_capacity
    where id = p_event_id returning * into v_event;
  return v_event;
end;
$$;

create function public.cancel_organizer_event(p_event_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_event public.seminars;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role in ('organizer', 'admin')) then
    raise exception 'Please use an organizer account.';
  end if;
  select * into v_event from public.seminars where id = p_event_id and organizer_id = auth.uid() for update;
  if not found then raise exception 'You can only manage your own events.'; end if;
  if v_event.starts_at <= clock_timestamp() then raise exception 'Only upcoming events can be cancelled.'; end if;
  if v_event.status = 'cancelled' then raise exception 'This event is already cancelled.'; end if;
  update public.seminars set status = 'cancelled' where id = p_event_id;
end;
$$;

create function public.get_event_attendees(p_event_id uuid)
returns table (user_id uuid, first_name text, last_name text, email text, status text, registered_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.seminars s join public.profiles p on p.id = s.organizer_id
    where s.id = p_event_id and s.organizer_id = auth.uid() and p.role in ('organizer', 'admin')
  ) then raise exception 'You can only view attendees for your own events.'; end if;
  return query
    select r.user_id, p.first_name, p.last_name, u.email::text, p.status, r.created_at
    from public.registrations r join public.profiles p on p.id = r.user_id
    join auth.users u on u.id = r.user_id
    where r.seminar_id = p_event_id order by r.created_at, r.user_id;
end;
$$;

-- Cancellation and registration use the same event-row lock as edits.
create or replace function public.register_for_seminar(p_seminar_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_seminar public.seminars%rowtype;
begin
  if v_user is null then raise exception 'Please log in to register.'; end if;
  if not exists (select 1 from public.profiles where id = v_user and role = 'attendee') then
    raise exception 'Please use an attendee account to register.';
  end if;
  select * into v_seminar from public.seminars where id = p_seminar_id for update;
  if not found then raise exception 'This seminar is no longer available.'; end if;
  if v_seminar.status = 'cancelled' then raise exception 'This event has been cancelled.'; end if;
  if v_seminar.starts_at <= clock_timestamp() then raise exception 'Registration has closed for this seminar.'; end if;
  if exists (select 1 from public.registrations where seminar_id = p_seminar_id and user_id = v_user) then
    raise exception 'You are already registered for this seminar.';
  end if;
  if (select count(*) from public.registrations where seminar_id = p_seminar_id) >= v_seminar.capacity then
    raise exception 'This seminar is full.';
  end if;
  insert into public.registrations (seminar_id, user_id) values (p_seminar_id, v_user);
end;
$$;

revoke execute on function public.update_organizer_event(uuid,text,text,text,text,text,timestamptz,timestamptz,integer),
  public.cancel_organizer_event(uuid), public.get_event_attendees(uuid), public.register_for_seminar(uuid)
  from public, anon, authenticated;
grant execute on function public.update_organizer_event(uuid,text,text,text,text,text,timestamptz,timestamptz,integer),
  public.cancel_organizer_event(uuid), public.get_event_attendees(uuid), public.register_for_seminar(uuid) to authenticated;

commit;
