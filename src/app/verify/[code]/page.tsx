import Link from "next/link";
import { AlertTriangle, ArrowLeft, Award, CheckCircle2, XCircle } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function VerifyCodePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const cleanCode = decodeURIComponent(code).trim().toUpperCase();

  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#f8fafc] px-4 py-10">
        <div className="w-full max-w-lg space-y-6">
          <div className="flex justify-center">
            <BrandLogo />
          </div>
          <Card>
            <CardContent className="p-6 text-center text-sm text-amber-800">
              <AlertTriangle className="mx-auto mb-2 h-8 w-8 text-amber-600" />
              Supabase credentials are not configured yet. Set{" "}
              <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
              <code>SUPABASE_SERVICE_ROLE_KEY</code> in <code>.env.local</code>.
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const admin = createAdminClient();
  const { data: cert } = await admin
    .from("certificates")
    .select(
      "id, certificate_code, student_name, intern_id, domain, duration_text, issue_date, is_revoked",
    )
    .eq("certificate_code", cleanCode)
    .maybeSingle();

  const isValid = Boolean(cert && !cert.is_revoked);

  await admin.from("certificate_verifications").insert({
    certificate_id: cert?.id ?? null,
    certificate_code: cleanCode,
    is_valid: isValid,
  });

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f8fafc] px-4 py-10">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex justify-center">
          <BrandLogo />
        </div>

        <Card className="shadow-md">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-[#1d4ed8]" />
                <CardTitle>Certificate Verification</CardTitle>
              </div>
              {isValid ? (
                <Badge variant="success">Verified Authentic</Badge>
              ) : cert?.is_revoked ? (
                <Badge variant="danger">Revoked</Badge>
              ) : (
                <Badge variant="danger">Not Found</Badge>
              )}
            </div>
            <CardDescription className="font-mono text-xs">{cleanCode}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isValid && cert ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  <p className="text-xs font-medium">
                    This official SpireX Foundation internship credential is valid and active.
                  </p>
                </div>

                <dl className="grid grid-cols-1 gap-3 rounded-lg border border-slate-100 bg-slate-50 p-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-slate-500">Recipient Name</dt>
                    <dd className="font-semibold text-[#0f2942]">{cert.student_name}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Intern ID</dt>
                    <dd className="font-mono font-semibold text-[#0f2942]">{cert.intern_id}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Internship Domain</dt>
                    <dd className="font-medium text-slate-800">{cert.domain}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Issue Date</dt>
                    <dd className="font-medium text-slate-800">{formatDate(cert.issue_date)}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-slate-500">Internship Duration</dt>
                    <dd className="font-medium text-slate-800">{cert.duration_text}</dd>
                  </div>
                </dl>
              </div>
            ) : (
              <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
                <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                <div className="text-xs">
                  <p className="font-semibold">
                    {cert?.is_revoked
                      ? "Certificate Revoked"
                      : "Certificate Record Not Found"}
                  </p>
                  <p className="mt-1">
                    {cert?.is_revoked
                      ? "This certificate ID has been superseded or revoked by SpireX Foundation."
                      : "We could not match that Certificate ID in the SpireX Foundation registry."}
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <Link
                href="/verify"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1d4ed8] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Check another ID
              </Link>
              <Link
                href="/login"
                className="text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Portal Login
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
