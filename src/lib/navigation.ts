import type { UserRole } from "@/lib/types";

export interface NavItem {
  label: string;
  href: string;
  icon: string;
}

export const ROLE_NAV_ITEMS: Record<UserRole, NavItem[]> = {
  admin: [
    { label: "Dashboard", href: "/admin", icon: "LayoutDashboard" },
    { label: "Students", href: "/admin/students", icon: "Users" },
    { label: "Mentors", href: "/admin/mentors", icon: "UserCheck" },
    { label: "Internship Programs", href: "/admin/internships", icon: "Briefcase" },
    { label: "Mentor Allocation", href: "/admin/allocations", icon: "GitMerge" },
    { label: "Task Management", href: "/admin/tasks", icon: "ClipboardList" },
    { label: "Submissions", href: "/admin/submissions", icon: "FileCode" },
    { label: "PPT Management", href: "/admin/ppts", icon: "Presentation" },
    { label: "Meetings", href: "/admin/meetings", icon: "Video" },
    { label: "Attendance", href: "/admin/attendance", icon: "CalendarCheck" },
    { label: "Certificates", href: "/admin/certificates", icon: "Award" },
    { label: "Reports", href: "/admin/reports", icon: "BarChart3" },
    { label: "Notifications", href: "/admin/notifications", icon: "Bell" },
    { label: "Settings", href: "/admin/settings", icon: "Settings" },
  ],
  mentor: [
    { label: "Dashboard", href: "/mentor", icon: "LayoutDashboard" },
    { label: "My Students", href: "/mentor/students", icon: "Users" },
    { label: "Create Tasks", href: "/mentor/tasks/create", icon: "PlusCircle" },
    { label: "Published Tasks", href: "/mentor/tasks", icon: "ClipboardList" },
    { label: "Task Submissions", href: "/mentor/submissions", icon: "FileCheck" },
    { label: "PPT Verification", href: "/mentor/ppts", icon: "Presentation" },
    { label: "Meetings", href: "/mentor/meetings", icon: "Video" },
    { label: "Attendance", href: "/mentor/attendance", icon: "CalendarCheck" },
    { label: "Student Progress", href: "/mentor/progress", icon: "TrendingUp" },
    { label: "Notifications", href: "/mentor/notifications", icon: "Bell" },
    { label: "Profile", href: "/mentor/profile", icon: "User" },
  ],
  student: [
    { label: "Dashboard", href: "/student", icon: "LayoutDashboard" },
    { label: "My Profile", href: "/student/profile", icon: "User" },
    { label: "Daily Tasks", href: "/student/tasks", icon: "ClipboardList" },
    { label: "My Submissions", href: "/student/submissions", icon: "FileCode" },
    { label: "Weekly PPT", href: "/student/ppts", icon: "Presentation" },
    { label: "Meetings", href: "/student/meetings", icon: "Video" },
    { label: "Attendance", href: "/student/attendance", icon: "CalendarCheck" },
    { label: "Progress", href: "/student/progress", icon: "TrendingUp" },
    { label: "Certificates", href: "/student/certificate", icon: "Award" },
    { label: "Notifications", href: "/student/notifications", icon: "Bell" },
  ],
};
