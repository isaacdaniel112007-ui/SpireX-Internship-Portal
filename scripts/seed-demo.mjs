/**
 * Demo Data Seeding Script for SpireX Foundation Internship Management Portal
 *
 * Clearly separates demo accounts (`[DEMO]`) from production data and provisions
 * real Supabase Auth users + normalized PostgreSQL records so end-to-end workflows
 * can be tested immediately after running SQL migrations.
 *
 * Usage:
 *   node scripts/seed-demo.mjs
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnv() {
  const envPath = resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) {
    throw new Error(".env.local not found. Copy .env.example to .env.local first.");
  }
  const lines = readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const val = trimmed.slice(idx + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnv();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey || url.includes("your-project-ref")) {
  throw new Error("Please set valid NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local");
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function ensureAuthUser({ email, password, fullName, phone, role }) {
  const { data: listData, error: listErr } = await supabase.auth.admin.listUsers({ perPage: 200 });
  if (listErr) throw listErr;
  const existing = listData.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (existing) {
    await supabase.from("profiles").upsert({
      id: existing.id,
      email,
      full_name: fullName,
      phone,
      role,
      is_active: true,
    });
    return existing.id;
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, role },
  });
  if (error) throw error;

  await supabase.from("profiles").upsert({
    id: data.user.id,
    email,
    full_name: fullName,
    phone,
    role,
    is_active: true,
  });

  return data.user.id;
}

async function main() {
  console.log("Seeding SpireX Foundation demo dataset...");

  const { data: internships } = await supabase.from("internships").select("*").limit(2);
  const primaryInternship = internships?.[0];
  if (!primaryInternship) {
    throw new Error("Run SQL migrations 001, 002, and 003 before running seed-demo.mjs.");
  }

  const adminId = await ensureAuthUser({
    email: "admin@spirexfoundation.org",
    password: "SpireX@Admin2026!",
    fullName: "Priya Nair [DEMO]",
    phone: "+91-9800000001",
    role: "admin",
  });

  const mentorProfileId = await ensureAuthUser({
    email: "mentor@spirexfoundation.org",
    password: "SpireX@Mentor2026!",
    fullName: "Rohan Kulkarni [DEMO]",
    phone: "+91-9800000002",
    role: "mentor",
  });

  const { data: mentorRow, error: mentorErr } = await supabase
    .from("mentors")
    .upsert(
      {
        profile_id: mentorProfileId,
        employee_code: "SPX-MNT-001",
        specialization: "Full-Stack Web Development",
        department: "Engineering Fellowship",
        bio: "Senior Full-Stack Architect mentoring Next.js and PostgreSQL cohorts.",
        max_students: 25,
        status: "active",
      },
      { onConflict: "profile_id" },
    )
    .select()
    .single();
  if (mentorErr) throw mentorErr;

  const demoStudents = [
    {
      email: "student1@spirexfoundation.org",
      fullName: "Ananya Sharma [DEMO]",
      phone: "+91-9800000101",
      college: "National Institute of Technology",
      department: "Computer Science",
      course: "B.Tech CSE",
    },
    {
      email: "student2@spirexfoundation.org",
      fullName: "Kabir Verma [DEMO]",
      phone: "+91-9800000102",
      college: "Pune Institute of Engineering",
      department: "Information Technology",
      course: "B.E. IT",
    },
  ];

  const today = new Date();
  const startDate = today.toISOString().slice(0, 10);
  const endDateObj = new Date(today.getTime() + 28 * 86400000);
  const endDate = endDateObj.toISOString().slice(0, 10);

  for (const s of demoStudents) {
    const profileId = await ensureAuthUser({
      email: s.email,
      password: "SpireX@Intern2026!",
      fullName: s.fullName,
      phone: s.phone,
      role: "student",
    });

    const { data: studentRow, error: studentErr } = await supabase
      .from("students")
      .upsert(
        {
          profile_id: profileId,
          internship_id: primaryInternship.id,
          college_name: s.college,
          department: s.department,
          course: s.course,
          domain: primaryInternship.domain,
          start_date: startDate,
          end_date: endDate,
          status: "active",
        },
        { onConflict: "profile_id" },
      )
      .select()
      .single();
    if (studentErr) throw studentErr;

    await supabase.from("mentor_students").upsert(
      {
        mentor_id: mentorRow.id,
        student_id: studentRow.id,
        assigned_by: adminId,
        is_active: true,
      },
      { onConflict: "student_id", ignoreDuplicates: true },
    );
  }

  const sampleTasks = [
    {
      task_number: 1,
      title: "[DEMO] Project Architecture & Git Workflow Setup",
      description: "Initialize repository structure, configure TypeScript strict mode, and document branching guidelines.",
      instructions: "1. Create a public GitHub repository.\n2. Initialize Next.js + TypeScript.\n3. Add README.md with setup steps.\n4. Submit repo URL and 2 screenshots.",
    },
    {
      task_number: 2,
      title: "[DEMO] Responsive SaaS Layout & Navigation Shell",
      description: "Build a clean mobile-first sidebar and topbar layout using Tailwind CSS.",
      instructions: "1. Implement collapsible sidebar.\n2. Add active route highlighting.\n3. Capture desktop and mobile screenshots.",
    },
    {
      task_number: 3,
      title: "[DEMO] PostgreSQL Schema & Row Level Security",
      description: "Design normalized tables with UUID keys and role-based RLS policies.",
      instructions: "1. Write SQL migration files.\n2. Verify RLS prevents cross-student access.\n3. Document ER diagram in README.",
    },
    {
      task_number: 4,
      title: "[DEMO] Form Validation with React Hook Form & Zod",
      description: "Create validated CRUD forms with server-side error handling.",
      instructions: "1. Implement Zod schemas.\n2. Connect to API route handlers.\n3. Show validation feedback states.",
    },
    {
      task_number: 5,
      title: "[DEMO] Analytics Dashboard with Recharts",
      description: "Render interactive completion and attendance charts from live database aggregates.",
      instructions: "1. Build responsive charts.\n2. Handle empty and loading states.\n3. Prepare Week 1 PPT after this task.",
    },
  ];

  for (const t of sampleTasks) {
    const deadline = new Date(today.getTime() + t.task_number * 2 * 86400000).toISOString();
    await supabase.from("tasks").upsert(
      {
        internship_id: primaryInternship.id,
        mentor_id: mentorRow.id,
        task_number: t.task_number,
        title: t.title,
        description: t.description,
        instructions: t.instructions,
        domain: primaryInternship.domain,
        deadline,
        is_published: true,
        published_at: new Date().toISOString(),
      },
      { onConflict: "mentor_id,task_number" },
    );
  }

  console.log("Demo seed completed successfully.");
  console.log("Demo credentials:");
  console.log("  Admin  : admin@spirexfoundation.org / SpireX@Admin2026!");
  console.log("  Mentor : mentor@spirexfoundation.org / SpireX@Mentor2026!");
  console.log("  Student: student1@spirexfoundation.org / SpireX@Intern2026!");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
