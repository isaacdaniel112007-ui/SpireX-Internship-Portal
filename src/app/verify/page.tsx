"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Award, Search } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

export default function VerifyLookupPage() {
  const router = useRouter();
  const [code, setCode] = useState("");

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;
    router.push(`/verify/${encodeURIComponent(trimmed)}`);
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f8fafc] px-4 py-10">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex justify-center">
          <BrandLogo />
        </div>

        <Card className="shadow-md">
          <CardHeader>
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#1d4ed8]">
              <Award className="h-6 w-6" />
            </div>
            <CardTitle className="text-xl">Verify SpireX Foundation Certificate</CardTitle>
            <CardDescription>
              Enter a unique Certificate ID (e.g. <code>SPX-CERT-2026-AB12CD34</code>) or scan
              the QR code printed on an official SpireX certificate.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSearch} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="certCode">Certificate ID</Label>
                <div className="flex gap-2">
                  <Input
                    id="certCode"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="SPX-CERT-2026-XXXXXXXX"
                    className="font-mono uppercase"
                  />
                  <Button type="submit" variant="primary">
                    <Search className="h-4 w-4" />
                    Verify
                  </Button>
                </div>
              </div>
            </form>

            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1d4ed8] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Go to Portal Login
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
