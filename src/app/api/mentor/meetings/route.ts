import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { createMeetingSchema } from "@/lib/validation";
import { createBulkNotifications } from "@/lib/notifications";

export async function POST(request: Request) {
  const auth = await requireApiAuth(["mentor", "admin"]);
  if ("error" in auth) return auth.error;

  const { data: mentor } = await auth.supabase
    .from("mentors")
    .select("id")
    .eq("profile_id", auth.user.id)
    .maybeSingle();

  if (!mentor) {
    return NextResponse.json({ error: "Mentor profile not found" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createMeetingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid meeting details" },
      { status: 400 },
    );
  }

  const d = parsed.data;
  if (d.endTime <= d.startTime) {
    return NextResponse.json(
      { error: "End time must be after start time." },
      { status: 400 },
    );
  }

  const { data: meeting, error } = await auth.supabase
    .from("meetings")
    .insert({
      mentor_id: mentor.id,
      internship_id: d.internshipId || null,
      title: d.title,
      description: d.description || null,
      meeting_date: d.meetingDate,
      start_time: d.startTime,
      end_time: d.endTime,
      platform: d.platform,
      meeting_link: d.meetingLink,
      is_published: d.isPublished,
      status: "scheduled",
      created_by: auth.user.id,
    })
    .select()
    .single();

  if (error || !meeting) {
    return NextResponse.json({ error: error?.message ?? "Failed to create meeting" }, { status: 400 });
  }

  if (d.isPublished) {
    const { data: assigned } = await auth.supabase
      .from("mentor_students")
      .select("student:students(profile_id)")
      .eq("mentor_id", mentor.id)
      .eq("is_active", true);

    const recipients = (assigned ?? [])
      .map((r) => (r.student as { profile_id?: string } | null)?.profile_id)
      .filter((id): id is string => Boolean(id));

    await createBulkNotifications(
      recipients.map((rid) => ({
        recipientId: rid,
        title: `New Meeting: ${d.title}`,
        message: `Scheduled on ${d.meetingDate} (${d.startTime}–${d.endTime}).`,
        category: "meeting",
        linkUrl: "/student/meetings",
      })),
    );
  }

  return NextResponse.json({ meeting }, { status: 201 });
}

const patchMeetingSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["scheduled", "completed", "cancelled"]).optional(),
  isPublished: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  const auth = await requireApiAuth(["mentor", "admin"]);
  if ("error" in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = patchMeetingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  }

  const { error } = await auth.supabase
    .from("meetings")
    .update({
      ...(parsed.data.status ? { status: parsed.data.status } : {}),
      ...(parsed.data.isPublished !== undefined
        ? { is_published: parsed.data.isPublished }
        : {}),
    })
    .eq("id", parsed.data.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
