import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/config";

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Verification service is unavailable until Supabase is configured." },
      { status: 503 },
    );
  }

  const { code } = await context.params;
  const cleanCode = decodeURIComponent(code).trim().toUpperCase();
  const admin = createAdminClient();

  const { data: cert } = await admin
    .from("certificates")
    .select(
      "id, certificate_code, student_name, intern_id, domain, duration_text, issue_date, is_revoked, created_at",
    )
    .eq("certificate_code", cleanCode)
    .maybeSingle();

  const isValid = Boolean(cert && !cert.is_revoked);

  await admin.from("certificate_verifications").insert({
    certificate_id: cert?.id ?? null,
    certificate_code: cleanCode,
    verifier_ip: request.headers.get("x-forwarded-for") ?? null,
    user_agent: request.headers.get("user-agent") ?? null,
    is_valid: isValid,
  });

  if (!cert) {
    return NextResponse.json(
      { valid: false, status: "not_found", message: "No certificate found with that ID." },
      { status: 404 },
    );
  }

  return NextResponse.json({
    valid: isValid,
    status: cert.is_revoked ? "revoked" : "verified",
    certificate: cert,
  });
}
