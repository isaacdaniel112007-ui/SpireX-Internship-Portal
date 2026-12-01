import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { createInternshipSchema } from "@/lib/validation";
import { recordAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const auth = await requireApiAuth(["admin"]);
  if ("error" in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = createInternshipSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid internship program fields" },
      { status: 400 },
    );
  }

  const d = parsed.data;
  if (new Date(d.endDate) < new Date(d.startDate)) {
    return NextResponse.json(
      { error: "End date must be on or after start date." },
      { status: 400 },
    );
  }

  const { data, error } = await auth.supabase
    .from("internships")
    .insert({
      title: d.title,
      domain: d.domain,
      description: d.description || null,
      duration_weeks: d.durationWeeks,
      required_tasks: d.requiredTasks,
      tasks_per_ppt: d.tasksPerPpt,
      min_attendance_percentage: d.minAttendancePercentage,
      start_date: d.startDate,
      end_date: d.endDate,
      status: "active",
      created_by: auth.user.id,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: "create_internship",
    entityType: "internship",
    entityId: data.id,
    metadata: { title: d.title },
  });

  return NextResponse.json({ internship: data }, { status: 201 });
}

const patchSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["draft", "active", "completed", "archived"]).optional(),
  requiredTasks: z.coerce.number().int().min(1).max(200).optional(),
  tasksPerPpt: z.coerce.number().int().min(1).max(30).optional(),
  minAttendancePercentage: z.coerce.number().min(0).max(100).optional(),
});

export async function PATCH(request: Request) {
  const auth = await requireApiAuth(["admin"]);
  if ("error" in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  const d = parsed.data;
  const { error } = await auth.supabase
    .from("internships")
    .update({
      ...(d.status ? { status: d.status } : {}),
      ...(d.requiredTasks ? { required_tasks: d.requiredTasks } : {}),
      ...(d.tasksPerPpt ? { tasks_per_ppt: d.tasksPerPpt } : {}),
      ...(d.minAttendancePercentage !== undefined
        ? { min_attendance_percentage: d.minAttendancePercentage }
        : {}),
    })
    .eq("id", d.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
