import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { submitTaskSchema, validateFileUpload } from "@/lib/validation";
import { createNotification } from "@/lib/notifications";
import { recordAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const auth = await requireApiAuth(["student"]);
  if ("error" in auth) return auth.error;

  const { data: student } = await auth.supabase
    .from("students")
    .select("id, intern_id")
    .eq("profile_id", auth.user.id)
    .single();

  if (!student) {
    return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
  }

  const formData = await request.formData();
  const parsed = submitTaskSchema.safeParse({
    taskId: formData.get("taskId"),
    githubUrl: formData.get("githubUrl"),
    comments: formData.get("comments") || "",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid submission fields" },
      { status: 400 },
    );
  }

  const { taskId, githubUrl, comments } = parsed.data;

  const shot1 = formData.get("screenshot1");
  const shot2 = formData.get("screenshot2");

  if (!(shot1 instanceof File) || shot1.size === 0) {
    return NextResponse.json(
      { error: "Screenshot 1 is required." },
      { status: 400 },
    );
  }

  const { data: settings } = await auth.supabase
    .from("internship_settings")
    .select("max_file_size_mb")
    .limit(1)
    .maybeSingle();
  const maxMb = settings?.max_file_size_mb ?? 10;

  const err1 = validateFileUpload(shot1, "screenshot", maxMb);
  if (err1) return NextResponse.json({ error: `Screenshot 1: ${err1}` }, { status: 400 });

  if (shot2 instanceof File && shot2.size > 0) {
    const err2 = validateFileUpload(shot2, "screenshot", maxMb);
    if (err2) return NextResponse.json({ error: `Screenshot 2: ${err2}` }, { status: 400 });
  }

  // Ensure task exists, is published, and belongs to student's assigned mentor
  const { data: task } = await auth.supabase
    .from("tasks")
    .select("id, task_number, title, mentor_id, is_published, mentor:mentors(profile_id)")
    .eq("id", taskId)
    .single();

  if (!task || !task.is_published) {
    return NextResponse.json(
      { error: "Task is not published or unavailable." },
      { status: 404 },
    );
  }

  // Ensure or create task_assignment
  const { data: existingAssignment } = await auth.supabase
    .from("task_assignments")
    .select("id, status")
    .eq("task_id", taskId)
    .eq("student_id", student.id)
    .maybeSingle();

  let assignment = existingAssignment;
  if (!assignment) {
    const { data: insertedAssign, error: assignErr } = await auth.supabase
      .from("task_assignments")
      .insert({
        task_id: taskId,
        student_id: student.id,
        status: "submitted",
      })
      .select("id, status")
      .single();

    if (assignErr || !insertedAssign) {
      return NextResponse.json(
        { error: assignErr?.message ?? "Unable to assign task" },
        { status: 400 },
      );
    }
    assignment = insertedAssign;
  }

  const resolvedAssignment = assignment;
  if (resolvedAssignment.status === "approved") {
    return NextResponse.json(
      { error: "This task is already approved and locked." },
      { status: 400 },
    );
  }

  // Determine attempt number
  const { count: priorAttempts } = await auth.supabase
    .from("submissions")
    .select("*", { count: "exact", head: true })
    .eq("task_assignment_id", resolvedAssignment.id);

  const attemptNumber = (priorAttempts ?? 0) + 1;

  const { data: submission, error: subErr } = await auth.supabase
    .from("submissions")
    .insert({
      task_assignment_id: resolvedAssignment.id,
      task_id: taskId,
      student_id: student.id,
      github_url: githubUrl,
      comments: comments || null,
      status: "submitted",
      attempt_number: attemptNumber,
    })
    .select()
    .single();

  if (subErr || !submission) {
    return NextResponse.json(
      { error: subErr?.message ?? "Failed to record submission" },
      { status: 400 },
    );
  }

  const uploadScreenshot = async (file: File, order: 1 | 2) => {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${student.id}/${submission.id}/${order}-${Date.now()}-${safeName}`;
    const bytes = Buffer.from(await file.arrayBuffer());
    const { error: upErr } = await auth.supabase.storage
      .from("submission-screenshots")
      .upload(path, bytes, { contentType: file.type });

    if (upErr) {
      throw new Error(`Screenshot upload failed: ${upErr.message}`);
    }

    await auth.supabase.from("submission_files").insert({
      submission_id: submission.id,
      file_name: file.name,
      storage_path: path,
      file_size: file.size,
      mime_type: file.type,
      display_order: order,
    });
  };

  try {
    await uploadScreenshot(shot1, 1);
    if (shot2 instanceof File && shot2.size > 0) {
      await uploadScreenshot(shot2, 2);
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "File upload error" },
      { status: 500 },
    );
  }

  await auth.supabase
    .from("task_assignments")
    .update({ status: "submitted" })
    .eq("id", resolvedAssignment.id);

  await auth.supabase.from("submission_history").insert({
    submission_id: submission.id,
    previous_status: resolvedAssignment.status,
    new_status: "submitted",
    changed_by: auth.user.id,
    note: `Attempt #${attemptNumber} submitted`,
  });

  const mentorProfileId = (task.mentor as { profile_id?: string } | null)?.profile_id;
  if (mentorProfileId) {
    await createNotification({
      recipientId: mentorProfileId,
      title: `Task #${task.task_number} Submission`,
      message: `${auth.profile.full_name} (${student.intern_id}) submitted ${task.title}.`,
      category: "submission",
      linkUrl: "/mentor/submissions",
    });
  }

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: "submit_task",
    entityType: "submission",
    entityId: submission.id,
    metadata: { task_number: task.task_number, attempt_number: attemptNumber },
  });

  return NextResponse.json({ submission }, { status: 201 });
}
