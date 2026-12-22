import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireGuard, recordAudit } from "@/lib/server-guard";

export async function GET(req: Request) {
  const guard = await requireGuard(req, "homework", "view");
  if (!guard.ok) return guard.response;

  const items = await prisma.homework.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ homework: items });
}

export async function POST(req: Request) {
  const guard = await requireGuard(req, "homework", "create");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const body = await req.json().catch(() => null);
  const title = String(body?.title ?? "").trim();
  const subject = String(body?.subject ?? "General").trim();
  const className = String(body?.className ?? "Grade 8").trim();
  const section = String(body?.section ?? "A").trim();
  const dueDate = String(body?.dueDate ?? new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10));
  const description = String(body?.description ?? title).trim();

  if (!title) {
    return NextResponse.json({ error: "Homework title required" }, { status: 400 });
  }

  const created = await prisma.homework.create({
    data: {
      title,
      subject,
      className,
      section,
      teacherName: ctx.user.fullName,
      dueDate,
      description,
      submissions: 0,
      totalCount: 35,
    },
  });

  await recordAudit({
    actorId: ctx.user.id,
    actorName: ctx.user.fullName,
    role: ctx.user.role,
    action: "POST_HOMEWORK",
    entity: "homework",
    entityId: created.id,
    details: `Posted ${created.title} (${created.subject}) for ${created.className}-${created.section}`,
  });

  return NextResponse.json(
    {
      status: "created",
      record: {
        id: created.id,
        title: created.title,
        subject: created.subject,
        className: created.className,
        section: created.section,
        teacher: created.teacherName,
        dueDate: created.dueDate,
        description: created.description,
        submissions: created.submissions,
        totalStudents: created.totalCount,
      },
    },
    { status: 201 }
  );
}
