import React from "react";
import { cn } from "@/lib/utils";

export function BrandLogo({
  compact = false,
  dark = false,
  className,
}: {
  compact?: boolean;
  dark?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0f2942] to-[#1d4ed8] text-white shadow-sm">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 2L20 6.5V17.5L12 22L4 17.5V6.5L12 2Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 9.5L15.5 14.5M15.5 9.5L8.5 14.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col leading-tight">
          <span
            className={cn(
              "text-sm font-bold tracking-tight",
              dark ? "text-white" : "text-[#0f2942]",
            )}
          >
            SpireX Foundation
          </span>
          <span
            className={cn(
              "text-[11px] font-medium",
              dark ? "text-blue-200" : "text-slate-500",
            )}
          >
            Internship Portal
          </span>
        </div>
      )}
    </div>
  );
}
