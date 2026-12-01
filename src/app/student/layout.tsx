import React from "react";
import { PortalShell } from "@/components/layout/portal-shell";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { NotificationItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireRole(["student"]);
  const supabase = await createClient();

  const { data: notifications } = await supabase
    .from("notifications")
    .select("*")
    .eq("recipient_id", ctx.userId)
    .order("created_at", { ascending: false })
    .limit(20);

  return (
    <PortalShell
      profile={ctx.profile}
      initialNotifications={(notifications ?? []) as NotificationItem[]}
    >
      {children}
    </PortalShell>
  );
}
