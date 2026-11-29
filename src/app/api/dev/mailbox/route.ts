import { devMailbox } from "@/modules/notifications/provider";

export const dynamic = "force-dynamic";

/** Development/E2E only: inspect e-mails "sent" by the console provider. Disabled in production. */
export async function GET(req: Request) {
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  const to = new URL(req.url).searchParams.get("to")?.toLowerCase();
  const items = to ? devMailbox.filter((m) => m.to.toLowerCase() === to) : devMailbox;
  return Response.json({ messages: items.slice(-50) });
}
