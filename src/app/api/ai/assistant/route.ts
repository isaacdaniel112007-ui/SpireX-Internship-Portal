import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";

const aiPromptSchema = z.object({
  question: z.string().trim().min(3).max(1500),
  taskContext: z.string().trim().max(2500).optional(),
});

export async function POST(request: Request) {
  const auth = await requireApiAuth(["student", "mentor", "admin"]);
  if ("error" in auth) return auth.error;

  const { data: settings } = await auth.supabase
    .from("internship_settings")
    .select("ai_assistant_enabled")
    .limit(1)
    .maybeSingle();

  if (settings && !settings.ai_assistant_enabled) {
    return NextResponse.json(
      { error: "The AI Student Assistant is currently disabled by the administrator." },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = aiPromptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid question" },
      { status: 400 },
    );
  }

  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "AI Assistant API key is not configured on the server (AI_API_KEY in .env.local).",
      },
      { status: 503 },
    );
  }

  const baseUrl =
    process.env.AI_API_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/openai";
  const model = process.env.AI_MODEL || "gemini-2.5-flash";

  const systemInstruction = [
    "You are the SpireX Foundation Internship Learning Assistant.",
    "Help students understand task instructions, technical concepts, debugging approaches, mentor feedback, and project documentation.",
    "NEVER claim to approve submissions, override mentor reviews, or issue certificates.",
    "Keep guidance concise, practical, and educational.",
  ].join(" ");

  const userContent = parsed.data.taskContext
    ? `Context:\n${parsed.data.taskContext}\n\nQuestion:\n${parsed.data.question}`
    : parsed.data.question;

  try {
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: userContent },
        ],
        temperature: 0.4,
        max_tokens: 700,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      return NextResponse.json(
        { error: `AI provider returned ${res.status}: ${text.slice(0, 200)}` },
        { status: 502 },
      );
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const reply = json.choices?.[0]?.message?.content?.trim();
    if (!reply) {
      return NextResponse.json({ error: "Empty response from AI provider." }, { status: 502 });
    }

    return NextResponse.json({ answer: reply });
  } catch {
    return NextResponse.json(
      { error: "Failed to contact AI assistant provider." },
      { status: 502 },
    );
  }
}
