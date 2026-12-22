import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireGuard, recordAudit } from "@/lib/server-guard";

export async function GET(req: Request) {
  const guard = await requireGuard(req, "notices", "view");
  if (!guard.ok) return guard.response;

  const notices = await prisma.notice.findMany({ orderBy: { publishedAt: "desc" } });
  return NextResponse.json({ notices });
}

export async function POST(req: Request) {
  const guard = await requireGuard(req, "notices", "create");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const body = await req.json().catch(() => null);
  const title = String(body?.title ?? "").trim();
  const message = String(body?.body ?? title).trim();
  if (!title) {
    return NextResponse.json({ error: "Notice title is required" }, { status: 400 });
  }

  const created = await prisma.notice.create({
    data: {
      title,
      body: message,
      audience: String(body?.audience ?? "All"),
      channel: String(body?.channel ?? "In-App"),
      priority: body?.priority === "urgent" ? "urgent" : "normal",
      publishedBy: ctx.user.fullName,
    },
  });

  await recordAudit({
    actorId: ctx.user.id,
    actorName: ctx.user.fullName,
    role: ctx.user.role,
    action: "PUBLISH_NOTICE",
    entity: "notices",
    entityId: created.id,
    details: `Published notice: ${created.title}`,
  });

  return NextResponse.json(
    {
      status: "created",
      record: {
        ...created,
        publishedAt: created.publishedAt.toISOString().slice(0, 16).replace("T", " "),
      },
    },
    { status: 201 }
  );
}
