import { ProfileForm } from "@/components/shared/profile-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StudentProfilePage() {
  const ctx = await requireRole(["student"]);
  const st = ctx.student;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0f2942]">My Profile</h1>
        <p className="text-sm text-slate-500">
          Your SpireX Foundation internship enrollment details and account settings.
        </p>
      </div>

      {st && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Internship Record</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <p className="text-xs text-slate-500">Intern ID</p>
              <p className="font-mono font-semibold text-[#0f2942]">{st.intern_id}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Domain</p>
              <p className="font-medium">{st.domain}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Duration</p>
              <p className="font-medium">
                {formatDate(st.start_date)} – {formatDate(st.end_date)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">College</p>
              <p className="font-medium">{st.college_name}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Department</p>
              <p className="font-medium">{st.department}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Course</p>
              <p className="font-medium">{st.course}</p>
            </div>
          </CardContent>
        </Card>
      )}

      <ProfileForm profile={ctx.profile} />
    </div>
  );
}
