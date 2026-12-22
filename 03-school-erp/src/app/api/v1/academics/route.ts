import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireGuard, recordAudit } from "@/lib/server-guard";

export async function GET(req: Request) {
  const guard = await requireGuard(req, "academics", "view");
  if (!guard.ok) return guard.response;

  const academicYears = await prisma.academicYear.findMany({
    include: { classes: { include: { sections: true } } },
    orderBy: { name: "desc" },
  });
  const subjects = await prisma.subject.findMany({ orderBy: { code: "asc" } });
  return NextResponse.json({ academicYears, subjects });
}

export async function POST(req: Request) {
  const guard = await requireGuard(req, "academics", "create");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const body = await req.json().catch(() => null);
  const mode = String(body?.mode ?? "subject");

  if (mode === "subject") {
    const code = String(body?.code ?? "").trim().toUpperCase();
    const name = String(body?.name ?? "").trim();
    const className = String(body?.className ?? "Grade 8").trim();
    const teacher = String(body?.teacher ?? "").trim() || null;

    if (!code || !name) {
      return NextResponse.json({ error: "Subject code and name required" }, { status: 400 });
    }
    const subject = await prisma.subject.create({
      data: { code, name, className, teacher },
    });
    await recordAudit({
      actorId: ctx.user.id,
      actorName: ctx.user.fullName,
      role: ctx.user.role,
      action: "CREATE_SUBJECT",
      entity: "subjects",
      entityId: subject.id,
      details: `Added subject ${code} - ${name} (${className})`,
    });
    return NextResponse.json({ status: "created", subject }, { status: 201 });
  }

  return NextResponse.json({ error: "Unsupported academics mode" }, { status: 400 });
}
