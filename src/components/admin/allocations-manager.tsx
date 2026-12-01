"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { GitMerge, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/input";
import { Select } from "@/components/ui/progress";

interface MentorOption {
  id: string;
  full_name: string;
  specialization: string;
  max_students: number;
  students: Array<{ id: string; intern_id: string; full_name: string; domain: string }>;
}

interface StudentOption {
  id: string;
  intern_id: string;
  full_name: string;
  domain: string;
  current_mentor_name: string | null;
}

export function AllocationsManager({
  mentors,
  students,
}: {
  mentors: MentorOption[];
  students: StudentOption[];
}) {
  const router = useRouter();
  const [selectedMentor, setSelectedMentor] = useState(mentors[0]?.id ?? "");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  function toggleStudent(id: string) {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function handleAllocate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedMentor || selectedStudentIds.length === 0) {
      toast.error("Select a mentor and at least one student.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/allocations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mentorId: selectedMentor,
          studentIds: selectedStudentIds,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Allocation failed");
        return;
      }
      toast.success(`Assigned ${selectedStudentIds.length} student(s) successfully.`);
      setSelectedStudentIds([]);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0f2942]">Mentor Allocation</h1>
        <p className="text-sm text-slate-500">
          Assign or reassign one or multiple interns to a mentor and sync published tasks.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Assign Students</CardTitle>
            <CardDescription>
              Select target mentor and check students below to allocate.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAllocate} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Target Mentor</Label>
                <Select
                  value={selectedMentor}
                  onChange={(e) => setSelectedMentor(e.target.value)}
                >
                  {mentors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name} ({m.students.length}/{m.max_students})
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Select Students ({selectedStudentIds.length} chosen)</Label>
                <div className="max-h-72 space-y-2 overflow-y-auto rounded-lg border border-slate-200 p-2.5">
                  {students.map((s) => (
                    <label
                      key={s.id}
                      className="flex cursor-pointer items-start gap-2.5 rounded-md p-2 text-xs hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={selectedStudentIds.includes(s.id)}
                        onChange={() => toggleStudent(s.id)}
                        className="mt-0.5 rounded border-slate-300"
                      />
                      <div className="flex-1">
                        <p className="font-semibold text-slate-900">
                          {s.full_name}{" "}
                          <span className="font-mono text-slate-500">({s.intern_id})</span>
                        </p>
                        <p className="text-slate-500">
                          {s.domain} · Current:{" "}
                          {s.current_mentor_name ?? "Unassigned"}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <Button type="submit" variant="primary" className="w-full" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <GitMerge className="h-4 w-4" />
                )}
                Assign Selected Students
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          {mentors.map((m) => (
            <Card key={m.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>{m.full_name}</CardTitle>
                    <CardDescription>{m.specialization}</CardDescription>
                  </div>
                  <Badge variant="primary">
                    {m.students.length} / {m.max_students} Assigned
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                {m.students.length === 0 ? (
                  <p className="text-xs text-slate-500">No students currently assigned.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {m.students.map((st) => (
                      <div
                        key={st.id}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                      >
                        <span className="font-semibold text-[#0f2942]">{st.full_name}</span>{" "}
                        <span className="font-mono text-slate-500">({st.intern_id})</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
