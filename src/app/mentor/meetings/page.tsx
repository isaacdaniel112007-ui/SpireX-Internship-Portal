import { MeetingsManager } from "@/components/mentor/meetings-manager";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Meeting } from "@/lib/types";
import { unwrapRelation } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function MentorMeetingsPage() {
  const ctx = await requireRole(["mentor"]);
  const supabase = await createClient();
  const mentorId = ctx.mentor?.id;

  const [{ data }, { data: allocations }] = await Promise.all([
    mentorId
      ? supabase
          .from("meetings")
          .select("*")
          .eq("mentor_id", mentorId)
          .order("meeting_date", { ascending: false })
      : { data: [] },
    mentorId
      ? supabase
          .from("mentor_students")
          .select("student:students(id, intern_id, profile:profiles(full_name))")
          .eq("mentor_id", mentorId)
          .eq("is_active", true)
      : { data: [] },
  ]);

  const assignedStudents = (allocations ?? [])
    .map((a) => unwrapRelation(a.student))
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .map((s) => {
      const profile = unwrapRelation(s.profile);
      return {
        id: String(s.id),
        intern_id: String(s.intern_id),
        full_name: String(profile?.full_name ?? "Student"),
      };
    });

  return (
    <MeetingsManager
      meetings={(data ?? []) as Meeting[]}
      assignedStudents={assignedStudents}
    />
  );
}
