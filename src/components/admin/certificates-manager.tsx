"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Award, CheckCircle2, Download, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate } from "@/lib/utils";

export interface AdminCertificateStudentRow {
  studentId: string;
  internId: string;
  studentName: string;
  domain: string;
  completionPercentage: number;
  attendancePercentage: number;
  approvedPptCount: number;
  requiredPptCount: number;
  eligible: boolean;
  reasons: string[];
  certificate: {
    id: string;
    certificate_code: string;
    issue_date: string;
  } | null;
}

export function CertificatesManager({ rows }: { rows: AdminCertificateStudentRow[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function issue(studentId: string, reissue = false) {
    setBusyId(studentId);
    try {
      const res = await fetch("/api/admin/certificates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, reissue }),
      });
      const data = (await res.json()) as { error?: string; certificate?: { certificate_code: string } };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to issue certificate");
        return;
      }
      toast.success(
        `Certificate ${data.certificate?.certificate_code ?? ""} ${reissue ? "reissued" : "generated"}.`,
      );
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0f2942]">Certificates & Eligibility</h1>
        <p className="text-sm text-slate-500">
          Certificates are strictly gated by approved tasks, weekly PPT approvals, and attendance.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Intern Eligibility Matrix ({rows.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Intern</TableHead>
                <TableHead>Tasks</TableHead>
                <TableHead>PPTs</TableHead>
                <TableHead>Attendance</TableHead>
                <TableHead>Eligibility</TableHead>
                <TableHead>Certificate ID</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-slate-500">
                    No interns found.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r) => (
                  <TableRow key={r.studentId}>
                    <TableCell>
                      <p className="font-medium text-slate-900">{r.studentName}</p>
                      <p className="font-mono text-xs text-slate-500">
                        {r.internId} · {r.domain}
                      </p>
                    </TableCell>
                    <TableCell className="text-xs font-semibold">
                      {r.completionPercentage}%
                    </TableCell>
                    <TableCell className="text-xs">
                      {r.approvedPptCount}/{r.requiredPptCount}
                    </TableCell>
                    <TableCell className="text-xs">{r.attendancePercentage}%</TableCell>
                    <TableCell>
                      {r.eligible ? (
                        <Badge variant="success">
                          <CheckCircle2 className="mr-1 h-3 w-3" />
                          Eligible
                        </Badge>
                      ) : (
                        <div className="space-y-1">
                          <Badge variant="warning">Incomplete</Badge>
                          <p className="max-w-xs text-[11px] text-slate-500">{r.reasons[0]}</p>
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      {r.certificate ? (
                        <div>
                          <p className="font-mono text-xs font-semibold text-[#0f2942]">
                            {r.certificate.certificate_code}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Issued {formatDate(r.certificate.issue_date)}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Not issued</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        {r.certificate ? (
                          <>
                            <Button variant="outline" size="sm" asChild>
                              <a href={`/api/certificates/${r.certificate.id}/download`}>
                                <Download className="h-3.5 w-3.5" />
                                PDF
                              </a>
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                              <Link href={`/verify/${r.certificate.certificate_code}`}>
                                <ExternalLink className="h-3.5 w-3.5" />
                                Verify
                              </Link>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={!r.eligible || busyId === r.studentId}
                              onClick={() => issue(r.studentId, true)}
                              title="Reissue certificate"
                            >
                              {busyId === r.studentId ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <RefreshCw className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          </>
                        ) : (
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={!r.eligible || busyId === r.studentId}
                            onClick={() => issue(r.studentId, false)}
                          >
                            {busyId === r.studentId ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Award className="h-3.5 w-3.5" />
                            )}
                            Generate PDF
                          </Button>
                        )}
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
