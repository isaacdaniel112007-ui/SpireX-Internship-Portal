import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";

export async function POST(request: Request) {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;

  const body = (await request.json().catch(() => ({}))) as {
    notificationId?: string;
    markAll?: boolean;
  };

  const now = new Date().toISOString();

  if (body.markAll) {
    const { error } = await auth.supabase
      .from("notifications")
      .update({ is_read: true, read_at: now })
      .eq("recipient_id", auth.user.id)
      .eq("is_read", false);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }

  if (body.notificationId) {
    const { error } = await auth.supabase
      .from("notifications")
      .update({ is_read: true, read_at: now })
      .eq("id", body.notificationId)
      .eq("recipient_id", auth.user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Provide notificationId or markAll." }, { status: 400 });
}
