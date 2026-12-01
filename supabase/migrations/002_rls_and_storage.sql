-- ============================================================================
-- SpireX Foundation - Internship Management Portal
-- Migration 002: Row Level Security (RLS) Policies & Storage Buckets
-- ============================================================================

-- Helper functions for RLS (security definer so policies avoid recursive lookups)
create or replace function public.current_user_role()
returns user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() limit 1;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active = true
  );
$$;

create or replace function public.current_mentor_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.mentors where profile_id = auth.uid() limit 1;
$$;

create or replace function public.current_student_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.students where profile_id = auth.uid() limit 1;
$$;

create or replace function public.is_mentor_of_student(target_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.mentor_students ms
    join public.mentors m on m.id = ms.mentor_id
    where m.profile_id = auth.uid()
      and ms.student_id = target_student_id
      and ms.is_active = true
  );
$$;

-- Enable RLS on all 21 tables
alter table public.profiles enable row level security;
alter table public.internships enable row level security;
alter table public.mentors enable row level security;
alter table public.students enable row level security;
alter table public.mentor_students enable row level security;
alter table public.tasks enable row level security;
alter table public.task_resources enable row level security;
alter table public.task_assignments enable row level security;
alter table public.submissions enable row level security;
alter table public.submission_files enable row level security;
alter table public.submission_feedback enable row level security;
alter table public.submission_history enable row level security;
alter table public.meetings enable row level security;
alter table public.attendance enable row level security;
alter table public.ppt_submissions enable row level security;
alter table public.ppt_feedback enable row level security;
alter table public.certificates enable row level security;
alter table public.notifications enable row level security;
alter table public.certificate_verifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.internship_settings enable row level security;

-- 1. profiles
create policy "profiles_select_self_or_admin_or_assigned"
  on public.profiles for select
  using (
    id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.students s
      where s.profile_id = profiles.id and public.is_mentor_of_student(s.id)
    )
    or exists (
      select 1 from public.mentors m
      join public.mentor_students ms on ms.mentor_id = m.id
      join public.students s on s.id = ms.student_id
      where m.profile_id = profiles.id and s.profile_id = auth.uid() and ms.is_active = true
    )
  );

create policy "profiles_update_self_or_admin"
  on public.profiles for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

create policy "profiles_admin_insert_delete"
  on public.profiles for all
  using (public.is_admin())
  with check (public.is_admin());

-- 2. internships
create policy "internships_authenticated_read"
  on public.internships for select
  using (auth.uid() is not null);

create policy "internships_admin_manage"
  on public.internships for all
  using (public.is_admin())
  with check (public.is_admin());

-- 3. mentors
create policy "mentors_select_authorized"
  on public.mentors for select
  using (
    public.is_admin()
    or profile_id = auth.uid()
    or exists (
      select 1 from public.mentor_students ms
      where ms.mentor_id = mentors.id
        and ms.student_id = public.current_student_id()
        and ms.is_active = true
    )
  );

create policy "mentors_admin_manage"
  on public.mentors for all
  using (public.is_admin())
  with check (public.is_admin());

-- 4. students
create policy "students_select_authorized"
  on public.students for select
  using (
    public.is_admin()
    or profile_id = auth.uid()
    or public.is_mentor_of_student(id)
  );

create policy "students_admin_manage"
  on public.students for all
  using (public.is_admin())
  with check (public.is_admin());

-- 5. mentor_students
create policy "mentor_students_select_authorized"
  on public.mentor_students for select
  using (
    public.is_admin()
    or mentor_id = public.current_mentor_id()
    or student_id = public.current_student_id()
  );

create policy "mentor_students_admin_manage"
  on public.mentor_students for all
  using (public.is_admin())
  with check (public.is_admin());

-- 6. tasks
create policy "tasks_select_authorized"
  on public.tasks for select
  using (
    public.is_admin()
    or mentor_id = public.current_mentor_id()
    or (
      is_published = true
      and exists (
        select 1 from public.mentor_students ms
        where ms.mentor_id = tasks.mentor_id
          and ms.student_id = public.current_student_id()
          and ms.is_active = true
      )
    )
  );

create policy "tasks_mentor_or_admin_manage"
  on public.tasks for all
  using (public.is_admin() or mentor_id = public.current_mentor_id())
  with check (public.is_admin() or mentor_id = public.current_mentor_id());

-- 7. task_resources
create policy "task_resources_select_authorized"
  on public.task_resources for select
  using (
    exists (
      select 1 from public.tasks t
      where t.id = task_resources.task_id
        and (
          public.is_admin()
          or t.mentor_id = public.current_mentor_id()
          or (
            t.is_published = true
            and exists (
              select 1 from public.mentor_students ms
              where ms.mentor_id = t.mentor_id
                and ms.student_id = public.current_student_id()
                and ms.is_active = true
            )
          )
        )
    )
  );

