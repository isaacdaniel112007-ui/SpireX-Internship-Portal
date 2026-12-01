import { NotificationsView } from "@/components/shared/notifications-view";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { NotificationItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function StudentNotificationsPage() {
  const ctx = await requireRole(["student"]);
  const supabase = await createClient();

  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("recipient_id", ctx.userId)
    .order("created_at", { ascending: false })
    .limit(50);

  return <NotificationsView initialItems={(data ?? []) as NotificationItem[]} />;
}
