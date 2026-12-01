import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { createTaskSchema, validateFileUpload } from "@/lib/validation";
import { createBulkNotifications } from "@/lib/notifications";
import { recordAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const auth = await requireApiAuth(["mentor", "admin"]);
  if ("error" in auth) return auth.error;

  const { data: mentor } = await auth.supabase
    .from("mentors")
    .select("id")
    .eq("profile_id", auth.user.id)
    .maybeSingle();

  if (!mentor) {
    return NextResponse.json({ error: "Mentor profile not found." }, { status: 403 });
  }

  const formData = await request.formData();
  const parsed = createTaskSchema.safeParse({
    internshipId: formData.get("internshipId") || "",
    taskNumber: formData.get("taskNumber"),
    title: formData.get("title"),
    description: formData.get("description"),
    instructions: formData.get("instructions"),
    domain: formData.get("domain"),
    deadline: formData.get("deadline") || "",
    resourceLinks: formData.get("resourceLinks") || "",
    isPublished: formData.get("isPublished") === "true",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid task fields" },
      { status: 400 },
    );
  }

  const pdfFile = formData.get("referencePdf");
  const imgFile = formData.get("referenceImage");

  if (pdfFile instanceof File && pdfFile.size > 0) {
    const err = validateFileUpload(pdfFile, "pdf", 15);
    if (err) return NextResponse.json({ error: err }, { status: 400 });
  }

  if (imgFile instanceof File && imgFile.size > 0) {
    const err = validateFileUpload(imgFile, "screenshot", 10);
    if (err) return NextResponse.json({ error: err }, { status: 400 });
  }

  const d = parsed.data;
  const { data: task, error: taskErr } = await auth.supabase
    .from("tasks")
    .insert({
      internship_id: d.internshipId || null,
      mentor_id: mentor.id,
      task_number: d.taskNumber,
      title: d.title,
      description: d.description,
      instructions: d.instructions,
      domain: d.domain,
      deadline: d.deadline ? new Date(d.deadline).toISOString() : null,
      is_published: d.isPublished,
      published_at: d.isPublished ? new Date().toISOString() : null,
    })
    .select()
    .single();

  if (taskErr || !task) {
    return NextResponse.json(
      { error: taskErr?.message ?? "Failed to create task (ensure task number is unique)." },
      { status: 400 },
    );
  }

  // Upload optional reference PDF
  if (pdfFile instanceof File && pdfFile.size > 0) {
    const path = `${task.id}/ref-${Date.now()}-${pdfFile.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const bytes = Buffer.from(await pdfFile.arrayBuffer());
    const { error: upErr } = await auth.supabase.storage
      .from("task-resources")
      .upload(path, bytes, { contentType: pdfFile.type || "application/pdf" });

    if (!upErr) {
      await auth.supabase.from("task_resources").insert({
        task_id: task.id,
        resource_type: "pdf",
        title: pdfFile.name,
        url_or_path: path,
        storage_bucket: "task-resources",
        file_size: pdfFile.size,
        mime_type: pdfFile.type || "application/pdf",
      });
    }
  }

  // Upload optional reference image
  if (imgFile instanceof File && imgFile.size > 0) {
    const path = `${task.id}/img-${Date.now()}-${imgFile.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const bytes = Buffer.from(await imgFile.arrayBuffer());
    const { error: upErr } = await auth.supabase.storage
      .from("task-resources")
      .upload(path, bytes, { contentType: imgFile.type });

    if (!upErr) {
      await auth.supabase.from("task_resources").insert({
        task_id: task.id,
        resource_type: "image",
        title: imgFile.name,
        url_or_path: path,
        storage_bucket: "task-resources",
        file_size: imgFile.size,
        mime_type: imgFile.type,
      });
    }
  }

  // Parse additional resource links (one URL per line)
  if (d.resourceLinks) {
    const lines = d.resourceLinks
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.startsWith("http://") || l.startsWith("https://"));

    if (lines.length > 0) {
      await auth.supabase.from("task_resources").insert(
        lines.map((url, idx) => ({
          task_id: task.id,
          resource_type: "link" as const,
          title: `Reference Link ${idx + 1}`,
          url_or_path: url,
        })),
      );
    }
  }

  // Notify assigned students if published
  if (d.isPublished) {
    const { data: assigned } = await auth.supabase
      .from("mentor_students")
      .select("student:students(profile_id)")
      .eq("mentor_id", mentor.id)
      .eq("is_active", true);

    const recipients = (assigned ?? [])
      .map((row) => (row.student as { profile_id?: string } | null)?.profile_id)
      .filter((id): id is string => Boolean(id));

    await createBulkNotifications(
      recipients.map((rid) => ({
        recipientId: rid,
        title: `New Task #${d.taskNumber} Published`,
        message: `${d.title} is now available in your Daily Tasks.`,
        category: "task",
        linkUrl: `/student/tasks/${task.id}`,
      })),
    );
  }

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: "create_task",
    entityType: "task",
    entityId: task.id,
    metadata: { task_number: d.taskNumber, is_published: d.isPublished },
  });

  return NextResponse.json({ task }, { status: 201 });
}
