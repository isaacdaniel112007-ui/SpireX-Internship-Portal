export type UserRole = "admin" | "mentor" | "student";

export type AccountStatus = "active" | "inactive" | "completed" | "suspended";

export type TaskSubmissionStatus =
  | "not_submitted"
  | "submitted"
  | "under_review"
  | "approved"
  | "rejected"
  | "resubmission_required";

export type MeetingPlatform = "google_meet" | "zoom" | "teams" | "other";

export type MeetingStatus = "scheduled" | "in_progress" | "completed" | "cancelled";

export type AttendanceStatus = "present" | "absent" | "late";

export type AudienceType =
  | "cohort"
  | "selected_students"
  | "all_assigned"
  | "all_students"
  | "mentors";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  avatar_url: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Internship {
  id: string;
  title: string;
  domain: string;
  description: string | null;
  duration_weeks: number;
  required_tasks: number;
  tasks_per_ppt: number;
  min_attendance_percentage: number;
  start_date: string;
  end_date: string;
  status: "draft" | "active" | "completed" | "archived";
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Mentor {
  id: string;
  profile_id: string;
  employee_code: string;
  specialization: string;
  department: string | null;
  bio: string | null;
  max_students: number;
  status: AccountStatus;
  created_at: string;
  updated_at: string;
  profile?: Profile;
}

export interface Student {
  id: string;
  profile_id: string;
  intern_id: string;
  internship_id: string | null;
  college_name: string;
  department: string;
  course: string;
  domain: string;
  start_date: string;
  end_date: string;
  status: AccountStatus;
  created_at: string;
  updated_at: string;
  profile?: Profile;
  internship?: Internship | null;
}

export interface TaskResource {
  id: string;
  task_id: string;
  resource_type: "pdf" | "image" | "link";
  title: string;
  url_or_path: string;
  storage_bucket: string | null;
  file_size: number | null;
  mime_type: string | null;
  created_at: string;
}

export interface Task {
  id: string;
  internship_id: string | null;
  mentor_id: string | null;
  created_by?: string | null;
  audience_type?: string;
  task_number: number;
  title: string;
  description: string;
  instructions: string;
  domain: string;
  deadline: string | null;
  is_published: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  task_resources?: TaskResource[];
}

export interface Submission {
  id: string;
  task_assignment_id: string;
  task_id: string;
  student_id: string;
  github_url: string;
  comments: string | null;
  status: TaskSubmissionStatus;
  attempt_number: number;
  submitted_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
}

export interface PptRequirement {
  id: string;
  internship_id: string | null;
  mentor_id: string | null;
  created_by: string | null;
  week_number: number;
  task_range_start: number;
  task_range_end: number;
  title: string;
  topic: string;
  instructions: string;
  deadline: string | null;
  audience_type: string;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface PptSubmission {
  id: string;
  student_id: string;
  internship_id: string | null;
  ppt_requirement_id?: string | null;
  week_number: number;
  task_range_start: number;
  task_range_end: number;
  file_name: string;
  storage_path: string;
  file_size: number;
  mime_type: string;
  status: TaskSubmissionStatus;
  attempt_number: number;
  submitted_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
}

export interface Meeting {
  id: string;
  mentor_id: string | null;
  internship_id: string | null;
  audience_type?: string;
  title: string;
  description: string | null;
  meeting_date: string;
  start_time: string;
  end_time: string;
  platform: MeetingPlatform;
  meeting_link: string;
  status: MeetingStatus;
  is_published: boolean;
  created_at: string;
}

export interface Certificate {
  id: string;
  certificate_code: string;
  student_id: string;
  internship_id: string | null;
  student_name: string;
  intern_id: string;
  domain: string;
  duration_text: string;
  issue_date: string;
  storage_path: string | null;
  qr_verification_url: string;
  is_revoked: boolean;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  recipient_id: string;
  title: string;
  message: string;
  category: string;
  link_url: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface InternshipSettings {
  id: string;
  organization_name: string;
  portal_title: string;
  default_required_tasks: number;
  tasks_per_ppt: number;
  min_attendance_percentage: number;
  max_file_size_mb: number;
  authorized_signatory_name: string;
  authorized_signatory_title: string;
  signature_storage_path: string | null;
  logo_storage_path: string | null;
  ai_assistant_enabled: boolean;
  auto_issue_certificates: boolean;
}
