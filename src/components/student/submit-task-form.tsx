"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";

export function SubmitTaskForm({
  taskId,
  taskNumber,
  currentStatus,
  defaultGithubUrl = "",
}: {
  taskId: string;
  taskNumber: number;
  currentStatus: string;
  defaultGithubUrl?: string;
}) {
  const router = useRouter();
  const [githubUrl, setGithubUrl] = useState(defaultGithubUrl);
  const [comments, setComments] = useState("");
  const [shot1, setShot1] = useState<File | null>(null);
  const [shot2, setShot2] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isLocked = currentStatus === "approved";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!shot1) {
      toast.error("Please upload Screenshot 1.");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.set("taskId", taskId);
      fd.set("githubUrl", githubUrl);
      fd.set("comments", comments);
      fd.set("screenshot1", shot1);
      if (shot2) fd.set("screenshot2", shot2);

      const res = await fetch("/api/student/submissions", {
        method: "POST",
        body: fd,
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to submit task");
        return;
      }

      toast.success(`Task #${taskNumber} submitted for mentor verification!`);
      setComments("");
      setShot1(null);
      setShot2(null);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {currentStatus === "not_submitted" ? "Submit Your Work" : "Update / Resubmit Work"}
        </CardTitle>
        <CardDescription>
          Provide a valid GitHub repository URL and 1–2 implementation screenshots (PNG/JPG/WEBP).
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLocked ? (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            This task has been approved by your mentor and is marked Completed.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="githubUrl">GitHub Repository URL</Label>
              <Input
                id="githubUrl"
                type="url"
                required
                placeholder="https://github.com/username/project-repo"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="shot1">Screenshot 1 (Required)</Label>
                <Input
                  id="shot1"
                  type="file"
                  required
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => setShot1(e.target.files?.[0] ?? null)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="shot2">Screenshot 2 (Optional)</Label>
                <Input
                  id="shot2"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => setShot2(e.target.files?.[0] ?? null)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="comments">Additional Comments</Label>
              <Textarea
                id="comments"
                rows={3}
                placeholder="Summarize what you built, test results, or notes for your mentor..."
                value={comments}
                onChange={(e) => setComments(e.target.value)}
              />
            </div>

            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UploadCloud className="h-4 w-4" />
              )}
              Submit Task #{taskNumber}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
