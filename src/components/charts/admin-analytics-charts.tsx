"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export interface AdminChartsData {
  taskCompletionStats: Array<{ name: string; count: number }>;
  monthlyActivity: Array<{ month: string; submissions: number; approvals: number }>;
  studentPerformance: Array<{ name: string; completion: number }>;
  mentorDistribution: Array<{ mentor: string; students: number }>;
  submissionApprovalStats: Array<{ status: string; value: number }>;
}

const PIE_COLORS = ["#10b981", "#1d4ed8", "#f59e0b", "#ef4444", "#64748b"];

export function AdminAnalyticsCharts({ data }: { data: AdminChartsData }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* 1. Task Completion Statistics */}
      <Card>
        <CardHeader>
          <CardTitle>Student Task Completion Statistics</CardTitle>
          <CardDescription>Distribution across assignment statuses</CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.taskCompletionStats}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* 2. Monthly Internship Activity */}
      <Card>
        <CardHeader>
          <CardTitle>Monthly Internship Activity</CardTitle>
          <CardDescription>Submissions vs. mentor approvals over time</CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.monthlyActivity}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Line
                type="monotone"
                dataKey="submissions"
                name="Submissions"
                stroke="#0f2942"
                strokeWidth={2.5}
              />
              <Line
                type="monotone"
                dataKey="approvals"
                name="Approved"
                stroke="#1d4ed8"
                strokeWidth={2.5}
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* 3. Student Performance Overview */}
      <Card>
        <CardHeader>
          <CardTitle>Student Performance Overview</CardTitle>
          <CardDescription>Completion percentage by top/active interns</CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.studentPerformance} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
              <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="completion" name="Completion %" fill="#0f2942" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* 4. Mentor-wise Student Distribution */}
      <Card>
        <CardHeader>
          <CardTitle>Mentor-Wise Student Distribution</CardTitle>
          <CardDescription>Active interns assigned per mentor</CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.mentorDistribution}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="mentor" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="students" name="Assigned Students" fill="#2563eb" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* 5. Submission Approval Statistics */}
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Submission Approval Statistics</CardTitle>
          <CardDescription>Breakdown of all task submissions by verification outcome</CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data.submissionApprovalStats}
                dataKey="value"
                nameKey="status"
                cx="50%"
                cy="50%"
                outerRadius={95}
                label
              >
                {data.submissionApprovalStats.map((entry, idx) => (
                  <Cell key={entry.status} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
