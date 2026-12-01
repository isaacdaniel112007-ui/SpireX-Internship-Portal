import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";

const patchPptReqSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  topic: z.string().trim().min(3).max(250).optional(),
  instructions: z.string().trim().min(5).max(4000).optional(),
  deadline: z.string().optional().nullable(),
  isPublished: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth(["admin", "mentor"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = patchPptReqSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid PPT requirement update" }, { status: 400 });
  }

  const d = parsed.data;
  const { error } = await auth.supabase
    .from("ppt_requirements")
    .update({
      ...(d.title !== undefined ? { title: d.title } : {}),
      ...(d.topic !== undefined ? { topic: d.topic } : {}),
      ...(d.instructions !== undefined ? { instructions: d.instructions } : {}),
      ...(d.deadline !== undefined
        ? { deadline: d.deadline ? new Date(d.deadline).toISOString() : null }
        : {}),
      ...(d.isPublished !== undefined ? { is_published: d.isPublished } : {}),
    })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth(["admin", "mentor"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const { error } = await auth.supabase.from("ppt_requirements").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
