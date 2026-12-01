import Link from "next/link";
import { Award, CheckCircle2, Clock, Download, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { requireRole } from "@/lib/auth";
import { computeStudentEligibilityFromDb } from "@/lib/certificate-service";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StudentCertificatePage() {
  const ctx = await requireRole(["student"]);
  const supabase = await createClient();
  if (!ctx.student) return null;

  const [eligData, { data: cert }] = await Promise.all([
    computeStudentEligibilityFromDb(ctx.student.id),
    supabase
      .from("certificates")
      .select("*")
      .eq("student_id", ctx.student.id)
      .eq("is_revoked", false)
      .maybeSingle(),
  ]);

  const e = eligData.eligibility;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0f2942]">Internship Certificate</h1>
        <p className="text-sm text-slate-500">
          Your official SpireX Foundation PDF certificate becomes available automatically once all
          requirements are verified.
        </p>
      </div>

      {/* Eligibility Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Approved Tasks</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-2xl font-bold text-[#0f2942]">
              {e.approvedTasksCount} / {e.requiredTasks}
            </p>
            <Progress value={e.completionPercentage} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Approved Weekly PPTs</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-[#0f2942]">
              {e.approvedPptCount} / {e.requiredPptCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {e.missingPptWeeks.length === 0
                ? "All required weekly PPTs approved"
                : `Missing Week(s): ${e.missingPptWeeks.join(", ")}`}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Meeting Attendance</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-[#0f2942]">{e.attendancePercentage}%</p>
            <p className="mt-1 text-xs text-slate-500">
              Minimum required: {e.minAttendancePercentage}%
            </p>
          </CardContent>
        </Card>
      </div>

      {cert ? (
        <Card className="border-emerald-200 shadow-sm">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Award className="h-6 w-6 text-emerald-600" />
                <div>
                  <CardTitle>Official Certificate Issued</CardTitle>
                  <CardDescription>
                    Certificate ID: <span className="font-mono font-semibold">{cert.certificate_code}</span> · Issue Date:{" "}
                    {formatDate(cert.issue_date)}
                  </CardDescription>
                </div>
              </div>
              <Badge variant="success">Verified Credential</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Certificate Visual Preview */}
            <div className="rounded-xl border-4 border-[#0f2942] bg-white p-8 text-center shadow-inner">
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#1d4ed8]">
                {eligData.organizationName}
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0f2942]">
                CERTIFICATE OF COMPLETION
              </h2>
              <p className="mt-4 text-sm italic text-slate-500">This is proudly presented to</p>
              <p className="mt-2 text-3xl font-bold text-[#1d4ed8]">{cert.student_name}</p>
              <p className="mt-1 font-mono text-xs font-semibold text-slate-600">
                Intern ID: {cert.intern_id}
              </p>
              <p className="mx-auto mt-4 max-w-xl text-sm text-slate-600">
                for successfully completing all engineering tasks, weekly presentations, and
                mentorship evaluations in <span className="font-semibold text-[#0f2942]">{cert.domain}</span>{" "}
                ({cert.duration_text}).
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-500">
                <span>Certificate ID: {cert.certificate_code}</span>
                <span>Issued: {formatDate(cert.issue_date)}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button variant="primary" asChild>
                <a href={`/api/certificates/${cert.id}/download`}>
                  <Download className="h-4 w-4" />
                  Download Official PDF
                </a>
              </Button>
              <Button variant="outline" asChild>
                <Link href={`/verify/${cert.certificate_code}`}>
                  <ExternalLink className="h-4 w-4" />
                  Open Public Verification Page
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : e.eligible ? (
        <Card className="border-emerald-200 bg-emerald-50/40">
          <CardContent className="flex items-start gap-3 p-6 text-sm text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="font-semibold">You are eligible for your official certificate!</p>
              <p className="mt-1 text-xs">
                Your administrator can generate your PDF credential from the Admin Certificates
                console if auto-issuance was not triggered yet.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-amber-200 bg-amber-50/40">
          <CardContent className="space-y-2 p-6 text-sm text-amber-900">
            <p className="flex items-center gap-2 font-semibold">
              <Clock className="h-5 w-5 text-amber-600" />
              Certificate Eligibility Incomplete
            </p>
            <ul className="list-disc space-y-1 pl-5 text-xs">
              {e.reasons.map((r, idx) => (
                <li key={idx}>{r}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
