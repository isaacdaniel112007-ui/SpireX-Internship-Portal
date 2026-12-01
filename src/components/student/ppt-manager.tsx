"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Loader2, Presentation, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Badge, formatStatusLabel, statusToBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { SignedFileButton } from "@/components/shared/signed-file-button";
import { formatDateTime } from "@/lib/utils";

export interface StudentPptSlot {
  requirementId: string | null;
  weekNumber: number;
  rangeStart: number;
  rangeEnd: number;
  title: string;
  topic: string | null;
  instructions: string | null;
  deadline: string | null;
  submission: {
    id: string;
    file_name: string;
    file_size: number;
    storage_path: string;
    status: string;
    attempt_number: number;
    submitted_at: string;
    feedback: Array<{ decision: string; comment: string; created_at?: string }>;
    history: Array<{ new_status: string; note: string | null; created_at: string }>;
  } | null;
}

export function PptManager({ slots }: { slots: StudentPptSlot[] }) {
  const router = useRouter();
  const [selectedFiles, setSelectedFiles] = useState<Record<number, File | null>>({});
  const [uploadingWeek, setUploadingWeek] = useState<number | null>(null);

  async function uploadWeek(slot: StudentPptSlot) {
    const file = selectedFiles[slot.weekNumber];
    if (!file) {
      toast.error("Choose a .ppt or .pptx file first.");
      return;
    }

    setUploadingWeek(slot.weekNumber);
    try {
      const fd = new FormData();
      fd.set("weekNumber", String(slot.weekNumber));
      if (slot.requirementId) fd.set("pptRequirementId", slot.requirementId);
      fd.set("pptFile", file);

      const res = await fetch("/api/student/ppts", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Upload failed");
        return;
      }

      toast.success(`Week ${slot.weekNumber} PPT uploaded for verification.`);
      router.refresh();
    } finally {
      setUploadingWeek(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0f2942]">Weekly PPT Submissions</h1>
        <p className="text-sm text-slate-500">
          Review assigned weekly PPT topics, instructions, and deadlines, then upload your
          PowerPoint (.ppt / .pptx) presentation.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {slots.map((slot) => {
          const sub = slot.submission;
          const isApproved = sub?.status === "approved";
          return (
            <Card key={`${slot.weekNumber}-${slot.requirementId ?? "slot"}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-[#1d4ed8]">
                      <Presentation className="h-4 w-4" />
                    </div>
                    <div>
                      <CardTitle className="text-base">{slot.title}</CardTitle>
                      <CardDescription>
                        Week {slot.weekNumber} · Tasks {slot.rangeStart}–{slot.rangeEnd}
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant={statusToBadgeVariant(sub?.status ?? "not_submitted")}>
                    {formatStatusLabel(sub?.status ?? "not_submitted")}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {(slot.topic || slot.instructions || slot.deadline) && (
                  <div className="space-y-1.5 rounded-lg border border-blue-100 bg-blue-50/40 p-3 text-xs text-slate-700">
                    {slot.topic && (
                      <p>
                        <span className="font-semibold text-[#0f2942]">Topic:</span> {slot.topic}
                      </p>
                    )}
                    {slot.instructions && (
                      <p className="whitespace-pre-wrap">
                        <span className="font-semibold text-[#0f2942]">Instructions:</span>{" "}
                        {slot.instructions}
                      </p>
                    )}
                    {slot.deadline && (
                      <p className="flex items-center gap-1 text-slate-600">
                        <CalendarClock className="h-3.5 w-3.5 text-[#1d4ed8]" />
                        Deadline: {formatDateTime(slot.deadline)}
                      </p>
                    )}
                  </div>
                )}

                {sub && (
                  <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <SignedFileButton
                        bucket="ppt-files"
                        path={sub.storage_path}
                        label={sub.file_name}
                        mode="download"
                      />
                      <span className="text-slate-500">
                        Attempt #{sub.attempt_number} ·{" "}
                        {Math.max(1, Math.round(sub.file_size / 1024))} KB ·{" "}
                        {formatDateTime(sub.submitted_at)}
                      </span>
                    </div>
                    {sub.feedback.map((fb, idx) => (
                      <p key={idx} className="rounded bg-white p-2 text-slate-700 border border-slate-100">
                        <span className="font-semibold">Reviewer feedback:</span> {fb.comment}
                      </p>
                    ))}
                    {sub.history.length > 0 && (
                      <div className="space-y-0.5 pt-1 text-[11px] text-slate-500">
                        {sub.history.slice(0, 3).map((h, i) => (
                          <p key={i}>
                            {formatStatusLabel(h.new_status)}: {h.note ?? "Updated"} (
                            {formatDateTime(h.created_at)})
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {!isApproved && (
                  <div className="space-y-2">
                    <Label htmlFor={`ppt-${slot.weekNumber}`} className="text-xs">
                      {sub ? "Resubmit Presentation (.ppt/.pptx)" : "Upload Presentation (.ppt/.pptx)"}
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        id={`ppt-${slot.weekNumber}`}
                        type="file"
                        accept=".ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                        onChange={(e) =>
                          setSelectedFiles((prev) => ({
                            ...prev,
                            [slot.weekNumber]: e.target.files?.[0] ?? null,
                          }))
                        }
                      />
                      <Button
                        type="button"
                        variant="primary"
                        disabled={uploadingWeek === slot.weekNumber}
                        onClick={() => uploadWeek(slot)}
                      >
                        {uploadingWeek === slot.weekNumber ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <UploadCloud className="h-4 w-4" />
                        )}
                        Upload
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
