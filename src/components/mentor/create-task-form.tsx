"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/progress";

export function CreateTaskForm({
  nextTaskNumber,
  defaultDomain,
  internships,
  assignedStudents = [],
}: {
  nextTaskNumber: number;
  defaultDomain: string;
  internships: Array<{ id: string; title: string; domain: string }>;
  assignedStudents?: Array<{ id: string; intern_id: string; full_name: string }>;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  const [taskNumber, setTaskNumber] = useState(nextTaskNumber);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [domain, setDomain] = useState(defaultDomain || internships[0]?.domain || "");
  const [internshipId, setInternshipId] = useState(internships[0]?.id ?? "");
  const [deadline, setDeadline] = useState("");
  const [resourceLinks, setResourceLinks] = useState("");
  const [audienceType, setAudienceType] = useState<"all_assigned" | "selected_students">(
    "all_assigned",
  );
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [imgFile, setImgFile] = useState<File | null>(null);

  function toggleStudent(id: string) {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  async function submitTask(isPublished: boolean) {
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.set("taskNumber", String(taskNumber));
      fd.set("title", title);
      fd.set("description", description);
      fd.set("instructions", instructions);
      fd.set("domain", domain);
      fd.set("internshipId", internshipId);
      fd.set("deadline", deadline);
      fd.set("resourceLinks", resourceLinks);
      fd.set("isPublished", String(isPublished));
      fd.set("audienceType", audienceType);
      for (const sid of selectedStudentIds) fd.append("studentIds", sid);
      if (pdfFile) fd.set("referencePdf", pdfFile);
      if (imgFile) fd.set("referenceImage", imgFile);

      const res = await fetch("/api/tasks", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as { error?: string; allocatedCount?: number };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to save task");
        return;
      }

      toast.success(
        isPublished
          ? `Task #${taskNumber} published (${data.allocatedCount ?? 0} intern(s) assigned).`
          : `Task #${taskNumber} saved as draft.`,
      );
      router.push("/mentor/tasks");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Task Details, Allocation & Reference Materials</CardTitle>
        <CardDescription>
          Allocate to all assigned interns or pick specific students/groups.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitTask(true);
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="taskNumber">Task Number</Label>
              <Input
                id="taskNumber"
                type="number"
                min={1}
                required
                value={taskNumber}
                onChange={(e) => setTaskNumber(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="internshipId">Internship Program</Label>
              <Select
                id="internshipId"
                value={internshipId}
                onChange={(e) => {
                  const prog = internships.find((i) => i.id === e.target.value);
                  setInternshipId(e.target.value);
                  if (prog) setDomain(prog.domain);
                }}
              >
                <option value="">General / All</option>
                {internships.map((prog) => (
                  <option key={prog.id} value={prog.id}>
                    {prog.title}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deadline">Task Deadline</Label>
              <Input
                id="deadline"
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="title">Task Title</Label>
              <Input
                id="title"
                required
                placeholder="Build Responsive Authentication Module"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="domain">Internship Domain</Label>
              <Input
                id="domain"
                required
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Allocate To</Label>
              <Select
                value={audienceType}
                onChange={(e) =>
                  setAudienceType(e.target.value as "all_assigned" | "selected_students")
                }
              >
                <option value="all_assigned">All My Assigned Students</option>
                <option value="selected_students">Selected Assigned Students</option>
              </Select>
            </div>
            {audienceType === "selected_students" && (
              <div className="space-y-1.5">
                <Label>Choose Students ({selectedStudentIds.length} selected)</Label>
                <div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                  {assignedStudents.length === 0 ? (
                    <p className="text-xs text-slate-500">No students assigned yet.</p>
                  ) : (
                    assignedStudents.map((s) => (
                      <label key={s.id} className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedStudentIds.includes(s.id)}
                          onChange={() => toggleStudent(s.id)}
                        />
                        <span>
                          {s.full_name} ({s.intern_id})
                        </span>
                      </label>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">Short Description</Label>
            <Textarea
              id="description"
              required
              rows={2}
              placeholder="Concise summary of the deliverable..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="instructions">Detailed Instructions</Label>
            <Textarea
              id="instructions"
              required
              rows={6}
              placeholder="Step-by-step requirements, acceptance criteria, and submission notes..."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="referencePdf">Reference PDF (Optional, max 15MB)</Label>
              <Input
                id="referencePdf"
                type="file"
                accept="application/pdf"
                onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="referenceImage">Reference Image / Mockup (Optional)</Label>
              <Input
                id="referenceImage"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setImgFile(e.target.files?.[0] ?? null)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="resourceLinks">Additional Resource Links (One URL per line)</Label>
            <Textarea
              id="resourceLinks"
              rows={3}
              placeholder="https://nextjs.org/docs&#10;https://supabase.com/docs"
              value={resourceLinks}
              onChange={(e) => setResourceLinks(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => void submitTask(false)}
            >
              <Save className="h-4 w-4" />
              Save as Draft
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Publish Task
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