create policy "task_resources_mentor_or_admin_manage"
  on public.task_resources for all
  using (
    public.is_admin()
    or exists (
      select 1 from public.tasks t
      where t.id = task_resources.task_id and t.mentor_id = public.current_mentor_id()
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1 from public.tasks t
      where t.id = task_resources.task_id and t.mentor_id = public.current_mentor_id()
    )
  );

-- 8. task_assignments
create policy "task_assignments_select_authorized"
  on public.task_assignments for select
  using (
    public.is_admin()
    or student_id = public.current_student_id()
    or public.is_mentor_of_student(student_id)
  );

create policy "task_assignments_manage_authorized"
  on public.task_assignments for all
  using (
    public.is_admin()
    or public.is_mentor_of_student(student_id)
  )
  with check (
    public.is_admin()
    or public.is_mentor_of_student(student_id)
  );

-- 9. submissions
create policy "submissions_select_authorized"
  on public.submissions for select
  using (
    public.is_admin()
    or student_id = public.current_student_id()
    or public.is_mentor_of_student(student_id)
  );

create policy "submissions_student_insert"
  on public.submissions for insert
  with check (
    public.is_admin()
    or student_id = public.current_student_id()
  );

create policy "submissions_update_authorized"
  on public.submissions for update
  using (
    public.is_admin()
    or public.is_mentor_of_student(student_id)
    or (student_id = public.current_student_id() and status in ('submitted', 'resubmission_required', 'rejected'))
  )
  with check (
    public.is_admin()
    or public.is_mentor_of_student(student_id)
    or student_id = public.current_student_id()
  );

-- 10. submission_files
create policy "submission_files_select_authorized"
  on public.submission_files for select
  using (
    exists (
      select 1 from public.submissions s
      where s.id = submission_files.submission_id
        and (public.is_admin() or s.student_id = public.current_student_id() or public.is_mentor_of_student(s.student_id))
    )
  );

create policy "submission_files_student_manage"
  on public.submission_files for all
  using (
    public.is_admin()
    or exists (
      select 1 from public.submissions s
      where s.id = submission_files.submission_id and s.student_id = public.current_student_id()
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1 from public.submissions s
      where s.id = submission_files.submission_id and s.student_id = public.current_student_id()
    )
  );

-- 11. submission_feedback
create policy "submission_feedback_select_authorized"
  on public.submission_feedback for select
  using (
    exists (
      select 1 from public.submissions s
      where s.id = submission_feedback.submission_id
        and (public.is_admin() or s.student_id = public.current_student_id() or public.is_mentor_of_student(s.student_id))
    )
  );

create policy "submission_feedback_mentor_or_admin_insert"
  on public.submission_feedback for insert
  with check (
    public.is_admin()
    or exists (
      select 1 from public.submissions s
      where s.id = submission_feedback.submission_id and public.is_mentor_of_student(s.student_id)
    )
  );

-- 12. submission_history
create policy "submission_history_select_authorized"
  on public.submission_history for select
  using (
    exists (
      select 1 from public.submissions s
      where s.id = submission_history.submission_id
        and (public.is_admin() or s.student_id = public.current_student_id() or public.is_mentor_of_student(s.student_id))
    )
  );

create policy "submission_history_insert_authorized"
  on public.submission_history for insert
  with check (
    public.is_admin()
    or exists (
      select 1 from public.submissions s
      where s.id = submission_history.submission_id
        and (s.student_id = public.current_student_id() or public.is_mentor_of_student(s.student_id))
    )
  );

-- 13. meetings
create policy "meetings_select_authorized"
  on public.meetings for select
  using (
    public.is_admin()
    or mentor_id = public.current_mentor_id()
    or (
      is_published = true
      and exists (
        select 1 from public.mentor_students ms
        where ms.mentor_id = meetings.mentor_id
          and ms.student_id = public.current_student_id()
          and ms.is_active = true
      )
    )
  );

create policy "meetings_mentor_or_admin_manage"
  on public.meetings for all
  using (public.is_admin() or mentor_id = public.current_mentor_id())
  with check (public.is_admin() or mentor_id = public.current_mentor_id());

-- 14. attendance
create policy "attendance_select_authorized"
  on public.attendance for select
  using (
    public.is_admin()
    or student_id = public.current_student_id()
    or public.is_mentor_of_student(student_id)
  );

create policy "attendance_mentor_or_admin_manage"
  on public.attendance for all
  using (public.is_admin() or public.is_mentor_of_student(student_id))
  with check (public.is_admin() or public.is_mentor_of_student(student_id));

-- 15. ppt_submissions
create policy "ppt_submissions_select_authorized"
  on public.ppt_submissions for select
  using (
    public.is_admin()
    or student_id = public.current_student_id()
    or public.is_mentor_of_student(student_id)
  );

