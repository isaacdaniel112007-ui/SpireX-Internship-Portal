import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { createTaskSchema, validateFileUpload } from "@/lib/validation";
import { createBulkNotifications } from "@/lib/notifications";
import { recordAuditLog } from "@/lib/audit";

async function resolveTargetStudentIds(params: {
  supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>;
  role: "admin" | "mentor";
  mentorId: string | null;
  audienceType: "cohort" | "selected_students" | "all_assigned";
  internshipId?: string;
  selectedIds: string[];
}): Promise<{ studentIds: string[]; error?: string }> {
  const { supabase, role, mentorId, audienceType, internshipId, selectedIds } = params;

  // If mentor, get allowed student IDs
  let mentorStudentIds: string[] = [];
  if (role === "mentor" && mentorId) {
    const { data: ms } = await supabase
      .from("mentor_students")
      .select("student_id")
      .eq("mentor_id", mentorId)
      .eq("is_active", true);
    mentorStudentIds = (ms ?? []).map((r) => r.student_id);
  }

  if (audienceType === "selected_students") {
    if (selectedIds.length === 0) {
      return { studentIds: [], error: "Select at least one student to allocate this task." };
    }
    if (role === "mentor") {
      const allowedSet = new Set(mentorStudentIds);
      const unauthorized = selectedIds.filter((id) => !allowedSet.has(id));
      if (unauthorized.length > 0) {
        return {
          studentIds: [],
          error: "Mentors can only allocate tasks to their assigned students.",
        };
      }
    }
    return { studentIds: selectedIds };
  }

  if (audienceType === "cohort") {
    if (!internshipId) {
      return { studentIds: [], error: "Select an internship cohort." };
    }
    const { data: cohortStudents } = await supabase
      .from("students")
      .select("id")
      .eq("internship_id", internshipId)
      .in("status", ["active", "completed"]);

    let ids = (cohortStudents ?? []).map((s) => s.id);
    if (role === "mentor") {
      const allowedSet = new Set(mentorStudentIds);
      ids = ids.filter((id) => allowedSet.has(id));
    }
    return { studentIds: ids };
  }

  // all_assigned
  if (role === "mentor") {
    return { studentIds: mentorStudentIds };
  }

  const { data: allActive } = await supabase
    .from("students")
    .select("id")
    .in("status", ["active", "completed"]);
  return { studentIds: (allActive ?? []).map((s) => s.id) };
}

export async function POST(request: Request) {
  const auth = await requireApiAuth(["admin", "mentor"]);
  if ("error" in auth) return auth.error;

  const isAdmin = auth.profile.role === "admin";
  let mentorId: string | null = null;

  if (!isAdmin) {
    const { data: mentor } = await auth.supabase
      .from("mentors")
      .select("id")
      .eq("profile_id", auth.user.id)
      .maybeSingle();

    if (!mentor) {
      return NextResponse.json({ error: "Mentor profile not found." }, { status: 403 });
    }
    mentorId = mentor.id;
  }

  const formData = await request.formData();
  const rawStudentIds = formData.getAll("studentIds").map(String).filter(Boolean);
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
    audienceType: formData.get("audienceType") || "all_assigned",
    studentIds: rawStudentIds,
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
  const resolved = await resolveTargetStudentIds({
    supabase: auth.supabase,
    role: isAdmin ? "admin" : "mentor",
    mentorId,
    audienceType: d.audienceType,
    internshipId: d.internshipId,
    selectedIds: d.studentIds,
  });

  if (resolved.error) {
    return NextResponse.json({ error: resolved.error }, { status: 400 });
  }

  const { data: task, error: taskErr } = await auth.supabase
    .from("tasks")
    .insert({
      internship_id: d.internshipId || null,
      mentor_id: mentorId,
      created_by: auth.user.id,
      audience_type: d.audienceType,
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
      { error: taskErr?.message ?? "Failed to create task" },
      { status: 400 },
    );
  }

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

  if (resolved.studentIds.length > 0) {
    await auth.supabase.from("task_assignments").upsert(
      resolved.studentIds.map((studentId) => ({
        task_id: task.id,
        student_id: studentId,
        status: "not_submitted",
      })),
      { onConflict: "task_id,student_id", ignoreDuplicates: true },
    );

    if (d.isPublished) {
      const { data: studentProfiles } = await auth.supabase
        .from("students")
        .select("profile_id")
        .in("id", resolved.studentIds);

      await createBulkNotifications(
        (studentProfiles ?? []).map((sp) => ({
          recipientId: sp.profile_id,
          title: `New Task #${d.taskNumber} Published`,
          message: `${d.title} has been assigned to you.`,
          category: "task",
          linkUrl: `/student/tasks/${task.id}`,
        })),
      );
    }
  }

  await recordAuditLog({
    actorId: auth.user.id,
    actorRole: auth.profile.role,
    action: "create_task",
    entityType: "task",
    entityId: task.id,
    metadata: {
      task_number: d.taskNumber,
      audience_type: d.audienceType,
      allocated_count: resolved.studentIds.length,
    },
  });

  return NextResponse.json({ task, allocatedCount: resolved.studentIds.length }, { status: 201 });
}
