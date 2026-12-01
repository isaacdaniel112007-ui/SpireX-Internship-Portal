import { createClient } from "@/lib/supabase/server";
import { SettingsForm } from "@/components/admin/settings-form";
import type { InternshipSettings } from "@/lib/types";

export const dynamic = "force-dynamic";

const FALLBACK_SETTINGS: InternshipSettings = {
  id: "",
  organization_name: "SpireX Foundation",
  portal_title: "Internship Management Portal",
  default_required_tasks: 20,
  tasks_per_ppt: 5,
  min_attendance_percentage: 75,
  max_file_size_mb: 10,
  authorized_signatory_name: "Dr. Aarav Mehta",
  authorized_signatory_title: "Director of Engineering & Fellowships, SpireX Foundation",
  signature_storage_path: null,
  logo_storage_path: null,
  ai_assistant_enabled: true,
  auto_issue_certificates: true,
};

export default async function AdminSettingsPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("internship_settings").select("*").limit(1).maybeSingle();

  return <SettingsForm initial={(data as InternshipSettings | null) ?? FALLBACK_SETTINGS} />;
}
