-- Step 1: Core schema for courses and exams
-- Run this in the Supabase SQL Editor (Dashboard ? SQL ? New query)

create table if not exists public.courses (
  id text primary key,
  code text not null,
  title text not null,
  faculty text,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.exams (
  id text primary key,
  course_id text not null references public.courses (id) on delete cascade,
  year integer not null,
  semester text not null check (semester in ('spring', 'fall')),
  exam_file_url text not null,
  solution_file_url text,
  solution_files jsonb,
  solution_inline boolean not null default false,
  notes text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists exams_course_id_idx on public.exams (course_id);
create index if not exists exams_year_semester_idx on public.exams (year, semester);

alter table public.courses enable row level security;
alter table public.exams enable row level security;

-- Public read access (PDF URLs are public; admin writes come in a later step)
create policy "courses_public_read"
  on public.courses
  for select
  to anon, authenticated
  using (true);

create policy "exams_public_read"
  on public.exams
  for select
  to anon, authenticated
  using (true);
