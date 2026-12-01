import { createClient } from "@/lib/supabase/server";
import { InternshipsManager } from "@/components/admin/internships-manager";
import type { Internship } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminInternshipsPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("internships")
    .select("*")
    .order("created_at", { ascending: false });

  return <InternshipsManager internships={(data ?? []) as Internship[]} />;
}
