import { ProfileForm } from "@/components/shared/profile-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function MentorProfilePage() {
  const ctx = await requireRole(["mentor"]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0f2942]">Mentor Profile</h1>
        <p className="text-sm text-slate-500">Manage your SpireX account details and password.</p>
      </div>

      {ctx.mentor && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Mentor Credentials</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <p className="text-xs text-slate-500">Employee Code</p>
              <p className="font-mono font-semibold text-[#0f2942]">{ctx.mentor.employee_code}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Specialization</p>
              <p className="font-medium">{ctx.mentor.specialization}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Department</p>
              <p className="font-medium">{ctx.mentor.department ?? "—"}</p>
            </div>
          </CardContent>
        </Card>
      )}

      <ProfileForm profile={ctx.profile} />
    </div>
  );
}
