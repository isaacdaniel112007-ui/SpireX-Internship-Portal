"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Switch } from "@/components/ui/tabs";
import type { InternshipSettings } from "@/lib/types";

export function SettingsForm({ initial }: { initial: InternshipSettings }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    organizationName: initial.organization_name,
    portalTitle: initial.portal_title,
    defaultRequiredTasks: initial.default_required_tasks,
    tasksPerPpt: initial.tasks_per_ppt,
    minAttendancePercentage: Number(initial.min_attendance_percentage),
    maxFileSizeMb: initial.max_file_size_mb,
    authorizedSignatoryName: initial.authorized_signatory_name,
    authorizedSignatoryTitle: initial.authorized_signatory_title,
    aiAssistantEnabled: initial.ai_assistant_enabled,
    autoIssueCertificates: initial.auto_issue_certificates,
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to save settings");
        return;
      }
      toast.success("Portal settings updated.");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0f2942]">Portal Settings</h1>
        <p className="text-sm text-slate-500">
          Configure global internship thresholds, certificate signatory details, and AI assistant controls.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Organization & Signatory</CardTitle>
            <CardDescription>Printed directly on generated official PDF certificates.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Organization Name</Label>
              <Input
                value={form.organizationName}
                onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Portal Title</Label>
              <Input
                value={form.portalTitle}
                onChange={(e) => setForm({ ...form, portalTitle: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Authorized Signatory Name</Label>
              <Input
                value={form.authorizedSignatoryName}
                onChange={(e) => setForm({ ...form, authorizedSignatoryName: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Authorized Signatory Title</Label>
              <Input
                value={form.authorizedSignatoryTitle}
                onChange={(e) => setForm({ ...form, authorizedSignatoryTitle: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Eligibility & Automation Rules</CardTitle>
            <CardDescription>Default thresholds applied across cohorts and uploads.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Default Required Tasks</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.defaultRequiredTasks}
                  onChange={(e) =>
                    setForm({ ...form, defaultRequiredTasks: Number(e.target.value) })
                  }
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
                <Label>Max File Size (MB)</Label>
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={form.maxFileSizeMb}
                  onChange={(e) => setForm({ ...form, maxFileSizeMb: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
              <div>
                <p className="text-sm font-medium text-slate-900">Enable AI Student Assistant</p>
                <p className="text-xs text-slate-500">
                  Provides concept explanations and debugging hints without modifying verification state.
                </p>
              </div>
              <Switch
                checked={form.aiAssistantEnabled}
                onCheckedChange={(checked) => setForm({ ...form, aiAssistantEnabled: checked })}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
              <div>
                <p className="text-sm font-medium text-slate-900">
                  Auto-Issue Certificates on Eligibility
                </p>
                <p className="text-xs text-slate-500">
                  Automatically generates the official PDF when the final requirement is approved.
                </p>
              </div>
              <Switch
                checked={form.autoIssueCertificates}
                onCheckedChange={(checked) =>
                  setForm({ ...form, autoIssueCertificates: checked })
                }
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <Button type="submit" variant="primary" disabled={saving}>
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        Save Portal Settings
      </Button>
    </form>
  );
}
