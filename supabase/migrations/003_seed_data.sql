-- ============================================================================
-- SpireX Foundation - Internship Management Portal
-- Migration 003: Default Settings & Sample Internship Programs
-- Note: User accounts (Admin, Mentors, Students) must be created via Supabase Auth
-- or the Admin Provisioning API / scripts/seed-demo.mjs so auth.users stays in sync.
-- ============================================================================

insert into public.internship_settings (
  organization_name,
  portal_title,
  default_required_tasks,
  tasks_per_ppt,
  min_attendance_percentage,
  max_file_size_mb,
  authorized_signatory_name,
  authorized_signatory_title,
  ai_assistant_enabled,
  auto_issue_certificates
)
select
  'SpireX Foundation',
  'Internship Management Portal',
  20,
  5,
  75.00,
  10,
  'Dr. Aarav Mehta',
  'Director of Engineering & Fellowships, SpireX Foundation',
  true,
  true
where not exists (select 1 from public.internship_settings);

insert into public.internships (
  title,
  domain,
  description,
  duration_weeks,
  required_tasks,
  tasks_per_ppt,
  min_attendance_percentage,
  start_date,
  end_date,
  status
)
select * from (
  values
    (
      'Full-Stack Web Engineering Cohort 2026',
      'Full-Stack Web Development',
      '4-week intensive production engineering internship covering Next.js, TypeScript, PostgreSQL, and Cloud Deployment.',
      4,
      20,
      5,
      75.00,
      current_date,
      (current_date + interval '28 days')::date,
      'active'
    ),
    (
      'Applied AI & Data Systems Cohort 2026',
      'AI & Data Science',
      '4-week applied machine learning, data pipelines, and evaluation systems internship.',
      4,
      20,
      5,
      75.00,
      current_date,
      (current_date + interval '28 days')::date,
      'active'
    )
) as v(title, domain, description, duration_weeks, required_tasks, tasks_per_ppt, min_attendance_percentage, start_date, end_date, status)
where not exists (select 1 from public.internships);
