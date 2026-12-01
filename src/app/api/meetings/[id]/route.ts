import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const patchMeetingSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().max(1000).optional().nullable(),
  meetingDate: z.string().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  platform: z.enum(["google_meet", "zoom", "teams", "other"]).optional(),
  meetingLink: z.string().trim().url().optional(),
  status: z.enum(["scheduled", "in_progress", "completed", "cancelled"]).optional(),
  isPublished: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth(["admin", "mentor"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = patchMeetingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid meeting update" },
      { status: 400 },
    );
  }

  const d = parsed.data;
  if (d.startTime && d.endTime && d.endTime <= d.startTime) {
    return NextResponse.json(
      { error: "End time must be after start time." },
      { status: 400 },
    );
  }

  const { error } = await auth.supabase
    .from("meetings")
    .update({
      ...(d.title !== undefined ? { title: d.title } : {}),
      ...(d.description !== undefined ? { description: d.description } : {}),
      ...(d.meetingDate !== undefined ? { meeting_date: d.meetingDate } : {}),
      ...(d.startTime !== undefined ? { start_time: d.startTime } : {}),
      ...(d.endTime !== undefined ? { end_time: d.endTime } : {}),
      ...(d.platform !== undefined ? { platform: d.platform } : {}),
      ...(d.meetingLink !== undefined ? { meeting_link: d.meetingLink } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.isPublished !== undefined ? { is_published: d.isPublished } : {}),
    })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: "update_meeting",
    entityType: "meeting",
    entityId: id,
    metadata: d,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth(["admin", "mentor"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const { error } = await auth.supabase.from("meetings").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
