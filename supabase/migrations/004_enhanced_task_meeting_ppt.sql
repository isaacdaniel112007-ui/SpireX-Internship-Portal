-- ============================================================================
-- SpireX Foundation - Internship Management Portal
-- Migration 004: Enhanced Task Allocation, Meeting Targeting & PPT Requirements
-- Safe to run on top of 001, 002, and 003.
-- ============================================================================

-- 1. Extend meeting_status enum with 'in_progress' for active conducted meetings
do $$ begin
  alter type meeting_status add value if not exists 'in_progress';
exception when duplicate_object then null; end $$;

-- 2. Enhance tasks table so both Admin and Mentor can create and allocate tasks
alter table public.tasks
  alter column mentor_id drop not null;

alter table public.tasks
  add column if not exists created_by uuid references public.profiles(id) on delete set null,
  add column if not exists audience_type text not null default 'all_assigned'
    check (audience_type in ('cohort', 'selected_students', 'all_assigned'));

alter table public.tasks
  drop constraint if exists tasks_unique_mentor_number;

create index if not exists idx_tasks_number on public.tasks(task_number);
create index if not exists idx_tasks_internship on public.tasks(internship_id);

-- Update auto-assignment trigger so explicit selected_students/cohort allocations are respected
create or replace function public.sync_task_assignments_on_publish()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_published = true and new.audience_type = 'all_assigned' and new.mentor_id is not null then
    insert into public.task_assignments (task_id, student_id, status)
    select new.id, ms.student_id, 'not_submitted'
    from public.mentor_students ms
    where ms.mentor_id = new.mentor_id and ms.is_active = true
    on conflict (task_id, student_id) do nothing;
  end if;
  return new;
end;
$$;

-- 3. Enhance meetings table & create meeting_participants
alter table public.meetings
  alter column mentor_id drop not null;

alter table public.meetings
  add column if not exists audience_type text not null default 'all_assigned'
    check (audience_type in ('cohort', 'selected_students', 'mentors', 'all_assigned', 'all_students'));

