import { z } from "zod";

const GITHUB_REPO_REGEX =
  /^https:\/\/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38})\/([A-Za-z0-9._-]{1,100})(?:\.git)?(?:\/(?:tree|blob)\/[^\s?#]+)?\/?$/;

export function isValidGithubRepoUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== "https:" || parsed.hostname.toLowerCase() !== "github.com") {
      return false;
    }
    return GITHUB_REPO_REGEX.test(url.trim());
  } catch {
    return false;
  }
}

export const githubRepoUrlSchema = z
  .string()
  .trim()
  .url("Enter a valid URL")
  .refine(isValidGithubRepoUrl, {
    message: "Enter a valid GitHub repository URL (e.g. https://github.com/username/project-name)",
  });

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
});

export const createStudentSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  phone: z.string().trim().min(7, "Phone number is required").max(30),
  collegeName: z.string().trim().min(2, "College name is required").max(160),
  department: z.string().trim().min(2, "Department is required").max(120),
  course: z.string().trim().min(2, "Course is required").max(120),
  domain: z.string().trim().min(2, "Internship domain is required").max(120),
  internshipId: z.string().uuid("Select an internship program"),
  mentorId: z.string().uuid().optional().or(z.literal("")),
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().min(1, "End date is required"),
});

export const createMentorSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  phone: z.string().trim().min(7, "Phone number is required").max(30),
  employeeCode: z.string().trim().min(3, "Employee code is required").max(40),
  specialization: z.string().trim().min(2, "Specialization is required").max(120),
  department: z.string().trim().max(120).optional().or(z.literal("")),
  bio: z.string().trim().max(600).optional().or(z.literal("")),
  maxStudents: z.coerce.number().int().min(1).max(200).default(25),
});

export const createInternshipSchema = z.object({
  title: z.string().trim().min(3, "Title is required").max(150),
  domain: z.string().trim().min(2, "Domain is required").max(120),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  durationWeeks: z.coerce.number().int().min(1).max(52),
  requiredTasks: z.coerce.number().int().min(1).max(200),
  tasksPerPpt: z.coerce.number().int().min(1).max(30),
  minAttendancePercentage: z.coerce.number().min(0).max(100),
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().min(1, "End date is required"),
});

export const createTaskSchema = z.object({
  internshipId: z.string().uuid().optional().or(z.literal("")),
  taskNumber: z.coerce.number().int().min(1, "Task number must be >= 1"),
  title: z.string().trim().min(3, "Task title is required").max(160),
  description: z.string().trim().min(10, "Description must be at least 10 characters").max(2000),
  instructions: z.string().trim().min(10, "Detailed instructions are required").max(8000),
  domain: z.string().trim().min(2, "Domain is required").max(120),
  deadline: z.string().optional().or(z.literal("")),
  resourceLinks: z.string().optional().or(z.literal("")),
  isPublished: z.boolean().default(false),
  audienceType: z.enum(["cohort", "selected_students", "all_assigned"]).default("all_assigned"),
  studentIds: z.array(z.string().uuid()).optional().default([]),
});

export const submitTaskSchema = z.object({
  taskId: z.string().uuid("Invalid task ID"),
  githubUrl: githubRepoUrlSchema,
  comments: z.string().trim().max(1500).optional().or(z.literal("")),
});

export const reviewSubmissionSchema = z.object({
  submissionId: z.string().uuid("Invalid submission ID"),
  decision: z.enum(["approved", "rejected", "resubmission_required", "under_review"]),
  comment: z.string().trim().min(3, "Please provide review feedback").max(2000),
});

export const createMeetingSchema = z.object({
  title: z.string().trim().min(3, "Meeting title is required").max(160),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  internshipId: z.string().uuid().optional().or(z.literal("")),
  meetingDate: z.string().min(1, "Meeting date is required"),
  startTime: z.string().min(1, "Start time is required"),
  endTime: z.string().min(1, "End time is required"),
  platform: z.enum(["google_meet", "zoom", "teams", "other"]),
  meetingLink: z.string().trim().url("Enter a valid meeting URL (https://...)"),
  isPublished: z.boolean().default(true),
  audienceType: z
    .enum(["cohort", "selected_students", "mentors", "all_assigned", "all_students"])
    .default("all_assigned"),
  studentIds: z.array(z.string().uuid()).optional().default([]),
  mentorIds: z.array(z.string().uuid()).optional().default([]),
});

export const createPptRequirementSchema = z.object({
  internshipId: z.string().uuid().optional().or(z.literal("")),
  weekNumber: z.coerce.number().int().min(1, "Week number must be >= 1"),
  taskRangeStart: z.coerce.number().int().min(1),
  taskRangeEnd: z.coerce.number().int().min(1),
  title: z.string().trim().min(3, "Title is required").max(160),
  topic: z.string().trim().min(3, "Topic is required").max(250),
  instructions: z.string().trim().min(5, "Instructions are required").max(4000),
  deadline: z.string().optional().or(z.literal("")),
  audienceType: z
    .enum(["cohort", "selected_students", "all_assigned", "all_students"])
    .default("all_assigned"),
  studentIds: z.array(z.string().uuid()).optional().default([]),
  isPublished: z.boolean().default(true),
});

export const ALLOWED_SCREENSHOT_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const ALLOWED_RESOURCE_PDF_TYPES = ["application/pdf"];
export const ALLOWED_PPT_EXTENSIONS = [".ppt", ".pptx"];
export const ALLOWED_PPT_MIME_TYPES = [
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/octet-stream",
];

export function validateFileUpload(
  file: { name: string; size: number; type: string },
  kind: "screenshot" | "pdf" | "ppt",
  maxSizeMb = 10,
): string | null {
  const maxBytes = maxSizeMb * 1024 * 1024;
  if (file.size <= 0) return "Uploaded file is empty.";
  if (file.size > maxBytes) return `File exceeds the ${maxSizeMb} MB size limit.`;

  const lower = file.name.toLowerCase();
  if (kind === "screenshot") {
    if (!ALLOWED_SCREENSHOT_TYPES.includes(file.type)) {
      return "Screenshots must be PNG, JPG, or WEBP images.";
    }
  } else if (kind === "pdf") {
    if (!ALLOWED_RESOURCE_PDF_TYPES.includes(file.type) && !lower.endsWith(".pdf")) {
      return "Reference document must be a PDF file.";
    }
  } else if (kind === "ppt") {
    const validExt = ALLOWED_PPT_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!validExt) {
      return "Presentation must be a .ppt or .pptx file.";
    }
  }
  return null;
}
