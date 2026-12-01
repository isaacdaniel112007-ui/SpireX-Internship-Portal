"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ExternalLink, Loader2, RotateCcw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge, formatStatusLabel, statusToBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/progress";
import { SignedFileButton } from "@/components/shared/signed-file-button";
import { formatDateTime } from "@/lib/utils";

export interface MentorSubmissionItem {
  id: string;
  github_url: string;
  comments: string | null;
  status: string;
  attempt_number: number;
  submitted_at: string;
  student_name: string;
  intern_id: string;
  task_number: number;
  task_title: string;
  files: Array<{ id: string; file_name: string; storage_path: string }>;
  feedback: Array<{ id: string; decision: string; comment: string; created_at: string }>;
}

export function SubmissionVerifier({ items }: { items: MentorSubmissionItem[] }) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState("all");
  const [active, setActive] = useState<MentorSubmissionItem | null>(null);
  const [decision, setDecision] = useState<"approved" | "rejected" | "resubmission_required">(
    "approved",
  );
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  const filtered = items.filter((i) => statusFilter === "all" || i.status === statusFilter);

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!active) return;
    setSaving(true);
    try {
      const res = await fetch("/api/mentor/submissions/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: active.id,
          decision,
          comment,
        }),
      });
      const data = (await res.json()) as { error?: string; certificateIssued?: boolean };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to save review");
        return;
      }
      toast.success(
        data.certificateIssued
          ? "Submission approved and official certificate auto-issued!"
          : "Verification saved and student notified.",
      );
      setActive(null);
      setComment("");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2942]">Task Submission Verification</h1>
          <p className="text-sm text-slate-500">
            Inspect GitHub repositories, review screenshots, and record verification feedback.
          </p>
        </div>
        <Select
          className="w-52"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All Submissions</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under Review</option>
          <option value="approved">Approved</option>
          <option value="resubmission_required">Resubmission Required</option>
          <option value="rejected">Rejected</option>
        </Select>
      </div>

      <div className="space-y-4">
        {filtered.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-slate-500">
              No submissions match the selected status.
            </CardContent>
          </Card>
        ) : (
          filtered.map((item) => (
            <Card key={item.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle>
                      Task #{item.task_number}: {item.task_title}
                    </CardTitle>
                    <CardDescription>
                      {item.student_name} ({item.intern_id}) · Attempt #{item.attempt_number} ·{" "}
                      {formatDateTime(item.submitted_at)}
                    </CardDescription>
                  </div>
                  <Badge variant={statusToBadgeVariant(item.status)}>
                    {formatStatusLabel(item.status)}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" size="sm" asChild>
                    <a href={item.github_url} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-3.5 w-3.5" />
                      GitHub Repository
                    </a>
                  </Button>
                  {item.files.map((f) => (
                    <SignedFileButton
                      key={f.id}
                      bucket="submission-screenshots"
                      path={f.storage_path}
                      label={f.file_name}
                    />
                  ))}
                </div>

                {item.comments && (
                  <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                    <span className="font-semibold">Student note:</span> {item.comments}
                  </p>
                )}

                {item.feedback.length > 0 && (
                  <div className="space-y-1.5 border-t border-slate-100 pt-2">
                    <p className="text-xs font-semibold text-slate-600">Verification History</p>
                    {item.feedback.map((fb) => (
                      <p key={fb.id} className="text-xs text-slate-600">
                        <span className="font-semibold capitalize">
                          {fb.decision.replaceAll("_", " ")}:
                        </span>{" "}
                        {fb.comment} ({formatDateTime(fb.created_at)})
                      </p>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      setActive(item);
                      setDecision("approved");
                      setComment("Great work! All acceptance criteria verified.");
                    }}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setActive(item);
                      setDecision("resubmission_required");
                      setComment("");
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Request Resubmission
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      setActive(item);
                      setDecision("rejected");
                      setComment("");
                    }}
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Dialog open={Boolean(active)} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Verify Task #{active?.task_number} —{" "}
              {formatStatusLabel(decision)}
            </DialogTitle>
            <DialogDescription>
              {active?.student_name} ({active?.intern_id})
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitReview} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Verification Feedback</Label>
              <Textarea
                required
                rows={4}
                placeholder="Provide clear, constructive review comments..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setActive(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm {formatStatusLabel(decision)}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
