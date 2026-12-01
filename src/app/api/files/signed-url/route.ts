import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/config";

const signedUrlSchema = z.object({
  bucket: z.enum([
    "task-resources",
    "submission-screenshots",
    "ppt-files",
    "certificates",
    "branding-assets",
  ]),
  path: z.string().min(1),
});

export async function POST(request: Request) {
  const auth = await requireApiAuth(["admin", "mentor", "student"]);
  if ("error" in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = signedUrlSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid bucket or path" }, { status: 400 });
  }

  const client = isServiceRoleConfigured() ? createAdminClient() : auth.supabase;
  const { data, error } = await client.storage
    .from(parsed.data.bucket)
    .createSignedUrl(parsed.data.path, 300);

  if (error || !data?.signedUrl) {
    return NextResponse.json(
      { error: error?.message ?? "Could not generate signed URL" },
      { status: 400 },
    );
  }

  return NextResponse.json({ signedUrl: data.signedUrl });
}
