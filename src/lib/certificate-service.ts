import { createAdminClient } from "@/lib/supabase/admin";
import { getAppUrl, isServiceRoleConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { generateCertificatePdf } from "@/lib/certificate";
import { buildCertificateCode, evaluateCertificateEligibility, type EligibilityResult } from "@/lib/eligibility";
import { formatDate } from "@/lib/utils";
import { createNotification } from "@/lib/notifications";
import type { AccountStatus } from "@/lib/types";

export async function computeStudentEligibilityFromDb(studentId: string): Promise<{
  eligibility: EligibilityResult;
  studentName: string;
  internId: string;
  profileId: string;
  internshipId: string | null;
  domain: string;
  durationText: string;
  organizationName: string;
  signatoryName: string;
  signatoryTitle: string;
  autoIssue: boolean;
}> {
  const supabase = isServiceRoleConfigured() ? createAdminClient() : await createClient();

  const { data: student, error: studentErr } = await supabase
    .from("students")
    .select("*, profile:profiles(*), internship:internships(*)")
    .eq("id", studentId)
    .single();

  if (studentErr || !student) {
    throw new Error("Student record not found.");
  }

  const { data: settings } = await supabase
    .from("internship_settings")
    .select("*")
    .limit(1)
    .maybeSingle();

  const requiredTasks =
    student.internship?.required_tasks ?? settings?.default_required_tasks ?? 20;
  const tasksPerPpt =
    student.internship?.tasks_per_ppt ?? settings?.tasks_per_ppt ?? 5;
  const minAttendancePercentage = Number(
    student.internship?.min_attendance_percentage ?? settings?.min_attendance_percentage ?? 75,
  );

  // Count approved task assignments
  const { count: approvedTasksCount } = await supabase
    .from("task_assignments")
    .select("*", { count: "exact", head: true })
    .eq("student_id", studentId)
    .eq("status", "approved");

  // Fetch approved PPT weeks
  const { data: approvedPpts } = await supabase
    .from("ppt_submissions")
    .select("week_number")
    .eq("student_id", studentId)
    .eq("status", "approved");

  // Fetch mentor assignment and meetings attendance
  const { data: mentorLink } = await supabase
    .from("mentor_students")
    .select("mentor_id")
    .eq("student_id", studentId)
    .eq("is_active", true)
    .maybeSingle();

  let totalMeetingsCount = 0;
  let attendedMeetingsCount = 0;

  // Resolve all published non-cancelled meetings relevant to this student
  const { data: allMeetings } = await supabase
    .from("meetings")
    .select("id, mentor_id, internship_id, audience_type")
    .eq("is_published", true)
    .neq("status", "cancelled");

  const { data: myParticipantRows } = await supabase
    .from("meeting_participants")
    .select("meeting_id")
    .eq("student_id", studentId);

  const participantSet = new Set((myParticipantRows ?? []).map((r) => r.meeting_id));

  const meetingIds = (allMeetings ?? [])
    .filter((m) => {
      if (participantSet.has(m.id)) return true;
      if (m.audience_type === "all_students") return true;
      if (m.audience_type === "cohort" && student.internship_id && m.internship_id === student.internship_id) {
        return true;
      }
      if (m.audience_type === "all_assigned" && mentorLink?.mentor_id && m.mentor_id === mentorLink.mentor_id) {
        return true;
      }
      return false;
    })
    .map((m) => m.id);

  totalMeetingsCount = meetingIds.length;

  if (meetingIds.length > 0) {
    const { count: attended } = await supabase
      .from("attendance")
      .select("*", { count: "exact", head: true })
      .eq("student_id", studentId)
      .in("meeting_id", meetingIds)
      .in("status", ["present", "late"]);
    attendedMeetingsCount = attended ?? 0;
  }

  const eligibility = evaluateCertificateEligibility({
    studentStatus: student.status as AccountStatus,
    approvedTasksCount: approvedTasksCount ?? 0,
    requiredTasks,
    tasksPerPpt,
    approvedPptWeeks: (approvedPpts ?? []).map((p) => p.week_number),
    totalMeetingsCount,
    attendedMeetingsCount,
    minAttendancePercentage,
  });

  const durationText = `${formatDate(student.start_date)} to ${formatDate(student.end_date)}`;

  return {
    eligibility,
    studentName: student.profile?.full_name ?? "Intern",
    internId: student.intern_id,
    profileId: student.profile_id,
    internshipId: student.internship_id,
    domain: student.domain,
    durationText,
    organizationName: settings?.organization_name ?? "SpireX Foundation",
    signatoryName: settings?.authorized_signatory_name ?? "Director of Internships",
    signatoryTitle: settings?.authorized_signatory_title ?? "SpireX Foundation",
    autoIssue: settings?.auto_issue_certificates ?? true,
  };
}

export async function issueCertificateForStudent(params: {
  studentId: string;
  issuedByProfileId: string;
  reissue?: boolean;
}) {
  if (!isServiceRoleConfigured()) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is required to issue and store certificates.");
  }

  const admin = createAdminClient();
  const summary = await computeStudentEligibilityFromDb(params.studentId);

  if (!summary.eligibility.eligible) {
    throw new Error(
      `Student is not yet eligible for a certificate: ${summary.eligibility.reasons.join(" ")}`,
    );
  }

  const { data: existing } = await admin
    .from("certificates")
    .select("*")
    .eq("student_id", params.studentId)
    .eq("is_revoked", false)
    .maybeSingle();

  if (existing && !params.reissue) {
    return { certificate: existing, created: false, eligibility: summary.eligibility };
  }

  let reissuedFromId: string | null = null;
  if (existing && params.reissue) {
    await admin
      .from("certificates")
      .update({ is_revoked: true })
      .eq("id", existing.id);
    reissuedFromId = existing.id;
  }

  const certificateCode = buildCertificateCode();
  const issueDate = new Date().toISOString().slice(0, 10);
  const verificationUrl = `${getAppUrl()}/verify/${certificateCode}`;

  const pdfBytes = await generateCertificatePdf({
    certificateCode,
    studentName: summary.studentName,
    internId: summary.internId,
    domain: summary.domain,
    durationText: summary.durationText,
    issueDate: formatDate(issueDate),
    verificationUrl,
    organizationName: summary.organizationName,
    signatoryName: summary.signatoryName,
    signatoryTitle: summary.signatoryTitle,
  });

  const storagePath = `${params.studentId}/${certificateCode}.pdf`;
  const { error: uploadErr } = await admin.storage
    .from("certificates")
    .upload(storagePath, Buffer.from(pdfBytes), {
      contentType: "application/pdf",
      upsert: true,
    });

  if (uploadErr) {
    throw new Error(`Failed to upload certificate PDF: ${uploadErr.message}`);
  }

  const { data: inserted, error: insertErr } = await admin
    .from("certificates")
    .insert({
      certificate_code: certificateCode,
      student_id: params.studentId,
      internship_id: summary.internshipId,
      student_name: summary.studentName,
      intern_id: summary.internId,
      domain: summary.domain,
      duration_text: summary.durationText,
      issue_date: issueDate,
      storage_path: storagePath,
      qr_verification_url: verificationUrl,
      is_revoked: false,
      reissued_from: reissuedFromId,
      issued_by: params.issuedByProfileId,
    })
    .select()
    .single();

  if (insertErr) {
    throw new Error(`Failed to save certificate record: ${insertErr.message}`);
  }

  await admin
    .from("students")
    .update({ status: "completed" })
    .eq("id", params.studentId);

  await createNotification({
    recipientId: summary.profileId,
    title: "Official Certificate Issued",
    message: `Congratulations! Your SpireX Foundation certificate (${certificateCode}) is ready for download.`,
    category: "certificate",
    linkUrl: "/student/certificate",
  });

  return { certificate: inserted, created: true, eligibility: summary.eligibility };
}
