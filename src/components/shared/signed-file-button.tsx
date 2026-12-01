"use client";

import React, { useState } from "react";
import { Download, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function SignedFileButton({
  bucket,
  path,
  label,
  mode = "open",
}: {
  bucket: "task-resources" | "submission-screenshots" | "ppt-files" | "certificates" | "branding-assets";
  path: string;
  label: string;
  mode?: "open" | "download";
}) {
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    setLoading(true);
    try {
      const res = await fetch("/api/files/signed-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bucket, path }),
      });
      const data = (await res.json()) as { signedUrl?: string; error?: string };
      if (!res.ok || !data.signedUrl) {
        toast.error(data.error ?? "Unable to access file");
        return;
      }

      if (mode === "download") {
        const a = document.createElement("a");
        a.href = data.signedUrl;
        a.download = label;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.click();
      } else {
        window.open(data.signedUrl, "_blank", "noopener,noreferrer");
      }
    } catch {
      toast.error("Failed to open storage file.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={handleClick} disabled={loading}>
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : mode === "download" ? (
        <Download className="h-3.5 w-3.5" />
      ) : (
        <ExternalLink className="h-3.5 w-3.5" />
      )}
      <span className="truncate max-w-[180px]">{label}</span>
    </Button>
  );
}