create table if not exists public.meeting_participants (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  student_id uuid references public.students(id) on delete cascade,
  mentor_id uuid references public.mentors(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint meeting_participant_target check (student_id is not null or mentor_id is not null)
);

create unique index if not exists idx_meeting_participants_student
  on public.meeting_participants(meeting_id, student_id)
  where student_id is not null;

create unique index if not exists idx_meeting_participants_mentor
  on public.meeting_participants(meeting_id, mentor_id)
  where mentor_id is not null;

-- 4. Create ppt_requirements, ppt_assignments, and ppt_history
create table if not exists public.ppt_requirements (
  id uuid primary key default gen_random_uuid(),
  internship_id uuid references public.internships(id) on delete set null,
  mentor_id uuid references public.mentors(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  week_number integer not null check (week_number > 0),
  task_range_start integer not null default 1 check (task_range_start > 0),
  task_range_end integer not null default 5 check (task_range_end >= task_range_start),
  title text not null,
  topic text not null,
  instructions text not null,
  deadline timestamptz,
  audience_type text not null default 'all_assigned'
    check (audience_type in ('cohort', 'selected_students', 'all_assigned', 'all_students')),
  is_published boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.ppt_assignments (
  id uuid primary key default gen_random_uuid(),
  ppt_requirement_id uuid not null references public.ppt_requirements(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  status task_submission_status not null default 'not_submitted',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint ppt_assignments_unique unique (ppt_requirement_id, student_id)
);

alter table public.ppt_submissions
  add column if not exists ppt_requirement_id uuid references public.ppt_requirements(id) on delete set null;

create table if not exists public.ppt_history (
  id uuid primary key default gen_random_uuid(),
  ppt_submission_id uuid not null references public.ppt_submissions(id) on delete cascade,
  previous_status task_submission_status,
  new_status task_submission_status not null,
  changed_by uuid not null references public.profiles(id) on delete cascade,
  note text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Updated_at triggers for new tables
do $$
declare
  tbl text;
  tables text[] := array['meeting_participants', 'ppt_requirements', 'ppt_assignments', 'ppt_history'];
begin
  foreach tbl in array tables loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', tbl, tbl);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()', tbl, tbl);
  end loop;
end $$;

-- 5. Enable RLS on new tables & refine policies for Admin/Mentor/Student scoping
alter table public.meeting_participants enable row level security;
alter table public.ppt_requirements enable row level security;
alter table public.ppt_assignments enable row level security;
alter table public.ppt_history enable row level security;

-- Update tasks select policy so students see tasks explicitly allocated via task_assignments too
drop policy if exists "tasks_select_authorized" on public.tasks;
create policy "tasks_select_authorized"
  on public.tasks for select
  using (
    public.is_admin()
    or mentor_id = public.current_mentor_id()
    or created_by = auth.uid()
    or (
      is_published = true
      and (
        exists (
          select 1 from public.task_assignments ta
          where ta.task_id = tasks.id and ta.student_id = public.current_student_id()
        )
        or (
          audience_type = 'all_assigned'
          and mentor_id is not null
          and exists (
            select 1 from public.mentor_students ms
            where ms.mentor_id = tasks.mentor_id
              and ms.student_id = public.current_student_id()
              and ms.is_active = true
          )
        )
      )
    )
  );

drop policy if exists "task_resources_select_authorized" on public.task_resources;
create policy "task_resources_select_authorized"
  on public.task_resources for select
  using (
    exists (
      select 1 from public.tasks t
      where t.id = task_resources.task_id
        and (
          public.is_admin()
          or t.mentor_id = public.current_mentor_id()
          or t.created_by = auth.uid()
          or (
            t.is_published = true
            and (
              exists (
                select 1 from public.task_assignments ta
                where ta.task_id = t.id and ta.student_id = public.current_student_id()
              )
              or (
                t.audience_type = 'all_assigned'
                and t.mentor_id is not null
                and exists (
                  select 1 from public.mentor_students ms
                  where ms.mentor_id = t.mentor_id
                    and ms.student_id = public.current_student_id()
                    and ms.is_active = true
                )
              )
            )
          )
        )
    )
  );

-- Update meetings select policy so students see meetings targeted to them or their cohort/mentor
drop policy if exists "meetings_select_authorized" on public.meetings;
create policy "meetings_select_authorized"
  on public.meetings for select
  using (
    public.is_admin()
    or mentor_id = public.current_mentor_id()
    or created_by = auth.uid()
    or exists (
      select 1 from public.meeting_participants mp
      where mp.meeting_id = meetings.id
        and (mp.student_id = public.current_student_id() or mp.mentor_id = public.current_mentor_id())
    )
    or (
      is_published = true
      and (
        audience_type = 'all_students'
        or (
          audience_type = 'all_assigned'
          and mentor_id is not null
          and exists (
            select 1 from public.mentor_students ms
            where ms.mentor_id = meetings.mentor_id
              and ms.student_id = public.current_student_id()
              and ms.is_active = true
          )
        )
        or (
          audience_type = 'cohort'
          and internship_id is not null
          and exists (
            select 1 from public.students s
            where s.id = public.current_student_id()
              and s.internship_id = meetings.internship_id
          )
        )
      )
    )
  );

-- meeting_participants policies
create policy "meeting_participants_select"
  on public.meeting_participants for select
  using (
    public.is_admin()
    or student_id = public.current_student_id()
    or mentor_id = public.current_mentor_id()
    or exists (
      select 1 from public.meetings m
      where m.id = meeting_participants.meeting_id and m.mentor_id = public.current_mentor_id()
    )
  );

create policy "meeting_participants_manage"
  on public.meeting_participants for all
  using (
    public.is_admin()
    or exists (
      select 1 from public.meetings m
      where m.id = meeting_participants.meeting_id and m.mentor_id = public.current_mentor_id()
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1 from public.meetings m
      where m.id = meeting_participants.meeting_id and m.mentor_id = public.current_mentor_id()
    )
  );

-- ppt_requirements policies
create policy "ppt_requirements_select"
  on public.ppt_requirements for select
  using (
    public.is_admin()
    or mentor_id = public.current_mentor_id()
    or created_by = auth.uid()
    or (
      is_published = true
      and (
        exists (
          select 1 from public.ppt_assignments pa
          where pa.ppt_requirement_id = ppt_requirements.id
            and pa.student_id = public.current_student_id()
        )
        or (
          audience_type = 'all_assigned'
          and mentor_id is not null
          and exists (
            select 1 from public.mentor_students ms
            where ms.mentor_id = ppt_requirements.mentor_id
              and ms.student_id = public.current_student_id()
              and ms.is_active = true
          )
        )
      )
    )
  );

create policy "ppt_requirements_manage"
  on public.ppt_requirements for all
  using (public.is_admin() or mentor_id = public.current_mentor_id())
  with check (public.is_admin() or mentor_id = public.current_mentor_id());

-- ppt_assignments policies
create policy "ppt_assignments_select"
  on public.ppt_assignments for select
  using (
    public.is_admin()
    or student_id = public.current_student_id()
    or public.is_mentor_of_student(student_id)
  );

create policy "ppt_assignments_manage"
  on public.ppt_assignments for all
  using (public.is_admin() or public.is_mentor_of_student(student_id))
  with check (public.is_admin() or public.is_mentor_of_student(student_id));

-- ppt_history policies
create policy "ppt_history_select"
  on public.ppt_history for select
  using (
    exists (
      select 1 from public.ppt_submissions p
      where p.id = ppt_history.ppt_submission_id
        and (
          public.is_admin()
          or p.student_id = public.current_student_id()
          or public.is_mentor_of_student(p.student_id)
        )
    )
  );

create policy "ppt_history_insert"
  on public.ppt_history for insert
  with check (
    public.is_admin()
    or exists (
      select 1 from public.ppt_submissions p
      where p.id = ppt_history.ppt_submission_id
        and (p.student_id = public.current_student_id() or public.is_mentor_of_student(p.student_id))
    )
  );
