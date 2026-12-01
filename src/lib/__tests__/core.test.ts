import { describe, expect, it } from "vitest";
import { isValidGithubRepoUrl, validateFileUpload } from "../validation";
import { evaluateCertificateEligibility, buildCertificateCode } from "../eligibility";
import { generateCertificatePdf } from "../certificate";
import { calculateCompletionPercentage, toCsv } from "../utils";

describe("GitHub Repository URL validation", () => {
  it("accepts valid GitHub repository URLs", () => {
    expect(isValidGithubRepoUrl("https://github.com/spirex-foundation/portal")).toBe(true);
    expect(isValidGithubRepoUrl("https://github.com/octocat/Hello-World.git")).toBe(true);
    expect(isValidGithubRepoUrl("https://github.com/user123/my_repo/tree/main")).toBe(true);
  });

  it("rejects non-GitHub URLs, HTTP URLs, or incomplete paths", () => {
    expect(isValidGithubRepoUrl("http://github.com/user/repo")).toBe(false);
    expect(isValidGithubRepoUrl("https://gitlab.com/user/repo")).toBe(false);
    expect(isValidGithubRepoUrl("https://github.com/user")).toBe(false);
    expect(isValidGithubRepoUrl("not-a-url")).toBe(false);
  });
});

describe("File upload validation", () => {
  it("validates screenshots, PDFs, and PPTs properly", () => {
    expect(
      validateFileUpload({ name: "screen1.png", size: 512_000, type: "image/png" }, "screenshot", 10),
    ).toBeNull();

    expect(
      validateFileUpload({ name: "screen1.exe", size: 512_000, type: "application/x-msdownload" }, "screenshot", 10),
    ).toContain("PNG, JPG, or WEBP");

    expect(
      validateFileUpload({ name: "week1.pptx", size: 2_000_000, type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" }, "ppt", 25),
    ).toBeNull();

    expect(
      validateFileUpload({ name: "week1.pdf", size: 2_000_000, type: "application/pdf" }, "ppt", 25),
    ).toContain(".ppt or .pptx");

    expect(
      validateFileUpload({ name: "big.png", size: 15 * 1024 * 1024, type: "image/png" }, "screenshot", 10),
    ).toContain("10 MB");
  });
});

describe("Completion percentage & CSV export", () => {
  it("computes completion percentage accurately", () => {
    expect(calculateCompletionPercentage(5, 20)).toBe(25);
    expect(calculateCompletionPercentage(0, 20)).toBe(0);
    expect(calculateCompletionPercentage(25, 20)).toBe(100);
  });

  it("escapes CSV values cleanly", () => {
    const csv = toCsv(["Name", "Notes"], [['Alice, B.', 'Said "Done"']]);
    expect(csv).toBe('Name,Notes\r\n"Alice, B.","Said ""Done"""');
  });
});

describe("Certificate Eligibility Engine", () => {
  it("returns eligible only when all tasks, weekly PPTs, attendance, and status pass", () => {
    const res = evaluateCertificateEligibility({
      studentStatus: "active",
      approvedTasksCount: 20,
      requiredTasks: 20,
      tasksPerPpt: 5,
      approvedPptWeeks: [1, 2, 3, 4],
      totalMeetingsCount: 10,
      attendedMeetingsCount: 8,
      minAttendancePercentage: 75,
    });
    expect(res.eligible).toBe(true);
    expect(res.reasons).toHaveLength(0);
    expect(res.completionPercentage).toBe(100);
    expect(res.attendancePercentage).toBe(80);
  });

  it("blocks eligibility when tasks, PPTs, or attendance are incomplete", () => {
    const res = evaluateCertificateEligibility({
      studentStatus: "active",
      approvedTasksCount: 18,
      requiredTasks: 20,
      tasksPerPpt: 5,
      approvedPptWeeks: [1, 2, 4],
      totalMeetingsCount: 10,
      attendedMeetingsCount: 6,
      minAttendancePercentage: 75,
    });
    expect(res.eligible).toBe(false);
    expect(res.missingPptWeeks).toEqual([3]);
    expect(res.reasons.length).toBe(3);
  });
});

describe("PDF Certificate & QR Generation", () => {
  it("generates a valid PDF binary with embedded QR code", async () => {
    const code = buildCertificateCode(2026);
    expect(code).toMatch(/^SPX-CERT-2026-[A-Z0-9]{8}$/);

    const pdfBytes = await generateCertificatePdf({
      certificateCode: code,
      studentName: "Ananya Sharma",
      internId: "SPX-2026-1001",
      domain: "Full-Stack Web Development",
      durationText: "Dec 1, 2026 to Dec 29, 2026",
      issueDate: "Dec 29, 2026",
      verificationUrl: `http://localhost:3000/verify/${code}`,
      organizationName: "SpireX Foundation",
      signatoryName: "Dr. Aarav Mehta",
      signatoryTitle: "Director of Engineering",
    });

    expect(pdfBytes.byteLength).toBeGreaterThan(2000);
    const header = Buffer.from(pdfBytes.slice(0, 5)).toString("ascii");
    expect(header).toBe("%PDF-");
  });
});
