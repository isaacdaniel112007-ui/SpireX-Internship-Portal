"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/layout/empty-state";
import type { NotificationItem } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";

export function NotificationsView({
  initialItems,
}: {
  initialItems: NotificationItem[];
}) {
  const [items, setItems] = useState(initialItems);
  const unread = items.filter((i) => !i.is_read).length;

  async function markOne(id: string) {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, is_read: true } : i)));
    await fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId: id }),
    });
  }

  async function markAll() {
    setItems((prev) => prev.map((i) => ({ ...i, is_read: true })));
    const res = await fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    if (res.ok) toast.success("All notifications marked as read.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2942]">Notifications</h1>
          <p className="text-sm text-slate-500">
            Activity updates for tasks, submissions, meetings, PPTs, and certificates.
          </p>
        </div>
        {unread > 0 && (
          <Button variant="outline" onClick={markAll}>
            <CheckCheck className="h-4 w-4" />
            Mark All Read ({unread})
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="You will see task alerts, submission updates, and meeting reminders here."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Recent Alerts ({items.length})</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100 p-0">
            {items.map((n) => (
              <div
                key={n.id}
                className={cn(
                  "flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between",
                  !n.is_read && "bg-blue-50/40",
                )}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#0f2942]">{n.title}</span>
                    <Badge variant={n.is_read ? "secondary" : "primary"}>{n.category}</Badge>
                    {!n.is_read && (
                      <span className="text-[11px] font-semibold text-[#1d4ed8]">Unread</span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600">{n.message}</p>
                  <p className="text-xs text-slate-400">{formatDateTime(n.created_at)}</p>
                </div>

                <div className="flex items-center gap-2">
                  {n.link_url && (
                    <Button variant="outline" size="sm" asChild>
                      <Link href={n.link_url}>
                        Open
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  )}
                  {!n.is_read && (
                    <Button variant="ghost" size="sm" onClick={() => markOne(n.id)}>
                      Mark Read
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
