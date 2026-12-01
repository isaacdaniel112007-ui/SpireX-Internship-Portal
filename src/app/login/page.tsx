import Link from "next/link";
import { redirect } from "next/navigation";
import { Award, CheckCircle2, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { LoginForm } from "@/components/auth/login-form";
import { getAuthContext, getRoleDashboardPath } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const configured = isSupabaseConfigured();
  if (configured) {
    const ctx = await getAuthContext();
    if (ctx) {
      redirect(getRoleDashboardPath(ctx.profile.role));
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Left Brand Hero */}
      <div className="hidden flex-col justify-between bg-gradient-to-br from-[#09192a] via-[#0f2942] to-[#1d4ed8] p-10 text-white lg:flex">
        <BrandLogo dark />

        <div className="max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-blue-100">
            <ShieldCheck className="h-3.5 w-3.5" />
            Enterprise Internship Operations Platform
          </div>
          <h1 className="text-3xl font-bold leading-tight tracking-tight">
            One Centralized Portal for Every Internship Cohort.
          </h1>
          <p className="text-sm leading-relaxed text-blue-100/90">
            Replace fragmented messaging threads with structured daily tasks, GitHub & screenshot
            submissions, mentor verification, weekly PPT reviews, attendance tracking, and
            QR-verifiable completion certificates.
          </p>

          <div className="space-y-3 pt-2 text-sm text-blue-50">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              <span>Role-based workspaces for Admins, Mentors, and Interns</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              <span>Automated progress tracking & eligibility gating</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              <span>Instant PDF certificates with public QR verification</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/15 pt-6 text-xs text-blue-200">
          <span>© {new Date().getFullYear()} SpireX Foundation</span>
          <Link
            href="/verify"
            className="inline-flex items-center gap-1.5 font-medium text-white hover:underline"
          >
            <Award className="h-3.5 w-3.5" />
            Verify a Certificate
          </Link>
        </div>
      </div>

      {/* Right Login Panel */}
      <div className="flex flex-col justify-center bg-[#f8fafc] px-4 py-10 sm:px-8">
        <div className="mx-auto w-full max-w-md space-y-6">
          <div className="flex justify-center lg:hidden">
            <BrandLogo />
          </div>

          <LoginForm supabaseConfigured={configured} />

          <div className="text-center text-xs text-slate-500">
            Public credential check:{" "}
            <Link href="/verify" className="font-semibold text-[#1d4ed8] hover:underline">
              Verify SpireX Certificate
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
