-- Step 2: Admin users and write policies for courses/exams

create table if not exists public.admin_users (
  email text primary key,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

-- Authenticated users can only check whether their own email is an admin
create policy "admin_users_self_read"
  on public.admin_users
  for select
  to authenticated
  using (email = (auth.jwt() ->> 'email'));

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where email = (auth.jwt() ->> 'email')
  );
$$;

-- Admins can insert, update, and delete (public read policies from step 1 remain)
create policy "courses_admin_insert"
  on public.courses
  for insert
  to authenticated
  with check (public.is_admin());

create policy "courses_admin_update"
  on public.courses
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "courses_admin_delete"
  on public.courses
  for delete
  to authenticated
  using (public.is_admin());

create policy "exams_admin_insert"
  on public.exams
  for insert
  to authenticated
  with check (public.is_admin());

create policy "exams_admin_update"
  on public.exams
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "exams_admin_delete"
  on public.exams
  for delete
  to authenticated
  using (public.is_admin());

-- Add your admin email after creating a user in Supabase Auth:
-- insert into public.admin_users (email) values ('you@example.com');
