-- ============================================================================
-- SpireX Foundation - Internship Management Portal
-- Migration 001: Core Normalized PostgreSQL Schema (21 Tables)
-- ============================================================================

create extension if not exists "pgcrypto";

-- Custom Enum Types
do $$ begin
  create type user_role as enum ('admin', 'mentor', 'student');
exception when duplicate_object then null; end $$;

do $$ begin
  create type account_status as enum ('active', 'inactive', 'completed', 'suspended');
exception when duplicate_object then null; end $$;

do $$ begin
  create type task_submission_status as enum (
    'not_submitted',
    'submitted',
    'under_review',
    'approved',
    'rejected',
    'resubmission_required'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type resource_kind as enum ('pdf', 'image', 'link');
exception when duplicate_object then null; end $$;

do $$ begin
  create type meeting_platform as enum ('google_meet', 'zoom', 'teams', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type meeting_status as enum ('scheduled', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type attendance_status as enum ('present', 'absent', 'late');
exception when duplicate_object then null; end $$;

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  phone text,
  avatar_url text,
  role user_role not null default 'student',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2. internships
create table if not exists public.internships (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  domain text not null,
  description text,
  duration_weeks integer not null default 4 check (duration_weeks > 0),
  required_tasks integer not null default 20 check (required_tasks > 0),
  tasks_per_ppt integer not null default 5 check (tasks_per_ppt > 0),
  min_attendance_percentage numeric(5,2) not null default 75.00 check (min_attendance_percentage >= 0 and min_attendance_percentage <= 100),
  start_date date not null,
  end_date date not null,
  status text not null default 'active' check (status in ('draft', 'active', 'completed', 'archived')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint internships_date_order check (end_date >= start_date)
);

-- 3. mentors
create table if not exists public.mentors (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  employee_code text not null unique,
  specialization text not null,
  department text,
  bio text,
  max_students integer not null default 25 check (max_students > 0),
  status account_status not null default 'active',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 4. students
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  intern_id text not null unique,
  internship_id uuid references public.internships(id) on delete set null,
  college_name text not null,
  department text not null,
  course text not null,
  domain text not null,
  start_date date not null,
  end_date date not null,
  status account_status not null default 'active',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint students_date_order check (end_date >= start_date)
);

-- 5. mentor_students
create table if not exists public.mentor_students (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references public.mentors(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  assigned_by uuid references public.profiles(id) on delete set null,
  is_active boolean not null default true,
  assigned_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists idx_mentor_students_one_active_mentor
  on public.mentor_students (student_id)
  where is_active = true;

-- 6. tasks
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  internship_id uuid references public.internships(id) on delete set null,
  mentor_id uuid not null references public.mentors(id) on delete cascade,
  task_number integer not null check (task_number > 0),
  title text not null,
  description text not null,
  instructions text not null,
  domain text not null,
  deadline timestamptz,
  is_published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint tasks_unique_mentor_number unique (mentor_id, task_number)
);

-- 7. task_resources
create table if not exists public.task_resources (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  resource_type resource_kind not null,
  title text not null,
  url_or_path text not null,
  storage_bucket text,
  file_size bigint,
  mime_type text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 8. task_assignments
create table if not exists public.task_assignments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  status task_submission_status not null default 'not_submitted',
  assigned_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint task_assignments_unique unique (task_id, student_id)
);

-- 9. submissions
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  task_assignment_id uuid not null references public.task_assignments(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  github_url text not null,
  comments text,
  status task_submission_status not null default 'submitted',
  attempt_number integer not null default 1 check (attempt_number > 0),
  submitted_at timestamptz not null default timezone('utc', now()),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 10. submission_files
create table if not exists public.submission_files (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  file_size bigint not null check (file_size > 0),
  mime_type text not null,
  display_order integer not null default 1 check (display_order in (1, 2)),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 11. submission_feedback
create table if not exists public.submission_feedback (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  decision text not null check (decision in ('approved', 'rejected', 'resubmission_required', 'under_review', 'comment')),
  comment text not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 12. submission_history
create table if not exists public.submission_history (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  previous_status task_submission_status,
  new_status task_submission_status not null,
  changed_by uuid not null references public.profiles(id) on delete cascade,
  note text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 13. meetings
create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references public.mentors(id) on delete cascade,
  internship_id uuid references public.internships(id) on delete set null,
  title text not null,
  description text,
  meeting_date date not null,
  start_time time not null,
  end_time time not null,
  platform meeting_platform not null default 'google_meet',
  meeting_link text not null,
  status meeting_status not null default 'scheduled',
  is_published boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint meetings_time_order check (end_time > start_time)
);

-- 14. attendance
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  status attendance_status not null default 'present',
  marked_by uuid not null references public.profiles(id) on delete cascade,
  marked_at timestamptz not null default timezone('utc', now()),
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint attendance_unique_meeting_student unique (meeting_id, student_id)
);

-- 15. ppt_submissions
create table if not exists public.ppt_submissions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  internship_id uuid references public.internships(id) on delete set null,
  week_number integer not null check (week_number > 0),
  task_range_start integer not null check (task_range_start > 0),
  task_range_end integer not null check (task_range_end >= task_range_start),
  file_name text not null,
  storage_path text not null,
  file_size bigint not null check (file_size > 0),
  mime_type text not null,
  status task_submission_status not null default 'submitted',
  attempt_number integer not null default 1 check (attempt_number > 0),
  submitted_at timestamptz not null default timezone('utc', now()),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint ppt_unique_student_week unique (student_id, week_number)
);

-- 16. ppt_feedback
create table if not exists public.ppt_feedback (
  id uuid primary key default gen_random_uuid(),
  ppt_submission_id uuid not null references public.ppt_submissions(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  decision text not null check (decision in ('approved', 'rejected', 'resubmission_required', 'under_review', 'comment')),
  comment text not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 17. certificates
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  certificate_code text not null unique,
  student_id uuid not null references public.students(id) on delete cascade,
  internship_id uuid references public.internships(id) on delete set null,
  student_name text not null,
  intern_id text not null,
  domain text not null,
  duration_text text not null,
  issue_date date not null default current_date,
  storage_path text,
  qr_verification_url text not null,
  is_revoked boolean not null default false,
  reissued_from uuid references public.certificates(id) on delete set null,
  issued_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists idx_certificates_one_active_per_student
  on public.certificates (student_id)
  where is_revoked = false;

-- 18. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  category text not null default 'general',
  link_url text,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 19. certificate_verifications
create table if not exists public.certificate_verifications (
  id uuid primary key default gen_random_uuid(),
  certificate_id uuid references public.certificates(id) on delete set null,
  certificate_code text not null,
  verified_at timestamptz not null default timezone('utc', now()),
  verifier_ip text,
  user_agent text,
  is_valid boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 20. audit_logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text not null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 21. internship_settings
create table if not exists public.internship_settings (
  id uuid primary key default gen_random_uuid(),
  organization_name text not null default 'SpireX Foundation',
  portal_title text not null default 'Internship Management Portal',
  default_required_tasks integer not null default 20 check (default_required_tasks > 0),
  tasks_per_ppt integer not null default 5 check (tasks_per_ppt > 0),
  min_attendance_percentage numeric(5,2) not null default 75.00 check (min_attendance_percentage >= 0 and min_attendance_percentage <= 100),
  max_file_size_mb integer not null default 10 check (max_file_size_mb > 0),
  authorized_signatory_name text not null default 'Director of Internships',
  authorized_signatory_title text not null default 'SpireX Foundation',
  signature_storage_path text,
  logo_storage_path text,
  ai_assistant_enabled boolean not null default true,
  auto_issue_certificates boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Performance Indexes
create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_students_internship_id on public.students(internship_id);
create index if not exists idx_students_status on public.students(status);
create index if not exists idx_mentor_students_mentor_id on public.mentor_students(mentor_id) where is_active = true;
create index if not exists idx_tasks_mentor_published on public.tasks(mentor_id, is_published);
create index if not exists idx_task_assignments_student on public.task_assignments(student_id, status);
create index if not exists idx_submissions_student_task on public.submissions(student_id, task_id);
create index if not exists idx_submissions_status on public.submissions(status);
create index if not exists idx_meetings_mentor_date on public.meetings(mentor_id, meeting_date);
create index if not exists idx_attendance_student on public.attendance(student_id);
create index if not exists idx_ppt_submissions_student on public.ppt_submissions(student_id, status);
create index if not exists idx_notifications_recipient_unread on public.notifications(recipient_id, is_read, created_at desc);
create index if not exists idx_audit_logs_created_at on public.audit_logs(created_at desc);

-- Attach updated_at triggers to all 21 tables
do $$
declare
  tbl text;
  tables text[] := array[
    'profiles', 'internships', 'mentors', 'students', 'mentor_students',
    'tasks', 'task_resources', 'task_assignments', 'submissions', 'submission_files',
    'submission_feedback', 'submission_history', 'meetings', 'attendance',
    'ppt_submissions', 'ppt_feedback', 'certificates', 'notifications',
    'certificate_verifications', 'audit_logs', 'internship_settings'
  ];
begin
  foreach tbl in array tables loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', tbl, tbl);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()', tbl, tbl);
  end loop;
end $$;

-- Automatically generate sequential Intern ID if not supplied (e.g. SPX-2026-0001)
create sequence if not exists public.intern_id_seq start 1001;

create or replace function public.assign_intern_id()
returns trigger
language plpgsql
as $$
begin
  if new.intern_id is null or btrim(new.intern_id) = '' then
    new.intern_id := 'SPX-' || to_char(current_date, 'YYYY') || '-' || lpad(nextval('public.intern_id_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_students_assign_intern_id on public.students;
create trigger trg_students_assign_intern_id
before insert on public.students
for each row execute function public.assign_intern_id();

-- Automatically fan out published tasks to assigned students
create or replace function public.sync_task_assignments_on_publish()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_published = true then
    insert into public.task_assignments (task_id, student_id, status)
    select new.id, ms.student_id, 'not_submitted'
    from public.mentor_students ms
    where ms.mentor_id = new.mentor_id and ms.is_active = true
    on conflict (task_id, student_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_tasks_sync_assignments on public.tasks;
create trigger trg_tasks_sync_assignments
after insert or update of is_published on public.tasks
for each row execute function public.sync_task_assignments_on_publish();
