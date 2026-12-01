"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge, formatStatusLabel, statusToBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { Progress, Select } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate } from "@/lib/utils";

export interface AdminStudentRow {
  id: string;
  intern_id: string;
  full_name: string;
  email: string;
  phone: string;
  college_name: string;
  department: string;
  course: string;
  domain: string;
  start_date: string;
  end_date: string;
  status: string;
  mentor_name: string | null;
  completion_percentage: number;
}

export function StudentsManager({
  students,
  internships,
  mentors,
}: {
  students: AdminStudentRow[];
  internships: Array<{ id: string; title: string; domain: string; start_date: string; end_date: string }>;
  mentors: Array<{ id: string; full_name: string; specialization: string }>;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<AdminStudentRow | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    phone: "",
    collegeName: "",
    department: "",
    course: "",
    internshipId: internships[0]?.id ?? "",
    domain: internships[0]?.domain ?? "",
    mentorId: "",
    startDate: internships[0]?.start_date ?? new Date().toISOString().slice(0, 10),
    endDate: internships[0]?.end_date ?? new Date(Date.now() + 28 * 86400000).toISOString().slice(0, 10),
  });

  const filtered = useMemo(() => {
    return students.filter((s) => {
      const q = search.trim().toLowerCase();
      const matchesQ =
        !q ||
        s.full_name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.intern_id.toLowerCase().includes(q) ||
        s.domain.toLowerCase().includes(q) ||
        s.college_name.toLowerCase().includes(q);
      const matchesStatus = statusFilter === "all" || s.status === statusFilter;
      return matchesQ && matchesStatus;
    });
  }, [students, search, statusFilter]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to create student");
        return;
      }
      toast.success("Student account created and Intern ID assigned.");
      setCreateOpen(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/students/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: editing.full_name,
          phone: editing.phone,
          collegeName: editing.college_name,
          department: editing.department,
          course: editing.course,
          domain: editing.domain,
          startDate: editing.start_date,
          endDate: editing.end_date,
          status: editing.status,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Update failed");
        return;
      }
      toast.success("Student updated.");
      setEditing(null);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(student: AdminStudentRow) {
    if (!window.confirm(`Remove or deactivate ${student.full_name} (${student.intern_id})?`)) {
      return;
    }
    const res = await fetch(`/api/admin/students/${student.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      toast.error(data.error ?? "Failed to remove student");
      return;
    }
    toast.success("Student account removed.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2942]">Student Management</h1>
          <p className="text-sm text-slate-500">
            Provision intern accounts, track internship duration, and monitor progress.
          </p>
        </div>

        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button variant="primary">
              <Plus className="h-4 w-4" />
              Add Student
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create Student / Intern Account</DialogTitle>
              <DialogDescription>
                An Intern ID (e.g. SPX-2026-1001) will be generated automatically.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Full Name</Label>
                <Input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Temporary Password</Label>
                <Input
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Phone Number</Label>
                <Input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>College Name</Label>
                <Input
                  required
                  value={form.collegeName}
                  onChange={(e) => setForm({ ...form, collegeName: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Department</Label>
                <Input
                  required
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Course</Label>
                <Input
                  required
                  value={form.course}
                  onChange={(e) => setForm({ ...form, course: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Internship Program</Label>
                <Select
                  value={form.internshipId}
                  onChange={(e) => {
                    const prog = internships.find((i) => i.id === e.target.value);
                    setForm({
                      ...form,
                      internshipId: e.target.value,
                      domain: prog?.domain ?? form.domain,
                      startDate: prog?.start_date ?? form.startDate,
                      endDate: prog?.end_date ?? form.endDate,
                    });
                  }}
                >
                  {internships.map((prog) => (
                    <option key={prog.id} value={prog.id}>
                      {prog.title}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Internship Domain</Label>
                <Input
                  required
                  value={form.domain}
                  onChange={(e) => setForm({ ...form, domain: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Assign Mentor (Optional)</Label>
                <Select
                  value={form.mentorId}
                  onChange={(e) => setForm({ ...form, mentorId: e.target.value })}
                >
                  <option value="">Assign later</option>
                  {mentors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name} ({m.specialization})
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Start Date</Label>
                <Input
                  type="date"
                  required
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>End Date</Label>
                <Input
                  type="date"
                  required
                  value={form.endDate}
                  onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                />
              </div>

              <DialogFooter className="sm:col-span-2">
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={submitting}>
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create Student
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>Intern Directory ({filtered.length})</CardTitle>
            <div className="flex flex-wrap gap-2">
              <div className="relative w-64">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search name, ID, domain, college..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select
                className="w-40"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Intern ID</TableHead>
                <TableHead>Student</TableHead>
                <TableHead>College / Course</TableHead>
                <TableHead>Domain</TableHead>
                <TableHead>Mentor</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="py-10 text-center text-slate-500">
                    No student records match your filters.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-xs font-semibold text-[#0f2942]">
                      {s.intern_id}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-slate-900">{s.full_name}</p>
                      <p className="text-xs text-slate-500">{s.email}</p>
                    </TableCell>
                    <TableCell>
                      <p className="text-xs font-medium">{s.college_name}</p>
                      <p className="text-xs text-slate-500">
                        {s.course} · {s.department}
                      </p>
                    </TableCell>
                    <TableCell className="text-xs">{s.domain}</TableCell>
                    <TableCell className="text-xs">
                      {s.mentor_name ?? <span className="text-amber-600">Unassigned</span>}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {formatDate(s.start_date)} – {formatDate(s.end_date)}
                    </TableCell>
                    <TableCell className="w-32">
                      <div className="space-y-1">
                        <span className="text-xs font-semibold text-[#0f2942]">
                          {s.completion_percentage}%
                        </span>
                        <Progress value={s.completion_percentage} />
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusToBadgeVariant(s.status)}>
                        {formatStatusLabel(s.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" asChild title="View profile">
                          <Link href={`/admin/students/${s.id}`}>
                            <Eye className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setEditing(s)}
                          title="Edit student"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                          onClick={() => handleDelete(s)}
                          title="Delete student"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit Student Details</DialogTitle>
            <DialogDescription>{editing?.intern_id}</DialogDescription>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleUpdate} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Full Name</Label>
                <Input
                  value={editing.full_name}
                  onChange={(e) => setEditing({ ...editing, full_name: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input
                  value={editing.phone}
                  onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>College Name</Label>
                <Input
                  value={editing.college_name}
                  onChange={(e) => setEditing({ ...editing, college_name: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Domain</Label>
                <Input
                  value={editing.domain}
                  onChange={(e) => setEditing({ ...editing, domain: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Account Status</Label>
                <Select
                  value={editing.status}
                  onChange={(e) => setEditing({ ...editing, status: e.target.value })}
                >
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="inactive">Inactive</option>
                  <option value="suspended">Suspended</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>End Date</Label>
                <Input
                  type="date"
                  value={editing.end_date}
                  onChange={(e) => setEditing({ ...editing, end_date: e.target.value })}
                />
              </div>
              <DialogFooter className="sm:col-span-2">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={submitting}>
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Changes
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
