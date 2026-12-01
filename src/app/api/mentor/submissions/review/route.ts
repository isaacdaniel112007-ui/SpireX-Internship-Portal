import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { reviewSubmissionSchema } from "@/lib/validation";
import { createNotification } from "@/lib/notifications";
import { recordAuditLog } from "@/lib/audit";
import { computeStudentEligibilityFromDb, issueCertificateForStudent } from "@/lib/certificate-service";
import { isServiceRoleConfigured } from "@/lib/supabase/config";

export async function POST(request: Request) {
  const auth = await requireApiAuth(["mentor", "admin"]);
  if ("error" in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = reviewSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid review payload" },
      { status: 400 },
    );
  }

  const { submissionId, decision, comment } = parsed.data;

  const { data: sub, error: fetchErr } = await auth.supabase
    .from("submissions")
    .select(
      "id, status, task_assignment_id, task_id, student_id, student:students(profile_id), task:tasks(task_number, title)",
    )
    .eq("id", submissionId)
    .single();

  if (fetchErr || !sub) {
    return NextResponse.json({ error: "Submission not found or access denied." }, { status: 404 });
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
          .eq("student_id", sub.student_id)
          .eq("is_active", true)
          .maybeSingle()
      : { data: null };
    if (!link) {
      return NextResponse.json(
        { error: "Mentors can only verify submissions of assigned students." },
        { status: 403 },
      );
    }
  }

  const now = new Date().toISOString();

  const { error: updateSubErr } = await auth.supabase
    .from("submissions")
    .update({
      status: decision,
      reviewed_by: auth.user.id,
      reviewed_at: now,
    })
    .eq("id", submissionId);

  if (updateSubErr) {
    return NextResponse.json({ error: updateSubErr.message }, { status: 400 });
  }

  await auth.supabase
    .from("task_assignments")
    .update({ status: decision })
    .eq("id", sub.task_assignment_id);

  await auth.supabase.from("submission_feedback").insert({
    submission_id: submissionId,
    author_id: auth.user.id,
    decision,
    comment,
  });

  await auth.supabase.from("submission_history").insert({
    submission_id: submissionId,
    previous_status: sub.status,
    new_status: decision,
    changed_by: auth.user.id,
    note: comment,
  });

  const studentProfileId = (sub.student as { profile_id?: string } | null)?.profile_id;
  const taskInfo = sub.task as { task_number?: number; title?: string } | null;

  if (studentProfileId) {
    await createNotification({
      recipientId: studentProfileId,
      title: `Task #${taskInfo?.task_number ?? ""} ${decision.replaceAll("_", " ").toUpperCase()}`,
      message: `${taskInfo?.title ?? "Task"}: ${comment}`,
      category: "submission",
      linkUrl: "/student/submissions",
    });
  }

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: `review_submission_${decision}`,
    entityType: "submission",
    entityId: submissionId,
    metadata: { student_id: sub.student_id },
  });

  let certificateIssued = false;
  if (decision === "approved" && isServiceRoleConfigured()) {
    try {
      const elig = await computeStudentEligibilityFromDb(sub.student_id);
      if (elig.eligibility.eligible && elig.autoIssue) {
        const res = await issueCertificateForStudent({
          studentId: sub.student_id,
          issuedByProfileId: auth.user.id,
        });
        certificateIssued = res.created;
      }
    } catch {
      // Eligibility not yet met or service key missing; safe to ignore here.
    }
  }

  return NextResponse.json({ ok: true, certificateIssued });
}
