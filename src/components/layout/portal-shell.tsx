"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  BarChart3,
  Bell,
  Briefcase,
  CalendarCheck,
  CheckCheck,
  ClipboardList,
  FileCheck,
  FileCode,
  GitMerge,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Presentation,
  Settings,
  TrendingUp,
  User,
  UserCheck,
  Users,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ROLE_NAV_ITEMS } from "@/lib/navigation";
import type { NotificationItem, Profile } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Users,
  UserCheck,
  Briefcase,
  GitMerge,
  ClipboardList,
  FileCode,
  Presentation,
  Video,
  CalendarCheck,
  Award,
  BarChart3,
  Bell,
  Settings,
  PlusCircle,
  FileCheck,
  TrendingUp,
  User,
};

export function PortalShell({
  profile,
  initialNotifications,
  children,
}: {
  profile: Profile;
  initialNotifications: NotificationItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialNotifications);

  const navItems = ROLE_NAV_ITEMS[profile.role];
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const profileHref =
    profile.role === "admin"
      ? "/admin/settings"
      : profile.role === "mentor"
        ? "/mentor/profile"
        : "/student/profile";

  const notificationsHref = `/${profile.role}/notifications`;

  async function handleLogout() {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Failed to sign out.");
    }
  }

  async function markNotificationRead(id: string) {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
    );
    await fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId: id }),
    });
  }

  async function markAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    toast.success("All notifications marked as read.");
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0f2942] text-white">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <BrandLogo dark />
        <button
          type="button"
          className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 py-3">
        <span className="inline-flex items-center rounded-md bg-white/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-blue-200">
          {profile.role} Workspace
        </span>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {navItems.map((item) => {
          const Icon = ICON_MAP[item.icon] ?? LayoutDashboard;
          const isExactRoot =
            item.href === "/admin" || item.href === "/mentor" || item.href === "/student";
          const isActive = isExactRoot
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-[#1d4ed8] text-white shadow-xs"
                  : "text-slate-300 hover:bg-white/10 hover:text-white",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
              {item.icon === "Bell" && unreadCount > 0 && (
                <span className="ml-auto rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-red-500/20 hover:text-white cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f8fafc]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:fixed lg:inset-y-0 lg:flex lg:flex-col">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw]">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div>
              <p className="text-sm font-semibold text-[#0f2942]">
                SpireX Foundation – Internship Management Portal
              </p>
              <p className="hidden text-xs text-slate-500 sm:block">
                Centralized Tasks, Submissions, Mentorship & Verifiable Credentials
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Notifications Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className="relative">
                  <Bell className="h-4 w-4 text-slate-600" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1d4ed8] px-1 text-[10px] font-bold text-white">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80 p-0">
                <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Notifications ({unreadCount} unread)
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1d4ed8] hover:underline cursor-pointer"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-slate-500">
                      No notifications yet.
                    </p>
                  ) : (
                    notifications.slice(0, 8).map((n) => (
                      <div
                        key={n.id}
                        className={cn(
                          "cursor-pointer px-3 py-2.5 transition-colors hover:bg-slate-50",
                          !n.is_read && "bg-blue-50/50",
                        )}
                        onClick={() => {
                          if (!n.is_read) void markNotificationRead(n.id);
                          if (n.link_url) router.push(n.link_url);
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-[#0f2942]">{n.title}</p>
                          {!n.is_read && (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#1d4ed8]" />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{n.message}</p>
                        <p className="mt-1 text-[10px] text-slate-400">
                          {formatDateTime(n.created_at)}
                        </p>
                      </div>
                    ))
                  )}
                </div>
                <div className="border-t border-slate-100 p-2">
                  <Link
                    href={notificationsHref}
                    className="block rounded-md py-1.5 text-center text-xs font-medium text-[#1d4ed8] hover:bg-slate-50"
                  >
                    View all notifications
                  </Link>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Profile Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left transition-colors hover:bg-slate-50 cursor-pointer"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0f2942] text-xs font-semibold text-white">
                    {profile.full_name.charAt(0).toUpperCase()}
                  </div>
                  <div className="hidden text-xs sm:block">
                    <p className="font-semibold text-slate-800">{profile.full_name}</p>
                    <p className="capitalize text-slate-500">{profile.role}</p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-2.5 py-2">
                  <p className="text-sm font-semibold text-[#0f2942]">{profile.full_name}</p>
                  <p className="text-xs text-slate-500 truncate">{profile.email}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => router.push(profileHref)}>
                  <User className="h-4 w-4 text-slate-500" />
                  <span>Profile & Account</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push(notificationsHref)}>
                  <Bell className="h-4 w-4 text-slate-500" />
                  <span>Notifications</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleLogout}
                  className="text-red-600 focus:bg-red-50 focus:text-red-700"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
