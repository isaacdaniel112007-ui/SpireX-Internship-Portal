"use client";

import React, { useState } from "react";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toCsv } from "@/lib/utils";

export interface ReportDataset {
  key: string;
  label: string;
  description: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}

export function ReportsViewer({ datasets }: { datasets: ReportDataset[] }) {
  const [selectedKey, setSelectedKey] = useState(datasets[0]?.key ?? "");
  const active = datasets.find((d) => d.key === selectedKey) ?? datasets[0];

  function exportCsv() {
    if (!active) return;
    const csv = toCsv(active.headers, active.rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `spirex-${active.key}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function printPdf() {
    window.print();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2942]">Reports & Exports</h1>
          <p className="text-sm text-slate-500">
            Generate and export CSV/PDF reports for progress, mentors, PPTs, attendance, and eligibility.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            className="w-64"
            value={selectedKey}
            onChange={(e) => setSelectedKey(e.target.value)}
          >
            {datasets.map((d) => (
              <option key={d.key} value={d.key}>
                {d.label}
              </option>
            ))}
          </Select>
          <Button variant="outline" onClick={exportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button variant="primary" onClick={printPdf}>
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </Button>
        </div>
      </div>

      {active && (
        <Card>
          <CardHeader>
            <CardTitle>{active.label}</CardTitle>
            <CardDescription>{active.description}</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  {active.headers.map((h) => (
                    <TableHead key={h}>{h}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {active.rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={active.headers.length} className="py-10 text-center text-slate-500">
                      No data available for this report yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  active.rows.map((row, rIdx) => (
                    <TableRow key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <TableCell key={cIdx} className="text-xs">
                          {cell}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
