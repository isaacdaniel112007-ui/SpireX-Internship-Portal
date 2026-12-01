import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { computeStudentEligibilityFromDb, issueCertificateForStudent } from "@/lib/certificate-service";
import { isServiceRoleConfigured } from "@/lib/supabase/config";

const attendanceSchema = z.object({
  meetingId: z.string().uuid(),
  records: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        status: z.enum(["present", "absent", "late"]),
        notes: z.string().max(300).optional(),
      }),
    )
    .min(1),
});

export async function POST(request: Request) {
  const auth = await requireApiAuth(["mentor", "admin"]);
  if ("error" in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = attendanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid attendance payload" }, { status: 400 });
  }

  if (auth.profile.role === "mentor") {
    const { data: mentor } = await auth.supabase
      .from("mentors")
      .select("id")
      .eq("profile_id", auth.user.id)
      .maybeSingle();
    const { data: ms } = mentor
      ? await auth.supabase
          .from("mentor_students")
          .select("student_id")
          .eq("mentor_id", mentor.id)
          .eq("is_active", true)
      : { data: [] };
    const allowed = new Set((ms ?? []).map((r) => r.student_id));
    if (parsed.data.records.some((r) => !allowed.has(r.studentId))) {
      return NextResponse.json(
        { error: "Mentors can only record attendance for assigned students." },
        { status: 403 },
      );
    }
  }

  const now = new Date().toISOString();
  const upserts = parsed.data.records.map((r) => ({
    meeting_id: parsed.data.meetingId,
    student_id: r.studentId,
    status: r.status,
    notes: r.notes || null,
    marked_by: auth.user.id,
    marked_at: now,
  }));

  const { error } = await auth.supabase
    .from("attendance")
    .upsert(upserts, { onConflict: "meeting_id,student_id" });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (isServiceRoleConfigured()) {
    for (const r of parsed.data.records) {
      if (r.status === "present" || r.status === "late") {
        try {
          const elig = await computeStudentEligibilityFromDb(r.studentId);
          if (elig.eligibility.eligible && elig.autoIssue) {
            await issueCertificateForStudent({
              studentId: r.studentId,
              issuedByProfileId: auth.user.id,
            });
          }
        } catch {
          // Incomplete requirements
        }
      }
    }
  }

  return NextResponse.json({ ok: true });
}
