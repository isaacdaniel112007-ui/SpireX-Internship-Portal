import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/config";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth(["admin", "mentor", "student"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const { data: cert, error } = await auth.supabase
    .from("certificates")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !cert || !cert.storage_path) {
    return NextResponse.json({ error: "Certificate PDF not found." }, { status: 404 });
  }

  const client = isServiceRoleConfigured() ? createAdminClient() : auth.supabase;
  const { data: fileBlob, error: dlErr } = await client.storage
    .from("certificates")
    .download(cert.storage_path);

  if (dlErr || !fileBlob) {
    return NextResponse.json(
      { error: dlErr?.message ?? "Failed to download certificate file" },
      { status: 500 },
    );
  }

  const arrayBuffer = await fileBlob.arrayBuffer();
  return new NextResponse(arrayBuffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${cert.certificate_code}.pdf"`,
    },
  });
}
