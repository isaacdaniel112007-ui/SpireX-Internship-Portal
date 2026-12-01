"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import type { Task } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export function MentorTasksList({ tasks }: { tasks: Task[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Task | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  async function togglePublish(task: Task) {
    setBusyId(task.id);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !task.is_published }),
      });
      if (!res.ok) {
        toast.error("Failed to update task visibility");
        return;
      }
      toast.success(task.is_published ? "Task moved to draft." : "Task published to students.");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/tasks/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskNumber: editing.task_number,
          title: editing.title,
          description: editing.description,
          instructions: editing.instructions,
          domain: editing.domain,
          deadline: editing.deadline,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to update task");
        return;
      }
      toast.success("Task updated.");
      setEditing(null);
      router.refresh();
    } finally {
      setSavingEdit(false);
    }
  }

  async function deleteTask(task: Task) {
    if (!window.confirm(`Delete Task #${task.task_number}: ${task.title}?`)) return;
    setBusyId(task.id);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
      if (!res.ok) {
        toast.error("Failed to delete task");
        return;
      }
      toast.success("Task deleted.");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2942]">Published & Draft Tasks</h1>
          <p className="text-sm text-slate-500">
            Create, edit, publish, unpublish, or remove tasks for your assigned interns.
          </p>
        </div>
        <Button variant="primary" asChild>
          <Link href="/mentor/tasks/create">
            <Plus className="h-4 w-4" />
            Create Task
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>My Tasks ({tasks.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Title & Description</TableHead>
                <TableHead>Domain</TableHead>
                <TableHead>Deadline</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasks.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-slate-500">
                    You have not created any tasks yet.
                  </TableCell>
                </TableRow>
              ) : (
                tasks.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-semibold text-[#0f2942]">
                      #{t.task_number}
                    </TableCell>
                    <TableCell className="max-w-md">
                      <p className="font-medium text-slate-900">{t.title}</p>
                      <p className="text-xs text-slate-500 line-clamp-2">{t.description}</p>
                    </TableCell>
                    <TableCell className="text-xs">{t.domain}</TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {formatDate(t.deadline)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={t.is_published ? "success" : "warning"}>
                        {t.is_published ? "Published" : "Draft"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setEditing(t)}
                          title="Edit task"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busyId === t.id}
                          onClick={() => togglePublish(t)}
                        >
                          {t.is_published ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" />
                              Unpublish
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              Publish
                            </>
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-red-600 hover:bg-red-50"
                          disabled={busyId === t.id}
                          onClick={() => deleteTask(t)}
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

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit Task #{editing?.task_number}</DialogTitle>
          </DialogHeader>
          {editing && (
            <form onSubmit={saveEdit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Task #</Label>
                  <Input
                    type="number"
                    min={1}
                    value={editing.task_number}
                    onChange={(e) =>
                      setEditing({ ...editing, task_number: Number(e.target.value) })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Domain</Label>
                  <Input
                    value={editing.domain}
                    onChange={(e) => setEditing({ ...editing, domain: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Title</Label>
                <Input
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Description</Label>
                <Textarea
                  required
                  rows={2}
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Instructions</Label>
                <Textarea
                  required
                  rows={4}
                  value={editing.instructions}
                  onChange={(e) => setEditing({ ...editing, instructions: e.target.value })}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={savingEdit}>
                  {savingEdit && <Loader2 className="h-4 w-4 animate-spin" />}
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
