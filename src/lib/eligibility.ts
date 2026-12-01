import { calculateCompletionPercentage } from "./utils";
import type { AccountStatus } from "./types";

export interface EligibilityInput {
  studentStatus: AccountStatus;
  approvedTasksCount: number;
  requiredTasks: number;
  tasksPerPpt: number;
  approvedPptWeeks: number[];
  totalMeetingsCount: number;
  attendedMeetingsCount: number; // present + late
  minAttendancePercentage: number;
}

export interface EligibilityResult {
  eligible: boolean;
  approvedTasksCount: number;
  requiredTasks: number;
  completionPercentage: number;
  requiredPptCount: number;
  approvedPptCount: number;
  missingPptWeeks: number[];
  totalMeetingsCount: number;
  attendedMeetingsCount: number;
  attendancePercentage: number;
  minAttendancePercentage: number;
  reasons: string[];
}

/**
 * Evaluates whether a student satisfies all SpireX Foundation certificate requirements.
 * Never returns eligible=true if any required task, weekly PPT, attendance threshold,
 * or account status condition is unmet.
 */
export function evaluateCertificateEligibility(input: EligibilityInput): EligibilityResult {
  const requiredTasks = Math.max(1, input.requiredTasks);
  const tasksPerPpt = Math.max(1, input.tasksPerPpt);
  const completionPercentage = calculateCompletionPercentage(
    input.approvedTasksCount,
    requiredTasks,
  );

  const requiredPptCount = Math.floor(requiredTasks / tasksPerPpt);
  const approvedWeekSet = new Set(input.approvedPptWeeks);
  const missingPptWeeks: number[] = [];

  for (let week = 1; week <= requiredPptCount; week += 1) {
    if (!approvedWeekSet.has(week)) {
      missingPptWeeks.push(week);
    }
  }

  const approvedPptCount = requiredPptCount - missingPptWeeks.length;

  const attendancePercentage =
    input.totalMeetingsCount <= 0
      ? 100
      : Math.round((input.attendedMeetingsCount / input.totalMeetingsCount) * 1000) / 10;

  const reasons: string[] = [];

  if (input.studentStatus === "suspended" || input.studentStatus === "inactive") {
    reasons.push(`Account status is "${input.studentStatus}" and not eligible for issuance.`);
  }

  if (input.approvedTasksCount < requiredTasks) {
    reasons.push(
      `Approved tasks: ${input.approvedTasksCount}/${requiredTasks} required (${requiredTasks - input.approvedTasksCount} remaining).`,
    );
  }

  if (missingPptWeeks.length > 0) {
    reasons.push(
      `Pending weekly PPT approval for Week(s): ${missingPptWeeks.join(", ")}.`,
    );
  }

  if (attendancePercentage < input.minAttendancePercentage) {
    reasons.push(
      `Meeting attendance is ${attendancePercentage}% (minimum ${input.minAttendancePercentage}% required).`,
    );
  }

  return {
    eligible: reasons.length === 0,
    approvedTasksCount: input.approvedTasksCount,
    requiredTasks,
    completionPercentage,
    requiredPptCount,
    approvedPptCount,
    missingPptWeeks,
    totalMeetingsCount: input.totalMeetingsCount,
    attendedMeetingsCount: input.attendedMeetingsCount,
    attendancePercentage,
    minAttendancePercentage: input.minAttendancePercentage,
    reasons,
  };
}

export function buildCertificateCode(year = new Date().getFullYear()): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 8; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `SPX-CERT-${year}-${suffix}`;
}
