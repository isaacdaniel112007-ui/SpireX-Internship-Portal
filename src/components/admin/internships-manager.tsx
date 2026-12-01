"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge, formatStatusLabel, statusToBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Internship } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export function InternshipsManager({ internships }: { internships: Internship[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: "",
    domain: "",
    description: "",
    durationWeeks: 4,
    requiredTasks: 20,
    tasksPerPpt: 5,
    minAttendancePercentage: 75,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 28 * 86400000).toISOString().slice(0, 10),
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/internships", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to create internship");
        return;
      }
      toast.success("Internship program created.");
      setOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(prog: Internship) {
    const next = prog.status === "active" ? "completed" : "active";
    const res = await fetch("/api/admin/internships", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: prog.id, status: next }),
    });
    if (res.ok) {
      toast.success(`Program marked as ${next}.`);
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2942]">Internship Programs</h1>
          <p className="text-sm text-slate-500">
            Configure cohort duration, required task count, PPT cadence, and attendance thresholds.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="primary">
              <Plus className="h-4 w-4" />
              New Program
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>Create Internship Program</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Program Title</Label>
                <Input
                  required
                  placeholder="Full-Stack Engineering Cohort Q4"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Domain</Label>
                <Input
                  required
                  placeholder="Full-Stack Web Development"
                  value={form.domain}
                  onChange={(e) => setForm({ ...form, domain: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Duration (Weeks)</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.durationWeeks}
                  onChange={(e) => setForm({ ...form, durationWeeks: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Required Tasks</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.requiredTasks}
                  onChange={(e) => setForm({ ...form, requiredTasks: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Tasks per Weekly PPT</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.tasksPerPpt}
                  onChange={(e) => setForm({ ...form, tasksPerPpt: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Min Attendance (%)</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={form.minAttendancePercentage}
                  onChange={(e) =>
                    setForm({ ...form, minAttendancePercentage: Number(e.target.value) })
                  }
                />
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
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Description</Label>
                <Textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <DialogFooter className="sm:col-span-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create Program
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Cohorts ({internships.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Program</TableHead>
                <TableHead>Domain</TableHead>
                <TableHead>Requirements</TableHead>
                <TableHead>Dates</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {internships.map((prog) => (
                <TableRow key={prog.id}>
                  <TableCell>
                    <p className="font-semibold text-[#0f2942]">{prog.title}</p>
                    <p className="text-xs text-slate-500">{prog.duration_weeks} weeks</p>
                  </TableCell>
                  <TableCell className="text-xs">{prog.domain}</TableCell>
                  <TableCell className="text-xs">
                    {prog.required_tasks} tasks · PPT every {prog.tasks_per_ppt} tasks ·{" "}
                    {prog.min_attendance_percentage}% attendance
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">
                    {formatDate(prog.start_date)} – {formatDate(prog.end_date)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusToBadgeVariant(prog.status)}>
                      {formatStatusLabel(prog.status)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" onClick={() => toggleStatus(prog)}>
                      {prog.status === "active" ? "Mark Completed" : "Activate"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