create policy "ppt_submissions_student_insert_update"
  on public.ppt_submissions for insert
  with check (public.is_admin() or student_id = public.current_student_id());

create policy "ppt_submissions_update_authorized"
  on public.ppt_submissions for update
  using (
    public.is_admin()
    or public.is_mentor_of_student(student_id)
    or (student_id = public.current_student_id() and status in ('submitted', 'resubmission_required', 'rejected'))
  )
  with check (
    public.is_admin()
    or public.is_mentor_of_student(student_id)
    or student_id = public.current_student_id()
  );

-- 16. ppt_feedback
create policy "ppt_feedback_select_authorized"
  on public.ppt_feedback for select
  using (
    exists (
      select 1 from public.ppt_submissions p
      where p.id = ppt_feedback.ppt_submission_id
        and (public.is_admin() or p.student_id = public.current_student_id() or public.is_mentor_of_student(p.student_id))
    )
  );

create policy "ppt_feedback_mentor_or_admin_insert"
  on public.ppt_feedback for insert
  with check (
    public.is_admin()
    or exists (
      select 1 from public.ppt_submissions p
      where p.id = ppt_feedback.ppt_submission_id and public.is_mentor_of_student(p.student_id)
    )
  );

-- 17. certificates (public verification reads only non-revoked basics via server API; authenticated select restricted)
create policy "certificates_select_authorized"
  on public.certificates for select
  using (
    public.is_admin()
    or student_id = public.current_student_id()
    or public.is_mentor_of_student(student_id)
  );

create policy "certificates_admin_manage"
  on public.certificates for all
  using (public.is_admin())
  with check (public.is_admin());

-- 18. notifications
create policy "notifications_select_own"
  on public.notifications for select
  using (recipient_id = auth.uid() or public.is_admin());

create policy "notifications_update_own"
  on public.notifications for update
  using (recipient_id = auth.uid() or public.is_admin())
  with check (recipient_id = auth.uid() or public.is_admin());

create policy "notifications_insert_authenticated"
  on public.notifications for insert
  with check (auth.uid() is not null);

-- 19. certificate_verifications
create policy "certificate_verifications_admin_select"
  on public.certificate_verifications for select
  using (public.is_admin());

create policy "certificate_verifications_insert_any"
  on public.certificate_verifications for insert
  with check (true);

-- 20. audit_logs
create policy "audit_logs_admin_select"
  on public.audit_logs for select
  using (public.is_admin());

create policy "audit_logs_authenticated_insert"
  on public.audit_logs for insert
  with check (auth.uid() is not null);

-- 21. internship_settings
create policy "internship_settings_authenticated_read"
  on public.internship_settings for select
  using (auth.uid() is not null);

create policy "internship_settings_admin_manage"
  on public.internship_settings for all
  using (public.is_admin())
  with check (public.is_admin());

-- ============================================================================
-- Storage Buckets & Policies
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('task-resources', 'task-resources', false, 15728640, array['application/pdf', 'image/png', 'image/jpeg', 'image/webp']),
  ('submission-screenshots', 'submission-screenshots', false, 10485760, array['image/png', 'image/jpeg', 'image/webp']),
  ('ppt-files', 'ppt-files', false, 26214400, array['application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation']),
  ('certificates', 'certificates', false, 10485760, array['application/pdf']),
  ('branding-assets', 'branding-assets', false, 5242880, array['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'])
on conflict (id) do nothing;

-- Storage RLS Policies (bucket-scoped access via authenticated users; sensitive downloads use signed URLs)
create policy "storage_task_resources_read"
  on storage.objects for select
  using (bucket_id = 'task-resources' and auth.uid() is not null);

create policy "storage_task_resources_write"
  on storage.objects for insert
  with check (bucket_id = 'task-resources' and public.current_user_role() in ('admin', 'mentor'));

create policy "storage_submission_screenshots_read"
  on storage.objects for select
  using (bucket_id = 'submission-screenshots' and auth.uid() is not null);

create policy "storage_submission_screenshots_write"
  on storage.objects for insert
  with check (bucket_id = 'submission-screenshots' and auth.uid() is not null);

create policy "storage_ppt_files_read"
  on storage.objects for select
  using (bucket_id = 'ppt-files' and auth.uid() is not null);

create policy "storage_ppt_files_write"
  on storage.objects for insert
  with check (bucket_id = 'ppt-files' and auth.uid() is not null);

create policy "storage_certificates_read"
  on storage.objects for select
  using (bucket_id = 'certificates' and auth.uid() is not null);

create policy "storage_certificates_write"
  on storage.objects for insert
  with check (bucket_id = 'certificates' and public.is_admin());

create policy "storage_branding_read"
  on storage.objects for select
  using (bucket_id = 'branding-assets' and auth.uid() is not null);

create policy "storage_branding_write"
  on storage.objects for insert
  with check (bucket_id = 'branding-assets' and public.is_admin());
