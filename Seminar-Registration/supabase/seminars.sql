-- Run ONCE after schema.sql. This only adds the seminar flow to existing accounts.
begin;

create table public.seminars (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.profiles(id),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text not null check (char_length(btrim(description)) between 20 and 5000),
  organizer_name text not null check (char_length(btrim(organizer_name)) between 2 and 100),
  category text not null check (category in ('Technology', 'Business', 'Education', 'Personal development', 'Other')),
  location text not null check (char_length(btrim(location)) between 2 and 200),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity integer not null check (capacity between 1 and 100000),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table public.registrations (
  seminar_id uuid not null references public.seminars(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (seminar_id, user_id)
);
create index registrations_user_id_idx on public.registrations(user_id);
create index seminars_starts_at_idx on public.seminars(starts_at);
create index seminars_organizer_id_idx on public.seminars(organizer_id);

alter table public.seminars enable row level security;
alter table public.registrations enable row level security;
revoke all on public.seminars, public.registrations from anon, authenticated;
grant select on public.seminars to anon, authenticated;
grant insert on public.seminars to authenticated;
grant select on public.registrations to authenticated;

create policy "Anyone can browse seminars" on public.seminars
  for select to anon, authenticated using (true);
create policy "Organizers can publish their own seminars" on public.seminars
  for insert to authenticated with check (
    organizer_id = (select auth.uid()) and starts_at > now() and
    exists (select 1 from public.profiles where id = (select auth.uid()) and role in ('organizer', 'admin'))
  );
create policy "Users can read only their registrations" on public.registrations
  for select to authenticated using (user_id = (select auth.uid()));

-- Only aggregate counts are public; participant identities remain private.
create function public.get_seminar_availability()
returns table (seminar_id uuid, registered_count bigint)
language sql stable security definer set search_path = '' as $$
  select s.id, count(r.user_id) from public.seminars s
  left join public.registrations r on r.seminar_id = s.id group by s.id;
$$;
revoke execute on function public.get_seminar_availability() from public, anon, authenticated;
grant execute on function public.get_seminar_availability() to anon, authenticated;

-- Both mutations lock the seminar row. Concurrent requests cannot oversell seats.
-- No direct browser writes to registrations are granted.
create function public.register_for_seminar(p_seminar_id uuid)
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

create function public.cancel_seminar_registration(p_seminar_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_starts_at timestamptz;
begin
  if v_user is null then raise exception 'Please log in to cancel a registration.'; end if;
  select starts_at into v_starts_at from public.seminars where id = p_seminar_id for update;
  if not found then raise exception 'This seminar is no longer available.'; end if;
  if v_starts_at <= clock_timestamp() then raise exception 'You can only cancel before a seminar starts.'; end if;
  delete from public.registrations where seminar_id = p_seminar_id and user_id = v_user;
  if not found then raise exception 'You are not registered for this seminar.'; end if;
end;
$$;
revoke execute on function public.register_for_seminar(uuid), public.cancel_seminar_registration(uuid) from public, anon, authenticated;
grant execute on function public.register_for_seminar(uuid), public.cancel_seminar_registration(uuid) to authenticated;

commit;
