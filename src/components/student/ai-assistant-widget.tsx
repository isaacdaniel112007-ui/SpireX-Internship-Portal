"use client";

import React, { useState } from "react";
import { Bot, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";

export function AiAssistantWidget({ taskContext }: { taskContext?: string }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/ai/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, taskContext }),
      });
      const data = (await res.json()) as { answer?: string; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "AI Assistant unavailable");
        return;
      }
      setAnswer(data.answer ?? "");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="border-blue-100 bg-gradient-to-br from-white to-blue-50/40">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1d4ed8] text-white">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <CardTitle className="text-sm">SpireX AI Study Assistant (Optional)</CardTitle>
            <CardDescription className="text-xs">
              Ask for concept explanations, debugging steps, or documentation tips.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <form onSubmit={ask} className="space-y-2.5">
          <Textarea
            rows={2}
            placeholder="Ask a question about this task, error message, or mentor feedback..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <Button type="submit" variant="primary" size="sm" disabled={loading}>
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Ask Assistant
          </Button>
        </form>

        {answer && (
          <div className="rounded-lg border border-blue-200 bg-white p-3 text-xs leading-relaxed text-slate-700 whitespace-pre-wrap">
            {answer}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
