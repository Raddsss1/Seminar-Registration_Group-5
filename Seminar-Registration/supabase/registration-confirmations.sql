-- Run after event-attendance.sql. Safe to rerun. Existing active bookings get
-- a private ticket; cancellation deletes it and rebooking creates a new one.
begin;
alter table public.registrations add column if not exists ticket_token uuid not null default gen_random_uuid();
create unique index if not exists registrations_ticket_token_idx on public.registrations(ticket_token);

create table if not exists public.registration_email_jobs (
  id uuid primary key default gen_random_uuid(),
  seminar_id uuid not null references public.seminars(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  ticket_token uuid not null unique,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  lease_until timestamptz,
  lease_token uuid,
  payload jsonb
);
alter table public.registration_email_jobs enable row level security;
revoke all on public.registration_email_jobs from public, anon, authenticated;
alter table public.registration_email_jobs add column if not exists delivery_uncertain boolean not null default false;

create or replace function event_o_private.queue_registration_email()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.registration_email_jobs(seminar_id,user_id,ticket_token)
    values(new.seminar_id,new.user_id,new.ticket_token) on conflict(ticket_token) do nothing;
  return new;
end;
$$;
revoke execute on function event_o_private.queue_registration_email() from public, anon, authenticated;
drop trigger if exists event_o_registration_email on public.registrations;
create trigger event_o_registration_email after insert on public.registrations
  for each row execute function event_o_private.queue_registration_email();

insert into public.registration_email_jobs(seminar_id,user_id,ticket_token)
select r.seminar_id,r.user_id,r.ticket_token from public.registrations r
  join public.seminars s on s.id=r.seminar_id where s.status <> 'cancelled' and s.ends_at > now()
on conflict(ticket_token) do nothing;

create or replace function public.get_my_attendance_ticket(p_event_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_result jsonb;
begin
  if not public.event_o_account_active() or not exists(
    select 1 from public.profiles where id=auth.uid() and role='attendee'
  ) then raise exception 'Active attendee access required.' using errcode='42501'; end if;
  select jsonb_build_object('event_id',s.id,'title',s.title,'starts_at',s.starts_at,'ends_at',s.ends_at,
    'location',s.location,'event_status',s.status,'ticket_token',r.ticket_token,'attended_at',r.attended_at,
    'email_sent_at',j.sent_at)
  into v_result from public.registrations r join public.seminars s on s.id=r.seminar_id
    left join public.registration_email_jobs j on j.ticket_token=r.ticket_token
    where r.seminar_id=p_event_id and r.user_id=auth.uid();
  if v_result is null then raise exception 'You have no active registration for this event.'; end if;
  return v_result;
end;
$$;
revoke execute on function public.get_my_attendance_ticket(uuid) from public, anon, authenticated;
grant execute on function public.get_my_attendance_ticket(uuid) to authenticated;

create or replace function public.scan_event_attendance(p_event_id uuid,p_ticket_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_event public.seminars; v_registration public.registrations; v_name text; v_already boolean;
begin
  if not public.event_o_account_active() or not exists(
    select 1 from public.profiles where id=auth.uid() and role in ('organizer','admin')
  ) then raise exception 'Active organizer access required.' using errcode='42501'; end if;
  select * into v_event from public.seminars where id=p_event_id and organizer_id=auth.uid() for update;
  if not found then raise exception 'You can only check in attendees for your own event.' using errcode='42501'; end if;
  if v_event.status='cancelled' then raise exception 'This event is cancelled.'; end if;
  if v_event.ends_at <= clock_timestamp() then raise exception 'This event has ended. Use the attendance list for corrections.'; end if;
  select * into v_registration from public.registrations
    where seminar_id=p_event_id and ticket_token=p_ticket_token for update;
  if not found then raise exception 'This ticket is invalid or its registration was cancelled.'; end if;
  if not exists(select 1 from public.profiles where id=v_registration.user_id and is_active) then
    raise exception 'This attendee account is suspended.'; end if;
  v_already := v_registration.attended_at is not null;
  if not v_already then
    update public.registrations set attended_at=clock_timestamp(),attendance_recorded_at=clock_timestamp(),attendance_marked_by=auth.uid()
      where seminar_id=p_event_id and user_id=v_registration.user_id returning * into v_registration;
  end if;
  select concat_ws(' ',first_name,last_name) into v_name from public.profiles where id=v_registration.user_id;
  return jsonb_build_object('name',v_name,'already_checked_in',v_already,'attended_at',v_registration.attended_at);
end;
$$;
revoke execute on function public.scan_event_attendance(uuid,uuid) from public, anon, authenticated;
grant execute on function public.scan_event_attendance(uuid,uuid) to authenticated;

-- Only the email Edge Function can claim jobs. The caller's user ID comes from
-- verified Auth, never from an attendee-supplied recipient or account ID.
create or replace function public.claim_registration_email(p_job_id uuid default null,p_event_id uuid default null,p_user_id uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_job public.registration_email_jobs; v_payload jsonb; v_lease uuid;
begin
  if p_job_id is null and (p_event_id is null or p_user_id is null) then raise exception 'Registration is required.'; end if;
  select j.* into v_job from public.registration_email_jobs j join public.registrations r on r.ticket_token=j.ticket_token
    join public.seminars s on s.id=r.seminar_id join public.profiles p on p.id=r.user_id
    where ((p_job_id is not null and j.id=p_job_id) or (p_job_id is null and r.seminar_id=p_event_id and r.user_id=p_user_id))
      and s.status <> 'cancelled' and s.ends_at > clock_timestamp() and p.is_active and p.role='attendee'
    for update of j;
  if not found then return jsonb_build_object('status','unavailable'); end if;
  if v_job.sent_at is not null then return jsonb_build_object('status','already_sent'); end if;
  if v_job.lease_until > clock_timestamp() then return jsonb_build_object('status','pending'); end if;
  if v_job.delivery_uncertain then return jsonb_build_object('status','review_required'); end if;
  v_payload := v_job.payload;
  if v_payload is not null and not exists(select 1 from auth.users
    where id=v_job.user_id and email=v_payload->>'email' and email_confirmed_at is not null) then
    return jsonb_build_object('status','unavailable');
  end if;
  if v_payload is null then
    select jsonb_build_object('email',u.email,'name',concat_ws(' ',p.first_name,p.last_name),
      'title',s.title,'location',s.location,'starts_at',s.starts_at,'ends_at',s.ends_at,
      'event_id',s.id,'ticket_token',r.ticket_token)
      into v_payload from public.registrations r join public.seminars s on s.id=r.seminar_id
      join public.profiles p on p.id=r.user_id join auth.users u on u.id=r.user_id
      where r.ticket_token=v_job.ticket_token and u.email_confirmed_at is not null and u.email is not null;
    if v_payload is null then return jsonb_build_object('status','unavailable'); end if;
  end if;
  v_lease := gen_random_uuid();
  update public.registration_email_jobs set lease_until=clock_timestamp()+interval '5 minutes',lease_token=v_lease,payload=v_payload
    where id=v_job.id;
  return jsonb_build_object('status','send','job_id',v_job.id,'lease_token',v_lease,'payload',v_payload);
end;
$$;
revoke execute on function public.claim_registration_email(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.claim_registration_email(uuid,uuid,uuid) to service_role;

-- Mark the handoff before opening SMTP. If the worker disappears after Gmail
-- accepts the message, a later retry must not silently send a duplicate.
create or replace function public.begin_registration_email_smtp(p_job_id uuid,p_lease_token uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.registration_email_jobs set delivery_uncertain=true
    where id=p_job_id and lease_token=p_lease_token and lease_until > clock_timestamp()
      and sent_at is null and not delivery_uncertain;
  return found;
end;
$$;
revoke execute on function public.begin_registration_email_smtp(uuid,uuid) from public,anon,authenticated;
grant execute on function public.begin_registration_email_smtp(uuid,uuid) to service_role;

create or replace function public.finish_registration_email(p_job_id uuid,p_lease_token uuid,p_sent boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_sent is null then raise exception 'Result required.'; end if;
  update public.registration_email_jobs set sent_at=case when p_sent then clock_timestamp() else sent_at end,
    lease_until=null,lease_token=null,delivery_uncertain=false where id=p_job_id and lease_token=p_lease_token and sent_at is null;
  return found;
end;
$$;
revoke execute on function public.finish_registration_email(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.finish_registration_email(uuid,uuid,boolean) to service_role;
commit;
