-- Run once in the SQL Editor of your new Supabase project, before signing up.
begin;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'attendee' check (role in ('attendee', 'organizer', 'admin')),
  first_name text,
  last_name text,
  status text check (status in ('Student', 'Employed', 'Unemployed')),
  company_name text,
  representative_name text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

create policy "Read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, role, first_name, last_name, status, company_name, representative_name)
  values (
    new.id,
    case when new.raw_user_meta_data->>'role' = 'organizer' then 'organizer' else 'attendee' end,
    new.raw_user_meta_data->>'firstName',
    new.raw_user_meta_data->>'lastName',
    new.raw_user_meta_data->>'status',
    new.raw_user_meta_data->>'companyName',
    new.raw_user_meta_data->>'representativeName'
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute procedure public.handle_new_user();

commit;

-- Admin accounts must be promoted manually by a project owner in the SQL Editor:
-- update public.profiles set role = 'admin' where id = '<user UUID>';
-- Future seminar tables need their own RLS policies, using profiles.role for permissions.
