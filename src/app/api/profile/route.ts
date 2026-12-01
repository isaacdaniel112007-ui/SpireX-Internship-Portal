import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { profileUpdateSchema } from "@/lib/validation";

export async function PATCH(request: Request) {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid profile data" },
      { status: 400 },
    );
  }

  const { error } = await auth.supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone || null,
    })
    .eq("id", auth.user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
