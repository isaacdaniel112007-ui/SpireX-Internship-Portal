import { createClient } from "@/lib/supabase/server";
import { computeStudentEligibilityFromDb } from "@/lib/certificate-service";
import {
  CertificatesManager,
  type AdminCertificateStudentRow,
} from "@/components/admin/certificates-manager";

export const dynamic = "force-dynamic";

export default async function AdminCertificatesPage() {
  const supabase = await createClient();

  const [{ data: students }, { data: certs }] = await Promise.all([
    supabase.from("students").select("id").order("created_at", { ascending: false }),
    supabase
      .from("certificates")
      .select("id, student_id, certificate_code, issue_date")
      .eq("is_revoked", false),
  ]);

  const rows: AdminCertificateStudentRow[] = [];

  for (const st of students ?? []) {
    const summary = await computeStudentEligibilityFromDb(st.id);
    const activeCert = (certs ?? []).find((c) => c.student_id === st.id) ?? null;

    rows.push({
      studentId: st.id,
      internId: summary.internId,
      studentName: summary.studentName,
      domain: summary.domain,
      completionPercentage: summary.eligibility.completionPercentage,
      attendancePercentage: summary.eligibility.attendancePercentage,
      approvedPptCount: summary.eligibility.approvedPptCount,
      requiredPptCount: summary.eligibility.requiredPptCount,
      eligible: summary.eligibility.eligible,
      reasons: summary.eligibility.reasons,
      certificate: activeCert
        ? {
            id: activeCert.id,
            certificate_code: activeCert.certificate_code,
            issue_date: activeCert.issue_date,
          }
        : null,
    });
  }

  return <CertificatesManager rows={rows} />;
}
