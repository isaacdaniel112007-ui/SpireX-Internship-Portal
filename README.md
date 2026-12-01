# SpireX Foundation – Internship Management Portal

A full-stack, role-based SaaS platform built with **Next.js (App Router, React, TypeScript)**, **Tailwind CSS**, **Recharts**, and **Supabase (PostgreSQL, Auth, Storage, Row Level Security)** to centralize daily internship tasks, GitHub & screenshot submissions, mentor verification, weekly PPT reviews, meeting attendance, and QR-verifiable PDF certificates.

---

## Architecture & Modules

- **Public Pages**
  - `/login` — SpireX Foundation branded sign-in
  - `/forgot-password` & `/reset-password` — Supabase password reset flow
  - `/verify` & `/verify/[code]` — Public QR & Certificate ID verification portal
- **Admin Portal (`/admin`)**
  - Dashboard with 10 KPI cards & 5 interactive Recharts analytics charts
  - Student Management (`/admin/students`, `/admin/students/[id]`) with automatic `SPX-YYYY-XXXX` Intern ID generation
  - Mentor Management (`/admin/mentors`)
  - Internship Programs (`/admin/internships`)
  - Mentor Allocation (`/admin/allocations`) with automatic task assignment sync
  - Task, Submission, PPT, Meeting, Attendance overviews
  - Certificates & Eligibility (`/admin/certificates`) with PDF generation & reissue
  - Reports (`/admin/reports`) with CSV & Print/PDF export
  - Global Portal Settings (`/admin/settings`)
- **Mentor Portal (`/mentor`)**
  - Mentor Dashboard (`/mentor`)
  - My Assigned Students & Detail views (`/mentor/students`)
  - Create & Manage Sequential Daily Tasks with PDF/image uploads (`/mentor/tasks/create`, `/mentor/tasks`)
  - Task Submission Verification (`/mentor/submissions`) with Approve / Reject / Request Resubmission & feedback history
  - Weekly PPT Verification (`/mentor/ppts`)
  - Meetings & Manual Attendance Recording (`/mentor/meetings`, `/mentor/attendance`)
  - Student Progress Matrix (`/mentor/progress`)
- **Student / Intern Portal (`/student`)**
  - Student Dashboard (`/student`) with 9 KPI cards & optional AI Study Assistant
  - Daily Tasks & Reference Material Downloads (`/student/tasks`, `/student/tasks/[id]`)
  - GitHub Repository URL + Screenshot Submissions & Resubmissions (`/student/submissions`)
  - Weekly PPT Uploads after every 5 tasks (`/student/ppts`)
  - Meetings & Verified Attendance (`/student/meetings`, `/student/attendance`)
  - Progress Tracker (`/student/progress`)
  - Automatic Certificate Eligibility & PDF Download (`/student/certificate`)

---

## Local Setup & Supabase Configuration

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Update `.env.local` with your Supabase project credentials (found in **Supabase Dashboard → Project Settings → API**):

- `NEXT_PUBLIC_APP_URL` — e.g. `http://localhost:3000` (or your production domain)
- `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase Project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Your Supabase `anon` public key
- `SUPABASE_SERVICE_ROLE_KEY` — Your Supabase `service_role` key (**server-side only; never expose in browser code**)
- `AI_API_KEY`, `AI_API_BASE_URL`, `AI_MODEL` — Optional server-side LLM key for the Student Study Assistant

### 3. Run Database Migrations & Storage Setup

In your **Supabase Dashboard → SQL Editor**, execute the migration scripts in order:

1. [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) — Creates all 21 normalized PostgreSQL tables, indexes, triggers, and `SPX-YYYY-XXXX` Intern ID generator.
2. [`supabase/migrations/002_rls_and_storage.sql`](supabase/migrations/002_rls_and_storage.sql) — Enables Row Level Security (RLS) across all 21 tables, creates role helper functions, and creates private Storage buckets (`task-resources`, `submission-screenshots`, `ppt-files`, `certificates`, `branding-assets`).
3. [`supabase/migrations/003_seed_data.sql`](supabase/migrations/003_seed_data.sql) — Inserts default `internship_settings` and initial active internship cohorts.
4. [`supabase/migrations/004_enhanced_task_meeting_ppt.sql`](supabase/migrations/004_enhanced_task_meeting_ppt.sql) — Adds Admin/Mentor flexible task & meeting audience targeting (`meeting_participants`), weekly `ppt_requirements`, `ppt_assignments`, `ppt_history`, and updated RLS policies.

### 4. Seed Demo Accounts (Optional for Testing)

With `.env.local` configured, run the demo provisioning script to create labeled `[DEMO]` Admin, Mentor, and Student users plus 5 sample tasks:

```bash
node scripts/seed-demo.mjs
```

Demo accounts created by the script:
- **Admin**: `admin@spirexfoundation.org` / `SpireX@Admin2026!`
- **Mentor**: `mentor@spirexfoundation.org` / `SpireX@Mentor2026!`
- **Student**: `student1@spirexfoundation.org` / `SpireX@Intern2026!`

### 5. Run Locally & Verify

```bash
npm run typecheck
npm test
npm run lint
npm run build
npm run dev
```

Open `http://localhost:3000`.

---

## Production Deployment (Vercel + Supabase)

1. Push the repository to GitHub.
2. Import the project in **Vercel**.
3. Configure all environment variables from `.env.example` in Vercel Project Settings (`NEXT_PUBLIC_APP_URL` set to your `https://` deployment URL).
4. In Supabase **Authentication → URL Configuration**, add your production domain to **Site URL** and **Redirect URLs** (`https://your-domain.com/reset-password`).
5. Deploy!
