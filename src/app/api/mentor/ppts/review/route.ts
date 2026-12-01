import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";
import { recordAuditLog } from "@/lib/audit";
import { computeStudentEligibilityFromDb, issueCertificateForStudent } from "@/lib/certificate-service";
import { isServiceRoleConfigured } from "@/lib/supabase/config";

const reviewPptSchema = z.object({
  pptId: z.string().uuid(),
  decision: z.enum(["approved", "rejected", "resubmission_required"]),
  comment: z.string().trim().min(3, "Feedback is required").max(2000),
});

export async function POST(request: Request) {
  const auth = await requireApiAuth(["mentor", "admin"]);
  if ("error" in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = reviewPptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid PPT review" },
      { status: 400 },
    );
  }

  const { pptId, decision, comment } = parsed.data;
  const { data: ppt } = await auth.supabase
    .from("ppt_submissions")
    .select("id, student_id, week_number, status, ppt_requirement_id, student:students(profile_id)")
    .eq("id", pptId)
    .single();

  if (!ppt) {
    return NextResponse.json({ error: "PPT submission not found." }, { status: 404 });
  }

  if (auth.profile.role === "mentor") {
    const { data: mentor } = await auth.supabase
      .from("mentors")
      .select("id")
      .eq("profile_id", auth.user.id)
      .maybeSingle();
    const { data: link } = mentor
      ? await auth.supabase
          .from("mentor_students")
          .select("id")
          .eq("mentor_id", mentor.id)
          .eq("student_id", ppt.student_id)
          .eq("is_active", true)
          .maybeSingle()
      : { data: null };
    if (!link) {
      return NextResponse.json(
        { error: "Mentors can only review PPTs for assigned students." },
        { status: 403 },
      );
    }
  }

  const { error } = await auth.supabase
    .from("ppt_submissions")
    .update({
      status: decision,
      reviewed_by: auth.user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", pptId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (ppt.ppt_requirement_id) {
    await auth.supabase
      .from("ppt_assignments")
      .update({ status: decision })
      .eq("ppt_requirement_id", ppt.ppt_requirement_id)
      .eq("student_id", ppt.student_id);
  }

  await auth.supabase.from("ppt_feedback").insert({
    ppt_submission_id: pptId,
    author_id: auth.user.id,
    decision,
    comment,
  });

  await auth.supabase.from("ppt_history").insert({
    ppt_submission_id: pptId,
    previous_status: ppt.status,
    new_status: decision,
    changed_by: auth.user.id,
    note: comment,
  });

  const studentProfileId = (ppt.student as { profile_id?: string } | null)?.profile_id;
  if (studentProfileId) {
    await createNotification({
      recipientId: studentProfileId,
      title: `Week ${ppt.week_number} PPT ${decision.replaceAll("_", " ").toUpperCase()}`,
      message: comment,
      category: "ppt",
      linkUrl: "/student/ppts",
    });
  }

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: `review_ppt_${decision}`,
    entityType: "ppt_submission",
    entityId: pptId,
  });

  let certificateIssued = false;
  if (decision === "approved" && isServiceRoleConfigured()) {
    try {
      const elig = await computeStudentEligibilityFromDb(ppt.student_id);
      if (elig.eligibility.eligible && elig.autoIssue) {
        const res = await issueCertificateForStudent({
          studentId: ppt.student_id,
          issuedByProfileId: auth.user.id,
        });
        certificateIssued = res.created;
      }
    } catch {
      // Eligibility incomplete
    }
  }

  return NextResponse.json({ ok: true, certificateIssued });
}
