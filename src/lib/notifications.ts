import { createClient } from "@/lib/supabase/server";

export async function createNotification(params: {
  recipientId: string;
  title: string;
  message: string;
  category?: string;
  linkUrl?: string | null;
}) {
  try {
    const supabase = await createClient();
    await supabase.from("notifications").insert({
      recipient_id: params.recipientId,
      title: params.title,
      message: params.message,
      category: params.category ?? "general",
      link_url: params.linkUrl ?? null,
    });
  } catch (error) {
    console.error("Failed to create notification:", error);
  }
}

export async function createBulkNotifications(
  items: Array<{
    recipientId: string;
    title: string;
    message: string;
    category?: string;
    linkUrl?: string | null;
  }>,
) {
  if (items.length === 0) return;
  try {
    const supabase = await createClient();
    await supabase.from("notifications").insert(
      items.map((item) => ({
        recipient_id: item.recipientId,
        title: item.title,
        message: item.message,
        category: item.category ?? "general",
        link_url: item.linkUrl ?? null,
      })),
    );
  } catch (error) {
    console.error("Failed to create bulk notifications:", error);
  }
}
