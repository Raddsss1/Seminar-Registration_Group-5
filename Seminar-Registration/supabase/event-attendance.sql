-- Run after admin-dashboard.sql. Safe to rerun; preserves existing bookings.
begin;

alter table public.seminars add column if not exists attendance_tracking_from timestamptz not null default now();
alter table public.registrations add column if not exists attended_at timestamptz;
alter table public.registrations add column if not exists attendance_recorded_at timestamptz;
alter table public.registrations add column if not exists attendance_marked_by uuid references public.profiles(id) on delete set null;

-- Keep cancellation history separately so existing seat counts and rebooking
-- continue to use active registrations only.
create table if not exists public.registration_cancellations (
  id uuid primary key default gen_random_uuid(),
  seminar_id uuid not null references public.seminars(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  registered_at timestamptz not null,
  cancelled_at timestamptz not null default clock_timestamp()
);
create index if not exists registration_cancellations_event_idx
  on public.registration_cancellations(seminar_id, user_id, cancelled_at desc);
alter table public.registration_cancellations enable row level security;
revoke all on public.registration_cancellations from public, anon, authenticated;
drop trigger if exists event_o_active_cancellation_write on public.registration_cancellations;
create trigger event_o_active_cancellation_write before insert or update or delete on public.registration_cancellations
  for each row execute function event_o_private.require_active_actor();

create or replace function public.cancel_seminar_registration(p_seminar_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_start timestamptz;
begin
  if not public.event_o_account_active() or not exists (
    select 1 from public.profiles where id = v_user and role = 'attendee'
  ) then raise exception 'Please use an active attendee account.' using errcode = '42501'; end if;
  select starts_at into v_start from public.seminars where id = p_seminar_id for update;
  if not found then raise exception 'This seminar is no longer available.'; end if;
  if v_start <= clock_timestamp() then raise exception 'You can only cancel before a seminar starts.'; end if;
  insert into public.registration_cancellations(seminar_id, user_id, registered_at)
    select seminar_id, user_id, created_at from public.registrations
      where seminar_id = p_seminar_id and user_id = v_user;
  if not found then raise exception 'You are not registered for this seminar.'; end if;
  delete from public.registrations where seminar_id = p_seminar_id and user_id = v_user;
end;
$$;
revoke execute on function public.cancel_seminar_registration(uuid) from public, anon, authenticated;
grant execute on function public.cancel_seminar_registration(uuid) to authenticated;

create or replace function public.mark_event_attendance(p_event_id uuid, p_user_id uuid, p_attended boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_event public.seminars;
begin
  if not public.event_o_account_active() or not exists (
    select 1 from public.profiles where id = auth.uid() and role in ('organizer', 'admin')
  ) then raise exception 'Active organizer access required.' using errcode = '42501'; end if;
  select * into v_event from public.seminars
    where id = p_event_id and organizer_id = auth.uid() for update;
  if not found then raise exception 'You can only mark attendance for your own events.' using errcode = '42501'; end if;
  if v_event.status = 'cancelled' then raise exception 'Attendance cannot be marked for a cancelled event.'; end if;
  if v_event.starts_at > clock_timestamp() then raise exception 'Attendance opens when the event starts.'; end if;
  if p_attended is null then raise exception 'Choose an attendance status.'; end if;
  update public.registrations set
    attended_at = case when p_attended then coalesce(attended_at, clock_timestamp()) else null end,
    attendance_recorded_at = clock_timestamp(), attendance_marked_by = auth.uid()
    where seminar_id = p_event_id and user_id = p_user_id;
  if not found then raise exception 'This attendee has no active registration.'; end if;
end;
$$;
revoke execute on function public.mark_event_attendance(uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.mark_event_attendance(uuid,uuid,boolean) to authenticated;

create or replace function public.get_event_attendance_report(p_event_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_event public.seminars; v_now timestamptz := clock_timestamp(); v_result jsonb;
begin
  if not public.event_o_account_active() or not exists (
    select 1 from public.profiles where id = auth.uid() and role in ('organizer', 'admin')
  ) then raise exception 'Active organizer access required.' using errcode = '42501'; end if;
  select * into v_event from public.seminars where id = p_event_id and organizer_id = auth.uid();
  if not found then raise exception 'You can only view attendance for your own events.' using errcode = '42501'; end if;
  with latest_cancellations as (
    select distinct on (c.user_id) c.user_id, c.registered_at, c.cancelled_at
      from public.registration_cancellations c
      where c.seminar_id = p_event_id and not exists (
        select 1 from public.registrations r where r.seminar_id = p_event_id and r.user_id = c.user_id
      ) order by c.user_id, c.cancelled_at desc, c.id desc
  ), participants as (
    select r.user_id, r.created_at as registered_at, null::timestamptz as cancelled_at, r.attended_at,
      case when v_event.status = 'cancelled' then 'event_cancelled'
        when r.attended_at is not null then 'attended'
        when v_event.ends_at <= v_now then
          case when v_event.ends_at > v_event.attendance_tracking_from or r.attendance_recorded_at is not null
            then 'no_show' else 'not_recorded' end
        else 'registered' end as attendance_status
      from public.registrations r where r.seminar_id = p_event_id
    union all
    select c.user_id, c.registered_at, c.cancelled_at, null::timestamptz, 'cancelled'
      from latest_cancellations c
  ), directory as (
    select a.*, p.first_name, p.last_name, p.status as employment_status, u.email::text
      from participants a join public.profiles p on p.id = a.user_id join auth.users u on u.id = a.user_id
  ) select jsonb_build_object(
    'server_time', v_now,
    'event_state', case when v_event.status = 'cancelled' then 'cancelled'
      when v_event.ends_at <= v_now then 'done' when v_event.starts_at <= v_now then 'in_progress' else 'upcoming' end,
    'tracking_started_at', v_event.attendance_tracking_from,
    'counts', jsonb_build_object(
      'registered', (select count(*) from directory where attendance_status <> 'cancelled'),
      'attended', (select count(*) from directory where attendance_status = 'attended'),
      'cancelled', (select count(*) from directory where attendance_status = 'cancelled'),
      'no_show', (select count(*) from directory where attendance_status = 'no_show'),
      'not_recorded', (select count(*) from directory where attendance_status = 'not_recorded')
    ),
    'rows', coalesce((select jsonb_agg(to_jsonb(d) order by d.registered_at, d.user_id) from directory d), '[]'::jsonb),
    'cancellation_history', coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id, 'user_id', c.user_id, 'first_name', p.first_name, 'last_name', p.last_name,
      'email', u.email::text, 'cancelled_at', c.cancelled_at,
      'rebooked', exists(select 1 from public.registrations r where r.seminar_id = p_event_id and r.user_id = c.user_id)
    ) order by c.cancelled_at desc, c.id) from public.registration_cancellations c
      join public.profiles p on p.id = c.user_id join auth.users u on u.id = c.user_id
      where c.seminar_id = p_event_id), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;
revoke execute on function public.get_event_attendance_report(uuid) from public, anon, authenticated;
grant execute on function public.get_event_attendance_report(uuid) to authenticated;

commit;
