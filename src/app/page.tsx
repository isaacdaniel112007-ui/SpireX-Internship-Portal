import { redirect } from "next/navigation";
import { getAuthContext, getRoleDashboardPath } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const ctx = await getAuthContext();
  if (ctx) {
    redirect(getRoleDashboardPath(ctx.profile.role));
  }
  redirect("/login");
}
