"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface ProgressMatrixRow {
  studentId: string;
  internId: string;
  studentName: string;
  completionPercentage: number;
  statusesByTaskId: Record<string, string>;
}

export function ProgressMatrix({
  tasks,
  rows,
}: {
  tasks: Array<{ id: string; task_number: number; title: string }>;
  rows: ProgressMatrixRow[];
}) {
  const [search, setSearch] = useState("");
  const filtered = rows.filter((r) => {
    const q = search.trim().toLowerCase();
    return (
      !q || r.studentName.toLowerCase().includes(q) || r.internId.toLowerCase().includes(q)
    );
  });

  function renderCellBadge(status: string | undefined) {
    if (status === "approved") return <Badge variant="success">Completed</Badge>;
    if (status === "submitted" || status === "under_review")
      return <Badge variant="primary">In Review</Badge>;
    if (status === "rejected" || status === "resubmission_required")
      return <Badge variant="danger">Action Req.</Badge>;
    return <Badge variant="warning">Pending</Badge>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2942]">Student Progress Tracking</h1>
          <p className="text-sm text-slate-500">
            Matrix view of task completion statuses across every assigned intern.
          </p>
        </div>
        <div className="relative w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search intern..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Task Matrix ({filtered.length} interns)</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                {tasks.map((t) => (
                  <TableHead key={t.id} title={t.title}>
                    Task {t.task_number}
                  </TableHead>
                ))}
                <TableHead>Completion %</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={tasks.length + 2} className="py-10 text-center text-slate-500">
                    No interns match your search.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((row) => (
                  <TableRow key={row.studentId}>
                    <TableCell>
                      <Link
                        href={`/mentor/students/${row.studentId}`}
                        className="font-medium text-[#1d4ed8] hover:underline"
                      >
                        {row.studentName}
                      </Link>
                      <p className="font-mono text-[11px] text-slate-500">{row.internId}</p>
                    </TableCell>
                    {tasks.map((t) => (
                      <TableCell key={t.id}>{renderCellBadge(row.statusesByTaskId[t.id])}</TableCell>
                    ))}
                    <TableCell className="w-36">
                      <div className="space-y-1">
                        <span className="text-xs font-semibold text-[#0f2942]">
                          {row.completionPercentage}%
                        </span>
                        <Progress value={row.completionPercentage} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
