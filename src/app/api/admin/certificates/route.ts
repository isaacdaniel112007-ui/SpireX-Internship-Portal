import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { issueCertificateForStudent } from "@/lib/certificate-service";
import { recordAuditLog } from "@/lib/audit";

const issueSchema = z.object({
  studentId: z.string().uuid(),
  reissue: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
  const auth = await requireApiAuth(["admin"]);
  if ("error" in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = issueSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid certificate request" }, { status: 400 });
  }

  try {
    const result = await issueCertificateForStudent({
      studentId: parsed.data.studentId,
      issuedByProfileId: auth.user.id,
      reissue: parsed.data.reissue,
    });

    await recordAuditLog({
      actorId: auth.user.id,
      actorRole: auth.profile.role,
      action: parsed.data.reissue ? "reissue_certificate" : "issue_certificate",
      entityType: "certificate",
      entityId: result.certificate.id,
      metadata: { certificate_code: result.certificate.certificate_code },
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to issue certificate" },
      { status: 400 },
    );
  }
}
