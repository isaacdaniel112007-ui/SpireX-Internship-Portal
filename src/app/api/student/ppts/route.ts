import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { validateFileUpload } from "@/lib/validation";
import { createNotification } from "@/lib/notifications";
import { recordAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const auth = await requireApiAuth(["student"]);
  if ("error" in auth) return auth.error;

  const { data: student } = await auth.supabase
    .from("students")
    .select("id, intern_id, internship_id, internship:internships(tasks_per_ppt)")
    .eq("profile_id", auth.user.id)
    .single();

  if (!student) {
    return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
  }

  const formData = await request.formData();
  const weekNumber = Number(formData.get("weekNumber"));
  const pptRequirementId = String(formData.get("pptRequirementId") || "") || null;
  const pptFile = formData.get("pptFile");

  if (!Number.isInteger(weekNumber) || weekNumber < 1) {
    return NextResponse.json({ error: "Invalid week number." }, { status: 400 });
  }

  if (!(pptFile instanceof File) || pptFile.size === 0) {
    return NextResponse.json({ error: "Select a .ppt or .pptx file." }, { status: 400 });
  }

  const fileError = validateFileUpload(pptFile, "ppt", 25);
  if (fileError) {
    return NextResponse.json({ error: fileError }, { status: 400 });
  }

  const tasksPerPpt =
    (student.internship as { tasks_per_ppt?: number } | null)?.tasks_per_ppt ?? 5;
  let rangeStart = (weekNumber - 1) * tasksPerPpt + 1;
  let rangeEnd = weekNumber * tasksPerPpt;

  if (pptRequirementId) {
    const { data: reqRow } = await auth.supabase
      .from("ppt_requirements")
      .select("task_range_start, task_range_end")
      .eq("id", pptRequirementId)
      .maybeSingle();
    if (reqRow) {
      rangeStart = reqRow.task_range_start;
      rangeEnd = reqRow.task_range_end;
    }
  }

  const safeName = pptFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${student.id}/week-${weekNumber}-${Date.now()}-${safeName}`;
  const bytes = Buffer.from(await pptFile.arrayBuffer());

  const { error: upErr } = await auth.supabase.storage
    .from("ppt-files")
    .upload(path, bytes, {
      contentType:
        pptFile.type ||
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    });

  if (upErr) {
    return NextResponse.json({ error: `PPT upload failed: ${upErr.message}` }, { status: 500 });
  }

  const { data: existing } = await auth.supabase
    .from("ppt_submissions")
    .select("id, attempt_number, status")
    .eq("student_id", student.id)
    .eq("week_number", weekNumber)
    .maybeSingle();

  if (existing?.status === "approved") {
    return NextResponse.json(
      { error: `Week ${weekNumber} PPT is already approved.` },
      { status: 400 },
    );
  }

  const attemptNumber = (existing?.attempt_number ?? 0) + 1;

  const { data: savedPpt, error: dbErr } = await auth.supabase
    .from("ppt_submissions")
    .upsert(
      {
        student_id: student.id,
        internship_id: student.internship_id,
        ppt_requirement_id: pptRequirementId,
        week_number: weekNumber,
        task_range_start: rangeStart,
        task_range_end: rangeEnd,
        file_name: pptFile.name,
        storage_path: path,
        file_size: pptFile.size,
        mime_type:
          pptFile.type ||
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        status: "submitted",
        attempt_number: attemptNumber,
        submitted_at: new Date().toISOString(),
      },
      { onConflict: "student_id,week_number" },
    )
    .select()
    .single();

  if (dbErr || !savedPpt) {
    return NextResponse.json(
      { error: dbErr?.message ?? "Failed to save PPT submission" },
      { status: 400 },
    );
  }

  if (pptRequirementId) {
    await auth.supabase
      .from("ppt_assignments")
      .upsert(
        {
          ppt_requirement_id: pptRequirementId,
          student_id: student.id,
          status: "submitted",
        },
        { onConflict: "ppt_requirement_id,student_id" },
      );
  }

  await auth.supabase.from("ppt_history").insert({
    ppt_submission_id: savedPpt.id,
    previous_status: existing?.status ?? null,
    new_status: "submitted",
    changed_by: auth.user.id,
    note: `Attempt #${attemptNumber} uploaded (${pptFile.name})`,
  });

  const { data: mentorLink } = await auth.supabase
    .from("mentor_students")
    .select("mentor:mentors(profile_id)")
    .eq("student_id", student.id)
    .eq("is_active", true)
    .maybeSingle();

  const mentorProfileId = (mentorLink?.mentor as { profile_id?: string } | null)?.profile_id;
  if (mentorProfileId) {
    await createNotification({
      recipientId: mentorProfileId,
      title: `Week ${weekNumber} PPT Uploaded`,
      message: `${auth.profile.full_name} (${student.intern_id}) uploaded ${pptFile.name}.`,
      category: "ppt",
      linkUrl: "/mentor/ppts",
    });
  }

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: "upload_ppt",
    entityType: "ppt_submission",
    entityId: savedPpt.id,
    metadata: { week_number: weekNumber, ppt_requirement_id: pptRequirementId },
  });

  return NextResponse.json({ ppt: savedPpt }, { status: 201 });
}
