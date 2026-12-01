"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, RotateCcw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge, formatStatusLabel, statusToBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label, Textarea } from "@/components/ui/input";
import { SignedFileButton } from "@/components/shared/signed-file-button";
import { formatDateTime } from "@/lib/utils";

export interface MentorPptItem {
  id: string;
  week_number: number;
  task_range_start: number;
  task_range_end: number;
  file_name: string;
  storage_path: string;
  status: string;
  submitted_at: string;
  student_name: string;
  intern_id: string;
  feedback: Array<{ id: string; decision: string; comment: string; created_at: string }>;
}

export function PptVerifier({ items }: { items: MentorPptItem[] }) {
  const router = useRouter();
  const [active, setActive] = useState<MentorPptItem | null>(null);
  const [decision, setDecision] = useState<"approved" | "rejected" | "resubmission_required">(
    "approved",
  );
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleReview(e: React.FormEvent) {
    e.preventDefault();
    if (!active) return;
    setSaving(true);
    try {
      const res = await fetch("/api/mentor/ppts/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pptId: active.id,
          decision,
          comment,
        }),
      });
      const data = (await res.json()) as { error?: string; certificateIssued?: boolean };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to review PPT");
        return;
      }
      toast.success(
        data.certificateIssued
          ? "PPT approved and official certificate auto-issued!"
          : "PPT review recorded.",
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
      <div>
        <h1 className="text-2xl font-bold text-[#0f2942]">Weekly PPT Verification</h1>
        <p className="text-sm text-slate-500">
          Download and review weekly intern presentations (required after every 5 tasks).
        </p>
      </div>

      <div className="space-y-4">
        {items.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-slate-500">
              No weekly PPTs submitted by your assigned students yet.
            </CardContent>
          </Card>
        ) : (
          items.map((item) => (
            <Card key={item.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle>
                      Week {item.week_number} PPT (Tasks {item.task_range_start}–
                      {item.task_range_end})
                    </CardTitle>
                    <CardDescription>
                      {item.student_name} ({item.intern_id}) ·{" "}
                      {formatDateTime(item.submitted_at)}
                    </CardDescription>
                  </div>
                  <Badge variant={statusToBadgeVariant(item.status)}>
                    {formatStatusLabel(item.status)}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <SignedFileButton
                  bucket="ppt-files"
                  path={item.storage_path}
                  label={item.file_name}
                  mode="download"
                />

                {item.feedback.length > 0 && (
                  <div className="space-y-1 border-t border-slate-100 pt-2">
                    {item.feedback.map((fb) => (
                      <p key={fb.id} className="text-xs text-slate-600">
                        <span className="font-semibold capitalize">
                          {fb.decision.replaceAll("_", " ")}:
                        </span>{" "}
                        {fb.comment}
                      </p>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      setActive(item);
                      setDecision("approved");
                      setComment("Clear weekly summary and architecture walkthrough.");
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
              Week {active?.week_number} PPT — {formatStatusLabel(decision)}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleReview} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Mentor Feedback</Label>
              <Textarea
                required
                rows={4}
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
                Save Decision
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
