import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const settingsSchema = z.object({
  organizationName: z.string().trim().min(2).max(150),
  portalTitle: z.string().trim().min(2).max(150),
  defaultRequiredTasks: z.coerce.number().int().min(1).max(200),
  tasksPerPpt: z.coerce.number().int().min(1).max(30),
  minAttendancePercentage: z.coerce.number().min(0).max(100),
  maxFileSizeMb: z.coerce.number().int().min(1).max(50),
  authorizedSignatoryName: z.string().trim().min(2).max(120),
  authorizedSignatoryTitle: z.string().trim().min(2).max(150),
  aiAssistantEnabled: z.boolean(),
  autoIssueCertificates: z.boolean(),
});

export async function PATCH(request: Request) {
  const auth = await requireApiAuth(["admin"]);
  if ("error" in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid settings" },
      { status: 400 },
    );
  }

  const d = parsed.data;
  const { data: existing } = await auth.supabase
    .from("internship_settings")
    .select("id")
    .limit(1)
    .maybeSingle();

  const payload = {
    organization_name: d.organizationName,
    portal_title: d.portalTitle,
    default_required_tasks: d.defaultRequiredTasks,
    tasks_per_ppt: d.tasksPerPpt,
    min_attendance_percentage: d.minAttendancePercentage,
    max_file_size_mb: d.maxFileSizeMb,
    authorized_signatory_name: d.authorizedSignatoryName,
    authorized_signatory_title: d.authorizedSignatoryTitle,
    ai_assistant_enabled: d.aiAssistantEnabled,
    auto_issue_certificates: d.autoIssueCertificates,
  };

  if (existing) {
    const { error } = await auth.supabase
      .from("internship_settings")
      .update(payload)
      .eq("id", existing.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  } else {
    const { error } = await auth.supabase.from("internship_settings").insert(payload);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: "update_settings",
    entityType: "internship_settings",
  });

  return NextResponse.json({ ok: true });
}
